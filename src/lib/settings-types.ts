// Shared (client-safe) shape of the admin-editable app settings.
export type AppSettings = {
  ad_network_primary: string;
  ad_placements: Record<string, boolean>;
  ad_providers: Record<string, boolean>;
  ad_provider_order: string[];
  adsgalaxy_placement_id: string;
  game_controls_enabled: boolean;
  game_play_limits_enabled: boolean;
  per_game_settings: Record<
    string,
    {
      enabled: boolean;
      daily_plays: number;
      reward_per_point: number;
      min_score: number;
      max_daily_earnings: number;
    }
  >;
  game_ad_rules: {
    before_enabled: boolean;
    after_enabled: boolean;
    before_every_games: number;
    after_every_games: number;
    before_cooldown_minutes?: number;
    after_cooldown_minutes?: number;
  };
  refill_ad_enabled: boolean;
  refill_daily_uses: number;
  refill_amount: number;
  refill_daily_max: number;
  adsgram_block_id: string;
  monetag_zone_id: string;
  ads_enabled: boolean;
  ad_cooldown_seconds: number;
  tap_ad_cooldown_seconds: number;
  task_ad_cooldown_seconds: number;
  auto_interstitial_enabled: boolean;
  auto_interstitial_minutes: number;
  ad_on_tap_enabled: boolean;
  ad_on_tap_every_taps: number;
  ad_on_task_enabled: boolean;
  ad_on_boost_enabled: boolean;
  ad_on_checkin_enabled: boolean;
  daily_ad_limit: number;
  ad_coin_reward: number;
  base_tap_power: number;
  base_energy_max: number;
  referral_bonus: number;
  daily_rewards: number[];
  withdrawals_enabled: boolean;
  stars_rate: number;
  min_withdrawal_stars: number;
  ton_withdrawals_enabled: boolean;
  ton_rate: number;
  min_withdrawal_ton: number;
  games_enabled: boolean;
  game_daily_reward_cap: number;
  energy_regen_seconds: number;
  maintenance_mode: boolean;
  announcement: string | null;
  ai_admin_enabled: boolean;
  ai_admin_autonomous: boolean;
  /** Gemstone-style controls */
  game_ads_enabled: boolean;
  reduced_game_ads_enabled: boolean;
  show_proofs: boolean;
  game_ad_primary_network: AdNetworkKey;
  game_ad_backup_network: AdNetworkKey;
  ad_networks: Record<AdNetworkKey, AdNetworkConfig>;
  custom_payout_proofs: PayoutProof[];
  task_ad_cards: TaskAdCard[];
  home_ad_cards: HomeAdCards;
  top_players_enabled: boolean;
};

export const AD_NETWORK_KEYS = ["adsgram", "monetag", "adsgalaxy"] as const;
export type AdNetworkKey = (typeof AD_NETWORK_KEYS)[number];
export const AD_NETWORK_NAMES: Record<AdNetworkKey, string> = {
  adsgram: "AdsGram",
  monetag: "Monetag",
  adsgalaxy: "AdsGalaxy",
};

/** Per-network ad card settings (same fields as the Fofo Gemstone ad cards). */
export type AdNetworkConfig = {
  daily_limit: number; // in-game ads per user per day for this network (0 = unlimited)
  cooldown_seconds: number; // minimum seconds between rewarded in-game ads
  reward_coins: number; // Watch & Earn coins for this network (0 = use the global coin reward)
  interval_seconds: number; // in-game popup every N seconds (0 = no popup)
  game_reward_coins: number; // coins credited per completed in-game ad
  min_watch_seconds: number; // ad must play at least this long to count
};

/** One payout proof row. p=id, d=date, r=recipient, t=TON amount, m=coins, x=tx hash or link. */
export type PayoutProof = { p: number; d: string; r: string; t: number; m?: number; x: string };

