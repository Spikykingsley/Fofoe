-- Home page Bonus / Refill ad cards, task ad cards and Top Players switch.
-- Safe to run more than once.
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS home_ad_cards jsonb,
  ADD COLUMN IF NOT EXISTS task_ad_cards jsonb,
  ADD COLUMN IF NOT EXISTS top_players_enabled boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_ad_views_profile_type_created
  ON public.ad_views (profile_id, ad_type, created_at DESC);

NOTIFY pgrst, 'reload schema';
