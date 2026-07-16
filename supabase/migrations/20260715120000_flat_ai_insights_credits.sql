-- Remove tier-based AI insights credit sizing; everyone gets the flat (formerly-pro) amount.
-- Pro tier and paywall are being removed entirely; 30 credits/week was the more generous of
-- the two former tiers, so it becomes the single flat allowance.

BEGIN;

-- Bump everyone still on the free amount up to the flat allowance.
UPDATE public.ai_insights_credits
SET credits = 30
WHERE credits < 30;

-- Trigger: seed new users with the flat credit amount (tier no longer exists on user_profiles).
CREATE OR REPLACE FUNCTION public.handle_new_user_ai_credits()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.ai_insights_credits (user_id, credits, reset_at)
  VALUES (NEW.id, 30, NOW() + interval '7 days')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Atomic consume RPC: drop p_tier, hardcode the flat limit.
CREATE OR REPLACE FUNCTION public.consume_ai_credit_and_save(
  p_user_id      uuid,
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
    v_credits  := 30;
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

DROP FUNCTION IF EXISTS public.consume_ai_credit_and_save(uuid, text, int, jsonb, jsonb, jsonb);

-- Refresh-if-expired RPC: drop p_tier, hardcode the flat limit.
CREATE OR REPLACE FUNCTION public.refresh_ai_credits_if_expired(
  p_user_id uuid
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
  SELECT credits, reset_at
  INTO   v_credits, v_reset_at
  FROM   public.ai_insights_credits
  WHERE  user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'db_failure', 'message', 'Credits row not found');
  END IF;

  IF NOW() >= v_reset_at THEN
    v_credits  := 30;
    v_reset_at := NOW() + interval '7 days';
    UPDATE public.ai_insights_credits
    SET    credits = v_credits, reset_at = v_reset_at
    WHERE  user_id = p_user_id;
  END IF;

  RETURN jsonb_build_object(
    'status',            'ok',
    'credits_remaining',  v_credits,
    'credits_reset_at',  v_reset_at
  );
END;
$$;

DROP FUNCTION IF EXISTS public.refresh_ai_credits_if_expired(uuid, text);

COMMIT;
