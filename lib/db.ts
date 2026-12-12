import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { parseState } from './state.ts';
import type { StructLogger } from './structLogger.ts';
import type { Clock } from './time.ts';

// Where the state database comes from: its file, its schema and the one-off
// import of the JSON state file that earlier versions wrote. Only this file
// and lib/store.ts touch the database.

// ---- schema ----

// One function per schema version, in order. Version N of the schema is what
// the first N of them make. A database of an older version is brought forward
// by the ones it has not seen yet; nothing here may ever be edited once it has
// been released, only added to.
//
// All times are milliseconds since the Unix epoch (UTC). All byte counts are
// bytes. docs/database.md describes every table for whoever wants to query it.
export type Migration = (db: DatabaseSync) => void;

export const MIGRATIONS: readonly Migration[] = [
    (db) => {
        db.exec(`
            CREATE TABLE meta (
                name TEXT PRIMARY KEY,
                value
            ) WITHOUT ROWID;

            CREATE TABLE invites (
                id TEXT PRIMARY KEY,
                token_hash TEXT NOT NULL UNIQUE,
                site TEXT NOT NULL,
                label TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                redeem_by INTEGER NOT NULL,
                access_ms INTEGER NOT NULL,
                idle_ms INTEGER,
                redeemed_at INTEGER,
                bound_ip TEXT,
                access_ends_at INTEGER,
                revoked_at INTEGER
            ) WITHOUT ROWID;

            CREATE TABLE whitelist_entries (
                site TEXT NOT NULL,
                ip TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                last_seen_at INTEGER NOT NULL,
                key_hash TEXT NOT NULL,
                country TEXT NOT NULL DEFAULT '',
                fixed_timeout_ms INTEGER,
                sliding_timeout_ms INTEGER,
                invite_id TEXT REFERENCES invites (id) ON DELETE CASCADE,
                devices INTEGER NOT NULL DEFAULT 0,
                requests INTEGER,
                bytes_down INTEGER,
                bytes_up INTEGER,
                traffic_first_at INTEGER,
                traffic_last_at INTEGER,
                PRIMARY KEY (site, ip)
            ) WITHOUT ROWID;
            CREATE INDEX whitelist_entries_invite ON whitelist_entries (invite_id) WHERE invite_id IS NOT NULL;

            CREATE TABLE traffic_5min (
                bucket INTEGER NOT NULL,
                site TEXT NOT NULL,
                key_label TEXT NOT NULL,
                ip TEXT NOT NULL,
                requests INTEGER NOT NULL,
                bytes_down INTEGER NOT NULL,
                bytes_up INTEGER NOT NULL,
                PRIMARY KEY (bucket, site, key_label, ip)
            ) WITHOUT ROWID;

            CREATE TABLE traffic_hour (
                bucket INTEGER NOT NULL,
                site TEXT NOT NULL,
                key_label TEXT NOT NULL,
                ip TEXT NOT NULL,
                requests INTEGER NOT NULL,
                bytes_down INTEGER NOT NULL,
                bytes_up INTEGER NOT NULL,
                PRIMARY KEY (bucket, site, key_label, ip)
            ) WITHOUT ROWID;

            CREATE TABLE traffic_day (
                bucket INTEGER NOT NULL,
                site TEXT NOT NULL,
                key_label TEXT NOT NULL,
                ip TEXT NOT NULL,
                requests INTEGER NOT NULL,
                bytes_down INTEGER NOT NULL,
                bytes_up INTEGER NOT NULL,
                PRIMARY KEY (bucket, site, key_label, ip)
            ) WITHOUT ROWID;

            CREATE TABLE activity (
                id INTEGER PRIMARY KEY,
                at INTEGER NOT NULL,
                kind TEXT NOT NULL,
                severity TEXT NOT NULL,
                site TEXT,
                ip TEXT,
                label TEXT,
                country TEXT,
                count INTEGER NOT NULL DEFAULT 1
            );
            CREATE INDEX activity_at ON activity (at);
        `);
    },
    // What the admin chose for the look of the admin pages (lib/preferences.ts):
    // one row per choice, none for a choice that was never made.
    (db) => {
        db.exec(`
            CREATE TABLE admin_preferences (
                name TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            ) WITHOUT ROWID;
        `);
    },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

// The tables a person may want to look at, for the Status page.
export const TABLES = [
    'whitelist_entries',
    'invites',
    'traffic_5min',
    'traffic_hour',
    'traffic_day',
    'activity',
    'admin_preferences',
] as const;

const transaction = <T>(db: DatabaseSync, action: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try {
        const result = action();
        db.exec('COMMIT');
        return result;
    } catch (e) {
        try {
            db.exec('ROLLBACK');
        } catch {
            // the failure that matters is the first one
        }
        throw e;
    }
};
export { transaction };

export const schemaVersionOf = (db: DatabaseSync): number => {
    const table = db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' AND name = 'schema_version'").get();
    if (!table) return 0;
    const row = db.prepare('SELECT MAX(version) AS version FROM schema_version').get();
    const version = row?.['version'];
    return typeof version === 'number' ? version : 0;
};

// Brings the schema up to the newest version this version knows, one version and
// one transaction at a time. An older database is never refused. A newer one
// is: this version cannot know what its tables mean.
export const migrate = (db: DatabaseSync, now: Clock, migrations: readonly Migration[] = MIGRATIONS): number => {
    const found = schemaVersionOf(db);
    if (found > migrations.length) {
        throw new Error(
            `it was written by a newer version of Nginx Pinhole (schema version ${found}; this one knows up to ${migrations.length}). Update Nginx Pinhole, or`,
        );
    }
    for (let version = found + 1; version <= migrations.length; version++) {
        const step = migrations[version - 1];
        if (!step) break;
        transaction(db, () => {
            db.exec(
                'CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)',
            );
            step(db);
            db.prepare('INSERT INTO schema_version (version, applied_at) VALUES (?, ?)').run(version, now());
        });
    }
    return migrations.length;
};

// ---- the file ----

const SQLITE_MAGIC = 'SQLite format 3\0';

type FileKind = 'missing' | 'empty' | 'sqlite' | 'other';

const kindOf = (file: string): FileKind => {
    let fd: number;
    try {
        fd = fs.openSync(file, 'r');
    } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return 'missing';
        throw new Error(`Cannot read STATE_FILE "${file}": ${e instanceof Error ? e.message : String(e)}`, {
            cause: e,
        });
    }
    try {
        const head = Buffer.alloc(SQLITE_MAGIC.length);
        const length = fs.readSync(fd, head, 0, head.length, 0);
        if (length === 0) return 'empty';
        return length === head.length && head.toString('latin1') === SQLITE_MAGIC ? 'sqlite' : 'other';
    } catch (e) {
        throw new Error(`Cannot read STATE_FILE "${file}": ${e instanceof Error ? e.message : String(e)}`, {
            cause: e,
        });
    } finally {
        fs.closeSync(fd);
    }
};

