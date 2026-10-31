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

## Delivered from the 2026-10-30 audit

Part of the APK:OS shell (the "Time Signal" tile, Utilities · 01 Source); its retained mark feeds AUDIO.komand; its `/api/time` client is also TIME.nrc's.

- **Mark validated against the real `TimeMarkSchema`** (closes PLAN-875.01's open half) — `@apkaudio/contracts` is a devDependency (`file:` link to the monorepo's contracts/, with a by-path fallback for the root check lane); `signal-laws.test.js` runs `TimeMarkSchema.safeParse` on the mark the page really publishes, proves the schema bites (off-minute and lying `measured` refused) and checks `disciplineOffsetMs`. The restated rules are gone. Verified: `npm test` all good.
- **Shared shell bus helper** — `src/mqttBus.ts` loads `/FrontEnd/shared/apk-bus.js` (W09 foundation) and publishes through `APKBus.connect`; the private mqtt.js loader, `brokerSeedUrl` and `BUS_WS_PORT = 9001` are gone. Verified: build + test; page loaded headless in Chrome.
- **Topic pinned to the contracts helper** — `signal-laws.test.js` asserts `MARK_TOPIC === Topics.timeMark()`, so the literal cannot drift from contracts unseen. (Run-time minting from the contracts browser bundle is not adopted; noted in PRINCIPLES.)
- **TypeScript as a devDependency, one check command** — `typescript` 5.9.3 pinned; `npm run check` builds, fails if `dist/` changed, then tests (no CI by design). `dist/` is byte-identical to the root lane's tsc 7 build. README no longer reaches into EDITORS.CAD for `tsc`.
- **Mark carries `schemaVersion` and a per-instance id** — `schemaVersion: 1` and `instance` (per tab) added; consumers ignore unknown keys (AUDIO.komand reads two fields; `TimeMarkSchema` strips). Handoff filed for contracts to declare both.
- **One `/api/time` client** (with TIME.nrc) — `src/timeApi.ts`: versioned reply parser (`v` absent = 1, others refused by name), NTP sample, exchange (HTTP status / non-JSON / unreachable each named), burst. TIME.nrc imports `dist/referenceSync.js`. `api-time.test.js` parses the real WEB.OsApi `server_time()` answer; `API_TIME_URL=` checks a live node. Handoff filed for OsApi to send `v: 1`.
