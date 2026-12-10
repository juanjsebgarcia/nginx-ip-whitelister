// Runs in the lab's state-tool container (lab/faults/state-tool.yaml), which
// shares Nginx Pinhole's state volume. One command per call, JSON out:
//
//   inspect <file>          what the database holds that decides who is let in,
//                           read the way docs/database.md says is safe while it runs
//   lock <file> <seconds>   holds a write transaction open, as a sqlite3 shell
//                           left at `BEGIN IMMEDIATE;` would
//   fill <file>             writes zeros until the disk is full
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const [command, file = '', extra] = process.argv.slice(2);

const out = (value: unknown): void => {
    process.stdout.write(`${JSON.stringify(value)}\n`);
};

const inspect = (): void => {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
        db.exec('PRAGMA busy_timeout = 2000');
        const check = db.prepare('PRAGMA quick_check').all();
        out({
            check: check.map((row) => Object.values(row)[0]).join('; '),
            entries: db.prepare('SELECT site, ip, invite_id AS invite FROM whitelist_entries ORDER BY site, ip').all(),
            invites: db
                .prepare(
                    'SELECT id, site, redeemed_at AS redeemedAt, bound_ip AS boundIp, revoked_at AS revokedAt FROM invites',
                )
                .all(),
            activity: db.prepare('SELECT COUNT(*) AS n FROM activity').get()?.['n'],
            traffic: db.prepare('SELECT COALESCE(SUM(requests), 0) AS n FROM traffic_day').get()?.['n'],
        });
    } finally {
        db.close();
    }
};

const lock = (): void => {
    const db = new DatabaseSync(file);
    db.exec('BEGIN IMMEDIATE');
    out({ locked: true });
    // sleeps without a timer, so nothing else runs meanwhile
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Number(extra ?? '10') * 1000);
    db.exec('ROLLBACK');
    db.close();
};

const fill = (): void => {
    const fd = fs.openSync(file, 'w');
    const block = Buffer.alloc(4096);
    let written = 0;
    try {
        for (;;) written += fs.writeSync(fd, block);
    } catch (error) {
        out({ written, stoppedBy: (error as NodeJS.ErrnoException).code });
    } finally {
        fs.closeSync(fd);
    }
};

try {
    if (command === 'inspect') inspect();
    else if (command === 'lock') lock();
    else if (command === 'fill') fill();
    else throw new Error(`unknown command ${command ?? ''}`);
} catch (error) {
    out({ error: error instanceof Error ? error.message : String(error) });
}
