# WhatsApp setup (Meta WhatsApp Cloud API)

How to connect a WhatsApp number to Baby Pulmo so a caregiver's voice note
reaches `app/api/webhook/whatsapp/route.ts` and gets a reply.

You need: a Facebook account, a Meta Business portfolio, and admin access to the
GitHub repo `BabyPulmo/babypulmo` (to set Actions secrets).

---

## 1. Create the Meta app (about 10 minutes)

1. Go to <https://developers.facebook.com/apps> → **Create app**.
2. Use case: **Connect with customers through WhatsApp**. Attach it to your Business portfolio.
3. In the app, open **WhatsApp → API Setup**. Meta gives you a **test phone number**
   for free. Use it first; move to a real number in step 6.
4. On the same page, under **To**, add your own phone number as a test recipient and
   confirm the code Meta sends you. (The test number can only message up to 5 numbers
   you register here.)

Write down from **API Setup**:

| Value | Where | GitHub secret |
|---|---|---|
| Phone number ID | "Phone number ID" under the From number | `WHATSAPP_PHONE_NUMBER_ID` |
| WhatsApp Business Account ID | "WhatsApp Business Account ID" | (only for templates, step 7) |

And from **App settings → Basic**:

| Value | GitHub secret |
|---|---|
| App secret (click **Show**) | `WHATSAPP_APP_SECRET` |

## 2. Create a permanent access token

The token on the API Setup page expires after 24 hours. Use a system user token:

1. <https://business.facebook.com/settings> → **Users → System users** → **Add**, role **Admin**.
2. **Add assets** → your app → **Full control**. Also add the WhatsApp account under
   **Accounts → WhatsApp accounts → Add people**.
3. On the system user, **Generate new token** → choose the app → expiry **Never** →
   permissions `whatsapp_business_messaging` and `whatsapp_business_management`.
4. Copy the token once. It goes into the GitHub secret `WHATSAPP_ACCESS_TOKEN`.

## 3. Choose a verify token

Any long random string you make up, used once by Meta to confirm the webhook URL.
Generate one with:

```bash
openssl rand -hex 24
```

It goes into the GitHub secret `WHATSAPP_VERIFY_TOKEN`. The webhook rejects an empty
token, so this must be set before step 5.

## 4. Put the secrets in GitHub and deploy

GitHub → `BabyPulmo/babypulmo` → **Settings → Secrets and variables → Actions** →
**New repository secret** for each:

| Secret | Value |
|---|---|
| `WHATSAPP_ACCESS_TOKEN` | system user token (step 2) |
| `WHATSAPP_PHONE_NUMBER_ID` | phone number ID (step 1) |
| `WHATSAPP_APP_SECRET` | app secret (step 1); already exists, update it if the app is new |
| `WHATSAPP_VERIFY_TOKEN` | your random string (step 3) |
| `WHATSAPP_GRAPH_VERSION` | optional; leave unset to use `v21.0` |

Then deploy: GitHub → **Actions → Deploy to VPS → Run workflow** (mode `update`).
`.github/workflows/deploy.yml` writes the secrets into the server's `.env.production`.

## 5. Connect the webhook

In the Meta app: **WhatsApp → Configuration → Webhook → Edit**:

- **Callback URL:** `https://babypulmo.com/api/webhook/whatsapp`
- **Verify token:** the same string as `WHATSAPP_VERIFY_TOKEN`

Click **Verify and save**. If it fails, the site is not yet running with the new
secret: re-run the deploy and try again.

Then under **Webhook fields**, **Subscribe** to `messages`.

Quick check from your laptop (should print `ok-test`, then `forbidden`):

```bash
curl "https://babypulmo.com/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=ok-test"; echo
curl "https://babypulmo.com/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=x"; echo
```

## 6. Test the flow

From the phone you registered in step 1, send a WhatsApp message to the test number:

| You send | Expected reply |
|---|---|
| `hi` | Bangla greeting asking for a cough voice note |
| `৮ মাস` or `2 years` (child's age, with its unit) | "ধন্যবাদ! … মাস …" confirmation. A bare number is asked again |
| Shared location | Confirmation. Needs the `latitude` and `longitude` columns in `supabase/schema.sql` |
| a voice note | **Until a cough model is deployed:** the "screening temporarily unavailable, see a health worker" notice. **With a model:** a result card + Bangla guidance |

What the reply depends on:

- **Cough model.** With no `CLASSIFIER_ENDPOINT`, the webhook never invents a result;
  it sends the honest unavailable notice (`lib/tts.ts::SCREENING_UNAVAILABLE_BANGLA`).
- **Bangla audio.** Replies are text plus an audio clip only if the clip is in the
  Supabase `recordings` bucket under `tts-cache/`. The new Supabase project starts
  empty: run `scripts/tts-manifest.ts` → `scripts/prerender_tts.py` →
  `scripts/upload-tts-cache.ts` to fill it. Text replies work without it.
- **CHW alerts.** Severe results message the nearest CHW from the `chws` table. The
  demo rows from `supabase/seed_demo.sql` use deliberately invalid numbers, so no
  alert reaches a real person. Add real CHWs only with their consent.

To see what happened, check the server logs:

```bash
ssh fintant-vps 'cd /opt/babypulmo/deploy && docker compose logs --tail=100 web'
```

## 7. Going live with a real number (later)

1. **Business verification:** Business settings → Security center → Start verification.
2. **Add a real phone number** in WhatsApp → API Setup → Add phone number. The number
   must not be registered on the WhatsApp app. Update `WHATSAPP_PHONE_NUMBER_ID`.
3. **Display name** approval for "Baby Pulmo".
4. **Message templates:** replies within 24 hours of the caregiver's message are free
   service messages. CHW alerts are business-initiated, so they need approved
   **utility** templates. `scripts/submit-templates.ts` submits them; it reads
   `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_WABA_ID` and `STOCK_BANGLA_JSON`.
5. **Payment method** on the WhatsApp account for paid conversations.

## Local development note

The code reads `WHATSAPP_*` names (see `.env.example`). If your local `.env` has
`META_WHATSAPP_*` lines, rename them, or WhatsApp will not work locally.
`scripts/submit-templates.ts` is the one exception: it still reads the `META_` names.
