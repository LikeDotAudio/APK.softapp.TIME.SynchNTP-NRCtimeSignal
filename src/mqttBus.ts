import { BusInfo } from './types.js';
import { ref } from './referenceSync.js';
import { getSilenceSeconds } from './signalConfig.js';

/* Minted by the contracts topic builder, `Topics.timeMark()`, from the zod-free
   browser bundle vendored at vendor/apk-contracts/apk-contracts.mjs (copied by
   root `.apk.scripts/vendor_contract_web.py`; the root `webtokens` lane fails
   if it drifts from contracts/generated/web). A relative static import, so the
   page needs no /APK:OS/ (it also runs from apk.audio and from disk) and no
   top-level await (which would land app.ts's DOMContentLoaded listener late).
   The bundle ships no .d.ts and the vendor folder may hold only its own files,
   hence the one ts-ignore: the value is checked by signal-laws.test.js. */
// @ts-ignore — untyped vendored ESM (see above)
import { Topics } from '../vendor/apk-contracts/apk-contracts.mjs';

export const MARK_TOPIC: string = Topics.timeMark();
/* The shell's one softapp bus helper (WEB.Frontend-Assets
   SRC/FrontEnd/shared/apk-bus.js): broker URL discovery (the OS shell's own
   session when framed, `oa_bus_url`, same-origin /mqtt), the one vendored
   mqtt.js, credentials passed through. This page no longer guesses ws://:9001. */
export const BUS_HELPER = '/FrontEnd/shared/apk-bus.js';
/* Who published the mark: this softapp's served path, the folder it lives in. */
export const MARK_SOURCE = 'APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal';
/* Mark payload version (see the handoff in DELIVERY: TimeMarkSchema to declare
   it). Consumers that do not know it ignore it — AUDIO.komand reads two fields. */
export const MARK_SCHEMA_VERSION = 1;
/* Which open tab this is. Two live tabs both publish the retained mark; with
   this a reader can tell them apart instead of seeing one flapping writer. */
export const MARK_INSTANCE = Math.random().toString(16).slice(2, 10);

export const bus: BusInfo = {
    state: 'not tried',
    why: '',
    url: null,
    client: null,
    published: 0,
    lastMark: null
};

let helperLoading: Promise<any> | null = null;

export function withBusHelper(): Promise<any> {
    const w = window as any;
    if (w.APKBus) return Promise.resolve(w.APKBus);
    if (helperLoading) return helperLoading;
    helperLoading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = BUS_HELPER;
        script.onload = () => w.APKBus
            ? resolve(w.APKBus)
            : reject(new Error('apk-bus.js loaded but exported nothing'));
        script.onerror = () => reject(new Error(`no bus helper at ${BUS_HELPER}`));
        document.head.appendChild(script);
    });
    return helperLoading;
}

export function connectBus(onUpdate?: () => void) {
    if (bus.state !== 'not tried') return;
    bus.state = 'connecting';
    if (onUpdate) onUpdate();

    withBusHelper()
        .then(APKBus => APKBus.connect({ clientId: 'nrc-time-signal-' + MARK_INSTANCE }))
        .then((link: any) => {
            if (!link) {
                bus.state = 'unavailable';
                bus.why = 'this page has no broker';
                if (onUpdate) onUpdate();
                return;
            }
            bus.client = link;
            bus.url = link.url || null;
            const live = () => {
                bus.state = 'live';
                bus.why = '';
                bus.url = link.url || bus.url;
                if (onUpdate) onUpdate();
            };
            link.on('connect', live);
            link.on('error', (err: any) => {
                bus.state = 'unavailable';
                bus.why = String(err && err.message || err);
                if (onUpdate) onUpdate();
            });
            link.on('close', () => {
                if (bus.state === 'live') {
                    bus.state = 'unavailable';
                    bus.why = 'connection closed';
                }
                if (onUpdate) onUpdate();
            });
            if (link.connected) live();
        })
        .catch((err: any) => {
            bus.state = 'unavailable';
            bus.why = err.message;
            if (onUpdate) onUpdate();
        });
}

export function publishMark(nextMarkEpochMs: number | null, computedAtMs: number, onUpdate?: () => void) {
    if (!bus.client || bus.state !== 'live') return;
    if (nextMarkEpochMs === null) return;
    if (bus.lastMark === nextMarkEpochMs) return;

    bus.lastMark = nextMarkEpochMs;
    bus.client.publish(MARK_TOPIC, JSON.stringify({
        nextMarkEpochMs: nextMarkEpochMs,
        offsetMs: ref.offsetMs,
        delayMs: ref.delayMs,
        silenceSeconds: getSilenceSeconds(),
        computedAt: computedAtMs,
        measured: ref.offsetMs !== null,
        source: MARK_SOURCE,
        schemaVersion: MARK_SCHEMA_VERSION,
        instance: MARK_INSTANCE
    }), { retain: true, qos: 0 });
    bus.published += 1;
    if (onUpdate) onUpdate();
}

export function clearMark(onUpdate?: () => void) {
    if (!bus.client || bus.state !== 'live') return;
    bus.lastMark = null;
    bus.client.publish(MARK_TOPIC, '', { retain: true, qos: 0 });
    if (onUpdate) onUpdate();
}
