import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Gamepad2, Loader2, Trophy, X } from "lucide-react";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useProfile, setProfile, useSettings } from "@/hooks/useProfile";
import { useAdsgram } from "@/hooks/useAdsgram";
import { getGameStats, claimGameReward, recordGameAdView } from "@/lib/game.functions";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { formatNumber } from "@/lib/utils";
import { ReflexRush } from "@/components/games/ReflexRush";
import { MemoryVault } from "@/components/games/MemoryVault";
import { MathStorm } from "@/components/games/MathStorm";
import { DodgeStorm } from "@/components/games/DodgeStorm";

export const Route = createFileRoute("/games")({
  head: () => ({
    meta: [
      { title: "Arcade — TapStar" },
      {
        name: "description",
        content:
          "Four brutally hard skill games: Reflex Rush, Memory Vault, Math Storm and Dodge Storm. Earn coins by surviving.",
      },
      { property: "og:title", content: "Arcade — TapStar" },
      { property: "og:description", content: "Play four hard skill games and earn coins." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GamesPage,
});

type GameKey = "reflex" | "memory" | "math" | "dodge";

const GAMES: { key: GameKey; name: string; blurb: string; emoji: string }[] = [
  {
    key: "reflex",
    name: "Reflex Rush",
    blurb: "Tap the lit cell before it dies. One miss, game over.",
    emoji: "⚡",
  },
  {
    key: "memory",
    name: "Memory Vault",
    blurb: "Repeat the growing sequence. Perfect recall only.",
    emoji: "🧠",
  },
  {
    key: "math",
    name: "Math Storm",
    blurb: "45 seconds, 3 lives, escalating arithmetic.",
    emoji: "➗",
  },
  {
    key: "dodge",
    name: "Dodge Storm",
    blurb: "Survive the accelerating hail of blocks.",
    emoji: "🛡️",
  },
];

function GamesPage() {
  const tg = useTelegram();
  const profile = useProfile();
  const settings = useSettings();
  const { showGameAd, showGameAdBreak } = useAdsgram();
  const qc = useQueryClient();
  const [active, setActive] = useState<GameKey | null>(null);
  const [busy, setBusy] = useState(false);
  const startingRef = useRef(false);
  const gameStartAdShownRef = useRef(false);
  const adsOnGames = settings.ads_enabled && settings.game_ads_enabled !== false;
  const firstNet = settings.ad_networks?.[settings.game_ad_primary_network ?? "adsgram"];
  const breakEvery = Number(firstNet?.interval_seconds ?? 0);
  const adBreak = useGameAdBreak({
    enabled: !!active && adsOnGames && breakEvery > 0,
    everySeconds: breakEvery,
    play: showGameAdBreak,
    onShown: async (shown) => {
      try {
        const res = await recordGameAdView({
          data: {
            initData: tg.initData,
            network: shown.network,
            duration_ms: shown.durationMs,
            game: active ?? undefined,
          },
        });
        setProfile(res.profile);
        if (res.credited) toast.success(`+${formatNumber(res.reward)} coins for the ad`);
        else if (res.reason) toast.info(res.reason);
      } catch {
        /* a reward error never blocks the game */
      }
    },
  });

  const stats = useQuery({
    queryKey: ["game-stats", tg.initData],
    queryFn: () => getGameStats({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile,
  });

  function frequencyDue(every: number) {
    const completed = Number(stats.data?.plays_24h ?? 0);
    return every > 0 && (completed + 1) % every === 0;
  }

  // This cooldown only suppresses optional ads; it never blocks game play or rewards.
  function gameAdCooldownReady(placement: "before" | "after", minutes: number) {
    if (minutes <= 0 || typeof window === "undefined") return true;
    const key = `tapstar-game-ad-${placement}-last-shown`;
    const last = Number(window.localStorage.getItem(key) ?? 0);
    return !last || Date.now() - last >= minutes * 60_000;
  }
  function markGameAdShown(placement: "before" | "after") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`tapstar-game-ad-${placement}-last-shown`, String(Date.now()));
    }
  }

  async function startGame(game: GameKey) {
    if (startingRef.current || busy) return;
    startingRef.current = true;
    const rules = settings.game_ad_rules;
    const reducedMode = settings.reduced_game_ads_enabled === true;
    const gameAdFrequencyDue = !reducedMode || frequencyDue(8);
    gameStartAdShownRef.current = false;
    if (
      adsOnGames &&
      gameAdFrequencyDue &&
      settings.ad_placements?.game_start &&
      rules?.before_enabled &&
      frequencyDue(Number(rules.before_every_games ?? 1)) &&
      gameAdCooldownReady("before", Number(rules.before_cooldown_minutes ?? 0))
    ) {
      const shown = await showGameAd().catch(() => false);
      if (shown) {
        markGameAdShown("before");
        gameStartAdShownRef.current = true;
      }
      // A missing ad never prevents the game from starting.
    }
    setActive(game);
    startingRef.current = false;
  }

  async function finish(game: GameKey, score: number) {
    setActive(null);
    if (busy) return;
    setBusy(true);
    try {
      const reducedMode = settings.reduced_game_ads_enabled === true;
      const gameAdFrequencyDue = !reducedMode || frequencyDue(8);
      let gameAdServedThisRound = gameStartAdShownRef.current;
      if (
        adsOnGames &&
        settings.ad_placements?.game_reward &&
        gameAdFrequencyDue &&
        !gameAdServedThisRound
      ) {
        gameAdServedThisRound = await showGameAd();
      } // Never changes the earned reward.
      const res = await claimGameReward({ data: { initData: tg.initData, game, score } });
      if (
        adsOnGames &&
        settings.ad_placements?.after_game &&
        settings.game_ad_rules?.after_enabled &&
        gameAdFrequencyDue &&
        !gameAdServedThisRound &&
        frequencyDue(Number(settings.game_ad_rules.after_every_games ?? 1)) &&
        gameAdCooldownReady("after", Number(settings.game_ad_rules.after_cooldown_minutes ?? 0))
      ) {
        void showGameAd().then((shown) => {
          if (shown) markGameAdShown("after");
        }); // Ad availability never changes the earned game reward.
      }
      setProfile(res.profile);
      haptic(res.reward > 0 ? "success" : "medium");
      toast[res.reward > 0 ? "success" : "info"](
        res.reward > 0
          ? `Score ${res.score} — +${formatNumber(res.reward)} coins!`
          : `Score ${res.score} — daily game reward cap reached.`,
      );
      qc.invalidateQueries({ queryKey: ["game-stats"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!profile) {
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const capLeft = Math.max(0, (stats.data?.daily_cap ?? 0) - (stats.data?.earned_24h ?? 0));

  return (
    <>
      <Header
        coins={profile.coins}
        username={profile.username ?? profile.first_name ?? "Player"}
        photoUrl={profile.photo_url}
      />
      <main className="flex-1 space-y-4 px-4 pb-28 pt-4">
        <h1 className="flex items-center gap-2 text-xl font-black">
          <Gamepad2 className="h-5 w-5 text-primary" /> Arcade
        </h1>
        <div className="rounded-2xl card-glass p-3 text-xs text-muted-foreground">
          Skill games pay coins with no energy cost. Remaining reward budget today:{" "}
          <span className="font-bold text-primary tabular-nums">{formatNumber(capLeft)}</span>{" "}
          coins.
        </div>

        {stats.data && !stats.data.enabled && (
          <div className="rounded-2xl card-glass p-3 text-xs text-muted-foreground">
            Mini-games are temporarily disabled by the admin.
          </div>
        )}

        <div className="grid gap-3">
          {GAMES.map((g) => (
            <button
              key={g.key}
              onClick={() => {
                haptic("light");
                void startGame(g.key);
              }}
              disabled={
                stats.data
                  ? !stats.data.enabled || stats.data.per_game_settings?.[g.key]?.enabled === false
                  : false
              }
              className="flex items-center gap-3 rounded-2xl card-glass p-4 text-left disabled:opacity-40"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/30 to-accent/20 text-2xl">
                {g.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{g.name}</div>
                <div className="text-[11px] leading-snug text-muted-foreground">{g.blurb}</div>
              </div>
              <div className="shrink-0 text-right">
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Trophy className="h-3 w-3" /> {stats.data?.best?.[g.key] ?? 0}
                </div>
              </div>
            </button>
          ))}
        </div>
      </main>

      {active && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-sm">
          <div className="w-full rounded-t-3xl bg-card p-4 pb-8 ring-1 ring-white/10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">{GAMES.find((g) => g.key === active)!.name}</h2>
              <button
                onClick={() => setActive(null)}
                aria-label="Close"
                className="rounded-lg bg-white/5 p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {active === "reflex" && (
              <ReflexRush paused={adBreak.paused} onEnd={(s) => finish("reflex", s)} />
            )}
            {active === "memory" && (
              <MemoryVault paused={adBreak.paused} onEnd={(s) => finish("memory", s)} />
            )}
            {active === "math" && (
              <MathStorm paused={adBreak.paused} onEnd={(s) => finish("math", s)} />
            )}
            {adsOnGames && breakEvery > 0 && (
              <p className="mt-3 text-center text-[10px] text-muted-foreground">
                A short sponsored ad may pause this round every {breakEvery}s. The game waits for
                you.
              </p>
            )}
            {active === "dodge" && (
              <DodgeStorm paused={adBreak.paused} onEnd={(s) => finish("dodge", s)} />
            )}
          </div>
        </div>
      )}

      {active && adBreak.phase !== "idle" && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/85 px-6 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-border bg-card p-6 text-center shadow-2xl">
            {adBreak.phase === "playing" ? (
              <>
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                <div className="text-lg font-black">Ad break</div>
                <p className="text-sm text-muted-foreground">
                  Your game is paused while the ad plays.
                </p>
              </>
            ) : (
              <>
                <div className="text-xl font-black">AD BREAK COMPLETE</div>
                <p className="text-sm text-muted-foreground">
                  Your game is paused. Press Continue Game when you're ready to resume.
                </p>
                <button
                  onClick={adBreak.resume}
                  className="h-12 w-full rounded-xl bg-primary font-black text-primary-foreground"
                >
                  CONTINUE GAME
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <BottomNav />
    </>
  );
}

type Shown = { network: "adsgram" | "monetag" | "adsgalaxy"; durationMs: number };

/**
 * Fofo Gemstone-style in-game ad break. Every `everySeconds` during a round
 * the game pauses and an ad plays (first provider, then backup). When an ad
 * finished, the player presses Continue Game. When no ad is available the
 * game simply continues — an ad never blocks play.
 */
function useGameAdBreak({
  enabled,
  everySeconds,
  play,
  onShown,
}: {
  enabled: boolean;
  everySeconds: number;
  play: () => Promise<Shown | null>;
  onShown: (shown: Shown) => void | Promise<void>;
}) {
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const playRef = useRef(play);
  const shownRef = useRef(onShown);
  playRef.current = play;
  shownRef.current = onShown;
  const resumeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!enabled || everySeconds <= 0) {
      setPhase("idle");
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      timer = setTimeout(async () => {
        if (cancelled) return;
        setPhase("playing");
        const shown = await playRef.current().catch(() => null);
        if (cancelled) return;
        if (!shown) {
          setPhase("idle");
          schedule();
          return;
        }
        void shownRef.current(shown);
        setPhase("done");
        await new Promise<void>((resolve) => {
          resumeRef.current = resolve;
        });
        if (cancelled) return;
        setPhase("idle");
        schedule();
      }, everySeconds * 1000);
    };
    schedule();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      resumeRef.current?.();
      resumeRef.current = null;
      setPhase("idle");
    };
  }, [enabled, everySeconds]);

  return {
    phase,
    paused: phase !== "idle",
    resume: () => {
      const r = resumeRef.current;
      resumeRef.current = null;
      r?.();
    },
  };
}
