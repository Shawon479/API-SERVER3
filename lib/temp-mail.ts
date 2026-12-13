import "server-only";

import { randomInt } from "node:crypto";

/**
 * Disposable mailbox helpers.
 *
 * Mail.tm is used first because it gives stable JSON endpoints. If Mail.tm is
 * unavailable or refuses to create an account, Guerrilla Mail is used as an
 * automatic fallback. Neither provider needs an API key.
 *
 * The gateway is stateless, so the mailbox credentials are encoded into a
 * compact `session` token that callers pass back for inbox/read operations.
 */

const MAILTM_BASE = (
  process.env.TEMP_MAIL_MAILTM_BASE || "https://api.mail.tm"
).replace(/\/$/, "");

const GUERRILLA_BASE =
  process.env.TEMP_MAIL_GUERRILLA_BASE ||
  "https://api.guerrillamail.com/ajax.php";

const USER_ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const PASSWORD_ALPHABET =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export type TempMailProvider = "mailtm" | "guerrilla";

export type TempMailSession = {
  provider: TempMailProvider;
  email: string;
  /** Mail.tm account password (also used to refresh the bearer token). */
  password?: string;
  /** Mail.tm bearer token, or a Guerrilla Mail sid_token. */
  token?: string;
};

export type TempMailMessage = {
  id: string;
  from: string;
  subject: string;
  intro: string;
};

export type TempMailFullMessage = {
  id: string;
  from: string;
  subject: string;
  text: string;
  html: string[];
};

function randomString(length: number, alphabet: string) {
  let output = "";
  for (let index = 0; index < length; index += 1) {
    output += alphabet[randomInt(0, alphabet.length)];
  }
  return output;
}

function decodeEntities(value: string) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)));
}

/** Convert a provider HTML body into readable plain text. */
export function stripHtml(raw: string) {
  if (!raw) return "";
  const withoutBlocks = raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  return decodeEntities(withoutBlocks)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function requestJson<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<{ status: number; data: T | null }> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  });

  let data: T | null = null;
  try {
    data = (await response.json()) as T;
  } catch {
    data = null;
  }

  return { status: response.status, data };
}

type MailTmDomain = {
  domain?: string;
  isActive?: boolean;
  isPrivate?: boolean;
};

/** Mail.tm sometimes returns a bare array instead of a Hydra collection. */
function mailTmMembers<T>(
  data: { "hydra:member"?: T[] } | T[] | null | undefined,
): T[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data["hydra:member"] ?? [];
}

type MailTmDomainList = { "hydra:member"?: MailTmDomain[] } | MailTmDomain[];

type MailTmAccount = {
  id?: string;
  address?: string;
};

type MailTmToken = {
  id?: string;
  token?: string;
};

type MailTmMessageSummary = {
  id?: string;
  from?: { address?: string; name?: string };
  subject?: string;
  intro?: string;
};

type MailTmMessageList = { "hydra:member"?: MailTmMessageSummary[] } | MailTmMessageSummary[];

type MailTmFullMessage = {
  id?: string;
  from?: { address?: string; name?: string };
  subject?: string;
  text?: string;
  html?: string[] | string;
};

type GuerrillaAddress = {
  email_addr?: string;
  sid_token?: string;
};

type GuerrillaMessage = {
  mail_id?: string | number;
  mail_from?: string;
  mail_subject?: string;
  mail_excerpt?: string;
};

type GuerrillaMessageList = {
  list?: GuerrillaMessage[];
};

type GuerrillaFullMessage = GuerrillaMessage & {
  mail_body?: string;
};

async function createMailTmMailbox(): Promise<TempMailSession> {
  const domains = await requestJson<MailTmDomainList>(`${MAILTM_BASE}/domains`);
  const available = mailTmMembers(domains.data);
  const domain = available.find(
    (item) => Boolean(item.domain) && item.isActive !== false && item.isPrivate !== true,
  )?.domain;

  if (!domain) {
    throw new Error("MAILTM_NO_DOMAIN");
  }

  const email = `${randomString(10, USER_ALPHABET)}@${domain}`;
  const password = randomString(14, PASSWORD_ALPHABET);

  const account = await requestJson<MailTmAccount>(`${MAILTM_BASE}/accounts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: email, password }),
  });

  if (account.status !== 200 && account.status !== 201) {
    throw new Error(`MAILTM_ACCOUNT_${account.status}`);
  }

  const token = await requestJson<MailTmToken>(`${MAILTM_BASE}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address: email, password }),
  });

  return {
    provider: "mailtm",
    email,
    password,
    token: token.data?.token,
  };
}

async function createGuerrillaMailbox(): Promise<TempMailSession> {
  const result = await requestJson<GuerrillaAddress>(
    `${GUERRILLA_BASE}?f=get_email_address&lang=en`,
  );
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`GUERRILLA_CREATE_${result.status}`);
  }
  const email = result.data?.email_addr;
  const token = result.data?.sid_token;

  if (!email || !token) {
    throw new Error("GUERRILLA_CREATE_FAILED");
  }

  return { provider: "guerrilla", email, token };
}

