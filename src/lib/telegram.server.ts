// Server-only Telegram initData verification.
// See https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
import { createHmac } from "crypto";
import { WEB_PREFIX, verifyWebSession } from "./web-session.server";

export type TelegramUser = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  photo_url?: string;
};

export type VerifiedInitData = {
  user: TelegramUser;
  start_param?: string;
  auth_date: number;
  raw: string;
};

/**
 * Verify Telegram Mini App initData string.
 * Returns parsed user on success, throws on failure.
 * In DEV_MODE (no TELEGRAM_BOT_TOKEN set) accepts a "dev:<telegram_id>" pseudo-initData
 * so preview works without a real bot.
 */
export function verifyInitData(initData: string): VerifiedInitData {
  // Browser players (Log in with Telegram, or email) send a signed TapStar session instead.
  if (initData?.startsWith(WEB_PREFIX)) return verifyWebSession(initData);

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const isProd = process.env.NODE_ENV === "production";

  // Dev fallback: accepted when no bot token is configured, or outside production
  // (Telegram clients on old versions / direct preview links expose no initData).
  if (initData?.startsWith("dev:") && (!botToken || !isProd)) {
    const id = Number(initData.slice(4)) || 111111111;
    return {
      user: {
        id,
        first_name: "Dev",
        username: `dev_${id}`,
        language_code: "en",
      },
      auth_date: Math.floor(Date.now() / 1000),
      raw: initData,
    };
  }

  if (!botToken) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN is not configured. Set it as a secret to enable Telegram auth.",
    );
  }

  if (!initData) throw new Error("Missing initData");


  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) throw new Error("Missing hash in initData");
  params.delete("hash");

  // Build data_check_string per Telegram spec
  const dataCheckString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("\n");

  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const computedHash = createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");

  if (computedHash !== hash) {
    throw new Error("Invalid initData signature");
  }

  const authDate = Number(params.get("auth_date") ?? 0);
  // Reject data older than 24h
  if (!authDate || Date.now() / 1000 - authDate > 60 * 60 * 24) {
    throw new Error("initData expired");
  }

  const userJson = params.get("user");
  if (!userJson) throw new Error("Missing user in initData");
  const user = JSON.parse(userJson) as TelegramUser;
  if (!user.id) throw new Error("Invalid user in initData");

  return {
    user,
    start_param: params.get("start_param") ?? undefined,
    auth_date: authDate,
    raw: initData,
  };
}
