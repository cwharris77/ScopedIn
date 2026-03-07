-- Atomic RPC: check + reset + decrement credits + insert analysis in one transaction.
-- Prevents concurrent requests from double-spending credits and ensures the credit
-- decrement and analysis insert are always consistent.
-- Also removes the authenticated UPDATE policy on ai_insights_credits — all writes
-- now go through this SECURITY DEFINER function.

-- Drop the permissive UPDATE policy (mutations handled by SECURITY DEFINER RPC only)
DROP POLICY IF EXISTS "Users can update own credits" ON public.ai_insights_credits;

CREATE OR REPLACE FUNCTION public.consume_ai_credit_and_save(
  p_user_id      uuid,
  p_tier         text,
  p_completed_count int,
  p_analysis     jsonb,
  p_goals_snapshot  jsonb DEFAULT NULL,
  p_milestones_hit  jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_credits  int;
  v_reset_at timestamptz;
BEGIN
  -- Lock the credits row for the duration of this transaction
  SELECT credits, reset_at
  INTO   v_credits, v_reset_at
  FROM   public.ai_insights_credits
  WHERE  user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'db_failure', 'message', 'Credits row not found');
  END IF;

  -- Reset if the weekly period has passed
  IF NOW() >= v_reset_at THEN
    v_credits  := CASE WHEN p_tier = 'pro' THEN 30 ELSE 7 END;
    v_reset_at := NOW() + interval '7 days';
  END IF;

  -- Check credits
  IF v_credits < 1 THEN
    RETURN jsonb_build_object(
      'status',            'insufficient_credits',
      'credits_remaining', 0,
      'credits_reset_at',  v_reset_at
    );
  END IF;

  -- Decrement and persist (reset_at may have changed above)
  v_credits := v_credits - 1;
  UPDATE public.ai_insights_credits
  SET    credits = v_credits, reset_at = v_reset_at
  WHERE  user_id = p_user_id;

  -- Insert analysis (rolls back with the UPDATE if this fails)
  INSERT INTO public.task_analyses (user_id, analysis, completed_count, goals_snapshot, milestones_hit)
  VALUES (p_user_id, p_analysis, p_completed_count, p_goals_snapshot, p_milestones_hit);

  RETURN jsonb_build_object(
    'status',            'ok',
    'credits_remaining', v_credits,
    'credits_reset_at',  v_reset_at
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('status', 'db_failure', 'message', SQLERRM);
END;
$$;
