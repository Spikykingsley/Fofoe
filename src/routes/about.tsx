import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { hydrateAdConsent, setAdConsent, useAdConsentState } from "@/hooks/useAdConsent";

function AdPreferences() {
  const { consent } = useAdConsentState();
  useEffect(() => { hydrateAdConsent(); }, []);
  return (
    <div className="mt-3 rounded-2xl bg-white/5 p-4">
      <p className="text-xs text-muted-foreground">
        Current choice:{" "}
        <span className="font-bold text-foreground">
          {consent === "granted" ? "Rewarded ads allowed" : consent === "denied" ? "No ads" : "Not set — you will be asked before the first ad"}
        </span>
      </p>
      <div className="mt-3 flex gap-2">
        <button onClick={() => setAdConsent("granted")} className="flex-1 rounded-xl bg-primary py-2 text-xs font-bold text-primary-foreground">Allow rewarded ads</button>
        <button onClick={() => setAdConsent("denied")} className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-bold">Turn ads off</button>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — TapStar" },
      { name: "description", content: "About TapStar — a Telegram Mini App tap-to-earn game with rewarded ads." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold mb-4">About TapStar</h1>
      <p>TapStar is a free-to-play Telegram Mini App where you tap a coin to earn rewards, complete daily quests, upgrade your miner, invite friends, and climb the global leaderboard.</p>
      <p className="mt-3">The game is fully playable inside Telegram — no downloads, no accounts, no passwords. Your Telegram profile is your identity.</p>

      <h2 className="mt-6 mb-2 font-bold">Monetization</h2>
      <p>TapStar is free and supported by short rewarded video ads served by AdsGram and Monetag. Every core feature — tapping, quests, daily check-in, boosts, the arcade and withdrawals — works fully without ads. An ad only ever plays after you tap a clearly labelled bonus button, and you must agree once before we show any ad.</p>

      <h2 className="mt-6 mb-2 font-bold">Ad preferences</h2>
      <AdPreferences />

      <h2 className="mt-6 mb-2 font-bold">Fair play</h2>
      <p>All coin balances, energy, upgrades, and ad-reward eligibility are validated on our server. This keeps the leaderboard fair and the economy healthy for everyone.</p>

      <h2 className="mt-6 mb-2 font-bold">Links</h2>
      <ul className="mt-1 list-disc pl-5 space-y-1">
        <li><a className="underline" href="/privacy">Privacy Policy</a></li>
        <li><a className="underline" href="/terms">Terms of Service</a></li>
        <li><a className="underline" href="https://adsgram.ai" target="_blank" rel="noopener">Ads by AdsGram</a></li>
      </ul>
    </main>
  );
}
