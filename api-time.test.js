// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* The `/api/time` contract, held against the server that answers it.

   Both clock pages (this one and TIME.nrc) read `/api/time` through
   `dist/timeApi.js`. A change to WEB.OsApi's `server_time()` used to degrade
   them to "unverified" with no test failing anywhere. This runs the REAL
   `server_time()` (WEB.OsApi/SRC/osapi/clock.py, found beside this checkout in
   the monorepo) and parses its answer with the page's own `parseTimeReply`.

     npm test                      (or: node api-time.test.js)
     API_TIME_URL=http://<node>/api/time node api-time.test.js   also asks a live node

   Outside the monorepo the OsApi source is absent: that case is reported as
   SKIPPED, not passed. */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTimeReply, sampleFrom, bestOf, exchange, TIME_REPLY_VERSION } from './dist/timeApi.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OSAPI_SRC = path.resolve(HERE, '../../../WEB.OsApi/SRC');

let failed = 0;
const ok = (name, condition, detail) => {
    if (condition) { console.log(`  ✓ ${name}`); return; }
    failed++;
    console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ''}`);
};

/* ------------------------------------------------ the parser's own rules */
{
    const good = { received_ms: 1000.5, replied_ms: 1001.25, resolution_ns: 1, sync: { synchronised: null } };
    ok('a v1 reply (no v) parses', 'reply' in parseTimeReply(good));
    ok('an explicit v:1 parses', 'reply' in parseTimeReply({ ...good, v: 1 }));
    const v2 = parseTimeReply({ ...good, v: 2 });
    ok('an unknown version is refused by name', 'why' in v2 && /version 2/.test(v2.why), JSON.stringify(v2));
    ok('a missing received_ms is refused', 'why' in parseTimeReply({ replied_ms: 1 }));
    ok('a string replied_ms is refused', 'why' in parseTimeReply({ received_ms: 1, replied_ms: '1' }));
    ok('sync.synchronised must be true/false/null',
       'why' in parseTimeReply({ ...good, sync: { synchronised: 'yes' } }));
    const s = sampleFrom(100, 140, parseTimeReply({ received_ms: 1120, replied_ms: 1121 }).reply);
    ok('offset and delay are the NTP formulas', s.offset === 1000.5 && s.delay === 39, JSON.stringify(s));
}

/* ------------------------------------------- the burst keeps the quickest */
{
    let n = 0;
    const replies = [{ received_ms: 'bad' }, { received_ms: 5, replied_ms: 5 }];
    const fake = () => Promise.resolve({ json: () => replies[Math.min(n++, 1)] });
    const best = await bestOf(2, fake, 0);
    ok('a burst survives a refused sample', 'sample' in best, JSON.stringify(best));
    const none = await bestOf(1, () => Promise.resolve({ json: () => ({ v: 9 }) }), 0);
    ok('an all-refused burst says why', 'why' in none && /version 9/.test(none.why), JSON.stringify(none));
    const down = await exchange(() => Promise.reject(new Error('offline')));
    ok('an unreachable host is a reason, not a throw', 'why' in down && /offline/.test(down.why));
    const html = await exchange(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('x')) }));
    ok('a 404 says HTTP 404, not "not reached"', 'why' in html && /HTTP 404/.test(html.why), JSON.stringify(html));
    const junk = await exchange(() => Promise.resolve({ ok: true, json: () => Promise.reject(new Error('x')) }));
    ok('a non-JSON answer says so', 'why' in junk && /did not answer JSON/.test(junk.why), JSON.stringify(junk));
}

/* --------------------------------------- the real server_time(), parsed */
if (fs.existsSync(path.join(OSAPI_SRC, 'osapi'))) {
    const py = spawnSync('python3', ['-c', [
        'import json, sys',
        'sys.path.insert(0, sys.argv[1])',
        'try:',
        '    from osapi.clock import server_time',
        'except ImportError:',
        '    from server import server_time',
        'print(json.dumps(server_time()))',
    ].join('\n'), OSAPI_SRC], { encoding: 'utf8', timeout: 30000 });
    if (py.status !== 0) {
        ok('WEB.OsApi server_time() runs', false, (py.stderr || '').trim().split('\n').slice(-3).join(' | '));
    } else {
        const answer = JSON.parse(py.stdout.trim().split('\n').pop());
        const parsed = parseTimeReply(answer);
        ok('the real server_time() answer parses as a v' + TIME_REPLY_VERSION + ' reply',
           'reply' in parsed, JSON.stringify(parsed));
        ok('received_ms ≤ replied_ms', answer.replied_ms >= answer.received_ms);
        ok('resolution_ns is a number', typeof answer.resolution_ns === 'number');
        ok('sync.synchronised is true / false / null',
           answer.sync && [true, false, null].includes(answer.sync.synchronised), JSON.stringify(answer.sync));
    }
} else {
    console.log(`  - SKIPPED: no WEB.OsApi source at ${OSAPI_SRC} (not inside the monorepo)`);
}

/* ------------------------------------------------ optionally, a live node */
if (process.env.API_TIME_URL) {
    const url = process.env.API_TIME_URL;
    const r = await exchange((_, init) => fetch(url, init));
    ok(`a live ${url} answers a parseable reply`, 'sample' in r, JSON.stringify(r));
}

console.log(failed ? `\n  ${failed} failed\n` : '\n  all good\n');
process.exit(failed ? 1 : 0);
