# AGENTS.md — Baby Pulmo

Cross-tool agent spec (Codex, Cursor, Continue, generic AGENTS.md consumers). For the full project context anchor, see `CLAUDE.md`.

## Project

Prototype for screening children's coughs over WhatsApp in rural Bangladesh. Planned flow: caregiver cough voice note → 6-class cough classifier → deterministic severity rules → reply from pre-written Bangla scripts → severe cases escalate to a CHW via PostGIS routing.

**Not true yet, so never claim it:** a trained cough classifier, a live WhatsApp number, clinician review of the scripts or rules, or an agreed pilot. See the status table in `README.md`.

## Setup

```bash
npm install
cp .env.example .env.local   # fill secrets per .env.example header comments
```

## Build / test commands

```bash
npm run dev          # Next.js dev server on :3000
npm run type-check    # tsc --noEmit
npm run lint         # eslint
npm run build        # production build
```

Run `npm test` for the suite in `tests/`. The build-time eval is in `agents/langgraph-eval/`.

## Code style

- TypeScript strict, no `any`.
- Server-side: Next.js App Router route handlers in `app/api/`.
- Audio + WhatsApp helpers live in `lib/` — prefer reusing `lib/whatsapp.ts`, `lib/rag.ts`, `lib/respiratory-rate.ts`, `lib/cxr-vision.ts`, `lib/whisper.ts`, `lib/claude.ts::decideSeverityMultiModal`, `lib/tts.ts::STOCK_BANGLA` over reimplementing.
- Tailwind for styling; no other CSS solutions.
- No backwards-compatibility shims for code that isn't yet released.

## Non-negotiable

**No LLM in the caregiver-facing runtime path.** Severity is the deterministic function `decideSeverityMultiModal()` in `lib/claude.ts`. Bangla replies come from pre-written scripts in `lib/tts.ts` (drafts until a clinician approves them). Never propose runtime LLM generation for caregiver replies. See `ARCHITECTURE.md` §3 for the carve-out describing where LLMs ARE allowed (build-time, one-shot ingest, CHW-side, partner MCP, federated, CXR vision).

## File-path discipline

Every claim cites a file path. Before claiming a feature exists, `grep` to confirm.

## Pointers

- `CLAUDE.md` — full project context, build commands, repo map.
- `ARCHITECTURE.md` — 8-layer system map + §3 carve-out.
- `docs/BMAD_PRD.md` + `docs/KIRO_SPEC.md` — spec-driven AI-DLC artifacts.
- `memory-bank/` — Cline Memory Bank pattern (6 files).
