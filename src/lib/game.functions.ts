import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import {
  upsertProfile,
  computeEnergy,
  DAILY_REWARDS,
  STARS_RATE,
  MIN_WITHDRAWAL_STARS,
  AD_COIN_REWARD,
  WITHDRAWALS_ENABLED,
  type ProfileRow,
} from "./game.server";
import { supabaseAdmin as _admin } from "@/integrations/supabase/client.server";
import { getSettings } from "./settings.server";
import { isAdminTelegramId } from "./settings.server";
import { evaluateTask, uploadProof } from "./tasks.server";
const supabaseAdmin = _admin as any;

const initDataInput = z.object({ initData: z.string().min(1) });

async function loadProfile(initData: string) {
  const verified = verifyInitData(initData);
  const profile = await upsertProfile(verified.user, verified.start_param);
  return { verified, profile };
}

function shapeProfile(p: ProfileRow) {
  return {
    id: p.id,
    telegram_id: p.telegram_id,
    username: p.username,
    first_name: p.first_name,
    photo_url: p.photo_url,
    coins: p.coins,
    total_earned: p.total_earned,
    energy: computeEnergy(p),
    energy_max: p.energy_max,
    energy_regen: p.energy_regen,
    tap_power: p.tap_power,
    level: p.level,
    referrals_count: p.referrals_count,
    daily_streak: p.daily_streak,
    last_checkin_date: p.last_checkin_date,
    ton_wallet: (p as any).ton_wallet ?? null,
  };
}

export const authenticateUser = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    return { profile: shapeProfile(profile) };
  });

export const getProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    return { profile: shapeProfile(profile) };
  });

// Tap: batch-flush from client. Client accumulates optimistic taps, sends count.
export const tap = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ initData: z.string(), taps: z.number().int().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const currentEnergy = computeEnergy(profile);
    const cost = profile.tap_power; // 1 energy per tap unit
    const affordableTaps = Math.min(data.taps, Math.floor(currentEnergy / cost));
    if (affordableTaps <= 0) {
      return { profile: shapeProfile(profile), taps_applied: 0 };
    }
    const energySpent = affordableTaps * cost;
    const coinsEarned = affordableTaps * profile.tap_power;
    const newEnergy = currentEnergy - energySpent;

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins + coinsEarned,
        total_earned: profile.total_earned + coinsEarned,
        energy: newEnergy,
        energy_updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return {
      profile: shapeProfile(updated as ProfileRow),
      taps_applied: affordableTaps,
      coins_earned: coinsEarned,
    };
  });

