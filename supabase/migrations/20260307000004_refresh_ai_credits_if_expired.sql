-- RPC to refresh ai_insights_credits when reset_at has passed, without consuming a credit.
-- Used before the credit gate so users with expired reset see their refreshed balance.

CREATE OR REPLACE FUNCTION public.refresh_ai_credits_if_expired(
  p_user_id uuid,
  p_tier     text DEFAULT 'free'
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
    v_credits  := CASE WHEN p_tier = 'pro' THEN 30 ELSE 7 END;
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
