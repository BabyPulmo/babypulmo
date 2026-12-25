# Active context

Last updated 26 December 2026.

## Just finished

- `/demo` uses real cough detection and WHO IMCI-based rules instead of a simulated illness.
- WhatsApp flow made safe and covered by tests (`tests/webhook.test.ts`).
- Public pages and docs corrected to match what works.

## Next

1. Clinician review of the rules and Bangla scripts (`clinical/`).
2. WhatsApp credentials (`docs/WHATSAPP_SETUP.md`).
3. Clinician-labelled recordings from children under 5, then model training.

## Open questions

- Is the chest X-ray threshold of 0.6 right for children in Bangladesh?
- Should every critical result alert a health worker at any confidence? The code does this now.

## Rules to keep

No LLM in the caregiver path. Every claim cites a file. Never claim more than `README.md` does.
