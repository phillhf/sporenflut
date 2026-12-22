// Ein einfacher Computerspieler spielt für den Menschen. Zeigt, ob Level gewinnbar sind und wie lange sie dauern.
const R = require('../app/src/main/assets/engine.js');
function spiele(nr, st, pause) {
  const s = new R.Spiel(nr, { start: st, wachstum: st, abwehr: st }); let d = 1;
  while (!s.sieger && s.zeit < 420) { s.schritt(R.SCHRITT); s.ereignisse.length = 0; if ((d -= R.SCHRITT) <= 0) { d = pause; s.kiZug(1, 1.15); } }
  return (s.sieger === 1 ? 'S' : s.sieger ? 'n' : '-') + Math.round(s.zeit);
}
for (const nr of [1,2,3,4,5,6,7,8,9,10,12,14,16,18,20,23,26,30,35,40,45,50,60,80]) {
  // Ausbau, den man sich bis dahin ungefähr leisten kann
  let geld = 0, st = 0; for (let i = 1; i < nr; i++) geld += R.lohn(i);
  while (st < R.MAXSTUFE && geld >= 3 * R.preis(st)) geld -= 3 * R.preis(st++);
  const l = R.levelBauen(nr);
  console.log(`L${nr} Kolonien ${l.knoten.length} Gegner ${l.gegner} Stufe ${st} | flott ${spiele(nr, st, 1.2)} | gemütlich ${spiele(nr, st, 2.5)} | ohne Ausbau ${spiele(nr, 0, 1.2)}`);
}
