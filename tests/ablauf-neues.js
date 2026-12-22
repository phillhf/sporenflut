// Armeen, General, Ausbauen, Sterne, Tagesinsel und Sammlung in der echten Oberfläche. Aufruf: node tests/ablauf-neues.js [Ordner für Bilder]
const fs = require('fs'), path = require('path'), assert = require('assert'), ordner = process.argv[2];
require('./browser.js')(async ({ cdp, js, finger, datei, T, fehler }) => {
  const foto = async n => { if (ordner) fs.writeFileSync(path.join(ordner, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64')); };
  const tippen = async p => { await finger('touchStart', p); await finger('touchEnd'); await T(250); }, text = id => js(`return e('${id}').textContent`);
  const ende = w => js(`const s=krieg.spiel;s.truppen=[];s.einsaetze=[];if(s.boss&&${w}===1)s.boss.leben=0;s.gebiete.forEach(g=>{if(${w}===1?g.besitzer>1:g.besitzer===1){g.besitzer=${w};g.auftrag=null}});for(let i=0;i<90&&e('fenster').hidden;i++)await T(100);return e('fTitel').textContent`);
  await cdp('Page.navigate', { url: datei }); await T(1200); await foto('n-menue');
  // Armeen: ab Werk zwei, umschaltbar, bleibt gespeichert
  assert.deepEqual(await js(`krieg.start({endlos:20});return[krieg.stand.armeen,krieg.spiel.armeen.length]`), [2, 2]); await js(`krieg.menue();document.querySelector('[data-a="4"]').click();krieg.start({endlos:24});await T(500)`); assert.equal(await js(`return krieg.spiel.armeen.length`), 4); await foto('n-vier');
  await js(`const s=krieg.spiel;for(let i=0;i<30*25;i++){if(i%50===0)s.kiZug(1,1.2);s.schritt(1/30)}s.ereignisse.length=0;await T(500)`); await foto('n-vier-kampf');
  // General: noch nicht bereit, dann Fähigkeit über den Knopf
  await js(`krieg.start({endlos:20});await T(250);e('general').click()`); assert.match(await text('hinweis'), /braucht noch \d+ Sekunden/); await js(`krieg.spiel.ruhe=0;await T(250)`); assert.equal(await js(`return e('general').className`), 'bereit'); await js(`e('general').click();await T(300)`); assert.ok(await js(`return krieg.spiel.wall`) > 10); await foto('n-schutzwall');
  // Ausbauen: Stadt antippen, Burg wählen; daneben tippen schließt
  const g = await js(`const s=krieg.spiel,g=s.gebiete.find(g=>g.besitzer===1);s.denken=s.streif=999;Object.assign(g,{art:'stadt',zahl:25});return{id:g.id,...krieg.ort(g)}`);
  await tippen(g); assert.equal(await js(`return document.querySelectorAll('#bau button:not(:disabled)').length`), 3); await foto('n-bau'); await tippen(g); assert.equal(await js(`return e('bau').hidden`), true, 'zweites Tippen schließt');
  await tippen(g); await js(`document.querySelector('#bau [data-art=burg]').click();await T(200)`); assert.deepEqual(await js(`return[krieg.spiel.gebiete[${g.id}].art,e('bau').hidden]`), ['burg', true]);
  await js(`Object.assign(krieg.spiel.gebiete[${g.id}],{art:'stadt',zahl:20});krieg.spiel.routeLegen(${g.id},krieg.spiel.gebiete[${g.id}].nachbarn[0].zu,.5,1)`); await tippen(g); assert.deepEqual(await js(`return[krieg.spiel.gebiete[${g.id}].route,e('bau').hidden]`), [null, true]); await tippen(g); assert.equal(await js(`return e('bau').hidden`), false); assert.equal(await js(`return zurueckTaste()&&e('bau').hidden`), true);
  // Sterne im Feldzug: zwei Sterne holen, wiederholen, Niederlage kostet das Feld nicht, dann drei
  const f = await js(`krieg.weltZeigen();return krieg.welt.w.gebiete.find(g=>krieg.welt.angreifbar(g.id)).id`); await js(`krieg.start({feld:${f}});krieg.spiel.zaehler.verloren=1`); assert.equal(await ende(1), 'Gewonnen!'); assert.equal(await js(`return document.querySelectorAll('#fSterne .da').length`), 2); await foto('n-sterne');
  await js(`e('f1').click();await T(1200);krieg.welt.waehlen(${f});await T(200)`); assert.match(await text('kText'), /2 von 3 Sternen/); assert.equal(await text('angriff'), 'Noch einmal spielen'); await foto('n-karte');
  await js(`e('angriff').click();await T(200)`); assert.equal(await ende(2), 'Verloren'); assert.equal(await js(`return krieg.welt.wem(${f})`), 1); assert.equal(await js(`return e('f4').hidden`), false); await foto('n-verloren');
  await js(`e('f1').click();await T(200)`); assert.equal(await ende(1), 'Gewonnen!'); assert.equal(await js(`return krieg.stand.sterne[1][${f}][0]`), 3);
  // Tagesinsel: doppelte Orden nur beim ersten Mal, Erfolg und neuer General erscheinen
  await js(`krieg.menue();e('tag').click();await T(150)`); await foto('n-tag'); await js(`krieg.stand.zahlen.tage=2;krieg.stand.zahlen.bosse=0;e('f1').click();await T(500)`); assert.ok(await js(`return !!krieg.spiel.regel`)); await foto('n-tag-spiel'); assert.equal(await ende(1), 'Tagesinsel geschafft!'); assert.match(await text('fNeu'), /Tagesausflug.*Piraten/); await foto('n-tag-sieg'); assert.equal(await js(`return krieg.stand.tag.fertig`), true);
  await js(`krieg.menue()`); assert.match(await text('tag'), /Geschafft/);
  // Generäle und Sammlung
  await js(`krieg.stand.zahlen.bosse=3;e('zuGeneral').click();await T(200)`); await foto('n-generaele'); assert.deepEqual(await js(`return[...document.querySelectorAll('#stuecke button')].map(b=>b.disabled)`), [true, false, false, true, true, true]); await js(`document.querySelector('#general-galopp button').click()`); assert.equal(await js(`return krieg.stand.general`), 'galopp'); assert.equal(await js(`return zurueckTaste()`), true);
  await js(`e('zuSammlung').click();await T(200)`); await foto('n-sammlung'); assert.equal(await js(`document.querySelector('[data-look=piraten]').click();return krieg.stand.look`), 'piraten'); assert.equal(await js(`return document.querySelector('[data-look=ritter]').disabled`), true); await js(`e('stuecke').scrollTop=9999;await T(150)`); await foto('n-erfolge'); await js(`krieg.start({endlos:9});await T(900)`); await foto('n-piraten');
  await cdp('Page.navigate', { url: datei }); await T(900); assert.deepEqual(await js(`return[krieg.stand.armeen,krieg.stand.general,krieg.stand.look]`), [4, 'galopp', 'piraten']);
  // Kleine Geräte: nichts ragt heraus, alles im Menü erreichbar
  for (const [w, h] of [[320, 560], [360, 640], [800, 1200]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await js(`krieg.menue();await T(250)`); await foto('n-menue-' + w);
    const raus = () => js(`return[...document.querySelectorAll('button')].filter(b=>b.offsetWidth).filter(b=>{const r=b.getBoundingClientRect();return r.left<0||r.right>innerWidth||b.scrollWidth>b.clientWidth+1}).map(b=>b.textContent)`); assert.deepEqual(await raus(), []); assert.ok(await js(`const s=e('start');return s.scrollHeight<=s.clientHeight+1`), 'Menü zu hoch bei ' + h);
    await js(`e('zuGeneral').click();await T(100)`); assert.deepEqual(await raus(), []); await js(`e('sZurueck').click();e('zuSammlung').click();await T(100)`); assert.deepEqual(await raus(), []);
    const q = await js(`krieg.start({endlos:20});await T(200);const l=e('levelname');if(l.scrollWidth>l.clientWidth+1)throw Error('Kopfzeile zu lang');const g=krieg.spiel.gebiete.find(g=>g.besitzer===1);Object.assign(g,{art:'stadt',zahl:25});return krieg.ort(g)`); await tippen(q); const b = await js(`const r=e('bau').getBoundingClientRect();return[r.left,innerWidth-r.right,r.top,innerHeight-r.bottom,r.width]`); assert.ok(b.every(x => x > 0), 'Ausbau-Fenster bei ' + w + ': ' + b); await foto('n-bau-' + w);
  }
  assert.deepEqual(fehler, []); console.log('Neues in Ordnung');
});
