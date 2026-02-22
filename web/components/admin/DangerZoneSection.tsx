'use client';

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function DangerZoneSection() {
  const supabase = createClient();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        alert('You must be signed in to delete your account.');
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-account`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete account');
      }

      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Something went wrong';
      alert(msg);
    } finally {
      setDeleting(false);
      setShowConfirm(false);
    }
  };

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h2 className="text-lg font-semibold text-white mb-4">Danger Zone</h2>
      <p className="text-sm text-text-muted mb-4">
        Permanently delete your account and all associated data. This action cannot be undone.
      </p>
      {!showConfirm ? (
        <button
          onClick={() => setShowConfirm(true)}
          className="rounded-lg bg-danger/10 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/20 transition">
          Delete Account
        </button>
      ) : (
        <div className="flex items-center gap-3">
          <button
            onClick={handleDeleteAccount}
            disabled={deleting}
            className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-danger/80 transition disabled:opacity-50">
            {deleting ? 'Deleting…' : 'Yes, delete my account'}
          </button>
          <button
            onClick={() => setShowConfirm(false)}
            className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary hover:text-white transition">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
