ALTER TABLE public.app_settings
  ALTER COLUMN ad_on_tap_enabled SET DEFAULT false,
  ALTER COLUMN ad_on_task_enabled SET DEFAULT false,
  ALTER COLUMN ad_on_checkin_enabled SET DEFAULT false,
  ALTER COLUMN ad_on_boost_enabled SET DEFAULT false,
  ALTER COLUMN auto_interstitial_enabled SET DEFAULT false;

UPDATE public.app_settings
SET ad_on_tap_enabled = false,
    ad_on_task_enabled = false,
    ad_on_checkin_enabled = false,
    ad_on_boost_enabled = false,
    ad_on_tap_every_taps = 0,
    auto_interstitial_enabled = false;

ALTER TABLE public.tasks ALTER COLUMN requires_ad SET DEFAULT false;
UPDATE public.tasks SET requires_ad = false WHERE requires_ad = true;