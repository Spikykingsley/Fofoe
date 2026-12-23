// Server-only helpers for game logic. Kept out of *.functions.ts so it stays
// outside the client bundle graph.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
const supabaseAdmin = _admin as any;
import type { TelegramUser } from "./telegram.server";

export const DAILY_REWARDS = [500, 1000, 2500, 5000, 10000, 25000, 50000];
export const STARS_RATE = 10000; // 10,000 coins = 1 Star
export const MIN_WITHDRAWAL_STARS = 50; // 500,000 coins
export const REFERRAL_BONUS = 5000;
export const AD_COIN_REWARD = 500;
export const WITHDRAWALS_ENABLED = false; // Flip to true after AdsGram approval

export type ProfileRow = {
  id: string;
  telegram_id: number;
  username: string | null;
  first_name: string | null;
  last_name: string | null;
  photo_url: string | null;
  coins: number;
  total_earned: number;
  energy: number;
  energy_max: number;
  energy_regen: number;
  energy_updated_at: string;
  tap_power: number;
  level: number;
  referrer_id: string | null;
  referrals_count: number;
  daily_streak: number;
  last_checkin_date: string | null;
  created_at: string;
};

/**
 * Seconds of real time required for ONE energy point to regenerate.
 * Higher = slower refill. Keep in sync with the client tick in useProfile.
 */
export const ENERGY_REGEN_SECONDS = 6;

/** Compute current energy given stored value + time since last update. */
export function computeEnergy(profile: Pick<ProfileRow, "energy" | "energy_max" | "energy_regen" | "energy_updated_at">): number {
  const elapsed = Math.max(0, (Date.now() - new Date(profile.energy_updated_at).getTime()) / 1000);
  const regen = Math.floor((elapsed / ENERGY_REGEN_SECONDS) * profile.energy_regen);
  return Math.min(profile.energy_max, profile.energy + regen);
}


/** Get or create profile from a verified Telegram user. */
export async function upsertProfile(
  user: TelegramUser,
  startParam?: string,
): Promise<ProfileRow> {
  const { data: existing } = await supabaseAdmin
    .from("profiles")
    .select("*")
    .eq("telegram_id", user.id)
    .maybeSingle();

  if (existing) {
    // Refresh display fields opportunistically
    const patch: Record<string, any> = {};
    if (user.username && user.username !== existing.username) patch.username = user.username;
    if (user.first_name && user.first_name !== existing.first_name) patch.first_name = user.first_name;
    if (user.last_name && user.last_name !== existing.last_name) patch.last_name = user.last_name;
    if (user.photo_url && user.photo_url !== existing.photo_url) patch.photo_url = user.photo_url;
    if (user.language_code && user.language_code !== existing.language_code) patch.language_code = user.language_code;
    if (Object.keys(patch).length) {
      await supabaseAdmin.from("profiles").update(patch as never).eq("id", existing.id);
    }
    return existing as ProfileRow;
  }

  // Handle referral via start_param (format: "ref_<uuid>" or plain uuid)
  let referrerId: string | null = null;
  if (startParam) {
    const refCandidate = startParam.startsWith("ref_") ? startParam.slice(4) : startParam;
    const { data: referrer } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .eq("id", refCandidate)
      .maybeSingle();
    if (referrer) referrerId = referrer.id;
  }

  const insert = {
    telegram_id: user.id,
    username: user.username ?? null,
    first_name: user.first_name ?? null,
    last_name: user.last_name ?? null,
    photo_url: user.photo_url ?? null,
    language_code: user.language_code ?? null,
    referrer_id: referrerId,
    coins: referrerId ? REFERRAL_BONUS : 0,
    total_earned: referrerId ? REFERRAL_BONUS : 0,
  };

  const { data: created, error } = await supabaseAdmin
    .from("profiles")
    .insert(insert)
    .select("*")
    .single();
  if (error) throw error;

  if (referrerId) {
    // Credit referrer
    const { data: refProfile } = await supabaseAdmin
      .from("profiles")
      .select("id, coins, total_earned, referrals_count")
      .eq("id", referrerId)
      .single();
    if (refProfile) {
      await supabaseAdmin
        .from("profiles")
        .update({
          coins: refProfile.coins + REFERRAL_BONUS,
          total_earned: refProfile.total_earned + REFERRAL_BONUS,
          referrals_count: refProfile.referrals_count + 1,
        })
        .eq("id", referrerId);
    }
  }

  return created as ProfileRow;
}
