// Spielt die echte Oberfläche durch. Aufruf: node tests/ablauf.js [Ordner für Bilder]
const fs = require('fs'), path = require('path'), assert = require('assert'), ordner = process.argv[2];
require('./browser.js')(async ({ cdp, js, finger, datei, T, fehler }) => {
  const foto = async n => { if (ordner) fs.writeFileSync(path.join(ordner, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64')); };
  const tippen = async p => { await finger('touchStart', p); await finger('touchEnd'); await T(250); };
  const gebiet = async wer => js(`const s=krieg.spiel;return krieg.ort(s.gebiete.filter(g=>g.besitzer===${wer}).sort((a,b)=>b.zahl-a.zahl)[0])`);
  await cdp('Page.navigate', { url: datei }); await T(1500); await foto('1-start');
  await js(`e('rot').click()`); await T(1200); await foto('2-anfang');
  console.log('Bilder pro Sekunde:', await js(`let n=0,t=performance.now();while(performance.now()-t<1000){await new Promise(requestAnimationFrame);n++}return n`));
  // Echter Wisch, absichtlich schlampig: daneben aufsetzen und zu früh loslassen
  const z = await js(`const s=krieg.spiel,g=s.gebiete.filter(g=>g.besitzer===1).sort((a,b)=>b.zahl-a.zahl)[0],n=s.gebiete[g.nachbarn.find(n=>!s.gebiete[n.zu].besitzer).zu];return{a:krieg.ort(g),b:krieg.ort(n)}`);
  await finger('touchStart', { x: z.a.x + 12, y: z.a.y + 10 }); await finger('touchMove', { x: (z.a.x + z.b.x) / 2, y: (z.a.y + z.b.y) / 2 }); await finger('touchMove', { x: z.a.x + (z.b.x - z.a.x) * 0.7, y: z.a.y + (z.b.y - z.a.y) * 0.7 });
  await foto('3-wischen'); await finger('touchEnd'); await T(400);
  assert.ok(await js(`const s=krieg.spiel;return s.truppen.some(t=>t.wem===1)||s.gebiete.some(g=>g.besitzer===1&&g.auftrag)`), 'Wisch kam nicht an');
  // Bomben und Fallschirme über die Knöpfe
  await js(`const s=krieg.spiel;for(let i=0;i<30*18;i++){if(i%40===0)s.kiZug(1,1.2);s.schritt(1/30)}s.befehl[1]=100;s.denken=99;await T(300)`); await foto('4-kampf');
  await js(`e('bomben').click()`); assert.equal(await js(`return e('bomben').getAttribute('aria-pressed')`), 'true');
  await tippen(await gebiet(1)); assert.equal(await js(`return krieg.spiel.einsaetze.length`), 0, 'Bomben auf eigenes Gebiet');
  await tippen(await gebiet(2)); assert.equal(await js(`return krieg.spiel.einsaetze.filter(x=>x.wem===1).length`), 1); await T(900); await foto('5-bomber'); await T(650); await foto('6-einschlag');
  await js(`krieg.spiel.befehl[1]=100;await T(200);e('hilfe').click()`); await tippen(await gebiet(1)); assert.equal(await js(`return krieg.spiel.einsaetze.filter(x=>x.wem===1&&x.was==='hilfe').length`), 1); await T(450); await foto('7-fallschirme'); await T(900);
  await js(`krieg.spiel.befehl[1]=5;await T(200);e('bomben').click()`); assert.equal(await js(`return e('bomben').getAttribute('aria-pressed')`), 'false');
  // Pause und Zurück-Taste
  assert.equal(await js(`return zurueckTaste()`), true); assert.equal(await js(`return e('fTitel').textContent`), 'Pause');
  assert.ok(await js(`const z=krieg.spiel.zeit;await T(400);return z===krieg.spiel.zeit`), 'Pause hält nicht an');
  assert.ok(await js(`const z=krieg.spiel.zeit;zurueckTaste();await T(400);return krieg.spiel.zeit>z`), 'geht nicht weiter');
  // Sieg, nächste Insel, Niederlage, Neustart
  const alle = w => js(`const s=krieg.spiel;s.truppen=[];s.einsaetze=[];s.gebiete.forEach(g=>{if(g.besitzer===3-${w}){g.besitzer=${w};g.auftrag=null}});await T(1900);return e('fTitel').textContent`);
  assert.equal(await alle(1), 'Gewonnen!'); await foto('8-sieg'); await js(`e('f1').click()`); await T(400); assert.equal(await js(`return krieg.spiel.nr`), 2);
  assert.equal(await alle(2), 'Verloren');
  await cdp('Page.navigate', { url: datei }); await T(900); await js(`e('blau').click()`); await T(500); assert.deepEqual(await js(`return[krieg.spiel.nr,JSON.parse(localStorage.spielzeugkrieg).rot]`), [2, false]); await foto('9-blau');
  await js(`zurueckTaste();e('f3').click();e('datenschutz').click()`); assert.deepEqual(await js(`return[e('fTitel').textContent,e('f2').hidden]`), ['Datenschutz', true]); await js(`e('f1').click()`); assert.equal(await js(`return zurueckTaste()`), false);
  // Auf kleinen und breiten Geräten muss jedes Gebiet frei liegen
  for (const [w, h] of [[320, 560], [412, 915], [800, 1200]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await js(`e('rot').click();await T(300)`); await foto(`g-${w}`);
    assert.ok(await js(`const u=e('unten').getBoundingClientRect().top;const r=krieg.spiel.gebiete.map(k=>krieg.ort(k)).every(q=>q.x>10&&q.x<innerWidth-10&&q.y>75&&q.y<u-8);zurueckTaste();e('f3').click();return r`), 'verdeckt bei ' + w + 'x' + h);
  }
  assert.deepEqual(fehler, []); console.log('Alles in Ordnung');
});
