"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bus = exports.BUS_WS_PORT = exports.MQTT_LIB = exports.MARK_TOPIC = void 0;
exports.brokerSeedUrl = brokerSeedUrl;
exports.withMqttLib = withMqttLib;
exports.connectBus = connectBus;
exports.publishMark = publishMark;
exports.clearMark = clearMark;
const referenceSync_js_1 = require("./referenceSync.js");
const signalConfig_js_1 = require("./signalConfig.js");
exports.MARK_TOPIC = 'APK.audio/Time/Mark';
exports.MQTT_LIB = '/engine/vendor/mqtt.min.js';
exports.BUS_WS_PORT = 9001;
exports.bus = {
    state: 'not tried',
    why: '',
    url: null,
    client: null,
    published: 0,
    lastMark: null
};
let mqttLoading = null;
function brokerSeedUrl() {
    const host = location.hostname;
    const loopback = !host || host === 'localhost' || host === '127.0.0.1' || host === '::1';
    return `ws://${loopback ? '127.0.0.1' : host}:${exports.BUS_WS_PORT}`;
}
function withMqttLib() {
    if (window.mqtt)
        return Promise.resolve(window.mqtt);
    if (mqttLoading)
        return mqttLoading;
    mqttLoading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = exports.MQTT_LIB;
        script.onload = () => window.mqtt
            ? resolve(window.mqtt)
            : reject(new Error('mqtt.js loaded but exported nothing'));
        script.onerror = () => reject(new Error(`no mqtt.js at ${exports.MQTT_LIB}`));
        document.head.appendChild(script);
    });
    return mqttLoading;
}
function connectBus(onUpdate) {
    if (exports.bus.state !== 'not tried')
        return;
    exports.bus.state = 'connecting';
    exports.bus.url = brokerSeedUrl();
    if (onUpdate)
        onUpdate();
    withMqttLib().then(mqtt => {
        const client = mqtt.connect(exports.bus.url, {
            clientId: 'nrc-time-signal-' + Math.random().toString(16).slice(2, 8),
            reconnectPeriod: 5000,
            connectTimeout: 4000
        });
        client.on('connect', () => {
            exports.bus.state = 'live';
            exports.bus.why = '';
            if (onUpdate)
                onUpdate();
        });
        client.on('error', (err) => {
            exports.bus.state = 'unavailable';
            exports.bus.why = String(err && err.message || err);
            if (onUpdate)
                onUpdate();
        });
        client.on('close', () => {
            if (exports.bus.state === 'live') {
                exports.bus.state = 'unavailable';
                exports.bus.why = 'connection closed';
            }
            if (onUpdate)
                onUpdate();
        });
        exports.bus.client = client;
    }).catch(err => {
        exports.bus.state = 'unavailable';
        exports.bus.why = err.message;
        if (onUpdate)
            onUpdate();
    });
}
function publishMark(nextMarkEpochMs, computedAtMs, onUpdate) {
    if (!exports.bus.client || exports.bus.state !== 'live')
        return;
    if (nextMarkEpochMs === null)
        return;
    if (exports.bus.lastMark === nextMarkEpochMs)
        return;
    exports.bus.lastMark = nextMarkEpochMs;
    exports.bus.client.publish(exports.MARK_TOPIC, JSON.stringify({
        nextMarkEpochMs: nextMarkEpochMs,
        offsetMs: referenceSync_js_1.ref.offsetMs,
        delayMs: referenceSync_js_1.ref.delayMs,
        silenceSeconds: (0, signalConfig_js_1.getSilenceSeconds)(),
        computedAt: computedAtMs,
        measured: referenceSync_js_1.ref.offsetMs !== null,
        source: 'APK:Softapps/TIME/NRC Time Signal'
    }), { retain: true, qos: 0 }, (err) => {
        if (err) {
            exports.bus.state = 'unavailable';
            exports.bus.why = String(err.message || err);
            if (onUpdate)
                onUpdate();
        }
        else {
            exports.bus.published += 1;
            if (onUpdate)
                onUpdate();
        }
    });
}
function clearMark(onUpdate) {
    if (!exports.bus.client || exports.bus.state !== 'live')
        return;
    exports.bus.lastMark = null;
    exports.bus.client.publish(exports.MARK_TOPIC, '', { retain: true, qos: 0 });
    if (onUpdate)
        onUpdate();
}
