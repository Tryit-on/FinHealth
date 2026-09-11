import { Resend } from "resend";

const FROM_ADDRESS = process.env.RESEND_FROM_ADDRESS || "FinHealth UK <hello@finhealth.uk>";

let client: Resend | null = null;
function getClient(): Resend | null {
  if (!process.env.RESEND_API_KEY) return null;
  if (!client) client = new Resend(process.env.RESEND_API_KEY);
  return client;
}

export async function sendEmail(to: string, subject: string, html: string): Promise<void> {
  const resend = getClient();
  if (!resend) {
    console.log(`[email] No RESEND_API_KEY — skipping email to ${to}: ${subject}`);
    return;
  }
  try {
    await resend.emails.send({ from: FROM_ADDRESS, to, subject, html });
  } catch (err) {
    console.error(`[email] Failed to send "${subject}" to ${to}:`, err);
  }
}

export function passwordResetEmail(firstName: string | null, resetUrl: string): string {
  const name = firstName || "there";
  return `
    <div style="font-family:Inter,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#0f172a">
      <h1 style="font-size:22px;font-weight:700;margin:0 0 8px">Reset your FinHealth UK password</h1>
      <p style="color:#64748b;margin:0 0 24px">Hi ${name}, we received a request to reset the password for your account.</p>
      <a href="${resetUrl}"
         style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;font-size:15px">
        Reset password
      </a>
      <p style="color:#64748b;margin:24px 0 0;font-size:13px">This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email.</p>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
      <p style="color:#94a3b8;font-size:12px;margin:0">FinHealth UK — not FCA-authorised. Nothing here constitutes regulated financial advice.</p>
    </div>`;
}

export function insightDigestEmail(
  firstName: string | null,
  insights: { title: string; description: string; severity: string }[],
  appUrl: string,
): string {
  const name = firstName || "there";
  const insightRows = insights
    .map(
      (i) => `
        <tr>
          <td style="padding:12px 0;border-bottom:1px solid #e2e8f0">
            <p style="margin:0 0 4px;font-weight:600;font-size:14px;color:${i.severity === "warning" ? "#92400e" : "#1e3a5f"}">${i.title}</p>
            <p style="margin:0;font-size:13px;color:#64748b">${i.description}</p>
          </td>
        </tr>`,
    )
    .join("");

  return `
    <div style="font-family:Inter,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#0f172a">
      <h1 style="font-size:22px;font-weight:700;margin:0 0 4px">Your UK finance insights</h1>
      <p style="color:#64748b;margin:0 0 24px">Hi ${name}, here are some things that need your attention.</p>
      <table style="width:100%;border-collapse:collapse">${insightRows}</table>
      <div style="margin-top:24px">
        <a href="${appUrl}"
           style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:600;padding:12px 24px;border-radius:8px;font-size:15px">
          Open FinHealth UK
        </a>
      </div>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
      <p style="color:#94a3b8;font-size:12px;margin:0">FinHealth UK — not FCA-authorised. Nothing here constitutes regulated financial advice. <a href="${appUrl}" style="color:#94a3b8">Unsubscribe</a></p>
    </div>`;
}
