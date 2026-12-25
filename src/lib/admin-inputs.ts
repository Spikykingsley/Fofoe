import { z } from "zod";

export const auth = z.object({ initData: z.string().min(1) });

const adNetworkKey = z.enum(["adsgram", "monetag", "adsgalaxy"]);
const adNetworkConfig = z.object({
  daily_limit: z.number().int().min(0).max(10000),
  cooldown_seconds: z.number().int().min(0).max(86400),
  reward_coins: z.number().int().min(0).max(100000000),
  interval_seconds: z.number().int().min(0).max(86400),
  game_reward_coins: z.number().int().min(0).max(100000000),
  min_watch_seconds: z.number().int().min(0).max(600),
});
export const payoutProof = z.object({
  p: z.number().int(),
  d: z.string().max(20),
  r: z.string().max(80),
  t: z.number().min(0).max(1000000),
  m: z.number().min(0).optional(),
  x: z.string().max(300),
});

const homeAdCard = z.object({
  enabled: z.boolean(),
  title: z.string().trim().min(1).max(40),
  network: z.enum(["adsgram", "monetag", "adsgalaxy"]),
  block_id: z.string().trim().max(120),
  daily_limit: z.number().int().min(0).max(1000),
  fallback_enabled: z.boolean().default(false),
});

export const settingsPatch = z
  .object({
    ad_network_primary: z.enum(["adsgram", "monetag"]),
    ad_placements: z.record(z.string(), z.boolean()),
    ad_providers: z.record(z.string(), z.boolean()),
    ad_provider_order: z.array(z.enum(["adsgram", "monetag", "adsgalaxy"])).min(1),
    adsgalaxy_placement_id: z.string().max(120),
    game_controls_enabled: z.boolean(),
    game_play_limits_enabled: z.boolean(),
    per_game_settings: z.record(
      z.string(),
      z.object({
        enabled: z.boolean(),
        daily_plays: z.number().int().min(0).max(10000),
        reward_per_point: z.number().int().min(0).max(1000000),
        min_score: z.number().int().min(0).max(100000),
        max_daily_earnings: z.number().int().min(0).max(100000000),
      }),
    ),
    game_ad_rules: z.object({
      before_enabled: z.boolean(),
      after_enabled: z.boolean(),
      before_every_games: z.number().int().min(1).max(1000),
      after_every_games: z.number().int().min(1).max(1000),
    }),
    refill_ad_enabled: z.boolean(),
    refill_daily_uses: z.number().int().min(0).max(10000),
    refill_amount: z.number().int().min(0).max(100000000),
    refill_daily_max: z.number().int().min(0).max(100000000),
    adsgram_block_id: z.string().min(1),
    monetag_zone_id: z.string().min(1),
    ads_enabled: z.boolean(),
    ad_cooldown_seconds: z.number().int().min(0).max(86400),
    tap_ad_cooldown_seconds: z.number().int().min(0).max(86400),
    task_ad_cooldown_seconds: z.number().int().min(0).max(86400),
    auto_interstitial_enabled: z.boolean(),
    auto_interstitial_minutes: z.number().int().min(1).max(1440),
    ad_on_tap_enabled: z.boolean(),
    ad_on_tap_every_taps: z.number().int().min(0).max(100000),
    ad_on_task_enabled: z.boolean(),
    ad_on_boost_enabled: z.boolean(),
    ad_on_checkin_enabled: z.boolean(),
    daily_ad_limit: z.number().int().min(0).max(1000),
    ad_coin_reward: z.number().int().min(0),
    referral_bonus: z.number().int().min(0),
    daily_rewards: z.array(z.number().int().min(0)).min(1).max(30),
    withdrawals_enabled: z.boolean(),
    stars_rate: z.number().int().min(1),
    min_withdrawal_stars: z.number().int().min(1),
    maintenance_mode: z.boolean(),
    announcement: z.string().max(500).nullable(),
    ai_admin_enabled: z.boolean(),
    ai_admin_autonomous: z.boolean(),
    ton_withdrawals_enabled: z.boolean(),
    ton_rate: z.number().int().min(1),
    min_withdrawal_ton: z.number().min(0),
    games_enabled: z.boolean(),
    game_daily_reward_cap: z.number().int().min(0),
    energy_regen_seconds: z.number().int().min(1).max(3600),
    base_tap_power: z.number().int().min(1),
    base_energy_max: z.number().int().min(1),
    game_ads_enabled: z.boolean(),
    reduced_game_ads_enabled: z.boolean(),
    show_proofs: z.boolean(),
    game_ad_primary_network: adNetworkKey,
    game_ad_backup_network: adNetworkKey,
    ad_networks: z.record(adNetworkKey, adNetworkConfig),
    custom_payout_proofs: z.array(payoutProof).max(500),
    task_ad_cards: z
      .array(
        z.object({
          slot: z.number().int().min(1).max(4),
          enabled: z.boolean(),
          name: z.string().min(1).max(60),
          network: z.enum(["adsgram", "monetag"]),
          block_id: z.string().max(120),
          reward_coins: z.number().int().min(0).max(100000000).default(500),
          daily_limit: z.number().int().min(0).max(1000).default(10),
          fallback_enabled: z.boolean().default(false),
        }),
      )
      .length(4),
    top_players_enabled: z.boolean(),
    home_ad_cards: z.object({
      bonus: homeAdCard,
      refill: homeAdCard,
    }),
  })
  .partial();

export const taskInput = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_-]+$/, "lowercase letters, numbers, - and _ only"),
  title: z.string().min(2).max(120),
  description: z.string().max(400).nullable().optional(),
  task_type: z.string().min(2).max(40),
  target_url: z.string().max(500).nullable().optional(),
  reward: z.number().int().min(0),
  active: z.boolean(),
  sort_order: z.number().int().min(0).max(9999),
  frequency: z.enum(["once", "daily", "repeatable"]),
  cooldown_minutes: z.number().int().min(0).max(100000),
  max_completions_per_user: z.number().int().min(0).max(100000),
  max_total_completions: z.number().int().min(0).max(10000000),
  requires_proof: z.boolean(),
  proof_type: z.enum(["none", "screenshot", "text", "both"]),
  proof_instructions: z.string().max(400).nullable().optional(),
  requires_ad: z.boolean(),
  auto_approve: z.boolean(),
  icon: z.string().max(40).nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
});