/** Create a disposable mailbox, preferring Mail.tm. */
export async function createTempMailbox(): Promise<TempMailSession> {
  try {
    return await createMailTmMailbox();
  } catch {
    return await createGuerrillaMailbox();
  }
}

async function mailTmToken(session: TempMailSession) {
  if (session.password) {
    const result = await requestJson<MailTmToken>(`${MAILTM_BASE}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: session.email, password: session.password }),
    });
    if (result.data?.token) return result.data.token;
  }

  if (session.token) return session.token;
  throw new Error("MAILTM_AUTH_FAILED");
}

/** List the messages currently in a disposable inbox. */
export async function fetchTempMailInbox(
  session: TempMailSession,
): Promise<TempMailMessage[]> {
  if (session.provider === "guerrilla") {
    if (!session.token) throw new Error("GUERRILLA_TOKEN_MISSING");
    const result = await requestJson<GuerrillaMessageList>(
      `${GUERRILLA_BASE}?f=check_email&seq=0&sid_token=${encodeURIComponent(session.token)}`,
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`GUERRILLA_INBOX_${result.status}`);
    }

    return (result.data?.list ?? [])
      .map((item) => ({
        id: String(item.mail_id ?? ""),
        from: item.mail_from ?? "",
        subject: item.mail_subject ?? "",
        intro: item.mail_excerpt ?? "",
      }))
      .filter((item) => item.id && item.id !== "0");
  }

  const token = await mailTmToken(session);
  const result = await requestJson<MailTmMessageList>(`${MAILTM_BASE}/messages`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`MAILTM_INBOX_${result.status}`);
  }

  return mailTmMembers(result.data)
    .map((item) => ({
      id: item.id ?? "",
      from: item.from?.address ?? "",
      subject: item.subject ?? "",
      intro: item.intro ?? "",
    }))
    .filter((item) => item.id);
}

/** Read a single message, including its plain-text body. */
export async function readTempMailMessage(
  session: TempMailSession,
  messageId: string,
): Promise<TempMailFullMessage> {
  if (session.provider === "guerrilla") {
    if (!session.token) throw new Error("GUERRILLA_TOKEN_MISSING");
    const result = await requestJson<GuerrillaFullMessage>(
      `${GUERRILLA_BASE}?f=fetch_email&email_id=${encodeURIComponent(messageId)}&sid_token=${encodeURIComponent(session.token)}`,
    );
    if (result.status < 200 || result.status >= 300) {
      throw new Error(`GUERRILLA_READ_${result.status}`);
    }
    const data = result.data ?? {};

    return {
      id: String(data.mail_id ?? messageId),
      from: data.mail_from ?? "",
      subject: data.mail_subject ?? "",
      text: stripHtml(data.mail_body ?? ""),
      html: [],
    };
  }

  const token = await mailTmToken(session);
  const result = await requestJson<MailTmFullMessage>(
    `${MAILTM_BASE}/messages/${encodeURIComponent(messageId)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (result.status < 200 || result.status >= 300) {
    throw new Error(`MAILTM_READ_${result.status}`);
  }
  const data = result.data ?? {};
  const html = Array.isArray(data.html)
    ? data.html
    : data.html
      ? [data.html]
      : [];
  const text = (data.text || stripHtml(html.join("\n"))).trim();

  return {
    id: data.id ?? messageId,
    from: data.from?.address ?? "",
    subject: data.subject ?? "",
    text,
    html,
  };
}

/** Encode mailbox credentials so callers can resume the inbox later. */
export function encodeTempMailSession(session: TempMailSession) {
  // Keep the token short: Mail.tm can re-authenticate from the password, so
  // the long bearer token does not need to travel in the URL.
  const compact =
    session.provider === "mailtm"
      ? { provider: session.provider, email: session.email, password: session.password }
      : { provider: session.provider, email: session.email, token: session.token };

  return Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
}

/** Decode a session token produced by `encodeTempMailSession`. */
export function decodeTempMailSession(value: string): TempMailSession | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    ) as Partial<TempMailSession>;

    if (parsed.provider !== "mailtm" && parsed.provider !== "guerrilla") {
      return null;
    }
    if (typeof parsed.email !== "string" || !parsed.email) {
      return null;
    }
    if (parsed.provider === "mailtm" && !parsed.password && !parsed.token) {
      return null;
    }
    if (parsed.provider === "guerrilla" && typeof parsed.token !== "string") {
      return null;
    }

    return {
      provider: parsed.provider,
      email: parsed.email,
      password: typeof parsed.password === "string" ? parsed.password : undefined,
      token: typeof parsed.token === "string" ? parsed.token : undefined,
    };
  } catch {
    return null;
  }
}
