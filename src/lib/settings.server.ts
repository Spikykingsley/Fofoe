// Server-only settings + admin helpers.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import { DEFAULT_SETTINGS, type AppSettings } from "./settings-types";

const supabaseAdmin = _admin as any;

let cache: { at: number; value: AppSettings } | null = null;
const TTL = 10_000;

export async function getSettings(force = false): Promise<AppSettings> {
  if (!force && cache && Date.now() - cache.at < TTL) return cache.value;
  const { data, error } = await supabaseAdmin
    .from("app_settings")
    .select("*")
    .eq("id", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  const value: AppSettings = { ...DEFAULT_SETTINGS, ...(data ?? {}) };
  cache = { at: Date.now(), value };
  return value;
}

export function invalidateSettings() {
  cache = null;
}

export async function isAdminTelegramId(telegramId: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin
    .from("admins")
    .select("id")
    .eq("telegram_id", telegramId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return !!data;
}