/** Home page "Bonus coins" and "Full energy" ad cards. */
export type HomeAdCard = {
  enabled: boolean;
  title: string;
  /** Network tried first. If it has no ad, any other enabled network is tried. */
  network: AdNetworkKey;
  /** Optional AdsGram block / Monetag zone just for this card. Blank = the network's main ID. */
  block_id: string;
  /** Ads each player can watch on this card per 24 hours. 0 = unlimited. */
  daily_limit: number;
  /** Whether to try another enabled ad network when this card's chosen placement has no ad. */
  fallback_enabled: boolean;
};
export type HomeAdCards = { bonus: HomeAdCard; refill: HomeAdCard };

export const DEFAULT_HOME_AD_CARDS: HomeAdCards = {
  bonus: { enabled: true, title: "Bonus coins", network: "adsgram", block_id: "", daily_limit: 10, fallback_enabled: false },
  refill: { enabled: true, title: "Full energy", network: "adsgram", block_id: "", daily_limit: 5, fallback_enabled: false },
};

export function normalizeHomeAdCards(value: unknown): HomeAdCards {
  const v = (value && typeof value === "object" ? value : {}) as Partial<
    Record<keyof HomeAdCards, Partial<HomeAdCard>>
  >;
  const one = (k: keyof HomeAdCards): HomeAdCard => {
    const d = DEFAULT_HOME_AD_CARDS[k];
    const c = v[k] ?? {};
    return {
      enabled: typeof c.enabled === "boolean" ? c.enabled : d.enabled,
      title: typeof c.title === "string" && c.title.trim() ? c.title : d.title,
      network: (AD_NETWORK_KEYS as readonly string[]).includes(c.network as string)
        ? (c.network as AdNetworkKey)
        : d.network,
      block_id: typeof c.block_id === "string" ? c.block_id : "",
      daily_limit: Number.isFinite(Number(c.daily_limit))
        ? Math.max(0, Math.floor(Number(c.daily_limit)))
        : d.daily_limit,
      fallback_enabled: typeof c.fallback_enabled === "boolean" ? c.fallback_enabled : false,
    };
  };
  return { bonus: one("bonus"), refill: one("refill") };
}

export type TaskAdCard = {
  slot: number;
  enabled: boolean;
  name: string;
  network: "adsgram" | "monetag";
  block_id: string;
  reward_coins: number;
  daily_limit: number;
  fallback_enabled: boolean;
};

