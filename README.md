# Baby Pulmo: cough screening for children

> A prototype for screening children's coughs over WhatsApp, in Bangla, using a 30-second recording.

**Website:** https://babypulmo.com  •  **Source:** https://github.com/BabyPulmo

## Current status

Last checked 26 December 2026. Baby Pulmo is a working prototype. It is **not yet available to caregivers** and has not been clinically validated.

| Part | Status | Detail |
|---|---|---|
| Website and web demo | Working | `/demo` detects coughs in the browser (`lib/cough-detector.ts`), then applies WHO IMCI-based rules to age, counted breaths and danger signs (`lib/imci-check.ts`). The recording is not uploaded |
| Cough classifier | Not deployed | No model identifies illness from a cough yet, and the demo does not show one (`lib/classifier.ts`) |
| WhatsApp screening | Built, not connected | Needs WhatsApp credentials and a screening model (`app/api/webhook/whatsapp/route.ts`) |
| Bangla guidance | Draft | Text works; the scripts still need clinician review and audio is not enabled (`clinical/README.md`) |
| Health worker dashboard | Demo data | Shows live demo alerts; the map and login are not built (`app/chw/page.tsx`) |
| Health worker investigation agent | Prototype | Answers from one sample case, not real records, and searches the sample guidance (`agents/chw-investigate/graph.ts`) |
| Audit analytics | Not running | The export exists but is not scheduled (`scripts/export-audit-parquet.ts`) |
| Chest X-ray, voice onboarding, federated learning, offline mobile | Scaffolds | Code only; nothing is deployed |

## What this is

Baby Pulmo is designed to let a caregiver send a child's cough as a WhatsApp voice note, receive Bangla guidance in about 10 seconds, and have severe cases passed to the nearest community health worker (CHW), with each decision logged.

The planned classifier is a Wav2Vec2-XLSR-53 model with **6 classes** (`healthy / common_cold / bronchiolitis / pneumonia / asthma / croup`). The training script (`colab/train_wav2vec2.py`) uses public Coswara, COUGHVID and ICBHI recordings, but these do not contain enough clinician-labelled illness data for children under 5. Reliable training needs new, clinician-labelled recordings.

Severity is decided by **fixed rules, not by an AI model** (`lib/claude.ts::decideSeverityMultiModal`). The rules take the cough class and confidence, the respiratory rate, the child's age and, optionally, a chest X-ray finding. Reference text comes from a 10-passage sample of WHO IMCI guidance (`supabase/seed_imci.sql`, `lib/rag.ts`). Bangla guidance comes from pre-written scripts and is **never generated at runtime**.

Fast breathing for the child's age **always** alerts a health worker, whatever the cough sounds like.

**Known limitations:**

- In the web demo a person counts the breaths for 60 seconds. The automatic counter (`lib/respiratory-rate.ts`) can mistake repeated coughs for breaths, so nothing uses it until it is validated against a clinician's count.
- Cough detection found 35 of 40 cough clips and wrongly accepted 8 of 160 other clips, mostly sneezes and laughter, from the public ESC-50 sound set. The threshold was chosen on those same clips, and it has not been tested on young children's coughs. It never changes the result.
- The questions, rules and Bangla scripts in the check have not been reviewed by a clinician.

## §3 Carve-out — where LLMs ARE allowed (and why caregivers still never see one)

The caregiver-facing runtime path is, and always will be, deterministic, using pre-written scripts. **Zero LLM tokens in the caregiver-facing runtime path.** The scripts must be reviewed by a clinician before real use.

LLMs are explicitly OK in four other places, each with a documented carve-out in `ARCHITECTURE.md` §3: build-time tooling (Claude Code), one-shot ingest (Contextual RAG prefix generation, Whisper Bangla onboarding ASR, OpenAI embeddings), CHW-side investigation tooling (`agents/chw-investigate/` + `chw-mobile/` Ollama+Qwen2.5), and partner-system MCP exposure (`mcp/classifier-server/`, `mcp/imci-rag-server/`, `mcp/chw-routing-server/`). Each carve-out has its own README. None reaches the caregiver runtime.

