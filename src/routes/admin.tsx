import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bot,
  Check,
  Loader2,
  Plus,
  Save,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { useTelegram } from "@/hooks/useTelegram";
import { setIsAdmin, setSettings, useIsAdmin } from "@/hooks/useProfile";
import {
  AD_NETWORK_KEYS,
  AD_NETWORK_NAMES,
  DEFAULT_AD_NETWORKS,
  type AdNetworkConfig,
  type AdNetworkKey,
  type AppSettings,
  type PayoutProof,
  type TaskAdCard,
  type HomeAdCard,
  DEFAULT_HOME_AD_CARDS,
  type TaskRow,
} from "@/lib/settings-types";
import {
  adminAddAdmin,
  adminAdStats,
  adminAdjustCoins,
  adminConnectTelegramBot,
  checkAdmin,
  adminDashboard,
  adminDeleteTask,
  adminListAdmins,
  adminListSubmissions,
  adminListTasks,
  adminListUsers,
  adminListWithdrawals,
  adminRemoveAdmin,
  adminReviewSubmission,
  adminSaveTask,
  adminSetWithdrawalStatus,
  adminUpdateSettings,
} from "@/lib/admin.functions";
import { formatNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AiAdminPanel } from "@/components/admin/AiAdminPanel";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "God Mode — TapStar Admin" },
      { name: "description", content: "TapStar administration console." },
      { property: "og:title", content: "TapStar Admin" },
      { property: "og:description", content: "TapStar administration console." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

const emptyTask = (): Omit<TaskRow, "id" | "total_completions"> & { id?: string } => ({
  slug: "",
  title: "",
  description: "",
  task_type: "social",
  target_url: "",
  reward: 500,
  active: true,
  sort_order: 0,
  frequency: "once",
  cooldown_minutes: 0,
  max_completions_per_user: 1,
  max_total_completions: 0,
  requires_proof: false,
  proof_type: "none",
  proof_instructions: "",
  requires_ad: false,
  auto_approve: true,
  icon: "gift",
  starts_at: null,
  ends_at: null,
});

function AdminPage() {
  const tg = useTelegram();
  const isAdmin = useIsAdmin();
  const qc = useQueryClient();
  const auth = { initData: tg.initData };
  const access = useQuery({
    queryKey: ["admin-access", tg.initData],
    queryFn: async () => {
      const result = await checkAdmin({ data: auth });
      setIsAdmin(result.is_admin);
      return result.is_admin;
    },
    enabled: tg.ready && !!tg.initData,
    retry: 1,
    staleTime: 60_000,
  });
  const dashboard = useQuery({
    queryKey: ["admin-dashboard", tg.initData],
    queryFn: () => adminDashboard({ data: auth }),
    enabled: tg.ready && !!tg.initData && access.data === true,
    retry: 1,
    staleTime: 30_000,
  });
  const [draft, setDraft] = useState<AppSettings | null>(null);
  useEffect(() => {
    if (dashboard.data?.settings)
      setDraft((prev) => prev ?? (dashboard.data.settings as AppSettings));
  }, [dashboard.data]);

  if (!tg.ready || access.isPending) return <Loading />;
  if (access.isError)
    return <ErrorBox message={(access.error as Error).message} retry={() => access.refetch()} />;
  if (access.data !== true) return <Denied />;

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
  const saved = (v: AppSettings) => {
    setDraft(v);
    setSettings(v);
    refresh();
  };
  return (
    <div className="mx-auto min-h-screen w-full max-w-[720px] bg-background pb-20">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="Back to game" className="rounded-md bg-secondary p-2">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground">
              TapStar
            </div>
            <h1 className="text-base font-bold">Admin Panel</h1>
          </div>
        </div>
      </header>
      <main className="space-y-4 p-4">
        {dashboard.isError && (
          <ErrorBox
            message={(dashboard.error as Error).message}
            retry={() => dashboard.refetch()}
          />
        )}
        <Tabs defaultValue="dash">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="dash">Dashboard</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="ads">Ads</TabsTrigger>
            <TabsTrigger value="games">Games</TabsTrigger>
          </TabsList>
          <TabsList className="mt-2 grid w-full grid-cols-4">
            <TabsTrigger value="tasks">Tasks</TabsTrigger>
            <TabsTrigger value="wd">Payouts</TabsTrigger>
            <TabsTrigger value="proofs">Proofs</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
          <TabsList className="mt-2 grid w-full grid-cols-2">
            <TabsTrigger value="ai">AI</TabsTrigger>
            <TabsTrigger value="team">Team</TabsTrigger>
          </TabsList>
          <TabsContent value="dash" className="mt-4 space-y-3">
            {dashboard.isPending ? (
              <Card className="text-center text-sm text-muted-foreground">Loading stats…</Card>
            ) : (
              <Overview data={dashboard.data} initData={tg.initData} />
            )}
            <AdDashboard initData={tg.initData} />
          </TabsContent>
          <TabsContent value="users" className="mt-4 space-y-3">
            <UsersPanel initData={tg.initData} />
          </TabsContent>
          <TabsContent value="ads" className="mt-4 space-y-3">
            {draft ? (
              <AdsPanel value={draft} initData={tg.initData} onSaved={saved} />
            ) : (
              <Card className="text-center text-sm text-muted-foreground">Loading settings…</Card>
            )}
          </TabsContent>
          <TabsContent value="games" className="mt-4 space-y-3">
            {draft ? (
              <GamesPanel value={draft} initData={tg.initData} onSaved={saved} />
            ) : (
              <Card className="text-center text-sm text-muted-foreground">Loading settings…</Card>
            )}
          </TabsContent>
          <TabsContent value="tasks" className="mt-4 space-y-3">
            <TasksPanel initData={tg.initData} />
          </TabsContent>
          <TabsContent value="wd" className="mt-4 space-y-3">
            <PayoutsPanel initData={tg.initData} />
          </TabsContent>
          <TabsContent value="proofs" className="mt-4 space-y-3">
            <ProofsPanel initData={tg.initData} />
          </TabsContent>
          <TabsContent value="settings" className="mt-4 space-y-3">
            {draft ? (
              <SettingsPanel value={draft} initData={tg.initData} onSaved={saved} />
            ) : (
              <Card className="text-center text-sm text-muted-foreground">Loading settings…</Card>
            )}
          </TabsContent>
          <TabsContent value="ai" className="mt-4 space-y-3">
            {draft && <AiSwitchCard value={draft} initData={tg.initData} onSaved={saved} />}
            <AiAdminPanel initData={tg.initData} />
          </TabsContent>
          <TabsContent value="team" className="mt-4 space-y-3">
            <TeamPanel initData={tg.initData} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function ErrorBox({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-center">
      <p className="text-sm text-destructive">{message}</p>
      <Button
        onClick={retry}
        className="mt-3 rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
      >
        Try again
      </Button>
    </div>
  );
}
function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
      Opening God Mode…
    </div>
  );
}
function Denied() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <Shield className="h-10 w-10 text-destructive" />
      <h1 className="text-xl font-bold">Admin access required</h1>
      <Link
        to="/"
        className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
      >
        Back to game
      </Link>
    </div>
  );
}
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-md border border-border bg-card p-4 ${className}`}>{children}</div>
  );
}
function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-xs font-semibold text-muted-foreground">
      {label}
      <input
        {...props}
        className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary"
      />
    </label>
  );
}
function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm font-semibold">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-primary"
      />
    </label>
  );
}

function Overview({ data, initData }: { data: any; initData: string }) {
  const connect = useMutation({
    mutationFn: () => adminConnectTelegramBot({ data: { initData } }),
    onSuccess: () => toast.success("Telegram bot connected to TapStar."),
    onError: (e: Error) => toast.error(e.message),
  });
  const s = data?.stats;
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {[
          ["Players", s?.users],
          ["New / 24h", s?.new_users_24h],
          ["Ads / 24h", s?.ads_24h],
          ["Coins issued", s?.total_coins],
          ["Proofs waiting", s?.pending_proofs],
          ["Payouts waiting", s?.pending_withdrawals],
        ].map(([k, v]) => (
          <Card key={String(k)}>
            <p className="text-[11px] font-bold uppercase text-muted-foreground">{k}</p>
            <p className="mt-1 text-2xl font-black tabular-nums">{formatNumber(Number(v ?? 0))}</p>
          </Card>
        ))}
      </div>
      <Card>
        <div className="flex items-start gap-3">
          <Bot className="mt-0.5 h-6 w-6 text-primary" />
          <div className="flex-1">
            <h2 className="font-bold">Telegram Bot</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Set the bot menu button, commands, and description to open the live Mini App.
            </p>
            <Button
              onClick={() => connect.mutate()}
              disabled={connect.isPending}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
            >
              <Bot className="h-4 w-4" />
              {connect.isPending ? "Connecting…" : "Connect @TapsBbot"}
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}

// ---------- Shared save helper (per-card saves, Fofo Gemstone style) ----------
function useSettingsSave(initData: string, onSaved: (v: AppSettings) => void) {
  return useMutation({
    mutationFn: (v: { patch: Partial<AppSettings>; label?: string }) =>
      adminUpdateSettings({ data: { initData, patch: v.patch as never } }),
    onSuccess: (r, v) => {
      onSaved(r.settings as AppSettings);
      const missing = (r as { missing_columns?: string[] }).missing_columns ?? [];
      if (missing.length)
        toast.warning(`Saved, but these need the database update first: ${missing.join(", ")}`, {
          duration: 8000,
        });
      else toast.success(v.label ?? "Saved");
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

function MetricCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3 text-center">
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="text-lg font-black tabular-nums text-primary">{value}</div>
    </div>
  );
}
function OnOff({
  title,
  hint,
  on,
  busy,
  onToggle,
}: {
  title: string;
  hint: string;
  on: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border py-2.5 last:border-0">
      <div>
        <div className="text-sm font-semibold">{title}</div>
        <div className="text-[11px] text-muted-foreground">{hint}</div>
      </div>
      <Button
        size="sm"
        disabled={busy}
        variant={on ? "default" : "secondary"}
        onClick={onToggle}
        className="min-w-14 font-bold"
      >
        {on ? "ON" : "OFF"}
      </Button>
    </div>
  );
}
function SaveButton({
  busy,
  onClick,
  label = "Save",
}: {
  busy: boolean;
  onClick: () => void;
  label?: string;
}) {
  return (
    <Button size="sm" onClick={onClick} disabled={busy} className="mt-3 w-full">
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <>
          <Save className="mr-1 h-4 w-4" />
          {label}
        </>
      )}
    </Button>
  );
}

// ---------- DASHBOARD: ad stats ----------
function AdDashboard({ initData }: { initData: string }) {
  const q = useQuery({
    queryKey: ["admin-ad-stats", initData],
    queryFn: () => adminAdStats({ data: { initData } }),
    retry: 1,
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading ad stats…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  const d = q.data;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        <MetricCard label="Watched Today" value={d.totals.today} />
        <MetricCard label="In-game Today" value={d.totals.gameToday} />
        <MetricCard label="Rewarded Today" value={d.totals.creditedToday} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <MetricCard label="Watched All-Time" value={formatNumber(d.totals.allTime)} />
        <MetricCard label="Coins Paid Today" value={formatNumber(d.totals.coinsToday)} />
      </div>
      <Card>
        <div className="mb-2 text-xs font-bold uppercase text-primary">
          Per Network — Watched Today
        </div>
        <div className="space-y-3 text-xs">
          {d.networks.map((n) => (
            <div key={n.key} className="border-t border-border pt-2 first:border-0 first:pt-0">
              <div className="flex justify-between text-sm font-semibold">
                <span>{n.name}</span>
                <span className="tabular-nums text-muted-foreground">
                  {n.all_time != null ? `${formatNumber(n.all_time)} all-time` : ""}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-secondary/60 py-1.5">
                  <div className="text-[10px] uppercase text-muted-foreground">Watched</div>
                  <div className="text-sm font-bold tabular-nums">{n.today_total}</div>
                </div>
                <div className="rounded-lg bg-secondary/60 py-1.5">
                  <div className="text-[10px] uppercase text-muted-foreground">In-game</div>
                  <div className="text-sm font-bold tabular-nums">{n.today_game}</div>
                </div>
                <div className="rounded-lg bg-secondary/60 py-1.5">
                  <div className="text-[10px] uppercase text-muted-foreground">
                    Watch &amp; Earn
                  </div>
                  <div className="text-sm font-bold tabular-nums">{n.today_watch_earn}</div>
                </div>
              </div>
              <div className="mt-1.5 text-[11px] text-muted-foreground">
                Rewarded today: {n.today_credited} · Coins paid: {formatNumber(n.coins_paid_today)}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <Card>
        <div className="mb-2 text-xs font-bold uppercase text-primary">Top Ad Watchers (Today)</div>
        <div className="space-y-1 text-xs">
          {d.topUsers.map((u, i) => (
            <div
              key={u.profileId}
              className="flex justify-between border-t border-border pt-1 first:border-0 first:pt-0"
            >
              <span>
                #{i + 1} {u.firstName ?? u.username ?? "User"} ·{" "}
                <span className="text-muted-foreground">{u.telegramId ?? "-"}</span>
              </span>
              <span className="tabular-nums">
                {u.count} watched · {formatNumber(u.coins)} coins
              </span>
            </div>
          ))}
          {!d.topUsers.length && (
            <div className="py-4 text-center text-muted-foreground">No ad views yet</div>
          )}
        </div>
      </Card>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => q.refetch()}
        disabled={q.isFetching}
        className="w-full"
      >
        {q.isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refresh"}
      </Button>
      <p className="text-center text-[10px] text-muted-foreground">
        Tip: compare these counts with your AdsGram / Monetag dashboards to reconcile impressions
        vs. earnings. Ads from before this update show as unattributed.
      </p>
    </div>
  );
}

// ---------- ADS ----------
const PROVIDER_ID_FIELD: Record<
  AdNetworkKey,
  "adsgram_block_id" | "monetag_zone_id" | "adsgalaxy_placement_id"
> = {
  adsgram: "adsgram_block_id",
  monetag: "monetag_zone_id",
  adsgalaxy: "adsgalaxy_placement_id",
};
const PROVIDER_ID_LABEL: Record<AdNetworkKey, string> = {
  adsgram: "Provider ID (AdsGram block)",
  monetag: "Provider ID (Monetag zone)",
  adsgalaxy: "Provider ID (AdsGalaxy app ID)",
};

function AdsPanel({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const [primary, setPrimary] = useState<AdNetworkKey>(value.game_ad_primary_network ?? "adsgram");
  const [backup, setBackup] = useState<AdNetworkKey>(value.game_ad_backup_network ?? "monetag");
  const [placements, setPlacements] = useState(value.ad_placements ?? {});
  const [taskAds, setTaskAds] = useState<TaskAdCard[]>(value.task_ad_cards ?? []);
  const [rules, setRules] = useState(value.game_ad_rules);
  const [limits, setLimits] = useState({
    ad_cooldown_seconds: value.ad_cooldown_seconds,
    tap_ad_cooldown_seconds: value.tap_ad_cooldown_seconds,
    task_ad_cooldown_seconds: value.task_ad_cooldown_seconds,
    daily_ad_limit: value.daily_ad_limit,
    ad_coin_reward: value.ad_coin_reward,
  });
  const saveOrder = (p: AdNetworkKey, b: AdNetworkKey) => {
    if (p === b) {
      toast.error("Choose two different providers");
      return;
    }
    setPrimary(p);
    setBackup(b);
    save.mutate({
      patch: { game_ad_primary_network: p, game_ad_backup_network: b },
      label: "Game ad order saved",
    });
  };
  const select = "h-10 w-full rounded-md border border-input bg-background px-2 text-sm";
  return (
    <>
      <Card className="space-y-2">
        <div className="font-bold">Game Ad Provider Order</div>
        <p className="text-[11px] text-muted-foreground">
          Try the first provider, then the backup. If neither has an ad, games continue without an
          ad. Provider switches below are independent.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] font-semibold text-muted-foreground">
            First provider
            <select
              className={select}
              value={primary}
              disabled={save.isPending}
              onChange={(e) => {
                const v = e.target.value as AdNetworkKey;
                saveOrder(
                  v,
                  v === backup ? (AD_NETWORK_KEYS.find((k) => k !== v) ?? "monetag") : backup,
                );
              }}
            >
              {AD_NETWORK_KEYS.map((k) => (
                <option key={k} value={k}>
                  {AD_NETWORK_NAMES[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-[10px] font-semibold text-muted-foreground">
            Backup provider
            <select
              className={select}
              value={backup}
              disabled={save.isPending}
              onChange={(e) => saveOrder(primary, e.target.value as AdNetworkKey)}
            >
              {AD_NETWORK_KEYS.filter((k) => k !== primary).map((k) => (
                <option key={k} value={k}>
                  {AD_NETWORK_NAMES[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-[10px] text-muted-foreground">
          The first provider's "In-game Popup Every (sec)" sets how often the game pauses for an ad.
        </p>
      </Card>
      {AD_NETWORK_KEYS.map((k) => (
        <AdCard key={k} netKey={k} value={value} initData={initData} onSaved={onSaved} />
      ))}
      <HomeAdCardsAdmin value={value} initData={initData} onSaved={onSaved} />
      <Card>
        <h2 className="font-bold">Advertising placements</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Each placement has an independent switch. In-game popups are controlled by "Ads on Games"
          (Settings) and each network's popup interval.
        </p>
        <div className="mt-2">
          {(
            [
              { key: "home", label: "Main/home page advert" },
              { key: "game_start", label: "Game-start adverts" },
              { key: "game_reward", label: "Game reward adverts" },
              { key: "after_game", label: "After-game adverts" },
              { key: "tasks", label: "Tasks page adverts" },
              { key: "watch_earn", label: "Watch & Earn adverts" },
              { key: "withdrawal", label: "Withdrawal page adverts" },
              { key: "interstitial", label: "Pop-up/interstitial adverts" },
              { key: "banner", label: "Banner adverts" },
            ] as const
          ).map((p) => (
            <Toggle
              key={p.key}
              label={p.label}
              checked={placements?.[p.key] ?? false}
              onChange={(v) => setPlacements({ ...placements, [p.key]: v })}
            />
          ))}
        </div>
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({ patch: { ad_placements: placements }, label: "Placements saved" })
          }
        />
      </Card>
      <Card className="space-y-3">
        <h2 className="font-bold">Task page — four Watch Ad cards</h2>
        <p className="text-[11px] text-muted-foreground">
          Enable any card to show its name and Watch button on the Tasks page. Add the exact AdsGram
          block ID or Monetag zone ID for that card. Each card can use its own placement.
        </p>
        {Array.from({ length: 4 }, (_, i) => {
          const card = taskAds[i] ?? {
            slot: i + 1,
            enabled: false,
            name: `Ad ${i + 1}`,
            network: i < 2 ? ("adsgram" as const) : ("monetag" as const),
            block_id: "",
            reward_coins: 500,
            daily_limit: 10,
            fallback_enabled: false,
          };
          const update = (patch: Partial<TaskAdCard>) =>
            setTaskAds((current) => {
              const next = Array.from(
                { length: 4 },
                (_, j) =>
                  current[j] ?? {
                    slot: j + 1,
                    enabled: false,
                    name: `Ad ${j + 1}`,
                    network: j < 2 ? ("adsgram" as const) : ("monetag" as const),
                    block_id: "",
                    reward_coins: 500,
                    daily_limit: 10,
                    fallback_enabled: false,
                  },
              );
              next[i] = { ...next[i]!, ...patch, slot: i + 1 };
              return next;
            });
          return (
            <div key={i} className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold">Watch Ad Card {i + 1}</div>
                <Switch checked={card.enabled} onCheckedChange={(v) => update({ enabled: v })} />
              </div>
              <Field
                label="Card name shown to players"
                value={card.name}
                onChange={(e) => update({ name: e.target.value })}
              />
              <label className="block text-[10px] font-semibold text-muted-foreground">
                Ad network
                <select
                  className={select}
                  value={card.network}
                  onChange={(e) => update({ network: e.target.value as TaskAdCard["network"] })}
                >
                  <option value="adsgram">AdsGram</option>
                  <option value="monetag">Monetag</option>
                </select>
              </label>
              <Field
                label={card.network === "adsgram" ? "AdsGram Block ID" : "Monetag Zone ID"}
                value={card.block_id}
                onChange={(e) => update({ block_id: e.target.value })}
              />
              <NumberField
                label="Coins earned per successful ad"
                value={card.reward_coins ?? 500}
                set={(v) => update({ reward_coins: Math.max(0, v) })}
              />
              <NumberField
                label="Daily watches per player (0 = unlimited)"
                value={card.daily_limit ?? 10}
                set={(v) => update({ daily_limit: Math.max(0, v) })}
              />
              <Toggle
                label="Allow backup network for this card"
                checked={card.fallback_enabled === true}
                onChange={(v) => update({ fallback_enabled: v })}
              />
              <p className="text-[10px] text-muted-foreground">
                OFF = use only this card's selected network and placement. If no ad is available, show no ad. ON = try another enabled network.
              </p>
            </div>
          );
        })}
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({ patch: { task_ad_cards: taskAds }, label: "Task ad cards saved" })
          }
        />
      </Card>
      <Card>
        <h2 className="font-bold">Game advertising rules</h2>
        <Toggle
          label="Show advert before games"
          checked={rules?.before_enabled ?? false}
          onChange={(v) => setRules({ ...rules, before_enabled: v })}
        />
        <NumberField
          label="Before-game frequency (every N games)"
          value={rules?.before_every_games ?? 1}
          set={(v) => setRules({ ...rules, before_every_games: Math.max(1, v) })}
        />
        <NumberField
          label="Before-game ad cooldown (minutes; 0 = off)"
          value={rules?.before_cooldown_minutes ?? 0}
          set={(v) => setRules({ ...rules, before_cooldown_minutes: Math.max(0, v) })}
        />
        <Toggle
          label="Show advert after games"
          checked={rules?.after_enabled ?? false}
          onChange={(v) => setRules({ ...rules, after_enabled: v })}
        />
        <NumberField
          label="After-game frequency (every N games)"
          value={rules?.after_every_games ?? 1}
          set={(v) => setRules({ ...rules, after_every_games: Math.max(1, v) })}
        />
        <NumberField
          label="After-game ad cooldown (minutes; 0 = off)"
          value={rules?.after_cooldown_minutes ?? 0}
          set={(v) => setRules({ ...rules, after_cooldown_minutes: Math.max(0, v) })}
        />
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({ patch: { game_ad_rules: rules }, label: "Game ad rules saved" })
          }
        />
      </Card>
      <Card>
        <h2 className="font-bold">Overall ad limits</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Applies on top of each card&apos;s own limit. Ads only play when a player taps a clearly
          labelled button or during a game ad break.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="All ads per player per day (0 = ∞)"
            value={limits.daily_ad_limit}
            set={(v) => setLimits({ ...limits, daily_ad_limit: v })}
          />
          <NumberField
            label="Task ad cooldown (sec)"
            value={limits.task_ad_cooldown_seconds}
            set={(v) => setLimits({ ...limits, task_ad_cooldown_seconds: v })}
          />
        </div>
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({
              patch: {
                daily_ad_limit: limits.daily_ad_limit,
                task_ad_cooldown_seconds: limits.task_ad_cooldown_seconds,
              },
              label: "Ad limits saved",
            })
          }
        />
      </Card>
    </>
  );
}

// ---------- Home page Bonus / Refill ad cards ----------
const HOME_CARD_INFO = {
  bonus: { heading: "Bonus coins card", hint: "Players watch an ad and get coins." },
  refill: {
    heading: "Full energy (Refill) card",
    hint: "Players watch an ad to refill their energy.",
  },
} as const;

function HomeAdCardsAdmin({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  return (
    <Card className="space-y-3">
      <div>
        <h2 className="font-bold">Home page ad cards</h2>
        <p className="mt-1 text-[11px] text-muted-foreground">
          Choose each card's ad network, placement ID, daily limit, reward and cooldown. Turn Backup advert on to try another enabled network when the chosen placement has no ad, or turn it off to wait for that placement.
        </p>
      </div>
      {(["bonus", "refill"] as const).map((k) => (
        <HomeAdCardEditor key={k} kind={k} value={value} initData={initData} onSaved={onSaved} />
      ))}
    </Card>
  );
}

function HomeAdCardEditor({
  kind,
  value,
  initData,
  onSaved,
}: {
  kind: "bonus" | "refill";
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const cards = value.home_ad_cards ?? DEFAULT_HOME_AD_CARDS;
  const [card, setCard] = useState<HomeAdCard>(cards[kind] ?? DEFAULT_HOME_AD_CARDS[kind]);
  const isBonus = kind === "bonus";
  const [reward, setReward] = useState(isBonus ? value.ad_coin_reward : value.refill_amount);
  const [cooldown, setCooldown] = useState(
    isBonus ? value.ad_cooldown_seconds : value.tap_ad_cooldown_seconds,
  );
  const [dailyMax, setDailyMax] = useState(value.refill_daily_max);
  const select = "h-10 w-full rounded-md border border-input bg-background px-2 text-sm";
  const networkOn = (k: AdNetworkKey) =>
    k === "adsgalaxy" ? !!value.ad_providers?.adsgalaxy : value.ad_providers?.[k] !== false;
  const idLabel =
    card.network === "adsgram"
      ? "AdsGram Block ID for this card"
      : card.network === "monetag"
        ? "Monetag Zone ID for this card"
        : "AdsGalaxy uses its main app ID";
  const mainId =
    card.network === "adsgram"
      ? value.adsgram_block_id
      : card.network === "monetag"
        ? value.monetag_zone_id
        : value.adsgalaxy_placement_id;

  const submit = (next: HomeAdCard = card) => {
    if (!next.title.trim()) {
      toast.error("Give the card a name");
      return;
    }
    if (next.network === "monetag" && next.block_id.trim() && !/^\d+$/.test(next.block_id.trim())) {
      toast.error("Monetag zone ID must be numbers only");
      return;
    }
    const patch: Partial<AppSettings> = {
      home_ad_cards: {
        ...cards,
        [kind]: { ...next, title: next.title.trim(), block_id: next.block_id.trim() },
      },
      ...(isBonus
        ? { ad_coin_reward: reward, ad_cooldown_seconds: cooldown }
        : {
            refill_amount: reward,
            tap_ad_cooldown_seconds: cooldown,
            refill_daily_max: dailyMax,
            refill_daily_uses: next.daily_limit,
            refill_ad_enabled: next.enabled,
          }),
    };
    save.mutate({ patch, label: `${HOME_CARD_INFO[kind].heading} saved` });
  };

  return (
    <div className="space-y-2 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold">{HOME_CARD_INFO[kind].heading}</div>
          <div className="text-[11px] text-muted-foreground">{HOME_CARD_INFO[kind].hint}</div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          Show
          <Switch
            checked={card.enabled}
            disabled={save.isPending}
            onCheckedChange={(v) => {
              const next = { ...card, enabled: v };
              setCard(next);
              submit(next);
            }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field
          label="Card name"
          value={card.title}
          maxLength={40}
          onChange={(e) => setCard({ ...card, title: e.target.value })}
        />
        <label className="block text-[10px] font-semibold text-muted-foreground">
          Ad network (tried first)
          <select
            className={select}
            value={card.network}
            onChange={(e) => setCard({ ...card, network: e.target.value as AdNetworkKey })}
          >
            {AD_NETWORK_KEYS.map((k) => (
              <option key={k} value={k}>
                {AD_NETWORK_NAMES[k]}
                {networkOn(k) ? "" : " (off)"}
              </option>
            ))}
          </select>
        </label>
        {card.network !== "adsgalaxy" ? (
          <Field
            label={idLabel}
            value={card.block_id}
            placeholder={mainId ? `Blank = main ID ${mainId}` : "Blank = main ID"}
            onChange={(e) => setCard({ ...card, block_id: e.target.value })}
          />
        ) : (
          <div className="self-end pb-2 text-[11px] text-muted-foreground">{idLabel}</div>
        )}
        <NumberField
          label="Ads per player per day (0 = ∞)"
          value={card.daily_limit}
          set={(v) => setCard({ ...card, daily_limit: Math.max(0, v) })}
        />
        <NumberField
          label={isBonus ? "Coins per ad" : "Energy per refill (0 = full)"}
          value={reward}
          set={(v) => setReward(Math.max(0, v))}
        />
        <NumberField
          label="Wait between ads (sec)"
          value={cooldown}
          set={(v) => setCooldown(Math.max(0, v))}
        />
        {!isBonus && (
          <NumberField
            label="Max energy from ads per day (0 = ∞)"
            value={dailyMax}
            set={(v) => setDailyMax(Math.max(0, v))}
          />
        )}
      </div>
      <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
        <div className="pr-3">
          <div className="text-xs font-semibold">Backup advert</div>
          <div className="text-[10px] text-muted-foreground">
            {card.fallback_enabled !== false
              ? "If this placement has no ad, try another enabled network."
              : "If this placement has no ad, keep the card waiting and do not switch networks."}
          </div>
        </div>
        <Switch
          checked={card.fallback_enabled !== false}
          disabled={save.isPending}
          onCheckedChange={(v) => setCard({ ...card, fallback_enabled: v })}
        />
      </div>
      {!networkOn(card.network) && (
        <p className="text-[11px] text-amber-400">
          {AD_NETWORK_NAMES[card.network]} is switched off, so this card will use another active
          network.
        </p>
      )}
      <SaveButton busy={save.isPending} onClick={() => submit()} />
    </div>
  );
}

function AdCard({
  netKey,
  value,
  initData,
  onSaved,
}: {
  netKey: AdNetworkKey;
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const idField = PROVIDER_ID_FIELD[netKey];
  const [providerId, setProviderId] = useState(String(value[idField] ?? ""));
  const [f, setF] = useState<AdNetworkConfig>(
    value.ad_networks?.[netKey] ?? DEFAULT_AD_NETWORKS[netKey],
  );
  const active =
    netKey === "adsgalaxy"
      ? !!value.ad_providers?.adsgalaxy
      : value.ad_providers?.[netKey] !== false;
  const setActive = (v: boolean) =>
    save.mutate({
      patch: { ad_providers: { ...value.ad_providers, [netKey]: v } },
      label: `${AD_NETWORK_NAMES[netKey]} ${v ? "enabled" : "disabled"}`,
    });
  const submit = () => {
    const id = providerId.trim();
    if (netKey !== "adsgalaxy" && !id) {
      toast.error("Provider ID is required");
      return;
    }
    if (netKey === "adsgalaxy" && id && !/^\d+$/.test(id)) {
      toast.error("AdsGalaxy ID must be numbers only");
      return;
    }
    save.mutate({
      patch: {
        [idField]: id,
        ad_networks: { ...value.ad_networks, [netKey]: f },
      } as Partial<AppSettings>,
      label: `${AD_NETWORK_NAMES[netKey]} updated`,
    });
  };
  const n = (k: keyof AdNetworkConfig, label: string) => (
    <NumberField label={label} value={f[k]} set={(v) => setF({ ...f, [k]: v })} />
  );
  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="font-bold">
          {AD_NETWORK_NAMES[netKey]}{" "}
          <span className="text-[11px] text-muted-foreground">({netKey})</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          Active <Switch checked={active} disabled={save.isPending} onCheckedChange={setActive} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field
          label={PROVIDER_ID_LABEL[netKey]}
          value={providerId}
          onChange={(e) => setProviderId(e.target.value)}
        />
        {n("daily_limit", "Daily Limit (in-game, 0 = ∞)")}
        {n("cooldown_seconds", "Cooldown (sec)")}
        {n("interval_seconds", "In-game Popup Every (sec)")}
        {n("game_reward_coins", "Coins per in-game Ad")}
        {n("min_watch_seconds", "Min Watch (sec)")}
      </div>
      <SaveButton busy={save.isPending} onClick={submit} />
    </Card>
  );
}

// ---------- GAMES ----------
const GAME_LABELS = {
  reflex: "Reflex Rush",
  memory: "Memory Vault",
  math: "Math Storm",
  dodge: "Dodge Storm",
} as const;
type PerGame = AppSettings["per_game_settings"][string];

function GamesPanel({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const [cap, setCap] = useState(value.game_daily_reward_cap);
  return (
    <>
      <Card className="space-y-1">
        <div className="font-bold">Arcade controls</div>
        <OnOff
          title="Arcade games"
          hint="Turn all mini-games on or off."
          on={value.games_enabled}
          busy={save.isPending}
          onToggle={() =>
            save.mutate({ patch: { games_enabled: !value.games_enabled }, label: "Arcade updated" })
          }
        />
        <OnOff
          title="Daily play limits"
          hint="Use each game's Daily Plays below."
          on={value.game_play_limits_enabled}
          busy={save.isPending}
          onToggle={() =>
            save.mutate({
              patch: { game_play_limits_enabled: !value.game_play_limits_enabled },
              label: "Play limits updated",
            })
          }
        />
        <OnOff
          title="Custom rewards"
          hint="Use each game's reward, minimum score and daily maximum below. OFF = built-in rates."
          on={value.game_controls_enabled}
          busy={save.isPending}
          onToggle={() =>
            save.mutate({
              patch: { game_controls_enabled: !value.game_controls_enabled },
              label: "Reward mode updated",
            })
          }
        />
        <NumberField label="Game daily coin cap (all games)" value={cap} set={setCap} />
        <SaveButton
          busy={save.isPending}
          onClick={() => save.mutate({ patch: { game_daily_reward_cap: cap }, label: "Cap saved" })}
        />
      </Card>
      {(Object.keys(GAME_LABELS) as Array<keyof typeof GAME_LABELS>).map((k) => (
        <GameCfgCard key={k} gameKey={k} value={value} initData={initData} onSaved={onSaved} />
      ))}
    </>
  );
}

function GameCfgCard({
  gameKey,
  value,
  initData,
  onSaved,
}: {
  gameKey: keyof typeof GAME_LABELS;
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const base: PerGame = value.per_game_settings?.[gameKey] ?? {
    enabled: true,
    daily_plays: 0,
    reward_per_point: 0,
    min_score: 0,
    max_daily_earnings: 0,
  };
  const [f, setF] = useState<PerGame>(base);
  const put = (next: PerGame, label: string) =>
    save.mutate({
      patch: { per_game_settings: { ...value.per_game_settings, [gameKey]: next } },
      label,
    });
  return (
    <Card className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="font-bold">
          {GAME_LABELS[gameKey]}{" "}
          <span className="text-[11px] text-muted-foreground">({gameKey})</span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          Active{" "}
          <Switch
            checked={base.enabled !== false}
            disabled={save.isPending}
            onCheckedChange={(v) => {
              setF({ ...f, enabled: v });
              put({ ...base, enabled: v }, `${GAME_LABELS[gameKey]} ${v ? "enabled" : "disabled"}`);
            }}
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberField
          label="Daily Plays (0 = ∞)"
          value={f.daily_plays}
          set={(v) => setF({ ...f, daily_plays: v })}
        />
        <NumberField
          label="Coins per Point"
          value={f.reward_per_point}
          set={(v) => setF({ ...f, reward_per_point: v })}
        />
        <NumberField
          label="Minimum Score"
          value={f.min_score}
          set={(v) => setF({ ...f, min_score: v })}
        />
        <NumberField
          label="Max Daily Coins (0 = ∞)"
          value={f.max_daily_earnings}
          set={(v) => setF({ ...f, max_daily_earnings: v })}
        />
      </div>
      <SaveButton
        busy={save.isPending}
        onClick={() =>
          put({ ...f, enabled: base.enabled !== false }, `${GAME_LABELS[gameKey]} saved`)
        }
      />
    </Card>
  );
}

// ---------- SETTINGS ----------
function SettingsPanel({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const flip = (
    k:
      | "ads_enabled"
      | "game_ads_enabled"
      | "reduced_game_ads_enabled"
      | "withdrawals_enabled"
      | "ton_withdrawals_enabled"
      | "show_proofs"
      | "top_players_enabled"
      | "maintenance_mode"
      | "auto_interstitial_enabled",
  ) =>
    save.mutate({
      patch: { [k]: !value[k] } as Partial<AppSettings>,
      label: "Admin control saved",
    });
  const [minutes, setMinutes] = useState(value.auto_interstitial_minutes);
  const [eco, setEco] = useState({
    referral_bonus: value.referral_bonus,
    stars_rate: value.stars_rate,
    min_withdrawal_stars: value.min_withdrawal_stars,
    ton_rate: value.ton_rate,
    min_withdrawal_ton: value.min_withdrawal_ton,
    energy_regen_seconds: value.energy_regen_seconds,
  });
  const [announcement, setAnnouncement] = useState(value.announcement ?? "");
  return (
    <>
      <Card>
        <div className="font-bold">Platform Controls</div>
        <OnOff
          title="All Ads"
          hint="Master switch for every advert in the app."
          on={value.ads_enabled}
          busy={save.isPending}
          onToggle={() => flip("ads_enabled")}
        />
        <OnOff
          title="Ads on Games"
          hint="Show ads inside games (start, ad breaks, reward and after-game)."
          on={value.game_ads_enabled !== false}
          busy={save.isPending}
          onToggle={() => flip("game_ads_enabled")}
        />
        <OnOff
          title="Reduced Game & Automatic Ads"
          hint="When ON, game ads are limited to every 4 games and automatic pop-ups repeat every 7 minutes. In-game ad breaks keep their current interval."
          on={value.reduced_game_ads_enabled === true}
          busy={save.isPending}
          onToggle={() => flip("reduced_game_ads_enabled")}
        />
        <OnOff
          title="General Withdrawals"
          hint="Pause or resume new Stars withdrawal requests."
          on={value.withdrawals_enabled}
          busy={save.isPending}
          onToggle={() => flip("withdrawals_enabled")}
        />
        <OnOff
          title="TON Withdrawals"
          hint="Pause or resume new TON withdrawal requests."
          on={value.ton_withdrawals_enabled}
          busy={save.isPending}
          onToggle={() => flip("ton_withdrawals_enabled")}
        />
        <OnOff
          title="Show Proofs"
          hint="Show payout proofs in the Wallet tab."
          on={value.show_proofs === true}
          busy={save.isPending}
          onToggle={() => flip("show_proofs")}
        />
        <OnOff
          title="Top Players menu"
          hint="Hide or show the Top Players item in the player navigation."
          on={value.top_players_enabled !== false}
          busy={save.isPending}
          onToggle={() => flip("top_players_enabled")}
        />
        <OnOff
          title="Maintenance Mode"
          hint="Temporarily close the app for players."
          on={value.maintenance_mode}
          busy={save.isPending}
          onToggle={() => flip("maintenance_mode")}
        />
      </Card>
      <Card className="space-y-2">
        <div className="font-bold">AdsGram Interstitial</div>
        <p className="text-[11px] text-muted-foreground">
          Automatic pop-up adverts on the main page.
        </p>
        <OnOff
          title="Automatic interstitial ads"
          hint="Show on app start and repeat at the interval below."
          on={value.auto_interstitial_enabled}
          busy={save.isPending}
          onToggle={() => flip("auto_interstitial_enabled")}
        />
        <NumberField
          label="Interval (minutes)"
          value={minutes}
          set={(v) => setMinutes(Math.max(1, v))}
        />
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({ patch: { auto_interstitial_minutes: minutes }, label: "Interval saved" })
          }
        />
      </Card>
      <Card>
        <div className="font-bold">Withdrawal Limits &amp; Economy</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            label="Coins per Star"
            value={eco.stars_rate}
            set={(v) => setEco({ ...eco, stars_rate: Math.max(1, v) })}
          />
          <NumberField
            label="Minimum Stars"
            value={eco.min_withdrawal_stars}
            set={(v) => setEco({ ...eco, min_withdrawal_stars: Math.max(1, v) })}
          />
          <NumberField
            label="Coins per 1 TON"
            value={eco.ton_rate}
            set={(v) => setEco({ ...eco, ton_rate: Math.max(1, v) })}
          />
          <Field
            label="Min TON"
            type="number"
            min={0}
            step="0.01"
            value={eco.min_withdrawal_ton}
            onChange={(e) => setEco({ ...eco, min_withdrawal_ton: Number(e.target.value) })}
          />
          <NumberField
            label="Referral bonus"
            value={eco.referral_bonus}
            set={(v) => setEco({ ...eco, referral_bonus: v })}
          />
          <NumberField
            label="Energy refill (sec/point)"
            value={eco.energy_regen_seconds}
            set={(v) => setEco({ ...eco, energy_regen_seconds: Math.max(1, v) })}
          />
        </div>
        <SaveButton
          busy={save.isPending}
          onClick={() => save.mutate({ patch: eco, label: "Settings saved" })}
        />
      </Card>
      <Card>
        <div className="font-bold">Announcement</div>
        <textarea
          value={announcement}
          onChange={(e) => setAnnouncement(e.target.value)}
          rows={3}
          maxLength={500}
          className="mt-2 w-full rounded-md border border-input bg-background p-3 text-sm"
        />
        <SaveButton
          busy={save.isPending}
          onClick={() =>
            save.mutate({
              patch: { announcement: announcement.trim() || null },
              label: "Announcement saved",
            })
          }
        />
      </Card>
      <PayoutProofsAdmin value={value} initData={initData} onSaved={onSaved} />
    </>
  );
}

function PayoutProofsAdmin({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  const list = value.custom_payout_proofs ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ r: "", t: "", d: today, x: "" });
  const add = () => {
    const ton = Number(f.t);
    if (!(ton > 0)) {
      toast.error("Enter the TON amount");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.d)) {
      toast.error("Date must look like 2026-12-23");
      return;
    }
    const proof: PayoutProof = { p: Date.now(), d: f.d, r: f.r.trim(), t: ton, x: f.x.trim() };
    save.mutate(
      { patch: { custom_payout_proofs: [proof, ...list] }, label: "Proof added" },
      { onSuccess: () => setF({ r: "", t: "", d: today, x: "" }) },
    );
  };
  const remove = (p: number) =>
    save.mutate({
      patch: { custom_payout_proofs: list.filter((x) => x.p !== p) },
      label: "Proof removed",
    });
  return (
    <Card className="space-y-2">
      <div className="font-bold">Payout Proofs</div>
      <p className="text-[11px] text-muted-foreground">
        Players see these in the Wallet tab when "Show Proofs" is ON, above the Ninja Turtle payout
        list.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Field
          label="Recipient (e.g. @username)"
          value={f.r}
          onChange={(e) => setF({ ...f, r: e.target.value })}
        />
        <Field
          label="TON amount"
          type="number"
          step="0.0001"
          min={0}
          value={f.t}
          onChange={(e) => setF({ ...f, t: e.target.value })}
        />
        <Field
          label="Date"
          type="date"
          value={f.d}
          onChange={(e) => setF({ ...f, d: e.target.value })}
        />
        <Field
          label="TX hash or Tonviewer link"
          value={f.x}
          onChange={(e) => setF({ ...f, x: e.target.value })}
        />
      </div>
      <Button size="sm" onClick={add} disabled={save.isPending} className="w-full">
        <Plus className="mr-1 h-4 w-4" />
        Add proof
      </Button>
      <div className="space-y-1.5">
        {list.map((p) => (
          <div
            key={p.p}
            className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 text-xs"
          >
            <div className="min-w-0">
              <div className="truncate font-semibold">
                {p.r || "🥷 Anonymous"} · +{p.t} TON
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {p.d}
                {p.x ? ` · ${p.x}` : ""}
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Remove proof"
              disabled={save.isPending}
              onClick={() => remove(p.p)}
              className="text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        {!list.length && (
          <div className="py-2 text-center text-[11px] text-muted-foreground">
            No proofs added yet.
          </div>
        )}
      </div>
    </Card>
  );
}

function AiSwitchCard({
  value,
  initData,
  onSaved,
}: {
  value: AppSettings;
  initData: string;
  onSaved: (v: AppSettings) => void;
}) {
  const save = useSettingsSave(initData, onSaved);
  return (
    <Card>
      <OnOff
        title="AI Admin"
        hint="Changes and image generation still require your confirmation."
        on={value.ai_admin_enabled}
        busy={save.isPending}
        onToggle={() =>
          save.mutate({
            patch: { ai_admin_enabled: !value.ai_admin_enabled },
            label: "AI admin updated",
          })
        }
      />
    </Card>
  );
}
function NumberField({
  label,
  value,
  set,
}: {
  label: string;
  value: number;
  set: (v: number) => void;
}) {
  return (
    <Field
      label={label}
      type="number"
      min={0}
      value={value}
      onChange={(e) => set(Number(e.target.value))}
    />
  );
}

function TasksPanel({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<ReturnType<typeof emptyTask> | null>(null);
  const q = useQuery({
    queryKey: ["admin-tasks", initData],
    queryFn: () => adminListTasks({ data: { initData } }),
    retry: 1,
  });
  const save = useMutation({
    mutationFn: (task: ReturnType<typeof emptyTask>) => adminSaveTask({ data: { initData, task } }),
    onSuccess: () => {
      toast.success("Task saved.");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => adminDeleteTask({ data: { initData, task_id: id } }),
    onSuccess: () => {
      toast.success("Task deleted.");
      qc.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  if (editing)
    return (
      <TaskEditor
        task={editing}
        setTask={setEditing}
        close={() => setEditing(null)}
        save={() => save.mutate(editing)}
        pending={save.isPending}
      />
    );
  return (
    <>
      <Button
        onClick={() => setEditing(emptyTask())}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-bold text-primary-foreground"
      >
        <Plus className="h-4 w-4" />
        Create task
      </Button>
      <div className="space-y-2">
        {(q.data?.tasks ?? []).map((t: any) => (
          <Card key={t.id}>
            <div className="flex gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold">{t.title}</h3>
                  <span
                    className={`text-[9px] font-bold uppercase ${t.active ? "text-energy" : "text-muted-foreground"}`}
                  >
                    {t.active ? "Live" : "Paused"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  +{formatNumber(t.reward)} · {t.frequency} · {t.total_completions} completions
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {t.requires_proof ? `${t.proof_type} proof` : "No proof"}
                </p>
              </div>
              <Button
                onClick={() => setEditing({ ...t })}
                className="rounded-md bg-secondary px-3 text-xs font-bold"
              >
                Edit
              </Button>
              <Button
                onClick={() => {
                  if (pendingDelete === t.id) {
                    remove.mutate(t.id);
                    setPendingDelete(null);
                  } else {
                    setPendingDelete(t.id);
                    toast("Tap delete again to confirm.");
                  }
                }}
                aria-label="Delete task"
                className="rounded-md p-2 text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function TaskEditor({
  task,
  setTask,
  close,
  save,
  pending,
}: {
  task: ReturnType<typeof emptyTask>;
  setTask: (t: ReturnType<typeof emptyTask>) => void;
  close: () => void;
  save: () => void;
  pending: boolean;
}) {
  const p = (k: string, v: unknown) => setTask({ ...task, [k]: v });
  return (
    <>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-black">{task.id ? "Edit task" : "New task"}</h2>
        <Button onClick={close} aria-label="Close task editor">
          <X className="h-5 w-5" />
        </Button>
      </div>
      <Card className="space-y-3">
        <Field label="Title" value={task.title} onChange={(e) => p("title", e.target.value)} />
        <Field
          label="Slug"
          value={task.slug}
          onChange={(e) => p("slug", e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "-"))}
        />
        <Field
          label="Description"
          value={task.description ?? ""}
          onChange={(e) => p("description", e.target.value)}
        />
        <Field
          label="Target URL"
          value={task.target_url ?? ""}
          onChange={(e) => p("target_url", e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Reward" value={task.reward} set={(v) => p("reward", v)} />
          <NumberField label="Sort order" value={task.sort_order} set={(v) => p("sort_order", v)} />
        </div>
        <label className="block text-xs font-semibold text-muted-foreground">
          Frequency
          <select
            value={task.frequency}
            onChange={(e) => p("frequency", e.target.value)}
            className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
          >
            <option value="once">Once</option>
            <option value="daily">Daily</option>
            <option value="repeatable">Repeatable</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Cooldown (minutes)"
            value={task.cooldown_minutes}
            set={(v) => p("cooldown_minutes", v)}
          />
          <NumberField
            label="Per-user limit (0 unlimited)"
            value={task.max_completions_per_user}
            set={(v) => p("max_completions_per_user", v)}
          />
          <NumberField
            label="Total slots (0 unlimited)"
            value={task.max_total_completions}
            set={(v) => p("max_total_completions", v)}
          />
        </div>
        <Toggle label="Task active" checked={task.active} onChange={(v) => p("active", v)} />
        <Toggle
          label="Require proof"
          checked={task.requires_proof}
          onChange={(v) =>
            setTask({
              ...task,
              requires_proof: v,
              proof_type: v
                ? task.proof_type === "none"
                  ? "screenshot"
                  : task.proof_type
                : "none",
            })
          }
        />
        {task.requires_proof && (
          <>
            <label className="block text-xs font-semibold text-muted-foreground">
              Proof type
              <select
                value={task.proof_type}
                onChange={(e) => p("proof_type", e.target.value)}
                className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"
              >
                <option value="screenshot">Screenshot</option>
                <option value="text">Text</option>
                <option value="both">Both</option>
              </select>
            </label>
            <Field
              label="Proof instructions"
              value={task.proof_instructions ?? ""}
              onChange={(e) => p("proof_instructions", e.target.value)}
            />
            <Toggle
              label="Approve automatically"
              checked={task.auto_approve}
              onChange={(v) => p("auto_approve", v)}
            />
          </>
        )}
      </Card>
      <Button
        onClick={save}
        disabled={pending || !task.title || !task.slug}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"
      >
        <Save className="h-4 w-4" />
        Save task
      </Button>
    </>
  );
}

function ProofsPanel({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const q = useQuery({
    queryKey: ["admin-proofs", status, initData],
    retry: 1,
    queryFn: () => adminListSubmissions({ data: { initData, status } }),
  });
  const review = useMutation({
    mutationFn: (v: { id: string; approve: boolean }) =>
      adminReviewSubmission({ data: { initData, submission_id: v.id, approve: v.approve } }),
    onSuccess: () => {
      toast.success("Submission reviewed.");
      qc.invalidateQueries({ queryKey: ["admin-proofs"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return (
    <>
      <div className="grid grid-cols-3 rounded-md bg-secondary p-1">
        {(["pending", "approved", "rejected"] as const).map((s) => (
          <Button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded px-2 py-2 text-xs font-bold capitalize ${status === s ? "bg-card text-primary" : "text-muted-foreground"}`}
          >
            {s}
          </Button>
        ))}
      </div>
      <div className="space-y-2">
        {(q.data?.submissions ?? []).map((r: any) => (
          <Card key={r.id}>
            <h3 className="font-bold">{r.tasks?.title}</h3>
            <p className="text-xs text-muted-foreground">
              @{r.profiles?.username ?? r.profiles?.telegram_id} · +
              {formatNumber(r.tasks?.reward ?? 0)}
            </p>
            {r.proof_signed_url && (
              <a href={r.proof_signed_url} target="_blank" rel="noreferrer">
                <img
                  src={r.proof_signed_url}
                  alt="Task proof"
                  className="mt-3 max-h-52 w-full rounded-md object-contain bg-background"
                />
              </a>
            )}
            {r.proof_text && (
              <p className="mt-3 rounded-md bg-background p-3 text-sm">{r.proof_text}</p>
            )}
            {status === "pending" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: r.id, approve: false })}
                  className="rounded-md bg-destructive/15 py-2 text-xs font-bold text-destructive"
                >
                  Reject
                </Button>
                <Button
                  disabled={review.isPending}
                  onClick={() => review.mutate({ id: r.id, approve: true })}
                  className="rounded-md bg-primary py-2 text-xs font-bold text-primary-foreground"
                >
                  Approve
                </Button>
              </div>
            )}
          </Card>
        ))}
        {!q.isPending && !q.data?.submissions?.length && (
          <Card className="text-center text-sm text-muted-foreground">No {status} proofs.</Card>
        )}
      </div>
    </>
  );
}

