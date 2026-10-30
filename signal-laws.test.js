// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* The two laws of this page's header that a grep cannot hold.

   `check_time_collection.py` already holds the two static ones — no timer
   reaches a `start(` call, and the wall→audio mapping still runs off
   `AudioContext.currentTime`. Both are answerable by reading the source. These
   two are not:

     THERE IS NO OMITTED PIP. The half-minute gap belongs to CHU and to WWV, and
     putting one here would produce a signal that sounds nearly right, which the
     header calls the worst kind. Asserting that means asserting the SCHEDULE
     — the array of bursts a real pass generates — and not that the string
     `29` is absent from the file, which it would be either way.

     THE RAMP IS 5 ms AT BOTH ENDS. The header argues it: a tone switched on
     abruptly produces a click that is the loudest transient in the burst, so a
     listener keys off the click rather than the tone. A number in a constant
     is not the number the envelope uses; the envelope is what is asserted.

   So the page's own script is run, against a stub `AudioContext` that records
   every edge instead of playing it, and the assertions are over what came out.
   Nothing here restates the arithmetic — `secondKind`, `schedulePass` and
   `scheduleBurst` are the shipped functions.

       node PODS/POD.THIN/Softapps/TIME/TIME.SynchNTP-NRCtimeSignal/signal-laws.test.js
*/
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const PAGE = path.join(__dirname, 'index.html');

