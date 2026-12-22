// Einfache Computerspieler spielen für den Menschen. Zeigt, wie schwer die Stufen sind und wie lange sie dauern.
// Aufruf: node tests/balance.js [Karten je Stufe]
const R = require('../app/src/main/assets/engine.js');
// Ausbau, den man sich bis zu dieser Stufe leisten kann, gleichmäßig verteilt
function ausbau(stufe) {
  const a = {}; let geld = 0; for (let s = 1; s < stufe; s++) geld += R.lohn(s, true);
  for (;;) { const w = Object.keys(R.WERKSTATT).filter(w => (a[w] || 0) < R.MAXSTUFE && (R.WERKSTATT[w].ab || 0) <= stufe).sort((x, y) => (a[x] || 0) - (a[y] || 0))[0]; if (!w || geld < R.preis(a[w] || 0)) return a; geld -= R.preis(a[w] || 0); a[w] = (a[w] || 0) + 1; }
}
function spiele(nr, stufe, pause, pech, mit) {
  const s = new R.Spiel(nr, R.plan(stufe, pech), mit ? ausbau(stufe) : null); let d = 2;
  while (!s.sieger && s.zeit < 420) { s.schritt(R.SCHRITT); s.ereignisse.length = 0; if ((d -= R.SCHRITT) <= 0) { d = pause; s.kiZug(1, 1.15); if (s.zeit % 3 < 1.5) s.kiEingriff(1); } }
  return { sieg: s.sieger === 1, zeit: s.zeit };
}
const je = +(process.argv[2] || 12);
for (const stufe of (process.argv[3] || '2,6,11,16,21,26,31,45,70').split(',').map(Number)) {
  const z = [['Anfänger ohne Ausbau', 7, 0, 0], ['Anfänger', 7, 0, 1], ['Anfänger nach 3 Niederlagen', 7, 3, 1], ['gemütlich ohne', 4, 0, 0], ['gemütlich', 4, 0, 1], ['geübt', 2, 0, 1]].map(([name, p, pech, mit]) => {
    const l = []; for (let i = 0; i < je; i++) l.push(spiele(stufe * 40 + i, stufe, p, pech, mit)); const t = l.map(x => x.zeit).sort((a, b) => a - b);
    return `${name} ${Math.round(l.filter(x => x.sieg).length / je * 100)} % (${Math.round(t[t.length >> 1])} s)`;
  });
  console.log(`Stufe ${stufe}, ${R.plan(stufe).gross} Gebiete, Ausbau ${Object.values(ausbau(stufe)).join('/')}: ${z.join(' | ')}`);
}