function UsersPanel({ initData }: { initData: string }) {
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-users", term, initData],
    retry: 1,
    queryFn: () => adminListUsers({ data: { initData, search: term } }),
  });
  const adjust = useMutation({
    mutationFn: ({ id, delta }: { id: string; delta: number }) =>
      adminAdjustCoins({ data: { initData, profile_id: id, delta } }),
    onSuccess: () => {
      toast.success("Balance updated.");
      qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(search);
        }}
        className="flex gap-2"
      >
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Username or Telegram ID"
          className="min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm"
        />
        <Button
          aria-label="Search users"
          className="rounded-md bg-primary p-3 text-primary-foreground"
        >
          <Search className="h-4 w-4" />
        </Button>
      </form>
      <div className="space-y-2">
        {(q.data?.users ?? []).map((u: any) => (
          <Card key={u.id}>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <h3 className="font-bold">{u.first_name ?? u.username ?? "Player"}</h3>
                <p className="text-xs text-muted-foreground">
                  @{u.username ?? "—"} · {u.telegram_id}
                </p>
                <p className="mt-1 text-xs font-bold text-primary">
                  {formatNumber(u.coins)} coins · Lv {u.level}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={amounts[u.id] ?? ""}
                  onChange={(e) => setAmounts((a) => ({ ...a, [u.id]: e.target.value }))}
                  placeholder="±coins"
                  className="w-20 rounded-md border border-input bg-background px-2 py-2 text-xs"
                />
                <Button
                  onClick={() => {
                    const n = Math.trunc(Number(amounts[u.id]));
                    if (Number.isFinite(n) && n !== 0) {
                      adjust.mutate({ id: u.id, delta: n });
                      setAmounts((a) => ({ ...a, [u.id]: "" }));
                    }
                  }}
                  className="rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground"
                >
                  Apply
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function PayoutsPanel({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin-payouts", initData],
    retry: 1,
    queryFn: () => adminListWithdrawals({ data: { initData } }),
  });
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "paid" | "rejected" }) =>
      adminSetWithdrawalStatus({ data: { initData, withdrawal_id: id, status } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-payouts"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return (
    <div className="space-y-2">
      {(q.data?.withdrawals ?? []).map((w: any) => (
        <Card key={w.id}>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-bold">
                {w.method === "ton" ? `${w.ton_amount} TON` : `${w.stars_amount} Stars`}
              </h3>
              <p className="text-xs text-muted-foreground">
                @{w.profiles?.username ?? w.profiles?.telegram_id}
              </p>
              <p className="text-[11px] uppercase text-muted-foreground">{w.status}</p>
            </div>
            {w.status === "pending" && (
              <div className="flex gap-2">
                <Button
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: w.id, status: "rejected" })}
                  aria-label="Reject payout"
                  className="rounded-md bg-destructive/15 p-2 text-destructive"
                >
                  <X className="h-4 w-4" />
                </Button>
                <Button
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: w.id, status: "paid" })}
                  aria-label="Mark payout paid"
                  className="rounded-md bg-primary p-2 text-primary-foreground"
                >
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </Card>
      ))}
      {!q.isPending && !q.data?.withdrawals?.length && (
        <Card className="text-center text-sm text-muted-foreground">No withdrawal requests.</Card>
      )}
    </div>
  );
}

