# TIME.SynchNTP-NRCtimeSignal

> 📻 **Time Signal** — the NRC (Canada) time signal generated in the browser: an 800 Hz pip at the start of every second, a silence before the mark, and a one-second long dash on the minute. Every edge is placed on the Web Audio clock, offset against the host's clock by an NTP-style exchange, and the next mark is published on the bus.

---

## 🧩 Architectural Role
* **Family**: TIME (time, scheduling and sync)
* **Category**: Utilities / 01 · Source (`display.json` `group` / `subGroup`)
* **Pipeline Stage**: 01 · Source — a reference signal; its retained mark feeds anything that wants the bench's measured clock offset (e.g. `POD.THICK/AUDIO.komand`, `src/time_of_day.rs`)

---

## ⚙️ Repository Overview
A standalone Git repository, mounted as a submodule at `PODS/POD.THIN/Softapps/TIME/TIME.SynchNTP-NRCtimeSignal` in the APK.audio monorepo. A static web page: `index.html` holds the markup, styles and the design notes (the long comment in `<head>`), and loads `./dist/app.js` as an ES module.

| File | What it does |
|---|---|
| `src/signalConfig.ts` | The signal: 800 Hz, 300 ms pip, 1000 ms dash, 5 ms raised-cosine edges; silence before the mark 10 s or 6 s (`SILENCE_CHOICES`); `secondKind()` → `dash` / `silent` / `pip` |
| `src/timeScheduler.ts` | Lookahead scheduler: a 2 s window (`LOOKAHEAD_MS`) committed on `AudioContext.currentTime`, re-run by an interval timer; modes `once`, `minute`, `hour` (sounds minute 59 and the mark) |
| `src/audioEngine.ts` | Oscillator + gain envelope per burst |
| `src/timeApi.ts` | **The one `/api/time` client** (shared with TIME.nrc): `parseTimeReply` (reply contract, version `v` — absent = 1, anything else refused by name), `sampleFrom` (NTP offset/delay), `exchange`, `bestOf` (burst, 90 ms apart, keep the lowest delay) |
| `src/referenceSync.ts` | `ref` (offset, delay, sync, source, resolution, `failed` reason) and `synchronise()`: best of 5, re-synced (3 samples) every 60 s. TIME.nrc imports this built module |
| `src/mqttBus.ts` | Publishes the next mark, retained, on `APK.audio/Time/Mark` through the shell's bus helper `/FrontEnd/shared/apk-bus.js` (`APKBus.connect`: broker discovery, the one vendored mqtt.js, credentials) |
| `src/app.ts` | UI wiring: Play the minute now, Arm for the hour, Arm every minute, Stop, silence choice, level |
| `vendor/apk-contracts/apk-contracts.mjs` | The contracts browser bundle (vendored by root `.apk.scripts/vendor_contract_web.py`, held by the `webtokens` lane); `Topics.timeMark()` mints the mark's topic |
| `dist/*.js` | The compiled ES modules the page loads (`<script type="module">`) — committed; rebuild after any `src/` edit |
| `signal-laws.test.js` | Node test that imports the `dist/` modules the page loads, against a stub `AudioContext`; validates the published mark with the real `TimeMarkSchema` and the topic against `Topics.timeMark()` |
| `api-time.test.js` | The `/api/time` contract: parser rules, and the real WEB.OsApi `server_time()` answer parsed by the page's own parser (`API_TIME_URL=` also asks a live node) |
| `package.json` | `"type": "module"`; `build`, `test`, `check` (build + `dist/` unchanged + test); devDependencies only: `typescript` 5.9.3 and `@apkaudio/contracts` (`file:` the monorepo's contracts/) |

### What it serves and publishes
* **Requires** `GET /api/time` from the host (served by `PODS/POD.THIN/WEB.OsApi/SRC/server.py`). Without it — opened from disk or from apk.audio — the offset is unmeasured and edges are placed against the browser's own clock.
* **Publishes** `APK.audio/Time/Mark`, retained, once per new mark:
  `{ nextMarkEpochMs, offsetMs, delayMs, silenceSeconds, computedAt, measured, source, schemaVersion, instance }`, with `source` = `APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal` (`MARK_SOURCE`), `schemaVersion` 1 and `instance` a per-tab id, so two live tabs are distinguishable. Cleared (empty retained payload) on stop. No broker is not an error: the signal plays the same.

---

## 🚀 Usage & Integration
* **Web Portal Entry**: `index.html` — the OS shell tile "Time Signal" (`display.json`, topic `APK.audio/Gui/Softapps/TIME/TimeSignal`)
* **Remote Repository**: https://github.com/LikeDotAudio/APK.softapp.TIME.SynchNTP-NRCtimeSignal.git

### Build
```bash
npm install --offline     # typescript 5.9.3 + the contracts link; dev-only, nothing ships
npm run build             # tsc -p tsconfig.json → dist/ (ES2022 modules)
npm run check             # build, fail if dist/ changed, then npm test
```

### Test
```bash
npm test        # signal-laws.test.js + api-time.test.js
```
It fails if `dist/` is not ES modules, if the mark fails `TimeMarkSchema`, or if WEB.OsApi's `server_time()` answer is not a reply the page can parse. Needs the root contracts built (`npm --prefix ../../../../../contracts run build`).

---

## 🏛 Philosophy

* **An edge is placed on the audio clock, never by a timer.** Bursts are committed with `start(when)` against `AudioContext.currentTime`; the interval timer only schedules the next 2 s window and may be late without moving an edge (`src/timeScheduler.ts`, `src/audioEngine.ts`).
* **One mapping per pass.** Wall → audio time is computed once per scheduling pass, and the bus message is published from that pass rather than from a UI callback, so there is one answer per pass (`src/timeScheduler.ts`, `publishMark` in `src/mqttBus.ts`).
* **Faithful, not nearly right.** No omitted 29th pip (that is CHU/WWV, not NRC); 5 ms edges so a listener keys off the tone, not a click (`src/signalConfig.ts`, header comment in `index.html`).
* **Say whether it was measured.** The mark carries `measured: offsetMs !== null`; without `/api/time` the page still plays but reports the offset as unmeasured rather than pretending (`src/referenceSync.ts`, `src/mqttBus.ts`) — refusal over fabrication.
* **Retained state for late joiners.** The mark is retained, so something that connects later can ask "when is the next mark" (`src/mqttBus.ts`).
* **The broker is the shell's.** The page asks the shared bus helper (`APKBus.connect`) rather than guessing a port; no broker is not an error state (`connectBus` in `src/mqttBus.ts`).

---

## 📚 Wiki
The depth lives in the wiki: [Documentation/README.md](Documentation/README.md) — principles, architecture, delivery.

## 🛣 Plans
Plans live only in the monorepo roadmap: `Documentation/🛣Roadmap/roadmap.htm`.

**Documentation:** [Manual](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/MANUAL.md) · [Contracts](Documentation/%F0%9F%A4%9DStandards%20and%20Protocols/CONTRACTS.md) · [Character](Documentation/%F0%9F%8F%9BPhilosophy/CHARACTER.md) · [Ideas](Documentation/%F0%9F%92%A1Notes%20and%20Ideas/DEVELOPMENT-IDEAS.md)

<!-- wiki:smoke -->
**Smoke test** — ✅ PASS 2/2 since 2026-11-12 00:40 EST — [results](Documentation/%F0%9F%A7%A9Manual%20and%20Artifacts/SMOKE.md)
<!-- /wiki:smoke -->
