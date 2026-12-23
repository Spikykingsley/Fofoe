import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, BarChart3, Bot, Check, ClipboardCheck, Megaphone, Plus, Save, Search, Settings, Shield, Trash2, Users, Wallet, X } from "lucide-react";
import { useTelegram } from "@/hooks/useTelegram";
import { setIsAdmin, setSettings, useIsAdmin } from "@/hooks/useProfile";
import type { AppSettings, TaskRow } from "@/lib/settings-types";
import {
  adminAddAdmin,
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
  head: () => ({ meta: [
    { title: "God Mode — TapStar Admin" },
    { name: "description", content: "TapStar administration console." },
    { property: "og:title", content: "TapStar Admin" },
    { property: "og:description", content: "TapStar administration console." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AdminPage,
});

type Tab = "ai" | "overview" | "ads" | "tasks" | "proofs" | "users" | "payouts" | "team";
const tabs: { id: Tab; label: string; icon: typeof Settings }[] = [
  { id: "overview", label: "Home", icon: BarChart3 },
  { id: "ai", label: "AI Admin", icon: Bot },
  { id: "ads", label: "Ads", icon: Megaphone },
  { id: "tasks", label: "Tasks", icon: ClipboardCheck },
  { id: "proofs", label: "Proofs", icon: Check },
  { id: "users", label: "Users", icon: Users },
  { id: "payouts", label: "Payouts", icon: Wallet },
  { id: "team", label: "Team", icon: Shield },
];

const emptyTask = (): Omit<TaskRow, "id" | "total_completions"> & { id?: string } => ({
  slug: "", title: "", description: "", task_type: "social", target_url: "", reward: 500,
  active: true, sort_order: 0, frequency: "once", cooldown_minutes: 0,
  max_completions_per_user: 1, max_total_completions: 0, requires_proof: false,
  proof_type: "none", proof_instructions: "", requires_ad: false, auto_approve: true,
  icon: "gift", starts_at: null, ends_at: null,
});

function AdminPage() {
  const tg = useTelegram();
  const isAdmin = useIsAdmin();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");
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
  useEffect(() => { if (dashboard.data?.settings) setDraft((prev) => prev ?? dashboard.data.settings as AppSettings); }, [dashboard.data]);

  if (!tg.ready || access.isPending) return <Loading />;
  if (access.isError) return <ErrorBox message={(access.error as Error).message} retry={() => access.refetch()} />;
  if (access.data !== true) return <Denied />;

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-dashboard"] });
  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <Link to="/" aria-label="Back to game" className="rounded-md bg-secondary p-2"><ArrowLeft className="h-4 w-4" /></Link>
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Shield className="h-5 w-5" /></div>
          <div><h1 className="font-black">God Mode</h1><p className="text-[11px] text-muted-foreground">TapStar control center</p></div>
        </div>
      </header>
      <nav className="overflow-x-auto border-b border-border bg-card px-2">
        <div className="flex min-w-max">
          {tabs.map(({ id, label, icon: Icon }) => <Button key={id} onClick={() => setTab(id)} className={`flex min-w-20 flex-col items-center gap-1 border-b-2 px-3 py-3 text-[10px] font-bold ${tab === id ? "border-primary text-primary" : "border-transparent text-muted-foreground"}`}><Icon className="h-4 w-4" />{label}</Button>)}
        </div>
      </nav>
      <main className="space-y-4 p-4">
        {dashboard.isError && <ErrorBox message={(dashboard.error as Error).message} retry={() => dashboard.refetch()} />}
        {tab === "ai" && <AiAdminPanel initData={tg.initData} />}
        {tab === "overview" && (dashboard.isPending ? <Card className="text-center text-sm text-muted-foreground">Loading stats…</Card> : <Overview data={dashboard.data} initData={tg.initData} />)}
        {tab === "ads" && !draft && <Card className="text-center text-sm text-muted-foreground">Loading settings…</Card>}
        {tab === "ads" && draft && <SettingsPanel value={draft} onChange={setDraft} initData={tg.initData} onSaved={(v) => { setDraft(v); setSettings(v); refresh(); }} />}
        {tab === "tasks" && <TasksPanel initData={tg.initData} />}
        {tab === "proofs" && <ProofsPanel initData={tg.initData} />}
        {tab === "users" && <UsersPanel initData={tg.initData} />}
        {tab === "payouts" && <PayoutsPanel initData={tg.initData} />}
        {tab === "team" && <TeamPanel initData={tg.initData} />}
      </main>
    </div>
  );
}

function ErrorBox({ message, retry }: { message: string; retry: () => void }) { return <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-center"><p className="text-sm text-destructive">{message}</p><Button onClick={retry} className="mt-3 rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">Try again</Button></div>; }
function Loading() { return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">Opening God Mode…</div>; }
function Denied() { return <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center"><Shield className="h-10 w-10 text-destructive" /><h1 className="text-xl font-bold">Admin access required</h1><Link to="/" className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">Back to game</Link></div>; }
function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) { return <div className={`rounded-md border border-border bg-card p-4 ${className}`}>{children}</div>; }
function Field({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) { return <label className="block text-xs font-semibold text-muted-foreground">{label}<input {...props} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:ring-1 focus:ring-primary" /></label>; }
function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) { return <label className="flex items-center justify-between gap-3 border-b border-border py-3 text-sm font-semibold"><span>{label}</span><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-primary" /></label>; }

function Overview({ data, initData }: { data: any; initData: string }) {
  const connect = useMutation({ mutationFn: () => adminConnectTelegramBot({ data: { initData } }), onSuccess: () => toast.success("Telegram bot connected to TapStar."), onError: (e: Error) => toast.error(e.message) });
  const s = data?.stats;
  return <>
    <div className="grid grid-cols-2 gap-2">{[
      ["Players", s?.users], ["New / 24h", s?.new_users_24h], ["Ads / 24h", s?.ads_24h], ["Coins issued", s?.total_coins], ["Proofs waiting", s?.pending_proofs], ["Payouts waiting", s?.pending_withdrawals],
    ].map(([k, v]) => <Card key={String(k)}><p className="text-[11px] font-bold uppercase text-muted-foreground">{k}</p><p className="mt-1 text-2xl font-black tabular-nums">{formatNumber(Number(v ?? 0))}</p></Card>)}</div>
    <Card><div className="flex items-start gap-3"><Bot className="mt-0.5 h-6 w-6 text-primary" /><div className="flex-1"><h2 className="font-bold">Telegram Bot</h2><p className="mt-1 text-xs text-muted-foreground">Set the bot menu button, commands, and description to open the live Mini App.</p><Button onClick={() => connect.mutate()} disabled={connect.isPending} className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"><Bot className="h-4 w-4" />{connect.isPending ? "Connecting…" : "Connect @TapsBbot"}</Button></div></div></Card>
  </>;
}

function SettingsPanel({ value, onChange, initData, onSaved }: { value: AppSettings; onChange: (v: AppSettings) => void; initData: string; onSaved: (v: AppSettings) => void }) {
  const patch = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => onChange({ ...value, [k]: v });
  const save = useMutation({ mutationFn: () => adminUpdateSettings({ data: { initData, patch: value } }), onSuccess: (r) => { onSaved(r.settings as AppSettings); toast.success("Settings saved."); }, onError: (e: Error) => toast.error(e.message) });
  return <>
    <Card><h2 className="font-bold">Ad networks</h2><label className="mt-3 block text-xs font-semibold text-muted-foreground">Primary network<select value={value.ad_network_primary} onChange={(e) => patch("ad_network_primary", e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"><option value="adsgram">AdsGram</option><option value="monetag">Monetag</option></select></label><div className="mt-3 grid gap-3"><Field label="AdsGram Block ID" value={value.adsgram_block_id} onChange={(e) => patch("adsgram_block_id", e.target.value)} /><Field label="Monetag Zone ID" value={value.monetag_zone_id} onChange={(e) => patch("monetag_zone_id", e.target.value)} /></div><Toggle label="Ads enabled" checked={value.ads_enabled} onChange={(v) => patch("ads_enabled", v)} /></Card>
    <Card><h2 className="font-bold">Advertising placements</h2><p className="mt-1 text-[11px] text-muted-foreground">Each placement has an independent switch.</p><div className="mt-2">{([{key:"home",label:"Main/home page advert"},{key:"game_start",label:"Game-start adverts"},{key:"during_game",label:"During-game adverts"},{key:"game_reward",label:"Game reward adverts"},{key:"after_game",label:"After-game adverts"},{key:"tasks",label:"Tasks page adverts"},{key:"watch_earn",label:"Watch & Earn adverts"},{key:"withdrawal",label:"Withdrawal page adverts"},{key:"interstitial",label:"Pop-up/interstitial adverts"},{key:"banner",label:"Banner adverts"}] as const).map((p) => <Toggle key={p.key} label={p.label} checked={value.ad_placements?.[p.key] ?? false} onChange={(v) => patch("ad_placements", { ...value.ad_placements, [p.key]: v })} />)}</div></Card>
    <Card><h2 className="font-bold">Ad provider priority</h2><p className="mt-1 text-[11px] text-muted-foreground">AdsGram is always tried first, followed by enabled backup providers. If every provider fails, gameplay continues normally.</p><p className="border-b border-border py-3 text-sm font-semibold">AdsGram — primary, tried first</p><Toggle label="Monetag (backup)" checked={value.ad_providers?.monetag ?? true} onChange={(v) => patch("ad_providers", { ...value.ad_providers, adsgram:true, monetag:v })} /><Toggle label="AdsGalaxy (next backup)" checked={value.ad_providers?.adsgalaxy ?? true} onChange={(v) => patch("ad_providers", { ...value.ad_providers, adsgram:true, adsgalaxy:v })} /><Field label="AdsGalaxy Numeric Mini App ID" value={value.adsgalaxy_placement_id ?? ""} onChange={(e) => patch("adsgalaxy_placement_id", e.target.value)} /><p className="mt-2 text-[10px] text-muted-foreground">AdsGalaxy is configurable here; its live SDK integration still needs the provider's supported web SDK and placement details.</p></Card>
    <Card><h2 className="font-bold">Main page and interstitial frequency</h2><Toggle label="Enable automatic interstitial adverts" checked={value.auto_interstitial_enabled} onChange={(v) => patch("auto_interstitial_enabled", v)} /><NumberField label="Interstitial interval (minutes)" value={value.auto_interstitial_minutes} set={(v) => patch("auto_interstitial_minutes", Math.max(1,v))} /><NumberField label="Maximum adverts per user per 24 hours (0 = unlimited)" value={value.daily_ad_limit} set={(v) => patch("daily_ad_limit", v)} /><p className="mt-2 text-[10px] text-muted-foreground">AdsGram remains the primary provider. The interval and daily cap are admin-configurable.</p></Card>
    <Card><h2 className="font-bold">Game advertising rules</h2><Toggle label="Show advert before games" checked={value.game_ad_rules?.before_enabled ?? false} onChange={(v) => patch("game_ad_rules", { ...value.game_ad_rules, before_enabled:v })} /><NumberField label="Before-game frequency (every N games)" value={value.game_ad_rules?.before_every_games ?? 1} set={(v) => patch("game_ad_rules", { ...value.game_ad_rules, before_every_games:Math.max(1,v) })} /><Toggle label="Show advert after games" checked={value.game_ad_rules?.after_enabled ?? false} onChange={(v) => patch("game_ad_rules", { ...value.game_ad_rules, after_enabled:v })} /><NumberField label="After-game frequency (every N games)" value={value.game_ad_rules?.after_every_games ?? 1} set={(v) => patch("game_ad_rules", { ...value.game_ad_rules, after_every_games:Math.max(1,v) })} /><p className="mt-2 text-[10px] text-muted-foreground">These settings are saved independently. Gameplay must never be blocked if an advert is unavailable.</p></Card>
    <Card><h2 className="font-bold">Watch Ads to Refill</h2><Toggle label="Enable refill card" checked={value.refill_ad_enabled} onChange={(v) => patch("refill_ad_enabled", v)} /><div className="mt-3 grid grid-cols-2 gap-3"><NumberField label="Daily uses (0 = unlimited)" value={value.refill_daily_uses} set={(v) => patch("refill_daily_uses", v)} /><NumberField label="Refill amount" value={value.refill_amount} set={(v) => patch("refill_amount", v)} /><NumberField label="Daily refill maximum (0 = unlimited)" value={value.refill_daily_max} set={(v) => patch("refill_daily_max", v)} /></div></Card>
    <Card><h2 className="font-bold">Per-game controls</h2><p className="mt-1 text-[11px] text-muted-foreground">When this master switch is OFF, existing game reward calculations remain in effect.</p><Toggle label="Enable separate daily play limits" checked={value.game_play_limits_enabled} onChange={(v) => patch("game_play_limits_enabled", v)} /><Toggle label="Enable custom reward settings" checked={value.game_controls_enabled} onChange={(v) => patch("game_controls_enabled", v)} />{(["reflex","memory","math","dodge"] as const).map((game) => { const item = value.per_game_settings?.[game] ?? { enabled:true, daily_plays:0, reward_per_point:0, min_score:0, max_daily_earnings:0 }; const labels = { reflex:"Reflex Rush", memory:"Memory Vault", math:"Math Storm", dodge:"Dodge Storm" }; return <div key={game} className="mt-3 rounded-md border border-border p-3"><h3 className="text-sm font-bold">{labels[game]}</h3><Toggle label="Game enabled" checked={item.enabled !== false} onChange={(v) => patch("per_game_settings", { ...value.per_game_settings, [game]: { ...item, enabled:v } })} /><div className="mt-2 grid grid-cols-2 gap-3"><NumberField label="Daily plays (0 = unlimited)" value={item.daily_plays} set={(v) => patch("per_game_settings", { ...value.per_game_settings, [game]: { ...item, daily_plays:v } })} /><NumberField label="Reward per score point" value={item.reward_per_point} set={(v) => patch("per_game_settings", { ...value.per_game_settings, [game]: { ...item, reward_per_point:v } })} /><NumberField label="Minimum score" value={item.min_score} set={(v) => patch("per_game_settings", { ...value.per_game_settings, [game]: { ...item, min_score:v } })} /><NumberField label="Maximum daily earnings (0 = unlimited)" value={item.max_daily_earnings} set={(v) => patch("per_game_settings", { ...value.per_game_settings, [game]: { ...item, max_daily_earnings:v } })} /></div></div>; })}</Card>
    <Card><h2 className="font-bold">Rewarded ad limits</h2><p className="mt-1 text-[11px] text-muted-foreground">Ads are opt-in and only play from the clearly labelled bonus buttons — core gameplay, quests and check-ins never require an ad (AdsGram policy).</p><div className="mt-3 grid grid-cols-2 gap-3"><NumberField label="Reward cooldown (sec)" value={value.ad_cooldown_seconds} set={(v) => patch("ad_cooldown_seconds", v)} /><NumberField label="Tap cooldown (sec)" value={value.tap_ad_cooldown_seconds} set={(v) => patch("tap_ad_cooldown_seconds", v)} /><NumberField label="Task cooldown (sec)" value={value.task_ad_cooldown_seconds} set={(v) => patch("task_ad_cooldown_seconds", v)} /><NumberField label="Daily ad limit" value={value.daily_ad_limit} set={(v) => patch("daily_ad_limit", v)} /><NumberField label="Coin reward" value={value.ad_coin_reward} set={(v) => patch("ad_coin_reward", v)} /></div></Card>
    <Card><h2 className="font-bold">Economy & app</h2><div className="mt-3 grid grid-cols-2 gap-3"><NumberField label="Referral bonus" value={value.referral_bonus} set={(v) => patch("referral_bonus", v)} /><NumberField label="Coins per Star" value={value.stars_rate} set={(v) => patch("stars_rate", v)} /><NumberField label="Minimum Stars" value={value.min_withdrawal_stars} set={(v) => patch("min_withdrawal_stars", v)} /></div><Toggle label="Withdrawals enabled" checked={value.withdrawals_enabled} onChange={(v) => patch("withdrawals_enabled", v)} /><Toggle label="Maintenance mode" checked={value.maintenance_mode} onChange={(v) => patch("maintenance_mode", v)} /><Toggle label="TON withdrawals enabled" checked={value.ton_withdrawals_enabled} onChange={(v) => patch("ton_withdrawals_enabled", v)} /><Toggle label="Arcade games enabled" checked={value.games_enabled} onChange={(v) => patch("games_enabled", v)} /><div className="mt-3 grid grid-cols-2 gap-3"><NumberField label="Coins per 1 TON" value={value.ton_rate} set={(v) => patch("ton_rate", v)} /><NumberField label="Min TON" value={value.min_withdrawal_ton} set={(v) => patch("min_withdrawal_ton", v)} /><NumberField label="Game daily cap" value={value.game_daily_reward_cap} set={(v) => patch("game_daily_reward_cap", v)} /><NumberField label="Energy refill (sec/point)" value={value.energy_regen_seconds} set={(v) => patch("energy_regen_seconds", v)} /></div><label className="mt-3 block text-xs font-semibold text-muted-foreground">Announcement<textarea value={value.announcement ?? ""} onChange={(e) => patch("announcement", e.target.value || null)} rows={3} className="mt-1 w-full rounded-md border border-input bg-background p-3 text-sm" /></label></Card>
    <Card><h2 className="font-bold">AI Admin</h2><Toggle label="AI admin enabled" checked={value.ai_admin_enabled} onChange={(v) => patch("ai_admin_enabled", v)} /><p className="mt-3 text-xs text-muted-foreground">Changes and image generation require your confirmation.</p></Card>
    <Button onClick={() => save.mutate()} disabled={save.isPending} className="sticky bottom-3 flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-black text-primary-foreground shadow-lg disabled:opacity-50"><Save className="h-4 w-4" />{save.isPending ? "Saving…" : "Save all settings"}</Button>
  </>;
}
function NumberField({ label, value, set }: { label: string; value: number; set: (v: number) => void }) { return <Field label={label} type="number" min={0} value={value} onChange={(e) => set(Number(e.target.value))} />; }

function TasksPanel({ initData }: { initData: string }) {
  const qc = useQueryClient(); const [editing, setEditing] = useState<ReturnType<typeof emptyTask> | null>(null);
  const q = useQuery({ queryKey: ["admin-tasks", initData], queryFn: () => adminListTasks({ data: { initData } }), retry: 1 });
  const save = useMutation({ mutationFn: (task: ReturnType<typeof emptyTask>) => adminSaveTask({ data: { initData, task } }), onSuccess: () => { toast.success("Task saved."); setEditing(null); qc.invalidateQueries({ queryKey: ["admin-tasks"] }); }, onError: (e: Error) => toast.error(e.message) });
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const remove = useMutation({ mutationFn: (id: string) => adminDeleteTask({ data: { initData, task_id: id } }), onSuccess: () => { toast.success("Task deleted."); qc.invalidateQueries({ queryKey: ["admin-tasks"] }); }, onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  if (editing) return <TaskEditor task={editing} setTask={setEditing} close={() => setEditing(null)} save={() => save.mutate(editing)} pending={save.isPending} />;
  return <><Button onClick={() => setEditing(emptyTask())} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-bold text-primary-foreground"><Plus className="h-4 w-4" />Create task</Button><div className="space-y-2">{(q.data?.tasks ?? []).map((t: any) => <Card key={t.id}><div className="flex gap-3"><div className="flex-1"><div className="flex items-center gap-2"><h3 className="font-bold">{t.title}</h3><span className={`text-[9px] font-bold uppercase ${t.active ? "text-energy" : "text-muted-foreground"}`}>{t.active ? "Live" : "Paused"}</span></div><p className="mt-1 text-xs text-muted-foreground">+{formatNumber(t.reward)} · {t.frequency} · {t.total_completions} completions</p><p className="text-[11px] text-muted-foreground">{t.requires_proof ? `${t.proof_type} proof` : "No proof"}</p></div><Button onClick={() => setEditing({ ...t })} className="rounded-md bg-secondary px-3 text-xs font-bold">Edit</Button><Button onClick={() => { if (pendingDelete === t.id) { remove.mutate(t.id); setPendingDelete(null); } else { setPendingDelete(t.id); toast("Tap delete again to confirm."); } }} aria-label="Delete task" className="rounded-md p-2 text-destructive"><Trash2 className="h-4 w-4" /></Button></div></Card>)}</div></>;
}

function TaskEditor({ task, setTask, close, save, pending }: { task: ReturnType<typeof emptyTask>; setTask: (t: ReturnType<typeof emptyTask>) => void; close: () => void; save: () => void; pending: boolean }) {
  const p = (k: string, v: unknown) => setTask({ ...task, [k]: v });
  return <><div className="flex items-center justify-between"><h2 className="text-lg font-black">{task.id ? "Edit task" : "New task"}</h2><Button onClick={close} aria-label="Close task editor"><X className="h-5 w-5" /></Button></div><Card className="space-y-3"><Field label="Title" value={task.title} onChange={(e) => p("title", e.target.value)} /><Field label="Slug" value={task.slug} onChange={(e) => p("slug", e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, "-"))} /><Field label="Description" value={task.description ?? ""} onChange={(e) => p("description", e.target.value)} /><Field label="Target URL" value={task.target_url ?? ""} onChange={(e) => p("target_url", e.target.value)} /><div className="grid grid-cols-2 gap-3"><NumberField label="Reward" value={task.reward} set={(v) => p("reward", v)} /><NumberField label="Sort order" value={task.sort_order} set={(v) => p("sort_order", v)} /></div><label className="block text-xs font-semibold text-muted-foreground">Frequency<select value={task.frequency} onChange={(e) => p("frequency", e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"><option value="once">Once</option><option value="daily">Daily</option><option value="repeatable">Repeatable</option></select></label><div className="grid grid-cols-2 gap-3"><NumberField label="Cooldown (minutes)" value={task.cooldown_minutes} set={(v) => p("cooldown_minutes", v)} /><NumberField label="Per-user limit (0 unlimited)" value={task.max_completions_per_user} set={(v) => p("max_completions_per_user", v)} /><NumberField label="Total slots (0 unlimited)" value={task.max_total_completions} set={(v) => p("max_total_completions", v)} /></div><Toggle label="Task active" checked={task.active} onChange={(v) => p("active", v)} /><Toggle label="Require proof" checked={task.requires_proof} onChange={(v) => setTask({ ...task, requires_proof: v, proof_type: v ? (task.proof_type === "none" ? "screenshot" : task.proof_type) : "none" })} />{task.requires_proof && <><label className="block text-xs font-semibold text-muted-foreground">Proof type<select value={task.proof_type} onChange={(e) => p("proof_type", e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background p-2 text-sm"><option value="screenshot">Screenshot</option><option value="text">Text</option><option value="both">Both</option></select></label><Field label="Proof instructions" value={task.proof_instructions ?? ""} onChange={(e) => p("proof_instructions", e.target.value)} /><Toggle label="Approve automatically" checked={task.auto_approve} onChange={(v) => p("auto_approve", v)} /></>}</Card><Button onClick={save} disabled={pending || !task.title || !task.slug} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-3 text-sm font-bold text-primary-foreground disabled:opacity-50"><Save className="h-4 w-4" />Save task</Button></>;
}

function ProofsPanel({ initData }: { initData: string }) {
  const qc = useQueryClient(); const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const q = useQuery({ queryKey: ["admin-proofs", status, initData], retry: 1, queryFn: () => adminListSubmissions({ data: { initData, status } }) });
  const review = useMutation({ mutationFn: (v: { id: string; approve: boolean }) => adminReviewSubmission({ data: { initData, submission_id: v.id, approve: v.approve } }), onSuccess: () => { toast.success("Submission reviewed."); qc.invalidateQueries({ queryKey: ["admin-proofs"] }); }, onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return <><div className="grid grid-cols-3 rounded-md bg-secondary p-1">{(["pending", "approved", "rejected"] as const).map((s) => <Button key={s} onClick={() => setStatus(s)} className={`rounded px-2 py-2 text-xs font-bold capitalize ${status === s ? "bg-card text-primary" : "text-muted-foreground"}`}>{s}</Button>)}</div><div className="space-y-2">{(q.data?.submissions ?? []).map((r: any) => <Card key={r.id}><h3 className="font-bold">{r.tasks?.title}</h3><p className="text-xs text-muted-foreground">@{r.profiles?.username ?? r.profiles?.telegram_id} · +{formatNumber(r.tasks?.reward ?? 0)}</p>{r.proof_signed_url && <a href={r.proof_signed_url} target="_blank" rel="noreferrer"><img src={r.proof_signed_url} alt="Task proof" className="mt-3 max-h-52 w-full rounded-md object-contain bg-background" /></a>}{r.proof_text && <p className="mt-3 rounded-md bg-background p-3 text-sm">{r.proof_text}</p>}{status === "pending" && <div className="mt-3 grid grid-cols-2 gap-2"><Button disabled={review.isPending} onClick={() => review.mutate({ id: r.id, approve: false })} className="rounded-md bg-destructive/15 py-2 text-xs font-bold text-destructive">Reject</Button><Button disabled={review.isPending} onClick={() => review.mutate({ id: r.id, approve: true })} className="rounded-md bg-primary py-2 text-xs font-bold text-primary-foreground">Approve</Button></div>}</Card>)}{!q.isPending && !(q.data?.submissions?.length) && <Card className="text-center text-sm text-muted-foreground">No {status} proofs.</Card>}</div></>;
}

function UsersPanel({ initData }: { initData: string }) {
  const [search, setSearch] = useState(""); const [term, setTerm] = useState(""); const [amounts, setAmounts] = useState<Record<string, string>>({}); const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-users", term, initData], retry: 1, queryFn: () => adminListUsers({ data: { initData, search: term } }) });
  const adjust = useMutation({ mutationFn: ({ id, delta }: { id: string; delta: number }) => adminAdjustCoins({ data: { initData, profile_id: id, delta } }), onSuccess: () => { toast.success("Balance updated."); qc.invalidateQueries({ queryKey: ["admin-users"] }); }, onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return <><form onSubmit={(e) => { e.preventDefault(); setTerm(search); }} className="flex gap-2"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Username or Telegram ID" className="min-w-0 flex-1 rounded-md border border-input bg-card px-3 text-sm" /><Button aria-label="Search users" className="rounded-md bg-primary p-3 text-primary-foreground"><Search className="h-4 w-4" /></Button></form><div className="space-y-2">{(q.data?.users ?? []).map((u: any) => <Card key={u.id}><div className="flex items-center gap-3"><div className="flex-1"><h3 className="font-bold">{u.first_name ?? u.username ?? "Player"}</h3><p className="text-xs text-muted-foreground">@{u.username ?? "—"} · {u.telegram_id}</p><p className="mt-1 text-xs font-bold text-primary">{formatNumber(u.coins)} coins · Lv {u.level}</p></div><div className="flex items-center gap-1"><input type="number" value={amounts[u.id] ?? ""} onChange={(e) => setAmounts((a) => ({ ...a, [u.id]: e.target.value }))} placeholder="±coins" className="w-20 rounded-md border border-input bg-background px-2 py-2 text-xs" /><Button onClick={() => { const n = Math.trunc(Number(amounts[u.id])); if (Number.isFinite(n) && n !== 0) { adjust.mutate({ id: u.id, delta: n }); setAmounts((a) => ({ ...a, [u.id]: "" })); } }} className="rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground">Apply</Button></div></div></Card>)}</div></>;
}

function PayoutsPanel({ initData }: { initData: string }) {
  const qc = useQueryClient(); const q = useQuery({ queryKey: ["admin-payouts", initData], retry: 1, queryFn: () => adminListWithdrawals({ data: { initData } }) });
  const setStatus = useMutation({ mutationFn: ({ id, status }: { id: string; status: "paid" | "rejected" }) => adminSetWithdrawalStatus({ data: { initData, withdrawal_id: id, status } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-payouts"] }), onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return <div className="space-y-2">{(q.data?.withdrawals ?? []).map((w: any) => <Card key={w.id}><div className="flex items-start justify-between"><div><h3 className="font-bold">{w.method === "ton" ? `${w.ton_amount} TON` : `${w.stars_amount} Stars`}</h3><p className="text-xs text-muted-foreground">@{w.profiles?.username ?? w.profiles?.telegram_id}</p><p className="text-[11px] uppercase text-muted-foreground">{w.status}</p></div>{w.status === "pending" && <div className="flex gap-2"><Button disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: w.id, status: "rejected" })} aria-label="Reject payout" className="rounded-md bg-destructive/15 p-2 text-destructive"><X className="h-4 w-4" /></Button><Button disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: w.id, status: "paid" })} aria-label="Mark payout paid" className="rounded-md bg-primary p-2 text-primary-foreground"><Check className="h-4 w-4" /></Button></div>}</div></Card>)}{!q.isPending && !(q.data?.withdrawals?.length) && <Card className="text-center text-sm text-muted-foreground">No withdrawal requests.</Card>}</div>;
}

function TeamPanel({ initData }: { initData: string }) {
  const qc = useQueryClient(); const [id, setId] = useState(""); const [note, setNote] = useState("");
  const q = useQuery({ queryKey: ["admin-team", initData], retry: 1, queryFn: () => adminListAdmins({ data: { initData } }) });
  const add = useMutation({ mutationFn: () => adminAddAdmin({ data: { initData, telegram_id: Number(id), note } }), onSuccess: () => { setId(""); setNote(""); qc.invalidateQueries({ queryKey: ["admin-team"] }); }, onError: (e: Error) => toast.error(e.message) });
  const remove = useMutation({ mutationFn: (telegram_id: number) => adminRemoveAdmin({ data: { initData, telegram_id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-team"] }), onError: (e: Error) => toast.error(e.message) });
  if (q.isPending) return <Card className="text-center text-sm text-muted-foreground">Loading…</Card>;
  if (q.isError) return <ErrorBox message={(q.error as Error).message} retry={() => q.refetch()} />;
  return <><Card><h2 className="font-bold">Add administrator</h2><div className="mt-3 space-y-3"><Field label="Telegram user ID" value={id} onChange={(e) => setId(e.target.value)} inputMode="numeric" /><Field label="Note" value={note} onChange={(e) => setNote(e.target.value)} /><Button onClick={() => add.mutate()} disabled={!Number(id)} className="flex w-full items-center justify-center gap-2 rounded-md bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-40"><Plus className="h-4 w-4" />Add admin</Button></div></Card><div className="space-y-2">{(q.data?.admins ?? []).map((a: any) => <Card key={a.id}><div className="flex items-center justify-between"><div><h3 className="font-bold">{a.telegram_id}</h3><p className="text-xs text-muted-foreground">{a.note || "Administrator"}</p></div><Button disabled={remove.isPending} onClick={() => remove.mutate(Number(a.telegram_id))} aria-label="Remove administrator" className="rounded-md p-2 text-destructive"><Trash2 className="h-4 w-4" /></Button></div></Card>)}</div></>;
}