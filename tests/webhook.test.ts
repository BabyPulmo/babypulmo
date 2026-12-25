// Runs the WhatsApp webhook end to end with every outside service replaced by a fake.
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { NextRequest } from "next/server";

Object.assign(process.env, {
  SEVERITY_RULES_JSON: readFileSync("clinical/severity-rules.json", "utf8"),
  STOCK_BANGLA_JSON: readFileSync("clinical/stock-bangla.json", "utf8"),
  NEXT_PUBLIC_SUPABASE_URL: "https://db.test",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
  SUPABASE_SERVICE_ROLE_KEY: "service",
  WHATSAPP_APP_SECRET: "secret",
  WHATSAPP_ACCESS_TOKEN: "token",
  WHATSAPP_PHONE_NUMBER_ID: "999",
  CLASSIFIER_ENDPOINT: "https://model.test/predict"
});
delete process.env.OPENAI_API_KEY;
delete process.env.GCP_TTS_API_KEY;
delete process.env.WHISPER_ENDPOINT;
console.error = console.warn = () => {};

const CAREGIVER = "8801700000001";
const CHW = "8801711111111";

let db: Record<string, any[]>;
let sent: { to: string; type: string; text?: { body: string } }[];
let profile: unknown;
let location: { latitude: number | null; longitude: number | null };
let model: unknown;
let chws: unknown[];
let fail: Set<string>;
let nearestArgs: any;

beforeEach(() => {
  db = {};
  sent = [];
  profile = { ageMonths: 12, sex: "O" };
  location = { latitude: null, longitude: null };
  model = { class: "pneumonia", confidence: 0.9 };
  chws = [{ chw_id: "chw-1", chw_name: "A", chw_whatsapp: `whatsapp:+${CHW}`, distance_km: 3.2 }];
  fail = new Set();
  nearestArgs = null;
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const method = init?.method ?? "GET";
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;

  if (url.host === "model.test") return model === null ? json({}, 503) : json(model);
  if (url.host === "graph.facebook.com") {
    if (!url.pathname.endsWith("/messages")) return json({ url: "https://media.test/a", mime_type: "audio/ogg" });
    if (fail.has(`send:${body.to}`)) return json({}, 500);
    sent.push(body);
    return json({});
  }
  if (url.host === "media.test") return new Response(new Uint8Array(10));
  assert.equal(url.host, "db.test", `unexpected request to ${url}`);

  if (url.pathname.startsWith("/storage/v1/object/sign/")) return json({ signedURL: "/signed" });
  if (url.pathname.startsWith("/storage/v1/object/list/")) return json([]);
  if (url.pathname.startsWith("/storage/")) return json({ Key: "k", Id: "i" });
  const table = url.pathname.replace("/rest/v1/", "");
  if (fail.has(`${method}:${table}`)) return json({ message: "database down", code: "XX000" }, 500);
  if (table === "rpc/find_nearest_chw") {
    nearestArgs = body;
    return json(chws);
  }
  if (table.startsWith("rpc/")) return json([]);
  if (table === "caregivers" && method === "GET") {
    return json(url.search.includes("latitude") ? location : { child_profile_json: profile });
  }
  if (table === "processed_messages") {
    db.claims ??= [];
    if (method === "DELETE") {
      db.claims = db.claims.filter((id) => `eq.${id}` !== url.searchParams.get("message_id"));
      return new Response(null, { status: 204 });
    }
    if (db.claims.includes(body.message_id)) return json({ code: "23505", message: "duplicate" }, 409);
    db.claims.push(body.message_id);
    return json(null, 201);
  }
  if (method !== "GET") (db[`${method}:${table}`] ??= []).push(body);
  return method === "GET" ? json([]) : json({ id: `${table}-1` }, 201);
}) as typeof fetch;

const audio = (id = "m1") => ({ id, from: CAREGIVER, timestamp: "0", type: "audio", audio: { id: "a", mime_type: "audio/ogg" } });
const text = (body: string, id = "m1") => ({ id, from: CAREGIVER, timestamp: "0", type: "text", text: { body } });

async function deliver(...messages: unknown[]): Promise<number> {
  const { POST } = await import("../app/api/webhook/whatsapp/route");
  const body = JSON.stringify({ entry: messages.map((m) => ({ changes: [{ value: { messages: [m] } }] })) });
  const signature = "sha256=" + createHmac("sha256", "secret").update(body).digest("hex");
  const res = await POST(
    new NextRequest("https://app.test/api/webhook/whatsapp", {
      method: "POST", body, headers: { "x-hub-signature-256": signature }
    })
  );
  return res.status;
}
const sentTo = (to: string) => sent.filter((m) => m.to === to);
const alerts = () => db["POST:alerts"] ?? [];
const auditTypes = () => (db["POST:audit_log"] ?? []).map((a) => a.event_type);

