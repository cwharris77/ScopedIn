import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@tanstack/react-query';

export interface UserProfile {
  id: string;
  tier: string;
  // These columns are added by migration 20260318000001 — present after db reset + type regen
  subscription_provider?: string | null;
  subscription_expires_at?: string | null;
}

const PROFILE_QUERY_KEY = ['profile'] as const;

async function fetchProfile(userId: string): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, tier, subscription_expires_at, subscription_provider')
    .eq('id', userId)
    .single();

  if (error) throw error;
  if (!data) throw new Error('Profile not found');
  return data;
}

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;

  const { data, isLoading } = useQuery({
    queryKey: [...PROFILE_QUERY_KEY, userId],
    queryFn: () => fetchProfile(userId!),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000, // 5 min — tier rarely changes mid-session
  });

  return {
    profile: data ?? null,
    tier: data?.tier ?? 'free',
    loading: isLoading,
  };
}
