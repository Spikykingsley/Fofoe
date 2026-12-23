-- Email accounts for players who use TapStar in a normal browser (outside Telegram).
-- Each account gets its own player ID (negative, so it never matches a real Telegram ID).
-- Only the server (service role) reads this table. Safe to run more than once.
CREATE TABLE IF NOT EXISTS public.web_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  telegram_id bigint NOT NULL UNIQUE,
  display_name text,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.web_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_accounts FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
