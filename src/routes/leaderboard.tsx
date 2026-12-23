import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy, Crown } from "lucide-react";
import { useTelegram } from "@/hooks/useTelegram";
import { useProfile, useSettings } from "@/hooks/useProfile";
import { getLeaderboard } from "@/lib/game.functions";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "Leaderboard — TapStar" },
      { name: "description", content: "Climb the global leaderboard by earning more coins than anyone else." },
      { property: "og:title", content: "Leaderboard — TapStar" },
      { property: "og:description", content: "Top 100 players on TapStar." },
    ],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const tg = useTelegram();
  const profile = useProfile();
  const settings = useSettings();
  const q = useQuery({
    queryKey: ["leaderboard", tg.initData],
    queryFn: () => getLeaderboard({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile && settings.top_players_enabled !== false,
    refetchInterval: 30000,
  });

  if (!profile) return <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Loading…</div>;

  const list: any[] = q.data?.leaderboard ?? [];

  return (
    <>
      <Header coins={profile.coins} username={profile.username ?? profile.first_name ?? "Player"} photoUrl={profile.photo_url} />
      <main className="flex-1 px-4 pb-28 pt-4 space-y-4">
        {settings.top_players_enabled === false ? (
          <div className="rounded-2xl card-glass p-6 text-center text-sm text-muted-foreground">Top Players is temporarily unavailable.</div>
        ) : <>
        <div className="text-center">
          <Trophy className="h-10 w-10 mx-auto text-primary" />
          <h1 className="text-2xl font-bold mt-1">Global Leaderboard</h1>
          {q.data && (
            <p className="text-sm text-muted-foreground mt-1">
              Your rank: <span className="text-primary font-bold">#{q.data.my_rank}</span>
            </p>
          )}
        </div>
        <div className="space-y-1.5">
          {list.map((p, i) => {
            const rank = i + 1;
            const isMe = p.id === q.data?.my_id;
            return (
              <div key={p.id} className={`flex items-center gap-3 rounded-xl p-2.5 ${isMe ? "bg-primary/15 ring-1 ring-primary/40" : "card-glass"}`}>
                <div className={`w-8 text-center font-black tabular-nums ${rank === 1 ? "text-yellow-300" : rank === 2 ? "text-gray-300" : rank === 3 ? "text-amber-600" : "text-muted-foreground"}`}>
                  {rank <= 3 ? <Crown className="h-5 w-5 mx-auto" /> : `#${rank}`}
                </div>
                <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
                  {p.photo_url ? <img src={p.photo_url} className="h-full w-full object-cover" alt="" /> : <span className="text-xs font-bold">{(p.first_name ?? "?").slice(0, 1)}</span>}
                </div>
                <div className="flex-1 min-w-0 text-sm font-semibold truncate">
                  {p.first_name ?? p.username ?? "Player"} {isMe && <span className="text-[10px] text-primary">(you)</span>}
                </div>
                <div className="text-sm font-bold text-gradient-gold tabular-nums">{formatNumber(p.total_earned)}</div>
              </div>
            );
          })}
          {list.length === 0 && !q.isLoading && (
            <div className="rounded-2xl card-glass p-6 text-center text-sm text-muted-foreground">Be the first to tap!</div>
          )}
        </div>
        </>}
      </main>
      <BottomNav />
    </>
  );
}
