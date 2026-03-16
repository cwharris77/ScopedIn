import { AuthHashErrorHandler } from '@/components/AuthHashErrorHandler';
import { DeferredScripts } from '@/components/DeferredScripts';
import { QueryProvider } from '@/components/QueryProvider';
import { AuthProvider } from '@/contexts/AuthContext';
import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
  display: 'swap',
  adjustFontFallback: true,
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
  display: 'swap',
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: 'ScopedIn',
  description: 'ScopedIn - Productivity Scoping',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <QueryProvider>
          <AuthProvider>
            <AuthHashErrorHandler />
            {children}
          </AuthProvider>
        </QueryProvider>
        <Toaster theme="dark" position="top-right" duration={6000} closeButton />
        <DeferredScripts />
      </body>
    </html>
  );
}
