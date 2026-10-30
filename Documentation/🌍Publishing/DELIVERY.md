# TIME.SynchNTP-NRCtimeSignal delivery

- **Repository:** https://github.com/LikeDotAudio/APK.softapp.TIME.SynchNTP-NRCtimeSignal, a
  submodule of APK.audio at `PODS/POD.THIN/Softapps/TIME/TIME.SynchNTP-NRCtimeSignal`.
- **Build:** by hand. `npm run build` (`tsc -p tsconfig.json`) writes `dist/`, which is committed;
  no image or CI compiles it. There are no dependencies; `tsc` comes from wherever you have it
  (e.g. `../../EDITORS/EDITORS.CAD.Like.audio/node_modules/.bin/tsc`).
- **Test:** `npm test`, and the root checker runs it: `.apk.scripts/check.sh softapp-dist`
  (a default lane) rebuilds `src/` into a scratch dir, fails when it differs from the committed
  `dist/`, then runs `npm test`.
- **Image:** `PODS/POD.THIN/WEB.Frontend-Assets/Docker/Dockerfile` copies `PODS/POD.THIN/Softapps`
  (sources and committed `dist/`) to `/srv/www/Softapps`, linked as `/srv/www/APK:Softapps`; the
  Storage-Portal (:8080) proxies `/APK:Softapps/` to it.
- **Where it lands:** `/APK:Softapps/TIME/TIME.SynchNTP-NRCtimeSignal/index.html`, opened by the OS
  launcher through `display.json` (`entry: index.html`, `tech: web`). It needs the same host to
  answer `GET /api/time` (`PODS/POD.THIN/WEB.OsApi/SRC/server.py`), a broker WebSocket on :9001
  and `/engine/vendor/mqtt.min.js`; without them it still plays, on the browser's clock, and says so.
- **After an edit:** `npm run build && npm test`, commit `src/` and `dist/` together, then
  `up-stack.sh WEB.Frontend-Assets` (`PODS/POD.manager/MANAGER.Docktor/K8/up-stack.sh`) and bump
  the submodule pointer in APK.audio.
- **Not automated:** compiling `dist/` (the checker only says when it is stale; you rebuild and
  commit it). No CI runs the checker. No public site.
- **Smoke:** [SMOKE.md](../🧩Manual%20and%20Artifacts/SMOKE.md), written by `.apk.scripts/smoke.py`.