## Architecture overview

This is the target design; see [Current status](#current-status) for what is live.

```mermaid
flowchart LR
    M[Caregiver phone<br/>WhatsApp voice note] -->|webhook| W[Web server<br/>Next.js 14<br/>App Router]
    W -->|HMAC verify| V[Meta WhatsApp<br/>Cloud API]
    W -->|audio upload| S[(Supabase Storage<br/>private bucket)]
    W -->|POST audio| C[Modal CPU<br/>Wav2Vec2 int8 ONNX<br/>~5s inference]
    C -->|class, confidence,<br/>spectrogram| W
    W -->|embedding query| R[(Supabase pgvector<br/>WHO IMCI corpus)]
    R -->|top-k chunks| W
    W -->|deterministic lookup| D{Severity Rules<br/>NO LLM at runtime}
    D -->|stock script key| T[Bangla TTS<br/>GCP bn-IN WaveNet<br/>content-hash cached]
    T -->|signed URL| W
    W -->|text + audio| V
    V -->|reply| M
    D -->|if escalate| E[PostGIS<br/>nearest_chw<br/>Haversine]
    E -->|alert| CHW[/CHW Dashboard<br/>+ WhatsApp ping/]
    W -->|every step| A[(Append-only<br/>audit_log)]

    classDef red fill:#fee,stroke:#c00,color:#000
    classDef green fill:#efe,stroke:#080,color:#000
    classDef blue fill:#eef,stroke:#008,color:#000
    class D red
    class A,S,R green
    class C,T blue
```

**8 AI-native layers:**

| Layer | Technology | Notes |
|---|---|---|
| User Interaction | Meta WhatsApp Cloud API (direct) | Built; not connected |
| Audio Preprocessing | YAMNet cough detection in the browser; server-side processing planned | Used in the web demo. Detects the sound of a cough, not illness |
| AI Intelligence | Wav2Vec2-XLSR-53 → int8 ONNX (6 classes) | Planned; not deployed. Optional chest X-ray model is a scaffold |
| Knowledge Retrieval | Supabase Postgres, 10 sample WHO IMCI passages | Search by meaning works on the samples; the full handbook is not loaded |
| Decision Layer | Deterministic multi-modal severity table | **No LLM at runtime.** CXR override → tachypnea override → audio-class → fail-closed. Draft stock Bangla scripts. |
| Agent Orchestration | PostGIS Haversine | Nearest-CHW lookup; uses a default Bogura location until caregiver location is collected |
| Data Infrastructure | Supabase Postgres + append-only audit_log + Parquet export | Hosted in the EU (Ireland). Export is not scheduled yet. |
| Deployment | Docker on a VPS + Supabase; Modal CPU + GCP TTS planned | Estimated ~$0.003 per interaction. 3 MCP servers online for partner systems, none connected yet ([how to use them](mcp/README.md)). |

## Quick start

```bash
cd babypulmo
npm install
cp .env.example .env.local            # fill in keys; see "Clinical content" below
```

### Database
Open Supabase SQL editor → paste `supabase/schema.sql` → run. Then `supabase/seed_imci.sql` (small seed). The full WHO IMCI corpus is not ingested yet.

### Classifier (Phase 2 — train + deploy)
```bash
# 1. Train (Google Colab T4, ~2hr unattended)
# Upload colab/train_wav2vec2.py → Run all → download babypulmo_wav2vec2_int8.onnx

# 2. Deploy to Modal (free CPU tier)
modal deploy colab/deploy_modal.py
# → produces a URL → paste into CLASSIFIER_ENDPOINT in .env.local
```

### Clinical content (private)
Draft Bangla scripts and severity rules are in `clinical/` for demos only; they are not clinician-reviewed. Reviewed content belongs in the private `BabyPulmo/clinical-content` repo. Load into env vars:

```bash
git clone git@github.com:BabyPulmo/clinical-content.git /tmp/cc
export STOCK_BANGLA_JSON=$(jq -c . /tmp/cc/stock-bangla.json)
export SEVERITY_RULES_JSON=$(jq -c . /tmp/cc/severity-rules.json)
```

Then add both to GitHub Secrets (see `deploy/DEPLOY-VPS.md`).

### Run
```bash
npm run dev        # local on :3000
# production: merging to main deploys to the VPS (.github/workflows/deploy.yml)
```

## What's in this repo

```
babypulmo/
├── app/
│   ├── api/
│   │   ├── webhook/whatsapp/route.ts          # Meta WhatsApp Cloud API ingress
│   │   ├── classify/route.ts                  # Classifier proxy (testing)
│   │   ├── chw/investigate/route.ts           # LangGraph-driven CHW investigation
│   │   └── docs/audit-manifest/route.ts       # DuckDB-WASM Parquet manifest
│   ├── chw/
│   │   ├── page.tsx                           # CHW alerts dashboard
│   │   └── investigate/page.tsx               # Agentic investigation dashboard (Phase 3F)
│   ├── docs/
│   │   ├── page.tsx                           # Live /docs module
│   │   └── sections/AuditAnalytics.tsx        # DuckDB-WASM analytics cell
│   ├── page.tsx                               # Landing
│   └── layout.tsx
├── lib/
│   ├── supabase.ts                            # Supabase client
│   ├── classifier.ts                          # Modal classifier wrapper (reads breathsPerMin)
│   ├── respiratory-rate.ts                    # Envelope-peak BPM + WHO IMCI tachypnea (Phase 0)
│   ├── cxr-vision.ts                          # TorchXrayVision DenseNet121 client (Phase 3A)
│   ├── whisper.ts                             # Bangla onboarding ASR client + age parser (Phase 2F+3E)
│   ├── guidance-search.ts                     # Search by meaning over the sample passages
│   ├── mcp-public.ts                          # The 3 MCP servers hosted at /api/mcp/<name>
│   ├── rag.ts                                 # Contextual RAG + Hybrid Search + Cohere rerank
│   ├── claude.ts                              # decideSeverityMultiModal (CXR / tachypnea / audio overrides)
│   ├── tts.ts                                 # GCP Bangla TTS + content-hash cache + stock library
│   ├── whatsapp.ts                            # Meta WhatsApp Cloud API + HMAC verify
│   ├── escalation.ts                          # PostGIS nearest-CHW routing
│   ├── audit.ts                               # Append-only audit log writer
│   └── types.ts                               # ChildProfile, MultiModalInput, CxrSignal, etc.
├── mcp/                                       # Earlier local versions of the MCP servers (stdio)
│   ├── classifier-server/                     #   classify_cough, score_severity, find_nearest_chw
│   ├── imci-rag-server/                       #   query_imci, query_imci_contextual, list_imci_sections, get_dosing
│   └── chw-routing-server/                    #   nearest_chw, chw_load_balance
├── agents/                                    # Phase 2/3 — LangGraph orchestrations
│   ├── langgraph-eval/                        #   Build-time synthetic eval generator
│   └── chw-investigate/                       #   CHW investigation dashboard agent (read-only RLS)
├── federated/                                 # Phase 3B — Flower federated learning scaffold
│   ├── flower-server.py                       #   FedAvg aggregation
│   ├── hospital-client.py                     #   Hospital-side client (no raw audio leaves LAN)
│   └── README.md
├── chw-mobile/                                # Phase 2C — Ollama + Qwen2.5 CHW offline LLM
│   ├── ollama-config.yaml
│   ├── triage-investigate.md                  #   Bangla system prompt
│   └── README.md
├── mobile/                                    # Phase 3C — Edge distillation + GGUF plan
│   └── README.md
├── scripts/
│   ├── build-contextual-chunks.ts             # Phase 1A — Claude-prefixed Contextual RAG ingest
│   ├── export-audit-parquet.ts                # Phase 1D — Lakehouse Parquet exporter (run manually)
│   └── dp-export.ts                           # Phase 3D — OpenDP Laplace-noised aggregate exporter
├── colab/
│   ├── train_wav2vec2.py                      # Fused pediatric Wav2Vec2 fine-tune + SpecAugment
│   ├── deploy_modal.py                        # Deploy int8 ONNX → Modal CPU
│   ├── cxr_vision_modal.py                    # Phase 3A — TorchXrayVision DenseNet121
│   ├── deploy_whisper_modal.py                # Phase 2F — Whisper large-v3 Bangla
│   └── distill_to_mobile.py                   # Phase 3C — Wav2Vec2 → MobileNetV3 distillation
├── deploy/
│   ├── n8n/                                   # Phase 2B — Self-hosted n8n + workflows
│   │   ├── docker-compose.yml
│   │   └── workflows/brac-weekly-export.json
│   └── classifier/                            # Modal app
├── supabase/
│   ├── schema.sql                             # Tables + RLS + pgvector + PostGIS + RPCs
│   └── seed_imci.sql                          # IMCI chunks + context column + tsvector + hybrid match
├── docs/
│   ├── BMAD_PRD.md                            # Phase 2G — BMAD-METHOD PRD
│   ├── KIRO_SPEC.md                           # Phase 2G — AWS Kiro spec-driven AI-DLC
│   ├── N8N_WORKFLOWS.md                       # Phase 2B
│   ├── DP_ANALYSIS.md                         # Phase 3D — Differential privacy methodology
│   └── CXR_README.md                          # Phase 3A — CXR vision rationale + override rule
├── ARCHITECTURE.md                            # 8-layer + §3 carve-out (LLM allow-list)
├── COSTS.md                                   # Per-call cost breakdown
├── DEPLOY.md                                  # Runbook
└── README.md
```

For the full carve-out rationale (where LLMs ARE allowed in the project and where they NEVER reach), see [`ARCHITECTURE.md` §3](./ARCHITECTURE.md#3-architectural-carve-out--where-llms-are-allowed-and-why-caregivers-still-never-see-one).

## Intended flow

This is how screening will work once the missing parts are connected.

1. A caregiver sends a 30-second cough voice note on WhatsApp.
2. The webhook verifies Meta's signature and stores the audio in a private bucket.
3. The classifier returns a cough class and confidence. If it is unavailable, the caregiver is told so and directed to a health worker; no simulated result is sent.
4. Fixed rules in `lib/claude.ts` decide the severity. **No LLM call.**
5. The caregiver receives text and Bangla audio from a pre-written script.
6. If the rules call for it, the nearest CHW is alerted on WhatsApp and the dashboard.
7. The inputs and the decision are written to the audit log.

## Critical design decisions

**Rules-gated severity, no runtime LLM.** Escalation is a fixed table over the classifier output, so the same inputs always give the same decision.

**Decision support, not a diagnostic device.** Guidance describes signs and tells the caregiver when to seek care.

**Human in the loop.** Severe results are routed to a real CHW. There is no automated treatment.

**Clinical review before use.** Guidance scripts and severity rules are drafts until a clinician approves them.

## Accuracy

**No accuracy has been measured, because no trained model has been released.** Planning estimates for pneumonia sensitivity are 70–78% on lab recordings and 58–68% in the field. They are targets to test, not results.

## License

Code: MIT ([`LICENSE`](./LICENSE)). No model weights are published. Public datasets used under their respective licenses (Coswara CC BY 4.0, COUGHVID CC BY 4.0). WHO IMCI is public. Clinical content (private repo) is proprietary.
