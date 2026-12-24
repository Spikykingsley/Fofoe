import { useCallback, useEffect, useRef } from "react";
import type { AdsgramController } from "@/lib/telegram-types";
import { useSettings } from "./useProfile";
import { requestAdConsent } from "./useAdConsent";
import { AD_NETWORK_KEYS, type AdNetworkKey } from "@/lib/settings-types";

export function useAdsgram() {
  const settings = useSettings();
  const controllerRef = useRef<AdsgramController | null>(null);
  const blockRef = useRef<string>("");

  useEffect(() => {
    if (!settings.ads_enabled) return;
    if (controllerRef.current && blockRef.current === settings.adsgram_block_id) return;
    const tryInit = () => {
      if (window.Adsgram) {
        try {
          controllerRef.current = window.Adsgram.init({ blockId: settings.adsgram_block_id });
          blockRef.current = settings.adsgram_block_id;
        } catch (e) {
          console.warn("AdsGram init failed:", e);
        }
        return true;
      }
      return false;
    };
    if (tryInit()) return;
    const iv = setInterval(() => {
      if (tryInit()) clearInterval(iv);
    }, 200);
    const to = setTimeout(() => clearInterval(iv), 10000);
    return () => {
      clearInterval(iv);
      clearTimeout(to);
    };
  }, [settings.ads_enabled, settings.adsgram_block_id]);

  useEffect(() => {
    const miniAppId = String(settings.adsgalaxy_placement_id ?? "").trim();
    if (!/^\d+$/.test(miniAppId)) return;
    const scriptId = "tapstar-adsgalaxy-sdk";
    if (document.getElementById(scriptId)) return;
    const script = document.createElement("script");
    script.id = scriptId;
    script.async = true;
    script.src = `https://app.adsgalaxy.online/sdk.js?id=${encodeURIComponent(miniAppId)}`;
    document.head.appendChild(script);
  }, [settings.adsgalaxy_placement_id]);

  const getMonetag = useCallback(() => {
    const fn = (window as unknown as Record<string, unknown>)[`show_${settings.monetag_zone_id}`];
    return typeof fn === "function" ? (fn as (opts?: unknown) => Promise<void>) : null;
  }, [settings.monetag_zone_id]);

  const showAdsgram = useCallback(async () => {
    const c = controllerRef.current;
    if (!c) return false;
    try {
      const result = await c.show();
      return result.done === true;
    } catch (e) {
      console.warn("AdsGram show failed:", e);
      return false;
    }
  }, []);

  const showMonetag = useCallback(async () => {
    const m = getMonetag();
    if (!m) return false;
    try {
      await m();
      return true;
    } catch (e) {
      console.warn("Monetag show failed:", e);
      return false;
    }
  }, [getMonetag]);

  /**
   * Show a rewarded ad. Only ever called from an explicit "watch ad" button,
   * and only after the player has agreed to see ads.
   */
  const showAd = useCallback(async (): Promise<boolean> => {
    if (!settings.ads_enabled) return false;
    const consented = await requestAdConsent();
    if (!consented) return false;
    const order = [
      ...(settings.ad_providers?.adsgram !== false ? [showAdsgram] : []),
      ...(settings.ad_providers?.monetag !== false ? [showMonetag] : []),
    ];
    for (const fn of order) {
      if (await fn()) return true;
    }
    // No provider confirmed an ad view. Do not issue an ad reward or refill.
    return false;
  }, [settings.ads_enabled, settings.ad_network_primary, showAdsgram, showMonetag]);

  const showAdsGalaxy = useCallback(async (): Promise<boolean> => {
    if (
      !settings.ad_providers?.adsgalaxy ||
      !/^\d+$/.test(String(settings.adsgalaxy_placement_id ?? ""))
    )
      return false;
    const show = (window as unknown as { showAdsGalaxy?: () => Promise<unknown> }).showAdsGalaxy;
    if (typeof show !== "function") return false;
    try {
      await show();
      return true;
    } catch (e) {
      console.warn("AdsGalaxy show failed:", e);
      return false;
    }
  }, [settings.ad_providers, settings.adsgalaxy_placement_id]);

  type Shown = { network: AdNetworkKey; durationMs: number };
  const runners = useCallback(
    (): Record<AdNetworkKey, () => Promise<boolean>> => ({
      adsgram: showAdsgram,
      monetag: showMonetag,
      adsgalaxy: showAdsGalaxy,
    }),
    [showAdsgram, showMonetag, showAdsGalaxy],
  );

  /** Try providers in order, with a 20s safety timeout each, and report which one served. */
  const tryProviders = useCallback(
    async (order: AdNetworkKey[]): Promise<Shown | null> => {
      const run = runners();
      for (const key of order) {
        if (settings.ad_providers?.[key] === false) continue;
        if (key === "adsgalaxy" && !settings.ad_providers?.adsgalaxy) continue;
        const started = Date.now();
        const ok = await Promise.race([
          run[key]().catch(() => false),
          new Promise<boolean>((r) => setTimeout(() => r(false), 20000)),
        ]);
        if (ok) return { network: key, durationMs: Date.now() - started };
      }
      return null;
    },
    [runners, settings.ad_providers],
  );

  /** Provider order for game ads: the admin's first + backup choice, then any other enabled provider. */
  const gameOrder = useCallback((): AdNetworkKey[] => {
    const first = settings.game_ad_primary_network ?? "adsgram";
    const backup = settings.game_ad_backup_network ?? "monetag";
    // Only try the explicitly selected primary and backup. Never show a third
    // network unexpectedly, and only attempt backup after primary returns no ad.
    return [...new Set<AdNetworkKey>([first, backup])];
  }, [settings.game_ad_primary_network, settings.game_ad_backup_network]);

  /** Rewarded ad that reports which network served it (for per-network rewards and stats). */
  const showAdDetailed = useCallback(async (): Promise<Shown | null> => {
    if (!settings.ads_enabled) return null;
    if (!(await requestAdConsent())) return null;
    return tryProviders(["adsgram", "monetag"]);
  }, [settings.ads_enabled, tryProviders]);

  const showGameAd = useCallback(async (): Promise<boolean> => {
    if (!settings.ads_enabled || settings.game_ads_enabled === false) return false;
    try {
      if (!(await requestAdConsent())) return false;
    } catch {
      return false;
    }
    return (await tryProviders(gameOrder())) !== null;
  }, [settings.ads_enabled, settings.game_ads_enabled, tryProviders, gameOrder]);

  /** In-game ad break: returns the serving network and how long the ad played, or null when no ad was available. */
  const showGameAdBreak = useCallback(async (): Promise<Shown | null> => {
    if (!settings.ads_enabled || settings.game_ads_enabled === false || settings.ad_placements?.during_game === false) return null;
    try {
      if (!(await requestAdConsent())) return null;
    } catch {
      return null;
    }
    return tryProviders(gameOrder());
  }, [settings.ads_enabled, settings.game_ads_enabled, tryProviders, gameOrder]);

  /**
   * Play an ad for a card (Bonus, Refill, task cards). Tries the card's chosen
   * network first, with the card's own block/zone ID when set. If that network
   * has no ad, any other enabled network is tried. Returns null when no network
   * had an ad (the caller tells the player nothing is available).
   */
  const showPlacementAd = useCallback(
    async (
      network: AdNetworkKey,
      blockId = "",
      allowFallback = false,
    ): Promise<(Shown & { fallback: boolean }) | null> => {
      if (!settings.ads_enabled) return null;
      try {
        if (!(await requestAdConsent())) return null;
      } catch {
        return null;
      }
      const id = blockId.trim();
      const enabled = (k: AdNetworkKey) =>
        k === "adsgalaxy"
          ? !!settings.ad_providers?.adsgalaxy
          : settings.ad_providers?.[k] !== false;
      const withTimeout = (p: Promise<boolean>) =>
        Promise.race([
          p.catch(() => false),
          new Promise<boolean>((r) => setTimeout(() => r(false), 20000)),
        ]);

      if (enabled(network)) {
        const started = Date.now();
        let ok = false;
        if (id && network === "adsgram" && window.Adsgram) {
          ok = await withTimeout(
            (async () => (await window.Adsgram!.init({ blockId: id }).show()).done === true)(),
          );
        } else if (id && network === "monetag") {
          const fn = (window as unknown as Record<string, unknown>)[`show_${id}`];
          ok =
            typeof fn === "function"
              ? await withTimeout((fn as () => Promise<void>)().then(() => true))
              : false;
        } else {
          ok = await withTimeout(runners()[network]());
        }
        if (ok) return { network, durationMs: Date.now() - started, fallback: false };
      }
      if (!allowFallback) return null;
      const rest = AD_NETWORK_KEYS.filter((k) => k !== network);
      const shown = await tryProviders(rest);
      return shown ? { ...shown, fallback: true } : null;
    },
    [settings.ads_enabled, settings.ad_providers, runners, tryProviders],
  );

  /** Task cards use their own placement first. Optional fallback is limited to AdsGram/Monetag. */
  const showTaskAd = useCallback(
    async (network: "adsgram" | "monetag", blockId: string, allowFallback = false) => {
      const primary = await showPlacementAd(network, blockId, false);
      if (primary || !allowFallback) return primary;
      const backup: "adsgram" | "monetag" = network === "adsgram" ? "monetag" : "adsgram";
      if (settings.ad_providers?.[backup] === false) return null;
      const shown = await showPlacementAd(backup, "", false);
      return shown ? { ...shown, fallback: true } : null;
    },
    [showPlacementAd, settings.ad_providers],
  );

  return { showAd, showAdDetailed, showGameAd, showGameAdBreak, showTaskAd, showPlacementAd };
}
