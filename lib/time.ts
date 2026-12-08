// The time source, in milliseconds since the epoch. Injected where the code
// needs "now", so that expiry logic can be tested without waiting.
export type Clock = () => number;

const multipliers: Readonly<Record<string, number>> = {
    d: 24 * 60 * 60,
    h: 60 * 60,
    m: 60,
    s: 1,
};

// "30m", "2h", "1d" to milliseconds; null for anything else.
export const parseInterval = (interval: string): number | null => {
    const params = /^([1-9]\d*)([hmds])$/i.exec(interval);
    if (!params) return null;

    const amount = parseInt(params[1] ?? '');
    const seconds = multipliers[params[2] ?? ''];
    if (amount && seconds) {
        return amount * seconds * 1000;
    }

    return null;
};

export const humanInterval = (milliseconds: number): string => {
    const human: string[] = [];
    let remainder = milliseconds;
    for (const [unit, seconds] of Object.entries(multipliers)) {
        const amount = Math.floor(remainder / (seconds * 1000));
        if (amount > 0) human.push(`${amount}${unit}`);
        remainder = remainder % (seconds * 1000);
    }
    return human.join(' ');
};

// Local time as `YYYY-MM-DD HH:MM:SS.mmm`, the way log lines and the admin page show it.
export const formatTimestamp = (epochMs: number): string => {
    const offset = new Date(epochMs).getTimezoneOffset() * 6e4;
    return new Date(epochMs - offset).toISOString().replace('T', ' ').replace('Z', '');
};
