// Aufruf: node --test tests/
const test = require('node:test'), assert = require('node:assert');
const R = require('../app/src/main/assets/engine.js');

test('Level 1-200: zusammenhängend, gleiche Nummer = gleiches Level, genug Abstand', () => {
  for (let nr = 1; nr <= 200; nr++) {
    const l = R.levelBauen(nr);
    assert.deepStrictEqual(l, R.levelBauen(nr));
    const da = new Set([0]), q = [0];
    while (q.length) for (const n of l.knoten[q.pop()].nachbarn) if (!da.has(n.zu)) { da.add(n.zu); q.push(n.zu); }
    assert.equal(da.size, l.knoten.length, 'Level ' + nr);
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
