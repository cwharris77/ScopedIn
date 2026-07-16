-- Pro tier is being removed. check_suggestion_rate_limit previously gave pro users an
-- unconditional pass and rate-limited free users to p_limit/hour. Everyone now gets the
-- former pro (unlimited) capability, so the tier branch and its parameter are dropped.

CREATE OR REPLACE FUNCTION check_suggestion_rate_limit()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  RETURN jsonb_build_object('allowed', true);
END;
$$;

DROP FUNCTION IF EXISTS check_suggestion_rate_limit(text, int);
