import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../app/api/mcp/[server]/route";

async function call(server: string, method: string, params: object = {}) {
  const req = new NextRequest(`http://localhost/api/mcp/${server}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  });
  const res = await POST(req, { params: { server } });
  return { status: res.status, body: await res.json() };
}

const NO_SIGNS = {
  not_feeding: false, vomits_everything: false, convulsions: false,
  lethargic: false, chest_indrawing: false, stridor: false
};
const check = async (args: object) => (await call("rules", "tools/call", { name: "check_child", arguments: args })).body.result;

test("each server lists its tools, and an unknown one is refused", async () => {
  const tools = async (s: string) => (await call(s, "tools/list")).body.result.tools.map((t: { name: string }) => t.name);
  assert.deepEqual(await tools("rules"), ["check_child"]);
  assert.deepEqual(await tools("guidance"), ["search_guidance", "list_guidance"]);
  assert.deepEqual(await tools("routing"), ["nearest_health_worker"]);
  assert.equal((await call("toString", "tools/list")).status, 404);
});

test("check_child gives the same decision as the site", async () => {
  const fast = await check({ age_months: 10, breaths_per_minute: 53, ...NO_SIGNS });
  assert.equal(JSON.parse(fast.content[0].text).level, "health_worker_today");
  const danger = await check({ age_months: 10, breaths_per_minute: null, ...NO_SIGNS, convulsions: true });
  assert.equal(JSON.parse(danger.content[0].text).level, "hospital_now");
});

test("an unanswered danger sign is never treated as no", async () => {
  const { stridor: _stridor, ...incomplete } = NO_SIGNS;
  assert.equal((await check({ age_months: 10, breaths_per_minute: 30, ...incomplete })).isError, true);
  assert.equal((await check({ age_months: 1, breaths_per_minute: 40, ...NO_SIGNS })).isError, true);
});
