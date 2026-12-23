// Tiny external store for player profile + app settings shared across routes.
import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, type AppSettings } from "@/lib/settings-types";

export type ProfileState = {
  id: string;
  telegram_id: number;
  username: string | null;
  first_name: string | null;
  photo_url: string | null;
  coins: number;
  total_earned: number;
  energy: number;
  energy_max: number;
  energy_regen: number;
  tap_power: number;
  level: number;
  referrals_count: number;
  daily_streak: number;
  last_checkin_date: string | null;
  ton_wallet?: string | null;
};

type Store = {
  profile: ProfileState | null;
  settings: AppSettings;
  isAdmin: boolean;
};

const CACHE_KEY = "tapstar_profile_v1";

function readCache(): ProfileState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ProfileState) : null;
  } catch {
    return null;
  }
}

let state: Store = { profile: null, settings: DEFAULT_SETTINGS, isAdmin: false };
const listeners = new Set<() => void>();
function emit() { listeners.forEach((l) => l()); }

/**
 * Taps applied locally but not yet acknowledged by the server. Used so a
 * server profile arriving mid-burst never wipes taps made after the flush
 * request left the device (that was making the counter "lose" taps).
 */
let unsyncedTaps = 0;
/** Fractional energy carry so regen can be slower than 1 point per second. */
let regenCarry = 0;

/** Hydrate instantly from the last known profile so the UI paints immediately. */
export function hydrateFromCache() {
  if (state.profile) return;
  const cached = readCache();
  if (cached) {
    state = { ...state, profile: cached };
    emit();
  }
}

export function setProfile(p: ProfileState) {
  state = { ...state, profile: p };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(p)); } catch { /* ignore */ }
  emit();
}

/**
 * Merge an authoritative server profile while preserving taps the player made
 * while the request was in flight.
 */
export function commitServerProfile(p: ProfileState, tapsAcknowledged = 0) {
  unsyncedTaps = Math.max(0, unsyncedTaps - tapsAcknowledged);
  if (unsyncedTaps === 0) {
    setProfile(p);
    return;
  }
  const extra = unsyncedTaps * p.tap_power;
  setProfile({
    ...p,
    coins: p.coins + extra,
    total_earned: p.total_earned + extra,
    energy: Math.max(0, p.energy - extra),
  });
}

export function setSettings(s: AppSettings) {
  state = { ...state, settings: { ...DEFAULT_SETTINGS, ...s } };
  emit();
}

export function setIsAdmin(v: boolean) {
  if (state.isAdmin === v) return;
  state = { ...state, isAdmin: v };
  emit();
}

/** Returns true when the tap was accepted locally (enough energy). */
export function optimisticTap(power: number): boolean {
  if (!state.profile) return false;
  const p = state.profile;
  if (p.energy < power) return false;
  unsyncedTaps += 1;
  state = {
    ...state,
    profile: {
      ...p,
      coins: p.coins + power,
      total_earned: p.total_earned + power,
      energy: p.energy - power,
    },
  };
  emit();
  return true;
}

/**
 * Called once per second. `secondsPerPoint` slows the refill down: with 6, a
 * player regenerates energy_regen points every 6 seconds.
 */
export function regenTick(secondsPerPoint = 6) {
  if (!state.profile) return;
  const p = state.profile;
  if (p.energy >= p.energy_max) { regenCarry = 0; return; }
  regenCarry += p.energy_regen / Math.max(1, secondsPerPoint);
  if (regenCarry < 1) return;
  const gain = Math.floor(regenCarry);
  regenCarry -= gain;
  state = {
    ...state,
    profile: { ...p, energy: Math.min(p.energy_max, p.energy + gain) },
  };
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useProfile(): ProfileState | null {
  return useSyncExternalStore(subscribe, () => state.profile, () => state.profile);
}

export function useSettings(): AppSettings {
  return useSyncExternalStore(subscribe, () => state.settings, () => state.settings);
}

export function useIsAdmin(): boolean {
  return useSyncExternalStore(subscribe, () => state.isAdmin, () => false);
}
