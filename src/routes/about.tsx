import { createFileRoute } from "@tanstack/react-router";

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
      <p>TapStar is free and supported by short rewarded video ads served by AdsGram and Monetag. Rewarded ads give you bonus coins and energy refills.</p>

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
