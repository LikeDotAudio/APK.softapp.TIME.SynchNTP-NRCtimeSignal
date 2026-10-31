// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* The one `/api/time` client.

   Two pages measure this browser against the host's clock: this one (the NRC
   time signal) and TIME.nrc (Official Time). Each used to carry its own copy of
   the NTP-style exchange, so a fix to one — the sample spacing, the delay clamp,
   a renamed field — did not reach the other. Both now load this module (TIME.nrc
   imports `dist/referenceSync.js`, which builds on it).

   THE REPLY CONTRACT (WEB.OsApi `osapi/clock.py`, `server_time()`):
     received_ms   number   the host's clock when the request arrived
     replied_ms    number   … when the answer left (read as late as possible)
     resolution_ns number   the host clock's resolution (optional)
     sync          object   { synchronised: true | false | null, source, … } or absent
     v             number   reply version; absent = 1. Anything else is refused,
                            by name, rather than half-read.
   `api-time.test.js` pins this against the real `server_time()`. */

export const API_TIME = '/api/time';
export const TIME_REPLY_VERSION = 1;
/* Spaced rather than fired at once: simultaneous requests queue behind each
   other in the browser's connection pool and measure that queue instead of the
   network. */
export const SAMPLE_SPACING_MS = 90;

export interface TimeSync {
    synchronised?: boolean | null;
    source?: string | null;
    [key: string]: unknown;
}

export interface TimeReply {
    v: number;
    receivedMs: number;
    repliedMs: number;
    resolutionNs: number | null;
    sync: TimeSync | null;
}

export interface TimeSample {
    offset: number;
    delay: number;
    sync: TimeSync | null;
    resolutionNs: number | null;
    at: number;
}

const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/* An answer → a reply, or the reason it is not one. */
export function parseTimeReply(answer: any): { reply: TimeReply } | { why: string } {
    if (!answer || typeof answer !== 'object') return { why: `${API_TIME} did not answer with an object` };
    const v = answer.v === undefined ? 1 : answer.v;
    if (v !== TIME_REPLY_VERSION) return { why: `${API_TIME} answered version ${JSON.stringify(v)}; this page reads ${TIME_REPLY_VERSION}` };
    if (!isNum(answer.received_ms)) return { why: `${API_TIME} has no numeric received_ms` };
    if (!isNum(answer.replied_ms)) return { why: `${API_TIME} has no numeric replied_ms` };
    if (answer.resolution_ns !== undefined && !isNum(answer.resolution_ns)) {
        return { why: `${API_TIME} resolution_ns is not a number` };
    }
    let sync: TimeSync | null = null;
    if (answer.sync !== undefined && answer.sync !== null) {
        if (typeof answer.sync !== 'object') return { why: `${API_TIME} sync is not an object` };
        const s = answer.sync.synchronised;
        if (!(s === true || s === false || s === null || s === undefined)) {
            return { why: `${API_TIME} sync.synchronised is not true/false/null` };
        }
        sync = answer.sync;
    }
    return { reply: {
        v,
        receivedMs: answer.received_ms,
        repliedMs: answer.replied_ms,
        resolutionNs: isNum(answer.resolution_ns) ? answer.resolution_ns : null,
        sync,
    } };
}

/* The four timestamps → offset and round-trip delay, the way NTP has since 1985.
   t1/t4 are this browser's send/receive, t2/t3 the host's. */
export function sampleFrom(t1: number, t4: number, reply: TimeReply): TimeSample {
    const t2 = reply.receivedMs;
    const t3 = reply.repliedMs;
    return {
        offset: ((t2 - t1) + (t3 - t4)) / 2,
        delay: Math.max(0, (t4 - t1) - (t3 - t2)),
        sync: reply.sync,
        resolutionNs: reply.resolutionNs,
        at: t4,
    };
}

/* One exchange. Never throws: a lost sample is not an error, a burst that
   loses every one is — and `why` says what the last refusal was. */
export async function exchange(fetchImpl: typeof fetch = fetch): Promise<{ sample: TimeSample } | { why: string }> {
    const t1 = Date.now();
    let response: any;
    try {
        response = await fetchImpl(API_TIME, { cache: 'no-store' });
    } catch (err: any) {
        return { why: `${API_TIME} was not reached (${err && err.message || err})` };
    }
    const t4 = Date.now();
    if (response && response.ok === false) return { why: `${API_TIME} answered HTTP ${response.status}` };
    let answer: any;
    try {
        answer = await response.json();
    } catch (err: any) {
        return { why: `${API_TIME} did not answer JSON` };
    }
    const parsed = parseTimeReply(answer);
    if ('why' in parsed) return parsed;
    return { sample: sampleFrom(t1, t4, parsed.reply) };
}

/* A burst, keeping the quickest. A mean would let one slow sample drag the
   answer; the minimum-delay sample is the one least distorted by the trip. */
export async function bestOf(samples: number, fetchImpl: typeof fetch = fetch,
                             spacingMs = SAMPLE_SPACING_MS): Promise<{ sample: TimeSample } | { why: string }> {
    const got: TimeSample[] = [];
    let why = `${API_TIME} did not answer`;
    for (let i = 0; i < samples; i++) {
        const r = await exchange(fetchImpl);
        if ('sample' in r) got.push(r.sample); else why = r.why;
        if (i < samples - 1) await new Promise(res => setTimeout(res, spacingMs));
    }
    if (!got.length) return { why };
    return { sample: got.reduce((a, b) => (b.delay < a.delay ? b : a)) };
}
