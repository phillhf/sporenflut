// Aufruf: node --test tests/regeln.test.js
const test = require('node:test'), assert = require('node:assert');
const R = require('../app/src/main/assets/engine.js');
function ruhig(nr) { const s = new R.Spiel(nr || 1); s.denken = s.streif = 1e9; s.notruf = [0, true, true]; return s; }
function laufe(s, sek) { for (let i = 0; i < sek * 30; i++) s.schritt(R.SCHRITT); return s; }
// Eigenes Gebiet mit einem Nachbarn, der die gewünschten Eigenschaften bekommt
function paar(s, wer, zahl, art) {
  const g = s.gebiete.find(g => g.besitzer === 1), z = s.gebiete[g.nachbarn[0].zu];
  Object.assign(g, { art: 'stadt' }); Object.assign(z, { besitzer: wer, zahl, art: art || 'stadt' }); return [g, z];
}

test('Karten 1-100: zusammenhängend, wiederholbar, fair verteilt', () => {
  for (let nr = 1; nr <= 100; nr++) {
    const k = R.karteBauen(nr); if (nr <= 10) assert.deepStrictEqual(k, R.karteBauen(nr));
    const da = new Set([0]), q = [0];
    while (q.length) for (const n of k.gebiete[q.pop()].nachbarn) if (!da.has(n.zu)) { da.add(n.zu); q.push(n.zu); }
    assert.equal(da.size, k.gebiete.length, 'Karte ' + nr);
    for (const w of [1, 2]) assert.equal(k.gebiete.filter(g => g.besitzer === w).length, 2, 'Start auf Karte ' + nr);
    assert.ok(k.gebiete.some(g => g.art === 'wild'), 'keine Wildnis auf Karte ' + nr);
    for (const g of k.gebiete) { assert.ok(R.drin(g, g.form)); assert.ok(g.plaetze.length >= 3, `zu eng: Karte ${nr}, Gebiet ${g.id}`); }
    for (const a of k.gebiete) for (const b of k.gebiete) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 110, 'Gebäude zu nah: Karte ' + nr);
  }
});
test('Kein Gebiet überlappt ein anderes', () => {
  for (let nr = 1; nr <= 10; nr++) {
    const k = R.karteBauen(nr); let doppelt = 0;
    for (let x = 5; x < 1000; x += 12) for (let y = 5; y < 1500; y += 12) if (k.gebiete.filter(g => R.drin({ x, y }, g.form)).length > 1) doppelt++;
    assert.ok(doppelt <= 5, `Karte ${nr}: ${doppelt} Stellen`);
  }
});
test('Überzahl erobert, Unterzahl nicht', () => {
  for (const [menge, ja] of [[30, true], [6, false]]) { const s = ruhig(), [g, z] = paar(s, 0, 10); g.zahl = menge; assert.ok(s.senden(g.id, z.id, 1, 1)); laufe(s, 12); assert.equal(z.besitzer === 1, ja); }
});
test('Fremde Gebiete gehorchen nicht', () => { const s = ruhig(), [g, z] = paar(s, 2, 10); assert.equal(s.senden(z.id, g.id, 1, 1), false); });
test('Begegnung unterwegs: gleiche Stärke hebt sich auf, Kampfkraft geht nicht verloren', () => {
  const s = ruhig(), [g, z] = paar(s, 2, 16); g.zahl = 16; g.art = 'werk'; s.wachstum = () => 0;
  s.senden(g.id, z.id, 1, 1); s.senden(z.id, g.id, 1, 2); laufe(s, 25);
  assert.equal(s.truppen.length, 0); assert.equal(g.besitzer, 1); assert.ok(g.zahl + z.zahl < 6, g.zahl + ' ' + z.zahl);
});
test('Reiter sind schneller, Panzer langsamer als Soldaten', () => {
  const zeit = art => { const s = ruhig(), [g, z] = paar(s, 0, 0); g.art = art; g.zahl = 20; s.senden(g.id, z.id, 1, 1); while (z.besitzer !== 1) s.schritt(R.SCHRITT); return s.zeit; };
  assert.ok(zeit('stall') < zeit('stadt') && zeit('stadt') < zeit('werk'));
});
test('Wildes Gebiet: Beute für den Eroberer, Tiere plündern nur', () => {
  let s = ruhig(), [g, z] = paar(s, 0, 5, 'wild'); g.zahl = 30; s.befehl[1] = 0; s.befehlTempo = () => 0;
  s.senden(g.id, z.id, 1, 1); laufe(s, 12); assert.equal(z.besitzer, 1); assert.equal(z.art, 'stadt'); assert.equal(s.befehl[1], R.BEFEHL.beute);
  s = ruhig(); [g, z] = paar(s, 0, 15, 'wild'); s.gebiete.forEach(x => { if (x !== z && x.art === 'wild') x.art = 'stadt'; if (x !== g && x.besitzer === 1) x.besitzer = 0; });
  g.zahl = 1; s.wachstum = () => 0; s.streif = 0.01; const wem = s.gebiete.map(x => x.besitzer); laufe(s, 10); assert.deepEqual(s.gebiete.map(x => x.besitzer), wem);
});
test('Eingreifen: kostet Punkte, Bomben nur auf fremde, Fallschirme nur auf eigene Gebiete', () => {
  const s = ruhig(), [g, z] = paar(s, 2, 30); s.wachstum = () => 0; g.zahl = 10; s.befehl[1] = 100;
  assert.equal(s.eingreifen('bomben', g.id, 1), false); assert.equal(s.eingreifen('hilfe', z.id, 1), false); assert.equal(s.befehl[1], 100);
  assert.ok(s.eingreifen('bomben', z.id, 1)); assert.equal(s.befehl[1], 100 - R.EINSATZ.bomben.preis); assert.equal(s.eingreifen('bomben', z.id, 1), false);
  laufe(s, 2); assert.ok(z.zahl < 16); s.befehl[1] = 100; assert.ok(s.eingreifen('hilfe', g.id, 1)); laufe(s, 2); assert.equal(g.zahl, 10 + R.HILFE);
});
test('Wer zurückliegt, bekommt Befehlspunkte schneller und einmal das letzte Aufgebot', () => {
  const s = ruhig(), [g] = paar(s, 2, 30), vorn = s.befehlTempo(2) / s.ki.befehl; g.zahl = 2; assert.ok(s.befehlTempo(1) > vorn);
  s.gebiete.forEach(x => { if (x !== g) { x.besitzer = 2; x.zahl = 30; } }); s.notruf = []; s.befehl[1] = 0; s.zeit = 20; s.schritt(R.SCHRITT); assert.equal(s.befehl[1], 100);
  s.befehl[1] = 0; s.schritt(R.SCHRITT); assert.ok(s.befehl[1] < 1);
});
test('Ungenaue Wische treffen das gemeinte Gebiet', () => {
  const rnd = R.zufall(5), px = 1000 / 390; let gut = 0, alle = 0;
  for (let nr = 1; nr <= 30; nr++) {
    const s = new R.Spiel(nr);
    for (const g of s.gebiete) for (const n of g.nachbarn) {
      s.gebiete.forEach(m => { m.besitzer = 0; }); g.besitzer = 1; // Start und Ende daneben, mal zu kurz, mal zu weit
      const z = s.gebiete[n.zu], w = rnd() * 6.28, v = rnd() * 6.28, f = 0.6 + rnd() * 0.5, r1 = rnd() * 40 * px, r2 = rnd() * 25 * px;
      const k = s.startSuchen(g.x + Math.cos(w) * r1, g.y + Math.sin(w) * r1, px, 1); alle++;
      if (k === g.id && s.zielSuchen(k, [k], g.x + (z.x - g.x) * f + Math.cos(v) * r2, g.y + (z.y - g.y) * f + Math.sin(v) * r2, px) === z.id) gut++;
    }
  }
  console.log(`Trefferquote ungenauer Wische: ${Math.round(gut / alle * 100)} %`); assert.ok(gut / alle > 0.85);
});
test('Zurück aufs Startgebiet bricht ab', () => { const s = ruhig(), [g] = paar(s, 0, 5); assert.equal(s.zielSuchen(g.id, [g.id], g.x + 10, g.y, 2.6), g.id); });
test('Alle 100 Feldzüge: alles erreichbar, auch ohne die Hauptstadt, eigene Namen, jede Welt anders', () => {
  const formen = new Set(), namen = new Set();
  for (let k = 1; k <= R.FELDZUEGE; k++) {
    const w = R.weltBauen(k), da = new Set([w.heimat]), q = [w.heimat]; assert.ok(w.gebiete.length >= 22, 'Feldzug ' + k); namen.add(w.name); formen.add(w.gebiete.map(g => Math.round(g.x)).join());
    while (q.length) for (const n of w.gebiete[q.pop()].nachbarn) if (n.zu !== w.haupt && !da.has(n.zu)) { da.add(n.zu); q.push(n.zu); }
    assert.equal(da.size, w.gebiete.length - 1, 'Feldzug ' + k); assert.equal(new Set(w.gebiete.map(g => g.name)).size, w.gebiete.length); assert.ok(w.gebiete.every(g => g.name && g.ziel && g.x > 60 && g.x < 940));
    if (k > 1) assert.ok(R.feldstufe(k, 1) < R.feldstufe(k - 1, 25) && R.feldstufe(k, 25) > R.feldstufe(k - 1, 25), 'Stufe ' + k);
  }
  assert.equal(namen.size, 100); assert.equal(formen.size, 100);
});
test('Endlos: Inseln unterscheiden sich in Form, Landschaft, Gebäuden und Ziel', () => {
  const l = []; for (let n = 10; n < 50; n++) { const k = R.karteBauen(200000 + n * 50 + n, R.plan(n, 0, false, R.zielFuer(n))); l.push(k); for (const g of k.gebiete) assert.ok(g.plaetze.length >= 3); }
  assert.ok(new Set(l.map(k => k.form)).size >= 8); assert.equal(new Set(l.map(k => k.land)).size, 8); assert.ok(new Set(l.map(k => k.gebiete.map(g => g.art).sort().join())).size > 35);
});
test('Orden: am Anfang geht es zügig, für alles braucht man Hunderte Siege', () => { assert.ok(R.erwartet(12) >= 2); assert.ok(R.erwartet(100) < 20); assert.ok(R.erwartet(400) < R.MAXSTUFE); });
test('Schwierigkeit steigt Stufe für Stufe, lässt nach Niederlagen nach, jede Mission ist spielbar', () => {
  for (let s = 1; s < 200; s++) { const a = R.plan(s).ki, b = R.plan(s + 1).ki; assert.ok(b.pause < a.pause && b.wachstum > a.wachstum, 'Stufe ' + s); assert.ok(R.plan(s, 2).ki.pause > a.pause && R.plan(s, 2).ki.wachstum < a.wachstum); }
  for (const g of R.weltBauen().gebiete) for (const s of [1, 12, 31]) {
    const p = R.plan(s, 0, s === 31), k = new R.Spiel(1000 + g.id * 7, p); assert.ok(Math.abs(k.gebiete.length - p.gross) <= 1);
    for (const w of [1, 2]) assert.ok(k.gebiete.some(x => x.besitzer === w)); for (const x of k.gebiete) { assert.ok(x.plaetze.length >= 3); assert.ok(x.art === 'stadt' || p.arten.includes(x.art) || p.finale); }
  }
});
test('Was noch nicht freigeschaltet ist, geht nicht', () => {
  const s = new R.Spiel(5, R.plan(1)), g = s.gebiete.find(g => g.besitzer === 1), f = s.gebiete.find(g => g.besitzer === 2); s.befehl = [0, 100, 100];
  assert.equal(s.eingreifen('hilfe', g.id, 1), false); assert.equal(s.eingreifen('bomben', f.id, 1), false); assert.equal(s.eingreifen('bomben', g.id, 2), false);
});
test('Werkstatt: jede Verbesserung wirkt, nur für den Spieler, und wird teurer', () => {
  const neu = a => { const s = new R.Spiel(5, undefined, a); s.denken = s.streif = 1e9; s.notruf = [0, true, true]; return s; }, voll = Object.fromEntries(Object.keys(R.WERKSTATT).map(w => [w, R.MAXSTUFE])), a = neu(), b = neu(voll);
  const mein = s => s.gebiete.filter(g => g.besitzer === 1).sort((x, y) => y.zahl - x.zahl)[0], sein = s => s.gebiete.find(g => g.besitzer === 2);
  assert.equal(mein(b).zahl - mein(a).zahl, 40); assert.ok(b.wachstum(mein(b)) > a.wachstum(mein(a)) * 1.5); assert.ok(b.abwehr(mein(b)) > a.abwehr(mein(a)) * 1.5);
  assert.equal(b.wachstum(sein(b)), a.wachstum(sein(a))); assert.equal(b.abwehr(sein(b)), a.abwehr(sein(a)));
  const rest = (s, was) => { const g = was === 'hilfe' ? mein(s) : sein(s); s.wachstum = () => 0; g.zahl = 40; s.befehl[1] = 100; s.eingreifen(was, g.id, 1); laufe(s, 2); return g.zahl; };
  assert.equal(rest(b, 'hilfe') - rest(a, 'hilfe'), 40); assert.ok(rest(b, 'bomben') < rest(a, 'bomben') - 10);
  b.macht = a.macht = () => 10; assert.ok(b.befehlTempo(1) > a.befehlTempo(1) * 1.7); assert.equal(b.befehlTempo(2), a.befehlTempo(2));
  const weg = s => { const g = mein(s), n = g.nachbarn[0].zu; g.zahl = 20; s.gebiete[n].zahl = 0; s.gebiete[n].besitzer = 0; const t = s.zeit; s.senden(g.id, n, 1, 1); while (s.gebiete[n].besitzer !== 1) s.schritt(R.SCHRITT); return s.zeit - t; }; assert.ok(weg(neu({ tempo: 40 })) < weg(neu()) * 0.8);
  for (let n = 0; n < R.MAXSTUFE; n++) assert.ok(R.preis(n + 1) >= R.preis(n)); assert.ok(R.lohn(1, true) >= R.preis(0)); assert.ok(R.lohn(5, false) > 0 && R.lohn(5, false) < R.lohn(5, true));
});
