import type { Express, Request } from "express";
import { siteOrigin } from "./seo";

const UPDATED = "29 December 2026";

const contact = () =>
  process.env.CONTACT_EMAIL
    ? `Email <a href="mailto:${process.env.CONTACT_EMAIL}">${process.env.CONTACT_EMAIL}</a>.`
    : "A contact address will be published here before the service leaves beta.";

export const PAGES: Record<string, { title: string; description: string; body: () => string }> = {
  "/about": {
    title: "About FinHealth UK",
    description: "What FinHealth UK is, what works today in the beta, and what it is not.",
    body: () => `
<p>FinHealth UK is a personal finance dashboard built around UK money: pounds, the 6 April tax year, ISAs, pensions and HMRC deadlines.</p>
<h2>Where it is today</h2>
<p>FinHealth is in beta. You can create an account and track income, spending, budgets, goals, debts, bills, ISAs and pensions by entering them yourself. Bank connections, paid plans, the AI advisor and emails are not switched on yet.</p>
<h2>What it is not</h2>
<p>FinHealth UK is not authorised by the Financial Conduct Authority and does not give regulated financial advice. Tax figures are estimates. For advice about your own circumstances, speak to a regulated adviser.</p>
<h2>Contact</h2><p>${contact()}</p>`,
  },
  "/privacy": {
    title: "Privacy Policy",
    description: "What data FinHealth UK stores, why, who processes it and how to delete it.",
    body: () => `
<h2>What we store</h2>
<ul>
<li>Your email address, name and a one-way hash of your password.</li>
<li>The financial information you enter, such as income, spending, debts, ISAs and pensions.</li>
<li>A sign-in cookie that keeps you logged in for up to 7 days. We do not use advertising or analytics cookies.</li>
<li>Server logs of requests made to the service.</li>
</ul>
<h2>Why we use it</h2>
<p>To run your account and show you your own figures (performance of our contract with you), and to keep the service secure (our legitimate interest). We do not sell your data.</p>
<h2>Who processes it for us</h2>
<p>Vercel hosts the site and Neon hosts the database. These providers may process data outside the UK under their own safeguards.</p>
<p>Features that are not yet switched on would add: TrueLayer for bank connections, Stripe for payments, OpenAI for AI guidance (your question and a summary of your figures) and Resend for email.</p>
<h2>Keeping and deleting it</h2>
<p>We keep your data until you delete your account. "Delete account", in the menu once you are signed in, removes your account and financial records. Copies may remain in our providers' backups and logs for a short period.</p>
<h2>Your rights</h2>
<p>Under UK GDPR you can ask to see, correct, export or erase your data, and object to how it is used. You can complain to the Information Commissioner's Office at <a href="https://ico.org.uk">ico.org.uk</a>.</p>
<h2>Contact</h2><p>${contact()}</p>`,
  },
  "/terms": {
    title: "Terms of Use",
    description: "The terms for using the FinHealth UK beta.",
    body: () => `
<h2>The service</h2>
<p>FinHealth UK is a beta tool for tracking your own finances. It may change, be unavailable or lose data, so keep your own records of anything important.</p>
<h2>Not financial advice</h2>
<p>Nothing in FinHealth is regulated financial, tax or legal advice. Tax figures and projections are estimates. Check them before acting on them.</p>
<h2>Your account</h2>
<p>You must be 18 or over, give an email address you control and keep your password private. Do not misuse the service, try to access other people's data or disrupt it.</p>
<h2>Price</h2>
<p>The beta is free. Paid plans are not on sale yet. We will show the price and terms before you are ever charged.</p>
<h2>Liability</h2>
<p>The beta is provided as it is. As far as the law allows, we are not liable for losses from relying on it. Nothing here limits your statutory rights or liability that cannot legally be limited.</p>
<h2>Ending and law</h2>
<p>You can delete your account at any time. We may suspend accounts that break these terms. The law of England and Wales applies.</p>
<h2>Contact</h2><p>${contact()}</p>`,
  },
};

const NAV = `<a href="/">Home</a> · <a href="/about">About</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>`;

export function registerPages(app: Express) {
  for (const [path, page] of Object.entries(PAGES)) {
    app.get(path, (req: Request, res) => {
      const origin = siteOrigin(req);
      res.type("html").send(`<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${page.title}${path === "/about" ? "" : " | FinHealth UK"}</title>
<meta name="description" content="${page.description}">
<link rel="canonical" href="${origin}${path}"><link rel="icon" type="image/png" href="/favicon.png">
<meta property="og:title" content="${page.title}"><meta property="og:description" content="${page.description}">
<meta property="og:url" content="${origin}${path}"><meta property="og:image" content="${origin}/og.png">
<style>body{font:16px/1.6 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:1.5rem;color:#14181f}a{color:#15803d}h1{line-height:1.2}nav,footer{font-size:.9rem}footer{margin-top:3rem;color:#667}</style>
</head><body><nav>${NAV}</nav><main><h1>${page.title}</h1>${page.body()}</main><footer>Last updated ${UPDATED} · FinHealth UK</footer></body></html>`);
    });
  }
}
