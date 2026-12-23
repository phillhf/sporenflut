// Gezeichnete Figuren und Gebäude. Alle Maße in Welteinheiten, Nullpunkt = Boden unter der Figur.
(function (root) {
  'use strict';
  // 0 niemand, 1 und 2 die beiden Seiten; wer Rot und wer Blau ist, stellt das Menü ein
  const ROT = { f: '#e8402f', d: '#94190f', h: '#ff9a83', land: '#e4644f' }, BLAU = { f: '#2f74ea', d: '#123b8c', h: '#97c0ff', land: '#4f8be6' };
  const GRUEN = { f: '#1f9e57', d: '#0d5a2f', h: '#8fe3b0', land: '#3fbf78' }, GELB = { f: '#e0a100', d: '#7d5600', h: '#ffe27a', land: '#f5c82e' }; // dritte und vierte Armee
  const F = [{ f: '#a8a47c', d: '#66633f', h: '#d9d6b4', land: '#c4bd8b' }, ROT, BLAU, GRUEN, GELB];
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
    soldat: { b: 80, h: 84, y: 74, malen(g, c, s, eigen, look) {
      const k = s * 9; if (LOOKS[look]) return LOOKS[look](g, c, k);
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
    dino: { b: 180, h: 150, y: 134, malen(g, c, s, eigen) {
      const f = eigen ? c.f : '#5db04a', d = eigen ? c.d : '#2e6b2a', h = eigen ? c.h : '#bfe58a';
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
    rex: { b: 290, h: 240, y: 218, malen(g, c, s) { g.scale(1.6, 1.6); FIGUREN.dino.malen(g, c, s, true); form(g, '#ffd23f', eck(6, -118, 2, -136, 13, -127, 20, -140, 28, -127, 39, -134, 36, -117), 2.5); } },
    robo: { b: 230, h: 260, y: 244, malen(g, c, s) {
      const b = '#b9bcc4', d = '#7d818d'; form(g, '#0003', oval(0, 0, 66, 13));
      for (const [x, v] of [[-26, 1], [26, -1]]) { const h = Math.max(0, s * v) * 12; form(g, d, kasten(x - 11, -72, 22, 52 - h, 5), 3.5); form(g, c.d, kasten(x - 22, -26 - h, 42, 26, 7), 3.5); }
      for (const [x, v] of [[-68, -1], [68, 1]]) { const y = -128 + s * v * 9; glied(g, d, 15, x * 0.8, -150, x * 1.12, y, x * 1.1, y + 30); form(g, c.f, oval(x * 1.1, y + 40, 18), 3.5); form(g, c.h, oval(x * 1.1 - 5, y + 34, 5)); }
      form(g, c.f, kasten(-54, -172, 108, 106, 14), 4); form(g, c.h, kasten(-44, -162, 12, 84, 6)); form(g, b, kasten(-26, -148, 54, 46, 7), 3.5);
      form(g, '#1b1a22', oval(1, -125, 16)); glied(g, '#ffd23f', 4, 1, -125, 1 + Math.cos(s * 2 - 1.5) * 11, -125 + Math.sin(s * 2 - 1.5) * 11); for (const x of [-20, 1, 22]) form(g, '#ffd23f', oval(x, -86, 6), 2.5);
      form(g, d, kasten(-16, -184, 32, 14, 3), 3); form(g, b, kasten(-42, -234, 84, 54, 11), 4); form(g, '#1b1a22', kasten(-34, -222, 68, 21, 9)); for (const x of [-17, 17]) { form(g, '#ff5a36', oval(x, -211, 8)); form(g, '#ffd9a0', oval(x - 2, -213, 3)); }
      for (let i = -2; i < 3; i++) form(g, '#fff', kasten(i * 12 - 5, -194, 10, 9, 1), 2); for (const x of [-46, 46]) form(g, c.d, kasten(x - 6, -218, 12, 22, 4), 3);
    } },
    laster: { b: 150, h: 104, y: 88, malen(g, c, s) {
      form(g, '#0003', oval(0, 0, 58, 9)); form(g, '#4a4d58', kasten(-54, -22, 108, 11, 3), 3); form(g, '#d9b36a', kasten(-52, -66, 68, 46, 5), 3.5); form(g, '#b98d45', kasten(-52, -36, 68, 6)); form(g, '#fff', stern(-18, -48, 12), 2);
      form(g, c.f, g => { g.moveTo(18, -20); g.lineTo(18, -60); g.lineTo(38, -60); g.lineTo(50, -40); g.lineTo(56, -38); g.lineTo(56, -20); g.closePath(); }, 3.5); form(g, '#bfe6ff', eck(26, -54, 35, -54, 44, -40, 26, -40), 2.5);
      for (const x of [-34, -8, 38]) { form(g, '#33343d', oval(x, -12, 12), 3); form(g, '#d8dbe0', oval(x, -12, 5)); form(g, '#33343d', oval(x + Math.cos(s * 3) * 3, -12 + Math.sin(s * 3) * 3, 1.6)); }
    } },
    springer: { b: 110, h: 150, y: 134, malen(g, c, s, eigen, look) {
      for (const x of [-38, -13, 13, 38]) { g.beginPath(); g.moveTo(x, -92); g.lineTo(0, -42); g.strokeStyle = '#ffffffb0'; g.lineWidth = 2; g.stroke(); }
      form(g, '#fff', g => { g.moveTo(-44, -90); g.bezierCurveTo(-40, -138, 40, -138, 44, -90); g.quadraticCurveTo(33, -98, 22, -90); g.quadraticCurveTo(11, -98, 0, -90); g.quadraticCurveTo(-11, -98, -22, -90); g.quadraticCurveTo(-33, -98, -44, -90); }, 3);
      form(g, c.f, g => { g.moveTo(-22, -90); g.bezierCurveTo(-20, -124, -8, -126, 0, -126); g.bezierCurveTo(8, -126, 20, -124, 22, -90); g.quadraticCurveTo(11, -98, 0, -90); g.quadraticCurveTo(-11, -98, -22, -90); });
      g.translate(0, 4); FIGUREN.soldat.malen(g, c, 0.4, eigen, look);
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

  // ---------- Aussehen der eigenen Armee ----------
  function leib(g, c, k, bein, haut) { // Beine, Rumpf und Kopf, die alle Looks teilen; die Armeefarbe bleibt immer gut zu sehen
    form(g, c.d, oval(0, 0, 17, 6), 2); glied(g, bein || c.d, 7, -1, -22, -k * 0.6, -11, -k, -2); glied(g, bein || c.f, 7, 1, -22, k * 0.7, -11, k, -2);
    form(g, c.f, kasten(-9, -45, 18, 26, 7), 2.5); form(g, c.h, kasten(-5, -42, 5, 15, 3)); if (haut) form(g, haut, oval(2, -53, 8), 2.5);
  }
  const LOOKS = {
    ritter(g, c, k) {
      leib(g, c, k, '#9aa0ad'); glied(g, '#e3e6ec', 4, 14, -34, 27, -62); glied(g, '#8a5a2e', 5, 10, -31, 18, -35); glied(g, c.f, 6, 2, -39, 9, -30, 14, -33);
      form(g, '#b9bfca', kasten(-8, -65, 19, 21, 6), 2.5); form(g, RAND, kasten(0, -57, 11, 4, 1)); form(g, c.h, g => { g.moveTo(1, -65); g.quadraticCurveTo(-4, -80, -17, -72); g.quadraticCurveTo(-10, -69, -7, -62); }, 2.2);
      form(g, c.f, g => { g.moveTo(-17, -40); g.lineTo(0, -40); g.quadraticCurveTo(1, -24, -8, -17); g.quadraticCurveTo(-18, -24, -17, -40); }, 2.5); form(g, '#fff', kasten(-10, -37, 3, 14)); form(g, '#fff', kasten(-14, -33, 11, 3));
    },
    piraten(g, c, k) {
      leib(g, c, k, '#5b3b26', '#f0c49a'); for (const y of [-38, -31, -24]) form(g, '#fff', kasten(-8, y, 16, 3)); glied(g, '#e3e6ec', 4, 15, -34, 27, -46, 29, -60); glied(g, c.f, 6, 2, -39, 9, -30, 15, -34);
      form(g, RAND, oval(6, -54, 3)); glied(g, RAND, 0.1, -6, -58, 9, -52);
      form(g, '#2a2730', g => { g.moveTo(-15, -56); g.quadraticCurveTo(-13, -74, 2, -75); g.quadraticCurveTo(17, -74, 18, -56); g.quadraticCurveTo(2, -64, -15, -56); }, 2.5); form(g, '#fff', oval(2, -67, 3.6)); form(g, c.f, kasten(-9, -62, 21, 3.5));
    },
    roboter(g, c, k) {
      leib(g, c, k, '#8b909d'); form(g, '#d8dbe0', kasten(-3, -38, 11, 9, 2), 2); form(g, '#ffd23f', oval(2.5, -33.5, 2.4)); glied(g, '#8b909d', 6, 3, -38, 11, -30, 20, -34); glied(g, '#ff5a36', 3.5, 22, -35, 31, -38);
      glied(g, '#8b909d', 2, 1, -66, 1, -76); form(g, '#ff5a36', oval(1, -77, 3.4), 2); form(g, '#c3c7d0', kasten(-11, -67, 25, 20, 4), 2.5); form(g, RAND, kasten(-5, -62, 17, 8, 3)); for (const x of [0, 7]) form(g, '#6ff0ff', oval(x, -58, 2.6)); for (const x of [-3, 2, 7]) form(g, '#6d717d', kasten(x, -51, 3, 2.5));
    },
    astronaut(g, c, k) {
      form(g, '#cfd3dc', kasten(-17, -46, 10, 24, 4), 2.2); leib(g, c, k, '#eef0f5'); form(g, '#eef0f5', kasten(-9, -31, 18, 12, 5), 2.2); glied(g, '#eef0f5', 7, 2, -39, 10, -31, 17, -37); glied(g, '#4a4d58', 4, 18, -38, 28, -41);
      form(g, '#eef0f5', oval(1, -56, 13), 2.5); form(g, '#e8a51e', oval(5, -56, 8, 7), 2); form(g, '#fff3', oval(2, -59, 3, 2)); form(g, '#fff', oval(3, -59, 2.6, 1.6)); form(g, c.f, kasten(-10, -66, 7, 4, 2));
    }
  };
  // ---------- Generäle: Brustbild, etwa 80 Einheiten groß, Mitte = 0/0 ----------
  const HAUT = ['#f0c49a', '#c98d5e', '#8d5a3a'];
  function kopf(g, haut, c) { form(g, c.f, g => { g.moveTo(-34, 42); g.quadraticCurveTo(-32, 18, 0, 17); g.quadraticCurveTo(32, 18, 34, 42); g.closePath(); }, 3); form(g, haut, kasten(-7, 8, 14, 14, 5), 2.5); form(g, haut, oval(0, -4, 18, 19), 3); }
  const augen = (g, y) => { for (const x of [-7, 7]) form(g, RAND, oval(x, y, 2.6, 3.4)); };
  const mund = (g, y) => { g.beginPath(); g.arc(0, y, 6, 0.4, 2.74); g.lineWidth = 2.6; g.strokeStyle = RAND; g.stroke(); };
  const PORTRAIT = {
    ziegel(g, c) { kopf(g, HAUT[0], c); augen(g, -5); form(g, '#7a4c28', g => { g.moveTo(0, 2); g.quadraticCurveTo(-13, 1, -18, 10); g.quadraticCurveTo(-6, 13, 0, 7); g.quadraticCurveTo(6, 13, 18, 10); g.quadraticCurveTo(13, 1, 0, 2); }, 2.2); form(g, '#b9bcc4', kasten(-22, -30, 44, 17, 3), 3); for (const x of [-22, -5, 12]) form(g, '#b9bcc4', kasten(x, -39, 10, 11, 1), 2.5); form(g, '#ffd23f', stern(0, -21, 7), 2); },
    galopp(g, c) { form(g, c.h, g => { g.moveTo(6, -34); g.quadraticCurveTo(12, -58, 30, -46); g.quadraticCurveTo(22, -40, 16, -24); }, 2.5); kopf(g, HAUT[1], c); augen(g, -4); mund(g, 3); form(g, '#33343d', eck(-19, -14, -15, -40, 15, -40, 19, -14), 3); form(g, '#ffd23f', kasten(-19, -19, 38, 6, 2), 2.2); form(g, '#ffd23f', oval(0, -29, 5), 2.2); for (const x of [-26, 14]) form(g, '#ffd23f', kasten(x, 22, 12, 6, 3), 2); },
    schraube(g, c) { form(g, '#d9772b', oval(-16, 2, 9, 17), 2.5); form(g, '#d9772b', oval(16, 2, 9, 17), 2.5); kopf(g, HAUT[0], c); mund(g, 3); form(g, '#d9772b', g => { g.moveTo(-18, -6); g.quadraticCurveTo(-15, -26, 0, -25); g.quadraticCurveTo(16, -26, 18, -6); g.quadraticCurveTo(4, -16, -18, -6); }, 2.5); form(g, c.d, g => { g.moveTo(-20, -15); g.quadraticCurveTo(-18, -38, 0, -38); g.quadraticCurveTo(18, -38, 20, -15); g.closePath(); }, 3); form(g, c.d, kasten(-24, -18, 48, 6, 3), 2.5); for (const x of [-7, 7]) { form(g, '#bfe6ff', oval(x, -4, 6.5), 2.5); form(g, RAND, oval(x, -4, 2.4)); } glied(g, '#c3c7d0', 5, 22, 38, 30, 14); form(g, '#c3c7d0', oval(31, 11, 7), 2.5); form(g, c.f, oval(33, 8, 3)); },
    kette(g, c) { kopf(g, HAUT[2], c); augen(g, -4); glied(g, RAND, 0.1, -11, -11, -3, -9); glied(g, RAND, 0.1, 11, -11, 3, -9); mund(g, 4); form(g, '#4a4d58', g => { g.moveTo(-21, -8); g.quadraticCurveTo(-22, -37, 0, -37); g.quadraticCurveTo(22, -37, 21, -8); g.lineTo(15, -14); g.lineTo(-15, -14); g.closePath(); }, 3); for (const x of [-9, 0, 9]) glied(g, '#6d717d', 3, x, -34, x, -17); form(g, '#33343d', kasten(-25, -12, 9, 16, 4), 2.5); form(g, '#33343d', kasten(16, -12, 9, 16, 4), 2.5); form(g, '#ffd23f', stern(-18, 32, 6), 1.8); form(g, '#ffd23f', stern(18, 32, 6), 1.8); },
    kralle(g, c) { for (const [x, y] of [[-22, -20], [-14, -35], [2, -42], [18, -34]]) form(g, '#f3a93b', eck(x - 8, y + 9, x - 2, y - 9, x + 9, y + 6), 2.5); form(g, '#5db04a', g => { g.moveTo(-27, 22); g.quadraticCurveTo(-34, -36, 0, -37); g.quadraticCurveTo(34, -36, 27, 22); g.closePath(); }, 3); kopf(g, HAUT[1], c); augen(g, -2); mund(g, 4); form(g, '#5db04a', g => { g.moveTo(-20, -6); g.quadraticCurveTo(-18, -27, 0, -28); g.quadraticCurveTo(18, -27, 20, -6); g.quadraticCurveTo(0, -20, -20, -6); }, 2.5); for (const x of [-12, -4, 4, 12]) form(g, '#fff', eck(x - 4, -14 - Math.abs(x) * -0.25, x, -6, x + 4, -14 + Math.abs(x) * 0.25), 1.8); for (const x of [-13, 13]) { form(g, '#fff', oval(x, -27, 5), 2.2); form(g, RAND, oval(x + 1, -27, 2)); } },
    wolke(g, c) { kopf(g, HAUT[2], c); augen(g, -2); mund(g, 4); form(g, '#8a5a2e', g => { g.moveTo(-20, 12); g.quadraticCurveTo(-26, -34, 0, -34); g.quadraticCurveTo(26, -34, 20, 12); g.quadraticCurveTo(14, 6, 15, -8); g.quadraticCurveTo(0, -18, -15, -8); g.quadraticCurveTo(-14, 6, -20, 12); }, 3); for (const x of [-9, 9]) { form(g, '#d8dbe0', oval(x, -20, 9, 7.5), 2.5); form(g, '#7fd0f5', oval(x, -20, 6, 4.8)); form(g, '#fff', oval(x - 2, -22, 2, 1.4)); } form(g, '#fff', g => { g.moveTo(-20, 18); g.quadraticCurveTo(0, 30, 20, 18); g.lineTo(22, 26); g.quadraticCurveTo(0, 38, -22, 26); g.closePath(); }, 2.5); form(g, '#fff', eck(12, 27, 22, 26, 30, 44, 18, 44), 2.5); }
  };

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
    turm(g, c) {
      form(g, STEIN2, eck(-38, 10, -26, -34, 26, -34, 38, 10), 3); form(g, STEIN, eck(-30, 7, -20, -31, 2, -31, -2, 7)); for (const y of [-20, -5]) glied(g, '#a8925f', 2, -24, y, 24, y);
      form(g, c.d, kasten(-34, -44, 68, 14, 4), 3); glied(g, '#4a4d58', 13, 8, -62, 54, -80); form(g, '#33343d', oval(56, -81, 9), 3);
      form(g, c.f, g => { g.moveTo(-28, -44); g.bezierCurveTo(-28, -86, 28, -86, 28, -44); g.closePath(); }, 3.5); form(g, c.h, oval(-9, -65, 10, 4, -0.5)); form(g, '#fff', stern(2, -57, 9), 2);
    },
    wild(g) {
      form(g, '#6a5a4c', g => { g.moveTo(-58, 10); g.lineTo(-28, -52); g.lineTo(-12, -60); g.lineTo(-4, -52); g.lineTo(8, -60); g.lineTo(20, -50); g.lineTo(58, 10); g.closePath(); }, 3.5);
      form(g, '#8a7766', eck(-50, 6, -26, -48, -14, -54, -24, 6)); form(g, '#ff7a2b', g => { g.moveTo(-22, -54); g.lineTo(20, -52); g.lineTo(14, -30); g.lineTo(6, -40); g.lineTo(0, -18); g.lineTo(-8, -40); g.lineTo(-15, -34); g.closePath(); }, 2.5);
      form(g, '#241c1c', g => { g.moveTo(-17, 10); g.bezierCurveTo(-17, -20, 19, -20, 19, 10); }, 3); form(g, '#ffd23f', oval(-4, -2, 3)); form(g, '#ffd23f', oval(7, -2, 3));
      glied(g, '#f3ecd8', 5, 34, 12, 54, 6); for (const [x, y] of [[33, 9], [33, 15], [55, 3], [56, 9]]) form(g, '#f3ecd8', oval(x, y, 3.5));
    }
  };
  function mine(g, scharf, an) { // liegt am Boden; ausgelöst bleibt nur ein Loch
    if (!scharf) { form(g, '#0005', oval(0, 0, 20, 12)); form(g, '#0004', oval(0, 2, 12, 7)); return; }
    form(g, '#0003', oval(2, 6, 25, 12)); for (let i = 0; i < 6; i++) { const w = i * Math.PI / 3 + 0.3; glied(g, '#6b6f7b', 4, Math.cos(w) * 14, Math.sin(w) * 10, Math.cos(w) * 23, Math.sin(w) * 17); }
    form(g, '#4a4d58', oval(0, 0, 18, 14), 3); form(g, '#7d818d', oval(-5, -5, 6, 3, -0.4)); form(g, an ? '#ff5a36' : '#7a2015', oval(1, -2, 5.5), 2);
  }
  // Zeichen für die Missionsziele, etwa 36 Einheiten groß, Mitte = 0/0
  const ZEICHEN = {
    alles: g => form(g, RAND, stern(0, 0, 14)),
    haupt: g => { form(g, RAND, kasten(-11, -15, 4, 30, 1)); form(g, RAND, eck(-7, -15, 14, -8, -7, 0)); },
    halten: g => form(g, RAND, g => { g.moveTo(0, -15); g.lineTo(13, -10); g.quadraticCurveTo(14, 8, 0, 16); g.quadraticCurveTo(-14, 8, -13, -10); g.closePath(); }),
    konvoi: g => { form(g, RAND, kasten(-15, -9, 18, 15, 2)); form(g, RAND, eck(5, 6, 5, -5, 11, -5, 15, 1, 15, 6)); for (const x of [-8, 9]) { form(g, '#ffd23f', oval(x, 8, 6)); form(g, RAND, oval(x, 8, 4.4)); } },
    boss: g => { form(g, RAND, oval(0, -3, 13, 12)); form(g, RAND, kasten(-8, 4, 16, 11, 3)); for (const x of [-5, 5]) form(g, '#ffd23f', oval(x, -2, 3.8)); for (const x of [-3, 2]) form(g, '#ffd23f', kasten(x, 9, 1.8, 6)); }
  };
  // Landschaften: Boden, Wildnis, Meer, drei Uferfarben, Kante, Bewuchs
  const LAENDER = {
    wiese: { boden: '#c4bd8b', wild: '#7fa650', meer: '#1d7391', ufer: ['#2585a2', '#3fa0b6', '#8ed0d3'], kante: '#8d6a3e', baum: 'tanne' },
    wueste: { boden: '#e6c27a', wild: '#c9964a', meer: '#1f8a86', ufer: ['#2b9d95', '#53b5a6', '#b3dfc4'], kante: '#a8662f', baum: 'kaktus' },
    schnee: { boden: '#e3ebf0', wild: '#a9c6cf', meer: '#274f77', ufer: ['#34658f', '#5f93b8', '#c4e2ee'], kante: '#7d93a6', baum: 'schneetanne' },
    tropen: { boden: '#efdca0', wild: '#9aa83a', meer: '#0c8fb0', ufer: ['#17a4bf', '#3fc4cc', '#a6ecdc'], kante: '#c08c4a', baum: 'palme' },
    herbst: { boden: '#cfae78', wild: '#a3783a', meer: '#36606b', ufer: ['#437480', '#64929a', '#acc9c4'], kante: '#6b4a2c', baum: 'laub' },
    vulkan: { boden: '#8f8580', wild: '#6b4a45', meer: '#3a1c22', ufer: ['#6b2a1c', '#c9541d', '#ffb347'], kante: '#3b2b2b', baum: 'kahl' },
    zucker: { boden: '#f3cfd6', wild: '#a9d9b0', meer: '#6d5aa8', ufer: ['#8069ba', '#a58bd3', '#e4d2f5'], kante: '#8a5138', baum: 'lutscher' },
    mond: { boden: '#a9abbd', wild: '#7c8f9c', meer: '#1a1c38', ufer: ['#24274a', '#363a66', '#646a9c'], kante: '#4d4f66', baum: 'kristall' }
  };
  let landschaft = LAENDER.wiese;
  function land(name) { landschaft = LAENDER[name] || LAENDER.wiese; F[0].land = landschaft.boden; root.Bilder.MEER = landschaft.meer; root.Bilder.WILD = landschaft.wild; }
  const GEWAECHS = {
    kaktus(g, x, y, r) { const f = '#4f9a57'; glied(g, f, r * 0.26, x, y, x, y - r * 1.15); glied(g, f, r * 0.17, x, y - r * 0.4, x - r * 0.38, y - r * 0.45, x - r * 0.38, y - r * 0.8); glied(g, f, r * 0.17, x, y - r * 0.55, x + r * 0.36, y - r * 0.6, x + r * 0.36, y - r * 0.95); form(g, '#ff7aa2', oval(x, y - r * 1.27, r * 0.12), 1.5); },
    palme(g, x, y, r) { glied(g, '#a8713a', r * 0.17, x, y, x + r * 0.12, y - r * 0.6, x + r * 0.3, y - r); for (const [a, b] of [[-0.62, 0.12], [-0.42, -0.32], [0.12, -0.45], [0.62, -0.2], [0.6, 0.22]]) form(g, a < 0 ? '#2f8f4a' : '#46ad58', g => { const X = x + r * 0.3, Y = y - r; g.moveTo(X, Y); g.quadraticCurveTo(X + a * r * 0.5, Y + b * r - r * 0.28, X + a * r, Y + b * r); g.quadraticCurveTo(X + a * r * 0.5, Y + b * r * 0.5, X, Y); }, 2); },
    laub(g, x, y, r) { form(g, '#7a4c28', kasten(x - r * 0.1, y - r * 0.55, r * 0.2, r * 0.57, 1), 2); const f = ['#d9772b', '#c44a28', '#e0a52e'][Math.floor(x) % 3]; form(g, f, oval(x, y - r * 0.88, r * 0.46, r * 0.5), 2.2); form(g, '#ffffff40', oval(x - r * 0.14, y - r * 1.02, r * 0.17, r * 0.13)); },
    kahl(g, x, y, r) { const f = '#3a2a28'; glied(g, f, r * 0.14, x, y, x, y - r * 0.95); glied(g, f, r * 0.1, x, y - r * 0.45, x - r * 0.35, y - r * 0.85); glied(g, f, r * 0.1, x, y - r * 0.6, x + r * 0.32, y - r); form(g, '#ff8a3c', oval(x + r * 0.05, y, r * 0.16, r * 0.07)); },
    lutscher(g, x, y, r) { const f = ['#ff5a7d', '#4fb7e8', '#ffb52e'][Math.floor(x) % 3]; glied(g, '#fff', r * 0.11, x, y, x, y - r * 0.8); form(g, f, oval(x, y - r, r * 0.4), 2.2); g.beginPath(); for (let i = 0; i < 26; i++) g.lineTo(x + Math.cos(i * 0.5) * r * 0.0125 * i, y - r + Math.sin(i * 0.5) * r * 0.0125 * i); g.strokeStyle = '#fff'; g.lineWidth = r * 0.09; g.stroke(); },
    kristall(g, x, y, r) { form(g, '#7fd6e8', eck(x - r * 0.2, y, x - r * 0.26, y - r * 0.6, x, y - r, x + r * 0.2, y - r * 0.55, x + r * 0.15, y), 2.2); form(g, '#c9f3fa', eck(x - r * 0.12, y - r * 0.1, x - r * 0.16, y - r * 0.56, x - r * 0.02, y - r * 0.8, x - r * 0.02, y - r * 0.1)); form(g, '#a48be0', eck(x + r * 0.12, y, x + r * 0.14, y - r * 0.32, x + r * 0.3, y - r * 0.5, x + r * 0.4, y - r * 0.24, x + r * 0.34, y), 2); }
  };
  function baum(g, x, y, gr, wild) {
    const b = GEWAECHS[landschaft.baum], eis = landschaft.baum === 'schneetanne'; if (b) { form(g, '#0002', oval(x, y, gr * 0.5, gr * 0.18)); return b(g, x, y, gr); }
    const f = wild ? ['#2f7a3a', '#1f5a2d'] : ['#4e9a4a', '#377a3b'];
    form(g, '#0002', oval(x, y, gr * 0.6, gr * 0.22)); form(g, '#8a5a2e', kasten(x - gr * 0.1, y - gr * 0.4, gr * 0.2, gr * 0.42, 1), 2);
    for (let i = 0; i < 3; i++) { const b = gr * (0.56 - i * 0.12), o = y - gr * (0.3 + i * 0.36); form(g, i % 2 ? f[0] : f[1], eck(x - b, o, x, o - gr * 0.58, x + b, o), 2.2); if (eis) form(g, '#fff', eck(x - b * 0.5, o - gr * 0.29, x, o - gr * 0.58, x + b * 0.5, o - gr * 0.29, x + b * 0.1, o - gr * 0.2)); }
  }
  function pfad(punkte, zu) { const p = new Path2D(); punkte.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](q.x, q.y)); if (zu) p.closePath(); return p; }
  function bruecke(g, k, br) { // Holzbrücke zwischen getrennten Inseln
    const zug = () => { g.beginPath(); g.moveTo(k.ax, k.ay); g.quadraticCurveTo(k.cx, k.cy, k.bx, k.by); g.stroke(); }; g.lineCap = 'butt';
    for (const [b, f, d] of [[br + 10, RAND, []], [br, '#c98a4b', []], [br, '#8f5c2c', [3, 11]]]) { g.lineWidth = b; g.strokeStyle = f; g.setLineDash(d); zug(); } g.setLineDash([]); g.lineCap = 'round';
  }
  function untergrund(g, pfade, kueste, rnd, k, anzahl, mal = 1) { // Meer, flaches Wasser und die dicke Kante der Pappinsel
    g.fillStyle = landschaft.meer; g.fillRect(-1000, -1000, 4000, 5000); g.lineJoin = g.lineCap = 'round';
    for (let i = 0; i < anzahl; i++) { const x = (rnd() * 1400 - 200) * mal, y = (rnd() * (anzahl > 200 ? 2500 : 2100) - 300 * (anzahl < 200)) * mal, r = 14 + rnd() * 16; g.strokeStyle = '#ffffff1f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x - r / 2, y - 9, x, y); g.quadraticCurveTo(x + r / 2, y - 9, x + r, y); g.stroke(); }
    for (const [b, f] of [[104, landschaft.ufer[0]], [62, landschaft.ufer[1]], [26, landschaft.ufer[2]]]) { g.strokeStyle = f; g.lineWidth = b * k; kueste.forEach(p => g.stroke(p)); }
    for (let t = 20 * k; t > 0; t -= 2) { g.save(); g.translate(0, t); g.fillStyle = g.strokeStyle = t > 16 * k ? '#0007' : landschaft.kante; g.lineWidth = 5; pfade.forEach(p => { g.fill(p); g.stroke(p); }); g.restore(); }
  }
  root.Bilder = { PORTRAIT, LOOKS, LAENDER, land, bruecke, WILD: '#7fa650', mine, ZEICHEN, fahne, pfad, MEER: '#1d7391', untergrund, F, farbe, FIGUREN, HAEUSER, baum, stern, form, oval };
})(this);
