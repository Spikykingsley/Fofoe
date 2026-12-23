
-- Profiles: one per Telegram user
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id BIGINT NOT NULL UNIQUE,
  username TEXT,
  first_name TEXT,
  last_name TEXT,
  photo_url TEXT,
  language_code TEXT,
  coins BIGINT NOT NULL DEFAULT 0,
  total_earned BIGINT NOT NULL DEFAULT 0,
  energy INT NOT NULL DEFAULT 1000,
  energy_max INT NOT NULL DEFAULT 1000,
  energy_regen INT NOT NULL DEFAULT 1, -- per second
  energy_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  tap_power INT NOT NULL DEFAULT 1,
  level INT NOT NULL DEFAULT 1,
  referrer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  referrals_count INT NOT NULL DEFAULT 0,
  daily_streak INT NOT NULL DEFAULT 0,
  last_checkin_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_profiles_coins ON public.profiles(coins DESC);
CREATE INDEX idx_profiles_referrer ON public.profiles(referrer_id);

-- Boosts
CREATE TABLE public.user_boosts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  boost_type TEXT NOT NULL, -- 'double_coins', 'auto_tap'
  multiplier NUMERIC NOT NULL DEFAULT 2,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.user_boosts TO service_role;
ALTER TABLE public.user_boosts ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_user_boosts_active ON public.user_boosts(profile_id, expires_at);

-- Daily check-ins
CREATE TABLE public.daily_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkin_date DATE NOT NULL,
  day_number INT NOT NULL,
  reward BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(profile_id, checkin_date)
);
GRANT ALL ON public.daily_checkins TO service_role;
ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;

-- Ad views log (anti-fraud)
CREATE TABLE public.ad_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ad_type TEXT NOT NULL, -- 'coin_reward', 'energy_refill', 'boost', 'daily_double'
  reward_coins BIGINT DEFAULT 0,
  block_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.ad_views TO service_role;
ALTER TABLE public.ad_views ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_ad_views_profile ON public.ad_views(profile_id, created_at DESC);

-- Tasks catalog
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  task_type TEXT NOT NULL, -- 'telegram_join', 'social_follow', 'invite', 'ad_watch'
  target_url TEXT,
  reward BIGINT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.tasks TO service_role;
GRANT ALL ON public.tasks TO service_role;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- User tasks
CREATE TABLE public.user_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(profile_id, task_id)
);
GRANT ALL ON public.user_tasks TO service_role;
ALTER TABLE public.user_tasks ENABLE ROW LEVEL SECURITY;

-- Withdrawals
CREATE TABLE public.withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  coins_spent BIGINT NOT NULL,
  stars_amount INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, paid, rejected
  telegram_charge_id TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);
GRANT ALL ON public.withdrawals TO service_role;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_withdrawals_profile ON public.withdrawals(profile_id, created_at DESC);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Seed tasks
INSERT INTO public.tasks (slug, title, description, task_type, target_url, reward, sort_order) VALUES
  ('join-telegram-channel', 'Join our Telegram channel', 'Stay updated with news and giveaways', 'telegram_join', 'https://t.me/telegram', 5000, 1),
  ('follow-x', 'Follow us on X', 'Get updates on new features', 'social_follow', 'https://x.com/telegram', 5000, 2),
  ('invite-friend', 'Invite your first friend', 'Share your referral link and earn bonuses', 'invite', NULL, 10000, 3);
