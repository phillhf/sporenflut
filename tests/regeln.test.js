// Aufruf: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const R = require('../app/src/main/assets/engine.js');

test('Level 1-200: zusammenhängend, gleiche Nummer = gleiches Level, genug Abstand', () => {
  for (let nr = 1; nr <= 200; nr++) {
    const l = R.levelBauen(nr);
    assert.deepStrictEqual(l, R.levelBauen(nr));
    for (const k of l.knoten) { // auch mit Einbahnfäden muss jede Kolonie von jeder aus erreichbar sein
      const da = new Set([k.id]), q = [k.id];
      while (q.length) for (const n of l.knoten[q.pop()].nachbarn) if (!da.has(n.zu)) { da.add(n.zu); q.push(n.zu); }
      assert.equal(da.size, l.knoten.length, 'Level ' + nr);
    }
    assert.equal(l.knoten.filter(k => k.art === 'boss').length, nr % 10 ? 0 : 1);
    if (nr > 10 && nr < 21) assert.ok(l.kanten.some(k => k.richtung), 'keine Einbahn: ' + nr);
    if (nr > 20 && nr < 31) assert.ok(l.knoten.some(k => k.art === 'schleuder'), 'keine Schleuder: ' + nr);
    if (nr > 30 && nr < 41) assert.ok(l.regeln.regen);
    for (let p = 1; p <= l.gegner + 1; p++) assert.equal(l.knoten.filter(k => k.besitzer === p).length, 1);
    for (const a of l.knoten) for (const b of l.knoten) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 150, 'zu eng: Level ' + nr);
  }
});
function leer() { const s = new R.Spiel(1); s.denken = s.denken.map(() => 1e9); return s; }
test('Eroberung: Überzahl gewinnt, Unterzahl nicht', () => {
  for (const [menge, erobert] of [[30, true], [5, false]]) {
    const s = leer(), k = s.knoten.find(k => k.besitzer === 1), z = s.knoten[k.nachbarn[0].zu];
    z.besitzer = 0; z.zahl = 10; k.zahl = menge;
    assert.ok(s.senden(k.id, z.id, 1, 1));
    for (let i = 0; i < 300; i++) s.schritt(R.SCHRITT);
    assert.equal(z.besitzer === 1, erobert);
  }
});
test('Fremde Kolonien kann man nicht steuern, durch fremde nicht hindurchschicken', () => {
  const s = leer(), g = s.knoten.find(k => k.besitzer === 2), k = s.knoten.find(k => k.besitzer === 1);
  assert.equal(s.senden(g.id, k.id, 1, 1), false);
  assert.equal(s.weg(k.id, g.id) === null || s.weg(k.id, g.id).length === 1, true);
});
test('Entgegenkommende Sporen heben sich auf', () => {
  const s = leer(), k = s.knoten.find(k => k.besitzer === 1), z = s.knoten[k.nachbarn[0].zu];
  z.besitzer = 2; z.zahl = 20; k.zahl = 20;
  s.senden(k.id, z.id, 1, 1); s.senden(z.id, k.id, 1, 2);
  let puff = 0;
  for (let i = 0; i < 200; i++) { s.schritt(R.SCHRITT); puff += s.ereignisse.splice(0).filter(e => e.typ === 'puff').length; }
  assert.ok(puff >= 15, 'nur ' + puff);
});

// Ungenaue Wische: Start und Ende bis zu 45 Pixel daneben, zufällig zu kurz oder zu weit
function trefferquote(suche) {
  const rnd = R.zufall(5), px = 1080 / 390; let gut = 0, alle = 0;
  for (let nr = 1; nr <= 60; nr++) {
    const s = new R.Spiel(nr);
    for (const k of s.knoten) for (const n of k.nachbarn) {
      s.knoten.forEach(m => { m.besitzer = 0; }); k.besitzer = 1;
      const z = s.knoten[n.zu], w = rnd() * 6.28, v = rnd() * 6.28, f = 0.6 + rnd() * 0.5, r1 = rnd() * 45 * px, r2 = rnd() * 30 * px;
      const a = [k.x + Math.cos(w) * r1, k.y + Math.sin(w) * r1], b = [k.x + (z.x - k.x) * f + Math.cos(v) * r2, k.y + (z.y - k.y) * f + Math.sin(v) * r2];
      alle++; if (suche(s, a, b, px, k.id) === z.id) gut++;
    }
  }
  return gut / alle;
}
test('Ungenaue Wische treffen das gemeinte Ziel', () => {
  const alt = trefferquote((s, a, b, px, id) => { const t = p => { let q = -1, w = 88; s.knoten.forEach(k => { const d = Math.hypot(k.x - p[0], k.y - p[1]); if (d < w) { w = d; q = k.id; } }); return q; }; return t(a) === id ? t(b) : -1; });
  const neu = trefferquote((s, a, b, px) => { const k = s.startSuchen(a[0], a[1], px, 1); return k < 0 ? -1 : s.zielSuchen(k, [k], b[0], b[1], px); });
  console.log(`Trefferquote ungenauer Wische: alt ${Math.round(alt * 100)} %, neu ${Math.round(neu * 100)} %`);
  assert.ok(neu > 0.9);
});
test('Zurück auf die Startkolonie bricht ab', () => {
  const s = leer(), k = s.knoten.find(k => k.besitzer === 1);
  assert.equal(s.zielSuchen(k.id, [k.id], k.x + 10, k.y, 2.7), k.id);
});

test('Einbahnfaden lässt nur eine Richtung zu', () => {
  const s = new R.Spiel(12), k = s.kanten.find(k => k.richtung), [von, nach] = k.richtung === 1 ? [k.a, k.b] : [k.b, k.a];
  s.knoten.forEach(n => { n.besitzer = 0; }); s.knoten[von].besitzer = s.knoten[nach].besitzer = 1;
  assert.equal(s.weg(von, nach).length, 1);
  const r = s.weg(nach, von); assert.ok(r === null || r[0].kante !== k.id);
});
test('Schleuderpilz schießt Angreifer ab', () => {
  const geht = art => { const s = leer(), k = s.knoten.find(k => k.besitzer === 1), z = s.knoten[k.nachbarn[0].zu]; z.besitzer = 2; z.art = art; z.zahl = 9; k.zahl = 14; s.ki.wachstum = 0; s.senden(k.id, z.id, 1, 1); for (let i = 0; i < 200; i++) s.schritt(R.SCHRITT); return z.besitzer; };
  assert.equal(geht('normal'), 1); assert.equal(geht('schleuder'), 2);
});
test('Regen verdoppelt das Wachstum, Gegner werden immer stärker, Ausbau lohnt immer', () => {
  const s = leer(), k = s.knoten.find(k => k.besitzer === 1), w = s.wachstum(k); s.regen = 1; assert.equal(s.wachstum(k), 2 * w);
  for (let n = 1; n < 400; n++) assert.ok(R.gegnerStaerke(n + 1).wachstum > R.gegnerStaerke(n).wachstum);
  for (let n = 0; n < R.MAXSTUFE; n++) for (const a of ['start', 'wachstum', 'abwehr']) assert.ok(R.wirkung(a, n + 1) > R.wirkung(a, n) && R.preis(n + 1) > R.preis(n));
});
