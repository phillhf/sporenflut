// Ein einfacher Computerspieler spielt für den Menschen. Zeigt, ob Karten gewinnbar sind und wie lange sie dauern.
const R = require('../app/src/main/assets/engine.js');
function spiele(nr, pause, eingriff) {
  const s = new R.Spiel(nr); let d = 1, wende = false;
  while (!s.sieger && s.zeit < 480) {
    s.schritt(R.SCHRITT); s.ereignisse.length = 0;
    if (s.macht(1) < s.macht(2) * 0.6) wende = true;
    if ((d -= R.SCHRITT) <= 0) { d = pause; s.kiZug(1, 1.15); if (eingriff) s.kiEingriff(1); }
  }
  return { sieg: s.sieger === 1, offen: !s.sieger, zeit: s.zeit, wende };
}
const bis = +(process.argv[2] || 24);
for (const [name, p, e] of [['flott', 1.2, true], ['flott ohne Eingreifen', 1.2, false], ['gemütlich', 2.6, true], ['gemütlich ohne Eingreifen', 2.6, false], ['langsam', 4.5, true]]) {
  const l = []; for (let nr = 1; nr <= bis; nr++) l.push(spiele(nr, p, e));
  const z = l.filter(x => !x.offen).map(x => x.zeit).sort((a, b) => a - b), w = l.filter(x => x.wende);
  console.log(`${name}: ${l.filter(x => x.sieg).length}/${bis} gewonnen, ${l.filter(x => x.offen).length} offen, Dauer Mitte ${Math.round(z[z.length >> 1])} s, längste ${Math.round(z[z.length - 1])} s, nach Rückstand noch gewonnen ${w.filter(x => x.sieg).length}/${w.length}`);
}
