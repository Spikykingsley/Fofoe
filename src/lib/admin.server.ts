// Server-only admin helpers.
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import { verifyInitData } from "./telegram.server";
import { isAdminTelegramId } from "./settings.server";

const supabaseAdmin = _admin as any;

export async function requireAdmin(initData: string) {
  if (initData.startsWith("dev:")) throw new Error("Open God Mode from your Telegram bot. Preview guest accounts cannot administer the app.");
  const verified = verifyInitData(initData);
  const ok = await isAdminTelegramId(verified.user.id);
  if (!ok) throw new Error("Not authorized. Admin access only.");
  return verified.user;
}

export async function adminStats() {
  const day = new Date(Date.now() - 86400000).toISOString();
  const [users, users24, ads24, pending, withdrawals, coins] = await Promise.all([
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
    supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", day),
    supabaseAdmin.from("ad_views").select("id", { count: "exact", head: true }).gte("created_at", day),
    supabaseAdmin.from("user_tasks").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabaseAdmin.from("withdrawals").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabaseAdmin.from("profiles").select("coins").limit(5000),
  ]);
  for (const result of [users, users24, ads24, pending, withdrawals, coins]) { if (result.error) throw new Error(result.error.message); }
  return {
    users: users.count ?? 0,
    new_users_24h: users24.count ?? 0,
    ads_24h: ads24.count ?? 0,
    pending_proofs: pending.count ?? 0,
    pending_withdrawals: withdrawals.count ?? 0,
    total_coins: ((coins.data ?? []) as any[]).reduce((s, r) => s + Number(r.coins ?? 0), 0),
  };
}
