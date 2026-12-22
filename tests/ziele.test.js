// Missionsziele, Bosse, Geschütztürme und Minen. Aufruf: node --test tests/ziele.test.js
const test = require('node:test'), assert = require('node:assert');
const R = require('../app/src/main/assets/engine.js');
function mission(ziel, stufe, nr) { const s = new R.Spiel(nr || 5, R.plan(stufe || 12, 0, false, ziel)); s.denken = s.streif = 1e9; s.notruf = [0, true, true]; s.minen = []; return s; }
function laufe(s, sek) { for (let i = 0; i < sek * 30 && !s.sieger; i++) s.schritt(R.SCHRITT); return s; }
const nimm = (s, id, wem, zahl) => Object.assign(s.gebiete[id], { besitzer: wem, zahl: zahl || 20, auftrag: null });

test('Weltkarte: Heimat umgeben von einfachen Missionen, jedes Ziel kommt vor, Hauptstadt hat den Boss', () => {
  const w = R.weltBauen(), arten = new Set(w.gebiete.map(g => g.ziel)); assert.equal(arten.size, 5); assert.equal(w.gebiete[w.haupt].ziel, 'boss');
  assert.ok(w.gebiete[w.heimat].nachbarn.some(n => w.gebiete[n.zu].ziel === 'alles')); for (let n = 1; n < 4; n++) assert.equal(R.zielFuer(n), 'alles'); for (let n = 5; n < 900; n++) assert.ok(R.zielFuer(n) !== R.zielFuer(n - 1), 'doppelt bei ' + n);
});
test('Jede Mission der Weltkarte und Endlos 1-60 ist richtig aufgebaut', () => {
  const alle = R.weltBauen().gebiete.flatMap(g => [2, 12, 31].map(s => [1000 + g.id * 7, s, g.ziel])).concat(Array.from({ length: 60 }, (_, i) => [2001 + i, i + 1, R.zielFuer(i + 1)]));
  for (const [nr, stufe, ziel] of alle) {
    const s = new R.Spiel(nr, R.plan(stufe, 0, false, ziel)), z = s.ziel, wo = `Karte ${nr}, Stufe ${stufe}, ${ziel}`; assert.equal(z.art, ziel); assert.equal(s.sieger, 0);
    if (ziel === 'haupt') assert.equal(s.gebiete[z.id].besitzer, 2, wo); if (ziel === 'halten') assert.equal(s.gebiete[z.id].besitzer, 1, wo);
    if (ziel === 'konvoi') { const r = z.route; assert.ok(r.length >= 3, wo); assert.equal(s.gebiete[r[0]].besitzer, 1, wo); for (let i = 1; i < r.length; i++) assert.ok(s.gebiete[r[i - 1]].nachbarn.some(n => n.zu === r[i]), wo); }
    for (const m of s.minen) assert.ok(!s.gebiete[s.kanten[m.kante].a].besitzer || ziel === 'halten', wo);
    s.schritt(R.SCHRITT); assert.equal(s.sieger, 0, wo);
  }
});
test('Hauptquartier: Wer es erobert, gewinnt sofort', () => { const s = mission('haupt'); nimm(s, s.ziel.id, 1); s.schritt(R.SCHRITT); assert.equal(s.sieger, 1); assert.ok(s.gebiete.some(g => g.besitzer === 2)); });
test('Durchhalten: Zeit abgelaufen gewinnt, Hauptquartier weg verliert', () => {
  let s = mission('halten'); laufe(s, s.ziel.dauer - 1); assert.equal(s.sieger, 0); laufe(s, 2); assert.equal(s.sieger, 1);
  s = mission('halten'); nimm(s, s.ziel.id, 2); s.schritt(R.SCHRITT); assert.deepEqual([s.sieger, s.grund], [-1, 'halten']);
});
test('Konvoi: fährt nur durch eigenes Land, zieht sich zurück, kommt an', () => {
  let s = mission('konvoi'); const r = s.ziel.route; r.slice(1).forEach(i => nimm(s, i, 0)); laufe(s, 15); assert.equal(s.konvoi.i, 0);
  nimm(s, r[1], 1); laufe(s, 12); assert.equal(s.konvoi.i, 1); nimm(s, r[1], 2); laufe(s, 1); assert.equal(s.sieger, 0); assert.equal(s.konvoi.i, 0);
  r.forEach(i => nimm(s, i, 1)); laufe(s, 90); assert.deepEqual([s.sieger, s.grund], [1, 'konvoi']);
  s = mission('konvoi'); nimm(s, r[0], 2); s.schritt(R.SCHRITT); assert.deepEqual([s.sieger, s.grund], [-1, 'konvoi']);
});
test('Boss: stapft auf den Spieler zu, Verteidiger, Truppen und Bomben verletzen ihn, sein Ende ist der Sieg', () => {
  const s = mission('boss'), b = s.boss; let orte = new Set([b.ort]); s.wachstum = () => 0; const vorher = s.gebiete.filter(g => g.besitzer === 2).length;
  for (let i = 0; i < 30 * 90 && !s.sieger; i++) { s.schritt(R.SCHRITT); orte.add(b.ort); } assert.ok(orte.size > 1 && b.leben < b.max); assert.ok(s.gebiete.filter(g => g.besitzer === 2).length > vorher);
  const t = mission('boss'); let g = t.gebiete[t.boss.ort], n = g.nachbarn[0].zu; t.boss.warte = 1e9; nimm(t, n, 1, 20); const z = g.zahl; t.wachstum = () => 0; assert.ok(t.senden(n, g.id, 1, 1)); laufe(t, 15); assert.equal(t.boss.leben, t.boss.max - 20); assert.equal(g.zahl, z);
  t.befehl[1] = 100; assert.ok(t.eingreifen('bomben', g.id, 1)); laufe(t, 2); assert.equal(t.boss.leben, t.boss.max - 38); t.bossTreffen(999); t.schritt(R.SCHRITT); assert.deepEqual([t.sieger, t.grund], [1, 'boss']);
});
test('Geschützturm: schießt nur für seinen Besitzer und nur in Reichweite', () => {
  for (const [wem, ja] of [[0, false], [2, true], [1, false]]) {
    const s = mission('alles'); s.wachstum = () => 0; const g = s.gebiete.find(g => g.besitzer === 1 && g.nachbarn.length > 1), [a, z] = g.nachbarn.map(n => s.gebiete[n.zu]); s.gebiete.forEach(x => { x.art = 'stadt'; });
    nimm(s, g.id, 1, 20); nimm(s, a.id, wem); a.art = 'turm'; nimm(s, z.id, 1, 1); s.senden(g.id, a.id, 0.5, 1); let schuss = 0; for (let i = 0; i < 90; i++) { s.schritt(R.SCHRITT); schuss += s.ereignisse.splice(0).filter(e => e.typ === 'schuss').length; } assert.equal(schuss > 0, ja, 'Besitzer ' + wem);
  }
});
test('Mine: trifft die Vorderen, ist danach entschärft und wird wieder scharf', () => {
  const s = mission('alles'); s.wachstum = () => 0; const g = s.gebiete.find(g => g.besitzer === 1), n = g.nachbarn[0], k = s.kanten[n.kante]; nimm(s, g.id, 1, 30); nimm(s, n.zu, 1, 1); s.gebiete.forEach(x => { if (x.id !== g.id && x.id !== n.zu) x.nachbarn = x.nachbarn.filter(q => q.zu !== g.id); });
  const m = { kante: k.id, ...R.punkt(k, 0.5), rest: 0 }; s.minen = [m]; g.nachbarn = [n]; g.art = 'stadt'; assert.ok(s.senden(g.id, n.zu, 1, 1)); laufe(s, 12); const an = s.gebiete[n.zu].zahl - 1; assert.ok(an < 30 && an > 15, 'angekommen: ' + an); assert.ok(m.rest > 0); laufe(s, R.MINE.zurueck); assert.equal(m.rest, 0);
});
test('Truppen gehen um eine Mine herum, wenn der Umweg kurz und eigenes Land ist', () => {
  let ja = 0; for (let nr = 1; nr <= 10; nr++) { const s = mission('alles', 12, nr); s.gebiete.forEach(g => { g.besitzer = 1; }); for (const k of s.kanten) { s.minen = []; assert.equal(s.weg(k.a, k.b).length, 1); s.minen = [{ kante: k.id, rest: 0 }]; if (s.weg(k.a, k.b).length > 1) ja++; } } assert.ok(ja > 0);
});
test('Boss-Siege bringen mehr Orden', () => { assert.ok(R.lohn(10, true, 'boss') > R.lohn(10, true, 'halten')); assert.equal(R.lohn(10, false, 'boss'), R.lohn(10, false)); });
test('Dauerroute: jeder Wisch schickt sofort und dann laufend weiter, die Wache bleibt, Ende auf Wunsch oder mit dem Verlust', () => {
  const s = mission('alles'), g = s.gebiete.find(g => g.besitzer === 1), n = s.gebiete[g.nachbarn[0].zu], z = s.gebiete[n.nachbarn.find(x => x.zu !== g.id && !g.nachbarn.some(y => y.zu === x.zu)).zu];
  s.gebiete.forEach(x => { x.art = 'stadt'; }); for (const x of [g, n, z]) nimm(s, x.id, 1, 20);
  assert.equal(s.routeLegen(s.gebiete.find(x => x.besitzer === 2).id, g.id, 1, 1), false);
  assert.ok(s.routeLegen(g.id, z.id, 0.5, 1)); assert.equal(g.wache, 10); laufe(s, 60); assert.ok(z.zahl > 40, 'angekommen: ' + z.zahl); assert.ok(g.zahl >= 9 && g.zahl < 16, 'Wache ' + g.zahl);
  assert.ok(s.routeLegen(g.id, z.id, 1, 1)); laufe(s, 20); assert.ok(g.zahl < 7, 'Alle: ' + g.zahl);
  assert.ok(s.routeLegen(z.id, g.id, 1, 1)); assert.equal(g.route, null); assert.equal(z.route, g.id);
  assert.ok(s.routeEnde(z.id)); assert.equal(z.auftrag, null); assert.equal(s.routeEnde(z.id), false); laufe(s, 20); const h = g.zahl; laufe(s, 5); assert.ok(g.zahl >= h);
  s.routeLegen(g.id, z.id, 1, 1); s.erobern(g, 2, 5); assert.equal(g.route, null);
});
test('Dauerroute: greift ein Gebiet an, bis es fällt, und verstärkt es danach', () => {
  const s = mission('alles'); s.gebiete.forEach(x => { x.art = 'stadt'; }); const g = s.gebiete.find(g => g.besitzer === 1), z = s.gebiete[g.nachbarn[0].zu]; nimm(s, g.id, 1, 12); nimm(s, z.id, 0, 12);
  s.routeLegen(g.id, z.id, 1, 1); laufe(s, 60); assert.equal(z.besitzer, 1); const v = z.zahl; laufe(s, 20); assert.ok(z.zahl > v + 5);
});
test('Dauerroute: drei Gebiete im Kreis lösen sich auf', () => {
  const s = mission('alles'); s.gebiete.forEach(g => { g.besitzer = 1; }); const [a, b] = s.gebiete[0].nachbarn.map(n => n.zu);
  s.routeLegen(0, a, 1, 1); s.routeLegen(a, b, 1, 1); s.routeLegen(b, 0, 1, 1);
  let z = 0, n = 0; while (s.gebiete[z].route !== null && n++ < 9) z = s.gebiete[z].route; assert.ok(n < 4);
});
