// Server-only registry of every action the AI admin (and the console) can run.
// Each action is a plain async function so both the chat loop and the manual
// confirmation flow execute exactly the same code path.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import { validateAction, normalizeTask } from "./ai-admin-validation";
import { getSettings, invalidateSettings } from "./settings.server";

const supabaseAdmin = _admin as any;

export type ActionResult = Record<string, unknown>;

type Action = {
  /** Destructive actions need explicit confirmation unless autonomous mode is on. */
  destructive: boolean;
  description: string;
  parameters: Record<string, unknown>;
  run: (args: any) => Promise<ActionResult>;
};

async function profileByRef(ref: string) {
  const isNumeric = /^\d+$/.test(ref.trim());
  const isUuid = /^[0-9a-f-]{36}$/i.test(ref.trim());
  let q = supabaseAdmin.from("profiles").select("*").limit(1);
  if (isUuid) q = q.eq("id", ref.trim());
  else if (isNumeric) q = q.eq("telegram_id", Number(ref.trim()));
  else q = q.ilike("username", `%${ref.trim().replace(/^@/, "")}%`);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  const row = (data ?? [])[0];
  if (!row) throw new Error(`No player matched "${ref}".`);
  return row;
}

export const ACTIONS: Record<string, Action> = {
  get_stats: {
    destructive: false,
    description: "Read live app statistics: players, new players in 24h, ads watched, coins issued, pending proofs and payouts.",
    parameters: {},
    run: async () => {
      const day = new Date(Date.now() - 86400000).toISOString();
      const [users, users24, ads24, proofs, payouts, coinRows] = await Promise.all([
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
        supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", day),
        supabaseAdmin.from("ad_views").select("id", { count: "exact", head: true }).gte("created_at", day),
        supabaseAdmin.from("user_tasks").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabaseAdmin.from("withdrawals").select("id", { count: "exact", head: true }).eq("status", "pending"),
        supabaseAdmin.from("profiles").select("coins").limit(5000),
      ]);
      return {
        users: users.count ?? 0,
        new_users_24h: users24.count ?? 0,
        ads_24h: ads24.count ?? 0,
        pending_proofs: proofs.count ?? 0,
        pending_withdrawals: payouts.count ?? 0,
        total_coins: (coinRows.data ?? []).reduce((s: number, r: any) => s + Number(r.coins ?? 0), 0),
      };
    },
  },

  get_settings: {
    destructive: false,
    description: "Read every app setting (ads, cooldowns, economy, withdrawals, maintenance).",
    parameters: {},
    run: async () => ({ settings: await getSettings(true) }),
  },

  update_settings: {
    destructive: true,
    description: "Change one or more app settings. Pass only the keys you want to change.",
    parameters: {
      patch: { type: "object", description: "Object of setting keys to new values, e.g. { ad_coin_reward: 800, ads_enabled: true }" },
    },
    run: async ({ patch }: { patch: Record<string, unknown> }) => {
      const allowed = Object.keys(await getSettings(true));
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(patch ?? {})) {
        if (allowed.includes(k) && k !== "id" && k !== "updated_at") clean[k] = v;
      }
      if (!Object.keys(clean).length) throw new Error("No valid setting keys supplied.");
      const { error } = await supabaseAdmin.from("app_settings").update(clean as never).eq("id", true);
      if (error) throw new Error(error.message);
      invalidateSettings();
      return { updated: clean };
    },
  },

  find_players: {
    destructive: false,
    description: "Search players by username, Telegram ID, or list the top earners when no search is given.",
    parameters: { search: { type: "string", description: "Username or Telegram ID (optional)" }, limit: { type: "number" } },
    run: async ({ search, limit }: { search?: string; limit?: number }) => {
      let q = supabaseAdmin
        .from("profiles")
        .select("id, telegram_id, username, first_name, coins, total_earned, level, tap_power, energy_max, referrals_count, created_at")
        .order("total_earned", { ascending: false })
        .limit(Math.min(50, Math.max(1, Number(limit) || 20)));
      const s = search?.trim();
      if (s) q = /^\d+$/.test(s) ? q.eq("telegram_id", Number(s)) : q.ilike("username", `%${s.replace(/^@/, "")}%`);
      const { data, error } = await q;
  if (error) throw new Error(error.message);
      return { players: data ?? [] };
    },
  },

  adjust_coins: {
    destructive: true,
    description: "Add or remove coins from a player. Use a negative amount to remove.",
    parameters: {
      player: { type: "string", description: "Username, Telegram ID or profile id" },
      amount: { type: "number", description: "Coins to add (negative removes)" },
    },
    run: async ({ player, amount }: { player: string; amount: number }) => {
      const p = await profileByRef(player);
      const { data, error } = await supabaseAdmin.rpc("admin_adjust_balance", { p_profile: p.id, p_delta: amount });
      if (error) throw new Error(error.message);
      return { player: p.username ?? p.telegram_id, ...data, changed_by: amount };
    },
  },

  update_player: {
    destructive: true,
    description: "Change a player's game stats: tap_power, energy_max, energy, level, daily_streak, referrals_count, username, first_name.",
    parameters: {
      player: { type: "string" },
      fields: { type: "object", description: "e.g. { tap_power: 5, level: 12 }" },
    },
    run: async ({ player, fields }: { player: string; fields: Record<string, unknown> }) => {
      const p = await profileByRef(player);
      const allow = ["tap_power", "energy_max", "energy", "energy_regen", "level", "daily_streak", "username", "first_name", "photo_url", "ton_wallet"];
      const clean: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fields ?? {})) if (allow.includes(k)) clean[k] = v;
      if (!Object.keys(clean).length) throw new Error("No editable fields supplied.");
      const { error } = await supabaseAdmin.from("profiles").update(clean as never).eq("id", p.id);
      if (error) throw new Error(error.message);
      return { player: p.username ?? p.telegram_id, updated: clean };
    },
  },

  create_player: {
    destructive: true,
    description: "Create a player for a real Telegram user ID supplied by the owner. Never invent IDs or fake activity.",
    parameters: { telegram_id: { type: "number" }, name: { type: "string" }, coins: { type: "number" } },
    run: async ({ telegram_id, name, coins }: { telegram_id: number; name: string; coins: number }) => {
      const { data, error } = await supabaseAdmin.from("profiles").insert({ telegram_id, first_name: name, coins, total_earned: coins } as never).select("id, telegram_id, first_name, coins").single();
      if (error) throw new Error(error.message);
      return { created: data };
    },
  },

  list_tasks: {
    destructive: false,
    description: "List every quest/task with its rules and completion counts.",
    parameters: {},
    run: async () => {
      const { data } = await supabaseAdmin.from("tasks").select("*").order("sort_order");
      return { tasks: data ?? [] };
    },
  },

  save_task: {
    destructive: true,
    description: "Create or update a quest. Include id to update. Fields: slug, title, description, task_type, target_url, reward, active, sort_order, frequency (once|daily|repeatable), cooldown_minutes, max_completions_per_user, max_total_completions, requires_proof, proof_type (none|screenshot|text|both), proof_instructions, auto_approve, icon.",
    parameters: { task: { type: "object" } },
    run: async ({ task }: { task: Record<string, unknown> }) => {
      const t = normalizeTask(task);
      if (!t.title) throw new Error("Task needs a title.");
      if (!t.slug) t.slug = String(t.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50);
      if (t.reward === undefined) t.reward = 1000;
      
      const { id, ...fields } = t;
      if (id) {
        const { error } = await supabaseAdmin.from("tasks").update(fields as never).eq("id", id);
        if (error) throw new Error(error.message);
        return { updated: id, title: fields.title };
      }
      const { data, error } = await supabaseAdmin.from("tasks").insert(fields as never).select("id, title").single();
      if (error) throw new Error(error.message);
      return { created: data };
    },
  },

  delete_task: {
    destructive: true,
    description: "Delete a quest and its submissions.",
    parameters: { task_id: { type: "string" } },
    run: async ({ task_id }: { task_id: string }) => {
      await supabaseAdmin.from("user_tasks").delete().eq("task_id", task_id);
      const { error } = await supabaseAdmin.from("tasks").delete().eq("id", task_id);
      if (error) throw new Error(error.message);
      return { deleted: task_id };
    },
  },

  list_submissions: {
    destructive: false,
    description: "List task proof submissions by status (pending, approved, rejected).",
    parameters: { status: { type: "string" } },
    run: async ({ status }: { status?: string }) => {
      const { data } = await supabaseAdmin
        .from("user_tasks")
        .select("id, status, proof_text, completed_at, tasks(title, reward), profiles(username, telegram_id)")
        .eq("status", status ?? "pending")
        .order("completed_at", { ascending: false })
        .limit(40);
      return { submissions: data ?? [] };
    },
  },

  review_submission: {
    destructive: true,
    description: "Approve or reject a task proof submission (approving pays the reward).",
    parameters: { submission_id: { type: "string" }, approve: { type: "boolean" }, note: { type: "string" } },
    run: async ({ submission_id, approve, note }: { submission_id: string; approve: boolean; note?: string }) => {
      const { data, error } = await supabaseAdmin.rpc("admin_review_proof", { p_submission: submission_id, p_approve: approve, p_note: note ?? null });
      if (error) throw new Error(error.message);
      return data;
    },
  },

  list_withdrawals: {
    destructive: false,
    description: "List withdrawal requests with player and status.",
    parameters: { status: { type: "string" } },
    run: async ({ status }: { status?: string }) => {
      let q = supabaseAdmin
        .from("withdrawals")
        .select("id, method, stars_amount, ton_amount, coins_spent, status, created_at, profiles(username, telegram_id)")
        .order("created_at", { ascending: false })
        .limit(40);
      if (status) q = q.eq("status", status);
      const { data, error } = await q;
  if (error) throw new Error(error.message);
      return { withdrawals: data ?? [] };
    },
  },

  set_withdrawal_status: {
    destructive: true,
    description: "Mark a withdrawal as paid or rejected (rejecting refunds the coins).",
    parameters: { withdrawal_id: { type: "string" }, status: { type: "string" }, note: { type: "string" } },
    run: async ({ withdrawal_id, status, note }: { withdrawal_id: string; status: string; note?: string }) => {
      const { data, error } = await supabaseAdmin.rpc("admin_resolve_payout", { p_withdrawal: withdrawal_id, p_status: status, p_note: note ?? null });
      if (error) throw new Error(error.message);
      return data;
    },
  },

  list_admins: {
    destructive: false,
    description: "List admin Telegram IDs.",
    parameters: {},
    run: async () => {
      const { data } = await supabaseAdmin.from("admins").select("*").order("created_at");
      return { admins: data ?? [] };
    },
  },

  add_admin: {
    destructive: true,
    description: "Grant God Mode access to a Telegram ID.",
    parameters: { telegram_id: { type: "number" }, note: { type: "string" } },
    run: async ({ telegram_id, note }: any) => {
      const { error } = await supabaseAdmin
        .from("admins")
        .insert({ telegram_id: Math.trunc(Number(telegram_id)), note: note ?? null } as never);
      if (error) throw new Error("Could not add admin (it may already exist).");
      return { telegram_id };
    },
  },

  remove_admin: {
    destructive: true,
    description: "Remove God Mode access from a Telegram ID.",
    parameters: { telegram_id: { type: "number" } },
    run: async ({ telegram_id }: any) => {
      const { error } = await supabaseAdmin.from("admins").delete().eq("telegram_id", Math.trunc(Number(telegram_id)));
      if (error) throw new Error(error.message);
      return { removed: telegram_id };
    },
  },
};

export function actionSpecs() {
  return Object.entries(ACTIONS).map(([name, a]) => ({
    type: "function" as const,
    function: {
      name,
      description: `${a.description}${a.destructive ? " (changes data)" : ""}`,
      parameters: {
        type: "object",
        properties: a.parameters,
      },
    },
  }));
}

export async function runAction(name: string, args: unknown, adminId?: number): Promise<ActionResult> {
  const action = ACTIONS[name];
  if (!action) throw new Error(`Unknown action "${name}".`);
  return action.run(validateAction(name, args ?? {}, adminId));
}
