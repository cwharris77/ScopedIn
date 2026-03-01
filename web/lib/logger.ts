import { Logtail } from '@logtail/browser';

// Initialized lazily so it's safe to import server-side (where window is undefined)
let _logger: Logtail | null = null;

export function getLogger(): Logtail | null {
  if (typeof window === 'undefined') return null;
  if (!_logger && process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN) {
    _logger = new Logtail(process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN);
  }
  return _logger;
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => getLogger()?.info(message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => getLogger()?.warn(message, meta),
  error: (message: string, meta?: Record<string, unknown>) => getLogger()?.error(message, meta),
};
