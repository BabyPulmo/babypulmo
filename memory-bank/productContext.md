# Product context

## The problem

Pneumonia is a leading cause of death for children under five in Bangladesh, and many families reach care late: the signs are hard to recognise, the clinic is far, and travel costs money. The bottleneck is **early recognition**, not treatment availability (amoxicillin is cheap and stocked at upazila level).

## Why WhatsApp + Bangla + voice

- **WhatsApp**: 60M+ Bangladeshi users; the only digital channel that reaches rural mothers reliably. Free service messages via Meta Cloud API (no Twilio markup).
- **Bangla**: text literacy among rural mothers is variable; **voice literacy is universal**. Caregivers send voice notes daily.
- **Voice cough sample**: the symptom is acoustic, the caregiver is already trained to send voice on WhatsApp, the AI processes 30s OGG without needing clinic equipment.

## Why a triage filter, not a diagnostic

We do not claim diagnosis. Every output frames as "the cough shows signs of X, see a doctor" — never "your child has X." Mandatory human-in-the-loop: every severe classification escalates to a real CHW with the original audio attached. Same regulatory posture as **ResApp Health** (Pfizer acquired AUD $179M, 2022).

Baby Pulmo is an upstream filter: every triggered case goes to a human who makes the clinical decision. A missed case can still cause harm by falsely reassuring a family, so guidance always says when to seek care, and the acceptable miss rate must be set with clinicians. False positives are bounded by CHW capacity, which the PostGIS load-balancer manages. See `../submissions/accuracy.md` for the full posture.

## Why each stack choice (the cough model and audio are planned, not deployed)

- **Wav2Vec2-XLSR-53** pretrained — multilingual audio encoder works on Bangla coughs without re-pretraining from scratch.
- **Fused Coswara + COUGHVID + ICBHI pediatric subset (≤5y)** — South-Asian respiratory data + global volume + age-matched chest sound, three open datasets compose to the deployment population.
- **Modal CPU int8 ONNX** — 2-vCPU container, scale-to-zero, ~$0.0003/call. GPU not justified for a 5-second classifier on a free-tier-feasible cost profile.
- **GCP `bn-IN-Wavenet-A`** TTS — content-hash cached >99% on the 7-script stock library. Audio is identical every time, so a CDN is the right answer; runtime LLM TTS would burn ~$0.005/call for variability we don't want.
- **Supabase Singapore region** — Bangladesh data residency (closest GCP/Supabase region).

## Why rules-gated, not LLM-generated, Bangla

The cost of a hallucinated Bangla phrase ("give your child this drug") is a dead child. The cost of pre-written scripts is that we ship 7 scripts instead of unlimited variety. The trade is obvious. Every word must be reviewed by a pediatrician before launch; the current scripts are drafts. See `babypulmo/ARCHITECTURE.md` §3 for the carve-out documenting where LLMs ARE allowed (never caregiver-facing).