export const DEFAULT_AD_NETWORKS: Record<AdNetworkKey, AdNetworkConfig> = {
  adsgram: {
    daily_limit: 40,
    cooldown_seconds: 30,
    reward_coins: 0,
    interval_seconds: 60,
    game_reward_coins: 100,
    min_watch_seconds: 5,
  },
  monetag: {
    daily_limit: 40,
    cooldown_seconds: 30,
    reward_coins: 0,
    interval_seconds: 60,
    game_reward_coins: 100,
    min_watch_seconds: 5,
  },
  adsgalaxy: {
    daily_limit: 40,
    cooldown_seconds: 30,
    reward_coins: 0,
    interval_seconds: 60,
    game_reward_coins: 100,
    min_watch_seconds: 5,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  ad_network_primary: "adsgram",
  ad_placements: {
    home: true,
    game_start: false,
    during_game: false,
    game_reward: false,
    after_game: false,
    tasks: false,
    watch_earn: true,
    withdrawal: false,
    interstitial: false,
    banner: false,
  },
  ad_providers: { adsgram: true, monetag: true, adsgalaxy: true },
  ad_provider_order: ["adsgram", "monetag", "adsgalaxy"],
  adsgalaxy_placement_id: "",
  game_controls_enabled: false,
  game_play_limits_enabled: false,
  per_game_settings: {
    reflex: {
      enabled: true,
      daily_plays: 0,
      reward_per_point: 12,
      min_score: 0,
      max_daily_earnings: 0,
    },
    memory: {
      enabled: true,
      daily_plays: 0,
      reward_per_point: 60,
      min_score: 0,
      max_daily_earnings: 0,
    },
    math: {
      enabled: true,
      daily_plays: 0,
      reward_per_point: 25,
      min_score: 0,
      max_daily_earnings: 0,
    },
    dodge: {
      enabled: true,
      daily_plays: 0,
      reward_per_point: 8,
      min_score: 0,
      max_daily_earnings: 0,
    },
  },
  game_ad_rules: {
    before_enabled: false,
    after_enabled: false,
    before_every_games: 1,
    after_every_games: 1,
  },
  refill_ad_enabled: true,
  refill_daily_uses: 0,
  refill_amount: 0,
  refill_daily_max: 0,
  adsgram_block_id: "int-40342",
  monetag_zone_id: "11456060",
  ads_enabled: true,
  ad_cooldown_seconds: 300,
  tap_ad_cooldown_seconds: 300,
  task_ad_cooldown_seconds: 120,
  auto_interstitial_enabled: false,
  auto_interstitial_minutes: 5,
  ad_on_tap_enabled: false,
  ad_on_tap_every_taps: 0,
  ad_on_task_enabled: false,
  ad_on_boost_enabled: false,
  ad_on_checkin_enabled: false,
  daily_ad_limit: 40,
  ad_coin_reward: 500,
  base_tap_power: 1,
  base_energy_max: 1000,
  referral_bonus: 5000,
  daily_rewards: [500, 1000, 2500, 5000, 10000, 25000, 50000],
  withdrawals_enabled: false,
  stars_rate: 10000,
  min_withdrawal_stars: 50,
  ton_withdrawals_enabled: false,
  ton_rate: 1_000_000,
  min_withdrawal_ton: 1,
  games_enabled: true,
  game_daily_reward_cap: 20000,
  energy_regen_seconds: 3,
  maintenance_mode: false,
  announcement: null,
  ai_admin_enabled: true,
  ai_admin_autonomous: false,
  game_ads_enabled: true,
  reduced_game_ads_enabled: false,
  show_proofs: false,
  game_ad_primary_network: "adsgram",
  game_ad_backup_network: "monetag",
  ad_networks: DEFAULT_AD_NETWORKS,
  custom_payout_proofs: [],
  task_ad_cards: [
    { slot: 1, enabled: false, name: "AdsGram 1", network: "adsgram", block_id: "", reward_coins: 500, daily_limit: 10, fallback_enabled: false },
    { slot: 2, enabled: false, name: "AdsGram 2", network: "adsgram", block_id: "", reward_coins: 500, daily_limit: 10, fallback_enabled: false },
    { slot: 3, enabled: false, name: "Monetag 1", network: "monetag", block_id: "", reward_coins: 500, daily_limit: 10, fallback_enabled: false },
    { slot: 4, enabled: false, name: "Monetag 2", network: "monetag", block_id: "", reward_coins: 500, daily_limit: 10, fallback_enabled: false },
  ],
  top_players_enabled: true,
  home_ad_cards: DEFAULT_HOME_AD_CARDS,
};

/** Merge stored per-network settings over defaults so missing keys never break the UI. */
export function normalizeAdNetworks(value: unknown): Record<AdNetworkKey, AdNetworkConfig> {
  const stored = (value && typeof value === "object" ? value : {}) as Record<
    string,
    Partial<AdNetworkConfig>
  >;
  const out = {} as Record<AdNetworkKey, AdNetworkConfig>;
  for (const k of AD_NETWORK_KEYS) out[k] = { ...DEFAULT_AD_NETWORKS[k], ...(stored[k] ?? {}) };
  return out;
}

export type TaskRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  task_type: string;
  target_url: string | null;
  reward: number;
  active: boolean;
  sort_order: number;
  frequency: "once" | "daily" | "repeatable";
  cooldown_minutes: number;
  max_completions_per_user: number;
  max_total_completions: number;
  total_completions: number;
  requires_proof: boolean;
  proof_type: "none" | "screenshot" | "text" | "both";
  proof_instructions: string | null;
  requires_ad: boolean;
  auto_approve: boolean;
  icon: string | null;
  starts_at: string | null;
  ends_at: string | null;
};
