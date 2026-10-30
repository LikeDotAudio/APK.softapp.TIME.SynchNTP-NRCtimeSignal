import { SIGNAL } from './signalConfig.js';
let ctx = null;
let master = null;
export function getAudioContext() {
    return ctx;
}
export function getMasterGain() {
    return master;
}
export function levelToGain(pct) {
    if (pct <= 0)
        return 0;
    const db = -40 + (pct / 100) * 40;
    return Math.pow(10, db / 20);
}
export function levelToDb(pct) {
    if (pct <= 0)
        return '−∞';
    return `−${(40 - (pct / 100) * 40).toFixed(0)} dBFS`;
}
export function initAudio(initialLevelPct) {
    if (!ctx) {
        const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioCtxClass({ latencyHint: 'interactive' });
        master = ctx.createGain();
        master.gain.value = levelToGain(initialLevelPct);
        master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
        ctx.resume();
    }
    return ctx;
}
const EDGE_POINTS = 33;
function raisedCosine(rising) {
    const curve = new Float32Array(EDGE_POINTS);
    for (let i = 0; i < EDGE_POINTS; i++) {
        const x = i / (EDGE_POINTS - 1);
        const value = 0.5 - 0.5 * Math.cos(Math.PI * x);
        curve[i] = rising ? value : 1 - value;
    }
    return curve;
}
const RISE = raisedCosine(true);
const FALL = raisedCosine(false);
export function scheduleBurst(when, durationMs, initialLevelPct) {
    const context = initAudio(initialLevelPct);
    const edge = SIGNAL.edgeMs / 1000;
    const duration = durationMs / 1000;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = SIGNAL.toneHz;
    const shape = context.createGain();
    shape.gain.value = 0;
    if (master) {
        osc.connect(shape);
        shape.connect(master);
    }
    shape.gain.setValueCurveAtTime(RISE, when, edge);
    shape.gain.setValueAtTime(1, when + edge);
    shape.gain.setValueCurveAtTime(FALL, when + duration - edge, edge);
    osc.start(when);
    osc.stop(when + duration + 0.02);
    osc.onended = () => {
        try {
            osc.disconnect();
            shape.disconnect();
        }
        catch (e) { }
    };
    return { at: when, durationMs };
}
