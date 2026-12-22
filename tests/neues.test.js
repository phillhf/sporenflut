// Vier Armeen, Generäle, Sterne, Ausbauen und Tagesinsel. Aufruf: node --test tests/neues.test.js
const test = require('node:test'), assert = require('node:assert');
const R = require('../app/src/main/assets/engine.js');
const ZIELE = ['alles', 'haupt', 'halten', 'konvoi', 'boss'];
const plan = (stufe, ziel, armeen, mehr) => Object.assign(R.plan(stufe, 0, false, ziel, null, armeen), mehr);
function ruhig(mehr, stufe, armeen) { const s = new R.Spiel(5, plan(stufe || 20, 'alles', armeen || 2, mehr)); s.denken = s.streif = 1e9; s.notruf = [0, true, true, true, true]; s.minen = []; return s; }
function laufe(s, sek) { for (let i = 0; i < sek * 30 && !s.sieger; i++) s.schritt(R.SCHRITT); return s; }

test('Armeen: Einstellung gilt auf jeder Stufe und bei jedem Ziel, zwei Armeen bleiben wie bisher', () => {
  for (const armeen of [2, 3, 4]) for (const stufe of [1, 9, 20, 60]) for (const ziel of ZIELE) for (let nr = 1; nr < 5; nr++) {
    const s = new R.Spiel(nr * 77, plan(stufe, ziel, armeen)), wo = [armeen, stufe, ziel, nr].join('/'); assert.deepEqual(s.armeen, [1, 2, 3, 4].slice(0, armeen), wo);
    if (s.konvoi) { assert.ok(s.konvoi.route.length > 1, wo); for (const i of s.konvoi.route) assert.ok(s.gebiete[i].besitzer < 2, wo); }
    for (const w of [3, 4]) assert.ok(s.gebiete.filter(g => g.besitzer === w).length <= 1); s.schritt(R.SCHRITT); assert.equal(s.sieger, 0, wo);
  }
  assert.deepStrictEqual(R.karteBauen(9, R.plan(20, 0, false, 'alles')), R.karteBauen(9, R.plan(20, 0, false, 'alles', null, 2)));
});
test('Armeen: jeder kämpft gegen jeden, gewonnen ist erst, wenn alle anderen weg sind', () => {
  let unter = 0; for (let nr = 1; nr < 6; nr++) { const s = new R.Spiel(nr, plan(25, 'alles', 4)); for (let i = 0; i < 30 * 120 && !s.sieger; i++) { s.schritt(R.SCHRITT); unter += s.ereignisse.splice(0).filter(e => e.typ === 'erobert' && e.wem > 1 && e.vorher > 1).length; } } assert.ok(unter > 0, 'Gegner greifen sich nie an');
  const s = ruhig(null, 20, 4), weg = w => s.gebiete.forEach(g => { if (g.besitzer === w) g.besitzer = 0; }); weg(2); weg(3); laufe(s, 1); assert.equal(s.sieger, 0); weg(4); laufe(s, 1); assert.equal(s.sieger, 1);
});
test('Ausbauen: kostet Soldaten, nur eigene Städte, nur Freigeschaltetes', () => {
  const s = ruhig(), g = s.gebiete.find(g => g.besitzer === 1), f = s.gebiete.find(g => g.besitzer === 2); Object.assign(g, { art: 'stadt', zahl: 20 }); Object.assign(f, { art: 'stadt', zahl: 30 });
  assert.equal(s.bauen(f.id, 'burg', 1), false); assert.ok(s.bauen(g.id, 'burg', 1)); assert.equal(g.art, 'burg'); assert.equal(g.zahl, 5); assert.equal(s.zaehler.bauten, 1); assert.equal(s.bauen(g.id, 'turm', 1), false, 'nur Städte');
  Object.assign(g, { art: 'stadt', zahl: 12 }); assert.equal(s.bauen(g.id, 'turm', 1), false, 'zu wenig'); assert.deepEqual(R.plan(4).bau, ['kaserne']); assert.deepEqual(R.plan(1).bau, []);
  const t = ruhig({ general: 'schraube' }), h = t.gebiete.find(g => g.besitzer === 1); Object.assign(h, { art: 'stadt', zahl: 12 }); assert.ok(t.bauen(h.id, 'kaserne', 1)); assert.equal(h.zahl, 2);
});
test('Generäle: erst laden, dann wirkt jede Fähigkeit', () => {
  for (const id in R.GENERAELE) {
    const s = ruhig({ general: id }), macht = s.macht(1), feind = s.macht(2); assert.equal(s.faehigkeit(), false, 'zu früh'); s.ruhe = 0; const g = s.gebiete.find(g => g.besitzer === 1), hart = s.abwehr(g);
    if (id === 'kralle') Object.assign(s.gebiete[g.nachbarn.find(n => s.gebiete[n.zu].besitzer !== 1).zu], { art: 'wild', besitzer: 0, zahl: 16 });
    assert.ok(s.faehigkeit(), id); assert.equal(s.faehigkeit(), false); assert.ok(s.ruhe > 50);
    if (id === 'ziegel') { assert.equal(s.abwehr(g), hart * 2); laufe(s, 13); assert.equal(s.abwehr(g), hart); }
    if (id === 'galopp') assert.ok(s.sturm > 9); if (id === 'schraube') assert.equal(s.macht(1), macht + 10); if (id === 'kette') assert.ok(s.truppen.length >= 2 && s.truppen.every(t => t.art === 'panzer' && t.wem === 1));
    if (id === 'kralle') { assert.equal(s.gebiete.filter(g => g.besitzer === 1).length, 3); assert.equal(s.zaehler.dinos, 1); } if (id === 'wolke') { laufe(s, 3); assert.ok(s.macht(2) < feind * 0.8); }
  }
  const s = ruhig({ general: 'kralle' }); s.streif = 0; for (let i = 0; i < 600; i++) { s.streif = Math.min(s.streif, 0.1); s.schritt(R.SCHRITT); } assert.ok(!s.truppen.some(t => !t.wem && s.gebiete[t.weg[0].zu].besitzer === 1), 'Dino greift Zähmerin an');
});
test('Sterne: gewonnen, zügig, ohne Verlust', () => {
  const ende = (zeit, verlust) => { const s = ruhig(); s.zeit = zeit; if (verlust) { const g = s.gebiete.filter(g => g.besitzer === 1)[0]; s.erobern(g, 2, 5); s.erobern(g, 1, 5); } s.gebiete.forEach(g => { if (g.besitzer === 2) g.besitzer = 1; }); s.schritt(R.SCHRITT); return s.sterne(); };
  assert.deepEqual(ende(10), [true, true, true]); assert.deepEqual(ende(900), [true, false, true]); assert.deepEqual(ende(10, true), [true, true, false]); assert.deepEqual(ruhig().sterne(), [false, false, false]);
});
test('Tagesinsel: am selben Tag gleich, am nächsten andere Regel, jede Regel wirkt', () => {
  const regeln = new Set(), ziele = new Set(); for (let t = 20800; t < 20860; t++) { const a = R.tagesinsel(t); assert.deepEqual(a, R.tagesinsel(t)); assert.notEqual(a.regel, R.tagesinsel(t + 1).regel, 'Tag ' + t); regeln.add(a.regel); ziele.add(a.ziel); const s = new R.Spiel(a.nr, plan(20, a.ziel, 2 + t % 3, a)); laufe(s, 2); assert.equal(s.sieger, 0); }
  assert.equal(regeln.size, 6); assert.equal(ziele.size, 5); const mit = regel => ruhig({ regel, minen: regel === 'minen' ? 12 : 2 }), g = s => s.gebiete.find(g => g.besitzer === 1);
  assert.equal(mit('wachstum').wachstum(g(mit('wachstum'))), 2 * mit('').wachstum(g(mit('')))); assert.ok(mit('funk').befehlTempo(1) > 2.9 * mit('').befehlTempo(1));
  const p = mit('panzer'), q = g(p); q.zahl = 20; p.senden(q.id, q.nachbarn[0].zu, 1, 1); laufe(p, 1.5); assert.ok(p.truppen.some(t => t.art === 'panzer'));
  assert.ok(new R.Spiel(7, plan(20, 'alles', 2, { regel: 'dinos' })).gebiete.filter(g => g.art === 'wild').length === 4); assert.ok(new R.Spiel(7, plan(20, 'alles', 2, { minen: 12 })).minen.length > 6);
});
