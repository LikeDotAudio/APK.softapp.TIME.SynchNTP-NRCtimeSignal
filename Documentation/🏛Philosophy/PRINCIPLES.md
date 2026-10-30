# TIME.SynchNTP-NRCtimeSignal principles

A browser page that generates the NRC time signal (800 Hz pips, silence, the long dash on the
minute) against the host's measured clock, and publishes the next mark on the bus. Ecosystem rules
are in the monorepo's `Documentation/🏛Philosophy/` (*Doctrine*, notably "Refusal over
fabrication"); this page names what this app keeps.

## The rules it keeps

1. **An edge is placed on the audio clock, never by a timer.** The one `start(` is
   `osc.start(when)` (`src/audioEngine.ts:75`). The interval timer only runs a scheduling pass
   (`src/timeScheduler.ts:99`) and may be late without moving an edge. `signal-laws.test.js`
   reads both off the source.
2. **One wall → audio mapping per pass.** `schedulePass` reads `ctx.currentTime` once
   (`src/timeScheduler.ts:49`) and places every burst from it (`:70`); the bus mark is offered from
   the same pass (`publishMark` call in `schedulePass`), not from a UI callback.
3. **Faithful, not nearly right.** 800 Hz, 300 ms pips, 1000 ms dash, 5 ms edges
   (`src/signalConfig.ts:3`); no omitted 29th pip (`secondKind`, `:21`); the edges are
   raised-cosine curves (`raisedCosine`, `src/audioEngine.ts`). The test asserts the generated
   schedule and envelope, not the constants.
4. **Say whether it was measured.** With no `/api/time` the offset stays `null`, the page says it
   runs on "this browser's own clock" (`renderFacts`, `src/app.ts:126`), and the mark carries
   `measured: false` (`src/mqttBus.ts:92`).
5. **Retained for late joiners, cleared on stop.** The mark is retained (`src/mqttBus.ts:94`) and
   an empty retained payload clears it (`clearMark`, `:109`).
6. **The broker is where the page came from.** `ws://<page host>:9001`, no discovery
   (`brokerSeedUrl`, `src/mqttBus.ts:22`); no broker is not an error.
7. **Provenance names the folder.** `source` is `MARK_SOURCE`
   (`src/mqttBus.ts:9`), this softapp's served path; the test checks it against the folder name.

## Where it breaks them

- **Output latency is reported, not corrected.** `factLatency` shows `outputLatency` /
  `baseLatency` but no edge is moved by it; deliberate, stated on the page.
- **The offset is only as good as the host.** `/api/time` answers from the host clock
  (`server_time`, `PODS/POD.THIN/WEB.OsApi/SRC/server.py:524`); NRC traceability is upstream of
  this page, and `factSync` shows whether the host says it is NTP-disciplined.
- **The mark is not checked against `TimeMarkSchema` here.** `contracts/src/time-mark.ts` needs zod
  4 and a build; the test restates its rules instead (whole-minute mark, `measured` ↔ `offsetMs`,
  the seven keys).
