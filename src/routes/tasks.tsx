import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CheckCircle2,
  Gift,
  ExternalLink,
  Flame,
  Camera,
  Clock,
  Hourglass,
  X,
  PlayCircle,
} from "lucide-react";
import { useTelegram, haptic } from "@/hooks/useTelegram";
import { useProfile, setProfile, useSettings } from "@/hooks/useProfile";
import { getTasks, completeTask, claimDailyCheckin, claimAdReward } from "@/lib/game.functions";
import { useAdsgram } from "@/hooks/useAdsgram";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { JoinChannelCard } from "@/components/JoinChannelCard";
import { formatNumber } from "@/lib/utils";
import { useState } from "react";

export const Route = createFileRoute("/tasks")({
  head: () => ({
    meta: [
      { title: "Tasks — TapStar" },
      {
        name: "description",
        content: "Complete daily quests, social tasks, and check-ins to earn free coins.",
      },
      { property: "og:title", content: "Tasks — TapStar" },
      { property: "og:description", content: "Complete quests to earn coins." },
    ],
  }),
  component: TasksPage,
});

type UITask = {
  id: string;
  title: string;
  description: string | null;
  reward: number;
  task_type: string;
  target_url: string | null;
  frequency: "once" | "daily" | "repeatable";
  cooldown_minutes: number;
  max_completions_per_user: number;
  requires_proof: boolean;
  proof_type: "none" | "screenshot" | "text" | "both";
  proof_instructions: string | null;
  requires_ad: boolean;
  auto_approve: boolean;
  completions: number;
  pending: boolean;
  available: boolean;
  locked_reason: string | null;
  next_available_at: string | null;
  slots_left: number | null;
  last_status: string | null;
  review_note: string | null;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read the image."));
    r.readAsDataURL(file);
  });
}