// Claim rewarded-ad coins. AdsGram SDK confirms client-side; server enforces cooldown.
export const claimAdReward = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        ad_type: z.enum(["coin_reward", "energy_refill", "daily_double"]),
        network: z.enum(["adsgram", "monetag", "adsgalaxy"]).optional(),
        placement: z.enum(["watch_earn", "tasks"]).default("watch_earn"),
        task_ad_slot: z.number().int().min(1).max(4).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    if (!settings.ads_enabled) throw new Error("Ads are currently disabled.");
    if (data.placement === "tasks" && settings.ad_placements?.tasks === false) throw new Error("Task adverts are currently disabled.");
    if (data.placement === "watch_earn" && settings.ad_placements?.watch_earn === false) throw new Error("Watch & Earn adverts are currently disabled.");
    if (data.placement === "watch_earn" && settings.ad_placements?.watch_earn === false)
      throw new Error("Watch & Earn adverts are currently disabled.");
    if (data.network && settings.ad_providers?.[data.network] === false)
      throw new Error("This ad provider is currently disabled.");
    const taskCard =
      data.placement === "tasks"
        ? settings.task_ad_cards?.find((item) => item.slot === data.task_ad_slot)
        : undefined;
    if (data.placement === "tasks") {
      if (!taskCard?.enabled)
        throw new Error("This task ad card is not active. Refresh the Tasks page.");
      if (data.network && data.network !== taskCard.network && taskCard.fallback_enabled !== true)
        throw new Error("This ad network is not allowed for this card.");
    }
    // Home page cards: Bonus coins (coin_reward) and Full energy (energy_refill).
    const homeCard =
      data.placement === "watch_earn"
        ? data.ad_type === "energy_refill"
          ? settings.home_ad_cards?.refill
          : data.ad_type === "coin_reward"
            ? settings.home_ad_cards?.bonus
            : undefined
        : undefined;
    if (homeCard && (!homeCard.enabled || settings.ad_placements?.home === false))
      throw new Error(`${homeCard.title} is currently turned off.`);
    // Task adverts are stored separately so they never use up the home card limits.
    const storedType = data.placement === "tasks" ? `task_ad_${data.task_ad_slot}` : data.ad_type;
    if (data.ad_type === "energy_refill" && settings.refill_ad_enabled === false)
      throw new Error("Watch Ads to Refill is currently disabled.");

    // Admin-configurable cooldown per ad placement
    const cooldownSeconds =
      data.placement === "tasks"
        ? settings.task_ad_cooldown_seconds
        : data.ad_type === "energy_refill"
          ? settings.tap_ad_cooldown_seconds
          : settings.ad_cooldown_seconds;

    const { data: recent } = await supabaseAdmin
      .from("ad_views")
      .select("created_at")
      .eq("profile_id", profile.id)
      .eq("ad_type", storedType)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (recent) {
      const waitMs = cooldownSeconds * 1000 - (Date.now() - new Date(recent.created_at).getTime());
      if (waitMs > 0) {
        throw new Error(`Next ad available in ${Math.ceil(waitMs / 1000)}s.`);
      }
    }

    // Each task card has its own 24-hour watch limit.
    if (taskCard && Number(taskCard.daily_limit ?? 10) > 0) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { count } = await supabaseAdmin
        .from("ad_views")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .eq("ad_type", storedType)
        .gte("created_at", since);
      const taskDailyLimit = Number(taskCard.daily_limit ?? 10);
      if ((count ?? 0) >= taskDailyLimit)
        throw new Error(`You've watched all ${taskDailyLimit} ${taskCard.name} ads for today.`);
    }

    // Daily ad cap
    if (settings.daily_ad_limit > 0) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { count } = await supabaseAdmin
        .from("ad_views")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .gte("created_at", since);
      if ((count ?? 0) >= settings.daily_ad_limit) {
        throw new Error("Daily ad limit reached. Come back tomorrow.");
      }
    }

    // Per-card daily limit (Bonus coins card)
    if (homeCard && data.ad_type === "coin_reward" && homeCard.daily_limit > 0) {
      const { count } = await supabaseAdmin
        .from("ad_views")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .eq("ad_type", "coin_reward")
        .gte("created_at", new Date(Date.now() - 86400000).toISOString());
      if ((count ?? 0) >= homeCard.daily_limit)
        throw new Error(
          `You've watched all ${homeCard.daily_limit} ${homeCard.title} ads for today.`,
        );
    }

    let refillCount = 0;
    if (data.ad_type === "energy_refill") {
      const { count } = await supabaseAdmin
        .from("ad_views")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .eq("ad_type", "energy_refill")
        .gte("created_at", new Date(Date.now() - 86400000).toISOString());
      refillCount = count ?? 0;
      const refillLimit = refillDailyLimit(settings);
      if (refillLimit > 0 && refillCount >= refillLimit)
        throw new Error(`You've used all ${refillLimit} energy refills for today.`);
      const refillUnit = Number(settings.refill_amount || profile.energy_max);
      if (settings.refill_daily_max > 0 && refillCount * refillUnit >= settings.refill_daily_max)
        throw new Error("Daily refill maximum reached.");
    }
    let update: Record<string, any> = {};
    let rewardCoins = 0;

    if (data.ad_type === "coin_reward") {
      // Always the amount shown on the card, whichever network served the ad.
      rewardCoins = taskCard ? Number(taskCard.reward_coins ?? 500) : Number(settings.ad_coin_reward);
      update = {
        coins: profile.coins + rewardCoins,
        total_earned: profile.total_earned + rewardCoins,
      };
    } else if (data.ad_type === "energy_refill") {
      const refillUnit = Number(settings.refill_amount || profile.energy_max);
      const remainingDaily =
        settings.refill_daily_max > 0
          ? Math.max(0, Number(settings.refill_daily_max) - refillCount * refillUnit)
          : refillUnit;
      update = {
        energy: Math.min(
          profile.energy_max,
          computeEnergy(profile) + Math.min(refillUnit, remainingDaily),
        ),
        energy_updated_at: new Date().toISOString(),
      };
    }

    await supabaseAdmin.from("ad_views").insert({
      profile_id: profile.id,
      ad_type: storedType,
      reward_coins: rewardCoins,
      block_id: data.network ?? null,
    });

    if (Object.keys(update).length) {
      const { data: updated, error } = await supabaseAdmin
        .from("profiles")
        .update(update as never)
        .eq("id", profile.id)
        .select("*")
        .single();
      if (error) throw error;
      return { profile: shapeProfile(updated as ProfileRow), reward: rewardCoins };
    }
    return { profile: shapeProfile(profile), reward: rewardCoins };
  });

