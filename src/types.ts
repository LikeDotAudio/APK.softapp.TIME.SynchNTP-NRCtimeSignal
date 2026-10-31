export interface SignalConfig {
    toneHz: number;
    pipMs: number;
    dashMs: number;
    edgeMs: number;
}

export type RunMode = null | 'once' | 'minute' | 'hour';

export type BusState = 'not tried' | 'connecting' | 'live' | 'unavailable';

export interface TimeReference {
    offsetMs: number | null;
    delayMs: number | null;
    sync: { source?: string | null; synchronised?: boolean | null; [key: string]: unknown } | null;
    source: string | null;
    resolutionNs: number | null;
    at: number | null;
    /** Why the last burst measured nothing, or null. */
    failed: string | null;
}

export interface BusInfo {
    state: BusState;
    why: string;
    url: string | null;
    client: any | null;
    published: number;
    lastMark: number | null;
}

export interface RunInfo {
    mode: RunMode;
    timer: any | null;
    scheduledUpTo: number;
    endsAt: number | null;
    firing: Map<number, number>;
}
