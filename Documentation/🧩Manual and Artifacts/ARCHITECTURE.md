# TIME.SynchNTP-NRCtimeSignal architecture

## Using it

Open `index.html` from the OS (tile "Time Signal"). Buttons: **Play the minute now** (`once`),
**Arm for the hour** (`hour`: sounds minute 59 and the mark), **Arm every minute** (`minute`),
**Stop**. Pick the silence (10 s as announced, 6 s since 2011) and the level (−40…0 dBFS). The
facts table shows the time source, host discipline, measured offset and delay, output latency,
placement and the bus state. A click is needed before any sound (browser autoplay rule).

## Files

| File | Role |
|---|---|
| `index.html` | Markup, styles, the design notes (comment in `<head>`); loads `./dist/app.js` as a module |
| `src/signalConfig.ts` | `SIGNAL`, `SILENCE_CHOICES`, `secondKind(s)` → `dash` / `silent` / `pip` |
| `src/timeApi.ts` | The shared `/api/time` client: `parseTimeReply` (versioned), `sampleFrom`, `exchange`, `bestOf` |
| `src/referenceSync.ts` | `ref` + `synchronise()` keeping the lowest-delay sample; imported by TIME.nrc |
| `src/audioEngine.ts` | Lazy `AudioContext` + master gain; `scheduleBurst(when, ms)` builds oscillator → shape gain → master |
| `src/timeScheduler.ts` | `run` state, `schedulePass`, `start`, `stopNow`, `nextMarkAfter`; `LOOKAHEAD_MS` 2000, `SCHEDULE_EVERY_MS` 250 |
| `src/mqttBus.ts` | Loads `/FrontEnd/shared/apk-bus.js`, `APKBus.connect`, `publishMark` (with `schemaVersion`, `instance`), `clearMark` |
| `src/app.ts` | DOM wiring, minute map, facts table, the 60 s re-sync |
| `dist/*.js` | `tsc` output (ES2022 modules), committed and served |
| `signal-laws.test.js` | Imports `dist/` against a stub `AudioContext` and asserts the laws |

## Data flow

```
click → start(mode)
          ├─ initAudio()          AudioContext + master gain
          ├─ connectBus()         APKBus.connect() (shell broker)
          └─ every 250 ms: schedulePass()
                 nowOfficial = Date.now() + ref.offsetMs        (referenceSync)
                 nowAudio    = ctx.currentTime
                 publishMark(nextMarkAfter(nowOfficial))       → APK.audio/Time/Mark (retained, once per new mark)
                 for each whole second in [scheduledUpTo, now + 2 s):
                     secondKind → pip | dash | silent
                     scheduleBurst(nowAudio + (second − nowOfficial)/1000)
page load → synchronise(5); every 60 s synchronise(3); on tab visible synchronise(5)
stop     → clearMark() (empty retained payload), master ramps to 0 in 30 ms
```

### The mark

`APK.audio/Time/Mark`, retained:
`{ nextMarkEpochMs, offsetMs, delayMs, silenceSeconds, computedAt, measured, source }`.
`source` is `APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal`. Shape: `contracts/src/time-mark.ts`.
The subscriber that uses it, `PODS/POD.THICK/AUDIO.komand/src/time_of_day.rs`, reads only
`offsetMs`, because the instants in a retained message can be old.

## Build and test

```sh
npm install --offline   # typescript 5.9.3 + @apkaudio/contracts link (dev only)
npm run build   # tsc -p tsconfig.json → dist/
npm test        # signal-laws.test.js (mark vs TimeMarkSchema) + api-time.test.js (/api/time contract)
npm run check   # build, fail if dist/ changed, test
```
