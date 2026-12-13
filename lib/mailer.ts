import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import { get, readPlatformSettings } from "@/lib/db";

const SEND_TIMEOUT_MS = 25_000;

export type MailSettings = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromName: string;
  fromEmail: string;
};

/**
 * SMTP configuration comes from environment variables first (so deployments
 * work out of the box) and falls back to the admin panel settings in SQLite.
 */
export function readMailSettings(): MailSettings {
  const env = process.env;
  const envHost = env.SMTP_HOST?.trim();
  const envUser = env.SMTP_USER?.trim();
  const envPass = env.SMTP_PASS?.replace(/\s+/g, "");

  if (envHost && envUser && envPass) {
    return {
      host: envHost,
      port: Number(env.SMTP_PORT ?? 587) || 587,
      secure: env.SMTP_SECURE === "1" || env.SMTP_SECURE === "true",
      user: envUser,
      pass: envPass,
      fromName: env.SMTP_FROM_NAME?.trim() || "Shawon API",
      fromEmail: env.SMTP_FROM_EMAIL?.trim() || envUser,
    };
  }

  const s = readPlatformSettings();
  const pass =
    get<{ smtp_pass: string }>("select smtp_pass from platform_settings where id = 1")?.smtp_pass ??
    "";
  return {
    host: s.smtp_host,
    port: s.smtp_port,
    secure: s.smtp_secure,
    user: s.smtp_user,
    pass,
    fromName: s.smtp_from_name,
    fromEmail: s.smtp_from_email || s.smtp_user,
  };
}

export function isMailerConfigured(): boolean {
  const mail = readMailSettings();
  return Boolean(mail.host && mail.user && mail.pass);
}