/** Refill card limit: the card's own number, else the older "daily uses" setting. */
function refillDailyLimit(settings: Awaited<ReturnType<typeof getSettings>>) {
  const card = Number(settings.home_ad_cards?.refill?.daily_limit ?? 0);
  return card > 0 ? card : Number(settings.refill_daily_uses ?? 0);
}

/** How many Bonus / Refill ads this player has left today, and any cooldown. */
export const getHomeAdStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ initData: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    const since = new Date(Date.now() - 86400000).toISOString();
    const { data: rows } = await supabaseAdmin
      .from("ad_views")
      .select("ad_type, created_at")
      .eq("profile_id", profile.id)
      .in("ad_type", ["coin_reward", "energy_refill"])
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(1000);
    const list = (rows ?? []) as { ad_type: string; created_at: string }[];
    const one = (type: "coin_reward" | "energy_refill", limit: number, cooldown: number) => {
      const mine = list.filter((r) => r.ad_type === type);
      const last = mine[0] ? new Date(mine[0].created_at).getTime() : 0;
      const wait = last
        ? Math.max(0, Math.ceil((cooldown * 1000 - (Date.now() - last)) / 1000))
        : 0;
      const oldest =
        mine.length && limit > 0 && mine.length >= limit
          ? mine[Math.min(mine.length, limit) - 1]
          : null;
      return {
        used: mine.length,
        limit,
        remaining: limit > 0 ? Math.max(0, limit - mine.length) : null,
        cooldown_seconds: wait,
        // When the limit is reached, the next ad unlocks 24h after the oldest counted one.
        resets_in_seconds: oldest
          ? Math.max(
              0,
              Math.ceil((new Date(oldest.created_at).getTime() + 86400000 - Date.now()) / 1000),
            )
          : 0,
      };
    };
    return {
      bonus: one(
        "coin_reward",
        Number(settings.home_ad_cards?.bonus?.daily_limit ?? 0),
        settings.ad_cooldown_seconds,
      ),
      refill: one("energy_refill", refillDailyLimit(settings), settings.tap_ad_cooldown_seconds),
    };
  });

