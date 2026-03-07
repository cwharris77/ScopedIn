-- Fix handle_new_user_ai_credits to seed credits based on tier
-- Previously always inserted 7 (free tier); now seeds 30 for pro users.

CREATE OR REPLACE FUNCTION public.handle_new_user_ai_credits()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.ai_insights_credits (user_id, credits, reset_at)
  VALUES (
    NEW.id,
    CASE WHEN NEW.tier = 'pro' THEN 30 ELSE 7 END,
    NOW() + interval '7 days'
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
