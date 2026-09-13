import { RunInfo, RunMode } from './types.js';
import { officialNow } from './referenceSync.js';
import { secondKind, SIGNAL } from './signalConfig.js';
import { getAudioContext, scheduleBurst, getMasterGain, levelToGain, initAudio } from './audioEngine.js';
import { connectBus, publishMark, clearMark } from './mqttBus.js';

export const LOOKAHEAD_MS = 2000;
export const SCHEDULE_EVERY_MS = 250;

export const run: RunInfo = {
    mode: null,
    timer: null,
    scheduledUpTo: 0,
    endsAt: null,
    firing: new Map()
};

export function minuteSounds(date: Date): boolean {
    if (run.mode === 'minute' || run.mode === 'once') return true;
    if (run.mode === 'hour') {
        const minute = date.getMinutes();
        const second = date.getSeconds();
        return minute === 59 || (minute === 0 && second === 0);
    }
    return false;
}

export function nextMarkAfter(officialMs: number): number | null {
    let minute = Math.ceil(officialMs / 60000) * 60000;
    for (let i = 0; i <= 60; i++, minute += 60000) {
        if (run.endsAt !== null && minute > run.endsAt) return null;
        if (minuteSounds(new Date(minute))) return minute;
    }
    return null;
}

export interface Callbacks {
    renderStatus: () => void;
    renderFacts: () => void;
    renderControls: () => void;
    getLevel: () => number;
}

export function schedulePass(callbacks: Callbacks) {
    const ctx = getAudioContext();
    if (!run.mode || !ctx) return;

    const nowOfficial = officialNow();
    const nowAudio = ctx.currentTime;

    publishMark(nextMarkAfter(nowOfficial), nowOfficial, callbacks.renderFacts);

    const from = Math.max(run.scheduledUpTo, nowOfficial);
    const until = nowOfficial + LOOKAHEAD_MS;

    let second = Math.ceil(from / 1000) * 1000;

    for (; second < until; second += 1000) {
        if (run.endsAt !== null && second > run.endsAt) {
            finish(callbacks);
            return;
        }

        const marked = new Date(second);
        if (!minuteSounds(marked)) continue;

        const kind = secondKind(marked.getSeconds());
        if (kind === 'silent') continue;

        const audioAt = nowAudio + (second - nowOfficial) / 1000;
        if (audioAt <= nowAudio) continue;

        scheduleBurst(audioAt, kind === 'dash' ? SIGNAL.dashMs : SIGNAL.pipMs, callbacks.getLevel());
        run.firing.set(marked.getSeconds(), second);
    }

    run.scheduledUpTo = second;
    callbacks.renderStatus();
}

export function start(
    mode: RunMode,
    callbacks: Callbacks
) {
    initAudio(callbacks.getLevel());
    connectBus(callbacks.renderFacts);
    run.mode = mode;
    run.scheduledUpTo = 0;
    run.firing.clear();

    if (mode === 'once') {
        const now = officialNow();
        run.endsAt = Math.ceil(now / 1000) * 1000 + 60000;
    } else {
        run.endsAt = null;
    }

    if (run.timer) clearInterval(run.timer);
    run.timer = setInterval(() => schedulePass(callbacks), SCHEDULE_EVERY_MS);
    schedulePass(callbacks);

    callbacks.renderControls();
    callbacks.renderStatus();
    callbacks.renderFacts();
}

export function finish(callbacks: Callbacks) {
    clearMark(callbacks.renderFacts);
    if (run.timer) clearInterval(run.timer);
    run.timer = null;
    run.mode = null;
    run.endsAt = null;
    run.scheduledUpTo = 0;
    callbacks.renderControls();
    callbacks.renderStatus();
}

export function stopNow(callbacks: Callbacks) {
    clearMark(callbacks.renderFacts);
    const master = getMasterGain();
    const ctx = getAudioContext();
    if (master && ctx) {
        const at = ctx.currentTime;
        master.gain.cancelScheduledValues(at);
        master.gain.setValueAtTime(master.gain.value, at);
        master.gain.linearRampToValueAtTime(0, at + 0.03);
        setTimeout(() => {
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.value = levelToGain(callbacks.getLevel());
        }, 120);
    }
    finish(callbacks);
}

export function untilNextHour(): number {
    const now = officialNow();
    const next = new Date(now);
    next.setMinutes(59, 50, 0);
    if (next.getTime() <= now) next.setHours(next.getHours() + 1);
    return next.getTime() - now;
}