let failed = 0;
const ok = (name, condition, detail) => {
    if (condition) { console.log(`  ✓ ${name}`); return; }
    failed++;
    console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ''}`);
};

/* ------------------------------------------------------- the stub context

   Everything the page touches on the way to being loaded, and nothing more. An
   element answers to whatever is asked of it: the page is a single file with a
   known DOM, so a stub that pretended to know which ids exist would be a second
   copy of the markup to keep in step. */
function element() {
    const node = {
        value: '0', textContent: '', hidden: false, disabled: false, checked: false,
        style: {}, dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        attributes: {},
        setAttribute(k, v) { this.attributes[k] = v; },
        getAttribute(k) { return this.attributes[k]; },
        removeAttribute(k) { delete this.attributes[k]; },
        appendChild(child) { this.children.push(child); return child; },
        append() {}, remove() {}, addEventListener() {}, removeEventListener() {},
        querySelector: () => element(), querySelectorAll: () => [],
        children: [],
    };
    return node;
}

/* Every edge the page places, in the order it placed it. This is the record the
   assertions are made against — a burst is what the audio graph was told, not
   what the scheduler meant. */
const placed = [];

function stubContext() {
    const ctx = {
        currentTime: 0,
        sampleRate: 48000,
        state: 'running',
        destination: {},
        resume: () => Promise.resolve(),
        createOscillator() {
            const osc = {
                type: '', frequency: { value: 0 },
                connect() {}, disconnect() {}, onended: null,
                start(when) { osc._start = when; },
                stop(when) { osc._stop = when; },
            };
            osc._shape = null;
            ctx._pending = osc;
            return osc;
        },
        createGain() {
            const events = [];
            const gain = {
                value: 0,
                setValueAtTime(v, t) { events.push({ op: 'set', v, t }); },
                linearRampToValueAtTime(v, t) { events.push({ op: 'ramp', v, t }); },
                setValueCurveAtTime(curve, t, dur) {
                    events.push({ op: 'curve', curve, t, dur });
                },
                cancelScheduledValues() { events.length = 0; },
            };
            return { gain, events, connect() {}, disconnect() {} };
        },
    };
    return ctx;
}

/* One AudioContext for the whole run, so `scheduleBurst` and `schedulePass`
   place their edges into the same recorder. */
const audioCtx = stubContext();

/* `scheduleBurst` builds an oscillator and a gain and wires them together, so
   the pairing is recovered by watching `connect` rather than by guessing. The
   simplest honest way to do that is to record each burst as it is built. */
const origGain = audioCtx.createGain.bind(audioCtx);
const origOsc = audioCtx.createOscillator.bind(audioCtx);
audioCtx.createOscillator = () => {
    const osc = origOsc();
    placed.push({ osc, shape: null });
    return osc;
};
audioCtx.createGain = () => {
    const node = origGain();
    /* The master gain is made once, before any burst; a burst's shape gain is
       made immediately after its oscillator. */
    const open = placed.length && placed[placed.length - 1].shape === null;
    if (open) placed[placed.length - 1].shape = node;
    return node;
};

const byId = {};
const doc = {
    hidden: false,
    getElementById: (id) => byId[id] || (byId[id] = element()),
    createElement: () => element(),
    querySelector: () => element(),
    querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {},
    body: element(),
};

const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    document: doc,
    window: { addEventListener() {}, removeEventListener() {},
              location: { protocol: 'https:', hostname: 'bench.local', host: 'bench.local' } },
    navigator: { onLine: true },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    /* No timers fire. The page's own header argues that a timer cannot place an
       edge, so a test that let one run would be testing the thing the design
       forbids. Every pass here is driven by hand. */
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    /* No server and no broker. Both legs are the page's stated fallback — it
       plays on this browser's clock and says so — and the laws under test hold
       either way, which is worth knowing. */
    fetch: () => Promise.reject(new Error('no server in this harness')),
    AudioContext: function () { return audioCtx; },
    Date, Math, JSON, Number, String, Array, Object, Map, Set, Promise, Error,
    isFinite, parseInt, parseFloat, Float32Array,
};
sandbox.globalThis = sandbox;
sandbox.webkitAudioContext = sandbox.AudioContext;
vm.createContext(sandbox);

/* The page's one script block, plus an epilogue in the SAME lexical scope —
   `const` and `function` at the top level of a script do not land on the global
   object, so the only way to reach them is from inside. */
const html = fs.readFileSync(PAGE, 'utf8');
const script = /<script>([\s\S]*?)<\/script>/.exec(html);
if (!script) {
    console.log('  ✗ no <script> block in index.html');
    process.exit(1);
}
const EXPORTS = ['SIGNAL', 'SILENCE_CHOICES', 'secondKind', 'scheduleBurst',
                 'schedulePass', 'minuteSounds', 'nextMarkAfter', 'run',
                 'RISE', 'FALL', 'renderFacts', 'publishMark', 'synchronise',
                 'ref', 'bus', 'MARK_TOPIC'];
vm.runInContext(
    script[1] + `\n;globalThis.__page = { ${EXPORTS.join(', ')} };\n`
    + `globalThis.__set = (k, v) => { ({ silenceSeconds: (x) => silenceSeconds = x,`
    + `  ctx: (x) => ctx = x, master: (x) => master = x })[k](v); };`,
    sandbox, { filename: 'NRC Time Signal/index.html' });
const page = sandbox.__page;

console.log('\n  the time signal, as the schedule it actually generates');

/* ---------------- the specification is still the specification ---------- */
ok('800 Hz, 300 ms pips, a 1 s dash and a 5 ms edge',
   page.SIGNAL.toneHz === 800 && page.SIGNAL.pipMs === 300
   && page.SIGNAL.dashMs === 1000 && page.SIGNAL.edgeMs === 5,
   JSON.stringify(page.SIGNAL));
ok('both announced silences are offered',
   JSON.stringify(page.SILENCE_CHOICES) === '[10,6]');

/* ---------------- THERE IS NO OMITTED PIP -------------------------------

   Asserted over the schedule the page generates for a whole minute, at both
   silence lengths. Second 29 is the one the header names: CHU and WWV drop it,
   this signal does not, and a check that read the source could not tell a
   deliberate keep from an accidental one. */
for (const silence of page.SILENCE_CHOICES) {
    sandbox.__set('silenceSeconds', silence);
    const kinds = Array.from({ length: 60 }, (_, s) => page.secondKind(s));

    const pips = kinds.reduce((n, k) => n + (k === 'pip' ? 1 : 0), 0);
    const silent = kinds.reduce((n, k) => n + (k === 'silent' ? 1 : 0), 0);

    ok(`${silence} s: the dash is at second 0 and nowhere else`,
       kinds[0] === 'dash' && kinds.indexOf('dash') === kinds.lastIndexOf('dash'));
    ok(`${silence} s: the silence is the last ${silence} seconds, unbroken`,
       silent === silence
       && kinds.slice(60 - silence).every(k => k === 'silent')
       && kinds.slice(1, 60 - silence).every(k => k === 'pip'),
       kinds.join(','));
    ok(`${silence} s: ${59 - silence} pips, one per second outside the gap`,
       pips === 59 - silence, `${pips}`);
    ok(`${silence} s: second 29 sounds — the CHU/WWV gap is not here`,
       kinds[29] === 'pip', `second 29 is '${kinds[29]}'`);
}

/* ---------------- and the generated pass agrees with it ----------------

   `secondKind` is the rule; `schedulePass` is what the page does with it. The
   pass is driven with the clocks stopped so its output is exactly reproducible,
   and the bursts are read off the stub graph. */
{
    sandbox.__set('silenceSeconds', 10);
    sandbox.__set('ctx', audioCtx);
    sandbox.__set('master', audioCtx.createGain());
    placed.length = 0;

    page.run.mode = 'minute';
    page.run.endsAt = null;
    page.run.scheduledUpTo = 0;
    page.run.firing.clear();
    page.schedulePass();

    const bursts = placed.filter(b => b.shape);
    ok('a pass placed bursts on the audio clock', bursts.length > 0,
       `${bursts.length}`);

    const seconds = page.run.firing;
    ok('every second it fired is one the rule calls audible',
       [...seconds.keys()].every(s => page.secondKind(s) !== 'silent'),
       [...seconds.keys()].filter(s => page.secondKind(s) === 'silent').join(','));
    ok('and it fired nothing in the silence',
       ![...seconds.keys()].some(s => s >= 50));
    ok('every burst starts strictly in the future of the pass',
       bursts.every(b => b.osc._start > audioCtx.currentTime));
    ok('every burst is 800 Hz',
       bursts.every(b => b.osc.frequency.value === 800));
    ok('a burst is stopped after it ends — the graph does not grow forever',
       bursts.every(b => b.osc._stop > b.osc._start));
}

/* ---------------- THE RAMP IS 5 ms AT BOTH ENDS ------------------------

   Read off the envelope the page actually built, for a pip and for the dash. A
   raised cosine is applied by `setValueCurveAtTime`, so the duration argument
   of the first and last curve IS the ramp — and both must be `edgeMs`. */
for (const [what, ms] of [['a pip', 300], ['the dash', 1000]]) {
    placed.length = 0;
    const at = 12.5;
    page.scheduleBurst(at, ms);
    const burst = placed[placed.length - 1];
    const events = burst.shape.events;
    const edge = page.SIGNAL.edgeMs / 1000;

    const curves = events.filter(e => e.op === 'curve');
    ok(`${what}: the envelope is two curves, not a switch`, curves.length === 2,
       events.map(e => e.op).join(','));
    ok(`${what}: both edges are ${page.SIGNAL.edgeMs} ms`,
       curves.every(c => Math.abs(c.dur - edge) < 1e-12),
       curves.map(c => `${(c.dur * 1000).toFixed(3)} ms`).join(' / '));
    ok(`${what}: the rise starts at the burst and the fall ends with it`,
       Math.abs(curves[0].t - at) < 1e-9
       && Math.abs((curves[1].t + curves[1].dur) - (at + ms / 1000)) < 1e-9,
       `rise ${curves[0].t}, fall ends ${curves[1].t + curves[1].dur}, burst ${at}..${at + ms / 1000}`);
    ok(`${what}: it holds at full between the two`,
       events.some(e => e.op === 'set' && e.v === 1
                        && Math.abs(e.t - (at + edge)) < 1e-9));
    ok(`${what}: the curve rises from silence and falls back to it`,
       curves[0].curve[0] === 0
       && Math.abs(curves[0].curve[curves[0].curve.length - 1] - 1) < 1e-12
       && Math.abs(curves[1].curve[0] - 1) < 1e-12
       && curves[1].curve[curves[1].curve.length - 1] === 0,
       `rise ${curves[0].curve[0]}→${curves[0].curve[curves[0].curve.length - 1]}, `
       + `fall ${curves[1].curve[0]}→${curves[1].curve[curves[1].curve.length - 1]}`);
    ok(`${what}: the tone is longer than its own edges`,
       ms / 1000 > edge * 2);
}

/* ---------------- and with no server behind it, it says so ---------------

   `fetch` rejects in this harness, which IS the plain-static-server case: the
   page falls back to this browser's clock. Its header argues that an
   uncorrected signal is a useful thing on a bench and a dishonest one is not,
   so the claim has to move with the source. PLAN-114.04's last box. */
{
    ok('no /api/time means no offset was measured', page.ref.offsetMs === null,
       String(page.ref.offsetMs));

    page.renderFacts();
    const source = byId.factSource.textContent;
    ok('the source line names this browser\u2019s own clock',
       /this browser\u2019s own clock/.test(source), source);
    ok('and no offset or delay is claimed',
       byId.factOffset.textContent === '\u2014'
       && byId.factDelay.textContent === '\u2014',
       `${byId.factOffset.textContent} / ${byId.factDelay.textContent}`);

    /* The mark carries the same admission, which is the half a consumer needs:
       an unmeasured mark is placed perfectly against the wrong second. */
    const sent = [];
    page.bus.client = { publish: (topic, payload) => sent.push({ topic, payload }) };
    page.bus.state = 'live';
    page.bus.lastMark = null;

    /* THE MARK COMES OFF `nextMarkAfter`, NOT OFF `Date.now() + 60000`.
       That literal is not a value this publisher can produce: `nextMarkAfter`
       walks whole minute boundaries from `Math.ceil(officialMs / 60000) * 60000`
       and returns one of them, and `now + 60000` is a whole minute only if the
       harness happened to run on the second. So the old line fed the publisher
       an input the publisher cannot emit and nothing noticed — which is exactly
       what `TimeMarkSchema` refuses (`nextMarkEpochMs must be a whole minute
       boundary`). Driving the real function means the harness cannot invent a
       mark at all. PLAN-875.01. */
    page.run.mode = 'minute';          /* every minute sounds; endsAt stays null */
    const officialNow = Date.now();
    const nextMark = page.nextMarkAfter(officialNow);
    page.publishMark(nextMark, officialNow);
    page.run.mode = null;

    ok('a mark is published on the topic the page names',
       sent.length === 1 && sent[0].topic === page.MARK_TOPIC,
       sent.map(s => s.topic).join(','));
    const mark = sent.length ? JSON.parse(sent[0].payload) : {};

    /* THE RULES `TimeMarkSchema` STATES, RESTATED HERE BECAUSE THE SCHEMA
       CANNOT BE REACHED FROM THIS HARNESS — and that is a defect, not a
       choice. `contracts/src/time-mark.ts` is TypeScript and needs zod 4;
       this checkout's only zod is 3, the contracts package has no
       `node_modules` and no built `dist/`, and this file is a plain `node`
       harness with no build step behind it (the page it drives runs from
       `file://`, which is why the gate lives here and not in the page).
       PLAN-875.01 stays open on that half. What follows is at least the RULES
       rather than three sampled fields — the whole-minute refinement and the
       `measured`/`offsetMs` cross-check are the two the schema adds over a
       field list, and the key-set assertion is what catches a field added or
       dropped without this file moving. */
    ok('and it is flagged unmeasured', mark.measured === false,
       JSON.stringify(mark));
    ok('with the silence it was computed under', mark.silenceSeconds === 10,
       JSON.stringify(mark));
    ok('the mark falls on a whole minute boundary, as TimeMarkSchema refines',
       Number.isInteger(mark.nextMarkEpochMs) && mark.nextMarkEpochMs > 0
       && mark.nextMarkEpochMs % 60000 === 0,
       String(mark.nextMarkEpochMs));
    ok('`measured` says exactly whether `offsetMs` is present, as the schema '
       + 'cross-checks',
       mark.measured === (mark.offsetMs !== null),
       `measured=${mark.measured} offsetMs=${mark.offsetMs}`);
    ok('the payload carries the seven fields the schema names, and no others',
       JSON.stringify(Object.keys(mark).sort())
       === JSON.stringify(['computedAt', 'delayMs', 'measured', 'nextMarkEpochMs',
                           'offsetMs', 'silenceSeconds', 'source'].sort()),
       JSON.stringify(Object.keys(mark).sort()));
    ok('and it says who published it — a retained fact with no provenance is '
       + 'not a fact',
       typeof mark.source === 'string' && mark.source.length > 0,
       String(mark.source));

    page.bus.client = null;
    page.bus.state = 'not tried';
}

console.log(failed ? `\n  ${failed} failed\n` : '\n  all good\n');
process.exit(failed ? 1 : 0);
