import { useCallback, useEffect, useRef } from "react";
import type { AdsgramController } from "@/lib/telegram-types";
import { useSettings } from "./useProfile";
import { requestAdConsent } from "./useAdConsent";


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
    if (!/^\\d+$/.test(miniAppId)) return;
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
    if (!settings.ad_providers?.adsgalaxy || !/^\\d+$/.test(String(settings.adsgalaxy_placement_id ?? ""))) return false;
    const show = (window as unknown as { showAdsGalaxy?: () => Promise<unknown> }).showAdsGalaxy;
    if (typeof show !== "function") return false;
    try { await show(); return true; } catch (e) { console.warn("AdsGalaxy show failed:", e); return false; }
  }, [settings.ad_providers, settings.adsgalaxy_placement_id]);

  const showGameAd = useCallback(async (): Promise<boolean> => {
    if (!settings.ads_enabled) return false;
    try {
      if (!(await requestAdConsent())) return false;
    } catch {
      return false;
    }
    const order = [
      ...(settings.ad_providers?.adsgram !== false ? [showAdsgram] : []),
      ...(settings.ad_providers?.monetag !== false ? [showMonetag] : []),
      ...(settings.ad_providers?.adsgalaxy ? [showAdsGalaxy] : []),
    ];
    for (const fn of order) if (await fn()) return true;
    return false;
  }, [settings.ads_enabled, settings.ad_providers, showAdsgram, showMonetag, showAdsGalaxy]);

  return { showAd, showGameAd };
}
