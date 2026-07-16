import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { useQuery } from '@tanstack/react-query';

export interface UserProfile {
  id: string;
}

const PROFILE_QUERY_KEY = ['profile'] as const;

async function fetchProfile(userId: string): Promise<UserProfile> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id')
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
    staleTime: 5 * 60 * 1000,
  });

  return {
    profile: data ?? null,
    loading: isLoading,
  };
}
