# Baby Pulmo — Training & Deployment

## Notebooks in this directory

These scripts are written but nothing is trained or deployed yet.

| Notebook | Purpose |
|---|---|
| `train_wav2vec2.py` | Fine-tune Wav2Vec2-XLSR-53 on the **fused pediatric subset** of Coswara + COUGHVID + ICBHI (age ≤ 5 yr) with 50–2500 Hz bandpass + SpecAugment + class-weighted CE. Outputs int8 ONNX. |
| `deploy_modal.py` | Deploy the int8 ONNX classifier to Modal serverless CPU (2 vCPU / 2 GB). Returns class + confidence + Grad-CAM + auto-measured respiratory rate. |
| `cxr_vision_modal.py` *(Phase 3A)* | Deploy TorchXrayVision DenseNet121 (pretrained on CheXpert + NIH ChestX-ray14) as a Modal endpoint. Returns `{pneumonia_prob, consolidation_prob, no_finding_prob}` for the multi-modal severity decision. |
| `deploy_whisper_modal.py` *(Phase 2F)* | Deploy OpenAI Whisper large-v3 on Modal T4 GPU for Bangla onboarding ASR ("say child's age"). |
| `distill_to_mobile.py` *(Phase 3C)* | Knowledge-distill the Wav2Vec2 teacher into a MobileNetV3 student over mel-spectrograms, export to ONNX → GGUF Q4_K_M for on-device Android inference via llama.cpp. |

## Training (Google Colab, ~2 hours on T4 GPU)

1. Open [colab.research.google.com](https://colab.research.google.com)
2. New notebook → Runtime → Change runtime type → **T4 GPU**
3. Convert `train_wav2vec2.py` to a notebook:
   ```bash
   !pip install jupytext
   !jupytext --to ipynb train_wav2vec2.py
   ```
   Or copy/paste each `# %%` cell into a fresh notebook cell.
4. Run all cells. Expect ~2 hours end-to-end.
5. Download `babypulmo_wav2vec2.onnx` (~1.2 GB) to your local machine.

## Deployment to Modal (serverless GPU/CPU inference)

```bash
# Install Modal CLI
pip install modal

# Authenticate (one-time)
modal token new

# Place your ONNX model next to deploy_modal.py
mv ~/Downloads/babypulmo_wav2vec2.onnx ./

# Deploy
modal deploy deploy_modal.py
```

Modal will print a URL like:
```
https://your-username--babypulmo-classify-endpoint.modal.run
```

## Wire to the Next.js app

Add to your `.env.local`:
```
CLASSIFIER_ENDPOINT=https://your-username--babypulmo-classify-endpoint.modal.run
```

Once WhatsApp is connected, the webhook sends cough recordings to this endpoint.

## Status: no trained model yet

No model from these scripts has been trained and released, so **do not say the classifier is trained**. The public datasets do not contain enough clinician-labelled illness recordings from children under 5: Coswara labels COVID status rather than pneumonia, and COUGHVID has no children's pneumonia or croup labels.

Reliable training needs new recordings from children under 5, labelled by clinicians and collected with ethics approval. Federated training with hospitals (`federated/`) is a scaffold for that stage.

## Public datasets to cite

- **Coswara** (IISc Bangalore): https://github.com/iiscleap/Coswara-Data
- **COUGHVID** (EPFL): https://zenodo.org/record/4498364
- **ICBHI Respiratory Sound Database**: https://bhichallenge.med.auth.gr/
