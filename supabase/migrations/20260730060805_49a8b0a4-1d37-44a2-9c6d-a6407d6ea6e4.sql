-- ADMINS
CREATE TABLE public.admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id bigint NOT NULL UNIQUE,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.admins TO service_role;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;

INSERT INTO public.admins (telegram_id, note) VALUES (6364514229, 'Owner / god mode');

-- APP SETTINGS (single row)
CREATE TABLE public.app_settings (
  id boolean PRIMARY KEY DEFAULT true,
  ad_network_primary text NOT NULL DEFAULT 'adsgram',
  adsgram_block_id text NOT NULL DEFAULT 'int-40342',
  monetag_zone_id text NOT NULL DEFAULT '11456060',
  ads_enabled boolean NOT NULL DEFAULT true,
  ad_cooldown_seconds integer NOT NULL DEFAULT 300,
  tap_ad_cooldown_seconds integer NOT NULL DEFAULT 300,
  task_ad_cooldown_seconds integer NOT NULL DEFAULT 120,
  auto_interstitial_enabled boolean NOT NULL DEFAULT false,
  auto_interstitial_minutes integer NOT NULL DEFAULT 5,
  ad_on_tap_enabled boolean NOT NULL DEFAULT true,
  ad_on_tap_every_taps integer NOT NULL DEFAULT 0,
  ad_on_task_enabled boolean NOT NULL DEFAULT true,
  ad_on_boost_enabled boolean NOT NULL DEFAULT false,
  ad_on_checkin_enabled boolean NOT NULL DEFAULT true,
  daily_ad_limit integer NOT NULL DEFAULT 40,
  ad_coin_reward bigint NOT NULL DEFAULT 500,
  base_tap_power integer NOT NULL DEFAULT 1,
  base_energy_max integer NOT NULL DEFAULT 1000,
  referral_bonus bigint NOT NULL DEFAULT 5000,
  daily_rewards jsonb NOT NULL DEFAULT '[500,1000,2500,5000,10000,25000,50000]'::jsonb,
  withdrawals_enabled boolean NOT NULL DEFAULT false,
  stars_rate bigint NOT NULL DEFAULT 10000,
  min_withdrawal_stars integer NOT NULL DEFAULT 50,
  maintenance_mode boolean NOT NULL DEFAULT false,
  announcement text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_settings_singleton CHECK (id)
);
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.app_settings (id) VALUES (true);
CREATE TRIGGER app_settings_updated_at BEFORE UPDATE ON public.app_settings
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- TASKS EXTENSIONS
ALTER TABLE public.tasks
  ADD COLUMN frequency text NOT NULL DEFAULT 'once',
  ADD COLUMN cooldown_minutes integer NOT NULL DEFAULT 0,
  ADD COLUMN max_completions_per_user integer NOT NULL DEFAULT 1,
  ADD COLUMN max_total_completions integer NOT NULL DEFAULT 0,
  ADD COLUMN total_completions integer NOT NULL DEFAULT 0,
  ADD COLUMN requires_proof boolean NOT NULL DEFAULT false,
  ADD COLUMN proof_type text NOT NULL DEFAULT 'none',
  ADD COLUMN proof_instructions text,
  ADD COLUMN requires_ad boolean NOT NULL DEFAULT false,
  ADD COLUMN auto_approve boolean NOT NULL DEFAULT true,
  ADD COLUMN icon text,
  ADD COLUMN starts_at timestamptz,
  ADD COLUMN ends_at timestamptz;

-- USER TASKS EXTENSIONS
ALTER TABLE public.user_tasks
  ADD COLUMN status text NOT NULL DEFAULT 'approved',
  ADD COLUMN proof_url text,
  ADD COLUMN proof_text text,
  ADD COLUMN review_note text,
  ADD COLUMN reviewed_at timestamptz;

DO $$
DECLARE c record;
BEGIN
  FOR c IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.user_tasks'::regclass AND contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE public.user_tasks DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS user_tasks_profile_task_idx ON public.user_tasks (profile_id, task_id);