"""
Baby Pulmo — Wav2Vec2 int8 cough classifier FastAPI service.

The contract is the one lib/classifier.ts uses, and the same as colab/deploy_modal.py:
  POST /predict  {"audio_url": "https://..."}
  -> {"class", "confidence", "class_probs", "model_version"}

Without a trained model it answers 503 and never invents a result.
"""

import io
import os
import urllib.request
from typing import Optional

import librosa
import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, HttpUrl

MODEL_PATH = os.environ.get("MODEL_PATH", "/app/models/babypulmo_wav2vec2_int8.onnx")
API_KEY = os.environ.get("CLASSIFIER_API_KEY", "")
MODEL_VERSION = os.environ.get("MODEL_VERSION", "wav2vec2-fused-pediatric-v1")
TARGET_SR = 16000
SEGMENT_LEN = TARGET_SR * 5  # the exported model takes exactly 5 seconds
MAX_AUDIO_BYTES = 20 * 1024 * 1024

# Must match colab/train_wav2vec2.py::LABEL2ID, in order.
LABELS = ["healthy", "common_cold", "bronchiolitis", "pneumonia", "asthma", "croup"]

_session: Optional[ort.InferenceSession] = None


def get_session() -> Optional[ort.InferenceSession]:
    global _session
    if _session is None and os.path.exists(MODEL_PATH):
        options = ort.SessionOptions()
        options.intra_op_num_threads = int(os.environ.get("OMP_NUM_THREADS", "2"))
        options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        _session = ort.InferenceSession(MODEL_PATH, options, providers=["CPUExecutionProvider"])
    return _session


app = FastAPI(title="Baby Pulmo Classifier", version="0.2.0")


class PredictRequest(BaseModel):
    audio_url: HttpUrl


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "model_loaded": get_session() is not None}


# Not async: the download and the model both block, so FastAPI runs this in a thread.
@app.post("/predict")
def predict(body: PredictRequest, authorization: str = Header("")) -> dict:
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="invalid API key")
    session = get_session()
    if session is None:
        raise HTTPException(status_code=503, detail="no trained model is installed")

    samples = _decode(_download(str(body.audio_url)))
    if not _usable(samples):
        return _response("insufficient_quality", 1.0, {"insufficient_quality": 1.0})
    probs = _run_inference(session, samples)
    top = int(np.argmax(probs))
    return _response(LABELS[top], float(probs[top]), dict(zip(LABELS, map(float, probs))))


def _response(label: str, confidence: float, class_probs: dict) -> dict:
    return {
        "class": label,
        "confidence": confidence,
        "class_probs": class_probs,
        "model_version": MODEL_VERSION,
    }


def _download(url: str) -> bytes:
    try:
        with urllib.request.urlopen(url, timeout=30) as response:
            audio = response.read(MAX_AUDIO_BYTES + 1)
    except OSError as e:
        raise HTTPException(status_code=502, detail="could not download the audio") from e
    if len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="audio is too large")
    return audio


def _decode(audio: bytes) -> np.ndarray:
    try:
        samples, _ = librosa.load(io.BytesIO(audio), sr=TARGET_SR, mono=True)
    except Exception as e:
        raise HTTPException(status_code=400, detail="could not decode the audio") from e
    return samples.astype(np.float32)


def _usable(samples: np.ndarray) -> bool:
    """False when the recording is under 2 seconds or nearly silent (about -46 dBFS)."""
    return len(samples) >= TARGET_SR * 2 and float(np.sqrt(np.mean(samples**2))) > 0.005


def _run_inference(session: ort.InferenceSession, samples: np.ndarray) -> np.ndarray:
    # Middle 5 seconds, or padded with silence, as in training.
    start = max(0, (len(samples) - SEGMENT_LEN) // 2)
    segment = np.zeros(SEGMENT_LEN, dtype=np.float32)
    clip = samples[start : start + SEGMENT_LEN]
    segment[: len(clip)] = clip
    logits = session.run(None, {session.get_inputs()[0].name: segment[np.newaxis, :]})[0][0]
    if len(logits) != len(LABELS):
        raise HTTPException(status_code=500, detail="the model does not have the expected classes")
    exp = np.exp(logits - np.max(logits))
    return exp / exp.sum()
