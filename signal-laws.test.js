// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* The laws of this page's header, held against the code the page loads.

   The page is `index.html` + `dist/*.js` (ES modules compiled from `src/`). This
   imports those same modules — not a copy of their arithmetic — against a stub
   `AudioContext` that records every edge instead of playing it, and asserts
   over what came out. If `dist/` is not ES modules the import fails here, as it
   would in the browser (`<script type="module" src="./dist/app.js">`).

     NO TIMER PLACES AN EDGE. Every burst is `start(when)` on the audio clock;
     timers only call `schedulePass`. Read off the source.

     THERE IS NO OMITTED PIP. The half-minute gap belongs to CHU and to WWV.
     Asserted over the schedule a real pass generates, not over a string.

     THE RAMP IS 5 ms AT BOTH ENDS. Read off the envelope the page built.

     AN UNMEASURED MARK SAYS SO, and names who published it.

       npm test      (or: node signal-laws.test.js)
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

let failed = 0;
const ok = (name, condition, detail) => {
    if (condition) { console.log(`  ✓ ${name}`); return; }
    failed++;
    console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ''}`);
};

/* ------------------------------------------------------- the stub browser */
function element() {
    return {
        value: '0', textContent: '', innerHTML: '', className: '', title: '',
        hidden: false, disabled: false, style: {}, dataset: {},
        classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
        attributes: {},
        setAttribute(k, v) { this.attributes[k] = v; },
        getAttribute(k) { return this.attributes[k]; },
        appendChild(child) { return child; },
        addEventListener() {}, removeEventListener() {},
    };
}

/* Every burst the page builds: its oscillator and the gain that shapes it. */
const placed = [];

function stubContext() {
    const ctx = {
        currentTime: 0, sampleRate: 48000, state: 'running', destination: {},
        baseLatency: 0, resume: () => Promise.resolve(),
        createOscillator() {
            const osc = {
                type: '', frequency: { value: 0 }, connect() {}, disconnect() {}, onended: null,
                start(when) { osc._start = when; }, stop(when) { osc._stop = when; },
            };
            placed.push({ osc, shape: null });
            return osc;
        },
        createGain() {
            const events = [];
            const gain = {
                value: 0,
                setValueAtTime(v, t) { events.push({ op: 'set', v, t }); },
                linearRampToValueAtTime(v, t) { events.push({ op: 'ramp', v, t }); },
                setValueCurveAtTime(curve, t, dur) { events.push({ op: 'curve', curve, t, dur }); },
                cancelScheduledValues() { events.length = 0; },
            };
            const node = { gain, events, connect() {}, disconnect() {} };
            /* The master gain is made before any burst; a burst's shape gain
               immediately after its oscillator. */
            const open = placed.length && placed[placed.length - 1].shape === null;
            if (open) placed[placed.length - 1].shape = node;
            return node;
        },
    };
    return ctx;
}
const audioCtx = stubContext();

const byId = {};
globalThis.document = {
    hidden: false,
    getElementById: (id) => byId[id] || (byId[id] = element()),
    createElement: () => element(),
    addEventListener() {}, removeEventListener() {},
    head: element(),
};
globalThis.location = { protocol: 'https:', hostname: 'bench.local', host: 'bench.local' };
globalThis.window = { AudioContext: function () { return audioCtx; } };
/* No server: the page's stated fallback is this browser's clock, said out loud. */
globalThis.fetch = () => Promise.reject(new Error('no server in this harness'));

const signal = await import('./dist/signalConfig.js');
const audio = await import('./dist/audioEngine.js');
const sched = await import('./dist/timeScheduler.js');
const busMod = await import('./dist/mqttBus.js');
const sync = await import('./dist/referenceSync.js');
const app = await import('./dist/app.js');
/* The contract, built. `npm install` links it (file:../../../../../contracts);
   its dist/ is gitignored there, so a fresh checkout needs
   `npm --prefix ../../../../../contracts run build` first — said, not skipped. */
let contracts;
try {
    contracts = await import('@apkaudio/contracts');
} catch (linked) {
    /* No `npm install` here (the root check lane runs npm test without one):
       the same package by its monorepo path. */
    try {
        contracts = await import('../../../../../contracts/dist/index.js');
    } catch (err) {
        console.log(`  ✗ @apkaudio/contracts is not importable (${linked.message})\n`
            + '      run: npm --prefix ../../../../../contracts run build  (and npm install here)');
        process.exit(1);
    }
}

const page = {
    SIGNAL: signal.SIGNAL, SILENCE_CHOICES: signal.SILENCE_CHOICES, secondKind: signal.secondKind,
    scheduleBurst: (at, ms) => audio.scheduleBurst(at, ms, 55),
    schedulePass: () => sched.schedulePass({
        renderStatus() {}, renderFacts() {}, renderControls() {}, getLevel: () => 55,
    }),
    run: sched.run, nextMarkAfter: sched.nextMarkAfter,
    renderFacts: app.renderFacts, publishMark: busMod.publishMark,
    ref: sync.ref, bus: busMod.bus, MARK_TOPIC: busMod.MARK_TOPIC, MARK_SOURCE: busMod.MARK_SOURCE,
    MARK_INSTANCE: busMod.MARK_INSTANCE,
};
const setSilence = signal.setSilenceSeconds;

/* ---------------- NO TIMER PLACES AN EDGE (read off the source) --------- */
{
    const engine = fs.readFileSync(path.join(HERE, 'src/audioEngine.ts'), 'utf8');
    const scheduler = fs.readFileSync(path.join(HERE, 'src/timeScheduler.ts'), 'utf8');
    ok('the only start( is osc.start(when), and the engine has no timer',
       (engine.match(/\.start\(/g) || []).length === 1 && /osc\.start\(when\)/.test(engine)
       && !/set(Timeout|Interval)\(/.test(engine));
    ok('the interval timer only runs a scheduling pass',
       /setInterval\(\(\) => schedulePass\(callbacks\), SCHEDULE_EVERY_MS\)/.test(scheduler));
    ok('wall → audio is mapped off AudioContext.currentTime, once per pass',
       /const nowAudio = ctx\.currentTime;/.test(scheduler)
       && /audioAt = nowAudio \+ \(second - nowOfficial\) \/ 1000/.test(scheduler));
}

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
    setSilence(silence);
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
    /* THE WALL CLOCK IS PINNED TOO (ROAD-3523). The pass schedules from the real
       time, and the last `silence` seconds of every minute are silent by rule — so
       a run that happened to land at :50–:59 placed no burst at all and failed one
       run in six. Second 5 of a minute is audible on every rule above. */
    const realNow = Date.now;
    const minute = Math.floor(realNow() / 60000) * 60000;
    Date.now = () => minute + 5000;
    setSilence(10);
    audio.initAudio(55);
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
    Date.now = realNow;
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

    /* VALIDATED AGAINST THE REAL `TimeMarkSchema` (root contracts, built),
       not a restatement of its rules. PLAN-875.01's open half: the package is a
       devDependency (`file:` link to the monorepo's contracts/), so this is the
       same zod object AUDIO.komand's twin is held to. A mark the schema refuses
       fails here with the schema's own words. */
    const parsed = contracts.TimeMarkSchema.safeParse(mark);
    ok('the published mark passes TimeMarkSchema',
       parsed.success,
       parsed.success ? '' : JSON.stringify(parsed.error.issues));
    ok('and the schema is really applied: off-minute or lying `measured` is refused',
       !contracts.TimeMarkSchema.safeParse({ ...mark, nextMarkEpochMs: mark.nextMarkEpochMs + 1 }).success
       && !contracts.TimeMarkSchema.safeParse({ ...mark, measured: true }).success);
    ok('and it is flagged unmeasured', mark.measured === false,
       JSON.stringify(mark));
    ok('with the silence it was computed under', mark.silenceSeconds === 10,
       JSON.stringify(mark));
    ok('disciplineOffsetMs refuses an unmeasured mark',
       parsed.success && contracts.disciplineOffsetMs(parsed.data) === null);
    ok('the topic is the one contracts mints (Topics.timeMark())',
       page.MARK_TOPIC === contracts.Topics.timeMark(),
       `${page.MARK_TOPIC} vs ${contracts.Topics.timeMark()}`);
    ok('the payload is the schema\u2019s seven fields plus schemaVersion and instance, no others',
       JSON.stringify(Object.keys(mark).sort())
       === JSON.stringify(['computedAt', 'delayMs', 'measured', 'nextMarkEpochMs',
                           'offsetMs', 'silenceSeconds', 'source',
                           'schemaVersion', 'instance'].sort()),
       JSON.stringify(Object.keys(mark).sort()));
    ok('the contract declares both (it keeps them, not strips them)',
       parsed.success && parsed.data.schemaVersion === 1 && parsed.data.instance === mark.instance,
       parsed.success ? JSON.stringify(parsed.data) : '');
    ok('schemaVersion is 1 and instance names this tab',
       mark.schemaVersion === 1 && mark.instance === page.MARK_INSTANCE
       && /^[0-9a-f]{1,8}$/.test(mark.instance), JSON.stringify(mark));
    ok('and it says who published it — a retained fact with no provenance is '
       + 'not a fact',
       typeof mark.source === 'string' && mark.source.length > 0,
       String(mark.source));
    ok('the source names the folder this page is served from',
       mark.source === page.MARK_SOURCE
       && mark.source === `APK:Softapps/TIME/${path.basename(HERE)}`,
       `${mark.source} vs APK:Softapps/TIME/${path.basename(HERE)}`);

    page.bus.client = null;
    page.bus.state = 'not tried';
}

console.log(failed ? `\n  ${failed} failed\n` : '\n  all good\n');
process.exit(failed ? 1 : 0);