test("rejects a request that Meta did not sign", async () => {
  const { POST } = await import("../app/api/webhook/whatsapp/route");
  const res = await POST(
    new NextRequest("https://app.test/", { method: "POST", body: "{}", headers: { "x-hub-signature-256": "sha256=00" } })
  );
  assert.equal(res.status, 401);
});

test("a critical result reaches the health worker even at low confidence", async () => {
  model = { class: "pneumonia", confidence: 0.45 };
  assert.equal(await deliver(audio()), 200);
  assert.equal(alerts().length, 1);
  assert.equal(alerts()[0].severity, "critical");
  assert.equal(alerts()[0].status, "pending");
  assert.deepEqual(sentTo(CHW).map((m) => m.type), ["text", "audio"]);
  assert.match(sentTo(CAREGIVER)[0].text!.body, /CRITICAL: pneumonia/);
});

test("a normal result alerts nobody", async () => {
  model = { class: "healthy", confidence: 0.9 };
  await deliver(audio());
  assert.equal(alerts().length, 0);
  assert.equal(sentTo(CHW).length, 0);
  assert.equal(sentTo(CAREGIVER).length, 1);
});

test("the alert is kept when no health worker is found", async () => {
  chws = [];
  await deliver(audio());
  assert.equal(alerts()[0].chw_id, null);
  assert.equal(alerts()[0].status, "failed");
  assert.ok(auditTypes().includes("escalation_failed"));
  assert.match(sentTo(CAREGIVER)[0].text!.body, /CRITICAL/);
});

test("the caregiver still gets guidance when the alert fails", async () => {
  for (const problem of [`send:${CHW}`, "POST:alerts"]) {
    fail = new Set([problem]);
    sent = [];
    db = {};
    assert.equal(await deliver(audio()), 200);
    assert.ok(auditTypes().includes("escalation_failed"), problem);
    assert.match(sentTo(CAREGIVER)[0].text!.body, /CRITICAL/, problem);
  }
});

test("searches from the caregiver's location, and says so when it is unknown", async () => {
  await deliver(audio());
  assert.match(sentTo(CHW)[0].text!.body, /Distance: unknown/);

  location = { latitude: 23.7, longitude: 90.4 };
  sent = [];
  await deliver(audio("m2"));
  assert.deepEqual(nearestArgs, { caregiver_lat: 23.7, caregiver_lon: 90.4 });
  assert.match(sentTo(CHW)[0].text!.body, /Distance: 3.2 km/);
  assert.equal(alerts()[1].caregiver_location, "SRID=4326;POINT(90.4 23.7)");
});

test("saves a shared location", async () => {
  await deliver({ id: "m1", from: CAREGIVER, type: "location", location: { latitude: 23.7, longitude: 90.4 } });
  assert.deepEqual(db["PATCH:caregivers"], [{ latitude: 23.7, longitude: 90.4 }]);
  assert.equal(sentTo(CAREGIVER).length, 1);
});

test("saves an age in months, and asks again when the unit is missing", async () => {
  await deliver(text("৮ মাস"));
  assert.deepEqual(db["PATCH:caregivers"], [{ child_profile_json: { ageMonths: 8, sex: "O" } }]);

  db = {};
  await deliver(text("8", "m2"));
  assert.equal(db["PATCH:caregivers"], undefined);
  assert.match(sent.at(-1)!.text!.body, /মাস/);
});

test("sends the honest notice when the model is missing or answers in another shape", async () => {
  const { SCREENING_UNAVAILABLE_BANGLA } = await import("../lib/tts");
  for (const answer of [null, { cough_class: "pneumonia", confidence: 0.9 }, { class: "pneumonia" }, { class: "flu", confidence: 1 }]) {
    model = answer;
    sent = [];
    db = {};
    await deliver(audio());
    assert.deepEqual(sent.map((m) => m.text?.body), [SCREENING_UNAVAILABLE_BANGLA], JSON.stringify(answer));
  }
});

test("handles every message in a delivery, and each one only once", async () => {
  await deliver(text("8 months", "m1"), text("9 months", "m2"));
  await deliver(text("8 months", "m1"));
  assert.equal(db["PATCH:caregivers"].length, 2);
});

test("a failure is answered, or retried when even that fails", async () => {
  fail = new Set(["POST:caregivers"]);
  assert.equal(await deliver(audio()), 200);
  assert.match(sentTo(CAREGIVER)[0].text!.body, /abar try korun/);

  sent = [];
  fail.add(`send:${CAREGIVER}`);
  assert.equal(await deliver(audio("m2")), 500);
  fail = new Set();
  assert.equal(await deliver(audio("m2")), 200);
  assert.match(sentTo(CAREGIVER)[0].text!.body, /CRITICAL/);
});
