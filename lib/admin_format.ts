import { formatTimestamp } from './time.ts';

// Times that are the same in every language. The ones people read are written
// by lib/i18n.ts, in the language of the page.

// "14:05:09" in the server's time zone, for the clock a theme may show
export const clockTime = (ms: number): string => formatTimestamp(ms).slice(11, 19);

export const isoTime = (ms: number): string => new Date(ms).toISOString();