// In-game ad break (Fofo Gemstone style): the game pauses, an ad plays, and
// the player is credited the network's "Coins per in-game ad". The admin's
// switches, daily limit, cooldown and minimum watch time are enforced here.
export const recordGameAdView = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        network: z.enum(["adsgram", "monetag", "adsgalaxy"]),
        duration_ms: z.number().int().min(0).max(3600000),
        game: z.enum(["reflex", "memory", "math", "dodge"]).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    if (!settings.ads_enabled || settings.game_ads_enabled === false)
      return {
        credited: false,
        reward: 0,
        reason: "Ads on games are turned off.",
        profile: shapeProfile(profile),
      };
    if (settings.ad_providers?.[data.network] === false)
      return {
        credited: false,
        reward: 0,
        reason: "This ad network is turned off.",
        profile: shapeProfile(profile),
      };
    const net = settings.ad_networks[data.network];
    if (data.duration_ms < Number(net.min_watch_seconds) * 1000) {
      return {
        credited: false,
        reward: 0,
        reason: `Watch at least ${net.min_watch_seconds}s for the ad to count.`,
        profile: shapeProfile(profile),
      };
    }
    const since = new Date(Date.now() - 86400000).toISOString();
    const [{ count: today }, { data: last }] = await Promise.all([
      supabaseAdmin
        .from("ad_views")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .eq("ad_type", "game_ad")
        .eq("block_id", data.network)
        .gte("created_at", since),
      supabaseAdmin
        .from("ad_views")
        .select("created_at")
        .eq("profile_id", profile.id)
        .eq("ad_type", "game_ad")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    let reward = Number(net.game_reward_coins);
    let reason: string | null = null;
    if (Number(net.daily_limit) > 0 && (today ?? 0) >= Number(net.daily_limit)) {
      reward = 0;
      reason = "Daily in-game ad reward limit reached.";
    }
    if (
      reward > 0 &&
      last &&
      Number(net.cooldown_seconds) > 0 &&
      Date.now() - new Date(last.created_at).getTime() < Number(net.cooldown_seconds) * 1000
    ) {
      reward = 0;
      reason = "Ad reward cooldown is still running.";
    }

    await supabaseAdmin.from("ad_views").insert({
      profile_id: profile.id,
      ad_type: "game_ad",
      reward_coins: reward,
      block_id: data.network,
    });
    if (reward <= 0) return { credited: false, reward: 0, reason, profile: shapeProfile(profile) };
    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins + reward,
        total_earned: profile.total_earned + reward,
      } as never)
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return { credited: true, reward, reason: null, profile: shapeProfile(updated as ProfileRow) };
  });

// Buy upgrades (spend coins for permanent stat increases)
const UPGRADE_COSTS = {
  tap_power: (current: number) => Math.floor(1000 * Math.pow(1.8, current - 1)),
  energy_max: (current: number) => Math.floor(2000 * Math.pow(1.7, current / 500 - 1)),
  energy_regen: (current: number) => Math.floor(5000 * Math.pow(2, current - 1)),
};

export const buyUpgrade = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        upgrade: z.enum(["tap_power", "energy_max", "energy_regen"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    let cost = 0;
    const patch: Record<string, any> = {};
    if (data.upgrade === "tap_power") {
      cost = UPGRADE_COSTS.tap_power(profile.tap_power);
      patch.tap_power = profile.tap_power + 1;
    } else if (data.upgrade === "energy_max") {
      cost = UPGRADE_COSTS.energy_max(profile.energy_max);
      patch.energy_max = profile.energy_max + 500;
    } else if (data.upgrade === "energy_regen") {
      cost = UPGRADE_COSTS.energy_regen(profile.energy_regen);
      patch.energy_regen = profile.energy_regen + 1;
    }
    if (profile.coins < cost) throw new Error("Not enough coins.");
    patch.coins = profile.coins - cost;
    patch.level = profile.level + 1;

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update(patch as never)
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return { profile: shapeProfile(updated as ProfileRow), cost };
  });

export const getUpgradeCosts = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    return {
      tap_power: {
        current: profile.tap_power,
        next_cost: UPGRADE_COSTS.tap_power(profile.tap_power),
      },
      energy_max: {
        current: profile.energy_max,
        next_cost: UPGRADE_COSTS.energy_max(profile.energy_max),
      },
      energy_regen: {
        current: profile.energy_regen,
        next_cost: UPGRADE_COSTS.energy_regen(profile.energy_regen),
      },
    };
  });

// Daily check-in
export const claimDailyCheckin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const today = new Date().toISOString().slice(0, 10);
    if (profile.last_checkin_date === today) {
      throw new Error("Already claimed today. Come back tomorrow.");
    }
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const nextStreak = profile.last_checkin_date === yesterday ? profile.daily_streak + 1 : 1;
    const dayIndex = (nextStreak - 1) % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[dayIndex];

    await supabaseAdmin.from("daily_checkins").insert({
      profile_id: profile.id,
      checkin_date: today,
      day_number: nextStreak,
      reward,
    });

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins + reward,
        total_earned: profile.total_earned + reward,
        daily_streak: nextStreak,
        last_checkin_date: today,
      })
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return {
      profile: shapeProfile(updated as ProfileRow),
      reward,
      day: nextStreak,
    };
  });

