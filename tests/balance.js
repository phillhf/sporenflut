// Ein einfacher Computerspieler spielt für den Menschen. Zeigt, ob Level gewinnbar sind und wie lange sie dauern.
const R = require('../app/src/main/assets/engine.js');
function spiele(nr, st, pause) {
  const s = new R.Spiel(nr, { start: st, wachstum: st, abwehr: st }); let d = 1;
  while (!s.sieger && s.zeit < 420) { s.schritt(R.SCHRITT); s.ereignisse.length = 0; if ((d -= R.SCHRITT) <= 0) { d = pause; s.kiZug(1, 1.15); } }
  return (s.sieger === 1 ? 'S' : s.sieger ? 'n' : '-') + Math.round(s.zeit);
}
const [von, bis] = [+(process.argv[2] || 1), +(process.argv[3] || 60)];
const zahl = { flott: 0, langsam: 0, ohne: 0 }, verloren = []; let geld = 0, st = 0, n = 0;
for (let nr = 1; nr <= bis; nr++) {
  while (st < R.MAXSTUFE && geld >= 3 * R.preis(st)) geld -= 3 * R.preis(st++); // Ausbau, den man sich bis hier leisten kann
  if (nr >= von) {
    const l = R.levelBauen(nr), a = spiele(nr, st, 1.2), b = spiele(nr, st, 2.5), c = spiele(nr, 0, 1.2); n++;
    zahl.flott += a[0] === 'S'; zahl.langsam += b[0] === 'S'; zahl.ohne += c[0] === 'S';
    if (a[0] !== 'S') verloren.push(nr);
    if (nr % 5 === 0) console.log(`L${nr} ${Object.keys(l.regeln).filter(r => l.regeln[r]).join('+') || '-'} ${l.gegnerArt.filter(Boolean)} Stufe ${st} | flott ${a} | gemütlich ${b} | ohne Ausbau ${c}`);
  }
  geld += R.lohn(nr);
}
console.log(`Level ${von}-${bis}: gewonnen flott ${zahl.flott}/${n}, gemütlich ${zahl.langsam}/${n}, ohne Ausbau ${zahl.ohne}/${n}; flott verloren: ${verloren}`);
