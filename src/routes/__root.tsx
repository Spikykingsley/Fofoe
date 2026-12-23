import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "sonner";
import { AdConsentDialog } from "@/components/AdConsentDialog";
import { useSettings } from "@/hooks/useProfile";
import { useTelegram } from "@/hooks/useTelegram";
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
  const open = ["/privacy", "/terms", "/about"].includes(path);
  if (tg.ready && tg.needsLogin && !open) return <WebLogin />;
  return <Outlet />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="mx-auto flex min-h-screen max-w-md flex-col">
        <Gate />
      </div>
      <AdScripts />
      <AdConsentDialog />
      <Toaster position="top-center" theme="dark" richColors closeButton={false} />
    </QueryClientProvider>
  );
}
