import { formatTimestamp, humanInterval } from './time.ts';

// How the admin pages write times and durations: short, and the same on the
// pages and in the live-refresh data.

// "14:05:09" in the server's time zone
export const clockTime = (ms: number): string => formatTimestamp(ms).slice(11, 19);

// the time of day for today, the date and time for anything older
export const stamp = (ms: number, nowMs: number): string => {
    const full = formatTimestamp(ms);
    return full.slice(0, 10) === formatTimestamp(nowMs).slice(0, 10) ? full.slice(11, 19) : full.slice(0, 16);
};

// the two largest units: "1h 12m"
export const approx = (ms: number): string => humanInterval(ms).split(' ').slice(0, 2).join(' ') || 'under 1s';

// how long is left until something ends
export const timeLeft = (ms: number): string => (ms <= 0 ? 'expired' : approx(ms));

export const ago = (ms: number, nowMs: number): string => {
    const difference = nowMs - ms;
    return difference < 5000 ? 'just now' : `${approx(difference)} ago`;
};

export const count = (value: number): string => value.toLocaleString('en-GB');

export const isoTime = (ms: number): string => new Date(ms).toISOString();