// The files SQLite keeps next to a database in WAL mode.
export const filesOf = (file: string): string[] => [file, `${file}-wal`, `${file}-shm`];

// The database lists visitors' addresses, so only Nginx Pinhole's user may read it.
// SQLite gives the -wal and -shm files the mode of the database itself; this
// also tightens a database that was made, or loosened, by someone else.
export const makePrivate = (file: string): void => {
    for (const each of filesOf(file)) {
        try {
            fs.chmodSync(each, 0o600);
        } catch (e) {
            if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
        }
    }
};

const PRAGMAS = `
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    PRAGMA temp_store = MEMORY;
`;

const notUsable = (file: string, reason: string, cause?: unknown): Error =>
    new Error(
        `STATE_FILE "${file}" is not usable: ${reason} ` +
            `move the file aside (for example to ${file}.bad) and start Nginx Pinhole again with an empty one. Nginx Pinhole will not replace it.`,
        { cause },
    );

const reasonOf = (e: unknown): string => {
    const message = e instanceof Error ? e.message : String(e);
    // the newer-schema message ends in "or", to read on into "move the file aside"
    return message.endsWith(', or') ? message : `${message.replace(/\.$/, '')}. If you want to start afresh,`;
};

const messageOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

// What SQLite (or the file system) said about the database, in words that
// name the file and say what to do. Damage is the one case where the file
// should be moved aside; a lock, a full disk or missing permissions are
// put right where they are.
export const explainDatabaseError = (file: string, e: unknown): Error => {
    const message = messageOf(e);
    const said = `(SQLite: "${message.replace(/\.$/, '')}")`;
    if (message.startsWith(`STATE_FILE "${file}"`) || message.startsWith(`Cannot write STATE_FILE "${file}"`)) {
        return e instanceof Error ? e : new Error(message);
    }
    if (/malformed|not a database|SQLITE_CORRUPT|SQLITE_NOTADB/i.test(message)) {
        return notUsable(file, `it is damaged ${said}. If you have a backup, put it back; otherwise,`, e);
    }
    if (/database is locked|SQLITE_BUSY|SQLITE_LOCKED/i.test(message)) {
        return new Error(
            `STATE_FILE "${file}" is locked by another process that is writing to it ${said}. ` +
                'Close that process and start Nginx Pinhole again (to look at the database while Nginx Pinhole runs, open it with sqlite3 -readonly).',
            { cause: e },
        );
    }
    if (/disk is full|SQLITE_FULL|ENOSPC/i.test(message)) {
        return new Error(
            `Cannot write STATE_FILE "${file}": the disk that holds it is full ${said}. Free some space on it and start Nginx Pinhole again.`,
            { cause: e },
        );
    }
    if (
        /readonly|read-only|EROFS|EACCES|EPERM|unable to open|disk I\/O error|SQLITE_IOERR|SQLITE_CANTOPEN/i.test(
            message,
        )
    ) {
        return new Error(
            `Cannot write STATE_FILE "${file}" ${said}. Check that the file and its directory belong to the user Nginx Pinhole runs as and can be written, and that the disk is not mounted read-only.`,
            { cause: e },
        );
    }
    return notUsable(file, reasonOf(e), e);
};

