import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — TapStar" },
      { name: "description", content: "The rules for playing TapStar and using in-game rewards." },
    ],
  }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold mb-4">Terms of Service</h1>
      <p className="text-muted-foreground mb-4">Last updated: {new Date().toISOString().slice(0, 10)}</p>

      <h2 className="mt-6 mb-2 font-bold">1. Acceptance</h2>
      <p>By opening TapStar you agree to these Terms and to our Privacy Policy.</p>

      <h2 className="mt-6 mb-2 font-bold">2. The game</h2>
      <p>TapStar is a free-to-play Telegram Mini App. You earn in-game coins by tapping, completing daily quests, watching rewarded ads, inviting friends, and reaching leaderboard positions. Coins have no cash value and are not property.</p>

      <h2 className="mt-6 mb-2 font-bold">3. Rewarded ads</h2>
      <p>Rewarded ads are provided by AdsGram. Rewards are credited only after a full ad view is confirmed. Attempting to manipulate ad views, click bots, or emulator abuse may result in balance reset or account ban.</p>

      <h2 className="mt-6 mb-2 font-bold">4. Withdrawals</h2>
      <p>When the withdrawal system is enabled you may convert in-game coins into Telegram Stars at the published rate, subject to minimum thresholds and identity checks. Requests are reviewed to prevent fraud and may take up to 14 days.</p>

      <h2 className="mt-6 mb-2 font-bold">5. Prohibited behaviour</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Automated tapping, bots, or scripts.</li>
        <li>Multiple accounts per person.</li>
        <li>Attempts to bypass ad-view verification, energy limits, or rate limits.</li>
        <li>Reverse engineering or attacking our backend.</li>
      </ul>
      <p className="mt-2">We may reset balances or terminate accounts that violate these Terms.</p>

      <h2 className="mt-6 mb-2 font-bold">6. Changes</h2>
      <p>We may change rewards, rates, mechanics, and these Terms as the game evolves. Continued play after changes are posted means you accept them.</p>

      <h2 className="mt-6 mb-2 font-bold">7. Disclaimer</h2>
      <p>TapStar is provided "as is", without warranties of any kind. To the maximum extent permitted by law, we are not liable for indirect or consequential damages.</p>

      <h2 className="mt-6 mb-2 font-bold">8. Contact</h2>
      <p>Message our support bot on Telegram.</p>
    </main>
  );
}
