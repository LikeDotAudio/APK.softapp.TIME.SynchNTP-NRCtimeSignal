import { SIGNAL, SILENCE_CHOICES, secondKind, getSilenceSeconds, setSilenceSeconds } from './signalConfig.js';
import { ref, officialNow, synchronise } from './referenceSync.js';
import { getAudioContext, levelToGain, levelToDb } from './audioEngine.js';
import { bus, MARK_TOPIC } from './mqttBus.js';
import { run, LOOKAHEAD_MS, start, stopNow, untilNextHour, Callbacks } from './timeScheduler.js';

const cells: HTMLDivElement[] = [];

/* The shared softapp client (vendor/apk-softapp), when the page loaded it. */
function sdk(): any {
    return typeof window !== 'undefined' ? (window as any).APKSoftapp || null : null;
}

/* The time source did not answer: say what to do, once per distinct reason;
   a later answer clears it. */
let shownFailure: string | null = null;
function sayReferenceProblem() {
    const slot = document.getElementById('problem');
    const S = sdk();
    if (!slot) return;
    if (!ref.failed) { if (shownFailure) slot.textContent = ''; shownFailure = null; return; }
    if (!S || ref.failed === shownFailure) return;
    shownFailure = ref.failed;
    S.showProblem('fetch_failed', {
        into: slot,
        subject: '/api/time',
        detail: ref.failed + ' — the signal plays on this browser\u2019s own clock, uncorrected',
        fix: ['Open /api/time in a new tab: it should answer JSON with the host\u2019s time.',
              'Opened as a file or from a site with no WEB.OsApi behind it? Open it through the bench (:8080) instead.'],
        onRetry: () => { shownFailure = null; synchronise(5, renderReference); },   // close() ran onClose first
        onClose: () => { shownFailure = ref.failed; }
    });
}

function renderReference() {
    renderFacts();
    sayReferenceProblem();
}

/* Play / arm: the first audio of the page. A browser with no Web Audio, or one
   that refuses it, says so instead of leaving a dead button. */
function safeStart(mode: 'once' | 'hour' | 'minute') {
    try {
        start(mode, callbacks);
    } catch (err: any) {
        const S = sdk();
        const noAudio = !(window.AudioContext || (window as any).webkitAudioContext);
        if (!S) throw err;
        S.showProblem(noAudio ? 'unsupported_browser' : err, {
            into: document.getElementById('problem') || undefined,
            subject: 'audio output',
            detail: noAudio ? 'this browser has no Web Audio (AudioContext)' : undefined,
            fix: noAudio ? [] : ['Check this tab is not muted and an output device is selected, then press Play again.'],
            onRetry: () => safeStart(mode)
        });
    }
}

function describeApp() {
    sdk()?.describe({
        name: 'NRC time signal',
        does: 'Plays the NRC-form minute (800 Hz pips, silence, the long dash on the mark) on this host\u2019s official time, and publishes the next mark on the bus.',
        inputs: [
            { name: 'Host clock', from: 'GET /api/time on this host (WEB.OsApi), a burst every minute, quickest kept', kind: 'http' },
            { name: 'This browser\u2019s clock', from: 'Date.now(), corrected by the measured offset' }
        ],
        outputs: [
            { name: 'The signal', to: 'this browser\u2019s audio output (Web Audio, scheduled ahead on the audio clock)', kind: 'audio' },
            { name: 'The next mark', to: 'the shell\u2019s MQTT broker, retained (cleared on Stop)', kind: 'bus', topic: MARK_TOPIC }
        ],
        controls: [
            { name: '\u25B6 Play the minute now', how: 'click: one full minute from the next second' },
            { name: '\u23F0 Arm for the hour', how: 'click: the minute before each hour sounds in full; click again to disarm' },
            { name: 'Arm every minute', how: 'click: every minute; click again to disarm' },
            { name: '\u25A0 Stop', how: 'click: fades out and clears the retained mark' },
            { name: 'Silence before the mark', how: 'pick 10 s (as announced) or the 2011 length; a running signal restarts' },
            { name: 'Level', how: 'slider, \u221240 dBFS to 0 dBFS' }
        ],
        problems: ['fetch_failed', 'timeout', 'bad_json', 'unsupported_browser', 'permission_denied', 'publish_failed']
    });
}

function getLevel(): number {
    const el = document.getElementById('level') as HTMLInputElement | null;
    return el ? Number(el.value) : 55;
}

const callbacks: Callbacks = {
    renderStatus,
    renderFacts,
    renderControls,
    getLevel
};

