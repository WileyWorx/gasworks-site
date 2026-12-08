/* /plan: two step qualifier, UTM capture, Meta Pixel (only when a pixel ID is configured). */
(() => {
  const form = document.querySelector("[data-plan-form]");
  const year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
  if (!form) return;

  const $ = (sel) => document.querySelector(sel);
  const store = {
    get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* storage blocked */ } },
  };

  /* Region list */
  const STATES = "Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,District of Columbia,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Rhode Island,South Carolina,South Dakota,Tennessee,Texas,Utah,Vermont,Virginia,Washington,West Virginia,Wisconsin,Wyoming,Outside the US".split(",");
  const region = $("[data-plan-region]");
  STATES.forEach((s) => region.add(new Option(s, s)));

  /* First touch wins for the visit, so moving between pages keeps the ad credit. */
  const params = new URLSearchParams(location.search);
  const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"];
  let source = null;
  try { source = JSON.parse(store.get("gw-source") || "null"); } catch { source = null; }
  if (!source || KEYS.some((k) => params.get(k))) {
    source = {};
    KEYS.forEach((k) => { if (params.get(k)) source[k] = params.get(k).slice(0, 300); });
    if (params.get("fbclid")) source.fbclid_at = Date.now();
    try { source.referrer = document.referrer ? new URL(document.referrer).hostname : ""; } catch { source.referrer = ""; }
    store.set("gw-source", JSON.stringify(source));
  }

  /* Pixel: off unless configured, and off when the browser asks not to be tracked. */
  const optedOut = navigator.globalPrivacyControl === true;
  const cookie = (n) => (document.cookie.match(new RegExp("(?:^|; )" + n + "=([^;]*)")) || [])[1] || "";
  const track = (...args) => { if (window.fbq) window.fbq(...args); };

  function loadPixel(id) {
    if (!id || optedOut || window.fbq) return;
    const n = (window.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
    window._fbq = n; n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
    const s = document.createElement("script");
    s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.append(s);
    window.fbq("init", id);
    window.fbq("track", "PageView");
  }

  fetch("/api/lead")
    .then((r) => (r.ok ? r.json() : null))
    .then((c) => {
      if (!c) return;
      loadPixel(c.pixelId);
      if (c.mode === "test") $("[data-plan-test]").hidden = false;
    })
    .catch(() => {});

  /* Steps and validation */
  const steps = [...form.querySelectorAll("[data-plan-step]")];
  const title = $("#plan-form-title");
  let moved = false;

  function show(n) {
    steps.forEach((s) => { s.hidden = s.dataset.planStep !== String(n); });
    $("[data-plan-progress]").textContent = `Step ${n} of 2`;
    title.textContent = n === 1 ? "Tell us what you’re planning" : "Where should we send the guide?";
    if (moved) {
      title.focus({ preventScroll: true });
      $("#start").scrollIntoView({ block: "start" });
    }
  }

  const site = (v) => /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v);

  function check(step) {
    let first = null;
    const seen = new Set();
    step.querySelectorAll("input[required], select[required]").forEach((el) => {
      if (seen.has(el.name)) return;
      seen.add(el.name);
      const radio = el.type === "radio";
      const value = radio
        ? (form.querySelector(`input[name="${el.name}"]:checked`) || {}).value || ""
        : el.value.trim();
      let ok = Boolean(value);
      if (ok && el.name === "email") ok = el.checkValidity() && /\.[a-z]{2,}$/i.test(value);
      if (ok && el.name === "website") ok = site(value);
      const err = form.querySelector(`[data-error-for="${el.name}"]`);
      err.hidden = ok;
      err.id = `plan-error-${el.name}`;
      const targets = radio ? [...form.querySelectorAll(`input[name="${el.name}"]`)] : [el];
      targets.forEach((t) => {
        t.setAttribute("aria-invalid", String(!ok));
        if (ok) t.removeAttribute("aria-describedby");
        else t.setAttribute("aria-describedby", err.id);
      });
      if (!ok && !first) first = el;
    });
    if (first) first.focus();
    return !first;
  }

  form.addEventListener("change", (e) => {
    const err = form.querySelector(`[data-error-for="${e.target.name}"]`);
    if (err && !err.hidden) {
      err.hidden = true;
      form.querySelectorAll(`[name="${e.target.name}"]`).forEach((t) => {
        t.removeAttribute("aria-invalid");
        t.removeAttribute("aria-describedby");
      });
    }
  });

  $("[data-plan-next]").addEventListener("click", () => {
    if (!check(steps[0])) return;
    moved = true;
    show(2);
  });
  $("[data-plan-back]").addEventListener("click", () => { moved = true; show(1); });

  /* Submit */
  const submit = $("[data-plan-submit]");
  const fail = $("[data-plan-fail]");
  const eventId = window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}.${Math.random()}`;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    /* Enter on step 1 should move forward, not post a half finished form. */
    if (!steps[0].hidden) { $("[data-plan-next]").click(); return; }
    if (submit.disabled) return;
    if (!check(steps[0])) { show(1); return; }
    if (!check(steps[1])) return;

    const lead = Object.fromEntries(new FormData(form).entries());
    lead.source = source;
    lead.eventId = eventId;
    lead.optedOut = optedOut;
    if (!optedOut) {
      lead.fbp = cookie("_fbp");
      lead.fbc = cookie("_fbc") || (source.fbclid ? `fb.1.${source.fbclid_at}.${source.fbclid}` : "");
    }

    fail.hidden = true;
    submit.disabled = true;
    submit.textContent = "Sending";
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || "failed");
      finish(data);
    } catch {
      fail.textContent = "That didn’t go through. Try again, or email hello@wearegasworks.com and we’ll send the guide.";
      fail.hidden = false;
      submit.disabled = false;
      submit.textContent = "Get the guide";
    }
  });

  const COPY = {
    qualified: ["You’re a fit. Pick a time.", "It’s a 20 minute call. You’ll leave with a rough scope, a budget range and a next step."],
    qualified_wait: ["You’re a fit.", "We’ll email you within one business day to set up your Campaign Planning Call."],
    review: ["Thanks. We’ll take a look.", "We’ll read through this and reply within one business day."],
    nurture: ["Thanks. Start with the guide.", "At this budget the guide will help more than a call with us would. It covers what to make first and how to get more out of it. When a bigger project comes up, we’d like to hear about it."],
  };

  const https = (u) => { try { return new URL(u).protocol === "https:"; } catch { return false; } };

  function finish(data) {
    const route = data.route;
    const canBook = route === "qualified" && https(data.bookingUrl);
    const [head, body] = COPY[route === "qualified" && !canBook ? "qualified_wait" : route] || COPY.review;
    form.hidden = true;
    $("[data-plan-result]").hidden = false;
    const t = $("[data-result-title]");
    t.textContent = head;
    $("[data-result-body]").textContent = body;

    if (https(data.guideUrl)) {
      const g = $("[data-result-guide]");
      g.href = data.guideUrl;
      g.hidden = false;
    } else {
      $("[data-result-body]").textContent += " The guide is on its way to your inbox.";
    }

    if (canBook) {
      const b = $("[data-result-book]");
      b.href = data.bookingUrl;
      b.hidden = false;
      const frame = document.createElement("iframe");
      frame.src = data.bookingUrl;
      frame.title = "Pick a time for your Campaign Planning Call";
      frame.loading = "lazy";
      const box = $("[data-result-calendar]");
      box.append(frame);
      box.hidden = false;
    }

    t.focus({ preventScroll: true });
    $("#start").scrollIntoView({ block: "start" });

    if (data.mode !== "test") {
      track("track", "Lead", {}, { eventID: eventId });
      if (route === "qualified") track("trackCustom", "QualifiedLead", {}, { eventID: `${eventId}.q` });
    }
  }
})();
