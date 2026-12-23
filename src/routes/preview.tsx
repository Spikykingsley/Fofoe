import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PayoutProofs } from "@/components/PayoutProofs";

export const Route = createFileRoute("/preview")({
  head: () => ({ meta: [{ title: "TapStar App Preview" }] }),
  component: AppPreview,
});

type Tab = "home" | "games" | "tasks" | "leaderboard" | "wallet";

const games = [
  { name: "Reflex Rush", detail: "Tap the lit cell before it disappears.", icon: "⚡" },
  { name: "Memory Vault", detail: "Remember and repeat the sequence.", icon: "🧠" },
  { name: "Math Storm", detail: "Solve quick arithmetic challenges.", icon: "➗" },
  { name: "Dodge Storm", detail: "Dodge incoming blocks and survive.", icon: "🛡️" },
];

function AppPreview() {
  const [tab, setTab] = useState<Tab>("home");
  const [taps, setTaps] = useState(0);
  const [selectedGame, setSelectedGame] = useState<string | null>(null);

  const nav: { id: Tab; label: string; icon: string }[] = [
    { id: "home", label: "Home", icon: "🏠" },
    { id: "games", label: "Games", icon: "🎮" },
    { id: "tasks", label: "Tasks", icon: "🎁" },
    { id: "leaderboard", label: "Ranks", icon: "🏆" },
    { id: "wallet", label: "Wallet", icon: "👛" },
  ];

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col bg-background pb-24">
      <div className="sticky top-0 z-20 border-b border-white/10 bg-background/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-xl">⭐</span>
            <div>
              <div className="text-lg font-black text-gradient-gold">TapStar</div>
              <div className="text-[10px] text-muted-foreground">APP PREVIEW · DEMO ACCOUNT</div>
            </div>
          </div>
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-bold text-primary">PREVIEW MODE</span>
        </div>
      </div>

      <div className="mx-4 mt-3 rounded-xl border border-amber-400/20 bg-amber-400/10 px-3 py-2 text-[11px] leading-5 text-amber-200">
        This is a safe demo of the Telegram app interface. Buttons and balances are examples; no real coins, tasks, ads or withdrawals are processed.
      </div>

      <main className="flex-1 space-y-4 px-4 pb-5 pt-4">
        {tab === "home" && (
          <>
            <section className="rounded-2xl card-glass p-4">
              <div className="flex items-center justify-between">
                <div><p className="text-xs text-muted-foreground">Welcome back</p><h1 className="text-xl font-extrabold">Demo Player 👋</h1></div>
                <div className="rounded-xl bg-primary/10 px-3 py-2 text-sm font-bold text-primary">Lv. 1</div>
              </div>
              <div className="mt-5 text-center">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Demo balance</p>
                <div className="mt-1 text-4xl font-black text-gradient-gold tabular-nums">12,500</div>
                <p className="mt-1 text-xs text-muted-foreground">+1 per tap · Level 1</p>
                <button onClick={() => setTaps((v) => v + 1)} className="relative mx-auto mt-5 grid h-52 w-52 place-items-center rounded-full bg-gradient-to-br from-yellow-300 via-primary to-yellow-700 shadow-[0_0_55px_oklch(0.72_0.19_45/0.25)] active:scale-95">
                  <span className="grid h-44 w-44 place-items-center rounded-full bg-gradient-to-br from-yellow-200 to-primary/70 text-7xl font-black text-yellow-900/80 shadow-inner">$</span>
                </button>
                <p className="mt-3 text-xs text-muted-foreground">Demo taps: {taps} (not saved)</p>
              </div>
            </section>
            <section className="rounded-2xl card-glass p-4">
              <div className="mb-2 flex justify-between text-xs font-semibold"><span>⚡ Energy</span><span>850 / 1,000</span></div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10"><div className="h-full w-[85%] rounded-full bg-gradient-to-r from-energy to-primary" /></div>
            </section>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl card-glass p-3"><div className="text-xs text-muted-foreground">🎁 Daily bonus</div><div className="mt-1 text-lg font-extrabold text-primary">+500 coins</div><div className="mt-2 text-[10px] text-muted-foreground">Example reward card</div></div>
              <div className="rounded-2xl card-glass p-3"><div className="text-xs text-muted-foreground">⚡ Energy refill</div><div className="mt-1 text-lg font-extrabold text-primary">Watch & refill</div><div className="mt-2 text-[10px] text-muted-foreground">Example reward card</div></div>
            </div>
            <button onClick={() => setTab("games")} className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">Explore mini games</button>
          </>
        )}

        {tab === "games" && (
          <>
            <div><h1 className="text-xl font-black">🎮 Arcade</h1><p className="mt-1 text-xs text-muted-foreground">Four skill games available in TapStar.</p></div>
            {games.map((game) => (
              <button key={game.name} onClick={() => setSelectedGame(game.name)} className="flex w-full items-center gap-3 rounded-2xl card-glass p-4 text-left">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-2xl">{game.icon}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{game.name}</span><span className="mt-1 block text-xs text-muted-foreground">{game.detail}</span></span>
                <span className="text-primary">›</span>
              </button>
            ))}
          </>
        )}

        {tab === "tasks" && (
          <>
            <div><h1 className="text-xl font-black">🎁 Tasks & Rewards</h1><p className="mt-1 text-xs text-muted-foreground">Example of the tasks page.</p></div>
            <section className="rounded-2xl card-glass p-4"><h2 className="font-bold">🔥 Daily streak</h2><div className="mt-3 grid grid-cols-7 gap-1">{[500,1000,2500,5000,10000,25000,50000].map((n,i)=><div key={i} className="rounded-lg bg-white/5 p-1 text-center"><div className="text-[9px] text-muted-foreground">D{i+1}</div><div className="mt-1 text-[9px] font-bold">{n>=1000?(n/1000)+"k":n}</div></div>)}</div><div className="mt-3 rounded-xl bg-primary py-2.5 text-center text-xs font-bold text-primary-foreground">Claim daily reward (demo)</div></section>
            <section className="space-y-2"><h2 className="font-bold">Watch Ads</h2>{["AdsGram 1","AdsGram 2","Monetag 1","Monetag 2"].map((v,i)=><div key={i} className="flex items-center justify-between rounded-xl card-glass p-3"><span className="text-sm font-semibold">▶ {v}</span><span className="text-xs font-bold text-primary">+500 coins</span></div>)}</section>
            <section className="space-y-2"><h2 className="font-bold">Quests</h2>{["Join the community","Visit our channel","Complete your profile"].map((v,i)=><div key={v} className="flex items-center gap-3 rounded-xl card-glass p-3"><span className="text-xl">🎯</span><div className="flex-1"><div className="text-sm font-semibold">{v}</div><div className="text-xs text-primary">+{(i+1)*250} coins</div></div><span className="text-xs text-muted-foreground">Demo</span></div>)}</section>
          </>
        )}

        {tab === "leaderboard" && (
          <>
            <div><h1 className="text-xl font-black">🏆 Leaderboard</h1><p className="mt-1 text-xs text-muted-foreground">Sample rankings for preview only.</p></div>
            {["StarChampion","TapMaster","Demo Player","QuickFinger","CoinHunter"].map((name,i)=><div key={name} className="flex items-center gap-3 rounded-xl card-glass p-3"><span className="w-7 text-center font-black text-primary">{i+1}</span><span className="grid h-9 w-9 place-items-center rounded-full bg-primary/10">👤</span><span className="flex-1 text-sm font-semibold">{name}</span><span className="text-xs font-bold tabular-nums">{[98500,76200,12500,9800,7200][i].toLocaleString()} ⭐</span></div>)}
          </>
        )}

        {tab === "wallet" && (
          <>
            <div><h1 className="text-xl font-black">👛 Wallet & Withdrawals</h1><p className="mt-1 text-xs text-muted-foreground">Preview of the account wallet area.</p></div>
            <section className="rounded-2xl card-glass p-4"><div className="text-xs text-muted-foreground">Available demo balance</div><div className="mt-1 text-3xl font-black text-gradient-gold">12,500</div><div className="mt-4 rounded-xl bg-white/5 p-3 text-xs text-muted-foreground">Your real balance, payout methods and withdrawal eligibility appear after you sign in.</div></section>
            <button disabled className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground opacity-50">Withdraw (sign in required)</button>
            <PayoutProofs preview />
          </>
        )}
      </main>

      <nav className="fixed bottom-0 left-1/2 z-30 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-white/10 bg-background/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur">
        {nav.map((item) => <button key={item.id} onClick={() => { setSelectedGame(null); setTab(item.id); }} className={"flex flex-col items-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold " + (tab===item.id?"text-primary":"text-muted-foreground")}><span className="text-lg">{item.icon}</span>{item.label}</button>)}
      </nav>

      {selectedGame && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-5"><div className="w-full max-w-sm rounded-2xl border border-white/10 bg-card p-5 text-center"><div className="text-3xl">🎮</div><h2 className="mt-3 text-lg font-black">{selectedGame}</h2><p className="mt-2 text-xs text-muted-foreground">This is a preview. Sign in to play and earn rewards in your real account.</p><button onClick={() => setSelectedGame(null)} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">Back to preview</button></div></div>}
    </div>
  );
}
