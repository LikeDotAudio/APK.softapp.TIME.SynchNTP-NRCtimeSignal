"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const signalConfig_js_1 = require("./signalConfig.js");
const referenceSync_js_1 = require("./referenceSync.js");
const audioEngine_js_1 = require("./audioEngine.js");
const mqttBus_js_1 = require("./mqttBus.js");
const timeScheduler_js_1 = require("./timeScheduler.js");
const cells = [];
function getLevel() {
    const el = document.getElementById('level');
    return el ? Number(el.value) : 55;
}
const callbacks = {
    renderStatus,
    renderFacts,
    renderControls,
    getLevel
};
function paintMinuteMap() {
    cells.forEach((cell, s) => {
        const kind = (0, signalConfig_js_1.secondKind)(s);
        cell.className = 'sec ' + kind;
        const currentSilence = (0, signalConfig_js_1.getSilenceSeconds)();
        const titles = {
            dash: 'The long dash — one full second of 800 Hz. Its first instant is the mark.',
            pip: '300 ms of 800 Hz',
            silent: `Silent — one of the ${currentSilence} seconds before the mark`
        };
        cell.title = titles[kind] || '';
    });
    const legend = document.getElementById('legendSilence');
    if (legend)
        legend.textContent = `the ${(0, signalConfig_js_1.getSilenceSeconds)()} seconds of silence`;
}
function paint() {
    const now = new Date((0, referenceSync_js_1.officialNow)());
    const second = now.getSeconds();
    const ms = (0, referenceSync_js_1.officialNow)() % 1000;
    const nowEl = document.getElementById('now');
    if (nowEl) {
        nowEl.innerHTML =
            `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(second).padStart(2, '0')}<span class="frac">.${Math.floor(ms / 100)}</span>`;
    }
    const nowSubEl = document.getElementById('nowSub');
    if (nowSubEl) {
        nowSubEl.textContent =
            referenceSync_js_1.ref.offsetMs === null
                ? 'Local clock — no reference yet. The signal will still play, on this browser’s own time.'
                : `Official time · corrected by ${referenceSync_js_1.ref.offsetMs >= 0 ? '+' : '−'}${Math.abs(referenceSync_js_1.ref.offsetMs).toFixed(0)} ms · ${Intl.DateTimeFormat().resolvedOptions().timeZone}`;
    }
    cells.forEach((cell, s) => {
        cell.classList.toggle('is-now', s === second);
        const at = timeScheduler_js_1.run.firing.get(s);
        const sounding = at !== undefined &&
            (0, referenceSync_js_1.officialNow)() >= at &&
            (0, referenceSync_js_1.officialNow)() < at + (s === 0 ? signalConfig_js_1.SIGNAL.dashMs : signalConfig_js_1.SIGNAL.pipMs);
        cell.classList.toggle('is-firing', Boolean(sounding));
    });
}
function renderControls() {
    const playBtn = document.getElementById('play');
    const stopBtn = document.getElementById('stop');
    if (playBtn)
        playBtn.disabled = timeScheduler_js_1.run.mode !== null;
    if (stopBtn)
        stopBtn.disabled = timeScheduler_js_1.run.mode === null;
    const armHour = document.getElementById('armHour');
    const armMinute = document.getElementById('armMinute');
    if (armHour) {
        armHour.classList.toggle('armed', timeScheduler_js_1.run.mode === 'hour');
        armHour.setAttribute('aria-pressed', String(timeScheduler_js_1.run.mode === 'hour'));
        armHour.textContent = timeScheduler_js_1.run.mode === 'hour' ? '⏰ Armed for the hour' : '⏰ Arm for the hour';
    }
    if (armMinute) {
        armMinute.classList.toggle('armed', timeScheduler_js_1.run.mode === 'minute');
        armMinute.setAttribute('aria-pressed', String(timeScheduler_js_1.run.mode === 'minute'));
        armMinute.textContent = timeScheduler_js_1.run.mode === 'minute' ? 'Armed every minute' : 'Arm every minute';
    }
}
function renderStatus() {
    const box = document.getElementById('status');
    const line = document.getElementById('statusLine');
    const why = document.getElementById('statusWhy');
    if (!box || !line || !why)
        return;
    const ctx = (0, audioEngine_js_1.getAudioContext)();
    if (timeScheduler_js_1.run.mode === null) {
        box.className = 'status';
        line.textContent = 'Idle.';
        why.textContent = ctx
            ? 'Nothing is scheduled.'
            : 'Nothing is scheduled. Playing needs a click first — a browser will not let a page that has not been touched make a sound.';
        return;
    }
    if (timeScheduler_js_1.run.mode === 'once' || timeScheduler_js_1.run.mode === 'minute') {
        box.className = 'status is-live';
        line.textContent = timeScheduler_js_1.run.mode === 'once' ? 'Playing one minute.' : 'Playing every minute.';
        why.textContent = `Bursts are committed ${(timeScheduler_js_1.LOOKAHEAD_MS / 1000).toFixed(1)} s ahead on the audio clock.`;
        return;
    }
    box.className = 'status is-armed';
    const wait = (0, timeScheduler_js_1.untilNextHour)();
    const mins = Math.floor(wait / 60000);
    const secs = Math.floor((wait % 60000) / 1000);
    line.textContent = `Armed for the hour — the pips begin in ${mins}m ${String(secs).padStart(2, '0')}s.`;
    why.textContent = 'The minute before each hour sounds in full: pips to second 49, ten seconds of silence, then the long dash on the hour.';
}
function renderFacts() {
    const factSource = document.getElementById('factSource');
    if (factSource) {
        factSource.textContent = referenceSync_js_1.ref.source
            ? `This host, zone ${referenceSync_js_1.ref.source} — disciplined to NRC official time upstream`
            : (referenceSync_js_1.ref.offsetMs === null ? 'Not reached — running on this browser’s own clock' : 'This host, over /api/time');
    }
    const sync = referenceSync_js_1.ref.sync;
    const factSync = document.getElementById('factSync');
    if (factSync) {
        factSync.textContent = !sync ? '—'
            : sync.synchronised === true ? 'Synchronised — the host clock is being steered by NTP'
                : sync.synchronised === false ? 'NOT synchronised — this signal is only as good as a free-running host'
                    : 'Unknown — this host does not report its discipline';
    }
    const factOffset = document.getElementById('factOffset');
    if (factOffset) {
        factOffset.textContent = referenceSync_js_1.ref.offsetMs === null ? '—'
            : `${referenceSync_js_1.ref.offsetMs >= 0 ? '+' : '−'}${Math.abs(referenceSync_js_1.ref.offsetMs).toFixed(1)} ms`;
    }
    const factDelay = document.getElementById('factDelay');
    if (factDelay) {
        factDelay.textContent = referenceSync_js_1.ref.delayMs === null ? '—' : `${referenceSync_js_1.ref.delayMs.toFixed(1)} ms`;
    }
    const ctx = (0, audioEngine_js_1.getAudioContext)();
    const out = ctx && ctx.outputLatency ? ctx.outputLatency : (ctx ? ctx.baseLatency : null);
    const factLatency = document.getElementById('factLatency');
    if (factLatency) {
        factLatency.textContent = out
            ? `${(out * 1000).toFixed(1)} ms — reported, not corrected for`
            : (ctx ? 'not reported by this browser' : '— (audio not started)');
    }
    const factPlacement = document.getElementById('factPlacement');
    if (factPlacement) {
        factPlacement.textContent = ctx
            ? `Audio clock, sample accurate at ${ctx.sampleRate} Hz · scheduled ${(timeScheduler_js_1.LOOKAHEAD_MS / 1000).toFixed(1)} s ahead`
            : 'Audio clock — starts on the first click';
    }
    const factBus = document.getElementById('factBus');
    if (factBus) {
        factBus.textContent =
            mqttBus_js_1.bus.state === 'not tried'
                ? `${mqttBus_js_1.MARK_TOPIC}, retained — connects on the first click`
                : mqttBus_js_1.bus.state === 'connecting'
                    ? `Connecting to ${mqttBus_js_1.bus.url}…`
                    : mqttBus_js_1.bus.state === 'live'
                        ? `${mqttBus_js_1.MARK_TOPIC}, retained · ${mqttBus_js_1.bus.published} sent to ${mqttBus_js_1.bus.url}` +
                            (referenceSync_js_1.ref.offsetMs === null ? ' · flagged unmeasured' : '')
                        : `No broker at ${mqttBus_js_1.bus.url} — the signal is unaffected, nothing is ` +
                            `listening to it${mqttBus_js_1.bus.why ? ` (${mqttBus_js_1.bus.why})` : ''}`;
    }
}
function paintLevel() {
    const levelInput = document.getElementById('level');
    const levelRead = document.getElementById('levelRead');
    if (!levelInput || !levelRead)
        return;
    const reading = (0, audioEngine_js_1.levelToDb)(Number(levelInput.value));
    levelRead.textContent = reading;
    levelInput.setAttribute('aria-valuetext', reading);
}
// Initialize Application UI
document.addEventListener('DOMContentLoaded', () => {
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
    if (playBtn)
        playBtn.onclick = () => (0, timeScheduler_js_1.start)('once', callbacks);
    const armHourBtn = document.getElementById('armHour');
    if (armHourBtn)
        armHourBtn.onclick = () => (timeScheduler_js_1.run.mode === 'hour' ? (0, timeScheduler_js_1.stopNow)(callbacks) : (0, timeScheduler_js_1.start)('hour', callbacks));
    const armMinuteBtn = document.getElementById('armMinute');
    if (armMinuteBtn)
        armMinuteBtn.onclick = () => (timeScheduler_js_1.run.mode === 'minute' ? (0, timeScheduler_js_1.stopNow)(callbacks) : (0, timeScheduler_js_1.start)('minute', callbacks));
    const stopBtn = document.getElementById('stop');
    if (stopBtn)
        stopBtn.onclick = () => (0, timeScheduler_js_1.stopNow)(callbacks);
    const silence = document.getElementById('silence');
    if (silence) {
        silence.innerHTML = '';
        signalConfig_js_1.SILENCE_CHOICES.forEach(seconds => {
            const option = document.createElement('option');
            option.value = String(seconds);
            option.textContent = `${seconds} seconds` + (seconds === 10 ? ' — as announced' : ' — from 2011');
            silence.appendChild(option);
        });
        silence.onchange = () => {
            (0, signalConfig_js_1.setSilenceSeconds)(Number(silence.value));
            paintMinuteMap();
            if (timeScheduler_js_1.run.mode) {
                const was = timeScheduler_js_1.run.mode;
                (0, timeScheduler_js_1.stopNow)(callbacks);
                (0, timeScheduler_js_1.start)(was, callbacks);
            }
        };
    }
    const levelInput = document.getElementById('level');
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
        if (timeScheduler_js_1.run.mode === 'hour')
            renderStatus();
        requestAnimationFrame(tick);
    })();
    (0, referenceSync_js_1.synchronise)(5, renderFacts);
    setInterval(() => (0, referenceSync_js_1.synchronise)(3, renderFacts), 60000);
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden)
            (0, referenceSync_js_1.synchronise)(5, renderFacts);
    });
});