// Opens (and makes, when it is not there) the database in `file`, or one in
// memory when no file is given, and brings its schema up to date. The same
// code runs on both, so the only difference is what a restart keeps.
export const openDatabase = (
    file: string | undefined,
    now: Clock,
    migrations: readonly Migration[] = MIGRATIONS,
): DatabaseSync => {
    if (file === undefined) {
        const db = new DatabaseSync(':memory:');
        db.exec(PRAGMAS);
        migrate(db, now, migrations);
        return db;
    }
    // made here, not by SQLite, so that it is private from its first byte
    // whatever the umask is; an empty file is an empty database
    try {
        fs.closeSync(fs.openSync(file, 'a', 0o600));
        fs.chmodSync(file, 0o600);
    } catch (e) {
        throw new Error(`Cannot write STATE_FILE "${file}": ${e instanceof Error ? e.message : String(e)}`, {
            cause: e,
        });
    }
    let db: DatabaseSync | undefined;
    try {
        db = new DatabaseSync(file);
        db.exec(PRAGMAS);
        migrate(db, now, migrations);
        makePrivate(file);
        return db;
    } catch (e) {
        try {
            db?.close();
        } catch {
            // the failure that matters is the first one
        }
        throw explainDatabaseError(file, e);
    }
};

// ---- the JSON state file of earlier versions ----

// state.json -> state.db; anything else gets ".db" added
export const databaseNextTo = (file: string): string =>
    /\.json$/i.test(file) ? file.replace(/\.json$/i, '.db') : `${file}.db`;

const looksLikeDatabaseName = (file: string): boolean => /\.(db|sqlite3?)$/i.test(file);

const pad = (n: number): string => String(n).padStart(2, '0');