function TeamPanel({ initData }: { initData: string }) {
  const qc = useQueryClient();
  const [id, setId] = useState("");
  const [note, setNote] = useState("");
  const q = useQuery({
    queryKey: ["admin-team", initData],
    retry: 1,
    queryFn: () => adminListAdmins({ data: { initData } }),
  });
  const add = useMutation({
    mutationFn: () => adminAddAdmin({ data: { initData, telegram_id: Number(id), note } }),
    onSuccess: () => {
      setId("");
      setNote("");
      qc.invalidateQueries({ queryKey: ["admin-team"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (telegram_id: number) => adminRemoveAdmin({ data: { initData, telegram_id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-team"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isPending)
    return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return (
    <>
      <Card>
        <h2 className="font-bold">Add administrator</h2>
        <div className="mt-3 space-y-3">
          <Field
            label="Telegram user ID"
            value={id}
            onChange={(e) => setId(e.target.value)}
            inputMode="numeric"
          />
          <Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          <Button
            onClick={() => add.mutate()}
            disabled={!Number(id)}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Add admin
          </Button>
        </div>
      </Card>
      <div className="space-y-2">
        {(q.data?.admins ?? []).map((a: any) => (
          <Card key={a.id}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold">{a.telegram_id}</h3>
                <p className="text-xs text-muted-foreground">{a.note || "Administrator"}</p>
              </div>
              <Button
                disabled={remove.isPending}
                onClick={() => remove.mutate(Number(a.telegram_id))}
                aria-label="Remove administrator"
                className="rounded-md p-2 text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
