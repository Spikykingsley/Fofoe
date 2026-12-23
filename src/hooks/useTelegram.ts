import { useEffect, useState } from "react";
import type { TelegramWebApp } from "@/lib/telegram-types";

export type TelegramContext = {
  webApp: TelegramWebApp | null;
  initData: string;
  ready: boolean;
  user: TelegramWebApp["initDataUnsafe"]["user"] | null;
  startParam?: string;
};

function devContext(): TelegramContext {
  const devId =
    Number(localStorage.getItem("dev_telegram_id")) ||
    Math.floor(100000000 + Math.random() * 900000000);
  localStorage.setItem("dev_telegram_id", String(devId));
  return {
    webApp: null,
    initData: `dev:${devId}`,
    ready: true,
    user: { id: devId, first_name: "Guest", username: `guest_${devId}` },
  };
}

function fromWebApp(tg: TelegramWebApp): TelegramContext {
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
    tg.setHeaderColor?.("#0a0a1a");
    tg.setBackgroundColor?.("#0a0a1a");
  } catch (e) {
    console.warn("Telegram init failed", e);
  }
  if (!tg.initData && !tg.initDataUnsafe?.user) return devContext();
  return {
    webApp: tg,
    initData: tg.initData || `dev:${tg.initDataUnsafe?.user?.id ?? 111111}`,
    ready: true,
    user: tg.initDataUnsafe?.user ?? null,
    startParam: tg.initDataUnsafe?.start_param,
  };
}

const EMPTY: TelegramContext = { webApp: null, initData: "", ready: false, user: null };

/**
 * Initialize Telegram WebApp SDK as fast as possible.
 * The SDK script is loaded render-blocking in <head>, so on the first client
 * render window.Telegram is usually already present — no polling delay.
 */
export function useTelegram(): TelegramContext {
  const [ctx, setCtx] = useState<TelegramContext>(EMPTY);

  useEffect(() => {
    if (ctx.ready) return;
    let cancelled = false;
    const tg = window.Telegram?.WebApp;
    if (tg) {
      setCtx(fromWebApp(tg));
      return;
    }
    // Script still loading — poll fast, bail out to dev mode after 1.2s
    const started = Date.now();
    const iv = setInterval(() => {
      if (cancelled) return;
      const w = window.Telegram?.WebApp;
      if (w) {
        clearInterval(iv);
        setCtx(fromWebApp(w));
      } else if (Date.now() - started > 1200) {
        clearInterval(iv);
        setCtx(devContext());
      }
    }, 25);
    return () => {
      cancelled = true;
      clearInterval(iv);
    };
  }, [ctx.ready]);

  return ctx;
}

export function haptic(style: "light" | "medium" | "heavy" | "success" | "error" = "light") {
  const hf = window.Telegram?.WebApp?.HapticFeedback;
  if (!hf) return;
  if (style === "success" || style === "error") hf.notificationOccurred(style);
  else hf.impactOccurred(style);
}
