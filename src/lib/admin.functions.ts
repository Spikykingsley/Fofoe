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
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), patch: settingsPatch }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { error } = await supabaseAdmin
      .from("app_settings")
      .update({ ...data.patch, auto_interstitial_enabled: false, ad_on_tap_enabled: false, ad_on_task_enabled: false, ad_on_boost_enabled: false, ad_on_checkin_enabled: false, ai_admin_autonomous: false } as never)
      .eq("id", true);
    if (error) throw error;
    invalidateSettings();
    return { settings: await getSettings(true) };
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
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), task: taskInput }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin: client } = await import("@/integrations/supabase/client.server");
    const supabaseAdmin = client as any;
    await requireAdmin(data.initData);
    const { id, ...fields } = data.task;
    fields.requires_ad = false;
    if (fields.requires_proof && fields.proof_type === "none") throw new Error("Choose a proof type.");
    if (id) {
      const { error } = await supabaseAdmin.from("tasks").update(fields as never).eq("id", id);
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
      .select("*, tasks(title, reward, proof_instructions), profiles(username, first_name, telegram_id, photo_url)")
      .eq("status", data.status)
      .order("completed_at", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    const submissions = await Promise.all(
      (rows ?? []).map(async (r: any) => ({ ...r, proof_signed_url: await signProof(r.proof_url) })),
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
    const { data: result, error } = await supabaseAdmin.rpc("admin_review_proof", { p_submission: data.submission_id, p_approve: data.approve, p_note: data.note ?? null });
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
      .select("id, telegram_id, username, first_name, photo_url, coins, total_earned, level, referrals_count, created_at")
      .order("total_earned", { ascending: false })
      .limit(50);
    const s = data.search?.trim();
    if (s) {
      q = /^\d+$/.test(s)
        ? q.eq("telegram_id", Number(s))
        : q.ilike("username", `%${s}%`);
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
    const { data: result, error } = await supabaseAdmin.rpc("admin_adjust_balance", { p_profile: data.profile_id, p_delta: data.delta });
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
    const { data: result, error } = await supabaseAdmin.rpc("admin_resolve_payout", { p_withdrawal: data.withdrawal_id, p_status: data.status, p_note: data.note ?? null });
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
    const { error } = await supabaseAdmin.from("admins").delete().eq("telegram_id", data.telegram_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
