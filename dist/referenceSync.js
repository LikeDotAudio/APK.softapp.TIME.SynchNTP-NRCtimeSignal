"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ref = void 0;
exports.officialNow = officialNow;
exports.exchange = exchange;
exports.synchronise = synchronise;
exports.ref = {
    offsetMs: null,
    delayMs: null,
    sync: null,
    source: null,
    at: null
};
function officialNow() {
    return Date.now() + (exports.ref.offsetMs || 0);
}
async function exchange() {
    const t1 = Date.now();
    let answer;
    try {
        answer = await fetch('/api/time', { cache: 'no-store' }).then(r => r.json());
    }
    catch (err) {
        return null;
    }
    const t4 = Date.now();
    if (!answer || typeof answer.received_ms !== 'number')
        return null;
    const t2 = answer.received_ms;
    const t3 = answer.replied_ms;
    return {
        offset: ((t2 - t1) + (t3 - t4)) / 2,
        delay: Math.max(0, (t4 - t1) - (t3 - t2)),
        sync: answer.sync || null,
        at: t4
    };
}
async function synchronise(samples = 5, onUpdate) {
    const got = [];
    for (let i = 0; i < samples; i++) {
        const sample = await exchange();
        if (sample)
            got.push(sample);
        if (i < samples - 1)
            await new Promise(r => setTimeout(r, 90));
    }
    if (!got.length) {
        if (onUpdate)
            onUpdate();
        return;
    }
    const best = got.reduce((a, b) => (b.delay < a.delay ? b : a));
    exports.ref.offsetMs = best.offset;
    exports.ref.delayMs = best.delay;
    exports.ref.sync = best.sync;
    exports.ref.source = best.sync && best.sync.source;
    exports.ref.at = best.at;
    if (onUpdate)
        onUpdate();
}
