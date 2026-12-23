import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAdmin, adminStats } from "./admin.server";
import { getSettings, invalidateSettings, isAdminTelegramId } from "./settings.server";
import { signProof } from "./tasks.server";
import { verifyInitData } from "./telegram.server";
import { configureTelegramBot } from "./admin-telegram.server";
import { auth, settingsPatch, taskInput } from "./admin-inputs";
export const checkAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    try {
      const v = await requireAdmin(data.initData);
      return { is_admin: true, telegram_id: v.id };
    } catch {
      return { is_admin: false, telegram_id: 0 };
    }
  });

export const adminDashboard = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const [stats, settings] = await Promise.all([adminStats(), getSettings(true)]);
    return { stats, settings };
  });

export const adminConnectTelegramBot = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => configureTelegramBot(data.initData));

export const adminUpdateSettings = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string(), patch: settingsPatch }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    // Save what the database supports. If a column has not been created yet
    // (database update not run), skip just that field instead of failing the
    // whole save, and tell the admin which fields were skipped.
    const patch: Record<string, unknown> = { ...data.patch, ai_admin_autonomous: false };
    const missing_columns: string[] = [];
    for (let attempt = 0; attempt < 20; attempt++) {
      if (!Object.keys(patch).length) break;
      const { error } = await supabaseAdmin
        .from("app_settings")
        .update(patch as never)
        .eq("id", true);
      if (!error) break;
      const col =
        /'([a-z0-9_]+)' column/i.exec(error.message ?? "")?.[1] ??
        /column "?([a-z0-9_]+)"? .*does not exist/i.exec(error.message ?? "")?.[1];
      if ((error.code === "PGRST204" || error.code === "42703") && col && col in patch) {
        delete patch[col];
        missing_columns.push(col);
        continue;
      }
      throw new Error(error.message);
    }
    invalidateSettings();
    return { settings: await getSettings(true), missing_columns };
  });

// ---------- AD DASHBOARD (Fofo Gemstone style) ----------
export const adminAdStats = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const day = new Date(Date.now() - 86400000).toISOString();
    const { data: todayRows, error } = await supabaseAdmin
      .from("ad_views")
      .select("profile_id, ad_type, block_id, reward_coins")
      .gte("created_at", day)
      .limit(50000);
    if (error) throw new Error(error.message);
    const keys = ["adsgram", "monetag", "adsgalaxy"] as const;
    const names: Record<string, string> = {
      adsgram: "AdsGram",
      monetag: "Monetag",
      adsgalaxy: "AdsGalaxy",
      other: "Older / unattributed",
    };
    const allTime = await Promise.all(
      keys.map((k) =>
        supabaseAdmin
          .from("ad_views")
          .select("id", { count: "exact", head: true })
          .eq("block_id", k),
      ),
    );
    const allTimeTotal = await supabaseAdmin
      .from("ad_views")
      .select("id", { count: "exact", head: true });
    const rows = (todayRows ?? []) as Array<{
      profile_id: string;
      ad_type: string;
      block_id: string | null;
      reward_coins: number | null;
    }>;
    const bucket = (r: { block_id: string | null }) =>
      (keys as readonly string[]).includes(r.block_id ?? "") ? r.block_id! : "other";
    const networks = [...keys, "other"]
      .map((key, i) => {
        const mine = rows.filter((r) => bucket(r) === key);
        return {
          key,
          name: names[key],
          today_total: mine.length,
          today_game: mine.filter((r) => r.ad_type === "game_ad").length,
          today_watch_earn: mine.filter((r) => r.ad_type !== "game_ad").length,
          today_credited: mine.filter((r) => Number(r.reward_coins ?? 0) > 0).length,
          coins_paid_today: mine.reduce((n, r) => n + Number(r.reward_coins ?? 0), 0),
          all_time: i < keys.length ? (allTime[i].count ?? 0) : null,
        };
      })
      .filter((n) => n.key !== "other" || n.today_total > 0);
    const byUser = new Map<string, { count: number; coins: number }>();
    for (const r of rows) {
      const u = byUser.get(r.profile_id) ?? { count: 0, coins: 0 };
      u.count += 1;
      u.coins += Number(r.reward_coins ?? 0);
      byUser.set(r.profile_id, u);
    }
    const top = [...byUser.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 10);
    let profiles: any[] = [];
    if (top.length) {
      const { data: p } = await supabaseAdmin
        .from("profiles")
        .select("id, telegram_id, username, first_name")
        .in(
          "id",
          top.map(([id]) => id),
        );
      profiles = p ?? [];
    }
    return {
      networks,
      totals: {
        today: rows.length,
        gameToday: rows.filter((r) => r.ad_type === "game_ad").length,
        creditedToday: rows.filter((r) => Number(r.reward_coins ?? 0) > 0).length,
        coinsToday: rows.reduce((n, r) => n + Number(r.reward_coins ?? 0), 0),
        allTime: allTimeTotal.count ?? 0,
      },
      topUsers: top.map(([id, v]) => {
        const p = profiles.find((x) => x.id === id);
        return {
          profileId: id,
          telegramId: p?.telegram_id ?? null,
          username: p?.username ?? null,
          firstName: p?.first_name ?? null,
          count: v.count,
          coins: v.coins,
        };
      }),
    };
  });

