"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SILENCE_CHOICES = exports.SIGNAL = void 0;
exports.getSilenceSeconds = getSilenceSeconds;
exports.setSilenceSeconds = setSilenceSeconds;
exports.secondKind = secondKind;
exports.SIGNAL = {
    toneHz: 800,
    pipMs: 300,
    dashMs: 1000,
    edgeMs: 5
};
exports.SILENCE_CHOICES = [10, 6];
let currentSilenceSeconds = exports.SILENCE_CHOICES[0];
function getSilenceSeconds() {
    return currentSilenceSeconds;
}
function setSilenceSeconds(sec) {
    currentSilenceSeconds = sec;
}
function secondKind(second) {
    if (second === 0)
        return 'dash';
    if (second >= 60 - currentSilenceSeconds)
        return 'silent';
    return 'pip';
}
