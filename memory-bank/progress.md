# Progress

Last updated 26 December 2026. `README.md` has the same status in short form.

## Working

- Website and web demo: cough detection in the browser (`lib/cough-detector.ts`), then WHO IMCI-based rules (`lib/imci-check.ts`).
- Health worker dashboard with live demo alerts (`app/chw/page.tsx`).
- Fixed severity rules, with fast breathing always escalating (`lib/claude.ts`).
- Routing to the nearest health worker (`lib/escalation.ts`, `supabase/schema.sql`).
- Audit log (`supabase/schema.sql`).
- Automated tests on every pull request (`tests/`, `.github/workflows/test.yml`).

## Built, not connected

- WhatsApp screening (`app/api/webhook/whatsapp/route.ts`, `lib/screening.ts`): needs credentials and a cough model.
- 3 MCP servers (`mcp/`): no partner uses them yet.
- Audit export and the `/docs` analytics panel (`scripts/export-audit-parquet.ts`): not scheduled.
- IMCI retrieval (`lib/rag.ts`): 10 sample passages only.

## Scaffolds only

Chest X-ray, voice onboarding, offline health worker assistant, federated learning, differential privacy and on-device model (`colab/`, `chw-mobile/`, `federated/`, `mobile/`).

## Not done

- No cough model has been trained or released.
- No clinician has reviewed the Bangla scripts or severity rules.
- Bangla audio is not enabled.
- No ethics review has been filed and no pilot is agreed.
