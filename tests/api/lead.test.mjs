// Run: node --test tests/api/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const handler = createRequire(import.meta.url)("../../api/lead.js");

const base = {
  need: "commercial", budget: "100k_300k", timeline: "1_3m", hired: "often", name: "Test Lead",
  email: "Test@Example.com", role: "VP Marketing", company: "Example Co", website: "example.com",
  region: "New York", eventId: "e1", source: { utm_source: "meta", junk: "x" }, fbp: "fb.1.123.456",
};
const ENV = ["VERCEL_ENV", "LEAD_ENGINE_URL", "LEAD_ENGINE_SECRET", "BOOKING_URL", "GUIDE_URL", "META_PIXEL_ID", "META_CAPI_TOKEN"];
const realFetch = globalThis.fetch;
afterEach(() => { ENV.forEach((k) => delete process.env[k]); globalThis.fetch = realFetch; });

async function call(body, { env = {}, method = "POST", headers = {}, engine = { ok: true }, engineStatus = 200 } = {}) {
  Object.assign(process.env, env);
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) });
    const meta = url.includes("graph.facebook.com");
    return new Response(JSON.stringify(meta ? {} : engine), { status: meta ? 200 : engineStatus });
  };
  const out = { headers: {} };
  const res = {
    setHeader: (k, v) => { out.headers[k] = v; },
    status(c) { out.status = c; return this; },
    json(j) { out.json = j; return this; },
  };
  await handler({ method, body, headers }, res);
  return { ...out, calls };
}
const live = { VERCEL_ENV: "production", LEAD_ENGINE_URL: "https://engine.test", LEAD_ENGINE_SECRET: "s", BOOKING_URL: "https://book.test", GUIDE_URL: "https://guide.test" };

test("qualified lead is saved and gets the calendar", async () => {
  const r = await call(base, { env: live });
  assert.equal(r.json.route, "qualified");
  assert.equal(r.json.bookingUrl, "https://book.test");
  assert.equal(r.calls[0].body.lead.email, "test@example.com");
  assert.deepEqual(r.calls[0].body.lead.source, { utm_source: "meta" });
});
test("under the minimum never sees the calendar", async () => {
  const r = await call({ ...base, budget: "under_20k" }, { env: live });
  assert.equal(r.json.route, "nurture");
  assert.equal("bookingUrl" in r.json, false);
});
test("under the minimum in Utah goes to a person, no calendar", async () => {
  const r = await call({ ...base, budget: "under_20k", region: "Utah" }, { env: live });
  assert.equal(r.json.route, "review");
  assert.equal("bookingUrl" in r.json, false);
});
test("social gets the calendar from $10K, everything else from $20K", async () => {
  const route = async (need, budget, region = "New York") => {
    const r = await call({ ...base, need, budget, region }, { env: live });
    assert.equal("bookingUrl" in r.json, r.json.route === "qualified");
    return r.json.route;
  };
  assert.equal(await route("social", "10k_20k"), "qualified");
  assert.equal(await route("social", "10k_20k", "Utah"), "qualified");
  assert.equal(await route("social", "under_10k"), "nurture");
  assert.equal(await route("social", "under_20k"), "nurture");
  assert.equal(await route("social", "20k_50k"), "qualified");
  for (const need of ["commercial", "brand_film", "agency", "unsure"]) {
    assert.equal(await route(need, "10k_20k"), "nurture");
    assert.equal(await route(need, "under_10k", "Utah"), "review");
    assert.equal(await route(need, "20k_50k"), "qualified");
  }
});
test("the guide link is never handed out", async () => {
  for (const budget of ["under_10k", "10k_20k", "100k_300k"]) {
    const r = await call({ ...base, budget }, { env: live });
    assert.equal(JSON.stringify(r.json).includes("guide"), false);
  }
});
test("the visitor cannot pick their own route", async () => {
  const r = await call({ ...base, budget: "under_20k", route: "qualified" }, { env: live });
  assert.equal(r.calls[0].body.lead.route, "nurture");
});
test("bad fields are refused and nothing is sent", async () => {
  const r = await call({ ...base, email: "nope", budget: "free" }, { env: live });
  assert.equal(r.status, 400);
  assert.deepEqual(r.json.fields.sort(), ["budget", "email"]);
  assert.equal(r.calls.length, 0);
});
test("bots are dropped", async () => {
  const r = await call({ ...base, fax: "1" }, { env: live });
  assert.equal(r.calls.length, 0);
});
test("engine failure is reported, never a fake success", async () => {
  assert.equal((await call(base, { env: live, engineStatus: 500 })).status, 502);
  assert.equal((await call(base, { env: live, engine: { ok: false } })).status, 502);
});
test("production with no engine refuses; preview says test", async () => {
  assert.equal((await call(base, { env: { VERCEL_ENV: "production" } })).status, 503);
  delete process.env.VERCEL_ENV;
  const r = await call(base, { env: { VERCEL_ENV: "preview" } });
  assert.equal(r.json.mode, "test");
  assert.equal(r.calls.length, 0);
});
test("Meta gets a hashed email and deduplicating ids", async () => {
  const r = await call(base, { env: { ...live, META_PIXEL_ID: "1", META_CAPI_TOKEN: "t" } });
  const meta = r.calls[1].body;
  assert.deepEqual(meta.data.map((d) => [d.event_name, d.event_id]), [["Lead", "e1"], ["QualifiedLead", "e1.q"]]);
  assert.match(meta.data[0].user_data.em[0], /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify(meta).includes("example.com\""), false);
});
test("privacy signal turns Meta off", async () => {
  const r = await call(base, { env: { ...live, META_PIXEL_ID: "1", META_CAPI_TOKEN: "t" }, headers: { "sec-gpc": "1" } });
  assert.equal(r.calls.length, 1);
});
test("an unreachable Meta does not lose the lead", async () => {
  Object.assign(process.env, live, { META_PIXEL_ID: "1", META_CAPI_TOKEN: "t" });
  globalThis.fetch = async (u) => { if (u.includes("facebook")) throw new Error("down"); return new Response('{"ok":true}'); };
  let status; const res = { setHeader() {}, status(c) { status = c; return this; }, json() { return this; } };
  await handler({ method: "POST", body: base, headers: {} }, res);
  assert.equal(status, 200);
});
