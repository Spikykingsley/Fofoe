import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Zap, Play, Clock, Loader2, Coins } from "lucide-react";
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
import { bootstrap, tap, claimAdReward, getHomeAdStatus } from "@/lib/game.functions";
import { AD_NETWORK_NAMES } from "@/lib/settings-types";
import { Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";
import { TapStarCoin } from "@/components/TapStarCoin";
import { JoinChannelCard } from "@/components/JoinChannelCard";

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
  const { showPlacementAd } = useAdsgram();
  const [watching, setWatching] = useState<"bonus" | "refill" | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const isAdmin = useIsAdmin();
  const settings = useSettings();
  const [pops, setPops] = useState<
    {
      id: number;
      x: number;
      y: number;
      v: number;
      stars: { dx: number; dy: number; size: number; rot: number; delay: number }[];
    }[]
  >([]);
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

  // Ads left today on the Bonus and Refill cards
  const adStatus = useQuery({
    queryKey: ["home-ad-status", tg.initData],
    queryFn: async () => ({
      ...(await getHomeAdStatus({ data: { initData: tg.initData } })),
      at: Date.now(),
    }),
    enabled: !!profile && !!tg.initData,
    refetchInterval: 60_000,
  });
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(iv);
  }, []);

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
      void adStatus.refetch();
    },
    onError: (e: Error) => {
      toast.error(e.message);
      void adStatus.refetch();
    },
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
      {
        id,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        v: profile.tap_power,
        // A small burst of stars flying out from the tap point.
        stars: Array.from({ length: 6 }, (_, i) => {
          const angle = (i / 6) * Math.PI * 2 + Math.random() * 0.8;
          const dist = 45 + Math.random() * 45;
          return {
            dx: Math.cos(angle) * dist,
            dy: Math.sin(angle) * dist - 30,
            size: 12 + Math.random() * 12,
            rot: (Math.random() - 0.5) * 360,
            delay: Math.random() * 60,
          };
        }),
      },
    ]);
    setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 800);
    pendingTaps.current += 1;
    scheduleFlush();
  }

  async function watchCardAd(kind: "bonus" | "refill") {
    if (watching) return;
    const card = settings.home_ad_cards?.[kind];
    if (!card) return;
    haptic("light");
    setWatching(kind);
    try {
      const shown = await showPlacementAd(card.network, card.block_id, card.fallback_enabled === true);
      if (!shown) {
        toast.info("No ad is available right now from any network. Please try again later.");
        return;
      }
      await adRewardMutation.mutateAsync({
        adType: kind === "bonus" ? "coin_reward" : "energy_refill",
        network: shown.network,
      });
    } catch {
      /* error toast is shown by the mutation */
    } finally {
      setWatching(null);
    }
  }

  if (!hydrated || (!profile && !authQuery.isError)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6">
        <TapStarCoin className="h-20 w-20 animate-coin-spin drop-shadow-[0_0_30px_oklch(0.72_0.19_45/0.6)]" />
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
            {tg.isWeb ? "Please sign out and sign in again, or open the app in Telegram." : "Please close and reopen the app."}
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
            <div className="absolute inset-0 rounded-full animate-glow" />
            <TapStarCoin className="relative h-full w-full drop-shadow-[0_10px_24px_rgba(0,0,0,0.45)]" />
            {pops.map((p) =>
              p.stars.map((st, i) => (
                <svg
                  key={`${p.id}-${i}`}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="pointer-events-none absolute animate-star-burst drop-shadow-[0_0_6px_rgba(255,200,40,0.9)]"
                  style={
                    {
                      left: p.x,
                      top: p.y,
                      width: st.size,
                      height: st.size,
                      animationDelay: `${st.delay}ms`,
                      "--dx": `${st.dx}px`,
                      "--dy": `${st.dy}px`,
                      "--rot": `${st.rot}deg`,
                    } as React.CSSProperties
                  }
                >
                  <path
                    d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6 5.6 21.1 7 14l-5.3-5 7.2-.9z"
                    fill="#FFD23F"
                    stroke="#FFF3B0"
                    strokeWidth="1"
                    strokeLinejoin="round"
                  />
                </svg>
              )),
            )}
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

        {/* Ad cards */}
        {settings.ads_enabled &&
          settings.ad_placements?.home !== false &&
          settings.ad_placements?.watch_earn !== false &&
          (settings.home_ad_cards?.bonus?.enabled || settings.home_ad_cards?.refill?.enabled) && (
            <div className="grid grid-cols-2 gap-3">
              {settings.home_ad_cards?.bonus?.enabled && (
                <HomeAdCardButton
                  kind="bonus"
                  title={settings.home_ad_cards.bonus.title}
                  value={`+${formatNumber(settings.ad_coin_reward)}`}
                  network={AD_NETWORK_NAMES[settings.home_ad_cards.bonus.network]}
                  status={adStatus.data?.bonus}
                  statusAt={adStatus.data?.at}
                  now={now}
                  watching={watching === "bonus"}
                  busy={watching !== null || adRewardMutation.isPending}
                  onWatch={() => void watchCardAd("bonus")}
                />
              )}
              {settings.home_ad_cards?.refill?.enabled && settings.refill_ad_enabled !== false && (
                <HomeAdCardButton
                  kind="refill"
                  title={settings.home_ad_cards.refill.title}
                  value="Refill"
                  network={AD_NETWORK_NAMES[settings.home_ad_cards.refill.network]}
                  status={adStatus.data?.refill}
                  statusAt={adStatus.data?.at}
                  now={now}
                  watching={watching === "refill"}
                  busy={watching !== null || adRewardMutation.isPending}
                  full={profile.energy >= profile.energy_max}
                  onWatch={() => void watchCardAd("refill")}
                />
              )}
            </div>
          )}
        <JoinChannelCard compact />
      </main>
      <BottomNav />
    </>
  );
}

