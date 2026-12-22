// Einfache Computerspieler spielen für den Menschen. Zeigt, wie schwer die Stufen sind und wie lange sie dauern.
// Aufruf: node tests/balance.js [Karten je Stufe]
const R = require('../app/src/main/assets/engine.js');
function spiele(nr, stufe, pause, pech) {
  const s = new R.Spiel(nr, R.plan(stufe, pech)); let d = 2;
  while (!s.sieger && s.zeit < 420) { s.schritt(R.SCHRITT); s.ereignisse.length = 0; if ((d -= R.SCHRITT) <= 0) { d = pause; s.kiZug(1, 1.15); if (s.zeit % 3 < 1.5) s.kiEingriff(1); } }
  return { sieg: s.sieger === 1, zeit: s.zeit };
}
const je = +(process.argv[2] || 12);
for (const stufe of [1, 2, 4, 6, 8, 11, 14, 18, 24, 30, 36, 60]) {
  const z = [['geübt', 2, 0], ['gemütlich', 4, 0], ['Anfänger', 7, 0], ['Anfänger nach 3 Niederlagen', 7, 3]].map(([name, p, pech]) => {
    const l = []; for (let i = 0; i < je; i++) l.push(spiele(stufe * 40 + i, stufe, p, pech)); const t = l.map(x => x.zeit).sort((a, b) => a - b);
    return `${name} ${Math.round(l.filter(x => x.sieg).length / je * 100)} % (${Math.round(t[t.length >> 1])} s)`;
  });
  console.log(`Stufe ${stufe}, ${R.plan(stufe).gross} Gebiete: ${z.join(' | ')}`);
}