function transport(mail: MailSettings): Transporter {
  return nodemailer.createTransport({
    host: mail.host,
    port: mail.port,
    secure: mail.secure || mail.port === 465,
    auth: { user: mail.user, pass: mail.pass },
    // Never let a bad host or blocked port hang a request.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

/** Send with a hard overall deadline so the UI can always recover. */
async function sendWithDeadline(to: string, subject: string, html: string, text: string) {
  const mail = readMailSettings();
  const client = transport(mail);
  try {
    await Promise.race([
      client.sendMail({
        from: `"${mail.fromName}" <${mail.fromEmail || mail.user}>`,
        to,
        subject,
        html,
        text,
      }),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(new Error("SMTP_TIMEOUT")),
          SEND_TIMEOUT_MS,
        ),
      ),
    ]);
  } finally {
    client.close();
  }
}

/* ------------------------------------------------------------------ */
/* Templates — email-client safe (tables + inline styles)              */
/* ------------------------------------------------------------------ */

const ACCENT = "#0e9f6e";
const INK = "#111827";
const MUTED = "#6b7280";

function shell(title: string, bodyHtml: string, bodyText: string) {
  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#eef2f1;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f1;padding:36px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0"
            style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;
                   border:1px solid #e5e7eb;overflow:hidden;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;">
            <tr>
              <td style="background:#07120d;padding:22px 32px;">
                <span style="font-size:15px;font-weight:800;color:#8df5bd;letter-spacing:.14em;">
                  SHAWON API
                </span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;color:${INK};">${title}</h1>
                ${bodyHtml}
                <p style="margin:28px 0 0;padding-top:18px;border-top:1px solid #eef2f1;
                          font-size:12px;color:${MUTED};line-height:1.6;">
                  You received this email because a request was made on Shawon API.
                  If it wasn't you, ignore this message — your account is safe.
                </p>
              </td>
            </tr>
          </table>
          <div style="max-width:560px;margin:14px auto 0;font-size:11px;color:#9ca3af;text-align:center;">
            Sent by Shawon API · one key, every model
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;
  return { html, text: `${title}\n\n${bodyText}\n\n— Shawon API` };
}

function codeBlock(code: string, minutes: number) {
  return `
    <p style="margin:0 0 16px;font-size:14px;color:${MUTED};line-height:1.6;">
      Use this one-time code to continue. It expires in <strong>${minutes} minutes</strong>.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="background:#f0fdf6;border:1px solid #b7e5cf;border-radius:12px;padding:18px 10px;">
          <span style="font-size:34px;font-weight:800;letter-spacing:12px;color:${ACCENT};
                       font-family:Consolas,Menlo,monospace;">${code}</span>
        </td>
      </tr>
      <tr><td style="height:18px;line-height:18px;">&nbsp;</td></tr>
      <tr>
        <td align="center">
          <a href="{{ACTION_URL}}"
            style="display:inline-block;background:${ACCENT};color:#ffffff;font-weight:700;font-size:14px;
                   text-decoration:none;border-radius:10px;padding:13px 28px;">
            Verify instantly
          </a>
        </td>
      </tr>
      <tr><td style="height:8px;line-height:8px;">&nbsp;</td></tr>
      <tr>
        <td align="center" style="font-size:12px;color:${MUTED};">
          or tap the button — the code is filled in for you
        </td>
      </tr>
    </table>`;
}

function linkBlock(url: string, minutes: number) {
  return `
    <p style="margin:0 0 16px;font-size:14px;color:${MUTED};line-height:1.6;">
      Tap the button below to continue. The link expires in <strong>${minutes} minutes</strong>
      and can only be used once.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center">
          <a href="${url}"
            style="display:inline-block;background:${ACCENT};color:#ffffff;font-weight:700;font-size:14px;
                   text-decoration:none;border-radius:10px;padding:13px 28px;">
            Continue
          </a>
        </td>
      </tr>
      <tr><td style="height:14px;line-height:14px;">&nbsp;</td></tr>
      <tr>
        <td align="center" style="font-size:12px;color:${MUTED};word-break:break-all;">
          Button not working? Open this link:<br />
          <a href="${url}" style="color:${ACCENT};">${url}</a>
        </td>
      </tr>
    </table>`;
}

function replaceAction(html: string, url: string) {
  return html.replace("{{ACTION_URL}}", url);
}

/* ------------------------------------------------------------------ */
/* Public senders                                                      */
/* ------------------------------------------------------------------ */

export async function sendVerificationEmail(
  to: string,
  name: string,
  code: string,
  method: "otp" | "link",
  baseUrl: string,
) {
  const minutes = method === "otp" ? 15 : 60;

  if (method === "otp") {
    // One-click: open the verify page with the code pre-filled.
    const actionUrl = `${baseUrl}/auth/verify?email=${encodeURIComponent(to)}&code=${encodeURIComponent(code)}`;
    const { html, text } = shell(
      `Welcome, ${name}! Confirm your email`,
      codeBlock(code, minutes),
      `Your verification code is ${code} (expires in ${minutes} minutes).\nOr open: ${actionUrl}`,
    );
    await sendWithDeadline(
      to,
      `${code} is your Shawon API verification code`,
      replaceAction(html, actionUrl),
      text,
    );
    return;
  }

  const url = `${baseUrl}/api/auth/verify-link?token=${encodeURIComponent(code)}`;
  const { html, text } = shell(
    `Welcome to Shawon API, ${name}!`,
    linkBlock(url, minutes),
    `Open this link to verify your account (expires in ${minutes} minutes): ${url}`,
  );
  await sendWithDeadline(to, "Verify your Shawon API account", html, text);
}

export async function sendPasswordResetEmail(
  to: string,
  code: string,
  method: "otp" | "link",
  baseUrl: string,
) {
  const minutes = method === "otp" ? 15 : 60;

  if (method === "otp") {
    const actionUrl = `${baseUrl}/auth/reset?email=${encodeURIComponent(to)}&code=${encodeURIComponent(code)}`;
    const { html, text } = shell(
      "Reset your password",
      codeBlock(code, minutes),
      `Your password reset code is ${code} (expires in ${minutes} minutes).\nOr open: ${actionUrl}`,
    );
    await sendWithDeadline(
      to,
      `${code} is your Shawon API password reset code`,
      replaceAction(html, actionUrl),
      text,
    );
    return;
  }

  const url = `${baseUrl}/auth/reset?token=${encodeURIComponent(code)}`;
  const { html, text } = shell(
    "Reset your password",
    linkBlock(url, minutes),
    `Open this link to choose a new password (expires in ${minutes} minutes): ${url}`,
  );
  await sendWithDeadline(to, "Reset your Shawon API password", html, text);
}

/** Translate a nodemailer failure into a human explanation. */
export function describeSmtpError(err: unknown): string {
  const error = err as { code?: string; response?: string; message?: string };
  const code = error?.code ?? "";
  const response = String(error?.response ?? error?.message ?? "").slice(0, 220);

  if (code === "EAUTH" || /535|BadCredentials|Username and Password not accepted/i.test(response)) {
    return "Gmail rejected the login. Use a 16-character App Password (Google Account → Security → App passwords), not your normal password — and keep 2-Step Verification on.";
  }
  if (code === "ETIMEDOUT" || code === "ESOCKET" || code === "ESOCKETTIMEOUT") {
    return "Could not reach the SMTP server (timed out). Your network may block the mail port — try port 465 with 'Use TLS/SSL' checked, or a different network.";
  }
  if (code === "ECONNREFUSED") {
    return "Connection refused — wrong port or a firewall is blocking it. Gmail: smtp.gmail.com, port 587.";
  }
  if (code === "ENOTFOUND" || /EAI_AGAIN/.test(response)) {
    return "That SMTP host could not be found — check the spelling.";
  }
  if (/certificate|self[- ]signed|TLS/i.test(response)) {
    return "TLS certificate problem — toggle 'Use TLS/SSL' or switch between ports 587 and 465.";
  }
  if (/Mail sending permission|not authorized|unverified/i.test(response)) {
    return "The provider refused to send. Confirm the account allows SMTP access (for Gmail, an App Password is required).";
  }
  return response || "Unknown SMTP error — check host, port and credentials.";
}

export async function sendTestEmail(to: string) {
  const { html, text } = shell(
    "Email delivery works",
    `<p style="margin:0 0 14px;font-size:14px;color:${MUTED};line-height:1.6;">
       This is a test message from your Shawon API admin panel. Verification codes and
       password resets will arrive from this address with exactly this design.
     </p>
     <p style="margin:0;font-size:14px;color:${MUTED};line-height:1.6;">
       You can change the SMTP account anytime in <strong>Admin → Controls → Email delivery</strong>.
     </p>`,
    "This is a test message from your Shawon API admin panel. Email delivery works.",
  );
  await sendWithDeadline(to, "Shawon API — test email", html, text);
}
