// Explicit user consent for rewarded ads (AdsGram moderation rule #6).
// Ads are never shown until the player has actively agreed, and consent can
// be withdrawn at any time from the About page.
import { useSyncExternalStore } from "react";

export type AdConsent = "granted" | "denied" | null;

const KEY = "tapstar_ads_consent";

let consent: AdConsent = null;
let asking = false;
let resolver: ((ok: boolean) => void) | null = null;
const listeners = new Set<() => void>();

/** Cached immutable snapshot — must stay referentially stable between emits. */
let snapshot: { consent: AdConsent; asking: boolean } = { consent, asking };
const serverSnapshot: { consent: AdConsent; asking: boolean } = {
  consent: null,
  asking: false,
};

function emit() {
  if (snapshot.consent === consent && snapshot.asking === asking) return;
  snapshot = { consent, asking };
  listeners.forEach((l) => l());
}


function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Read the persisted choice once on the client. */
export function hydrateAdConsent() {
  if (typeof window === "undefined") return;
  const raw = window.localStorage.getItem(KEY);
  consent = raw === "granted" || raw === "denied" ? raw : null;
  emit();
}

export function setAdConsent(value: Exclude<AdConsent, null>) {
  consent = value;
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    /* private mode */
  }
  if (resolver) {
    resolver(value === "granted");
    resolver = null;
  }
  asking = false;
  emit();
}

export function dismissAdConsent() {
  if (resolver) {
    resolver(false);
    resolver = null;
  }
  asking = false;
  emit();
}

export function getAdConsent(): AdConsent {
  return consent;
}

export function useAdConsentState() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => serverSnapshot,
  );
}


/**
 * Resolves true when the player has agreed to see ads. If they have never
 * answered, the consent sheet opens and the promise resolves with their
 * answer. A declined player simply keeps playing without ads.
 */
export function requestAdConsent(): Promise<boolean> {
  if (consent === "granted") return Promise.resolve(true);
  if (consent === "denied") return Promise.resolve(false);
  asking = true;
  emit();
  return new Promise<boolean>((resolve) => {
    resolver = resolve;
  });
}