type CardStatus = {
  used: number;
  limit: number;
  remaining: number | null;
  cooldown_seconds: number;
  resets_in_seconds: number;
};

function formatWait(sec: number) {
  if (sec >= 3600) return `${Math.floor(sec / 3600)}h ${Math.ceil((sec % 3600) / 60)}m`;
  if (sec >= 60) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
  return `${sec}s`;
}

function HomeAdCardButton({
  kind,
  title,
  value,
  network,
  status,
  statusAt,
  now,
  watching,
  busy,
  full,
  onWatch,
}: {
  kind: "bonus" | "refill";
  title: string;
  value: string;
  network: string;
  status?: CardStatus;
  statusAt?: number;
  now: number;
  watching: boolean;
  busy: boolean;
  full?: boolean;
  onWatch: () => void;
}) {
  const elapsed = statusAt ? Math.floor((now - statusAt) / 1000) : 0;
  const cooldown = status ? Math.max(0, status.cooldown_seconds - elapsed) : 0;
  const reset = status ? Math.max(0, status.resets_in_seconds - elapsed) : 0;
  const limited = !!status && status.remaining === 0 && reset > 0;
  const disabled = busy || limited || cooldown > 0 || !!full;
  const pct = status && status.limit > 0 ? Math.min(100, (status.used / status.limit) * 100) : 0;
  const isBonus = kind === "bonus";
  const Icon = isBonus ? Coins : Zap;

  let footer = "Tap to watch";
  if (watching) footer = "Opening ad…";
  else if (full) footer = "Energy is already full";
  else if (limited) footer = `All used · back in ${formatWait(reset)}`;
  else if (cooldown > 0) footer = `Next ad in ${formatWait(cooldown)}`;

  return (
    <button
      type="button"
      onClick={onWatch}
      disabled={disabled}
      className={`relative flex flex-col gap-2 overflow-hidden rounded-2xl card-glass p-3 text-left transition active:scale-[0.97] disabled:opacity-60 ${
        isBonus
          ? "shadow-[inset_0_1px_0_oklch(0.9_0.15_90/0.15)]"
          : "shadow-[inset_0_1px_0_oklch(0.8_0.15_200/0.15)]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <span
            className={`grid h-6 w-6 place-items-center rounded-full ${isBonus ? "bg-primary/15" : "bg-energy/15"}`}
          >
            <Icon className={`h-3.5 w-3.5 ${isBonus ? "text-primary" : "text-energy"}`} />
          </span>
          <span className="truncate">{title}</span>
        </div>
        <span className="rounded-full bg-background/50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
          {network}
        </span>
      </div>

      <div
        className={`text-xl font-black leading-none ${isBonus ? "text-gradient-gold" : "text-energy"}`}
      >
        {value}
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-semibold">
          <span className="text-muted-foreground">Ads today</span>
          <span className="tabular-nums">
            {status
              ? status.limit > 0
                ? `${status.used} / ${status.limit}`
                : `${status.used} · no limit`
              : "—"}
          </span>
        </div>
        {status && status.limit > 0 && (
          <div className="h-1.5 overflow-hidden rounded-full bg-background/60">
            <div
              className={`h-full rounded-full transition-[width] duration-500 ${isBonus ? "bg-primary" : "bg-energy"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
        {watching ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : cooldown > 0 || limited ? (
          <Clock className="h-3 w-3" />
        ) : (
          <Play className="h-3 w-3 fill-current" />
        )}
        <span className="truncate">{footer}</span>
        {status?.remaining != null && !limited && !watching && !full && cooldown === 0 && (
          <span className="ml-auto shrink-0 font-semibold text-foreground">
            {status.remaining} left
          </span>
        )}
      </div>
    </button>
  );
}
