import Router from './router.js';
import StructLogger from './structLogger.js';
import { URL } from 'node:url';
import { Reader } from 'mmdb-lib';
import { parseRange } from './cidr.js';
import * as timeLib from "./time.js";
import crypto from 'node:crypto';
import Throttle from './throttle.js';

const F = {
    mapFactory: () => { return new Map(); },
    routerFactory: (options) => new Router(options),
    mmdbReaderFactory: (buffer) => new Reader(buffer),
    dateFactory: (timestamp) => { return timestamp ? new Date(timestamp) : new Date(); },
    urlFactory: (uri, base) => new URL(uri, base),
    // a range object with contains(ip); throws on anything that is not an IP or CIDR range
    netmaskFactory: parseRange,
    randomTokenFactory: () => crypto.randomBytes(24).toString('base64url'),
    // constant-time comparison; hashing first hides the length as well
    tokenCheckerFactory: (expected) => {
        const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();
        const expectedDigest = digest(expected);
        return (given) => crypto.timingSafeEqual(digest(given), expectedDigest);
    },
};

F.tsMaker = () => timeLib.logTimestamp(F.dateFactory);
F.throttleFactory = () => new Throttle(F.dateFactory);
F.structLoggerFactory = (logLevel, definedLevels) => new StructLogger(logLevel, definedLevels, F.tsMaker);

export default F;
