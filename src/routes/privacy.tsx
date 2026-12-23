import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — TapStar" },
      { name: "description", content: "How TapStar handles your Telegram profile data and ad information." },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold mb-4">Privacy Policy</h1>
      <p className="text-muted-foreground mb-4">Last updated: {new Date().toISOString().slice(0, 10)}</p>

      <h2 className="mt-6 mb-2 font-bold">1. What we collect</h2>
      <p>When you open TapStar inside Telegram, we receive the public Telegram profile fields the Telegram Mini App API passes to us: your Telegram user ID, first name, optional username, optional language code, and optional public photo URL. We never receive your phone number, email, contacts, or messages.</p>
      <p>If you play in a normal web browser instead, you can log in with Telegram (we receive the same public profile fields from Telegram's official login) or create an email account. For an email account we store your email address, the name you choose and a securely hashed password (never the password itself).</p>

      <h2 className="mt-6 mb-2 font-bold">2. What we store</h2>
      <p>We store your Telegram user ID and the profile fields above so we can keep your coin balance, energy, level, streak, referrals, and task progress between sessions. Data is stored on our backend (Supabase / Lovable Cloud) and protected by row-level security rules.</p>

      <h2 className="mt-6 mb-2 font-bold">3. Advertising</h2>
      <p>TapStar shows rewarded video ads via <a className="underline" href="https://adsgram.ai" target="_blank" rel="noopener">AdsGram</a>. AdsGram may collect an anonymous device identifier and ad-interaction data to serve non-personalized ads and prevent fraud. See <a className="underline" href="https://adsgram.ai/privacy" target="_blank" rel="noopener">AdsGram's Privacy Policy</a>.</p>

      <h2 className="mt-6 mb-2 font-bold">4. How we use your data</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Run gameplay: balances, energy, tasks, leaderboards, referrals.</li>
        <li>Detect and prevent cheating (e.g. rate-limits, ad-view uniqueness).</li>
        <li>Process withdrawal requests (once enabled).</li>
      </ul>

      <h2 className="mt-6 mb-2 font-bold">5. Data sharing</h2>
      <p>We do not sell your data. We share limited data only with our infrastructure providers (hosting, database) and the advertising partner AdsGram, strictly to operate the game.</p>

      <h2 className="mt-6 mb-2 font-bold">6. Data retention & deletion</h2>
      <p>You can request full deletion of your account and data at any time by messaging our support bot inside Telegram. We will remove your account within 30 days.</p>

      <h2 className="mt-6 mb-2 font-bold">7. Children</h2>
      <p>TapStar is not intended for users under 13. If we learn we have data from a child under 13, we will delete it.</p>

      <h2 className="mt-6 mb-2 font-bold">8. Contact</h2>
      <p>Questions? Message our support bot on Telegram.</p>
    </main>
  );
}
