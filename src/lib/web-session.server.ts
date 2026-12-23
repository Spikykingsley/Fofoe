// Server-only: sign-in for players who open TapStar in a normal browser.
// Two ways in, both ending in the same signed session string ("web:..."), which
// verifyInitData accepts exactly like Telegram's own initData:
//  - Log in with Telegram (official Telegram Login Widget): same account and balance as in the bot.
//  - Email + password: a separate account with its own player ID (negative, so it never clashes with Telegram IDs).
import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { TelegramUser, VerifiedInitData } from "./telegram.server";

export const WEB_PREFIX = "web:";
const SESSION_DAYS = 30;

type SessionPayload = {
  v: 1;
  id: number;
  fn?: string;
  ln?: string;
  un?: string;
  ph?: string;
  sp?: string;
  src: "tg" | "email";
  iat: number;
  exp: number;
};

function botToken(): string {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN is not configured.");
  return t;
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

function sessionKey(): Buffer {
  return createHmac("sha256", "TapStarWebSession").update(botToken()).digest();
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function signWebSession(user: TelegramUser, src: "tg" | "email", startParam?: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    v: 1,
    id: user.id,
    ...(user.first_name ? { fn: user.first_name.slice(0, 64) } : {}),
    ...(user.last_name ? { ln: user.last_name.slice(0, 64) } : {}),
    ...(user.username ? { un: user.username.slice(0, 64) } : {}),
    ...(user.photo_url ? { ph: user.photo_url.slice(0, 300) } : {}),
    ...(startParam ? { sp: startParam.slice(0, 80) } : {}),
    src,
    iat: now,
    exp: now + SESSION_DAYS * 86400,
  };
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(createHmac("sha256", sessionKey()).update(body).digest());
  return `${WEB_PREFIX}${body}.${sig}`;
}

export function verifyWebSession(token: string): VerifiedInitData {
  const rest = token.slice(WEB_PREFIX.length);
  const dot = rest.lastIndexOf(".");
  if (dot <= 0) throw new Error("Your session is invalid. Please sign in again.");
  const body = rest.slice(0, dot);
  const sig = rest.slice(dot + 1);
  const expected = b64url(createHmac("sha256", sessionKey()).update(body).digest());
  if (!safeEqual(sig, expected)) throw new Error("Your session is invalid. Please sign in again.");
  let p: SessionPayload;
  try {
    p = JSON.parse(fromB64url(body).toString("utf8"));
  } catch {
    throw new Error("Your session is invalid. Please sign in again.");
  }
  if (p.v !== 1 || !Number.isSafeInteger(p.id) || p.id === 0) throw new Error("Your session is invalid. Please sign in again.");
  if (Date.now() / 1000 > p.exp) throw new Error("Your session has expired. Please sign in again.");
  return {
    user: {
      id: p.id,
      first_name: p.fn,
      last_name: p.ln,
      username: p.un,
      photo_url: p.ph,
    },
    start_param: p.sp,
    auth_date: p.iat,
    raw: token,
  };
}

/** Telegram Login Widget data, checked as https://core.telegram.org/widgets/login#checking-authorization says. */
export function verifyTelegramWidget(data: Record<string, string | number | undefined>): TelegramUser {
  const hash = String(data.hash ?? "");
  if (!/^[a-f0-9]{64}$/.test(hash)) throw new Error("Telegram login failed. Please try again.");
  const check = Object.keys(data)
    .filter((k) => k !== "hash" && data[k] !== undefined && data[k] !== null && data[k] !== "")
    .sort()
    .map((k) => `${k}=${data[k]}`)
    .join("\n");
  const secret = createHash("sha256").update(botToken()).digest();
  const computed = createHmac("sha256", secret).update(check).digest("hex");
  if (!safeEqual(computed, hash)) throw new Error("Telegram login could not be verified. Please try again.");
  const authDate = Number(data.auth_date ?? 0);
  if (!authDate || Date.now() / 1000 - authDate > 86400) throw new Error("Telegram login expired. Please try again.");
  const id = Number(data.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error("Telegram login failed. Please try again.");
  return {
    id,
    first_name: data.first_name ? String(data.first_name) : undefined,
    last_name: data.last_name ? String(data.last_name) : undefined,
    username: data.username ? String(data.username) : undefined,
    photo_url: data.photo_url ? String(data.photo_url) : undefined,
  };
}

// ---- Passwords (PBKDF2-SHA256; 100k iterations is the Cloudflare Workers maximum) ----
const ITER = 100_000;

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iter: number): Promise<Buffer> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, key, 256);
  return Buffer.from(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await pbkdf2(password, salt, ITER);
  return `pbkdf2$${ITER}$${b64url(Buffer.from(salt))}$${b64url(hash)}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [alg, iter, salt, hash] = String(stored ?? "").split("$");
  if (alg !== "pbkdf2" || !iter || !salt || !hash) return false;
  const got = await pbkdf2(password, new Uint8Array(fromB64url(salt)), Number(iter));
  return safeEqual(b64url(got), hash);
}

/** Player ID for an email account: negative, so it can never be a real Telegram ID. */
export function newEmailPlayerId(): number {
  const r = crypto.getRandomValues(new Uint32Array(2));
  // 1e12 .. ~9e12, well inside JavaScript's safe integer range.
  return -(1_000_000_000_000 + (r[0] % 2_000_000) * 4_000_000 + (r[1] % 4_000_000));
}