function paintMinuteMap() {
    cells.forEach((cell, s) => {
        const kind = secondKind(s);
        cell.className = 'sec ' + kind;
        const currentSilence = getSilenceSeconds();
        const titles: Record<string, string> = {
            dash: 'The long dash — one full second of 800 Hz. Its first instant is the mark.',
            pip: '300 ms of 800 Hz',
            silent: `Silent — one of the ${currentSilence} seconds before the mark`
        };
        cell.title = titles[kind] || '';
    });

    const legend = document.getElementById('legendSilence');
    if (legend) legend.textContent = `the ${getSilenceSeconds()} seconds of silence`;
}

function paint() {
    const now = new Date(officialNow());
    const second = now.getSeconds();
    const ms = officialNow() % 1000;

    const nowEl = document.getElementById('now');
    if (nowEl) {
        nowEl.innerHTML =
            `${String(now.getHours()).padStart(2, '0')}:${
                String(now.getMinutes()).padStart(2, '0')}:${
                String(second).padStart(2, '0')}<span class="frac">.${Math.floor(ms / 100)}</span>`;
    }

    const nowSubEl = document.getElementById('nowSub');
    if (nowSubEl) {
        nowSubEl.textContent =
            ref.offsetMs === null
                ? 'Local clock — no reference yet. The signal will still play, on this browser’s own time.'
                : `Official time · corrected by ${ref.offsetMs >= 0 ? '+' : '−'}${
                    Math.abs(ref.offsetMs).toFixed(0)} ms · ${
                    Intl.DateTimeFormat().resolvedOptions().timeZone}`;
    }

    cells.forEach((cell, s) => {
        cell.classList.toggle('is-now', s === second);

        const at = run.firing.get(s);
        const sounding = at !== undefined &&
            officialNow() >= at &&
            officialNow() < at + (s === 0 ? SIGNAL.dashMs : SIGNAL.pipMs);
        cell.classList.toggle('is-firing', Boolean(sounding));
    });
}

function renderControls() {
    const playBtn = document.getElementById('play') as HTMLButtonElement | null;
    const stopBtn = document.getElementById('stop') as HTMLButtonElement | null;
    if (playBtn) playBtn.disabled = run.mode !== null;
    if (stopBtn) stopBtn.disabled = run.mode === null;

    const armHour = document.getElementById('armHour') as HTMLButtonElement | null;
    const armMinute = document.getElementById('armMinute') as HTMLButtonElement | null;

    if (armHour) {
        armHour.classList.toggle('armed', run.mode === 'hour');
        armHour.setAttribute('aria-pressed', String(run.mode === 'hour'));
        armHour.textContent = run.mode === 'hour' ? '⏰ Armed for the hour' : '⏰ Arm for the hour';
    }
    if (armMinute) {
        armMinute.classList.toggle('armed', run.mode === 'minute');
        armMinute.setAttribute('aria-pressed', String(run.mode === 'minute'));
        armMinute.textContent = run.mode === 'minute' ? 'Armed every minute' : 'Arm every minute';
    }
}

function renderStatus() {
    const box = document.getElementById('status');
    const line = document.getElementById('statusLine');
    const why = document.getElementById('statusWhy');
    if (!box || !line || !why) return;

    const ctx = getAudioContext();

    if (run.mode === null) {
        box.className = 'status';
        line.textContent = 'Idle.';
        why.textContent = ctx
            ? 'Nothing is scheduled.'
            : 'Nothing is scheduled. Playing needs a click first — a browser will not let a page that has not been touched make a sound.';
        return;
    }

    if (run.mode === 'once' || run.mode === 'minute') {
        box.className = 'status is-live';
        line.textContent = run.mode === 'once' ? 'Playing one minute.' : 'Playing every minute.';
        why.textContent = `Bursts are committed ${(LOOKAHEAD_MS / 1000).toFixed(1)} s ahead on the audio clock.`;
        return;
    }

    box.className = 'status is-armed';
    const wait = untilNextHour();
    const mins = Math.floor(wait / 60000);
    const secs = Math.floor((wait % 60000) / 1000);
    line.textContent = `Armed for the hour — the pips begin in ${mins}m ${String(secs).padStart(2, '0')}s.`;
    why.textContent = 'The minute before each hour sounds in full: pips to second 49, ten seconds of silence, then the long dash on the hour.';
}

