import { BusInfo } from './types.js';
import { ref } from './referenceSync.js';
import { getSilenceSeconds } from './signalConfig.js';

export const MARK_TOPIC = 'APK.audio/Time/Mark';
export const MQTT_LIB = '/engine/vendor/mqtt.min.js';
export const BUS_WS_PORT = 9001;
/* Who published the mark: this softapp's served path, the folder it lives in. */
export const MARK_SOURCE = 'APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal';

export const bus: BusInfo = {
    state: 'not tried',
    why: '',
    url: null,
    client: null,
    published: 0,
    lastMark: null
};

let mqttLoading: Promise<any> | null = null;

export function brokerSeedUrl(): string {
    const host = location.hostname;
    const loopback = !host || host === 'localhost' || host === '127.0.0.1' || host === '::1';
    return `ws://${loopback ? '127.0.0.1' : host}:${BUS_WS_PORT}`;
}

export function withMqttLib(): Promise<any> {
    if ((window as any).mqtt) return Promise.resolve((window as any).mqtt);
    if (mqttLoading) return mqttLoading;
    mqttLoading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = MQTT_LIB;
        script.onload = () => (window as any).mqtt
            ? resolve((window as any).mqtt)
            : reject(new Error('mqtt.js loaded but exported nothing'));
        script.onerror = () => reject(new Error(`no mqtt.js at ${MQTT_LIB}`));
        document.head.appendChild(script);
    });
    return mqttLoading;
}

export function connectBus(onUpdate?: () => void) {
    if (bus.state !== 'not tried') return;
    bus.state = 'connecting';
    bus.url = brokerSeedUrl();
    if (onUpdate) onUpdate();

    withMqttLib().then(mqtt => {
        const client = mqtt.connect(bus.url, {
            clientId: 'nrc-time-signal-' + Math.random().toString(16).slice(2, 8),
            reconnectPeriod: 5000,
            connectTimeout: 4000
        });
        client.on('connect', () => {
            bus.state = 'live';
            bus.why = '';
            if (onUpdate) onUpdate();
        });
        client.on('error', (err: any) => {
            bus.state = 'unavailable';
            bus.why = String(err && err.message || err);
            if (onUpdate) onUpdate();
        });
        client.on('close', () => {
            if (bus.state === 'live') {
                bus.state = 'unavailable';
                bus.why = 'connection closed';
            }
            if (onUpdate) onUpdate();
        });
        bus.client = client;
    }).catch(err => {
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
        source: MARK_SOURCE
    }), { retain: true, qos: 0 }, (err: any) => {
        if (err) {
            bus.state = 'unavailable';
            bus.why = String(err.message || err);
            if (onUpdate) onUpdate();
        } else {
            bus.published += 1;
            if (onUpdate) onUpdate();
        }
    });
}

export function clearMark(onUpdate?: () => void) {
    if (!bus.client || bus.state !== 'live') return;
    bus.lastMark = null;
    bus.client.publish(MARK_TOPIC, '', { retain: true, qos: 0 });
    if (onUpdate) onUpdate();
}