function timeLeft(iso: string | null) {
  if (!iso) return "";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "";
  const m = Math.ceil(ms / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function TasksPage() {
  const tg = useTelegram();
  const profile = useProfile();
  const settings = useSettings();
  const { showTaskAd } = useAdsgram();
  const qc = useQueryClient();
  const [visitedTasks, setVisitedTasks] = useState<Set<string>>(new Set());
  const [proofTask, setProofTask] = useState<UITask | null>(null);
  const [proofText, setProofText] = useState("");
  const [proofImage, setProofImage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [watchingAd, setWatchingAd] = useState<number | null>(null);

  const tasksQuery = useQuery({
    queryKey: ["tasks", tg.initData],
    queryFn: () => getTasks({ data: { initData: tg.initData } }),
    enabled: tg.ready && !!tg.initData && !!profile,
  });

  const checkin = useMutation({
    mutationFn: () => claimDailyCheckin({ data: { initData: tg.initData } }),
    onSuccess: (res) => {
      setProfile(res.profile);
      haptic("success");
      toast.success(`Day ${res.day} bonus: +${formatNumber(res.reward)}!`);
    },
    onError: (e: Error) => {
      haptic("error");
      toast.error(e.message);
    },
  });

  const complete = useMutation({
    mutationFn: (vars: { task_id: string; proof_text?: string; proof_image?: string }) =>
      completeTask({ data: { initData: tg.initData, ...vars } }),
    onSuccess: (res) => {
      setProfile(res.profile);
      haptic("success");
      if (res.pending) toast.success("Submitted! An admin will review your proof.");
      else toast.success(`+${formatNumber(res.reward)} coins!`);
      closeProof();
      qc.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (e: Error) => {
      haptic("error");
      toast.error(e.message);
      setSubmitting(false);
    },
  });

  function closeProof() {
    setProofTask(null);
    setProofText("");
    setProofImage(null);
    setSubmitting(false);
  }

  if (!profile)
    return (
      <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );

  const dailyRewards = settings.daily_rewards?.length
    ? settings.daily_rewards
    : [500, 1000, 2500, 5000, 10000, 25000, 50000];
  const today = new Date().toISOString().slice(0, 10);
  const alreadyCheckedIn = profile.last_checkin_date === today;
  const nextDay = alreadyCheckedIn
    ? profile.daily_streak
    : (profile.daily_streak % dailyRewards.length) + 1;

  async function watchTaskAd(card: NonNullable<typeof settings.task_ad_cards>[number]) {
    if (watchingAd !== null) return;
    setWatchingAd(card.slot);
    try {
      const shown = await showTaskAd(card.network, card.block_id, card.fallback_enabled === true);
      if (!shown) {
        toast.info(card.fallback_enabled ? "No enabled ad network has an ad available right now. Please try again later." : `No ${card.network === "adsgram" ? "AdsGram" : "Monetag"} ad is available for ${card.name}. Please try again later.`);
        return;
      }
      const result = await claimAdReward({
        data: {
          initData: tg.initData,
          ad_type: "coin_reward",
          network: shown.network,
          placement: "tasks",
          task_ad_slot: card.slot,
        },
      });
      setProfile(result.profile);
      toast.success(`+${formatNumber(result.reward)} coins from ${card.name}!`);
    } catch (error) {
      toast.error((error as Error).message || "The advert could not be completed.");
    } finally {
      setWatchingAd(null);
    }
  }

  function openLink(url: string, id: string) {
    const wa = window.Telegram?.WebApp;
    if (url.includes("t.me")) wa?.openTelegramLink?.(url) ?? window.open(url, "_blank");
    else wa?.openLink?.(url) ?? window.open(url, "_blank");
    setVisitedTasks((s) => new Set(s).add(id));
  }

  function startTask(t: UITask) {
    if (t.requires_proof && t.proof_type !== "none") {
      setProofTask(t);
      return;
    }
    complete.mutate({ task_id: t.id });
  }

  async function submitProof() {
    if (!proofTask) return;
    const needsImage = proofTask.proof_type === "screenshot" || proofTask.proof_type === "both";
    const needsText = proofTask.proof_type === "text" || proofTask.proof_type === "both";
    if (needsImage && !proofImage) {
      toast.error("Attach a screenshot.");
      return;
    }
    if (needsText && !proofText.trim()) {
      toast.error("Enter the required details.");
      return;
    }
    setSubmitting(true);
    complete.mutate({
      task_id: proofTask.id,
      proof_text: proofText.trim() || undefined,
      proof_image: proofImage ?? undefined,
    });
  }

  const tasks = (tasksQuery.data?.tasks ?? []) as unknown as UITask[];

  return (
    <>
      <Header
        coins={profile.coins}
        username={profile.username ?? profile.first_name ?? "Player"}
        photoUrl={profile.photo_url}
      />
      <main className="flex-1 px-4 pb-28 pt-4 space-y-5">
        <JoinChannelCard />

        {/* Daily check-in */}
        <section>
          <h2 className="text-lg font-bold mb-2 flex items-center gap-2">
            <Flame className="h-5 w-5 text-primary" /> Daily streak
          </h2>
          <div className="rounded-2xl card-glass p-4">
            <div className="grid grid-cols-7 gap-1.5 mb-3">
              {dailyRewards.slice(0, 7).map((r, i) => {
                const day = i + 1;
                const done =
                  day <= profile.daily_streak && (day < profile.daily_streak || alreadyCheckedIn);
                const isNext = day === nextDay && !alreadyCheckedIn;
                return (
                  <div
                    key={i}
                    className={`flex flex-col items-center gap-0.5 rounded-lg py-1.5 text-[9px] ${done ? "bg-primary/20 text-primary" : isNext ? "bg-accent/25 text-white ring-1 ring-accent" : "bg-white/5 text-muted-foreground"}`}
                  >
                    <span className="font-bold">D{day}</span>
                    <span className="tabular-nums">{formatNumber(r)}</span>
                  </div>
                );
              })}
            </div>
            <button
              onClick={async () => {
                checkin.mutate();
              }}
              disabled={alreadyCheckedIn || checkin.isPending}
              className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow-lg shadow-primary/20 disabled:opacity-40"
            >
              {alreadyCheckedIn
                ? "Come back tomorrow"
                : `Claim Day ${nextDay} — +${formatNumber(dailyRewards[nextDay - 1] ?? 0)}`}
            </button>
          </div>
        </section>

        {/* Admin-configured task advert cards */}
        {settings.ad_placements?.tasks !== false && (settings.task_ad_cards ?? []).some((card) => card.enabled) && (
            <section>
              <h2 className="mb-2 flex items-center gap-2 text-lg font-bold">
                <PlayCircle className="h-5 w-5 text-primary" /> Watch Ads
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {(settings.task_ad_cards ?? [])
                  .filter((card) => card.enabled)
                  .map((card) => (
                    <button
                      key={card.slot}
                      type="button"
                      onClick={() => void watchTaskAd(card)}
                      disabled={
                        watchingAd !== null ||
                        !settings.ads_enabled ||
                        settings.ad_placements?.tasks === false
                      }
                      className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl card-glass p-3 text-center disabled:opacity-50"
                    >
                      <PlayCircle className="h-6 w-6 text-primary" />
                      <span className="text-sm font-bold">Watch {card.name}</span>
                      <span className="text-xs font-bold text-primary">+{formatNumber(card.reward_coins ?? 500)} coins</span>
                      <span className="text-[10px] text-muted-foreground">
                        {watchingAd === card.slot
                          ? "Opening advert…"
                          : card.network === "adsgram"
                            ? "AdsGram"
                            : "Monetag"}
                      </span>
                    </button>
                  ))}
              </div>
            </section>
          )}

        {/* Quests */}
        <section>
          <h2 className="text-lg font-bold mb-2 flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" /> Quests
          </h2>
          <div className="space-y-2">
            {tasks.map((t) => {
              const wait = timeLeft(t.next_available_at);
              return (
                <div key={t.id} className="flex items-center gap-3 rounded-2xl card-glass p-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-accent">
                    {t.pending ? (
                      <Hourglass className="h-5 w-5" />
                    ) : !t.available ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : t.requires_proof ? (
                      <Camera className="h-5 w-5" />
                    ) : (
                      <Gift className="h-5 w-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">{t.title}</div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      {t.description}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[10px]">
                      <span className="text-primary font-bold">+{formatNumber(t.reward)}</span>
                      {t.frequency === "daily" && (
                        <span className="text-muted-foreground">Daily</span>
                      )}
                      {t.frequency === "repeatable" && (
                        <span className="text-muted-foreground">
                          {t.completions}
                          {t.max_completions_per_user > 0
                            ? `/${t.max_completions_per_user}`
                            : ""}{" "}
                          done
                        </span>
                      )}
                      {t.slots_left !== null && (
                        <span className="text-muted-foreground">{t.slots_left} slots left</span>
                      )}
                      {wait && (
                        <span className="flex items-center gap-0.5 text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {wait}
                        </span>
                      )}
                      {t.last_status === "rejected" && (
                        <span className="text-destructive">
                          Rejected{t.review_note ? `: ${t.review_note}` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                  {t.pending ? (
                    <span className="px-2 text-[11px] font-bold text-accent">In review</span>
                  ) : !t.available ? (
                    <span className="px-2 text-[11px] font-bold text-muted-foreground">
                      {t.locked_reason}
                    </span>
                  ) : t.target_url && !visitedTasks.has(t.id) ? (
                    <button
                      onClick={() => openLink(t.target_url!, t.id)}
                      className="flex items-center gap-1 rounded-xl bg-accent px-3 py-2 text-xs font-bold text-white"
                    >
                      Go <ExternalLink className="h-3 w-3" />
                    </button>
                  ) : (
                    <button
                      onClick={() => startTask(t)}
                      disabled={complete.isPending}
                      className="rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground disabled:opacity-40"
                    >
                      {t.requires_proof ? "Submit" : "Claim"}
                    </button>
                  )}
                </div>
              );
            })}
            {!tasks.length && (
              <p className="rounded-2xl card-glass p-4 text-center text-xs text-muted-foreground">
                No quests right now — check back soon.
              </p>
            )}
          </div>
        </section>
      </main>

      {/* Proof modal */}
      {proofTask && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0">
          <div className="w-full max-w-md rounded-t-3xl bg-card p-5 pb-8">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">{proofTask.title}</h3>
                <p className="text-xs text-muted-foreground">
                  {proofTask.proof_instructions || "Send proof that you completed this task."}
                </p>
              </div>
              <button
                onClick={closeProof}
                aria-label="Close"
                className="rounded-lg p-1 text-muted-foreground"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {(proofTask.proof_type === "screenshot" || proofTask.proof_type === "both") && (
              <label className="mb-3 flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-white/20 p-4 text-xs text-muted-foreground">
                {proofImage ? (
                  <img
                    src={proofImage}
                    alt="Proof preview"
                    className="max-h-40 rounded-xl object-contain"
                  />
                ) : (
                  <>
                    <Camera className="h-6 w-6" />
                    Tap to attach a screenshot
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (f.size > 4 * 1024 * 1024) {
                      toast.error("Image must be under 4MB.");
                      return;
                    }
                    setProofImage(await fileToDataUrl(f));
                  }}
                />
              </label>
            )}

            {(proofTask.proof_type === "text" || proofTask.proof_type === "both") && (
              <textarea
                value={proofText}
                onChange={(e) => setProofText(e.target.value)}
                placeholder="Your username / link / answer"
                rows={3}
                className="mb-3 w-full rounded-xl bg-white/5 p-3 text-sm outline-none ring-1 ring-white/10 focus:ring-primary"
              />
            )}

            <button
              onClick={submitProof}
              disabled={submitting || complete.isPending}
              className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              {submitting ? "Submitting…" : `Submit for +${formatNumber(proofTask.reward)}`}
            </button>
            {!proofTask.auto_approve && (
              <p className="mt-2 text-center text-[10px] text-muted-foreground">
                Reward is paid after an admin approves your proof.
              </p>
            )}
          </div>
        </div>
      )}
      <BottomNav />
    </>
  );
}
