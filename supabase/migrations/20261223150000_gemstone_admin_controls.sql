-- Fofo Gemstone-style admin controls for TapStar (Fofoe).
-- Safe to run more than once.
ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS game_ads_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_proofs boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS game_ad_primary_network text NOT NULL DEFAULT 'adsgram',
  ADD COLUMN IF NOT EXISTS game_ad_backup_network text NOT NULL DEFAULT 'monetag',
  ADD COLUMN IF NOT EXISTS ad_networks jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS custom_payout_proofs jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Faster per-network ad stats on the admin dashboard.
CREATE INDEX IF NOT EXISTS idx_ad_views_created ON public.ad_views (created_at DESC);

-- Make the API see the new columns immediately.
NOTIFY pgrst, 'reload schema';