// Tasks
export const getTasks = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const [{ data: tasks }, { data: rows }] = await Promise.all([
      supabaseAdmin.from("tasks").select("*").eq("active", true).order("sort_order"),
      supabaseAdmin.from("user_tasks").select("*").eq("profile_id", profile.id),
    ]);
    return {
      tasks: (tasks ?? []).map((t: any) => {
        const state = evaluateTask(t, (rows ?? []) as any);
        return {
          ...t,
          ...state,
          completed: state.locked_reason === "Completed" || state.locked_reason === "Done today",
          available: state.locked_reason === null,
        };
      }),
    };
  });

export const completeTask = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        task_id: z.string().uuid(),
        proof_text: z.string().max(500).optional(),
        proof_image: z.string().max(6_000_000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const { data: task } = await supabaseAdmin
      .from("tasks")
      .select("*")
      .eq("id", data.task_id)
      .eq("active", true)
      .maybeSingle();
    if (!task) throw new Error("Task not found.");

    const { data: rows } = await supabaseAdmin
      .from("user_tasks")
      .select("*")
      .eq("profile_id", profile.id)
      .eq("task_id", task.id);
    const state = evaluateTask(task, (rows ?? []) as any);
    if (state.locked_reason) throw new Error(`${state.locked_reason}.`);

    if (task.task_type === "invite" && profile.referrals_count < 1) {
      throw new Error("Invite at least one friend first.");
    }

    // Proof requirements
    const needsImage =
      task.requires_proof && (task.proof_type === "screenshot" || task.proof_type === "both");
    const needsText =
      task.requires_proof && (task.proof_type === "text" || task.proof_type === "both");
    if (needsImage && !data.proof_image) throw new Error("A screenshot is required.");
    if (needsText && !data.proof_text?.trim()) throw new Error("Proof details are required.");

    const proofPath = data.proof_image ? await uploadProof(profile.id, data.proof_image) : null;
    const requiresReview = task.requires_proof && !task.auto_approve;

    await supabaseAdmin.from("user_tasks").insert({
      profile_id: profile.id,
      task_id: task.id,
      status: requiresReview ? "pending" : "approved",
      proof_url: proofPath,
      proof_text: data.proof_text?.trim() || null,
    } as never);

    if (requiresReview) {
      return { profile: shapeProfile(profile), reward: 0, pending: true };
    }

    await supabaseAdmin
      .from("tasks")
      .update({ total_completions: Number(task.total_completions ?? 0) + 1 } as never)
      .eq("id", task.id);

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins + Number(task.reward),
        total_earned: profile.total_earned + Number(task.reward),
      })
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return {
      profile: shapeProfile(updated as ProfileRow),
      reward: Number(task.reward),
      pending: false,
    };
  });

// Leaderboard (top 100)
export const getLeaderboard = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const { data: top } = await supabaseAdmin
      .from("profiles")
      .select("id, username, first_name, photo_url, coins, total_earned, level")
      .order("total_earned", { ascending: false })
      .limit(100);
    // Find caller rank via count(coins > mine)
    const { count: ahead } = await supabaseAdmin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .gt("total_earned", profile.total_earned);
    return {
      leaderboard: top ?? [],
      my_rank: (ahead ?? 0) + 1,
      my_id: profile.id,
    };
  });

// Referrals
export const getReferrals = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const { data: refs } = await supabaseAdmin
      .from("profiles")
      .select("id, username, first_name, photo_url, total_earned")
      .eq("referrer_id", profile.id)
      .order("total_earned", { ascending: false })
      .limit(50);
    return {
      referrals: refs ?? [],
      count: profile.referrals_count,
      profile_id: profile.id,
    };
  });

// Withdrawals
export const getWithdrawals = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    const { data: rows } = await supabaseAdmin
      .from("withdrawals")
      .select("*")
      .eq("profile_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20);
    return {
      withdrawals: rows ?? [],
      ton_wallet: (profile as any).ton_wallet ?? null,
      config: {
        stars_rate: Number(settings.stars_rate),
        min_stars: settings.min_withdrawal_stars,
        enabled: settings.withdrawals_enabled,
        ton_enabled: settings.ton_withdrawals_enabled,
        ton_rate: Number(settings.ton_rate),
        min_ton: Number(settings.min_withdrawal_ton),
      },
    };
  });

