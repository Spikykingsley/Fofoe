import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Share2, Users } from "lucide-react";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useProfile } from "@/hooks/useProfile";
import { getReferrals } from "@/lib/game.functions";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";

// Set this after registering your bot: replace with @your_bot_name
const BOT_USERNAME = "your_bot_username";

export const Route = createFileRoute("/friends")({
  head: () => ({
    meta: [
      { title: "Friends — TapStar" },
      { name: "description", content: "Invite friends and earn 5,000 coins per friend who joins." },
      { property: "og:title", content: "Friends — TapStar" },
      { property: "og:description", content: "Earn coins by inviting friends." },
    ],
  }),
  component: FriendsPage,
});

function FriendsPage() {
  const tg = useTelegram();
  const profile = useProfile();

  const refsQuery = useQuery({
    queryKey: ["referrals", tg.initData],
    queryFn: () => getReferrals({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile,
  });

  if (!profile) return <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">Loading…</div>;

  const inviteLink = `https://t.me/${BOT_USERNAME}?startapp=ref_${profile.id}`;

  function copy() {
    navigator.clipboard?.writeText(inviteLink).then(
      () => { haptic("success"); toast.success("Link copied"); },
      () => toast.error("Copy failed"),
    );
  }
  function share() {
    haptic("light");
    const text = "Play TapStar with me and earn free coins! 🚀";
    const url = `https://t.me/share/url?url=${encodeURIComponent(inviteLink)}&text=${encodeURIComponent(text)}`;
    window.Telegram?.WebApp?.openTelegramLink?.(url) ?? window.open(url, "_blank");
  }

  return (
    <>
      <Header coins={profile.coins} username={profile.username ?? profile.first_name ?? "Player"} photoUrl={profile.photo_url} />
      <main className="flex-1 px-4 pb-28 pt-4 space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-primary/25 via-accent/15 to-transparent p-5 text-center ring-1 ring-white/10">
          <Users className="h-10 w-10 mx-auto text-primary" />
          <h1 className="text-2xl font-bold mt-2">Invite friends</h1>
          <p className="text-sm text-muted-foreground mt-1">Earn <span className="text-primary font-bold">5,000 coins</span> per friend who joins.</p>
        </div>

        <div className="rounded-2xl card-glass p-3">
          <div className="text-xs text-muted-foreground mb-1">Your invite link</div>
          <div className="truncate rounded-lg bg-black/30 px-3 py-2 font-mono text-[11px]">{inviteLink}</div>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <button onClick={copy} className="flex items-center justify-center gap-2 rounded-xl bg-secondary py-2.5 text-sm font-semibold">
              <Copy className="h-4 w-4" /> Copy
            </button>
            <button onClick={share} className="flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground">
              <Share2 className="h-4 w-4" /> Share
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-bold">Your friends</h2>
            <span className="text-xs text-muted-foreground">{profile.referrals_count} total</span>
          </div>
          {(refsQuery.data?.referrals?.length ?? 0) === 0 ? (
            <div className="rounded-2xl card-glass p-6 text-center text-sm text-muted-foreground">
              No friends yet. Share your link to start earning!
            </div>
          ) : (
            <div className="space-y-2">
              {refsQuery.data!.referrals.map((r: any) => (
                <div key={r.id} className="flex items-center gap-3 rounded-2xl card-glass p-3">
                  <div className="h-9 w-9 rounded-full bg-white/10 flex items-center justify-center overflow-hidden">
                    {r.photo_url ? <img src={r.photo_url} className="h-full w-full object-cover" alt="" /> : <span className="text-sm font-bold">{(r.first_name ?? "?").slice(0, 1)}</span>}
                  </div>
                  <div className="flex-1 min-w-0 font-semibold text-sm truncate">{r.first_name ?? r.username ?? "Player"}</div>
                  <div className="text-xs text-primary font-bold tabular-nums">{formatNumber(r.total_earned)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
      <BottomNav />
    </>
  );
}
