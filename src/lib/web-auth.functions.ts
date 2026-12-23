// Sign-in for players who open TapStar in a normal browser instead of inside Telegram.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
const supabaseAdmin = _admin as any;

const MAX_FAILS = 8;
const LOCK_MINUTES = 15;

function cleanRef(ref: unknown): string | undefined {
  const s = String(ref ?? "").trim();
  return /^(ref_)?[0-9a-f-]{36}$/i.test(s) ? s : undefined;
}

let botNameCache: { name: string | null; at: number } | null = null;

/** The bot's @username, for the "Log in with Telegram" button. */
export const getWebLoginConfig = createServerFn({ method: "GET" }).handler(async () => {
  if (botNameCache && Date.now() - botNameCache.at < 3_600_000) return { botUsername: botNameCache.name };
  const token = process.env.TELEGRAM_BOT_TOKEN;
  let name: string | null = null;
  if (token) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/getMe`);
      const j = (await r.json()) as { ok?: boolean; result?: { username?: string } };
      name = j.ok ? (j.result?.username ?? null) : null;
    } catch {
      name = null;
    }
  }
  botNameCache = { name, at: Date.now() };
  return { botUsername: name };
});

export const loginWithTelegramWidget = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        user: z.object({
          id: z.union([z.number(), z.string()]),
          first_name: z.string().optional(),
          last_name: z.string().optional(),
          username: z.string().optional(),
          photo_url: z.string().optional(),
          auth_date: z.union([z.number(), z.string()]),
          hash: z.string(),
        }),
        ref: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyTelegramWidget, signWebSession } = await import("./web-session.server");
    const user = verifyTelegramWidget(data.user as Record<string, string | number | undefined>);
    return { session: signWebSession(user, "tg", cleanRef(data.ref)) };
  });

const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address.").max(200);

export const signUpWithEmail = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        email: emailSchema,
        password: z.string().min(8, "Use at least 8 characters for your password.").max(200),
        name: z.string().trim().min(2, "Enter your name (at least 2 letters).").max(40),
        ref: z.string().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { hashPassword, newEmailPlayerId, signWebSession } = await import("./web-session.server");
    const { data: existing } = await supabaseAdmin.from("web_accounts").select("id").eq("email", data.email).maybeSingle();
    if (existing) throw new Error("An account with this email already exists. Sign in instead.");
    const password_hash = await hashPassword(data.password);
    for (let attempt = 0; attempt < 4; attempt++) {
      const telegram_id = newEmailPlayerId();
      const { error } = await supabaseAdmin
        .from("web_accounts")
        .insert({ email: data.email, password_hash, telegram_id, display_name: data.name });
      if (!error) {
        return {
          session: signWebSession({ id: telegram_id, first_name: data.name }, "email", cleanRef(data.ref)),
        };
      }
      if (/relation .*web_accounts|web_accounts.*does not exist|schema cache/i.test(error.message)) {
        throw new Error("Email sign-up isn't set up yet. Please try again later.");
      }
      if (/duplicate|23505/i.test(`${error.code} ${error.message}`)) {
        if (/email/i.test(error.message)) throw new Error("An account with this email already exists. Sign in instead.");
        continue; // player ID clash: pick another
      }
      throw new Error(error.message);
    }
    throw new Error("Could not create your account. Please try again.");
  });

export const signInWithEmail = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ email: emailSchema, password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { checkPassword, signWebSession } = await import("./web-session.server");
    const { data: acc, error } = await supabaseAdmin
      .from("web_accounts")
      .select("id, telegram_id, display_name, password_hash, failed_attempts, locked_until")
      .eq("email", data.email)
      .maybeSingle();
    if (error && /web_accounts|schema cache/i.test(error.message)) {
      throw new Error("Email sign-in isn't set up yet. Please try again later.");
    }
    const wrong = "Wrong email or password.";
    if (!acc) throw new Error(wrong);
    if (acc.locked_until && new Date(acc.locked_until).getTime() > Date.now()) {
      throw new Error(`Too many wrong tries. Please wait ${LOCK_MINUTES} minutes and try again.`);
    }
    const ok = await checkPassword(data.password, acc.password_hash);
    if (!ok) {
      const fails = (Number(acc.failed_attempts) || 0) + 1;
      await supabaseAdmin
        .from("web_accounts")
        .update(
          fails >= MAX_FAILS
            ? { failed_attempts: 0, locked_until: new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() }
            : { failed_attempts: fails },
        )
        .eq("id", acc.id);
      throw new Error(wrong);
    }
    if (acc.failed_attempts || acc.locked_until) {
      await supabaseAdmin.from("web_accounts").update({ failed_attempts: 0, locked_until: null }).eq("id", acc.id);
    }
    return {
      session: signWebSession({ id: Number(acc.telegram_id), first_name: acc.display_name ?? undefined }, "email"),
    };
  });
