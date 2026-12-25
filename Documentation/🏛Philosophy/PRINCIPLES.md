# TIME.SynchNTP-NRCtimeSignal principles

A browser page that generates the NRC time signal against the host's measured clock and publishes the next mark on the bus.

1. **An edge is placed on the audio clock, never by a timer.** The one `start(` is `osc.start(when)` (`src/audioEngine.ts`, `scheduleBurst`, `:54`). The interval timer only runs a scheduling pass and may be late without moving an edge. `signal-laws.test.js` reads both off the source.
2. **One wall to audio mapping per pass.** `schedulePass` reads the audio time once and places every burst from it (`src/timeScheduler.ts:44`); the bus mark is offered from the same pass.
3. **Faithful, not nearly right.** 800 Hz, 300 ms pips, 1000 ms dash, 5 ms edges (`src/signalConfig.ts:3`); no omitted 29th pip (`secondKind`, `:21`); raised-cosine edges.
4. **Say whether it was measured.** With no `/api/time` the offset stays `null`, the page says it runs on this browser's own clock (`src/app.ts:205`), and the mark carries `measured: false` (`src/mqttBus.ts:114`).
5. **Retained for late joiners, cleared on stop** (`src/mqttBus.ts:118`, `:123`).
6. **The broker is the shell's.** The mark goes out through `/FrontEnd/shared/apk-bus.js`, not a guessed port (`src/mqttBus.ts:21`). No broker is not an error.
7. **Provenance names the folder.** `source` is `MARK_SOURCE` (`src/mqttBus.ts:23`).
8. **One `/api/time` client, versioned.** `src/timeApi.ts` is the only exchange; TIME.nrc imports the built module. An unknown `v` is refused by name.
9. **The mark is held to the contract.** `signal-laws.test.js` validates it with `TimeMarkSchema` from the root contracts.

## Where it breaks them

- **Output latency is reported, not corrected.** No edge is moved by it.
- **The offset is only as good as the host.** NRC traceability is upstream of this page.
- **The armed-hour text is fixed.** It says "ten seconds of silence" even when the silence is 6 s (`src/app.ts:196`).
