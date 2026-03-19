import { createClient } from 'npm:@supabase/supabase-js@2';

const REVENUECAT_WEBHOOK_AUTH_KEY = Deno.env.get('REVENUECAT_WEBHOOK_AUTH_KEY');

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
);

// Events that grant pro access
const GRANT_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'PRODUCT_CHANGE',
  'TRANSFER', // user transferred from another app user id
]);

// Events that revoke pro access
const REVOKE_EVENTS = new Set([
  'EXPIRATION',
  'BILLING_ISSUE',
]);

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  // Verify webhook auth key sent by RevenueCat — fail closed if secret is not set
  const authHeader = req.headers.get('Authorization');
  if (!REVENUECAT_WEBHOOK_AUTH_KEY || authHeader !== `Bearer ${REVENUECAT_WEBHOOK_AUTH_KEY}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const event = body.event as Record<string, unknown> | undefined;
  const type = event?.type as string | undefined;
  const userId = event?.app_user_id as string | undefined;

  if (!type || !userId) {
    return new Response('Missing event type or app_user_id', { status: 400 });
  }

  // Validate userId is a Supabase UUID to prevent targeting arbitrary rows
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!UUID_RE.test(userId)) {
    console.warn(`[revenuecat-webhook] Rejected non-UUID app_user_id: ${userId}`);
    return new Response('Invalid app_user_id', { status: 400 });
  }

  console.log(`[revenuecat-webhook] event=${type} user=${userId}`);

  if (GRANT_EVENTS.has(type)) {
    const expiresAt = event?.expiration_at_ms
      ? new Date(event.expiration_at_ms as number).toISOString()
      : null;

    const { error } = await supabase
      .from('user_profiles')
      .update({
        tier: 'pro',
        subscription_provider: event?.store ?? null,
        subscription_expires_at: expiresAt,
        revenuecat_app_user_id: userId,
      })
      .eq('id', userId);

    if (error) {
      console.error('[revenuecat-webhook] DB update failed:', error.message);
      return new Response('DB update failed', { status: 500 });
    }

    // Refresh AI credits to pro allotment
    const { error: creditError } = await supabase.rpc('refresh_ai_credits_if_expired', {
      p_user_id: userId,
      p_tier: 'pro',
    });
    if (creditError) {
      console.warn('[revenuecat-webhook] Credit refresh failed:', creditError.message);
    }

    return new Response('ok', { status: 200 });
  }

  if (REVOKE_EVENTS.has(type)) {
    const { error } = await supabase
      .from('user_profiles')
      .update({
        tier: 'free',
        subscription_provider: null,
        subscription_expires_at: null,
      })
      .eq('id', userId);

    if (error) {
      console.error('[revenuecat-webhook] DB revoke failed:', error.message);
      return new Response('DB update failed', { status: 500 });
    }

    return new Response('ok', { status: 200 });
  }

  // Unhandled event type — ack it so RevenueCat doesn't retry
  return new Response('Event type ignored', { status: 200 });
});
