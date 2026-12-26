import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "sonner";
import { useSettings } from "@/hooks/useProfile";
import { useTelegram } from "@/hooks/useTelegram";
import { useAdsgram } from "@/hooks/useAdsgram";
import { WebLogin } from "@/components/WebLogin";

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <h1 className="text-4xl font-bold">404</h1>
        <p className="mt-2 text-sm text-muted-foreground">Page not found</p>
        <a
          href="/"
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          Back to game
        </a>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no",
      },
      { title: "TapStar — Tap. Earn. Withdraw." },
      {
        name: "description",
        content:
          "Tap the coin, earn crypto-style rewards, and complete daily quests. Play free inside Telegram.",
      },
      { name: "theme-color", content: "#0a0a1a" },
      { property: "og:title", content: "TapStar — Tap. Earn. Withdraw." },
      {
        property: "og:description",
        content:
          "Tap the coin, earn crypto-style rewards, and complete daily quests. Play free inside Telegram.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "TapStar — Tap. Earn. Withdraw." },
      {
        name: "twitter:description",
        content:
          "Tap the coin, earn crypto-style rewards, and complete daily quests. Play free inside Telegram.",
      },
      {
        property: "og:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/0626c28f-7a10-4b26-8a00-692ada46df21",
      },
      {
        name: "twitter:image",
        content:
          "https://storage.googleapis.com/gpt-engineer-file-uploads/attachments/og-images/0626c28f-7a10-4b26-8a00-692ada46df21",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
    scripts: [
      // Render-blocking on purpose: tiny file, and having window.Telegram ready
      // on first paint removes ~1s of polling before auth can start.
      { src: "https://telegram.org/js/telegram-web-app.js" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Automatic interstitials run only when the master and placement switches are enabled. */
function AutomaticInterstitials() {
  const settings = useSettings();
  const { showPlacementAd } = useAdsgram();
  useEffect(() => {
    if (!settings.ads_enabled || !settings.auto_interstitial_enabled || settings.ad_placements?.interstitial === false) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const interval = (settings.reduced_game_ads_enabled
      ? 5
      : Math.max(1, Number(settings.auto_interstitial_minutes) || 5)) * 60_000;
    const run = async () => {
      if (cancelled) return;
      const network = settings.ad_network_primary === "monetag" || settings.ad_network_primary === "adsgalaxy" ? settings.ad_network_primary : "adsgram";
      await showPlacementAd(network, network === "adsgram" ? "int-68090" : "", false).catch(() => null);
      if (!cancelled) timer = setTimeout(run, interval);
    };
    timer = setTimeout(run, 1500);
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [settings.ads_enabled, settings.auto_interstitial_enabled, settings.auto_interstitial_minutes, settings.ad_placements?.interstitial, settings.ad_network_primary, settings.reduced_game_ads_enabled, showPlacementAd]);
  return null;
}

/** Ad SDKs are injected after first paint so they never delay the game UI. */
function AdScripts() {
  const settings = useSettings();
  useEffect(() => {
    if (!settings.ads_enabled) return;
    const id = window.setTimeout(() => {
      if (!document.getElementById("adsgram-sdk")) {
        const s = document.createElement("script");
        s.id = "adsgram-sdk";
        s.src = "https://sad.adsgram.ai/js/sad.min.js";
        s.async = true;
        document.body.appendChild(s);
      }
      // Main Monetag zone plus any zone set on a home or task ad card.
      const zones = new Set(
        [
          settings.monetag_zone_id,
          ...Object.values(settings.home_ad_cards ?? {})
            .filter((c) => c.network === "monetag")
            .map((c) => c.block_id),
          ...(settings.task_ad_cards ?? [])
            .filter((c) => c.network === "monetag")
            .map((c) => c.block_id),
        ]
          .map((z) => String(z ?? "").trim())
          .filter((z) => /^\d+$/.test(z)),
      );
      for (const zone of zones) {
        if (document.getElementById(`monetag-${zone}`)) continue;
        const m = document.createElement("script");
        m.id = `monetag-${zone}`;
        m.src = "https://libtl.com/sdk.js";
        m.async = true;
        m.dataset.zone = zone;
        m.dataset.sdk = `show_${zone}`;
        document.body.appendChild(m);
      }
    }, 400);
    return () => window.clearTimeout(id);
  }, [
    settings.ads_enabled,
    settings.monetag_zone_id,
    settings.home_ad_cards,
    settings.task_ad_cards,
  ]);
  return null;
}

/** In a normal browser, players sign in first; inside Telegram nothing changes. Legal pages stay open. */
function Gate() {
  const tg = useTelegram();
  const path = useRouterState({ select: (st) => st.location.pathname });
  const open = ["/privacy", "/terms", "/about", "/preview"].includes(path);
  if (tg.ready && tg.needsLogin && !open) {
    if (path === "/") return <PublicWebsite />;
    return <WebLogin />;
  }
  return <Outlet />;
}

/** Public browser preview for reviewers and visitors. Account actions remain behind authentication. */
function PublicWebsite() {
  const [showLogin, setShowLogin] = useState(false);
  if (showLogin) return <WebLogin />;

  const features = [
    { title: "Tap to Earn", detail: "Explore the TapStar coin and energy experience.", icon: "🪙" },
    { title: "Mini Games", detail: "Reflex Rush, Memory Vault, Math Storm and Dodge Storm.", icon: "🎮" },
    { title: "Tasks & Rewards", detail: "Discover available tasks and optional watch-ad reward cards.", icon: "🎁" },
    { title: "Bonus & Refill", detail: "See the bonus coin and energy refill features.", icon: "⚡" },
    { title: "Leaderboard", detail: "Follow player rankings when the feature is enabled.", icon: "🏆" },
    { title: "Withdrawals", detail: "Review the withdrawal feature; account verification is required.", icon: "💳" },
  ];

  return (
    <main className="min-h-screen px-5 py-8">
      <div className="mx-auto flex w-full max-w-2xl flex-col">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent text-2xl shadow-lg">⭐</div>
            <div>
              <h1 className="text-2xl font-black text-gradient-gold">TapStar</h1>
              <p className="text-xs text-muted-foreground">Tap. Earn. Play.</p>
            </div>
          </div>
          <div className="flex items-center gap-2"><a href="/preview" className="rounded-xl border border-primary/40 px-3 py-2.5 text-xs font-bold text-primary">Preview app</a><button onClick={() => setShowLogin(true)} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground">Sign in</button></div>
        </header>

        <section className="mt-10 rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-card to-accent/10 p-6 text-center shadow-xl sm:p-9">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-yellow-300 via-primary to-yellow-700 text-4xl shadow-[0_0_55px_oklch(0.72_0.19_45/0.3)]">⭐</div>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.25em] text-primary">Welcome to TapStar</p>
          <h2 className="mt-2 text-3xl font-black leading-tight sm:text-4xl">Tap. Play. Earn rewards.</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-muted-foreground">Explore the TapStar experience on the web or open it inside Telegram. You can browse this preview without signing in.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><a href="/preview" className="rounded-xl border border-primary/50 px-6 py-3 text-sm font-extrabold text-primary">Preview the app</a><button onClick={() => setShowLogin(true)} className="rounded-xl bg-primary px-7 py-3 text-sm font-extrabold text-primary-foreground shadow-lg">Sign in to play</button></div>
          <p className="mt-3 text-[11px] text-muted-foreground">Telegram and browser sign-in are supported. Account actions require authentication.</p>
        </section>

        <section className="mt-8">
          <div className="mb-4">
            <h2 className="text-xl font-extrabold">Explore TapStar</h2>
            <p className="mt-1 text-xs text-muted-foreground">A preview of the features available in the app.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {features.map((feature) => (
              <article key={feature.title} className="rounded-2xl border border-white/10 bg-card/70 p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-xl">{feature.icon}</span>
                  <h3 className="text-sm font-bold">{feature.title}</h3>
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">{feature.detail}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap justify-center gap-x-5 gap-y-2 border-t border-white/10 pt-5 text-xs text-muted-foreground">
          <a href="/about" className="hover:text-foreground">About</a>
          <a href="/privacy" className="hover:text-foreground">Privacy Policy</a>
          <a href="/terms" className="hover:text-foreground">Terms</a>
        </footer>
      </div>
    </main>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="mx-auto flex min-h-screen max-w-md flex-col">
        <Gate />
      </div>
      <AdScripts />
      <AutomaticInterstitials />
      <Toaster position="top-center" theme="dark" richColors closeButton={false} />
    </QueryClientProvider>
  );
}