/** Save / update the player's connected TON wallet address. */
export const saveTonWallet = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        address: z.string().trim().min(10).max(120).nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { profile } = await loadProfile(data.initData);
    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({ ton_wallet: data.address } as never)
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return { profile: shapeProfile(updated as ProfileRow) };
  });

export const requestWithdrawal = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        method: z.enum(["stars", "ton"]).default("stars"),
        stars: z.number().int().min(1).max(1000000).optional(),
        ton: z.number().min(0.01).max(100000).optional(),
        ton_wallet: z.string().trim().min(10).max(120).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const settings = await getSettings();
    const { profile } = await loadProfile(data.initData);

    let coinsCost = 0;
    let starsAmount = 0;
    let tonAmount = 0;
    let tonWallet: string | null = null;

    if (data.method === "ton") {
      if (!settings.ton_withdrawals_enabled) {
        throw new Error("TON withdrawals are temporarily disabled.");
      }
      const ton = Number(data.ton ?? 0);
      const minTon = Number(settings.min_withdrawal_ton);
      if (ton < minTon) throw new Error(`Minimum TON withdrawal is ${minTon} TON.`);
      tonWallet = data.ton_wallet?.trim() || ((profile as any).ton_wallet ?? null);
      if (!tonWallet) throw new Error("Connect your TON wallet first.");
      tonAmount = ton;
      coinsCost = Math.ceil(ton * Number(settings.ton_rate));
    } else {
      if (!settings.withdrawals_enabled) {
        throw new Error("Withdrawals are temporarily disabled.");
      }
      const stars = Number(data.stars ?? 0);
      if (stars < settings.min_withdrawal_stars) {
        throw new Error(`Minimum withdrawal is ${settings.min_withdrawal_stars} Stars.`);
      }
      starsAmount = stars;
      coinsCost = stars * Number(settings.stars_rate);
    }

    if (profile.coins < coinsCost) throw new Error("Not enough coins.");

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins - coinsCost,
        ...(tonWallet ? { ton_wallet: tonWallet } : {}),
      } as never)
      .eq("id", profile.id)
      .eq("coins", profile.coins) // optimistic guard
      .select("*")
      .maybeSingle();
    if (error || !updated) throw new Error("Balance changed, try again.");

    const { data: w } = await supabaseAdmin
      .from("withdrawals")
      .insert({
        profile_id: profile.id,
        coins_spent: coinsCost,
        method: data.method,
        stars_amount: starsAmount,
        ton_amount: tonAmount,
        ton_wallet: tonWallet,
        status: "pending",
      } as never)
      .select("*")
      .single();
    return { profile: shapeProfile(updated as ProfileRow), withdrawal: w };
  });

/* ------------------------------------------------------------------ */
/* Arcade mini-games                                                  */
/* ------------------------------------------------------------------ */

export const GAME_KEYS = ["reflex", "memory", "math", "dodge"] as const;

/** Coins per score point — deliberately tight; these games are hard. */
const GAME_RATE: Record<string, number> = {
  reflex: 12,
  memory: 60,
  math: 25,
  dodge: 8,
};

const GAME_MAX_SCORE: Record<string, number> = {
  reflex: 400,
  memory: 30,
  math: 200,
  dodge: 600,
};

export const getGameStats = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    const since = new Date(Date.now() - 86400000).toISOString();
    const { data: rows } = await supabaseAdmin
      .from("game_scores")
      .select("game, score, reward_coins, created_at")
      .eq("profile_id", profile.id)
      .gte("created_at", since);
    const earned_24h = (rows ?? []).reduce(
      (sum: number, r: any) => sum + Number(r.reward_coins ?? 0),
      0,
    );
    const best: Record<string, number> = {};
    const playCounts: Record<string, number> = { reflex: 0, memory: 0, math: 0, dodge: 0 };
    for (const r of (rows ?? []) as any[]) playCounts[r.game] = (playCounts[r.game] ?? 0) + 1;
    const { data: allRows } = await supabaseAdmin
      .from("game_scores")
      .select("game, score")
      .eq("profile_id", profile.id)
      .order("score", { ascending: false })
      .limit(200);
    for (const r of (allRows ?? []) as any[]) {
      if (!best[r.game] || r.score > best[r.game]) best[r.game] = r.score;
    }
    return {
      enabled: settings.games_enabled,
      daily_cap: Number(settings.game_daily_reward_cap),
      earned_24h,
      best,
      plays_24h: (rows ?? []).length,
      play_counts: playCounts,
      per_game_settings: settings.per_game_settings ?? {},
    };
  });

