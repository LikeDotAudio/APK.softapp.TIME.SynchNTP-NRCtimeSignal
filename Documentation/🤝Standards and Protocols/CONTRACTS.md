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
| `APK.audio/Time/Mark` (from `Topics.timeMark()`) | yes | 0 | `src/mqttBus.ts:16`, publish `:102`-`121`, clear (empty retained payload) `:123`-`128` |

Payload: `nextMarkEpochMs`, `offsetMs`, `delayMs`, `silenceSeconds`, `computedAt`, `measured`, `source` = `APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal`, `schemaVersion` 1, `instance` (per tab). Schema: `contracts/src/time-mark.ts`. Client id `nrc-time-signal-<instance>` (`src/mqttBus.ts:64`). The bus helper is `/FrontEnd/shared/apk-bus.js`.

Subscriber: `POD.THICK/AUDIO.komand/src/time_of_day.rs` reads `measured` and `offsetMs` and uses the offset only when `measured` is true (`time_of_day.rs:231`-`233`). It does not read `nextMarkEpochMs` or `computedAt`.

## The signal (`src/signalConfig.ts:3`-`25`)

| Item | Value |
| --- | --- |
| tone | 800 Hz |
| pip | 300 ms |
| dash | 1000 ms |
| edge | 5 ms raised cosine (33 points, `src/audioEngine.ts:39`) |
| silence before the mark | 10 s or 6 s |
| second kinds | `dash`, `silent`, `pip` |

Scheduling: look-ahead 2000 ms, pass every 250 ms (`src/timeScheduler.ts:7`-`8`). Modes `once`, `minute`, `hour`.

## App describe() (`src/app.ts:59`-`81`)

Name "NRC time signal". Inputs: host clock (`GET /api/time`), browser clock. Outputs: the signal (audio), the next mark (bus, topic above). Controls: the four buttons, silence, level. Problems: `fetch_failed`, `timeout`, `bad_json`, `unsupported_browser`, `permission_denied`, `publish_failed`.

## Manifest

`display.json`: id `TIME-NRC-Time-Signal`, topic `APK.audio/Gui/Softapps/TIME/TimeSignal`, `requires: ["/api/time"]`, stage 01, feeds `APK:OS/Clock`.

## Payload rules and `/api/time` details

| Contract | Kept at |
| --- | --- |
| `nextMarkEpochMs` is a whole minute; `offsetMs` and `delayMs` are null when not measured; `silenceSeconds` is 10 or 6; `computedAt` is official time in ms | `signal-laws.test.js:311`-`343`, `src/mqttBus.ts:108`-`118`, `contracts/src/time-mark.ts:73`-`95` |
| `instance` is 1 to 8 lower-case hex digits | `src/mqttBus.ts:29`, `signal-laws.test.js:343` |
| A mark is sent once per new value and only while the broker link is live; a mode that ends clears it | `src/mqttBus.ts:102`-`107`, `src/timeScheduler.ts:107`-`119` |
| The request uses `cache: no-store`; a non-2xx status, non-JSON body or bad field gives a reason and does not stop the sound | `src/timeApi.ts:95`-`113` |
| The page takes 5 samples at load and on return to view, and 3 every 60 s; a failed burst keeps the old offset | `src/app.ts:334`-`338`, `src/referenceSync.ts:28`-`42` |
| `sync.source` is shown as the host zone | `src/referenceSync.ts:37`, `src/app.ts:203`-`205` |

The server reply also has `received_ns` and `server`; `sync` also has `source`, `ntp_service`, `said_by`, `age_s` (`WEB.OsApi/SRC/osapi/clock.py:68`-`83`, `:202`-`218`). This page does not require them.

## Exported module API (TIME.nrc imports it)

| Module | Exports |
| --- | --- |
| `dist/referenceSync.js` | `ref` (`offsetMs, delayMs, sync, source, resolutionNs, at, failed`), `officialNow()`, `synchronise(samples=5, onUpdate, fetchImpl)`, and again `API_TIME, TIME_REPLY_VERSION, parseTimeReply, sampleFrom, exchange, bestOf` (`src/referenceSync.ts:9`-`42`) |
| `dist/timeApi.js` | the six above and `SAMPLE_SPACING_MS` (`src/timeApi.ts:20`-`129`) |

## Scheduling and level

- `once` ends 60 s after the next whole second; `minute` has no end; `hour` sounds minute 59 and the mark at minute 0 (`src/timeScheduler.ts:18`-`25`, `:91`-`96`).
- Level 0 to 100 (default 55) maps to -40 to 0 dBFS; 0 is silence (`src/audioEngine.ts:14`-`23`, `index.html:334`).

## Page, table and globals

- Loads `vendor/apk-contracts/apk-contracts.global.js`, `vendor/apk-softapp/apk-softapp.js` (`window.APKSoftapp.describe`, `.showProblem`), `vendor/apk-table/apk-table.js`, then `dist/app.js` (`index.html:395`-`398`).
- At run time loads `/FrontEnd/shared/apk-bus.js` and uses `window.APKBus.connect` (`src/mqttBus.ts:42`-`64`).
- The reference table is the `APKTable` host `time-signal-reference`, with cells `factSource, factSync, factOffset, factDelay, factLatency, factPlacement, factBus` (`index.html:354`-`363`).

## Build, test and environment

| Contract | Kept at |
| --- | --- |
| `npm run build` (tsc to `dist/`, ES2022 modules), `check:dist` (dist must not change), `test`, `check` | `package.json:6`-`10`, `tsconfig.json:2`-`13` |
| devDependency `@apkaudio/contracts` by `file:` path; TypeScript 5.9.3 | `package.json:12`-`14` |
| `API_TIME_URL` also asks a live node | `api-time.test.js:92`-`95` |

## Audit coverage

Line-by-line audit. Read: `README.md`, `.gitignore`, `display.json`, `package.json`, `tsconfig.json`, `src/app.ts`, `src/audioEngine.ts`, `src/mqttBus.ts`, `src/referenceSync.ts`, `src/signalConfig.ts`, `src/timeApi.ts`, `src/timeScheduler.ts`, `src/types.ts`, `index.html`, `api-time.test.js`, `signal-laws.test.js`, `tests/table.test.js`, `tests/apk-table-shim.cjs`. Not read: `dist/` (build output; not compared with `src/`), `package-lock.json`, `vendor/` (copies).
