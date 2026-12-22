// Gezeichnete Figuren und Gebäude. Alle Maße in Welteinheiten, Nullpunkt = Boden unter der Figur.
(function (root) {
  'use strict';
  // 0 niemand, 1 und 2 die beiden Seiten; wer Rot und wer Blau ist, stellt das Menü ein
  const ROT = { f: '#e8402f', d: '#94190f', h: '#ff9a83', land: '#e4644f' }, BLAU = { f: '#2f74ea', d: '#123b8c', h: '#97c0ff', land: '#4f8be6' };
  const F = [{ f: '#a8a47c', d: '#66633f', h: '#d9d6b4', land: '#c4bd8b' }, ROT, BLAU];
  const farbe = rot => { F[1] = rot ? ROT : BLAU; F[2] = rot ? BLAU : ROT; };
  const RAND = '#1b1a22';

  function form(g, fuell, pfad, rand) { g.beginPath(); pfad(g); if (fuell) { g.fillStyle = fuell; g.fill(); } if (rand) { g.lineWidth = rand; g.strokeStyle = RAND; g.lineJoin = g.lineCap = 'round'; g.stroke(); } }
  const eck = (...p) => g => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  const oval = (x, y, a, b, w) => g => g.ellipse(x, y, a, b === undefined ? a : b, w || 0, 0, 7);
  const kasten = (x, y, b, h, r) => g => g.roundRect(x, y, b, h, r || 0);
  function glied(g, farbe, breit, ...p) { // Arm oder Bein mit Umriss
    const zug = () => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    g.lineCap = g.lineJoin = 'round'; g.strokeStyle = RAND; g.lineWidth = breit + 4; zug(); g.strokeStyle = farbe; g.lineWidth = breit; zug();
  }

  const FIGUREN = {
    soldat: { b: 80, h: 84, y: 74, malen(g, c, s) {
      const k = s * 9;
      form(g, c.d, oval(0, 0, 17, 6), 2);
      glied(g, c.d, 7, -1, -22, -k * 0.6, -11, -k, -2); glied(g, c.f, 7, 1, -22, k * 0.7, -11, k, -2);
      form(g, c.f, kasten(-9, -45, 18, 26, 7), 2.5); form(g, c.d, kasten(-15, -43, 7, 18, 3), 2); // Rumpf und Rucksack
      form(g, c.h, kasten(-5, -42, 5, 15, 3));
      glied(g, '#3a3a44', 4, -8, -26, 24, -40); glied(g, c.f, 6, 2, -39, 9, -30, 15, -35);
      form(g, '#f0c49a', oval(2, -53, 8), 2.5);
      form(g, c.f, g => { g.moveTo(-10, -54); g.bezierCurveTo(-10, -70, 13, -70, 13, -54); g.lineTo(17, -52); g.lineTo(-11, -52); g.closePath(); }, 2.5);
      form(g, c.h, oval(-1, -62, 4, 2.4, -0.4));
    } },
    reiter: { b: 120, h: 112, y: 98, malen(g, c, s) {
      const holz = '#b9793f', dunkel = '#7c4b22';
      form(g, c.d, oval(0, 0, 32, 7), 2);
      [[-18, -1], [15, 1]].forEach(([x, v]) => glied(g, dunkel, 6, x, -24, x + v * s * 11, -3));
      [[-14, 1], [19, -1]].forEach(([x, v]) => glied(g, holz, 6, x, -24, x + v * s * 11, -3));
      form(g, dunkel, g => { g.moveTo(-24, -34); g.quadraticCurveTo(-42, -32, -38, -12); g.quadraticCurveTo(-30, -20, -24, -24); }, 2.5);
      form(g, holz, kasten(-26, -40, 52, 20, 10), 2.5);
      form(g, holz, eck(14, -34, 26, -64, 36, -66, 48, -50, 43, -45, 34, -50, 28, -26), 2.5);
      form(g, dunkel, eck(12, -36, 22, -66, 28, -66, 20, -36), 2); form(g, RAND, oval(35, -58, 2));
      form(g, c.f, kasten(-10, -43, 18, 14, 4), 2);
      glied(g, c.f, 7, -1, -44, 5, -30);
      form(g, c.f, kasten(-9, -68, 17, 27, 7), 2.5); form(g, c.h, kasten(-5, -65, 5, 14, 3));
      glied(g, '#d8dbe0', 4, 12, -56, 34, -86); glied(g, c.f, 6, 3, -60, 13, -56);
      form(g, '#f0c49a', oval(1, -76, 8), 2.5);
      form(g, c.f, eck(-11, -78, -8, -91, 10, -91, 13, -78), 2.5); form(g, c.h, oval(-2, -92, 5, 6), 2);
    } },
    panzer: { b: 160, h: 104, y: 88, malen(g, c, s) {
      form(g, '#33343d', kasten(-52, -26, 104, 28, 14), 3);
      for (let i = -2; i <= 2; i++) { form(g, '#8b8d98', oval(i * 20, -12, 8), 2); form(g, '#33343d', oval(i * 20 + Math.cos(s * 3) * 4, -12 + Math.sin(s * 3) * 4, 2)); }
      form(g, c.f, eck(-50, -26, -42, -44, 40, -44, 54, -26), 3); form(g, c.h, eck(-38, -41, 34, -41, 38, -36, -41, -36));
      glied(g, c.d, 9, 18, -56, 66, -61); form(g, c.d, kasten(60, -68, 12, 14, 3), 2.5);
      form(g, c.f, g => { g.moveTo(-28, -44); g.bezierCurveTo(-28, -76, 24, -76, 26, -44); g.closePath(); }, 3);
      form(g, c.h, oval(-8, -61, 11, 4, -0.2)); form(g, c.d, kasten(-14, -76, 18, 8, 4), 2.5);
      form(g, '#fff', stern(0, -53, 8));
    } },
    dino: { b: 180, h: 150, y: 134, malen(g, c, s) {
      const f = '#5db04a', d = '#2e6b2a', h = '#bfe58a';
      form(g, '#0003', oval(0, 0, 44, 9));
      glied(g, d, 15, -8, -38, -12 - s * 13, -18, -4 - s * 13, -4);
      form(g, f, g => { g.moveTo(-76, -34 + s * 6); g.quadraticCurveTo(-44, -36, -30, -62); g.quadraticCurveTo(-10, -84, 12, -84); g.lineTo(20, -36); g.quadraticCurveTo(-8, -18, -34, -32); g.quadraticCurveTo(-54, -24, -76, -34 + s * 6); }, 3.5);
      form(g, h, g => { g.moveTo(18, -74); g.quadraticCurveTo(22, -40, 0, -30); g.quadraticCurveTo(10, -50, 10, -72); });
      glied(g, f, 16, 4, -38, 8 + s * 13, -18, 18 + s * 13, -4);
      for (const [x, y] of [[-34, -66], [-20, -82], [-4, -93]]) form(g, '#f3a93b', eck(x - 8, y + 9, x - 3, y - 9, x + 8, y + 4), 2.5);
      glied(g, d, 6, 18, -58, 30, -52, 34, -58);
      form(g, f, g => { g.moveTo(-2, -84); g.quadraticCurveTo(0, -122, 32, -120); g.lineTo(60, -110); g.quadraticCurveTo(68, -100, 60, -96); g.lineTo(26, -94); g.lineTo(22, -78); }, 3.5);
      form(g, f, eck(24, -92, 54, -86 + s * 3, 50, -78 + s * 3, 18, -80), 3);
      form(g, '#fff', eck(34, -95, 38, -88, 42, -95, 46, -88, 50, -95, 54, -89, 57, -95));
      form(g, '#fff', oval(27, -109, 6.5), 2.5); form(g, RAND, oval(29, -108, 2.8));
      form(g, '#d8dbe0', oval(-44, -78, 8, 6, s), 2.5); form(g, '#d8dbe0', oval(-34, -86, 8, 6, s), 2.5); glied(g, '#a9adb6', 4, -38, -80, -28, -66); // Aufziehschlüssel
    } },
    springer: { b: 110, h: 150, y: 134, malen(g, c, s) {
      for (const x of [-38, -13, 13, 38]) { g.beginPath(); g.moveTo(x, -92); g.lineTo(0, -42); g.strokeStyle = '#ffffffb0'; g.lineWidth = 2; g.stroke(); }
      form(g, '#fff', g => { g.moveTo(-44, -90); g.bezierCurveTo(-40, -138, 40, -138, 44, -90); g.quadraticCurveTo(33, -98, 22, -90); g.quadraticCurveTo(11, -98, 0, -90); g.quadraticCurveTo(-11, -98, -22, -90); g.quadraticCurveTo(-33, -98, -44, -90); }, 3);
      form(g, c.f, g => { g.moveTo(-22, -90); g.bezierCurveTo(-20, -124, -8, -126, 0, -126); g.bezierCurveTo(8, -126, 20, -124, 22, -90); g.quadraticCurveTo(11, -98, 0, -90); g.quadraticCurveTo(-11, -98, -22, -90); });
      g.translate(0, 4); FIGUREN.soldat.malen(g, c, 0.4);
    } },
    flieger: { b: 260, h: 230, y: 115, malen(g, c) { // von oben, fliegt nach rechts
      form(g, c.f, g => { g.moveTo(26, -10); g.lineTo(6, -100); g.quadraticCurveTo(-14, -106, -22, -96); g.lineTo(-22, 96); g.quadraticCurveTo(-14, 106, 6, 100); g.lineTo(26, 10); }, 4);
      form(g, c.h, eck(4, -92, 14, -40, 6, -40, -6, -92)); form(g, c.f, eck(-78, -36, -94, -36, -94, 36, -78, 36, -66, 6, -66, -6), 4);
      form(g, c.f, g => { g.moveTo(76, 0); g.bezierCurveTo(72, -20, 20, -18, -96, -6); g.lineTo(-96, 6); g.bezierCurveTo(20, 18, 72, 20, 76, 0); }, 4);
      form(g, '#bfe6ff', oval(28, 0, 17, 8), 3); form(g, '#d8dbe0', kasten(76, -26, 6, 52, 3), 2.5);
      form(g, '#fff', stern(-8, -62, 13)); form(g, '#fff', stern(-8, 62, 13));
    } }
  };
  function stern(x, y, r) { return g => { for (let i = 0; i < 10; i++) { const w = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(w) * q, y + Math.sin(w) * q); } g.closePath(); }; }

  // ---------- Gebäude aus Bauklötzen ----------
  const STEIN = '#f1e4c3', STEIN2 = '#cdb98b', HOLZ = '#c98a4b';
  function haus(g, c, x, y, b, h) {
    form(g, STEIN, kasten(x - b / 2, y - h, b, h, 3), 3); form(g, STEIN2, kasten(x + b * 0.18, y - h + 1, b * 0.3, h - 2, 2));
    form(g, c.f, eck(x - b * 0.66, y - h + 2, x, y - h - b * 0.62, x + b * 0.66, y - h + 2), 3); form(g, c.h, eck(x - b * 0.46, y - h - 3, x, y - h - b * 0.5, x + 4, y - h - b * 0.44, x - b * 0.3, y - h - 3));
    form(g, '#5a3a20', kasten(x - b * 0.14, y - h * 0.55, b * 0.26, h * 0.55, 3), 2);
  }
  function fahne(g, c, x, y, h) { glied(g, '#e9e4d6', 3, x, y, x, y - h); form(g, c.f, g => { g.moveTo(x, y - h); g.quadraticCurveTo(x + 12, y - h - 6, x + 24, y - h + 2); g.quadraticCurveTo(x + 16, y - h + 10, x + 24, y - h + 17); g.quadraticCurveTo(x + 12, y - h + 11, x, y - h + 17); g.closePath(); }, 2.5); }
  const HAEUSER = {
    stadt(g, c) { haus(g, c, -24, -6, 34, 28); haus(g, c, 25, -2, 32, 24); haus(g, c, 1, 8, 40, 38); },
    kaserne(g, c) {
      fahne(g, c, -44, -26, 54);
      form(g, STEIN, kasten(-52, -34, 104, 42, 4), 3); form(g, STEIN2, kasten(24, -33, 26, 40, 3));
      form(g, c.f, eck(-60, -32, -44, -62, 44, -62, 60, -32), 3); form(g, c.h, eck(-46, -37, -36, -57, -22, -57, -32, -37));
      form(g, '#5a3a20', kasten(-12, -20, 24, 28, 3), 2.5); for (const x of [-38, 34]) form(g, '#43545f', kasten(x - 7, -20, 15, 13, 2), 2.5);
      form(g, '#fff', stern(0, -46, 11), 2);
    },
    burg(g, c) {
      const turm = (x, y, b, h) => { form(g, '#b9bcc4', kasten(x - b / 2, y - h, b, h, 2), 3); form(g, '#8f939e', kasten(x + b * 0.16, y - h, b * 0.3, h - 2)); for (let i = 0; i < 3; i++) form(g, '#b9bcc4', kasten(x - b / 2 - 3 + i * (b - 3) / 2, y - h - 10, 9, 13, 1), 2.5); };
      turm(0, -10, 38, 66); fahne(g, c, 0, -84, 38);
      form(g, '#c9ccd3', kasten(-46, -34, 92, 42, 2), 3); for (let i = 0; i < 6; i++) form(g, '#c9ccd3', kasten(-46 + i * 16.4, -43, 10, 12, 1), 2.5);
      turm(-46, 10, 28, 56); turm(46, 10, 28, 56);
      form(g, c.f, g => { g.moveTo(-13, 8); g.lineTo(-13, -12); g.arc(0, -12, 13, Math.PI, 0); g.lineTo(13, 8); g.closePath(); }, 3); form(g, c.h, kasten(-3, -22, 5, 28, 2));
    },
    stall(g, c) {
      form(g, c.f, eck(-40, 8, -40, -30, -22, -58, 22, -58, 40, -30, 40, 8), 3); form(g, c.d, eck(-46, -28, -25, -64, 25, -64, 46, -28, 36, -26, 19, -55, -19, -55, -36, -26), 3);
      form(g, '#fff', kasten(-20, -26, 40, 34, 2), 3); form(g, HOLZ, kasten(-16, -22, 32, 30)); glied(g, '#fff', 3, -15, -21, 15, 7); glied(g, '#fff', 3, 15, -21, -15, 7);
      g.beginPath(); g.arc(0, -41, 8, 2.4, 7.0); g.lineWidth = 5; g.strokeStyle = '#ffd23f'; g.stroke();
      for (const x of [-64, 50]) { form(g, HOLZ, kasten(x, -16, 6, 24, 2), 2); form(g, HOLZ, kasten(x + 10, -16, 6, 24, 2), 2); form(g, HOLZ, kasten(x - 2, -9, 20, 5, 2), 2); }
    },
    werk(g, c) {
      for (const [x, h] of [[-36, 78], [-14, 66]]) { form(g, '#b7603f', kasten(x - 8, -h, 16, h - 20, 2), 3); form(g, '#fff', kasten(x - 8, -h + 8, 16, 7)); }
      form(g, STEIN, kasten(-52, -36, 104, 44, 2), 3); for (let i = 0; i < 3; i++) form(g, c.f, eck(-52 + i * 34.6, -34, -52 + i * 34.6, -56, -18 + i * 34.6, -34), 3);
      form(g, '#43545f', kasten(-10, -24, 48, 32, 2), 3); for (let i = 1; i < 4; i++) form(g, '#6d808c', kasten(-8, -25 + i * 8, 44, 3));
      form(g, '#ffd23f', g => { for (let i = 0; i < 16; i++) { const w = i / 16 * 6.283, r = i % 4 < 2 ? 15 : 10; g.lineTo(-32 + Math.cos(w) * r, -12 + Math.sin(w) * r); } g.closePath(); }, 2.5); form(g, STEIN, oval(-32, -12, 5), 2);
    },
    wild(g) {
      form(g, '#6a5a4c', g => { g.moveTo(-58, 10); g.lineTo(-28, -52); g.lineTo(-12, -60); g.lineTo(-4, -52); g.lineTo(8, -60); g.lineTo(20, -50); g.lineTo(58, 10); g.closePath(); }, 3.5);
      form(g, '#8a7766', eck(-50, 6, -26, -48, -14, -54, -24, 6)); form(g, '#ff7a2b', g => { g.moveTo(-22, -54); g.lineTo(20, -52); g.lineTo(14, -30); g.lineTo(6, -40); g.lineTo(0, -18); g.lineTo(-8, -40); g.lineTo(-15, -34); g.closePath(); }, 2.5);
      form(g, '#241c1c', g => { g.moveTo(-17, 10); g.bezierCurveTo(-17, -20, 19, -20, 19, 10); }, 3); form(g, '#ffd23f', oval(-4, -2, 3)); form(g, '#ffd23f', oval(7, -2, 3));
      glied(g, '#f3ecd8', 5, 34, 12, 54, 6); for (const [x, y] of [[33, 9], [33, 15], [55, 3], [56, 9]]) form(g, '#f3ecd8', oval(x, y, 3.5));
    }
  };
  function baum(g, x, y, gr, wild) {
    const f = wild ? ['#2f7a3a', '#1f5a2d'] : ['#4e9a4a', '#377a3b'];
    form(g, '#0002', oval(x, y, gr * 0.6, gr * 0.22)); form(g, '#8a5a2e', kasten(x - gr * 0.1, y - gr * 0.4, gr * 0.2, gr * 0.42, 1), 2);
    for (let i = 0; i < 3; i++) { const b = gr * (0.56 - i * 0.12), o = y - gr * (0.3 + i * 0.36); form(g, i % 2 ? f[0] : f[1], eck(x - b, o, x, o - gr * 0.58, x + b, o), 2.2); }
  }
  function pfad(punkte, zu) { const p = new Path2D(); punkte.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q.x, q.y)); if (zu) p.closePath(); return p; }
  const MEER = '#1d7391';
  function untergrund(g, pfade, kueste, rnd, k, anzahl) { // Meer, flaches Wasser und die dicke Kante der Pappinsel
    g.fillStyle = MEER; g.fillRect(-1000, -1000, 4000, 5000); g.lineJoin = g.lineCap = 'round';
    for (let i = 0; i < anzahl; i++) { const x = rnd() * 1400 - 200, y = rnd() * (anzahl > 200 ? 2500 : 2100) - 300 * (anzahl < 200), r = 14 + rnd() * 16; g.strokeStyle = '#ffffff1f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x - r / 2, y - 9, x, y); g.quadraticCurveTo(x + r / 2, y - 9, x + r, y); g.stroke(); }
    for (const [b, f] of [[104, '#2585a2'], [62, '#3fa0b6'], [26, '#8ed0d3']]) { g.strokeStyle = f; g.lineWidth = b * k; kueste.forEach(p => g.stroke(p)); }
    for (let t = 20 * k; t > 0; t -= 2) { g.save(); g.translate(0, t); g.fillStyle = g.strokeStyle = t > 16 * k ? '#0e4557' : '#8d6a3e'; g.lineWidth = 5; pfade.forEach(p => { g.fill(p); g.stroke(p); }); g.restore(); }
  }
  root.Bilder = { pfad, MEER, untergrund, F, farbe, FIGUREN, HAEUSER, baum, stern, form, oval };
})(this);
