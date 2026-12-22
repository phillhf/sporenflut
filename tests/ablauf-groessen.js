// Landschaften und Bildschirmgrößen in der echten Oberfläche. Aufruf: node tests/ablauf-groessen.js [Ordner für Bilder]
const fs = require('fs'), path = require('path'), assert = require('assert'), ordner = process.argv[2];
require('./browser.js')(async ({ cdp, js, datei, T, fehler }) => {
  const foto = async n => { if (ordner) fs.writeFileSync(path.join(ordner, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64')); };
  await cdp('Page.navigate', { url: datei }); await T(1200);
  // Alle acht Landschaften
  for (let k = 3; k <= 10; k++) { await js(`krieg.feldzugWaehlen(${k});await T(250)`); await foto('l-' + k); await js(`krieg.start({endlos:${k + 30}});await T(450)`); await foto('m-' + k); }
  // Auf kleinen und breiten Geräten muss jedes Gebiet frei liegen
  for (const [w, h] of [[320, 560], [412, 915], [800, 1200]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await js(`krieg.weltZeigen();await T(200)`); await foto(`w-${w}`); await js(`e('weltWerkstatt').click()`); await foto(`k-${w}`); assert.ok(await js(`const b=[...document.querySelectorAll('.teil button')];return b.every(x=>x.getBoundingClientRect().right<=innerWidth)`)); await js(`e('werkZurueck').click()`); await js(`krieg.start({endlos:21});await T(300)`); await foto(`g-${w}`);
    assert.ok(await js(`const u=e('unten').getBoundingClientRect().top;const r=krieg.spiel.gebiete.map(k=>krieg.ort(k)).every(q=>q.x>10&&q.x<innerWidth-10&&q.y>75&&q.y<u-8);zurueckTaste();return r`), 'verdeckt bei ' + w + 'x' + h);
  }
  assert.deepEqual(fehler, []); console.log('Landschaften und Größen in Ordnung');
});
