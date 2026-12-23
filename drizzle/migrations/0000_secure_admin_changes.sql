CREATE POLICY "Service manages AI messages" ON public.ai_admin_messages FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service manages AI actions" ON public.ai_admin_actions FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.admin_adjust_balance(p_profile uuid, p_delta bigint) RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE p public.profiles;
BEGIN
  UPDATE public.profiles SET coins=greatest(0,coins+p_delta), total_earned=total_earned+greatest(0,p_delta) WHERE id=p_profile RETURNING * INTO p;
  IF NOT FOUND THEN RAISE EXCEPTION 'Player not found'; END IF;
  RETURN jsonb_build_object('coins',p.coins,'total_earned',p.total_earned);
END $$;
REVOKE ALL ON FUNCTION public.admin_adjust_balance(uuid,bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_balance(uuid,bigint) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_review_proof(p_submission uuid,p_approve boolean,p_note text) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE s public.user_tasks; r bigint;
BEGIN
 SELECT * INTO s FROM public.user_tasks WHERE id=p_submission FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Submission not found'; END IF;
 IF s.status <> 'pending' THEN RAISE EXCEPTION 'Already reviewed'; END IF;
 UPDATE public.user_tasks SET status=CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,review_note=p_note,reviewed_at=now() WHERE id=s.id;
 IF p_approve THEN
  SELECT reward INTO r FROM public.tasks WHERE id=s.task_id;
  UPDATE public.profiles SET coins=coins+r,total_earned=total_earned+r WHERE id=s.profile_id;
  UPDATE public.tasks SET total_completions=total_completions+1 WHERE id=s.task_id;
 END IF;
 RETURN jsonb_build_object('ok',true,'status',CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END);
END $$;
REVOKE ALL ON FUNCTION public.admin_review_proof(uuid,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_review_proof(uuid,boolean,text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_resolve_payout(p_withdrawal uuid,p_status text,p_note text) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE w public.withdrawals;
BEGIN
 IF p_status NOT IN ('paid','rejected') THEN RAISE EXCEPTION 'Invalid payout status'; END IF;
 SELECT * INTO w FROM public.withdrawals WHERE id=p_withdrawal FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Withdrawal not found'; END IF;
 IF w.status <> 'pending' THEN RAISE EXCEPTION 'Withdrawal already processed'; END IF;
 IF p_status='rejected' THEN UPDATE public.profiles SET coins=coins+w.coins_spent WHERE id=w.profile_id; END IF;
 UPDATE public.withdrawals SET status=p_status,note=coalesce(p_note,w.note),processed_at=now() WHERE id=w.id;
 RETURN jsonb_build_object('ok',true,'status',p_status);
END $$;
REVOKE ALL ON FUNCTION public.admin_resolve_payout(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_resolve_payout(uuid,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.claim_ai_admin_action(p_admin bigint,p_action uuid,p_approve boolean) RETURNS jsonb LANGUAGE plpgsql SET search_path=public AS $$
DECLARE a public.ai_admin_actions;
BEGIN
 SELECT * INTO a FROM public.ai_admin_actions WHERE id=p_action AND admin_telegram_id=p_admin FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Action not found'; END IF;
 IF a.result->>'status' <> 'pending' THEN RAISE EXCEPTION 'Action already handled'; END IF;
 IF NOT coalesce((SELECT ai_admin_enabled FROM public.app_settings WHERE id=true),false) THEN RAISE EXCEPTION 'AI admin is switched off'; END IF;
 UPDATE public.ai_admin_actions SET result=jsonb_build_object('status',CASE WHEN p_approve THEN 'running' ELSE 'rejected' END) WHERE id=a.id;
 RETURN jsonb_build_object('action',a.action,'args',a.args);
END $$;
REVOKE ALL ON FUNCTION public.claim_ai_admin_action(bigint,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_ai_admin_action(bigint,uuid,boolean) TO service_role;