export const claimGameReward = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        initData: z.string(),
        game: z.enum(GAME_KEYS),
        score: z.number().int().min(0).max(100000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const [{ profile }, settings] = await Promise.all([loadProfile(data.initData), getSettings()]);
    if (!settings.games_enabled) throw new Error("Mini-games are currently disabled.");

    const score = Math.min(data.score, GAME_MAX_SCORE[data.game] ?? 0);
    const gameSettings = settings.per_game_settings?.[data.game];
    if (gameSettings?.enabled === false)
      throw new Error("This game is currently disabled by the admin.");
    if (settings.game_play_limits_enabled) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { count: plays } = await supabaseAdmin
        .from("game_scores")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profile.id)
        .eq("game", data.game)
        .gte("created_at", since);
      if (
        Number(gameSettings?.daily_plays ?? 0) > 0 &&
        (plays ?? 0) >= Number(gameSettings.daily_plays)
      )
        throw new Error("This game daily play limit has been reached.");
    }
    let reward = settings.game_controls_enabled
      ? score >= Number(gameSettings?.min_score ?? 0)
        ? Math.floor(score * Number(gameSettings?.reward_per_point ?? GAME_RATE[data.game] ?? 0))
        : 0
      : Math.floor(score * (GAME_RATE[data.game] ?? 0));

    // Enforce the admin-configurable 24h coin cap for games.
    const cap = Number(settings.game_daily_reward_cap);
    if (cap > 0) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { data: rows } = await supabaseAdmin
        .from("game_scores")
        .select("reward_coins")
        .eq("profile_id", profile.id)
        .gte("created_at", since);
      const earned = (rows ?? []).reduce((s: number, r: any) => s + Number(r.reward_coins ?? 0), 0);
      reward = Math.max(0, Math.min(reward, cap - earned));
    }
    if (settings.game_controls_enabled && Number(gameSettings?.max_daily_earnings ?? 0) > 0) {
      const since = new Date(Date.now() - 86400000).toISOString();
      const { data: ownRows } = await supabaseAdmin
        .from("game_scores")
        .select("reward_coins")
        .eq("profile_id", profile.id)
        .eq("game", data.game)
        .gte("created_at", since);
      const alreadyEarned = (ownRows ?? []).reduce(
        (sum: number, row: any) => sum + Number(row.reward_coins ?? 0),
        0,
      );
      reward = Math.max(
        0,
        Math.min(reward, Number(gameSettings.max_daily_earnings) - alreadyEarned),
      );
    }

    await supabaseAdmin.from("game_scores").insert({
      profile_id: profile.id,
      game: data.game,
      score,
      reward_coins: reward,
    } as never);

    if (reward <= 0) {
      return { profile: shapeProfile(profile), reward: 0, capped: true, score };
    }

    const { data: updated, error } = await supabaseAdmin
      .from("profiles")
      .update({
        coins: profile.coins + reward,
        total_earned: profile.total_earned + reward,
      } as never)
      .eq("id", profile.id)
      .select("*")
      .single();
    if (error) throw error;
    return { profile: shapeProfile(updated as ProfileRow), reward, capped: false, score };
  });

/**
 * Single round-trip boot: profile + public settings + admin flag.
 * Keeps Telegram cold-start under ~2s by avoiding chained requests.
 */
export const bootstrap = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => initDataInput.parse(d))
  .handler(async ({ data }) => {
    const [{ verified, profile }, settings] = await Promise.all([
      loadProfile(data.initData),
      getSettings(),
    ]);
    const is_admin = await isAdminTelegramId(verified.user.id);
    return {
      profile: shapeProfile(profile),
      settings,
      is_admin,
      telegram_id: verified.user.id,
    };
  });
