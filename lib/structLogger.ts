export const LOG_LEVELS = ['debug', 'info', 'notice', 'warn', 'error', 'crit'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export const isLogLevel = (value: unknown): value is LogLevel => LOG_LEVELS.some((level) => level === value);

const RESERVED_META_NAMES = new Set(['ts', 'level', 'msg', 'meta']);

interface LogLine {
    ts: string;
    level: LogLevel;
    meta?: Record<string, unknown>;
    msg?: string[];
}

// Collects what is known about one request and prints it as a single JSON
// line when a level method is called (`ts`, `level`, then `meta` and `msg`
// when there are any). Whether the line is printed depends on the configured
// level, unless `elevate()` raised the bar for this one flush.
export class StructLogger {
    readonly #makeTimestamp: () => string;
    readonly #level: LogLevel;
    readonly #rank: number;
    // secrets known before the request (shared by all loggers, not copied) ...
    readonly #alwaysScrub: readonly string[];
    // ... and the ones this request brought with it, longest first
    readonly #scrubStrings: string[] = [];
    readonly #messages: string[][] = [];
    readonly #metadata = new Map<string, unknown>();
    #elevateToRank = NaN;

    // An unknown `logLevel` falls back to "info". `alwaysScrub` is hidden in
    // everything this logger prints; list longer secrets first.
    constructor(logLevel: string, makeTimestamp: () => string, alwaysScrub: readonly string[] = []) {
        this.#makeTimestamp = makeTimestamp;
        this.#alwaysScrub = alwaysScrub;
        this.#level = isLogLevel(logLevel) ? logLevel : 'info';
        this.#rank = LOG_LEVELS.indexOf(this.#level);
    }

    getLogLevel(): LogLevel {
        return this.#level;
    }

    // With `scrub`, the value is turned into a string and the registered secrets are hidden in it.
    addMeta(name: string, value: unknown, scrub = false): void {
        if (RESERVED_META_NAMES.has(name)) return;
        this.#metadata.set(name, scrub ? this.#scrub(String(value)) : value);
    }

    // From now on this string is replaced by [REDACTED] in queued messages and scrubbed metadata.
    addScrubString(secret: string): void {
        if (!secret) return;
        this.#scrubStrings.push(secret);
        this.#scrubStrings.sort((a, b) => b.length - a.length);
    }

    // Adds to the message of the next flush without printing anything yet.
    queue(...args: unknown[]): void {
        this.#messages.push(args.map((value) => this.#scrub(String(value))));
    }

    // Makes the next flush print if `level` is at or above the configured
    // level, whatever level the flush itself has.
    elevate(level: LogLevel): void {
        this.#elevateToRank = LOG_LEVELS.indexOf(level);
    }

    debug(...messages: unknown[]): void {
        this.#flush('debug', messages);
    }

    info(...messages: unknown[]): void {
        this.#flush('info', messages);
    }

    notice(...messages: unknown[]): void {
        this.#flush('notice', messages);
    }

    warn(...messages: unknown[]): void {
        this.#flush('warn', messages);
    }

    error(...messages: unknown[]): void {
        this.#flush('error', messages);
    }

    crit(...messages: unknown[]): void {
        this.#flush('crit', messages);
    }

    #scrub(text: string): string {
        const hide = (scrubbed: string, secret: string) => scrubbed.replaceAll(secret, '[REDACTED]');
        return this.#scrubStrings.reduce(hide, this.#alwaysScrub.reduce(hide, text));
    }

    // Prints (when the level allows it) and always clears the queued messages
    // and any elevation, so one request's state never leaks into its next line.
    #flush(level: LogLevel, messages: unknown[]): void {
        const elevated = this.#elevateToRank >= this.#rank;
        if (elevated || LOG_LEVELS.indexOf(level) >= this.#rank) {
            this.queue(...messages);
            this.#print(level, this.#messages.flat());
        }
        this.#messages.length = 0;
        this.#elevateToRank = NaN;
    }

    #print(level: LogLevel, messages: string[]): void {
        const line: LogLine = { ts: this.#makeTimestamp(), level };
        if (this.#metadata.size > 0) {
            line.meta = Object.fromEntries(this.#metadata);
        }
        if (messages.length > 0) {
            line.msg = messages;
        }
        console.log(JSON.stringify(line));
    }
}
