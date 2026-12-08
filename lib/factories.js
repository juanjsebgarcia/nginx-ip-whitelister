import Crumbware from "crumbware";
import StructLogger from './structLogger.js';
import { URL } from 'node:url';
import { Reader } from 'mmdb-lib';
import { Netmask } from 'netmask';
import http from 'node:http';
import * as timeLib from "./time.js";
import crypto from 'node:crypto';
import Throttle from './throttle.js';

const F = {
    mapFactory: () => { return new Map(); },
    crumbwareFactory: () => {
        const server = http.createServer();
        // Crumbware parses the URL outside its error handling, so an unparsable
        // request line or Host header would leave the connection hanging.
        // This listener runs first and turns such requests into a flagged,
        // parsable one that the app answers with 400.
        server.on('request', (req) => {
            try {
                new URL(req.url, `http://${req.headers.host}`);
            }
            catch {
                req.badRequest = true;
                req.url = '/';
                req.headers.host = 'invalid.invalid';
            }
        });
        return new Crumbware(server, URL);
    },
    mmdbReaderFactory: (buffer) => new Reader(buffer),
    dateFactory: (timestamp) => { return timestamp ? new Date(timestamp) : new Date(); },
    urlFactory: (uri, base) => new URL(uri, base),
    netmaskFactory: (netmaskNotation) => new Netmask(netmaskNotation),
    randomTokenFactory: () => crypto.randomBytes(24).toString('base64url'),
    tokenCheckerFactory: (expected) => (given) => {
        const a = Buffer.from(String(given));
        const b = Buffer.from(expected);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
    },
};

F.tsMaker = () => timeLib.logTimestamp(F.dateFactory);
F.throttleFactory = () => new Throttle(F.netmaskFactory, F.dateFactory);
F.structLoggerFactory = (logLevel, definedLevels) => new StructLogger(logLevel, definedLevels, F.tsMaker);

export default F;
