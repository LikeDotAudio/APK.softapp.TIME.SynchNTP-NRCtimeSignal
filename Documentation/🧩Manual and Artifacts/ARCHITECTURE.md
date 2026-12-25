# TIME.SynchNTP-NRCtimeSignal architecture

## Files

| File | Role |
| --- | --- |
| `index.html` | Markup, styles, design notes; loads `./dist/app.js` as a module |
| `src/signalConfig.ts` | `SIGNAL`, `SILENCE_CHOICES`, `secondKind(s)` |
| `src/timeApi.ts` | Shared `/api/time` client: `parseTimeReply`, `sampleFrom`, `exchange`, `bestOf` |
| `src/referenceSync.ts` | `ref` and `synchronise()`; imported by TIME.nrc |
| `src/audioEngine.ts` | Lazy `AudioContext`, master gain, `scheduleBurst` |
| `src/timeScheduler.ts` | `schedulePass`, `start`, `stopNow`, `nextMarkAfter` |
| `src/mqttBus.ts` | Bus helper, `publishMark`, `clearMark` |
| `src/app.ts` | DOM wiring, minute map, facts table, re-sync, `describe()` |
| `dist/*.js` | `tsc` output, committed and served |
| `signal-laws.test.js`, `api-time.test.js`, `tests/` | Tests |

## Data flow

```
click -> start(mode)
          |- initAudio()      AudioContext and master gain
          |- connectBus()     APKBus.connect()
          `- every 250 ms: schedulePass()
                 officialNow = Date.now() + ref.offsetMs
                 publishMark(nextMarkAfter)   -> APK.audio/Time/Mark (retained)
                 for each second in the next 2 s:
                     pip | dash | silent -> scheduleBurst(audio time)
page load -> synchronise(5); every 60 s synchronise(3); tab visible synchronise(5)
stop      -> clearMark(), sound ramps to zero
```

## Build and test

```sh
npm install --offline   # typescript and the contracts link, development only
npm run build           # tsc -> dist/
npm test
npm run check           # build, fail if dist/ changed, test
```
