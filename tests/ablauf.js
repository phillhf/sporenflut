// Spielt die echte Oberfläche durch. Aufruf: node tests/ablauf.js [Ordner für Bilder]
const fs = require('fs'), path = require('path'), assert = require('assert'), ordner = process.argv[2];
require('./browser.js')(async ({ cdp, js, finger, datei, T, fehler }) => {
  const foto = async n => { if (ordner) fs.writeFileSync(path.join(ordner, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64')); };
  const tippen = async p => { await finger('touchStart', p); await finger('touchEnd'); await T(250); };
  const gebiet = async wer => js(`const s=krieg.spiel;return krieg.ort(s.gebiete.filter(g=>g.besitzer===${wer}).sort((a,b)=>b.zahl-a.zahl)[0])`);
  await cdp('Page.navigate', { url: datei }); await T(1500); await foto('1-start');
  // Feldzug: Weltkarte öffnen, scrollen, Feld antippen, angreifen
  await js(`e('feldzug').click()`); await T(700); await foto('2-welt');
  assert.equal(await js(`return e('weltstand').textContent.split(' ')[0]`), '1');
  const feldOrt = id => js(`return krieg.welt.ort(${id})`), y0 = (await feldOrt(0)).y;
  await finger('touchStart', { x: 200, y: 300 }); for (let i = 1; i <= 6; i++) { await finger('touchMove', { x: 200, y: 300 + i * 50 }); await T(16); } await finger('touchEnd'); await T(900);
  assert.ok((await feldOrt(0)).y - y0 > 150, 'Karte scrollt nicht'); await foto('2-welt-oben');
  await js(`krieg.weltZeigen()`); await T(200);
  const fern = await js(`return krieg.welt.w.gebiete.find(g=>!krieg.welt.angreifbar(g.id)&&g.id!==krieg.welt.w.heimat&&(p=>p.y>90&&p.y<innerHeight-190)(krieg.welt.ort(g.id))).id`);
  await tippen(await feldOrt(fern)); assert.equal(await js(`return e('angriff').hidden`), true, 'fernes Feld angreifbar');
  const nah = await js(`return krieg.welt.w.gebiete.find(g=>krieg.welt.angreifbar(g.id)&&(p=>p.y>90&&p.y<innerHeight-190)(krieg.welt.ort(g.id))).id`);
  await tippen(await feldOrt(nah)); assert.equal(await js(`return e('angriff').hidden`), false); await foto('2-feld-gewaehlt');
  await js(`e('angriff').click()`); await T(900); await foto('2-mission1'); assert.deepEqual(await js(`return[e('bomben').hidden,e('hilfe').hidden]`), [true, true]);
  const ende = (w, warte) => js(`const s=krieg.spiel;s.truppen=[];s.einsaetze=[];s.gebiete.forEach(g=>{if(g.besitzer===3-${w}){g.besitzer=${w};g.auftrag=null}});await T(${warte || 1900});return e('fTitel').textContent`);
  assert.equal(await ende(2), 'Verloren'); assert.equal(await js(`return krieg.stand.orden`), 7);
  await js(`e('f2').click()`); assert.equal(await js(`return e('werkstatt').hidden`), false); assert.equal(await js(`return zurueckTaste()`), true); assert.equal(await js(`return e('fenster').hidden`), false);
  await js(`e('f3').click()`); await T(300); assert.equal(await js(`return krieg.welt.wem(${nah})`), 2, 'Feld nicht beim Gegner');
  await js(`krieg.start({feld:${nah}})`); await T(300); assert.equal(await ende(1), 'Gewonnen!'); await js(`e('f1').click()`); await T(1100); await foto('2-erobert'); assert.equal(await js(`return krieg.welt.wem(${nah})`), 1);
  // Werkstatt von der Weltkarte aus: kaufen, zu teuer, gesperrt
  assert.equal(await js(`return krieg.stand.orden`), 33); await js(`e('weltWerkstatt').click()`); await foto('2-werkstatt-anfang');
  assert.deepEqual(await js(`document.querySelector('#teil-start button').click();return[krieg.stand.orden,krieg.stand.ausbau.start,document.querySelector('#teil-start button').disabled,document.querySelector('#teil-bomben button').textContent]`), [13, 1, true, 'Gesperrt']);
  await js(`e('werkZurueck').click()`); assert.equal(await js(`return e('welt').hidden`), false);
  assert.equal(await js(`krieg.start({feld:${nah}});return krieg.spiel.plus.start`), 2); await js(`krieg.weltZeigen()`);
  assert.equal(await js(`return zurueckTaste()`), true); assert.equal(await js(`return e('start').hidden`), false);
  await js(`Object.assign(krieg.stand,{orden:480,neu:9});Object.assign(krieg.stand.ausbau,{start:4,wachstum:3,abwehr:2,tempo:10,hilfe:2});e('zuWerkstatt').click()`); await foto('2-werkstatt'); await js(`e('werkZurueck').click()`);
  // Vierte Stufe: nur Fallschirme freigeschaltet
  await js(`krieg.start({endlos:4})`); await T(500); assert.deepEqual(await js(`return[e('bomben').hidden,e('hilfe').hidden]`), [true, false]); await foto('2-stufe4');
  await js(`krieg.start({endlos:20})`); await T(1200); await foto('3-anfang');
  console.log('Bilder pro Sekunde:', await js(`let n=0,t=performance.now();while(performance.now()-t<1000){await new Promise(requestAnimationFrame);n++}return n`));
  // Echter Wisch, absichtlich schlampig: daneben aufsetzen und zu früh loslassen
  const z = await js(`const s=krieg.spiel,g=s.gebiete.filter(g=>g.besitzer===1).sort((a,b)=>b.zahl-a.zahl)[0],n=s.gebiete[g.nachbarn.find(n=>!s.gebiete[n.zu].besitzer).zu];return{a:krieg.ort(g),b:krieg.ort(n)}`);
  await finger('touchStart', { x: z.a.x + 12, y: z.a.y + 10 }); await finger('touchMove', { x: (z.a.x + z.b.x) / 2, y: (z.a.y + z.b.y) / 2 }); await finger('touchMove', { x: z.a.x + (z.b.x - z.a.x) * 0.7, y: z.a.y + (z.b.y - z.a.y) * 0.7 });
  await foto('4-wischen'); await finger('touchEnd'); await T(400);
  assert.ok(await js(`const s=krieg.spiel;return s.truppen.some(t=>t.wem===1)||s.gebiete.some(g=>g.besitzer===1&&g.auftrag)`), 'Wisch kam nicht an');
  // Bomben und Fallschirme über die Knöpfe
  await js(`const s=krieg.spiel;for(let i=0;i<30*18;i++){if(i%40===0)s.kiZug(1,1.2);s.schritt(1/30)}s.befehl[1]=100;s.denken=99;await T(300)`); await foto('5-kampf');
  await js(`e('bomben').click()`); assert.equal(await js(`return e('bomben').getAttribute('aria-pressed')`), 'true');
  await tippen(await gebiet(1)); assert.equal(await js(`return krieg.spiel.einsaetze.length`), 0, 'Bomben auf eigenes Gebiet');
  await tippen(await gebiet(2)); assert.equal(await js(`return krieg.spiel.einsaetze.filter(x=>x.wem===1).length`), 1); await T(900); await foto('6-bomber'); await T(650); await foto('6-einschlag');
  await js(`krieg.spiel.befehl[1]=100;await T(200);e('hilfe').click()`); await tippen(await gebiet(1)); assert.equal(await js(`return krieg.spiel.einsaetze.filter(x=>x.wem===1&&x.was==='hilfe').length`), 1); await T(450); await foto('7-fallschirme'); await T(900);
  await js(`krieg.spiel.befehl[1]=5;await T(200);e('bomben').click()`); assert.equal(await js(`return e('bomben').getAttribute('aria-pressed')`), 'false');
  // Pause und Zurück-Taste
  assert.equal(await js(`return zurueckTaste()`), true); assert.equal(await js(`return e('fTitel').textContent`), 'Pause');
  assert.ok(await js(`const z=krieg.spiel.zeit;await T(400);return z===krieg.spiel.zeit`), 'Pause hält nicht an');
  assert.ok(await js(`const z=krieg.spiel.zeit;zurueckTaste();await T(400);return krieg.spiel.zeit>z`), 'geht nicht weiter');
  // Sieg, nächste Insel, Niederlage, Neustart
  assert.equal(await ende(1), 'Gewonnen!'); await foto('8-sieg'); await js(`e('f1').click()`); await T(400); assert.equal(await js(`return krieg.stand.endlos`), 21);
  assert.equal(await ende(2), 'Verloren'); assert.equal(await js(`return krieg.stand.endlosPech`), 1);
  // Letzte Schlacht: Hauptstadt erst am Schluss, danach neuer Feldzug
  const haupt = await js(`return krieg.welt.w.haupt`);
  assert.equal(await js(`krieg.welt.w.gebiete.forEach(g=>{if(g.id!==${haupt})krieg.stand.welt[g.id]=1});delete krieg.stand.welt[5];return krieg.welt.angreifbar(${haupt})`), false);
  await js(`krieg.stand.welt[5]=1;krieg.start({feld:${haupt}})`); await T(300); assert.equal(await ende(1), 'Die Welt gehört dir!'); await js(`e('f1').click()`); await T(900); await foto('8-welt-komplett');
  await js(`krieg.start({feld:${haupt}})`); await T(200); await ende(1); await js(`e('f2').click()`); assert.equal(await js(`return krieg.welt.erobert()`), 1);
  // Seite wechseln und Neustart: Spielstand bleibt
  await js(`e('weltMenue').click();e('blau').click()`); await cdp('Page.navigate', { url: datei }); await T(900);
  assert.deepEqual(await js(`return[krieg.stand.rot,krieg.stand.endlos,e('blau').getAttribute('aria-pressed')]`), [false, 21, 'true']);
  await js(`e('datenschutz').click()`); assert.deepEqual(await js(`return[e('fTitel').textContent,e('f2').hidden]`), ['Datenschutz', true]); await js(`e('f1').click()`); assert.equal(await js(`return zurueckTaste()`), false);
  // Auf kleinen und breiten Geräten muss jedes Gebiet frei liegen
  for (const [w, h] of [[320, 560], [412, 915], [800, 1200]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true }); await js(`krieg.weltZeigen();await T(200)`); await foto(`w-${w}`); await js(`e('weltWerkstatt').click()`); await foto(`k-${w}`); assert.ok(await js(`const b=[...document.querySelectorAll('.teil button')];return b.every(x=>x.getBoundingClientRect().right<=innerWidth)`)); await js(`e('werkZurueck').click()`); await js(`krieg.start({endlos:20});await T(300)`); await foto(`g-${w}`);
    assert.ok(await js(`const u=e('unten').getBoundingClientRect().top;const r=krieg.spiel.gebiete.map(k=>krieg.ort(k)).every(q=>q.x>10&&q.x<innerWidth-10&&q.y>75&&q.y<u-8);zurueckTaste();return r`), 'verdeckt bei ' + w + 'x' + h);
  }
  assert.deepEqual(fehler, []); console.log('Alles in Ordnung');
});