/* Exported so signal-laws.test.js can hold the page to what it claims. */
export function renderFacts() {
    const factSource = document.getElementById('factSource');
    if (factSource) {
        factSource.textContent = ref.source
            ? `This host, zone ${ref.source} — disciplined to NRC official time upstream`
            : (ref.offsetMs === null ? 'Not reached — running on this browser’s own clock' : 'This host, over /api/time');
    }

    const sync = ref.sync;
    const factSync = document.getElementById('factSync');
    if (factSync) {
        factSync.textContent = !sync ? '—'
            : sync.synchronised === true ? 'Synchronised — the host clock is being steered by NTP'
            : sync.synchronised === false ? 'NOT synchronised — this signal is only as good as a free-running host'
            : 'Unknown — this host does not report its discipline';
    }

    const factOffset = document.getElementById('factOffset');
    if (factOffset) {
        factOffset.textContent = ref.offsetMs === null ? '—'
            : `${ref.offsetMs >= 0 ? '+' : '−'}${Math.abs(ref.offsetMs).toFixed(1)} ms`;
    }

    const factDelay = document.getElementById('factDelay');
    if (factDelay) {
        factDelay.textContent = ref.delayMs === null ? '—' : `${ref.delayMs.toFixed(1)} ms`;
    }

    const ctx = getAudioContext();
    const out = ctx && (ctx as any).outputLatency ? (ctx as any).outputLatency : (ctx ? ctx.baseLatency : null);
    const factLatency = document.getElementById('factLatency');
    if (factLatency) {
        factLatency.textContent = out
            ? `${(out * 1000).toFixed(1)} ms — reported, not corrected for`
            : (ctx ? 'not reported by this browser' : '— (audio not started)');
    }

    const factPlacement = document.getElementById('factPlacement');
    if (factPlacement) {
        factPlacement.textContent = ctx
            ? `Audio clock, sample accurate at ${ctx.sampleRate} Hz · scheduled ${(LOOKAHEAD_MS / 1000).toFixed(1)} s ahead`
            : 'Audio clock — starts on the first click';
    }

    const factBus = document.getElementById('factBus');
    if (factBus) {
        factBus.textContent =
            bus.state === 'not tried'
                ? `${MARK_TOPIC}, retained — connects on the first click`
            : bus.state === 'connecting'
                ? `Connecting to ${bus.url || 'the shell\u2019s broker'}…`
            : bus.state === 'live'
                ? `${MARK_TOPIC}, retained · ${bus.published} sent to ${bus.url}` +
                  (ref.offsetMs === null ? ' · flagged unmeasured' : '')
                : `No broker${bus.url ? ` at ${bus.url}` : ''} — the signal is unaffected, nothing is ` +
                  `listening to it${bus.why ? ` (${bus.why})` : ''}`;
    }
}

function paintLevel() {
    const levelInput = document.getElementById('level') as HTMLInputElement | null;
    const levelRead = document.getElementById('levelRead');
    if (!levelInput || !levelRead) return;
    const reading = levelToDb(Number(levelInput.value));
    levelRead.textContent = reading;
    levelInput.setAttribute('aria-valuetext', reading);
}

// Initialize Application UI
document.addEventListener('DOMContentLoaded', () => {
    describeApp();
    const minuteHost = document.getElementById('minute');
    if (minuteHost) {
        minuteHost.innerHTML = '';
        for (let s = 0; s < 60; s++) {
            const cell = document.createElement('div');
            cell.textContent = s % 5 === 0 ? String(s) : '';
            minuteHost.appendChild(cell);
            cells.push(cell);
        }
    }

    paintMinuteMap();

    const playBtn = document.getElementById('play');
    if (playBtn) playBtn.onclick = () => safeStart('once');

    const armHourBtn = document.getElementById('armHour');
    if (armHourBtn) armHourBtn.onclick = () => (run.mode === 'hour' ? stopNow(callbacks) : safeStart('hour'));

    const armMinuteBtn = document.getElementById('armMinute');
    if (armMinuteBtn) armMinuteBtn.onclick = () => (run.mode === 'minute' ? stopNow(callbacks) : safeStart('minute'));

    const stopBtn = document.getElementById('stop');
    if (stopBtn) stopBtn.onclick = () => stopNow(callbacks);

    const silence = document.getElementById('silence') as HTMLSelectElement | null;
    if (silence) {
        silence.innerHTML = '';
        SILENCE_CHOICES.forEach(seconds => {
            const option = document.createElement('option');
            option.value = String(seconds);
            option.textContent = `${seconds} seconds` + (seconds === 10 ? ' — as announced' : ' — from 2011');
            silence.appendChild(option);
        });
        silence.onchange = () => {
            setSilenceSeconds(Number(silence.value));
            paintMinuteMap();
            if (run.mode) {
                const was = run.mode;
                stopNow(callbacks);
                start(was, callbacks);
            }
        };
    }

    const levelInput = document.getElementById('level') as HTMLInputElement | null;
    if (levelInput) {
        levelInput.oninput = () => {
            paintLevel();
        };
        paintLevel();
    }

    renderControls();
    renderStatus();
    renderFacts();

    (function tick() {
        paint();
        if (run.mode === 'hour') renderStatus();
        requestAnimationFrame(tick);
    })();

    synchronise(5, renderReference);
    setInterval(() => synchronise(3, renderReference), 60000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) synchronise(5, renderReference);
    });
});
