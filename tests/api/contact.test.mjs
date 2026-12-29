// Run: node --test tests/api/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const handler = createRequire(import.meta.url)("../../api/contact.js");
const realFetch = globalThis.fetch;
afterEach(() => { delete process.env.LEAD_ENGINE_URL; delete process.env.LEAD_ENGINE_SECRET; globalThis.fetch = realFetch; });
const good = { name: "Test\nName", email: "t@example.com", project_brief: "Line one\nLine two" };
async function call(body, { env = true, engine = { ok: true } } = {}) {
  if (env) Object.assign(process.env, { LEAD_ENGINE_URL: "https://engine.test", LEAD_ENGINE_SECRET: "s" });
  const calls = [];
  globalThis.fetch = async (u, o) => { calls.push(JSON.parse(o.body)); return new Response(JSON.stringify(engine)); };
  const out = { calls };
  const res = { setHeader() {}, status(c) { out.status = c; return this; }, json(j) { out.json = j; return this; } };
  await handler({ method: "POST", body, headers: {} }, res);
  return out;
}
test("a note is delivered, phone optional", async () => {
  const r = await call(good);
  assert.equal(r.json.ok, true);
  assert.equal(r.calls[0].type, "contact");
  assert.equal(r.calls[0].note.name, "Test Name");
  assert.equal(r.calls[0].note.project_brief, "Line one\nLine two");
});
test("failures never claim success", async () => {
  assert.equal((await call(good, { env: false })).json.ok, false);
  assert.equal((await call(good, { engine: { ok: false } })).json.ok, false);
  assert.equal((await call({ ...good, email: "nope" })).status, 400);
});
test("bots are dropped quietly", async () => {
  const r = await call({ ...good, fax: "1" });
  assert.equal(r.json.ok, true);
  assert.equal(r.calls.length, 0);
});
test("city pages say where the note came from", async () => {
  const r = await call({ ...good, project_type: "Spot", city: "San Diego", source: "city page" });
  assert.equal(r.calls[0].note.project_type, "Spot | Sent from the San Diego page");
  const bare = await call({ ...good, city: "Denver" });
  assert.equal(bare.calls[0].note.project_type, "Sent from the Denver page");
  const junk = await call({ ...good, city: "<b>x</b>" });
  assert.equal(junk.calls[0].note.project_type, "");
});
