import { Logtail } from '@logtail/browser';

const token = process.env.NEXT_PUBLIC_BETTERSTACK_SOURCE_TOKEN;

export const logtail = token ? new Logtail(token) : null;
