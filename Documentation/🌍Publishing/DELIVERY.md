# TIME.SynchNTP-NRCtimeSignal delivery

- **Repository:** https://github.com/LikeDotAudio/APK.softapp.TIME.SynchNTP-NRCtimeSignal, a
  submodule of APK.audio at `PODS/POD.THIN/Softapps/TIME/TIME.SynchNTP-NRCtimeSignal`.
- **Build:** by hand. `npm install --offline` (devDependencies only: `typescript` 5.9.3, and
  `@apkaudio/contracts` linked from the monorepo's `contracts/`), then `npm run build` writes
  `dist/`, which is committed; no image compiles it. `npm run check` = build, fail if `dist/`
  changed, test — the one local command (no CI by design, as the root's check lanes).
- **Test:** `npm test`, and the root checker runs it: `.apk.scripts/check.sh softapp-dist`
  (a default lane) rebuilds `src/` into a scratch dir, fails when it differs from the committed
  `dist/`, then runs `npm test`.
- **Image:** `PODS/POD.THIN/WEB.Frontend-Assets/Docker/Dockerfile` copies `PODS/POD.THIN/Softapps`
  (sources and committed `dist/`) to `/srv/www/Softapps`, linked as `/srv/www/APK:Softapps`; the
  Storage-Portal (:8080) proxies `/APK:Softapps/` to it.
- **Where it lands:** `/APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal/index.html`, opened by the OS
  launcher through `display.json` (`entry: index.html`, `tech: web`). It needs the same host to
  answer `GET /api/time` (WEB.OsApi `osapi/clock.py`) and `/FrontEnd/shared/apk-bus.js`
  (WEB.Frontend-Assets) to find a broker; without them it still plays, on the browser's clock, and
  says so. TIME.nrc loads `dist/referenceSync.js` from here.
- **After an edit:** `npm run build && npm test`, commit `src/` and `dist/` together, then
  `up-stack.sh WEB.Frontend-Assets` (`PODS/POD.manager/MANAGER.Docktor/K8/up-stack.sh`) and bump
  the submodule pointer in APK.audio.
- **Not automated:** compiling `dist/` (the checker only says when it is stale; you rebuild and
  commit it). No CI runs the checker. No public site.
- **Smoke:** [SMOKE.md](../🧩Manual%20and%20Artifacts/SMOKE.md), written by `.apk.scripts/smoke.py`.

## Delivered 2026-10-31: portable file names (no `:` `|` or case twins)

- The monorepo now checks out on Windows and macOS: no tracked name holds `<>:"|?*`, a trailing dot or space, a device name or a case-only twin. Colon folders became dot folders (the POD.x convention).
- `vendor/apk-contracts/` re-synced: the bundled topic grammar names its producer `PLUGIN.CHROMECAST/SRC/Discovery.ChromeCast/src/lib.rs`. No behaviour change.

## Delivered from the 2026-10-30 audit

Part of the APK:OS shell (the "Time Signal" tile, Utilities · 01 Source); its retained mark feeds AUDIO.komand; its `/api/time` client is also TIME.nrc's.

- **Mark validated against the real `TimeMarkSchema`** (closes PLAN-875.01's open half) — `@apkaudio/contracts` is a devDependency (`file:` link to the monorepo's contracts/, with a by-path fallback for the root check lane); `signal-laws.test.js` runs `TimeMarkSchema.safeParse` on the mark the page really publishes, proves the schema bites (off-minute and lying `measured` refused) and checks `disciplineOffsetMs`. The restated rules are gone. Verified: `npm test` all good.
- **Shared shell bus helper** — `src/mqttBus.ts` loads `/FrontEnd/shared/apk-bus.js` (W09 foundation) and publishes through `APKBus.connect`; the private mqtt.js loader, `brokerSeedUrl` and `BUS_WS_PORT = 9001` are gone. Verified: build + test; page loaded headless in Chrome.
- **Topic from the contracts helper** — `MARK_TOPIC = Topics.timeMark()`, imported from the zod-free contracts browser bundle vendored at `vendor/apk-contracts/apk-contracts.mjs` (W01 foundation, copied by root `vendor_contract_web.py`; the root `webtokens` lane holds it byte-identical). No topic literal left in `src/`. Verified: test asserts equality with `@apkaudio/contracts` `Topics.timeMark()`; `vendor_contract_web.py --check` clean; page loaded headless.
- **TypeScript as a devDependency, one check command** — `typescript` 5.9.3 pinned; `npm run check` builds, fails if `dist/` changed, then tests (no CI by design). `dist/` is byte-identical to the root lane's tsc 7 build. README no longer reaches into EDITORS.CAD for `tsc`.
- **Mark carries `schemaVersion` and a per-instance id** — `schemaVersion: 1` and `instance` (per tab) added; consumers ignore unknown keys (AUDIO.komand reads two fields; `TimeMarkSchema` strips). `TimeMarkSchema` declares both since contracts 36273b972; the test asserts they survive parsing.
- **One `/api/time` client** (with TIME.nrc) — `src/timeApi.ts`: versioned reply parser (`v` absent = 1, others refused by name), NTP sample, exchange (HTTP status / non-JSON / unreachable each named), burst. TIME.nrc imports `dist/referenceSync.js`. `api-time.test.js` parses the real WEB.OsApi `server_time()` answer; `API_TIME_URL=` checks a live node. WEB.OsApi now sends `v: 1`, parsed by `api-time.test.js`.

### From the SDK/contracts audit (LOOSE-sdk-time-synchntp-nrctimesignal)

- **WS-05 Broker from the shell, not ws://host:9001** — delivered above (shared bus helper `APKBus.connect`: `oa_bus_url`, shell session, same-origin `/mqtt`; the one vendored mqtt.js).
- **WS-06 Topic and schema from the contract** — delivered above (`MARK_TOPIC = Topics.timeMark()` from the vendored bundle, test asserts equality with `@apkaudio/contracts` and runs `TimeMarkSchema`). Vendored `apk-contracts.mjs` refreshed to the current contracts build.

## Delivered 2026-11-11 – 2026-11-12

From this repository's own commits (the commit message is the record):

- vendor: apk-contracts web bundle refreshed from contracts/generated/web (report.ts: LogLine + ProblemRecord, System/Problems family) (`f6446eb`)
- vendor/apk-softapp: re-vendored — every problem card is reported through the SDK (ROAD-3695 step 2) (`a29a745`)
- vendor: apk-contracts web bundle refreshed from contracts/generated/web (five report codes, ROAD-3695; unit-gate, ROAD-3684) (`b8b691f`)
- re-vendor apk-contracts web bundle: contracts 2.4.0 retires APK.audio/Tests/{suite} (ROAD-3729) (`07d0cf0`)
- wiki: lanes, README and smoke result refreshed (wiki.py + smoke.py) (`794896a`)
- docs(smoke): pass — results in the wiki (`3ad3f40`)
- vendor: apk-contracts re-vendored (contracts gained the youtube_audio problem codes, root f013ba68a) (`2efcb5d`)
- vendor/apk-contracts: refresh to contracts/generated/web after ROAD-3759 (contracts split; CHAT_TOPIC origin note) (`4bcaba7`)
- vendor: apk-softapp / apk-table re-joined from their parts (one GENERATED banner line; ROAD-3762) (`066d85a`)

## Releases
- **Released `2.0.0`, tag `v2.0.0`** (2026-11-01, ROAD-3452, the owner's V2) — no SDK pin; every manifest says 2.0.0; GitHub release `v2.0.0`.
