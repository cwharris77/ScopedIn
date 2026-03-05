import { Logtail } from '@logtail/browser';

const IS_DEV = process.env.NODE_ENV !== 'production';

// Only initialize Logtail in production
let _logtail: Logtail | null = null;

function getLogtail(): Logtail | null {
  if (IS_DEV || typeof window === 'undefined') return null;
  if (!_logtail && process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN) {
    _logtail = new Logtail(process.env.NEXT_PUBLIC_BETTERSTACK_TOKEN);
  }
  return _logtail;
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => {
    if (IS_DEV) {
      console.log('[INFO]', message, meta ?? '');
      return;
    }
    getLogtail()?.info(message, meta);
  },
  warn: (message: string, meta?: Record<string, unknown>) => {
    if (IS_DEV) {
      console.warn('[WARN]', message, meta ?? '');
      return;
    }
    getLogtail()?.warn(message, meta);
  },
  error: (message: string, meta?: Record<string, unknown>) => {
    if (IS_DEV) {
      console.error('[ERROR]', message, meta ?? '');
      return;
    }
    getLogtail()?.error(message, meta);
  },
};