const importedName = (file: string, nowMs: number): string => {
    const date = new Date(nowMs);
    const base = `${file}.imported-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    let name = base;
    for (let n = 2; fs.existsSync(name); n++) name = `${base}.${n}`;
    return name;
};

// Makes a database at `target` out of the JSON document `text`. It is built
// under another name and renamed when complete, so a crash never leaves half
// an import where a database is expected.
const importJson = (file: string, text: string, target: string, now: Clock): { entries: number; invites: number } => {
    let parsed: ReturnType<typeof parseState>;
    try {
        parsed = parseState(text);
    } catch (e) {
        throw notUsable(file, reasonOf(e), e);
    }
    const building = `${target}.importing`;
    for (const leftover of [building, `${building}-journal`]) fs.rmSync(leftover, { force: true });
    fs.closeSync(fs.openSync(building, 'a', 0o600));
    const db = new DatabaseSync(building);
    let entries = 0;
    try {
        migrate(db, now);
        transaction(db, () => {
            db.prepare("INSERT INTO meta (name, value) VALUES ('salt', ?)").run(parsed.salt);
            const addInvite = db.prepare(
                `INSERT INTO invites (id, token_hash, site, label, created_at, redeem_by, access_ms, idle_ms,
                    redeemed_at, bound_ip, access_ends_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            );
            const ids = new Set<string>();
            for (const invite of parsed.invites) {
                ids.add(invite.id);
                addInvite.run(
                    invite.id,
                    invite.tokenHash,
                    invite.site,
                    invite.label,
                    invite.createdAt,
                    invite.redeemBy,
                    invite.accessMs,
                    invite.idle === 'default' ? null : invite.idle === 'none' ? 0 : invite.idle,
                    invite.redeemedAt ?? null,
                    invite.boundIp ?? null,
                    invite.accessEndsAt ?? null,
                    invite.revokedAt ?? null,
                );
            }
            const addEntry = db.prepare(
                `INSERT INTO whitelist_entries (site, ip, created_at, last_seen_at, key_hash, country,
                    fixed_timeout_ms, sliding_timeout_ms, invite_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            );
            for (const [site, whitelist] of Object.entries(parsed.whitelists)) {
                for (const [ip, entry] of Object.entries(whitelist)) {
                    // an entry made by an invite that is gone would be dropped at the next start anyway
                    if (entry.inviteId !== undefined && !ids.has(entry.inviteId)) continue;
                    addEntry.run(
                        site,
                        ip,
                        entry.createdAt,
                        entry.lastModifiedAt,
                        entry.keyHash,
                        entry.countryCode,
                        entry.fixedTimeout ?? null,
                        entry.slidingTimeout ?? null,
                        entry.inviteId ?? null,
                    );
                    entries++;
                }
            }
        });
    } finally {
        db.close();
    }
    fs.renameSync(building, target);
    return { entries, invites: parsed.invites.length };
};

// Decides which file holds the database for a given STATE_FILE, importing the
// JSON state file of an earlier version when that is what STATE_FILE names:
//
// - a SQLite database, an empty file or nothing at all: that path is the database;
// - a JSON state file: it is imported once into a database next to it
//   (state.json -> state.db), renamed to "<name>.imported-<date>" and never
//   deleted, and the database is used from then on;
// - nothing, but a database from such an import is next to it: STATE_FILE was
//   not updated after the import, so that database is used.
//
// Anything else is refused, so that a file Nginx Pinhole does not understand is never
// replaced by an empty database.
export const resolveStateFile = (file: string, now: Clock, logger: StructLogger): string => {
    const kind = kindOf(file);
    if (kind === 'sqlite' || kind === 'empty') return file;
    const target = databaseNextTo(file);
    if (kind === 'missing') {
        if (!looksLikeDatabaseName(file) && kindOf(target) === 'sqlite') {
            logger.notice(
                `STATE_FILE "${file}" does not exist, but the database ${target} that was made from it does: using that. Set STATE_FILE=${target}.`,
            );
            return target;
        }
        return file;
    }

    let text: string;
    try {
        text = fs.readFileSync(file, 'utf8');
    } catch (e) {
        throw new Error(`Cannot read STATE_FILE "${file}": ${e instanceof Error ? e.message : String(e)}`, {
            cause: e,
        });
    }
    // A JSON state file is one object. Anything else that is not a database
    // either is most likely a database whose first bytes were overwritten.
    if (!/^\s*\{/.test(text)) {
        throw notUsable(
            file,
            'it is neither a SQLite database nor a JSON state file of an earlier version of Nginx Pinhole; it may be a damaged database. If you have a backup, put it back; otherwise,',
        );
    }
    if (kindOf(target) !== 'missing') {
        // which of the two is the truth cannot be told from here
        try {
            parseState(text);
        } catch (e) {
            throw notUsable(file, reasonOf(e), e);
        }
        throw new Error(
            `STATE_FILE "${file}" is a JSON state file of an earlier version of Nginx Pinhole, and ${target}, where it would be imported, already exists. ` +
                `Set STATE_FILE=${target} to use that database, or move the file aside that you do not want.`,
        );
    }
    const counts = importJson(file, text, target, now);
    const kept = importedName(file, now());
    fs.renameSync(file, kept);
    logger.notice(
        `Imported the JSON state file ${file} into the database ${target} (${counts.entries} whitelist ${counts.entries === 1 ? 'entry' : 'entries'}, ${counts.invites} ${counts.invites === 1 ? 'invite' : 'invites'}). ` +
            `The JSON file was kept as ${kept} and is no longer used; delete it when you are happy. Set STATE_FILE=${target}.`,
    );
    return target;
};
