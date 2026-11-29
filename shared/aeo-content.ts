/**
 * Single source of truth for FinHealth's public, answer-engine-facing content.
 * Used by: the server-injected JSON-LD/noscript in index.html, /llms.txt, and the landing page FAQ,
 * so the structured data always matches what visitors can actually read.
 */
export const SITE_NAME = "FinHealth UK";

export const SITE_DESCRIPTION =
  "FinHealth UK is a personal finance dashboard built for the UK: connect UK banks via Open Banking, track ISA allowances, pensions, tax-year spending and HMRC deadlines, and get UK-specific AI guidance. Free to start, currently in beta.";

export interface Faq {
  q: string;
  a: string;
}

export const FEATURES: { title: string; description: string }[] = [
  {
    title: "Open Banking Sync",
    description:
      "Connect major UK banks via FCA-regulated Open Banking (powered by TrueLayer). Transactions and balances sync automatically and FinHealth never sees your bank login credentials.",
  },
  {
    title: "ISA Tracker",
    description:
      "Track Cash ISA, Stocks & Shares ISA and Lifetime ISA across providers and see how much of the £20,000 annual allowance remains before 5 April.",
  },
  {
    title: "Pension Dashboard",
    description:
      "See workplace, SIPP and defined benefit pensions in one place, with contributions, employer top-ups and projected pot value.",
  },
  {
    title: "UK Tax Summary",
    description:
      "Estimate Income Tax and National Insurance using current HMRC bands, including Scottish rate bands, with HMRC self-assessment deadline reminders.",
  },
  {
    title: "UK AI Advisor",
    description:
      "AI financial guidance that understands UK products and rules such as ISA allowances, Help to Save, pension auto-enrolment and StepChange for debt.",
  },
  {
    title: "Private & Secure",
    description:
      "Bank tokens are encrypted with AES-256, data is never sold, the right to erasure is respected and you can delete everything at any time. UK GDPR compliant.",
  },
];

export const FAQS: Faq[] = [
  {
    q: "What is FinHealth UK?",
    a: "FinHealth UK is a personal finance dashboard built for how the UK works. It connects to UK banks through Open Banking and tracks spending, ISA allowances, pensions, tax-year figures and HMRC deadlines in one place, with AI guidance written for UK rules rather than US ones.",
  },
  {
    q: "Is FinHealth UK free?",
    a: "You can get started for free. The app is currently in beta.",
  },
  {
    q: "Which UK banks can I connect?",
    a: "Barclays, HSBC, Lloyds, NatWest, Monzo, Starling, Nationwide, Santander, Halifax, First Direct, TSB, Metro Bank, Co-operative Bank, Virgin Money, and more via TrueLayer.",
  },
  {
    q: "Does FinHealth store my bank login details?",
    a: "No. FinHealth never sees or stores your banking credentials. Connections use Open Banking, and the bank access tokens it holds are encrypted with AES-256.",
  },
  {
    q: "Can FinHealth track my ISA allowance?",
    a: "Yes. The ISA Tracker covers Cash ISAs, Stocks & Shares ISAs and Lifetime ISAs across providers and shows how much of the £20,000 annual allowance is left before the tax year ends on 5 April.",
  },
  {
    q: "Does FinHealth support Scottish income tax bands?",
    a: "Yes. The UK Tax Summary estimates Income Tax and National Insurance using current HMRC bands, including Scottish rate bands.",
  },
  {
    q: "Is FinHealth financial advice?",
    a: "No. FinHealth UK is not FCA-authorised to give regulated financial advice. Its AI Advisor provides general financial information only. For regulated advice, visit unbiased.co.uk.",
  },
  {
    q: "How is FinHealth UK different from my bank's app?",
    a: "A bank's app only shows that bank. FinHealth UK aggregates all your accounts, tracks ISAs and pensions separately, calculates your UK tax position, and gives you a complete picture of your financial health.",
  },
  {
    q: "Can I delete my data?",
    a: "Yes. FinHealth is UK GDPR compliant and respects the right to erasure, so you can delete your data at any time.",
  },
];
