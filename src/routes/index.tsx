import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Zap, Play } from "lucide-react";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useAdsgram } from "@/hooks/useAdsgram";
import {
  useProfile,
  setProfile,
  setSettings,
  setIsAdmin,
  useIsAdmin,
  useSettings,
  optimisticTap,
  regenTick,
} from "@/hooks/useProfile";
import { bootstrap, tap, claimAdReward } from "@/lib/game.functions";
import { Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "TapStar — Tap. Earn. Withdraw." },
      {
        name: "description",
        content:
          "Tap the coin, earn crypto-style rewards, and complete daily quests. Play free inside Telegram.",
      },
      { property: "og:title", content: "TapStar — Tap. Earn. Withdraw." },
      {
        property: "og:description",
        content:
          "Tap the coin, earn crypto-style rewards, and complete daily quests. Play free inside Telegram.",
      },
    ],
  }),
  component: Game,
});

function Game() {
  const [hydrated, setHydrated] = useState(false);
  const tg = useTelegram();
  const profile = useProfile();
  const { showAdDetailed } = useAdsgram();
  const isAdmin = useIsAdmin();
  const settings = useSettings();
  const [pops, setPops] = useState<{ id: number; x: number; y: number; v: number }[]>([]);
  const pendingTaps = useRef(0);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setHydrated(true), []);

  // Authenticate once initData is available
  const authQuery = useQuery({
    queryKey: ["auth", tg.initData],
    queryFn: async () => {
      const res = await bootstrap({ data: { initData: tg.initData } });
      setProfile(res.profile);
      setSettings(res.settings as never);
      setIsAdmin(res.is_admin);
      return res.profile;
    },
    enabled: tg.ready && !!tg.initData,
    staleTime: Infinity,
    retry: 1,
  });

  // Local energy regen tick
  useEffect(() => {
    const iv = setInterval(() => regenTick(), 1000);
    return () => clearInterval(iv);
  }, []);

  const tapMutation = useMutation({
    mutationFn: async (count: number) => tap({ data: { initData: tg.initData, taps: count } }),
    onSuccess: (res) => setProfile(res.profile),
    onError: (e: Error) => toast.error(e.message),
  });

  const adRewardMutation = useMutation({
    mutationFn: async ({
      adType,
      network,
    }: {
      adType: "coin_reward" | "energy_refill";
      network?: "adsgram" | "monetag" | "adsgalaxy";
    }) => claimAdReward({ data: { initData: tg.initData, ad_type: adType, network } }),
    onSuccess: (res, { adType }) => {
      setProfile(res.profile);
      if (adType === "coin_reward") toast.success(`+${formatNumber(res.reward)} coins!`);
      else toast.success("Energy refilled!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function scheduleFlush() {
    if (flushTimer.current) return;
    flushTimer.current = setTimeout(() => {
      const c = pendingTaps.current;
      pendingTaps.current = 0;
      flushTimer.current = null;
      if (c > 0) tapMutation.mutate(c);
    }, 700);
  }

  function onTap(e: React.PointerEvent<HTMLButtonElement>) {
    if (!profile) return;
    if (profile.energy < profile.tap_power) {
      haptic("error");
      toast.error("Out of energy — it refills over time.", { id: "no-energy" });
      return;
    }
    haptic("medium");
    optimisticTap(profile.tap_power);
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const id = Date.now() + Math.random();
    setPops((p) => [
      ...p.slice(-8),
      { id, x: e.clientX - rect.left, y: e.clientY - rect.top, v: profile.tap_power },
    ]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 800);
    pendingTaps.current += 1;
    scheduleFlush();
  }

  async function watchAdForCoins() {
    haptic("light");
    const shown = await showAdDetailed();
    if (shown) adRewardMutation.mutate({ adType: "coin_reward", network: shown.network });
    else toast.info("No problem — you can keep playing without ads.");
  }
  async function watchAdForEnergy() {
    haptic("light");
    const shown = await showAdDetailed();
    if (shown) adRewardMutation.mutate({ adType: "energy_refill", network: shown.network });
    else toast.info("No problem — energy also refills on its own over time.");
  }

  if (!hydrated || (!profile && !authQuery.isError)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
        <div className="h-20 w-20 animate-coin-spin rounded-full bg-gradient-to-br from-primary to-accent shadow-[0_0_60px_oklch(0.72_0.19_45/0.5)]" />
        <p className="text-sm text-muted-foreground">Loading your game…</p>
      </div>
    );
  }
  if (!profile && authQuery.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6 text-center">
        <div>
          <p className="text-sm text-destructive">{(authQuery.error as Error).message}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Open this app inside Telegram to play.
          </p>
        </div>
      </div>
    );
  }
  if (!profile) return null;

  const energyPct = Math.max(0, Math.min(100, (profile.energy / profile.energy_max) * 100));

  return (
    <>
      <Header
        coins={profile.coins}
        username={profile.username ?? profile.first_name ?? "Player"}
        photoUrl={profile.photo_url}
      />
      <main className="flex flex-1 flex-col gap-4 px-4 pb-28 pt-4">
        {isAdmin && (
          <Link
            to="/admin"
            className="flex items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary/10 py-2 text-xs font-bold text-primary"
          >
            <Shield className="h-4 w-4" /> God Mode — Admin Panel
          </Link>
        )}
        {settings.announcement && (
          <div className="rounded-xl bg-accent/15 px-3 py-2 text-xs text-accent">
            {settings.announcement}
          </div>
        )}
        <div className="text-center">
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Balance</div>
          <div className="text-5xl font-black text-gradient-gold tabular-nums">
            {formatNumber(profile.coins)}
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            +{profile.tap_power} per tap · Lv {profile.level}
          </div>
        </div>

        {/* Coin */}
        <div className="flex flex-1 items-center justify-center py-6 select-none">
          <button
            onPointerDown={onTap}
            className="relative h-64 w-64 rounded-full outline-none active:animate-tap"
            aria-label="Tap to earn"
          >
            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-yellow-300 via-primary to-yellow-700 animate-glow" />
            <div className="absolute inset-3 rounded-full bg-gradient-to-br from-yellow-200 to-primary/70 flex items-center justify-center shadow-inner">
              <span className="text-7xl font-black text-yellow-900/80 drop-shadow-md">$</span>
            </div>
            {pops.map((p) => (
              <span
                key={p.id}
                className="pointer-events-none absolute text-2xl font-black text-white animate-coin-pop drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]"
                style={{ left: p.x, top: p.y }}
              >
                +{p.v}
              </span>
            ))}
          </button>
        </div>

        {/* Energy bar */}
        <div className="rounded-2xl card-glass p-3">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 font-semibold">
              <Zap className="h-3.5 w-3.5 text-energy" /> Energy
            </span>
            <span className="tabular-nums text-muted-foreground">
              {Math.floor(profile.energy)} / {profile.energy_max}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-energy to-primary transition-[width] duration-500"
              style={{ width: `${energyPct}%` }}
            />
          </div>
        </div>

        {/* Ad buttons */}
        {settings.ad_placements?.home !== false && settings.ad_placements?.watch_earn !== false && (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={watchAdForCoins}
              disabled={adRewardMutation.isPending}
              className="flex flex-col items-center gap-1 rounded-2xl card-glass p-3 text-left transition active:scale-95 disabled:opacity-60"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Play className="h-3.5 w-3.5 text-primary fill-primary" /> Bonus coins
              </div>
              <div className="text-lg font-bold text-gradient-gold">
                +{formatNumber(settings.ad_coin_reward)}
              </div>
              <div className="text-[10px] text-muted-foreground">
                Optional — watch an ad for this bonus
              </div>
            </button>
            <button
              onClick={watchAdForEnergy}
              disabled={
                adRewardMutation.isPending ||
                profile.energy >= profile.energy_max ||
                settings.refill_ad_enabled === false
              }
              className="flex flex-col items-center gap-1 rounded-2xl card-glass p-3 text-left transition active:scale-95 disabled:opacity-60"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Zap className="h-3.5 w-3.5 text-energy" /> Full energy
              </div>
              <div className="text-lg font-bold text-energy">Refill</div>
              <div className="text-[10px] text-muted-foreground">
                Optional — watch an ad for this bonus
              </div>
            </button>
          </div>
        )}
      </main>
      <BottomNav />
    </>
  );
}
