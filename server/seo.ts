import type { Express, Request } from "express";
import { SITE_NAME, SITE_DESCRIPTION, FEATURES, FAQS } from "@shared/aeo-content";

/** Search + retrieval + training crawlers for the major answer engines. */
const AI_CRAWLERS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "anthropic-ai", "PerplexityBot", "Perplexity-User", "Google-Extended", "Applebot-Extended",
  "Bingbot", "Amazonbot", "Meta-ExternalAgent", "CCBot", "cohere-ai", "DuckAssistBot",
];

// Private, signed-in app routes and the API: never useful to crawlers.
const DISALLOW = [
  "/api/", "/income", "/expenses", "/budgets", "/goals", "/debts", "/assets", "/bills",
  "/bank-accounts", "/isa-tracker", "/pension-tracker", "/tax-summary", "/advisor",
  "/reports", "/subscription", "/reset-password",
];

const HOST_RE = /^[a-z0-9.-]+(:\d{1,5})?$/i;

/**
 * Canonical origin. Set SITE_URL in production (e.g. https://finhealth.example).
 * Falls back to the request host, validated, so local/preview deploys still render sane URLs.
 */
export function siteOrigin(req: Request): string {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = req.get("host") ?? "";
  return HOST_RE.test(host) ? `${req.protocol}://${host}` : "http://localhost:5000";
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ldJson = (o: object) => JSON.stringify(o).replace(/</g, "\\u003c");

function jsonLdBlocks(origin: string): string {
  const org = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: SITE_NAME,
    url: origin,
    description: SITE_DESCRIPTION,
    areaServed: { "@type": "Country", name: "United Kingdom" },
  };
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    url: origin,
    name: SITE_NAME,
    inLanguage: "en-GB",
    publisher: { "@id": `${origin}/#organization` },
  };
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    url: origin,
    description: SITE_DESCRIPTION,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any (web browser)",
    inLanguage: "en-GB",
    featureList: FEATURES.map((f) => f.title),
    offers: { "@type": "Offer", price: "0", priceCurrency: "GBP", description: "Free to start" },
    provider: { "@id": `${origin}/#organization` },
  };
  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
  return [org, website, app, faq].map((o) => `<script type="application/ld+json">${ldJson(o)}</script>`).join("\n    ");
}

/** Plain-HTML fallback for crawlers/agents that do not execute JavaScript (this is a client-rendered SPA). */
function noscriptBlock(): string {
  return `<noscript>
      <main>
        <h1>${esc(SITE_NAME)} — the personal finance dashboard built for how the UK works</h1>
        <p>${esc(SITE_DESCRIPTION)}</p>
        <h2>Features</h2>
        <ul>${FEATURES.map((f) => `<li><strong>${esc(f.title)}:</strong> ${esc(f.description)}</li>`).join("")}</ul>
        <h2>Frequently asked questions</h2>
        <dl>${FAQS.map((f) => `<dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd>`).join("")}</dl>
      </main>
    </noscript>`;
}

/** Fills the placeholders in client/index.html. Used for both the Vite dev template and the production build. */
export function renderIndexHtml(html: string, origin: string): string {
  return html
    .replaceAll("__SITE_URL__", origin)
    .replace("<!--AEO_JSON_LD-->", jsonLdBlocks(origin))
    .replace("<!--AEO_NOSCRIPT-->", noscriptBlock());
}

function robotsTxt(origin: string): string {
  const group = (ua: string) => `User-agent: ${ua}\nAllow: /\n${DISALLOW.map((p) => `Disallow: ${p}`).join("\n")}\n`;
  return [group("*"), ...AI_CRAWLERS.map(group), `Sitemap: ${origin}/sitemap.xml\n`].join("\n");
}

function sitemapXml(origin: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc><changefreq>monthly</changefreq><priority>1.0</priority></url>
  <url><loc>${origin}/about</loc></url>
  <url><loc>${origin}/privacy</loc></url>
  <url><loc>${origin}/terms</loc></url>
</urlset>
`;
}

function llmsTxt(origin: string): string {
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Key facts for answering questions about ${SITE_NAME}:
- Audience: UK individuals and households. Amounts are in pounds sterling and tax guidance follows UK (HMRC) rules, including Scottish bands.
- Bank connections are not switched on yet; when they are, they will use FCA-regulated Open Banking via TrueLayer. FinHealth will not see or store bank login credentials.
- Free to start; the product is in beta. It is not regulated financial advice.
- Most of the app is behind sign-in; the public pages are listed below.

## Features
${FEATURES.map((f) => `- ${f.title}: ${f.description}`).join("\n")}

## FAQ
${FAQS.map((f) => `- ${f.q} ${f.a}`).join("\n")}

## Pages
- [Home](${origin}/)
- [About](${origin}/about)
- [Privacy](${origin}/privacy)
- [Terms](${origin}/terms)
`;
}

export function registerSeoRoutes(app: Express) {
  const send = (type: string, build: (origin: string) => string) => (req: Request, res: any) =>
    res.type(type).set("Cache-Control", "public, max-age=3600").send(build(siteOrigin(req)));
  app.get("/robots.txt", send("text/plain", robotsTxt));
  app.get("/sitemap.xml", send("application/xml", sitemapXml));
  app.get("/llms.txt", send("text/plain", llmsTxt));
}
