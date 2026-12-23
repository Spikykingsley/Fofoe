CREATE TABLE public.ai_admin_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_telegram_id bigint NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  meta jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_admin_messages TO service_role;
ALTER TABLE public.ai_admin_messages ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ai_admin_actions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  admin_telegram_id bigint NOT NULL,
  action text NOT NULL,
  args jsonb,
  result jsonb,
  ok boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT ALL ON public.ai_admin_actions TO service_role;
ALTER TABLE public.ai_admin_actions ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_ai_admin_messages_admin ON public.ai_admin_messages (admin_telegram_id, created_at);
CREATE INDEX idx_ai_admin_actions_admin ON public.ai_admin_actions (admin_telegram_id, created_at);

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS ai_admin_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS ai_admin_autonomous boolean NOT NULL DEFAULT false;