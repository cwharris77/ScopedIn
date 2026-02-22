'use client';

import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export function AccountSection() {
  const supabase = createClient();
  const [email, setEmail] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? '');
    });
  }, [supabase.auth]);

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Account</h2>
      <div className="flex items-center gap-3 text-text-secondary">
        <span className="text-sm">Email:</span>
        <span className="text-sm text-white">{email}</span>
      </div>
    </div>
  );
}
