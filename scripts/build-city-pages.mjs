#!/usr/bin/env node
/**
 * Builds /video-production/<city>.html from data/cities.json, and refreshes the
 * "Where we produce" footer line and sitemap entries. Output is committed.
 * Run after editing data/cities.json:  node scripts/build-city-pages.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = (p) => path.join(ROOT, p);
const read = (p) => fs.readFileSync(file(p), "utf8");
const SITE = "https://wearegasworks.com";
const cities = JSON.parse(read("data/cities.json"));

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PROJECTS = {
  lincoln: ["Lincoln", "Automotive"],
  mastercard: ["Mastercard", "Brand"],
  kiltech: ["Kiltech", "Commercial"],
  spin360: ["Spin360", "Product"],
  "amici-dion": ["Amici Dion", "Brand"],
  suunto: ["Suunto", "Outdoor product"],
  "live-events": ["Live events", "Multi camera"],
  broadcast: ["Broadcast", "Live sports"],
  powmow: ["Powder Mountain", "Destination", "/media/mill/powmow-poster.jpg", "/portfolio?cat=spotlights"],
  brighton: ["Brighton", "Destination", "/media/mill/brighton-poster.jpg", "/portfolio?cat=spotlights"],
};

const tile = (key) => {
  const [title, kind, poster = `/media/work/${key}-poster.jpg`, href = `/work/${key}`] = PROJECTS[key];
  return `            <li class="work-tile">
              <a class="work-tile__link" href="${href}">
                <img class="city-work__img" src="${poster}" alt="" width="1280" height="720" loading="lazy" decoding="async" />
                <span class="work-tile__meta city-work__meta">
                  <span class="work-tile__title">${title}</span>
                  <span class="work-tile__cat">${kind}</span>
                </span>
              </a>
            </li>`;
};

const cityLinks = (current) =>
  cities
    .map((c) =>
      c.slug === current
        ? `<span class="footer-cities__link" aria-current="page">${c.name}</span>`
        : `<a class="footer-cities__link" href="/video-production/${c.slug}">${c.name}</a>`
    )
    .join("\n          ");

const footerCities = (current) => `<!-- cities:start (scripts/build-city-pages.mjs) -->
        <nav class="footer-cities" aria-label="Where we produce">
          <span class="footer-cities__label">Where we produce</span>
          ${cityLinks(current)}
        </nav>
        <!-- cities:end -->`;

const faqs = (c) => [
  [
    `Do you have crews in ${c.name}?`,
    c.localCrew
      ? `Yes. We crew ${c.name} shoots with local people we trust and bring in our core team when the job calls for it.`
      : `We build the crew for each job. In ${c.name} that can mean local hires, our core team traveling in, or both.`,
  ],
  [
    `Can you shoot outside ${c.name}?`,
    `Yes. Gasworks produces nationwide and worldwide, so one team can carry your campaign across every market you’re in.`,
  ],
  [
    `Can our team watch the shoot from somewhere else?`,
    `Yes. We can set up a live feed from set so your team can watch and give notes from anywhere. It adds to the budget, and it can save you the cost of traveling in.`,
  ],
];

// The contact form comes from the homepage so the two never drift apart.
const home = read("index.html");
const formMatch = home.match(/<form class="inquiry-form"[\s\S]*?<\/form>\s*<div\s+class="inquiry-success"[\s\S]*?<\/div>/);
if (!formMatch) throw new Error("Contact form not found in index.html");

const page = (c) => {
  const url = `${SITE}/video-production/${c.slug}`;
  const title = `Commercial Video Production in ${c.name} | Gasworks`;
  const desc = `${c.intro} Nationwide crews, built for each job.`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: `Commercial video production in ${c.name}`,
        serviceType: "Commercial video production",
        description: c.intro,
        url,
        provider: { "@type": "Organization", name: "Gasworks", url: `${SITE}/` },
        areaServed: { "@type": "City", name: c.name },
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs(c).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ],
  };
  const form = formMatch[0].replace(
    '<div class="inquiry-form__grid">',
    `<input type="hidden" name="city" value="${c.name}" />\n            <input type="hidden" name="source" value="city page" />\n            <div class="inquiry-form__grid">`
  );
  return `<!doctype html>
<!-- Generated from data/cities.json by scripts/build-city-pages.mjs. Edit those, not this file. -->
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#1a1a1a" />
    <title>${title}</title>
    <meta name="description" content="${esc(desc)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Gasworks" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${esc(c.intro)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE}/media/brand/og-share.jpg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Still from Gasworks work" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/media/brand/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/media/brand/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="apple-touch-icon" href="/media/brand/favicon-180.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,400&family=Space+Grotesk:wght@500;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="/styles.css" />
    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
  </head>
  <body class="intro-done page-city">
    <a class="skip-link" href="#main">Skip to content</a>

    <div class="site-backdrop" aria-hidden="true">
      <div class="site-backdrop__base"></div>
      <div class="site-backdrop__orb site-backdrop__orb--1"></div>
      <div class="site-backdrop__orb site-backdrop__orb--2"></div>
      <div class="site-backdrop__orb site-backdrop__orb--3"></div>
      <div class="site-backdrop__mesh"></div>
      <div class="site-backdrop__vignette"></div>
      <div class="site-backdrop__grain"></div>
    </div>

    <header class="site-header is-scrolled" data-header>
      <div class="shell site-header__inner" data-header-tilt>
        <a class="wordmark" href="/" aria-label="Gasworks home">
          <img
            class="wordmark__lockup"
            src="/media/brand/logo-lockup-overlap-light.png"
            srcset="/media/brand/logo-lockup-overlap-light.png 1x, /media/brand/logo-lockup-overlap-light@2x.png 2x"
            width="84"
            height="28"
            alt="Gasworks"
          />
        </a>
        <button class="nav-toggle" type="button" aria-label="Menu" aria-expanded="false" aria-controls="site-nav" data-nav-toggle>
          <span class="nav-toggle__bar"></span>
          <span class="nav-toggle__bar"></span>
        </button>
        <nav id="site-nav" class="site-nav" aria-label="Primary">
          <a class="site-nav__link" href="/portfolio">Work</a>
          <a class="site-nav__link" href="/process">Process</a>
          <a class="site-nav__cta" href="#contact">Contact</a>
        </nav>
      </div>
    </header>

    <main id="main" class="page-stage" data-page-stage>
      <section class="city-hero">
        <div class="shell city-hero__grid">
          <div class="city-hero__copy">
            <h1 class="city-hero__title">Commercial video production in <span class="city-hero__name">${c.name}</span></h1>
            <p class="city-hero__intro">${c.intro}</p>
            <p class="city-hero__actions">
              <a class="btn btn--primary" href="#contact">Start a project</a>
              <a class="btn btn--ghost" href="#work">See the work</a>
            </p>
          </div>
          <div class="city-hero__media">
            <video data-process-loop data-src="/media/mill/${c.lead}.mp4" poster="/media/mill/${c.lead}-poster.jpg" width="860" height="484" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>
          </div>
        </div>
      </section>

      <section class="city-section" id="work" aria-labelledby="city-work-title">
        <div class="shell">
          <h2 class="section__title" id="city-work-title">Selected work</h2>
          <ul class="work-grid city-work" role="list">
${c.work.map(tile).join("\n")}
          </ul>
        </div>
      </section>

      <section class="city-section" aria-labelledby="city-ideas-title">
        <div class="shell">
          <h2 class="section__title" id="city-ideas-title">What we can make for ${c.name} brands</h2>
          <div class="city-ideas">
${c.ideas.map(([h, t]) => `            <div class="city-ideas__item">\n              <h3 class="city-ideas__title">${h}</h3>\n              <p class="city-ideas__text">${t}</p>\n            </div>`).join("\n")}
          </div>
          <p class="city-makes">We make campaigns, commercials, social content, photography and drone footage.</p>
        </div>
      </section>

      <section class="city-section" aria-labelledby="city-how-title">
        <div class="shell">
          <h2 class="section__title" id="city-how-title">How it works</h2>
          <ol class="city-steps">
            <li class="city-steps__item"><h3 class="city-steps__title">Scoping call</h3><p class="city-steps__text">Tell us what it’s for, where it runs and when you need it.</p></li>
            <li class="city-steps__item"><h3 class="city-steps__title">A clear bid</h3><p class="city-steps__text">The crew, the schedule and everything you get at the end, laid out before you commit. <a class="city-steps__link" href="/packages">See our packages</a></p></li>
            <li class="city-steps__item"><h3 class="city-steps__title">A crew built for the job</h3><p class="city-steps__text">Local or traveled in, picked because their work already fits yours.</p></li>
          </ol>
        </div>
      </section>
${
  c.filming
    ? `
      <section class="city-section" aria-labelledby="city-filming-title">
        <div class="shell city-filming">
          <h2 class="section__title" id="city-filming-title">Filming in ${c.name}</h2>
          <div class="city-filming__body">
${c.filming.text.map((t) => `            <p>${t}</p>`).join("\n")}
            <p><a class="city-filming__link" href="${c.filming.url}" rel="noopener">Permit details: ${c.filming.office}</a></p>
          </div>
        </div>
      </section>
`
    : ""
}
      <section class="city-section" aria-labelledby="city-faq-title">
        <div class="shell city-filming">
          <h2 class="section__title" id="city-faq-title">Good to know</h2>
          <dl class="city-faq">
${faqs(c).map(([q, a]) => `            <div class="city-faq__item"><dt>${q}</dt><dd>${a}</dd></div>`).join("\n")}
          </dl>
        </div>
      </section>

      <section id="contact" class="section section--inquiry" aria-labelledby="inquiry-heading">
        <div class="shell">
          <h2 id="inquiry-heading" class="section__title">Start a project in ${c.name}</h2>
          <p class="section__dek inquiry__dek">A brief, half an idea or just a date all work. It comes straight to our inbox.</p>
          <div class="inquiry-card" data-inquiry-root>
            <p class="inquiry-card__reachout">
              <a class="inquiry-card__link" href="mailto:hello@wearegasworks.com">hello@wearegasworks.com</a>
            </p>
            ${form}
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="shell site-footer__inner">
        <p class="footer__brand">
          <img
            class="footer__brand-mark"
            src="/media/brand/logo-wordmark-light.png"
            srcset="/media/brand/logo-wordmark-light.png 1x, /media/brand/logo-wordmark-light@2x.png 2x"
            width="160"
            height="22"
            alt="Gasworks"
          />
        </p>
        <nav class="footer__nav" aria-label="Footer links">
          <a class="footer__link" href="/process">Process</a>
          <span class="footer__sep" aria-hidden="true">·</span>
          <a class="footer__link" href="/privacy">Privacy</a>
          <span class="footer__sep" aria-hidden="true">·</span>
          <a class="footer__link" href="mailto:hello@wearegasworks.com">hello@wearegasworks.com</a>
        </nav>
        ${footerCities(c.slug)}
        <p class="footer__copy">© <span data-year></span> Gasworks. All rights reserved.</p>
      </div>
    </footer>

    <script src="/script.js" defer></script>
  </body>
</html>
`;
};

fs.mkdirSync(file("video-production"), { recursive: true });
for (const c of cities) fs.writeFileSync(file(`video-production/${c.slug}.html`), page(c));

const block = /<!-- cities:start[\s\S]*?<!-- cities:end -->/;
for (const name of ["index.html", "portfolio.html", "process.html", "packages.html"]) {
  const html = read(name);
  const next = block.test(html)
    ? html.replace(block, () => footerCities())
    : html.replace(/( *)<p class="footer__copy">/, (m, pad) => `${pad}${footerCities()}\n${m}`);
  if (!block.test(next)) throw new Error(`No footer in ${name}`);
  fs.writeFileSync(file(name), next);
}

const entries = cities.map((c) => `  <url>\n    <loc>${SITE}/video-production/${c.slug}</loc>\n  </url>\n`).join("");
const map = read("sitemap.xml").replace(/  <url>\s*<loc>[^<]*\/video-production\/[^<]*<\/loc>\s*<\/url>\n/g, "");
fs.writeFileSync(file("sitemap.xml"), map.replace("</urlset>", `${entries}</urlset>`));
console.log(`Built ${cities.length} city pages`);
