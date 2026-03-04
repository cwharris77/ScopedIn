import { Database } from '@supabase/database.types';
import { createClient } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import 'react-native-url-polyfill/auto';

// SecureStore on Android has a 2048 byte limit per value.
// Large values (session tokens, PKCE verifier state) are split into chunks.
const CHUNK_SIZE = 1800;

const storage = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') return localStorage.getItem(key);
    const chunkCount = await SecureStore.getItemAsync(`${key}_chunks`);
    if (chunkCount) {
      const chunks: string[] = [];
      for (let i = 0; i < parseInt(chunkCount, 10); i++) {
        const chunk = await SecureStore.getItemAsync(`${key}_chunk_${i}`);
        if (chunk) chunks.push(chunk);
      }
      return chunks.join('');
    }
    return await SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') return localStorage.setItem(key, value);
    if (value.length > CHUNK_SIZE) {
      const chunks: string[] = [];
      for (let i = 0; i < value.length; i += CHUNK_SIZE) {
        chunks.push(value.slice(i, i + CHUNK_SIZE));
      }
      await SecureStore.setItemAsync(`${key}_chunks`, chunks.length.toString());
      await Promise.all(
        chunks.map((chunk, i) => SecureStore.setItemAsync(`${key}_chunk_${i}`, chunk))
      );
    } else {
      await SecureStore.deleteItemAsync(`${key}_chunks`);
      await SecureStore.setItemAsync(key, value);
    }
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') return localStorage.removeItem(key);
    const chunkCount = await SecureStore.getItemAsync(`${key}_chunks`);
    if (chunkCount) {
      await SecureStore.deleteItemAsync(`${key}_chunks`);
      for (let i = 0; i < parseInt(chunkCount, 10); i++) {
        await SecureStore.deleteItemAsync(`${key}_chunk_${i}`);
      }
    } else {
      await SecureStore.deleteItemAsync(key);
    }
  },
};

const DEFAULT_IOS_URL = 'http://localhost:54321';
const DEFAULT_ANDROID_URL = 'http://10.0.2.2:54321';

export function getSupabaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_SUPABASE_URL;
  if (override) return override;
  if (Platform.OS === 'android') {
    return process.env.EXPO_PUBLIC_SUPABASE_URL_ANDROID ?? DEFAULT_ANDROID_URL;
  }
  return process.env.EXPO_PUBLIC_SUPABASE_URL_IOS ?? DEFAULT_IOS_URL;
}

export const supabase = createClient<Database>(
  getSupabaseUrl(),
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
  }
);

// Custom scheme redirect for OAuth in-app browser flows (scopedin://auth/callback)
export const getRedirectUrl = () => {
  return Linking.createURL('auth/callback');
};

// HTTPS universal link redirect for email-based flows (invite, magic link, signup confirmation).
// iOS intercepts this URL and opens the app directly via associated domains.
export const getEmailRedirectUrl = () => {
  return 'https://scopedin.app/auth/callback';
};

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];

export type Task = Tables<'tasks'>;
export type TaskInsert = Database['public']['Tables']['tasks']['Insert'];
export type TaskUpdate = Database['public']['Tables']['tasks']['Update'];

export type Project = Tables<'projects'>;
export type ProjectInsert = Database['public']['Tables']['projects']['Insert'];
export type ProjectUpdate = Database['public']['Tables']['projects']['Update'];

export type Tag = Tables<'tags'>;
export type TagInsert = Database['public']['Tables']['tags']['Insert'];
export type TagUpdate = Database['public']['Tables']['tags']['Update'];
export type TaskTag = Tables<'task_tags'>;
