/**
 * Homepage contact form. Hands the note to the private engine, which emails it to us.
 * The page falls back to the visitor's email app whenever this doesn't answer ok.
 * Uses LEAD_ENGINE_URL and LEAD_ENGINE_SECRET, set in Vercel.
 */
const FIELDS = { name: 100, email: 200, phone: 40, website: 200, project_type: 200, project_brief: 4000 };

const clean = (v, max) =>
  typeof v === "string" ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false });
  }
  let body;
  try { body = req.body; } catch { body = null; }
  if (!body || typeof body !== "object" || Array.isArray(body)) return res.status(400).json({ ok: false });
  if (clean(body.fax, 50)) return res.status(200).json({ ok: true });

  const note = Object.fromEntries(Object.entries(FIELDS).map(([k, max]) => [k, clean(body[k], max)]));
  for (const k of ["name", "email", "phone", "website", "project_type"]) note[k] = note[k].replace(/\n/g, " ");
  // City landing pages say where the note came from. It rides on project_type so the engine needs no change.
  const city = clean(body.city, 40);
  if (/^[A-Za-z ]+$/.test(city)) note.project_type = [note.project_type, `Sent from the ${city} page`].filter(Boolean).join(" | ");
  if (!note.name || !note.project_brief || !/^[^\s@,;<>"]+@([a-z0-9-]+\.)+[a-z]{2,}$/i.test(note.email)) {
    return res.status(400).json({ ok: false });
  }
  const { LEAD_ENGINE_URL: url, LEAD_ENGINE_SECRET: secret } = process.env;
  if (!url || !secret) return res.status(503).json({ ok: false });
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, type: "contact", note }),
      signal: AbortSignal.timeout(20000),
    });
    const saved = await r.json();
    if (!r.ok || saved.ok !== true) throw new Error(`engine ${r.status}`);
  } catch (err) {
    console.error("note not delivered:", err.message);
    return res.status(502).json({ ok: false });
  }
  return res.status(200).json({ ok: true });
};
