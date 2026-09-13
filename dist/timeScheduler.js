"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.run = exports.SCHEDULE_EVERY_MS = exports.LOOKAHEAD_MS = void 0;
exports.minuteSounds = minuteSounds;
exports.nextMarkAfter = nextMarkAfter;
exports.schedulePass = schedulePass;
exports.start = start;
exports.finish = finish;
exports.stopNow = stopNow;
exports.untilNextHour = untilNextHour;
const referenceSync_js_1 = require("./referenceSync.js");
const signalConfig_js_1 = require("./signalConfig.js");
const audioEngine_js_1 = require("./audioEngine.js");
const mqttBus_js_1 = require("./mqttBus.js");
exports.LOOKAHEAD_MS = 2000;
exports.SCHEDULE_EVERY_MS = 250;
exports.run = {
    mode: null,
    timer: null,
    scheduledUpTo: 0,
    endsAt: null,
    firing: new Map()
};
function minuteSounds(date) {
    if (exports.run.mode === 'minute' || exports.run.mode === 'once')
        return true;
    if (exports.run.mode === 'hour') {
        const minute = date.getMinutes();
        const second = date.getSeconds();
        return minute === 59 || (minute === 0 && second === 0);
    }
    return false;
}
function nextMarkAfter(officialMs) {
    let minute = Math.ceil(officialMs / 60000) * 60000;
    for (let i = 0; i <= 60; i++, minute += 60000) {
        if (exports.run.endsAt !== null && minute > exports.run.endsAt)
            return null;
        if (minuteSounds(new Date(minute)))
            return minute;
    }
    return null;
}
function schedulePass(callbacks) {
    const ctx = (0, audioEngine_js_1.getAudioContext)();
    if (!exports.run.mode || !ctx)
        return;
    const nowOfficial = (0, referenceSync_js_1.officialNow)();
    const nowAudio = ctx.currentTime;
    (0, mqttBus_js_1.publishMark)(nextMarkAfter(nowOfficial), nowOfficial, callbacks.renderFacts);
    const from = Math.max(exports.run.scheduledUpTo, nowOfficial);
    const until = nowOfficial + exports.LOOKAHEAD_MS;
    let second = Math.ceil(from / 1000) * 1000;
    for (; second < until; second += 1000) {
        if (exports.run.endsAt !== null && second > exports.run.endsAt) {
            finish(callbacks);
            return;
        }
        const marked = new Date(second);
        if (!minuteSounds(marked))
            continue;
        const kind = (0, signalConfig_js_1.secondKind)(marked.getSeconds());
        if (kind === 'silent')
            continue;
        const audioAt = nowAudio + (second - nowOfficial) / 1000;
        if (audioAt <= nowAudio)
            continue;
        (0, audioEngine_js_1.scheduleBurst)(audioAt, kind === 'dash' ? signalConfig_js_1.SIGNAL.dashMs : signalConfig_js_1.SIGNAL.pipMs, callbacks.getLevel());
        exports.run.firing.set(marked.getSeconds(), second);
    }
    exports.run.scheduledUpTo = second;
    callbacks.renderStatus();
}
function start(mode, callbacks) {
    (0, audioEngine_js_1.initAudio)(callbacks.getLevel());
    (0, mqttBus_js_1.connectBus)(callbacks.renderFacts);
    exports.run.mode = mode;
    exports.run.scheduledUpTo = 0;
    exports.run.firing.clear();
    if (mode === 'once') {
        const now = (0, referenceSync_js_1.officialNow)();
        exports.run.endsAt = Math.ceil(now / 1000) * 1000 + 60000;
    }
    else {
        exports.run.endsAt = null;
    }
    if (exports.run.timer)
        clearInterval(exports.run.timer);
    exports.run.timer = setInterval(() => schedulePass(callbacks), exports.SCHEDULE_EVERY_MS);
    schedulePass(callbacks);
    callbacks.renderControls();
    callbacks.renderStatus();
    callbacks.renderFacts();
}
function finish(callbacks) {
    (0, mqttBus_js_1.clearMark)(callbacks.renderFacts);
    if (exports.run.timer)
        clearInterval(exports.run.timer);
    exports.run.timer = null;
    exports.run.mode = null;
    exports.run.endsAt = null;
    exports.run.scheduledUpTo = 0;
    callbacks.renderControls();
    callbacks.renderStatus();
}
function stopNow(callbacks) {
    (0, mqttBus_js_1.clearMark)(callbacks.renderFacts);
    const master = (0, audioEngine_js_1.getMasterGain)();
    const ctx = (0, audioEngine_js_1.getAudioContext)();
    if (master && ctx) {
        const at = ctx.currentTime;
        master.gain.cancelScheduledValues(at);
        master.gain.setValueAtTime(master.gain.value, at);
        master.gain.linearRampToValueAtTime(0, at + 0.03);
        setTimeout(() => {
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.value = (0, audioEngine_js_1.levelToGain)(callbacks.getLevel());
        }, 120);
    }
    finish(callbacks);
}
function untilNextHour() {
    const now = (0, referenceSync_js_1.officialNow)();
    const next = new Date(now);
    next.setMinutes(59, 50, 0);
    if (next.getTime() <= now)
        next.setHours(next.getHours() + 1);
    return next.getTime() - now;
}
