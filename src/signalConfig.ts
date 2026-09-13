import { SignalConfig } from './types.js';

export const SIGNAL: SignalConfig = {
    toneHz: 800,
    pipMs: 300,
    dashMs: 1000,
    edgeMs: 5
};

export const SILENCE_CHOICES = [10, 6];
let currentSilenceSeconds = SILENCE_CHOICES[0];

export function getSilenceSeconds(): number {
    return currentSilenceSeconds;
}

export function setSilenceSeconds(sec: number): void {
    currentSilenceSeconds = sec;
}

export function secondKind(second: number): 'dash' | 'silent' | 'pip' {
    if (second === 0) return 'dash';
    if (second >= 60 - currentSilenceSeconds) return 'silent';
    return 'pip';
}
