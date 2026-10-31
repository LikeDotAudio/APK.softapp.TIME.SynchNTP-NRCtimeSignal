# 🔍 Architecture audit — TIME.SynchNTP-NRCtimeSignal (2026-10-30)

Audited against the APK.audio multi-repo architecture standard: coupling, boundaries, duplication, contracts.
← [Audits](INDEX.md) · Improvements: [🛣Roadmap/IMPROVEMENTS.md](../%F0%9F%9B%A3Roadmap/IMPROVEMENTS.md)

## Bounded context
The NRC time signal generated in the browser, with an NTP-style offset against the host, and the retained "next mark" fact `APK.audio/Time/Mark`. TypeScript static page, ~720 lines in `src/` (committed `dist/`), one 328-line Node test. Sampled: everything tracked except `index.html` styles.

## Context map
| Talks to | How (topic / endpoint / file / import) | Relationship |
|---|---|---|
| WEB.OsApi | `GET /api/time` (`received_ms`/`replied_ms`) | Customer–Supplier |
| Broker (websocket) | `ws://<page host>:9001`, mqtt.js from `/engine/vendor/mqtt.min.js` | Conformist to the shell's vendored client |
| AUDIO.komand (`src/time_of_day.rs`) | consumes retained `APK.audio/Time/Mark`, field `offsetMs` | Published Language (this repo is the supplier) |
| root `contracts/` | `TimeMarkSchema` (`contracts/src/time-mark.ts`), `vectors/topics.json` family `timeMark` | Published Language — declared there, restated here |
| OS shell / Launch Pad | `display.json` (topic `APK.audio/Gui/Softapps/TIME/TimeSignal`, `requires: ["/api/time"]`) | Conformist |

## Scorecard
| Category | Score (0–3) | Finding |
|---|---|---|
| Coupling & Cohesion | 3 | Talks only over HTTP and the shell's bus helper; builds with its own pinned devDependency. |
| Boundary Integrity | 3 | Bus behind `mqttBus.ts` on `APKBus`; `/api/time` behind `timeApi.ts` with a versioned parser; the mark is a contract-validated DTO. |
| Duplication Control | 2 | One `/api/time` client (TIME.nrc imports it) and the shared bus helper; the topic is still a literal at run time (pinned to `Topics.timeMark()` by test). |
| Testing & Contracts | 3 | The mark is validated with the real `TimeMarkSchema`; `/api/time` is parsed from the real `server_time()`; `npm run check` holds `dist/` to `src/`. |
| Change management | 3 | Mark carries `schemaVersion` + `instance`; `/api/time` replies are versioned (absent = 1, unknown refused). |
Score key: 3 meets the standard · 2 minor gaps · 1 significant gaps · 0 absent / violated.

Delivered items are recorded in [🌍Publishing/DELIVERY.md](../%F0%9F%8C%8DPublishing/DELIVERY.md) ("Delivered from the 2026-10-30 audit").

## Findings
1. **Good: a deliberate, documented payload.** [`src/mqttBus.ts`](../../src/mqttBus.ts) publishes `{nextMarkEpochMs, offsetMs, delayMs, silenceSeconds, computedAt, measured, source, schemaVersion, instance}` retained and clears it on stop (`clearMark`). The consumer AUDIO.komand reads only `offsetMs`, explicitly because the instants go stale in a retained topic.
2. **Good: the shape is tested against the contract.** [`signal-laws.test.js`](../../signal-laws.test.js) runs `TimeMarkSchema` over the mark the page publishes.
3. **Residual — the contract does not yet declare `schemaVersion`/`instance`, and OsApi does not yet send `v`.** Both tolerated (unknown keys stripped / `v` absent = 1); handoffs filed to root contracts and WEB.OsApi.
