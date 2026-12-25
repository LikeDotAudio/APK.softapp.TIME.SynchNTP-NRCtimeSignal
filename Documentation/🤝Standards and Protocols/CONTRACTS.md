# TIME.SynchNTP-NRCtimeSignal contracts

## HTTP: `GET /api/time` (required, served by WEB.OsApi `server_time()`, `WEB.OsApi/SRC/osapi/clock.py:198`)

Read by `parseTimeReply` (`src/timeApi.ts:52`):

| Field | Rule |
| --- | --- |
| `v` | optional, absent = 1; any other value than `TIME_REPLY_VERSION` 1 is refused by name |
| `received_ms`, `replied_ms` | numbers, required |
| `resolution_ns` | number, optional |
| `sync` | object or null; `sync.synchronised` is true, false or null |

Exchange: offset and delay the NTP way (`sampleFrom`), samples 90 ms apart (`SAMPLE_SPACING_MS`, `src/timeApi.ts:25`), lowest delay kept (`bestOf`). TIME.nrc imports the built `dist/referenceSync.js`.

## MQTT

| Topic | Retained | QoS | Kept at |
| --- | --- | --- | --- |
| `APK.audio/Time/Mark` (from `Topics.timeMark()`) | yes | 0 | `src/mqttBus.ts:16`, publish `:102`-`120`, clear (empty payload) `:123`-`126` |

Payload: `nextMarkEpochMs`, `offsetMs`, `delayMs`, `silenceSeconds`, `computedAt`, `measured`, `source` = `APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal`, `schemaVersion` 1, `instance` (per tab). Schema: `contracts/src/time-mark.ts`. Client id `nrc-time-signal-<instance>` (`src/mqttBus.ts:64`). The bus helper is `/FrontEnd/shared/apk-bus.js`.

Subscriber: `POD.THICK/AUDIO.komand/src/time_of_day.rs` reads only `offsetMs`.

## The signal (`src/signalConfig.ts:3`-`21`)

| Item | Value |
| --- | --- |
| tone | 800 Hz |
| pip | 300 ms |
| dash | 1000 ms |
| edge | 5 ms raised cosine (33 points, `src/audioEngine.ts:39`) |
| silence before the mark | 10 s or 6 s |
| second kinds | `dash`, `silent`, `pip` |

Scheduling: look-ahead 2000 ms, pass every 250 ms (`src/timeScheduler.ts:7`-`8`). Modes `once`, `minute`, `hour`.

## App describe() (`src/app.ts:60`-`80`)

Name "NRC time signal". Inputs: host clock (`GET /api/time`), browser clock. Outputs: the signal (audio), the next mark (bus, topic above). Controls: the four buttons, silence, level. Problems: `fetch_failed`, `timeout`, `bad_json`, `unsupported_browser`, `permission_denied`, `publish_failed`.

## Manifest

`display.json`: id `TIME-NRC-Time-Signal`, topic `APK.audio/Gui/Softapps/TIME/TimeSignal`, `requires: ["/api/time"]`, stage 01, feeds `APK:OS/Clock`.
