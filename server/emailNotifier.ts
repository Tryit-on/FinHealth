import { storage } from "./storage";
import { sendEmail, insightDigestEmail } from "./email";
import { ISA_ANNUAL_ALLOWANCE } from "@shared/schema";

const APP_URL = process.env.APP_URL || "https://finhealth.uk";
const EMAIL_COOLDOWN_DAYS = 7;

interface InsightResult {
  id: string;
  type: string;
  title: string;
  description: string;
  severity: "info" | "warning";
}

async function computeWarnings(userId: string): Promise<InsightResult[]> {
  const [allExpenses, debtsList, assetsList, billList, isaAccounts, pensionList] = await Promise.all([
    storage.getExpenses(userId),
    storage.getDebts(userId),
    storage.getAssets(userId),
    storage.getBills(userId),
    storage.getIsaAccounts(userId),
    storage.getPensionAccounts(userId),
  ]);

  const warnings: InsightResult[] = [];
  const now = new Date();
  const month = now.getMonth();
  const year = now.getFullYear();

  // ISA deadline warning
  const taxYearEnd = month < 3 || (month === 3 && now.getDate() <= 5)
    ? new Date(year, 3, 5)
    : new Date(year + 1, 3, 5);
  const daysUntilTYE = Math.ceil((taxYearEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  const shortYear = String(taxYearEnd.getFullYear()).slice(-2);
  const taxYearStr = `${taxYearEnd.getFullYear() - 1}/${shortYear}`;
  const currentYearIsas = isaAccounts.filter((a) => a.taxYear === taxYearStr);
  const totalIsaContributions = currentYearIsas.reduce((s, a) => s + Number(a.taxYearContributions), 0);
  const remainingIsaAllowance = ISA_ANNUAL_ALLOWANCE - totalIsaContributions;

  if (remainingIsaAllowance > 0 && daysUntilTYE <= 30) {
    warnings.push({
      id: "isa-deadline",
      type: "isa_allowance_warning",
      title: `ISA allowance: £${remainingIsaAllowance.toLocaleString("en-GB")} remaining`,
      description: `Your ISA tax year ends in ${daysUntilTYE} days. You have £${remainingIsaAllowance.toLocaleString("en-GB")} of your £20,000 annual allowance unused — it cannot be carried forward.`,
      severity: "warning",
    });
  }

  // Emergency fund warning
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthlyExpenses = allExpenses.filter((e) => new Date(e.date) >= monthStart).reduce((s, e) => s + Number(e.amount), 0);
  const totalAssets = assetsList.reduce((s, a) => s + Number(a.value), 0);
  if (monthlyExpenses > 0 && totalAssets < monthlyExpenses * 3) {
    const monthsCovered = totalAssets > 0 ? (totalAssets / monthlyExpenses).toFixed(1) : "0";
    warnings.push({
      id: "emergency-fund",
      type: "budget_warning",
      title: "Emergency fund below 3 months",
      description: `Your tracked assets cover approximately ${monthsCovered} months of expenses. Financial guidance recommends keeping 3–6 months of expenses accessible.`,
      severity: "warning",
    });
  }

  // High-interest debt warning
  const highInterestDebts = debtsList.filter((d) => d.interestRate && Number(d.interestRate) > 10);
  if (highInterestDebts.length > 0) {
    const totalHI = highInterestDebts.reduce((s, d) => s + Number(d.currentBalance), 0);
    warnings.push({
      id: "high-interest-debt",
      type: "debt_reminder",
      title: "High-interest debt detected",
      description: `You have £${totalHI.toLocaleString("en-GB")} in debt with interest rates above 10%. Prioritising repayment before building savings typically reduces total interest paid.`,
      severity: "warning",
    });
  }

  // Contract expiry warning
  const nearExpiry = billList
    .filter((b) => {
      if (!b.contractEndDate) return false;
      const days = Math.ceil((new Date(b.contractEndDate).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return days > 0 && days <= 30;
    })
    .sort((a, b) => new Date(a.contractEndDate!).getTime() - new Date(b.contractEndDate!).getTime());

  if (nearExpiry.length > 0) {
    const bill = nearExpiry[0];
    const daysUntil = Math.ceil((new Date(bill.contractEndDate!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    warnings.push({
      id: "contract-expiry",
      type: "bill_due_soon",
      title: `${bill.name} contract expires in ${daysUntil} days`,
      description: `Your ${bill.name} contract ends soon. Comparing deals at renewal can save hundreds of pounds per year.`,
      severity: "warning",
    });
  }

  // HMRC self-assessment deadlines (30-day advance warning)
  const hmrcDates = [
    { month: 0, day: 31, label: "HMRC Online Return & Tax Payment", detail: "Your online self-assessment return and tax payment are due 31 January." },
    { month: 6, day: 31, label: "HMRC Payment on Account", detail: "Your second payment on account is due 31 July." },
  ];

  for (const deadline of hmrcDates) {
    const candidateYear = deadline.month === 0 ? year + 1 : year;
    const deadlineDate = new Date(candidateYear, deadline.month, deadline.day);
    const daysUntil = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (daysUntil > 0 && daysUntil <= 30) {
      warnings.push({
        id: `hmrc-${deadline.month}`,
        type: "hmrc_deadline",
        title: `${deadline.label} in ${daysUntil} days`,
        description: deadline.detail,
        severity: "warning",
      });
    }
  }

  return warnings;
}

async function shouldSendEmail(userId: string, notificationType: string): Promise<boolean> {
  const lastEmailedAt = await storage.getLastEmailedAt(userId, notificationType);
  if (!lastEmailedAt) return true;
  const cooldownMs = EMAIL_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - lastEmailedAt.getTime() > cooldownMs;
}

export async function sendInsightEmailsForUser(userId: string): Promise<void> {
  const user = await storage.getUser(userId);
  if (!user?.email) return;

  const warnings = await computeWarnings(userId);
  if (warnings.length === 0) return;

  // Filter to only those not already emailed recently
  const pendingWarnings: InsightResult[] = [];
  for (const w of warnings) {
    if (await shouldSendEmail(userId, w.type)) {
      pendingWarnings.push(w);
    }
  }

  if (pendingWarnings.length === 0) return;

  await sendEmail(
    user.email,
    `FinHealth UK: ${pendingWarnings.length} finance alert${pendingWarnings.length > 1 ? "s" : ""} need your attention`,
    insightDigestEmail(user.firstName, pendingWarnings, APP_URL),
  );

  // Record each emailed notification to prevent re-sending within cooldown
  for (const w of pendingWarnings) {
    await storage.upsertEmailedNotification(userId, w.type, w.description);
  }
}

export async function sendInsightEmailsForAllUsers(): Promise<void> {
  try {
    const allUsers = await storage.getAllUsers();
    for (const user of allUsers) {
      if (!user.email) continue;
      await sendInsightEmailsForUser(user.id).catch((err) =>
        console.error(`[emailNotifier] Failed for user ${user.id}:`, err),
      );
    }
  } catch (err) {
    console.error("[emailNotifier] sendInsightEmailsForAllUsers failed:", err);
  }
}
