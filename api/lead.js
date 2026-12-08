/**
 * /plan lead intake. No dependencies.
 *
 * GET  → { pixelId, mode }            public config for the page
 * POST → validates, decides the route, hands the lead to the private engine,
 *        reports to Meta, returns { ok, route, bookingUrl? }
 *
 * The booking link is only ever returned to a qualified lead.
 * The guide link is never returned. A person decides who gets it, by email.
 *
 * Environment (all set in Vercel, none committed):
 *   LEAD_ENGINE_URL, LEAD_ENGINE_SECRET   where leads are stored (required in production)
 *   BOOKING_URL
 *   META_PIXEL_ID, META_CAPI_TOKEN, META_TEST_EVENT_CODE   optional
 */
const crypto = require("node:crypto");

const OPTIONS = {
  need: ["commercial", "brand_film", "social", "agency", "unsure"],
  /* under_20k is the old form's answer. Pages opened before the split still send it. */
  budget: ["under_10k", "10k_20k", "under_20k", "20k_50k", "50k_100k", "100k_300k", "300k_plus"],
  timeline: ["under_1m", "1_3m", "3_6m", "6m_plus"],
  hired: ["often", "once", "never"],
};
const TEXT = { name: 100, email: 200, role: 100, company: 120, website: 200, region: 60 };
const SOURCE = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "referrer"];

const clean = (v, max) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

function parseLead(body) {
  const lead = {};
  const missing = [];
  for (const [key, allowed] of Object.entries(OPTIONS)) {
    if (allowed.includes(body[key])) lead[key] = body[key];
    else missing.push(key);
  }
  for (const [key, max] of Object.entries(TEXT)) {
    lead[key] = clean(body[key], max);
    if (!lead[key]) missing.push(key);
  }
  lead.email = lead.email.toLowerCase();
  if (lead.email && !/^[^\s@,;<>"]+@([a-z0-9-]+\.)+[a-z]{2,}$/.test(lead.email)) missing.push("email");
  if (lead.website && !/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(lead.website)) missing.push("website");

  const src = body.source && typeof body.source === "object" ? body.source : {};
  lead.source = Object.fromEntries(SOURCE.map((k) => [k, clean(src[k], 300)]).filter(([, v]) => v));
  lead.eventId = clean(body.eventId, 80);
  return { lead, missing: [...new Set(missing)] };
}

const UNDER_MIN = ["under_10k", "10k_20k", "under_20k"];

/** The minimum is $20K, or $10K for social. Under it never gets a calendar. Utah goes to a person to decide. */
function routeLead(lead) {
  if (!UNDER_MIN.includes(lead.budget)) return "qualified";
  if (lead.need === "social" && lead.budget === "10k_20k") return "qualified";
  return lead.region === "Utah" ? "review" : "nurture";
}

const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");

function metaPayload({ lead, route, body, ip, userAgent, now, testCode }) {
  const user = { em: [sha256(lead.email)], client_user_agent: userAgent };
  if (ip) user.client_ip_address = ip;
  if (/^fb\.\d\.\d+\.[\w.-]+$/.test(body.fbp || "")) user.fbp = body.fbp;
  if (/^fb\.\d\.\d+\.[\w.-]+$/.test(body.fbc || "")) user.fbc = body.fbc;
  const event = (name, id) => ({
    event_name: name,
    event_id: id,
    event_time: Math.floor(now / 1000),
    action_source: "website",
    event_source_url: "https://wearegasworks.com/plan",
    user_data: user,
  });
  const data = [event("Lead", lead.eventId)];
  if (route === "qualified") data.push(event("QualifiedLead", `${lead.eventId}.q`));
  return testCode ? { data, test_event_code: testCode } : { data };
}

async function post(url, payload, ms) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(ms),
  });
  return { status: res.status, json: await res.json().catch(() => null), ok: res.ok };
}

async function handler(req, res) {
  const env = process.env;
  const live = Boolean(env.LEAD_ENGINE_URL && env.LEAD_ENGINE_SECRET);
  const testMode = !live && env.VERCEL_ENV !== "production";
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET") {
    return res.status(200).json({ pixelId: testMode ? "" : env.META_PIXEL_ID || "", mode: testMode ? "test" : "live" });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "method" });
  }

  let body;
  try { body = req.body; } catch { body = null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ ok: false, error: "body" });
  }

  /* Bots that fill the hidden field get a quiet, empty yes. */
  if (clean(body.fax, 50)) return res.status(200).json({ ok: true, route: "nurture" });

  const { lead, missing } = parseLead(body);
  if (missing.length) return res.status(400).json({ ok: false, error: "fields", fields: missing });

  const route = routeLead(lead);

  if (!testMode) {
    if (!live) return res.status(503).json({ ok: false, error: "not_configured" });
    try {
      const saved = await post(
        env.LEAD_ENGINE_URL,
        { secret: env.LEAD_ENGINE_SECRET, type: "lead", lead: { ...lead, route, form: "landing" } },
        20000
      );
      if (!saved.ok || !saved.json || saved.json.ok !== true) throw new Error(`engine ${saved.status}`);
    } catch (err) {
      console.error("lead not saved:", err.message);
      return res.status(502).json({ ok: false, error: "save" });
    }

    /* Ad reporting must never cost us the lead. */
    const optedOut = body.optedOut === true || req.headers["sec-gpc"] === "1";
    if (env.META_PIXEL_ID && env.META_CAPI_TOKEN && !optedOut && lead.eventId) {
      try {
        const payload = metaPayload({
          lead, route, body,
          ip: String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(),
          userAgent: req.headers["user-agent"] || "",
          now: Date.now(),
          testCode: env.META_TEST_EVENT_CODE,
        });
        const sent = await post(
          `https://graph.facebook.com/v23.0/${env.META_PIXEL_ID}/events`,
          { ...payload, access_token: env.META_CAPI_TOKEN },
          4000
        );
        if (!sent.ok) console.error("meta rejected event:", sent.status);
      } catch (err) {
        console.error("meta unreachable:", err.message);
      }
    }
  }

  const reply = { ok: true, route, mode: testMode ? "test" : "live" };
  if (route === "qualified") reply.bookingUrl = env.BOOKING_URL || "";
  return res.status(200).json(reply);
}

module.exports = handler;
Object.assign(module.exports, { parseLead, routeLead, metaPayload });
