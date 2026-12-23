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
    if (!settings.ads_enabled) return true;
    const consented = await requestAdConsent();
    if (!consented) return false;
    const primaryFirst = settings.ad_network_primary === "monetag";
    const order = primaryFirst ? [showMonetag, showAdsgram] : [showAdsgram, showMonetag];
    for (const fn of order) {
      if (await fn()) return true;
    }
    // No SDK available (dev / blocked): let the flow continue; the server
    // still enforces cooldowns and daily caps.
    await new Promise((r) => setTimeout(r, 300));
    return true;
  }, [settings.ads_enabled, settings.ad_network_primary, showAdsgram, showMonetag]);


  return { showAd };
}
