import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = (await headers()).get('host') ?? '';

  // Every unauthenticated hit on the demo host starts an anonymous demo session,
  // and each rendered task list prefetches its task pages, so crawlers are kept off it entirely.
  if (host.startsWith('demo.')) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/auth/callback', '/demo-start', '/tasks/'],
    },
  };
}
