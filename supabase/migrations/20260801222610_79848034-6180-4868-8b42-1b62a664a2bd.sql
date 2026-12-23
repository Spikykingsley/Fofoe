ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ton_wallet text;

ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS method text NOT NULL DEFAULT 'stars',
  ADD COLUMN IF NOT EXISTS ton_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ton_wallet text;

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS ton_withdrawals_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ton_rate bigint NOT NULL DEFAULT 1000000,
  ADD COLUMN IF NOT EXISTS min_withdrawal_ton numeric NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS games_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS game_daily_reward_cap bigint NOT NULL DEFAULT 20000,
  ADD COLUMN IF NOT EXISTS energy_regen_seconds integer NOT NULL DEFAULT 3;

CREATE TABLE IF NOT EXISTS public.game_scores (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  reward_coins bigint NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.game_scores TO service_role;
ALTER TABLE public.game_scores ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS game_scores_profile_created_idx ON public.game_scores (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS game_scores_game_score_idx ON public.game_scores (game, score DESC);