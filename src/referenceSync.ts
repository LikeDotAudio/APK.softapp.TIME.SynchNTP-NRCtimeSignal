// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* This browser's offset from the host's clock of record, held in one place.
   Shared: TIME.nrc (Official Time) imports this built module rather than
   carrying its own exchange. The wire rules are in timeApi.ts. */
import { TimeReference } from './types.js';
import { bestOf } from './timeApi.js';

export { API_TIME, TIME_REPLY_VERSION, parseTimeReply, sampleFrom, exchange, bestOf } from './timeApi.js';

export const ref: TimeReference = {
    offsetMs: null,
    delayMs: null,
    sync: null,
    source: null,
    resolutionNs: null,
    at: null,
    failed: null
};

export function officialNow(): number {
    return Date.now() + (ref.offsetMs || 0);
}

/* Measure, keep the quickest, and say why when nothing could be measured. A
   failed burst leaves the previous offset alone: a stale measured offset is
   still very nearly true; a reset would claim the browser's clock is right. */
export async function synchronise(samples = 5, onUpdate?: () => void, fetchImpl: typeof fetch = fetch) {
    const r = await bestOf(samples, fetchImpl);
    if ('why' in r) {
        ref.failed = r.why;
    } else {
        const best = r.sample;
        ref.offsetMs = best.offset;
        ref.delayMs = best.delay;
        ref.sync = best.sync;
        ref.source = (best.sync && (best.sync.source as string | undefined)) || null;
        ref.resolutionNs = best.resolutionNs;
        ref.at = best.at;
        ref.failed = null;
    }
    if (onUpdate) onUpdate();
}
