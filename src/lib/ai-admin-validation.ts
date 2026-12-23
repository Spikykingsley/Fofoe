import { z } from "zod";
import { settingsPatch, taskInput } from "./admin-inputs";

const player = z.string().trim().min(1).max(100);
const object = z.record(z.string(), z.unknown());
const schemas: Record<string, z.ZodType> = {
  get_stats: z.object({}), get_settings: z.object({}), list_tasks: z.object({}), list_admins: z.object({}),
  find_players: z.object({ search: z.string().max(100).optional(), limit: z.number().int().min(1).max(50).optional() }),
  update_settings: z.object({ patch: settingsPatch }),
  adjust_coins: z.object({ player, amount: z.number().int().min(-1_000_000_000).max(1_000_000_000).refine((n) => n !== 0) }),
  update_player: z.object({ player, fields: z.object({
    tap_power: z.number().int().min(1).max(1000).optional(),
    energy_max: z.number().int().min(1).max(1_000_000).optional(),
    energy: z.number().int().min(0).max(1_000_000).optional(),
    energy_regen: z.number().int().min(1).max(100).optional(),
    level: z.number().int().min(1).max(1_000_000).optional(),
    daily_streak: z.number().int().min(0).max(365).optional(),
    username: z.string().max(64).nullable().optional(), first_name: z.string().max(100).optional(),
  }).strict() }),
  create_player: z.object({ telegram_id: z.number().int().positive().safe(), name: z.string().min(1).max(100), coins: z.number().int().min(0).max(1_000_000_000).default(0) }),
  save_task: z.object({ task: object }),
  delete_task: z.object({ task_id: z.string().uuid() }),
  list_submissions: z.object({ status: z.enum(["pending", "approved", "rejected"]).optional() }),
  review_submission: z.object({ submission_id: z.string().uuid(), approve: z.boolean(), note: z.string().max(300).optional() }),
  list_withdrawals: z.object({ status: z.enum(["pending", "paid", "rejected"]).optional() }),
  set_withdrawal_status: z.object({ withdrawal_id: z.string().uuid(), status: z.enum(["paid", "rejected"]), note: z.string().max(300).optional() }),
  add_admin: z.object({ telegram_id: z.number().int().positive().safe(), note: z.string().max(120).optional() }),
  remove_admin: z.object({ telegram_id: z.number().int().positive().safe() }),
  generate_image: z.object({ prompt: z.string().trim().min(1).max(4000) }),
};

export function validateAction(name: string, args: unknown, adminId?: number): Record<string, unknown> {
  const schema = schemas[name];
  if (!schema) throw new Error(`Unsupported action: ${name}`);
  const parsed = schema.parse(args) as Record<string, unknown>;
  if (name === "remove_admin" && parsed.telegram_id === adminId) throw new Error("You cannot remove yourself.");
  if (name === "update_settings") {
    parsed.patch = { ...(parsed.patch as Record<string, unknown>), auto_interstitial_enabled: false, ad_on_tap_enabled: false, ad_on_task_enabled: false, ad_on_boost_enabled: false, ad_on_checkin_enabled: false, ai_admin_autonomous: false };
  }
  return parsed;
}

export function normalizeTask(task: Record<string, unknown>) {
  return taskInput.parse({
    slug: String(task.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50),
    description: null, task_type: "social", target_url: null, reward: 1000, active: true, sort_order: 0,
    frequency: "once", cooldown_minutes: 0, max_completions_per_user: 1, max_total_completions: 0,
    requires_proof: false, proof_type: "none", auto_approve: true, ...task, requires_ad: false,
  });
}
