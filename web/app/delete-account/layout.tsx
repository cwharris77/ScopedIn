import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Account Deletion - ScopedIn',
  description:
    'How to request deletion of your ScopedIn account and data. Steps, data types deleted, and retention.',
};

export default function DeleteAccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
