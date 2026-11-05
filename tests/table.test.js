// Part of the APK.audio project — http://APK.audio — made by Anthony Kuzub
// MIT Licence. Free, for everyone, for ever. Full text in LICENSE at the root.
/* THE ONE TABLE (ROAD-3494): the reference facts are a static APKTable host. The
   vendored apk-table, in a stub DOM (apk-table-shim.cjs), stands it in under
   its id, and every fact cell keeps the id the page's renderFacts() writes to. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { loadApkTable } = createRequire(import.meta.url)('./apk-table-shim.cjs');

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ID = 'time-signal-reference';
const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');

/* The host as the browser parses it: <template> rows of <th>label</th><td id>. */
function standIn(window, document) {
    const m = new RegExp(`<div class="apk-table-host" data-apk-table-host="${ID}" data-apk-opts='([^']+)'>([\\s\\S]*?)</div>`).exec(html);
    assert.ok(m, 'the host is in index.html');
    const host = document.createElement('div');
    host.setAttribute('data-apk-table-host', ID);
    host.setAttribute('data-apk-opts', m[1]);
    const tpl = document.createElement('template');
    tpl.setAttribute('data-apk-part', 'body');
    for (const [, th, id, td] of m[2].matchAll(/<th>([^<]*)<\/th>\s*<td id="(\w+)">([^<]*)<\/td>/g)) {
        const tr = document.createElement('tr');
        tr.appendChild(document.createElement('th')).textContent = th;
        const cell = tr.appendChild(document.createElement('td'));
        cell.setAttribute('id', id);
        cell.textContent = td;
        tpl.appendChild(tr);
    }
    host.appendChild(tpl);
    document.body.appendChild(host);
    return window.APKTable.scan(document.body);
}

test('the reference facts stand in as APKTable time-signal-reference; the fact cells keep their ids', () => {
    const { window, document } = loadApkTable(path.join(APP, 'vendor/apk-table/apk-table.js'));
    const [h] = standIn(window, document);
    assert.equal(window.APKTable.get(ID), h);
    const ids = document.body.querySelectorAll('td').map((td) => td.getAttribute('id'));
    assert.deepEqual(ids, ['factSource', 'factSync', 'factOffset', 'factDelay', 'factLatency', 'factPlacement', 'factBus']);
    assert.equal(h.rows().length, 7);
});

test('index.html loads the vendored table before the module, and writes no <table> itself', () => {
    assert.ok(html.indexOf('vendor/apk-table/apk-table.js') > html.indexOf(`data-apk-table-host="${ID}"`));
    assert.ok(html.indexOf('vendor/apk-table/apk-table.js') < html.indexOf('<script type="module" src="./dist/app.js">'));
    assert.doesNotMatch(html, /<table|createElement\(['"]table/);
});
