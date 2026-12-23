// Mehrspieler: Karten, Gleichlauf, Ausfälle. Ohne Funk, die Leitung ist nachgebaut.
const test = require('node:test'), assert = require('node:assert'), R = require('../app/src/main/assets/engine.js'), { Runde, FASSUNG } = require('../app/src/main/assets/runde.js');
const TYPEN = Object.keys(R.GENERAELE);
// Leitung mit Verzögerung in Schritten; alles geht wie im echten Funk durch JSON
function netz(n, warte = 3) {
  const post = [], zu = new Set(), log = []; let zeit = 0, bytes = 0;
  const schick = (nach, an, x) => { const t = JSON.stringify(x); bytes += x.a === 't' ? t.length : 0; post.push([zeit + warte, nach, an, t]); };
  const wirt = new Runde(true, { name: 'Anna', marke: 'm0', general: 'ziegel' }, (an, x) => { if (!zu.has(an)) schick(gaeste[an - 1], 0, x); }, (w, d) => log.push(['wirt', w, d]));
  const gaeste = []; for (let i = 1; i < n; i++) { const g = new Runde(false, { name: 'Gast ' + i, marke: 'm' + i, general: TYPEN[i] }, (_, x) => { if (!zu.has(i)) schick(wirt, i, x); }, (w, d) => log.push([i, w, d])); gaeste.push(g); }
  const lauf = (schritte, je) => { for (let i = 0; i < schritte; i++) { zeit++; while (post.length && post[0][0] <= zeit) { const [, r, an, t] = post.shift(); r.empfangen(an, JSON.parse(t)); } if (je) je(i); wirt.lauf(1 / 60); gaeste.forEach((g, j) => { if (!zu.has(j + 1)) g.lauf(1 / 60); }); } };
  const hallo = i => gaeste[i - 1].senden(0, { a: 'hallo', v: FASSUNG, name: gaeste[i - 1].name, marke: 'm' + i, general: gaeste[i - 1].general });
  gaeste.forEach((_, i) => hallo(i + 1)); lauf(10); return { wirt, gaeste, lauf, zu, log, hallo, bytes: () => bytes, leeren: () => { bytes = 0; } };
}
function spielen(r, rnd) { // zufällige, auch unsinnige Befehle
  const s = r.spiel; if (!s) return; const mein = s.gebiete.filter(g => g.besitzer === r.ich), w = rnd(); if (!mein.length) return; const g = mein[Math.floor(rnd() * mein.length)], n = g.nachbarn[Math.floor(rnd() * g.nachbarn.length)].zu;
  r.befehl(w < 0.6 ? ['route', g.id, n, rnd() < 0.5 ? 1 : 0.5] : w < 0.7 ? ['ende', g.id] : w < 0.8 ? ['bau', g.id, ['kaserne', 'burg', 'turm'][Math.floor(rnd() * 3)]] : w < 0.88 ? ['einsatz', 'bomben', n] : w < 0.93 ? ['einsatz', 'hilfe', g.id] : w < 0.97 ? ['general'] : ['halt', rnd() < 0.5 ? g.id : -1]);
}
const gleich = (a, b) => { while (b.takt < a.takt && b.takt < b.bis) b.schritt(); assert.equal(b.takt, a.takt); assert.equal(b.spiel.pruefsumme(), a.spiel.pruefsumme()); };