// ---------- TASKS ----------
export const adminListTasks = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: tasks, error } = await supabaseAdmin
      .from("tasks")
      .select("*")
      .order("sort_order")
      .order("created_at");
    if (error) throw new Error(error.message);
    return { tasks: tasks ?? [] };
  });

export const adminSaveTask = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string(), task: taskInput }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { id, ...fields } = data.task;
    fields.requires_ad = false;
    if (fields.requires_proof && fields.proof_type === "none")
      throw new Error("Choose a proof type.");
    if (id) {
      const { error } = await supabaseAdmin
        .from("tasks")
        .update(fields as never)
        .eq("id", id);
      if (error) throw error;
      return { id };
    }
    const { data: created, error } = await supabaseAdmin
      .from("tasks")
      .insert(fields as never)
      .select("id")
      .single();
    if (error) throw error;
    return { id: created.id as string };
  });

export const adminDeleteTask = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), task_id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    await supabaseAdmin.from("user_tasks").delete().eq("task_id", data.task_id);
    const { error } = await supabaseAdmin.from("tasks").delete().eq("id", data.task_id);
    if (error) throw error;
    return { ok: true };
  });

// ---------- PROOF REVIEW ----------
export const adminListSubmissions = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        status: z.enum(["pending", "approved", "rejected"]).default("pending"),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: rows, error } = await supabaseAdmin
      .from("user_tasks")
      .select(
        "*, tasks(title, reward, proof_instructions), profiles(username, first_name, telegram_id, photo_url)",
      )
      .eq("status", data.status)
      .order("completed_at", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    const submissions = await Promise.all(
      (rows ?? []).map(async (r: any) => ({
        ...r,
        proof_signed_url: await signProof(r.proof_url),
      })),
    );
    return { submissions };
  });

export const adminReviewSubmission = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        submission_id: z.string().uuid(),
        approve: z.boolean(),
        note: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: result, error } = await supabaseAdmin.rpc("admin_review_proof", {
      p_submission: data.submission_id,
      p_approve: data.approve,
      p_note: data.note ?? null,
    });
    if (error) throw new Error(error.message);
    return result as { ok: boolean; status: string };
  });

// ---------- USERS ----------
export const adminListUsers = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), search: z.string().max(60).optional() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    let q = supabaseAdmin
      .from("profiles")
      .select(
        "id, telegram_id, username, first_name, photo_url, coins, total_earned, level, referrals_count, created_at",
      )
      .order("total_earned", { ascending: false })
      .limit(50);
    const s = data.search?.trim();
    if (s) {
      q = /^\d+$/.test(s) ? q.eq("telegram_id", Number(s)) : q.ilike("username", `%${s}%`);
    }
    const { data: users, error } = await q;
    if (error) throw new Error(error.message);
    return { users: users ?? [] };
  });

export const adminAdjustCoins = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        profile_id: z.string().uuid(),
        delta: z.number().int().min(-1000000000).max(1000000000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: result, error } = await supabaseAdmin.rpc("admin_adjust_balance", {
      p_profile: data.profile_id,
      p_delta: data.delta,
    });
    if (error) throw new Error(error.message);
    return result as { coins: number; total_earned: number };
  });

// ---------- WITHDRAWALS ----------
export const adminListWithdrawals = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: rows, error } = await supabaseAdmin
      .from("withdrawals")
      .select("*, profiles(username, first_name, telegram_id)")
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    return { withdrawals: rows ?? [] };
  });

export const adminSetWithdrawalStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        withdrawal_id: z.string().uuid(),
        status: z.enum(["pending", "paid", "rejected"]),
        note: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: result, error } = await supabaseAdmin.rpc("admin_resolve_payout", {
      p_withdrawal: data.withdrawal_id,
      p_status: data.status,
      p_note: data.note ?? null,
    });
    if (error) throw new Error(error.message);
    return result as { ok: boolean; status: string };
  });

// ---------- ADMIN TEAM ----------
export const adminListAdmins = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => auth.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { data: rows, error } = await supabaseAdmin
      .from("admins")
      .select("*")
      .order("created_at");
    if (error) throw new Error(error.message);
    return { admins: rows ?? [] };
  });

export const adminAddAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        telegram_id: z.number().int().positive(),
        note: z.string().max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { error } = await supabaseAdmin
      .from("admins")
      .insert({ telegram_id: data.telegram_id, note: data.note ?? null } as never);
    if (error) throw new Error("Could not add admin (maybe already exists).");
    return { ok: true };
  });

export const adminRemoveAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), telegram_id: z.number().int().positive() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    const me = await requireAdmin(data.initData);
    if (me.id === data.telegram_id) throw new Error("You cannot remove yourself.");
    const { error } = await supabaseAdmin
      .from("admins")
      .delete()
      .eq("telegram_id", data.telegram_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
