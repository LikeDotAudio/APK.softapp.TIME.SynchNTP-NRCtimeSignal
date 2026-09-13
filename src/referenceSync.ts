import { TimeReference } from './types.js';

export const ref: TimeReference = {
    offsetMs: null,
    delayMs: null,
    sync: null,
    source: null,
    at: null
};

export function officialNow(): number {
    return Date.now() + (ref.offsetMs || 0);
}

export async function exchange() {
    const t1 = Date.now();
    let answer: any;
    try {
        answer = await fetch('/api/time', { cache: 'no-store' }).then(r => r.json());
    } catch (err) {
        return null;
    }
    const t4 = Date.now();
    if (!answer || typeof answer.received_ms !== 'number') return null;

    const t2 = answer.received_ms;
    const t3 = answer.replied_ms;
    return {
        offset: ((t2 - t1) + (t3 - t4)) / 2,
        delay: Math.max(0, (t4 - t1) - (t3 - t2)),
        sync: answer.sync || null,
        at: t4
    };
}

export async function synchronise(samples = 5, onUpdate?: () => void) {
    const got: any[] = [];
    for (let i = 0; i < samples; i++) {
        const sample = await exchange();
        if (sample) got.push(sample);
        if (i < samples - 1) await new Promise(r => setTimeout(r, 90));
    }
    if (!got.length) {
        if (onUpdate) onUpdate();
        return;
    }

    const best = got.reduce((a, b) => (b.delay < a.delay ? b : a));
    ref.offsetMs = best.offset;
    ref.delayMs = best.delay;
    ref.sync = best.sync;
    ref.source = best.sync && best.sync.source;
    ref.at = best.at;
    if (onUpdate) onUpdate();
}