test('Große Karten: zusammenhängend und gerecht verteilt', () => {
  for (const n of [2, 3, 4]) for (let nr = 1; nr <= 15; nr++) {
    const s = new R.Spiel(nr, R.duellPlan(Array(n).fill('ziegel'))); assert.equal(s.gebiete.length, R.DUELL[n]); assert.ok(s.gebiete.length >= 30, 'deutlich größer als die 17 im Feldzug');
    const da = new Set([0]), q = [0]; while (q.length) for (const x of s.gebiete[q.pop()].nachbarn) if (!da.has(x.zu)) { da.add(x.zu); q.push(x.zu); } assert.equal(da.size, s.gebiete.length);
    for (const g of s.gebiete) { assert.ok(R.drin(g, g.form), `${n}/${nr}: Gebäude liegt im Gebiet`); assert.ok(g.plaetze.length > 2, 'Platz für Figuren'); }
    const macht = s.armeen.map(w => s.macht(w)); assert.ok(macht.every(m => m === macht[0]), 'gleich stark: ' + macht); assert.ok(s.armeen.every(w => s.gebiete.filter(g => g.besitzer === w).length === 3));
    const o = s.starts.map(i => s.gebiete[i]); assert.ok(o.every((a, i) => o.every((b, j) => i === j || Math.hypot(a.x - b.x, a.y - b.y) > 450)), 'Abstand der Starts');
  }
});
test('Alle Handys rechnen dasselbe, 2 bis 4 Spieler', () => {
  for (const n of [2, 3, 4]) {
    const e = netz(n), rnd = R.zufall(n); assert.equal(e.wirt.spieler.length, n); assert.ok(e.wirt.start(n * 7)); e.lauf(20); assert.ok(e.gaeste.every(g => g.spiel)); e.leeren(); e.lauf(60 * 60, i => { if (i % 25 === 0) [e.wirt, ...e.gaeste].forEach(r => spielen(r, rnd)); });
    assert.ok(e.wirt.takt > 1700); e.gaeste.forEach(g => { assert.ok(e.wirt.takt - g.takt < 20, 'hinkt nicht hinterher'); assert.equal(g.abweichungen, undefined); }); e.wirt.buendeln(); e.lauf(8, () => { e.wirt.pausen.add(1); }); e.gaeste.forEach(g => gleich(e.wirt, g));
    assert.ok(e.bytes() / 60 / (n - 1) < 4000, 'passt durch Bluetooth: ' + Math.round(e.bytes() / 60 / (n - 1)) + ' Zeichen je Sekunde und Gast');
  }
});
test('Weicht ein Handy ab, holt es sich den Stand neu', () => {
  const e = netz(2), rnd = R.zufall(5); e.wirt.start(3); e.lauf(200, i => { if (i % 25 === 0) spielen(e.wirt, rnd); }); e.gaeste[0].spiel.gebiete[0].zahl += 5; e.lauf(300); assert.equal(e.gaeste[0].abweichungen, 1); assert.equal(e.gaeste[0].holt, false); e.lauf(8, () => e.wirt.pausen.add(1)); gleich(e.wirt, e.gaeste[0]);
});
test('Verbindung weg: Spiel wartet, Rückkehrer macht weiter, sonst geht es ohne ihn', () => {
  const e = netz(3); e.wirt.start(4); e.lauf(100); e.zu.add(1); e.wirt.getrennt(1); const t = e.wirt.takt; e.lauf(60); assert.equal(e.wirt.takt, t, 'wartet'); assert.deepEqual(e.wirt.fehlt().map(s => s.name), ['Gast 1']); assert.equal(e.gaeste[1].fehlt().length, 1, 'die anderen wissen es');
  e.zu.delete(1); e.hallo(1); e.lauf(60); assert.ok(e.wirt.takt > t); assert.equal(e.gaeste[0].ich, 2); assert.equal(e.gaeste[0].abweichungen, undefined);
  e.zu.add(2); e.wirt.getrennt(2); e.lauf(10); e.wirt.ohne(3); e.lauf(60); assert.ok(!e.wirt.spiel.lebt(3)); assert.ok(e.wirt.laeuft); e.zu.delete(2); e.hallo(2); e.lauf(10); assert.ok(e.log.some(l => l[0] === 2 && l[1] === 'nein'), 'zu spät zurück');
  e.gaeste[0].verlassen(); e.lauf(20); assert.equal(e.wirt.spiel.sieger, 1, 'der Letzte gewinnt');
});
test('Pause gilt für alle, bis jeder weiterspielt', () => {
  const e = netz(3); e.wirt.start(4); e.lauf(60); e.gaeste[0].pause(true); e.wirt.pause(true); e.lauf(20); const t = e.wirt.takt; e.lauf(60); assert.equal(e.wirt.takt, t); assert.deepEqual([...e.gaeste[1].pausen].sort(), [1, 2]); e.wirt.pause(false); e.lauf(60); assert.equal(e.wirt.takt, t); e.gaeste[0].pause(false); e.lauf(60); assert.ok(e.wirt.takt > t); assert.ok(e.gaeste[1].takt > t);
});
test('Raum: höchstens vier, gleiche Fassung, kein Einstieg mitten im Spiel, Revanche', () => {
  const e = netz(5); assert.equal(e.wirt.spieler.length, 4); assert.ok(e.log.some(l => l[0] === 4 && l[1] === 'nein' && l[2] === 'voll'));
  const f = netz(2), nein = []; const g = new Runde(true, { name: 'x', marke: 'a' }, (an, x) => nein.push(x.grund), () => {}); g.empfangen(9, { a: 'hallo', v: 99, name: 'Alt' }); assert.deepEqual(nein, ['fassung']); assert.equal(g.start(1), false, 'nicht allein');
  f.gaeste[0].generalWaehlen('wolke'); f.lauf(10); assert.equal(f.wirt.spieler[1].general, 'wolke'); f.wirt.start(1); f.lauf(20); assert.equal(f.gaeste[0].spiel.kopf[2].general, 'wolke'); f.wirt.zumRaum(); f.lauf(10); assert.equal(f.gaeste[0].phase, 'raum'); f.wirt.start(2); f.lauf(20); assert.equal(f.gaeste[0].spiel.nr, 2); f.wirt.verlassen(); f.lauf(10); assert.ok(f.log.some(l => l[1] === 'schluss'));
});
test('Unsinn von außen richtet nichts an', () => {
  const e = netz(2); e.wirt.start(1); e.lauf(20); const vor = JSON.stringify(e.wirt.spiel.gebiete);
  for (const b of [null, 5, [], ['route'], ['route', -1, 2, 1], ['route', 0, 1, 99], ['route', '0', 1, 1], ['bau', 0, '__proto__'], ['bau', 1e9, 'burg'], ['einsatz', 'atom', 1], ['ende', 'x'], ['general', 1, 2], ['constructor']]) e.wirt.empfangen(1, { a: 'b', b });
  for (const n of [null, 'x', 7, {}, { a: 'b' }, { a: 'stand', s: null }, { a: 'schluss' }]) e.wirt.empfangen(1, n); e.wirt.schritt(); assert.equal(JSON.parse(vor).length, e.wirt.spiel.gebiete.length); assert.equal(e.wirt.phase, 'spiel');
  const fremd = e.wirt.spiel.gebiete.find(g => g.besitzer === 1), n = fremd.nachbarn[0].zu; assert.equal(e.wirt.spiel.ausfuehren(2, ['route', fremd.id, n, 1]), false, 'fremde Truppen gehorchen nicht');
  const r = new Runde(true, { name: '<b>\u0000sehrlangername1234567', marke: 'z', general: '__proto__' }, () => {}, () => {}); assert.equal(r.name.length, 14); assert.equal(r.general, 'ziegel');
});
test('Kein General und kein Platz ist im Mehrspieler bevorzugt', () => {
  const s = new R.Spiel(9, R.duellPlan(['ziegel', 'galopp', 'wolke', 'kette'])); assert.ok(s.kopf[2].plus.tempo === 12 && s.kopf[1].plus.tempo === 0); s.kopf.forEach(k => { k.ruhe = 0; });
  for (const w of [1, 2, 3, 4]) assert.ok(s.faehigkeit(w), 'Fähigkeit ' + w); assert.ok(s.kopf[1].wall > 0 && s.kopf[2].sturm > 0 && !s.kopf[2].wall); assert.ok(s.einsaetze.every(e => e.wem === 3 && s.gebiete[e.ziel].besitzer !== 3)); assert.ok(s.truppen.every(t => t.wem === 4));
  const t = new R.Spiel(9, R.duellPlan(Array(4).fill('schraube')), { start: 40, abwehr: 40 }); assert.ok(t.kopf.every(k => !k.plus.start && !k.plus.abwehr), 'Werkstatt zählt nicht'); for (const w of [1, 2, 3, 4]) assert.equal(t.bauPreis('burg', w), 10);
});
