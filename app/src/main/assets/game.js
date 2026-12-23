// Anzeige, Steuerung, Menüs, Klang und Spielstand
(function () {
  'use strict';
  const R = window.Regeln, Z = window.Bilder, F = Z.F, $ = id => document.getElementById(id);
  const feld = $('feld'), c = feld.getContext('2d');

  // ---------- Spielstand ----------
  let stand = { rot: true, ton: true, menge: 0.5, welt: {}, gespielt: 0, pech: 0, endlos: 1, endlosPech: 0, rekord: 0, neu: 0, orden: null, ausbau: {}, nachholen: null, feldzug: 1, offen: 1, welten: null, werk: 0, versuche: 0, general: 'ziegel', look: '', armeen: 2, sterne: {}, zahlen: null, erfolge: [], tag: null };
  try { stand = Object.assign(stand, JSON.parse(localStorage.getItem('spielzeugkrieg'))); } catch (e) { /* neuer Spielstand */ }
  if (!stand.welten) { stand.welten = { 1: stand.welt }; } // bis 0.3.0-test3 gab es nur einen Feldzug
  if (!stand.werk) { stand.werk = 2; for (const w in stand.ausbau) stand.ausbau[w] *= 2; } // Stufen sind seitdem halb so groß, die Wirkung bleibt
  stand.welt = stand.welten[stand.feldzug] = stand.welten[stand.feldzug] || {};
  const sichern = () => { try { localStorage.setItem('spielzeugkrieg', JSON.stringify(stand)); } catch (e) { /* ohne Speicher weiterspielen */ } };

  // ---------- Klang ----------
  let ac = null, rauschen = null;
  function mitTon(f) { if (!stand.ton) return; try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); f(); } catch (e) { /* ohne Ton weiterspielen */ } }
  function klang(noten, laut) {
    mitTon(() => noten.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
      o.type = 'square'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.22);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut || 0.05, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.27);
    }));
  }
  function knall(laut, lang, tief) {
    mitTon(() => {
      if (!rauschen) { rauschen = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
      s.buffer = rauschen; f.type = 'lowpass'; f.frequency.setValueAtTime(tief * 4, t); f.frequency.exponentialRampToValueAtTime(tief, t + lang);
      g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(0.0001, t + lang); s.connect(f).connect(g).connect(ac.destination); s.start(t); s.stop(t + lang);
    });
  }

  // ---------- Leinwände ----------
  let B = 0, H = 0, dpr = 1, M = 1, OX = 0, OY = 0, meer = null, land = null, deko = null, schmutzig = true, bilder = {}, pfade = [];
  let spiel = null, demo = null, mission = null, aufWelt = false, laeuft = false, wahl = new Set(), anker = -1, finger = null, zeiger = null, ziel = -1, modus = null;
  // ich = Nummer der eigenen Armee, allein immer 1. runde = laufende Mehrspieler-Runde. kam = Ausschnitt auf großen Karten. ebene = Maße der vorgemalten Karte
  let ich = 1, runde = null, kam = null, rahmen = null, ebene = null, SM = 1, haltAlt = -1; const gross = () => !!kam && !!spiel;
  // Befehl an die eigene Armee: allein sofort, im Mehrspieler über den Gastgeber
  const tun = b => (runde ? (runde.befehl(b), true) : spiel.ausfuehren(1, b));
  let teile = [], wellen = [], wache = [], uhr = 0, ende = 0, gesendet = 0, wackel = 0, hinweisBis = 0, folgt = [], griffAb = null, bauId = -1, erklaert = {}, tipp = null, schussTakt = 0, schuesse = [];

  function leinwand(b, h) { const l = document.createElement('canvas'); l.width = Math.max(1, Math.ceil(b)); l.height = Math.max(1, Math.ceil(h)); return l; }
  const PHASEN = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
  function figur(art, wer, phase) {
    const s = art + wer + phase; if (bilder[s]) return bilder[s];
    const d = Z.FIGUREN[art], l = leinwand(d.b * SM, d.h * SM), g = l.getContext('2d');
    g.scale(SM, SM); g.translate(d.b / 2, d.y); d.malen(g, F[wer], PHASEN[phase], wer > 0, wer === ich ? stand.look : ''); return (bilder[s] = l);
  }
  function gebaeude(art, wer) { // 170 Einheiten groß, Boden bei y = 143
    const s = 'haus' + art + wer; if (bilder[s]) return bilder[s];
    const l = leinwand(170 * SM, 170 * SM), g = l.getContext('2d');
    g.scale(SM * 1.12, SM * 1.12); g.translate(75.9, 128); Z.form(g, '#0003', Z.oval(4, 8, 60, 13)); Z.HAEUSER[art](g, F[wer]); return (bilder[s] = l);
  }
  function setze(art, wer, x, y, phase, links, gross) {
    const d = Z.FIGUREN[art], b = figur(art, wer, phase), k = gross || 1;
    c.save(); c.translate(x, y); c.scale(links ? -k : k, k); c.drawImage(b, -d.b / 2, -d.y, d.b, d.h); c.restore();
  }
  function kartenbild(sp) {
    Z.land(sp.land); pfade = sp.gebiete.map(g => Z.pfad(g.form, true)); const kueste = sp.kueste.map(k => Z.pfad(k)), rnd = R.zufall(sp.nr + 500);
    const E = ebene; meer = leinwand(E.b, E.h); let g = meer.getContext('2d');
    g.setTransform(E.m, 0, 0, E.m, E.x, E.y); Z.untergrund(g, pfade, kueste, rnd, 1, gross() ? 190 : 150, gross() ? 1.4 : 1);
    deko = leinwand(E.b, E.h); g = deko.getContext('2d'); g.setTransform(E.m, 0, 0, E.m, E.x, E.y);
    const baeume = [], stellen = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
    sp.gebiete.forEach(o => {
      const wild = !!o.wildnis; let n = wild ? 9 : 5;
      for (let v = 0; v < 90 && n; v++) {
        const q = { x: o.x + (rnd() - 0.5) * 290, y: o.y + (rnd() - 0.5) * 270 };
        if (!R.drin(q, o.form) || Math.hypot(q.x - o.x, (q.y - o.y) * 1.1) < 88 || o.form.some(f => Math.hypot(f.x - q.x, f.y - q.y) < 17)) continue;
        if (sp.kanten.some(k => (k.a === o.id || k.b === o.id) && stellen.some(t => { const p = R.punkt(k, t); return Math.hypot(p.x - q.x, p.y - q.y) < 30; }))) continue;
        if (baeume.some(b => Math.hypot(b.x - q.x, b.y - q.y) < 24)) continue;
        baeume.push({ x: q.x, y: q.y, gr: 26 + rnd() * 12, wild }); n--;
      }
    });
    baeume.sort((a, b) => a.y - b.y).forEach(b => Z.baum(g, b.x, b.y, b.gr, b.wild));
    land = leinwand(E.b, E.h); schmutzig = true;
  }
  const bodenfarbe = g => (g.art === 'wild' ? Z.WILD : F[g.besitzer].land);
  function landMalen(sp) { // nur wenn sich ein Besitzer ändert oder Farbe gerade über das Land läuft
    const g = land.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, land.width, land.height); g.setTransform(ebene.m, 0, 0, ebene.m, ebene.x, ebene.y); g.lineJoin = g.lineCap = 'round';
    for (const k of sp.kanten) if (k.see) Z.bruecke(g, k, 30); // unter dem Land, also nur über Wasser sichtbar
    sp.gebiete.forEach((o, i) => {
      const w = wellen.find(w => w.id === i), p = pfade[i];
      g.fillStyle = w ? w.alt : bodenfarbe(o); g.fill(p); g.save(); g.clip(p);
      if (w) { g.fillStyle = bodenfarbe(o); g.beginPath(); g.arc(w.x, w.y, w.r, 0, 7); g.fill(); g.strokeStyle = '#fffc'; g.lineWidth = 9; g.stroke(); }
      g.strokeStyle = '#ffffff4d'; g.lineWidth = 20; g.stroke(p); g.restore();
    });
    g.strokeStyle = '#fff3cf8c'; g.lineWidth = 9; g.setLineDash([3, 17]);
    for (const k of sp.kanten) { g.beginPath(); g.moveTo(k.ax, k.ay); g.quadraticCurveTo(k.cx, k.cy, k.bx, k.by); g.stroke(); }
    g.setLineDash([]); g.strokeStyle = '#2a2320'; g.lineWidth = 5; pfade.forEach(p => g.stroke(p)); schmutzig = false;
  }
  function masse() {
    if (aufWelt) return welt.masse();
    B = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5);
    feld.width = B * dpr; feld.height = H * dpr; const sp = spiel || demo, xs = [], ys = []; sp.gebiete.forEach(g => g.form.forEach(p => { xs.push(p.x); ys.push(p.y); }));
    const l = Math.min(...xs) - 12, r = Math.max(...xs) + 12, o = Math.min(...ys) - (sp.boss ? 90 : 40), u = Math.max(...ys) + 28;
    const oben = spiel ? 104 : 20, unten = spiel ? 126 : 20, m = Math.min(B / (r - l), (H - oben - unten) / (u - o), B / 560);
    bilder = {}; meer = null;
    if (sp === spiel && spiel.duell) { // große Karte: Ausschnitt, den man schieben und zoomen kann
      const fern = Math.min(B / (r - l), (H - oben - unten) / (u - o)), nah = Math.max(fern * 1.3, Math.min(0.85, B / 560)); rahmen = { l, r, o, u, oben, unten, fern, nah };
      if (!kam) heimwaerts(); const em = Math.min(nah * dpr, Math.sqrt(6e6 / ((r - l + 120) * (u - o + 120)))); SM = nah * dpr;
      ebene = { m: em, x: -(l - 60) * em, y: -(o - 60) * em, b: (r - l + 120) * em, h: (u - o + 120) * em }; return kamera(0, 0, 1);
    }
    kam = null; SM = M = m * dpr; OX = B / 2 - (l + r) / 2 * m; OY = oben + (H - oben - unten) / 2 - (o + u) / 2 * m; ebene = { m: M, x: OX * dpr, y: OY * dpr, b: B * dpr, h: H * dpr };
  }
  function heimwaerts() { // Blick auf das eigene Land
    const g = spiel.gebiete.filter(g => g.besitzer === ich).sort((a, b) => b.zahl - a.zahl)[0] || spiel.gebiete[0]; kam = { x: g.x, y: g.y, m: Math.max(rahmen.fern, Math.min(rahmen.nah, B / 820)) };
  }
  function kamera(dx, dy, mal, um) { // schieben um Bildpunkte, zoomen um einen Punkt auf dem Bildschirm
    const R2 = rahmen, mitte = R2.oben + (H - R2.oben - R2.unten) / 2, alt = kam.m; kam.m = Math.max(R2.fern, Math.min(R2.nah, kam.m * mal));
    if (um) { kam.x += (um.x - B / 2) * (1 / alt - 1 / kam.m); kam.y += (um.y - mitte) * (1 / alt - 1 / kam.m); }
    kam.x -= dx / kam.m; kam.y -= dy / kam.m; const halb = (v, a, b, h) => (b - a <= 2 * h ? (a + b) / 2 : Math.max(a + h, Math.min(b - h, v)));
    kam.x = halb(kam.x, R2.l, R2.r, B / 2 / kam.m); kam.y = halb(kam.y, R2.o, R2.u, (H - R2.oben - R2.unten) / 2 / kam.m); M = kam.m * dpr; OX = B / 2 - kam.x * kam.m; OY = mitte - kam.y * kam.m;
  }
  const imBild = (x, y) => { if (!gross()) return true; const a = OX + x * kam.m, b = OY + y * kam.m, r = 110 * kam.m; return a > -r && a < B + r && b > -r && b < H + r * 1.6; };

  // ---------- Figuren, die in den Gebieten herumlaufen ----------
  function wachen(sp, dt) {
    if (wache.length !== sp.gebiete.length) wache = sp.gebiete.map(() => []);
    sp.gebiete.forEach((g, i) => {
      const w = wache[i], wild = g.art === 'wild', soll = Math.min(g.plaetze.length, wild ? 3 : gross() ? 5 : 8, Math.ceil(g.zahl / (wild ? 7 : 4)));
      while (w.length > soll) w.pop();
      while (w.length < soll) w.push({ x: g.x, y: g.y + 14, platz: Math.floor(Math.random() * g.plaetze.length), warte: 0, lauf: 0, links: false });
      for (const f of w) {
        if ((f.warte -= dt) > 0) { f.lauf = 0; continue; }
        const z = g.plaetze[f.platz], dx = z.x - f.x, dy = z.y - f.y, d = Math.hypot(dx, dy), v = (wild ? 24 : 38) * dt;
        if (d < v + 1) {
          f.warte = 1.5 + Math.random() * 5;
          const frei = g.plaetze.map((_, n) => n).filter(n => !w.some(o => o.platz === n)); if (frei.length) f.platz = frei[Math.floor(Math.random() * frei.length)];
        } else { f.x += dx / d * v; f.y += dy / d * v; f.links = dx < 0; f.lauf += v; }
      }
    });
  }

  // ---------- Zeichnen ----------
  function markieren(sp) {
    for (const g of sp.gebiete) {
      if (g.blitz > 0) { c.fillStyle = 'rgba(255,255,255,' + g.blitz * 0.28 + ')'; c.fill(pfade[g.id]); }
      if (modus && sp.darf(modus, g.id, ich)) { c.strokeStyle = 'rgba(255,255,255,' + (0.6 + Math.sin(uhr * 7) * 0.35) + ')'; c.lineWidth = 11; c.stroke(pfade[g.id]); }
      const kopf = sp.kopf[g.besitzer]; if (kopf.wall > 0 || kopf.sturm > 0) { c.strokeStyle = kopf.wall > 0 ? `rgba(160,225,255,${0.7 + Math.sin(uhr * 6) * 0.25})` : `rgba(255,170,60,${0.6 + Math.sin(uhr * 12) * 0.35})`; c.lineWidth = 13; c.stroke(pfade[g.id]); } // Fähigkeit des Generals wirkt
      if (wahl.has(g.id) || g.id === bauId) { c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(pfade[g.id]); }
    }
    for (const g of sp.gebiete) { // Dauerrouten: wandernde Pfeile vom Gebiet bis zum Ziel
      if (g.route === null || g.besitzer !== ich) continue;
      for (const s of sp.weg(g.id, g.route) || []) {
        const k = sp.kanten[s.kante], vor = s.zu === k.b, n = Math.max(2, Math.round(k.laenge / 52));
        for (let i = 0; i < n; i++) {
          const t = (i + uhr * 0.9 % 1) / n, p = R.punkt(k, vor ? t : 1 - t), q = R.punkt(k, vor ? t + 0.02 : 0.98 - t), w = Math.atan2(q.y - p.y, q.x - p.x);
          c.save(); c.translate(p.x, p.y); c.rotate(w); c.beginPath(); c.moveTo(-9, -13); c.lineTo(6, 0); c.lineTo(-9, 13); c.strokeStyle = '#1b1a22'; c.lineWidth = 13; c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 7; c.stroke(); c.restore();
        }
      }
    }
    if (wahl.size && ziel >= 0 && (wahl.size > 1 || !wahl.has(ziel))) {
      c.fillStyle = '#ffffff40'; c.fill(pfade[ziel]); c.strokeStyle = '#ffd23f'; c.lineWidth = 12; c.stroke(pfade[ziel]);
      c.lineWidth = 13; c.setLineDash([26, 20]); c.lineDashOffset = -uhr * 90;
      wahl.forEach(id => (sp.weg(id, ziel) || []).forEach(s => {
        const k = sp.kanten[s.kante], vor = s.zu === k.b;
        c.beginPath(); c.moveTo(vor ? k.ax : k.bx, vor ? k.ay : k.by); c.quadraticCurveTo(k.cx, k.cy, vor ? k.bx : k.ax, vor ? k.by : k.ay); c.stroke();
      }));
      c.setLineDash([]);
    }
    const zi = sp.ziel, puls = 0.55 + Math.sin(uhr * 4) * 0.3;
    if (zi.art === 'haupt' || zi.art === 'halten' || zi.art === 'konvoi') { c.strokeStyle = `rgba(255,210,63,${puls})`; c.lineWidth = 10; c.stroke(pfade[zi.id]); }
    if (sp.konvoi) { // Strecke, die der Konvoi noch vor sich hat
      const v = sp.konvoi; c.strokeStyle = '#ffd23f'; c.lineWidth = 11; c.setLineDash([20, 20]); c.lineDashOffset = -uhr * 40;
      for (let i = v.i; i < v.route.length - 1; i++) { const k = sp.kanten[sp.gebiete[v.route[i]].nachbarn.find(n => n.zu === v.route[i + 1]).kante], vor = k.a === v.route[i]; c.beginPath(); c.moveTo(vor ? k.ax : k.bx, vor ? k.ay : k.by); c.quadraticCurveTo(k.cx, k.cy, vor ? k.bx : k.ax, vor ? k.by : k.ay); c.stroke(); } c.setLineDash([]);
    }
    for (const m of sp.minen) { c.save(); c.translate(m.x, m.y); Z.mine(c, !m.rest, uhr % 1 < 0.5); c.restore(); }
    for (const e of sp.einsaetze) { // Zielmarke am Boden
      const g = sp.gebiete[e.ziel]; c.strokeStyle = e.was === 'bomben' ? '#ffd23f' : '#fff'; c.lineWidth = 8; c.setLineDash([22, 16]); c.lineDashOffset = uhr * 60;
      c.beginPath(); c.arc(g.x, g.y, 84 + Math.sin(uhr * 9) * 5, 0, 7); c.stroke(); c.setLineDash([]);
    }
  }
  function aufstellung(sp) { // Alles, was steht oder läuft, von hinten nach vorn
    const l = [], TAKT = { dino: 7, reiter: 17 };
    sp.gebiete.forEach((g, i) => {
      const wild = g.art === 'wild', k = 1 + g.blitz * 0.05; if (!imBild(g.x, g.y)) return;
      l.push({ y: g.y + 6, m: () => c.drawImage(gebaeude(g.art, g.besitzer), g.x - 85 * k, g.y + 12 - 143.4 * k, 170 * k, 170 * k) });
      (wache[i] || []).forEach(f => l.push({ y: f.y, m: () => setze(wild ? 'dino' : 'soldat', g.besitzer, f.x, f.y, Math.floor(f.lauf / (wild ? 5 : 4)) % 8, f.links, wild ? 0.72 : 0.86) }));
    });
    for (const t of sp.truppen) {
      const k = sp.kanten[t.weg[t.i].kante], vor = t.von === k.a, s = vor ? t.s : 1 - t.s, p = R.punkt(k, s), q = R.punkt(k, Math.min(1, s + 0.02)), v = R.punkt(k, Math.max(0, s - 0.02));
      const dx = (q.x - v.x) * (vor ? 1 : -1), dy = (q.y - v.y) * (vor ? 1 : -1), n = Math.hypot(dx, dy) || 1, a = t.seite * 21, x = p.x - dy / n * a, y = p.y + dx / n * a; if (!imBild(x, y)) continue;
      if (t.links === undefined || Math.abs(dx / n) > 0.12) t.links = dx < 0;
      l.push({ y, m: () => setze(t.art, t.wem, x, y, Math.floor(uhr * (TAKT[t.art] || 12) + t.seite * 2 + 8) % 8, t.links, t.art === 'dino' ? 0.9 : 1) });
    }
    if (sp.boss && sp.boss.leben > 0) {
      const b = sp.boss, o = sp.bossOrt(), k = b.weg && sp.kanten[b.weg.kante], bx = k ? sp.gebiete[b.weg.zu].x - sp.gebiete[b.von].x : -1;
      l.push({ y: o.y + 12, m: () => { setze(b.art, 2, o.x + (b.blitz > 0 ? Math.sin(uhr * 60) * 5 * b.blitz : 0), o.y + 12, b.weg ? Math.floor(uhr * 7) % 8 : Math.floor(uhr * 1.5) % 2 * 4, bx < 0); } });
    }
    if (sp.konvoi && sp.konvoi.leben > 0) { const v = sp.konvoi, o = sp.konvoiOrt(), n = sp.gebiete[v.route[Math.min(v.i + (v.faehrt < 0 ? 0 : 1), v.route.length - 1)]]; l.push({ y: o.y + 10, m: () => setze('laster', 1, o.x, o.y + 10, v.faehrt ? Math.floor(uhr * 12) % 8 : 0, n.x < o.x) }); }
    l.sort((a, b) => a.y - b.y).forEach(o => o.m());
  }
  function schilder(sp) { // Truppenstärke
    const k = gross() ? Math.max(1, 0.36 / kam.m) : 1; // weit herausgezoomt bleiben die Zahlen lesbar
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 40px "Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif';
    for (const g of sp.gebiete) {
      if (!imBild(g.x, g.y)) continue; c.save(); c.translate(g.x, g.y + 36); c.scale(k, k); c.translate(-g.x, -g.y - 36);
      const y = g.y + 36, z = Math.floor(g.zahl), b = z > 9 ? 66 : 52;
      c.fillStyle = '#1b1a22'; c.beginPath(); c.roundRect(g.x - b / 2 - 4, y - 25, b + 8, 50, 14); c.fill();
      c.fillStyle = g.art === 'wild' ? '#3f7d33' : g.besitzer ? F[g.besitzer].f : F[0].d; c.beginPath(); c.roundRect(g.x - b / 2, y - 21, b, 42, 11); c.fill();
      c.fillStyle = '#fff'; c.fillText(z, g.x, y + 2); c.restore();
    }
  }
  function balken(x, y, b, anteil, farbe) { c.fillStyle = '#1b1a22'; c.beginPath(); c.roundRect(x - b / 2 - 4, y - 4, b + 8, 22, 9); c.fill(); c.fillStyle = '#ffffff30'; c.fillRect(x - b / 2, y, b, 14); c.fillStyle = farbe; c.fillRect(x - b / 2, y, b * Math.max(0, anteil), 14); }
  function luft(sp) {
    const zi = sp.ziel; // Banner über Hauptquartier und Konvoiziel
    if (zi.art === 'haupt' || zi.art === 'halten' || zi.art === 'konvoi') { const g = sp.gebiete[zi.id], y = g.y - 92 - Math.sin(uhr * 4) * 6; c.fillStyle = '#1b1a22'; c.beginPath(); c.arc(g.x, y, 29, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(g.x, y, 24, 0, 7); c.fill(); c.save(); c.translate(g.x, y); Z.ZEICHEN[zi.art === 'halten' ? 'halten' : 'haupt'](c); c.restore(); }
    if (sp.boss && sp.boss.leben > 0) { const o = sp.bossOrt(), b2 = sp.boss.art; balken(o.x, o.y - (b2 === 'rex' ? 236 : 262), 130, sp.boss.leben / sp.boss.max, '#ff5a36'); }
    if (sp.konvoi && sp.konvoi.leben > 0) { const o = sp.konvoiOrt(); balken(o.x, o.y - 88, 80, sp.konvoi.leben / sp.konvoi.max, '#7bd35a'); }
    for (const q of schuesse) { const a = q.leben / 0.16; c.strokeStyle = `rgba(255,240,180,${a})`; c.lineWidth = 6; c.beginPath(); c.moveTo(q.x1, q.y1); c.lineTo(q.x, q.y); c.stroke(); c.fillStyle = `rgba(255,210,63,${a})`; c.beginPath(); c.arc(q.x1, q.y1, 15 * a, 0, 7); c.fill(); }
    for (const t of teile) {
      const a = t.leben / t.max; c.globalAlpha = Math.max(0, Math.min(1, a * (t.art ? 2.5 : 1)));
      if (t.art) { const d = Z.FIGUREN[t.art]; c.save(); c.translate(t.x, t.y - 26); c.rotate(t.dreh); c.drawImage(figur(t.art, t.wem, 2), -d.b / 2, 26 - d.y, d.b, d.h); c.restore(); } else { c.fillStyle = t.farbe; c.beginPath(); c.arc(t.x, t.y, t.r * (t.waechst ? 2 - a : 1), 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const e of sp.einsaetze) {
      const g = sp.gebiete[e.ziel], t = 1 - e.rest / R.EINSATZ[e.was].dauer;
      if (e.was === 'hilfe') {
        for (let i = 0; i < 6; i++) { const f = Math.max(0, Math.min(1, t * 1.35 - i * 0.06)), p = g.plaetze[i % (g.plaetze.length || 1)] || g; setze('springer', e.wem, p.x + Math.sin(uhr * 2.4 + i) * 12 * (1 - f), p.y - (1 - f) * 640, 0, i % 2); }
      } else {
        const w = e.wem === 1 ? -0.95 : 2.2, weit = (t - 0.92) * 1500, x = g.x + Math.cos(w) * weit, y = g.y - 60 + Math.sin(w) * weit, f = Z.FIGUREN.flieger;
        c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x + 34, y + 105, 78, 34, w, 0, 7); c.fill();
        c.save(); c.translate(x, y); c.rotate(w); c.drawImage(figur('flieger', e.wem, 0), -f.b / 2, -f.y, f.b, f.h); c.restore();
      }
    }
  }
  function fingerzeig(sp) {
    const g = sp.gebiete.filter(g => g.besitzer === ich).sort((a, b) => b.zahl - a.zahl)[0]; if (!g) return;
    const n = g.nachbarn.find(n => !sp.gebiete[n.zu].besitzer) || g.nachbarn[0], ka = sp.kanten[n.kante], t = Math.min(1, (uhr % 2) / 1.3), p = R.punkt(ka, ka.a === g.id ? t : 1 - t);
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(p.x, p.y, 38, 0, 7); c.fill(); c.stroke();
  }
  function malen(sp) {
    if (!meer) kartenbild(sp);
    if (schmutzig || wellen.length) landMalen(sp);
    const sx = Math.sin(uhr * 90) * wackel * 9 * dpr, sy = Math.cos(uhr * 77) * wackel * 7 * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (gross()) { const k = M / ebene.m; c.fillStyle = Z.MEER; c.fillRect(0, 0, feld.width, feld.height); c.setTransform(k, 0, 0, k, OX * dpr - ebene.x * k + sx, OY * dpr - ebene.y * k + sy); c.drawImage(meer, 0, 0); c.drawImage(land, 0, 0); c.drawImage(deko, 0, 0); }
    else { c.drawImage(meer, 0, 0); c.drawImage(land, sx, sy); c.drawImage(deko, sx, sy); }
    c.setTransform(M, 0, 0, M, OX * dpr + sx, OY * dpr + sy); c.lineCap = c.lineJoin = 'round';
    markieren(sp); aufstellung(sp); schilder(sp); luft(sp);
    if (sp === spiel && laeuft && !gesendet && !wahl.size && !modus && uhr > 0.8) fingerzeig(sp);
  }
  function streuen(x, y, farbe, n, v0, r0, waechst) {
    for (let i = 0; i < n && teile.length < 260; i++) { const w = Math.random() * 6.28, v = v0 * (0.3 + Math.random()), l = 0.35 + Math.random() * 0.5; teile.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: r0 * (0.5 + Math.random()), farbe, leben: l, max: l, waechst }); }
  }
  function umfallen(e) { // Plastikfigur fliegt im Bogen weg
    if (teile.length > 200) return; const v = Math.random() - 0.5;
    teile.push({ x: e.x, y: e.y, vx: v * 330, vy: -170 - Math.random() * 130, dreh: 0, dv: v * 16, art: e.art, wem: e.wem, leben: 0.75, max: 0.75, fall: 620 });
    streuen(e.x, e.y - 20, '#fff3cf', 2, 90, 5);
  }

  // ---------- Ablauf ----------
  const krach = (x, y, n) => { for (let i = 0; i < n; i++) { const a = x + (Math.random() - 0.5) * 24 * n, b = y - Math.random() * 20 * n; streuen(a, b, '#4a4540', 2, 60, 22, true); streuen(a, b, '#ff7a2b', 4, 150, 16, true); streuen(a, b, '#ffd23f', 3, 200, 10); } };
  const EREIGNIS = {
    bossLos(e, mit) { if (mit && !erklaert.boss) { erklaert.boss = 1; sagen('Der Boss marschiert los! Triff ihn mit Truppen, Türmen und Bomben.', 5); } if (mit) knall(0.2, 0.5, 120); },
    stampfer(e, mit, g) { krach(g.x, g.y, 3); wackel = 0.35; if (mit) knall(0.4, 0.6, 100); },
    bossTot(e, mit) { krach(e.x, e.y - 60, 9); teile.push({ x: e.x, y: e.y, vx: 60, vy: -330, dreh: 0, dv: 4, art: e.art, wem: 2, leben: 1.3, max: 1.3, fall: 560 }); wackel = 0.9; if (mit) knall(0.6, 1.4, 120); },
    konvoiTot(e, mit) { krach(e.x, e.y, 4); if (mit) knall(0.5, 0.9, 110); },
    etappe(e, mit, g) { streuen(g.x, g.y - 20, '#ffd23f', 14, 200, 8); if (mit) klang([523, 659]); },
    rueckzug(e, mit) { if (mit) { sagen('Der Konvoi zieht sich zurück. Hol das Gebiet zurück!', 4); klang([220, 165]); } },
    mine(e, mit) { krach(e.x, e.y, 3); wackel = Math.max(wackel, 0.2); if (mit) knall(0.3, 0.5, 200); },
    schuss(e, mit) { const g = this.sp.gebiete[e.von]; schuesse.push({ x1: g.x + (e.x < g.x ? -10 : 50), y1: g.y - 66, x: e.x, y: e.y - 22, leben: 0.16 }); if (mit && uhr > schussTakt) { schussTakt = uhr + 0.09; knall(0.09, 0.12, 500); } },
    gefallen(e, mit) { umfallen(e); if (mit && uhr > schussTakt) { const p = e.art === 'panzer'; schussTakt = uhr + 0.09; knall(p ? 0.16 : 0.05, p ? 0.25 : 0.07, 700); } },
    erobert(e, mit, g) {
      wellen = wellen.filter(w => w.id !== e.ziel); wellen.push({ id: e.ziel, x: g.x, y: g.y, r: 10, alt: e.wild ? Z.WILD : F[e.vorher].land });
      wache[e.ziel] = []; streuen(g.x, g.y - 30, F[e.wem].f, 20, 260, 9); streuen(g.x, g.y - 30, '#ffd23f', 8, 260, 7); if (e.vorher === ich) wahl.delete(e.ziel);
      if (!mit) return;
      if (e.wem === ich) klang(e.wild ? [392, 523, 659, 784] : [392, 587]); else if (e.vorher === ich) klang([220, 165]);
      if (e.wild && e.wem === ich) sagen('Dinos besiegt! Du bekommst Verstärkung und Befehlspunkte.', 4);
    },
    gebaut(e, mit, g) { streuen(g.x, g.y, '#fff3cf', 16, 170, 14, true); if (e.wem === ich) streuen(g.x, g.y - 40, '#ffd23f', 12, 220, 7); if (mit && e.wem === ich) { knall(0.15, 0.3, 400); klang([392, 523, 659]); } },
    general(e, mit) { const a = R.GENERAELE[e.was]; this.sp.gebiete.filter(g => g.besitzer === e.wem).forEach(g => streuen(g.x, g.y - 20, e.was === 'schraube' ? '#7bd35a' : '#ffd23f', 9, 230, 8)); if (!mit) return; sagen((e.wem === ich ? '' : mehr.name(e.wem) + ': ') + a.kann + '!', 2.5); klang([523, 659, 784, 1047], 0.07); if (e.was === 'wolke') knall(0.2, 1.8, 160); },
    einsatz(e, mit, g) { if (!mit) return; if (e.was === 'bomben') knall(0.12, 1.6, 160); if (e.wem !== ich && (runde ? e.was === 'bomben' && g.besitzer === ich : this.sp.armeen.length < 3 || g.besitzer === 1)) sagen(e.was === 'bomben' ? 'Feindlicher Bomber im Anflug!' : 'Der Gegner schickt Fallschirmjäger.', 3); },
    bomben(e, mit, g) {
      for (let i = 0; i < 7; i++) { const x = g.x + (Math.random() - 0.5) * 150, y = g.y + (Math.random() - 0.5) * 110; streuen(x, y, '#4a4540', 3, 60, 24, true); streuen(x, y, '#ff7a2b', 4, 150, 18, true); streuen(x, y, '#ffd23f', 3, 190, 11); }
      if (g.besitzer !== e.wem) (wache[e.ziel] || []).splice(0).forEach(f => umfallen({ x: f.x, y: f.y, art: g.art === 'wild' ? 'dino' : 'soldat', wem: g.besitzer }));
      wackel = 0.5; if (mit) knall(0.5, 0.9, 110);
    },
    hilfe(e, mit, g) { streuen(g.x, g.y, '#fff', 12, 160, 8); if (mit) klang([523, 659, 784]); },
    raus(e, mit) { schmutzig = true; if (mit) sagen(mehr.name(e.wem) + ' ist ausgestiegen. Das Land gehört jetzt niemandem.', 5); },
    notruf(e, mit) { if (mit && e.wem === ich) { sagen('Letztes Aufgebot! Deine Befehlspunkte sind voll. Wende das Blatt!', 6); klang([523, 523, 784], 0.08); } },
    streifzug(e, mit) { if (mit && !erklaert.streif) { erklaert.streif = 1; sagen('Ein Dino zieht los und plündert ein Nachbargebiet.', 4); } }
  };
  let zuletzt = 0, lageTakt = 0;
  function bildlauf(jetzt) {
    requestAnimationFrame(bildlauf);
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000 || 0); zuletzt = jetzt; if (runde) mehr.takt(dt); const sp = spiel || demo; if (aufWelt) return welt.zeichne(dt); if (!sp || !B) return;
    if (spiel ? laeuft : !document.hidden) {
      uhr += dt; if (!runde || sp === demo) sp.lauf(dt); wachen(sp, dt); wackel = Math.max(0, wackel - dt);
      for (const w of wellen) if ((w.r += dt * 420) > 330) schmutzig = true;
      wellen = wellen.filter(w => w.r <= 330); teile = teile.filter(t => (t.leben -= dt) > 0); schuesse = schuesse.filter(t => (t.leben -= dt) > 0);
      for (const t of teile) { t.x += t.vx * dt; t.y += t.vy * dt; if (t.fall) { t.vy += t.fall * dt; t.dreh += t.dv * dt; } else { t.vx *= 0.94; t.vy *= 0.94; } }
    }
    EREIGNIS.sp = sp; for (const e of sp.ereignisse.splice(0)) EREIGNIS[e.typ](e, sp === spiel, sp.gebiete[e.ziel]);
    malen(sp);
    if (sp === demo) { if (demo.sieger) neueDemo(); return; }
    if ((lageTakt -= dt) <= 0) { lageTakt = 0.15; lage(); }
    if (spiel.sieger && laeuft && (ende += dt) > 1.2) fertig();
  }
  function sagen(text, sek) { $('hinweis').textContent = text; hinweisBis = uhr + sek; }
  const minuten = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const AUFTRAG = {
    alles: () => 'Erobere alle Gebiete des Gegners.', haupt: () => 'Erobere das gegnerische Hauptquartier mit der Fahne. Der Rest ist egal.',
    halten: p => `Halte dein Hauptquartier ${minuten(p.dauer)} Minuten lang.`, konvoi: () => 'Bring den Konvoi ans Ziel. Er fährt nur durch deine Gebiete.', boss: p => `Besiege den ${R.BOSSE[p.boss.art].name}.`
  };
  function zielstand(g) {
    const z = spiel.ziel, v = spiel.konvoi; if (runde) return g[ich] ? `${mehr.name(ich)} · ${g[ich]} von ${spiel.gebiete.length}` : 'Du bist raus und schaust zu';
    return z.art === 'haupt' ? 'Hauptquartier erobern' : z.art === 'halten' ? 'Halte durch: noch ' + minuten(Math.max(0, Math.ceil(z.dauer - spiel.zeit))) : v ? `Konvoi: Etappe ${Math.min(v.i + 1, v.route.length - 1)} von ${v.route.length - 1}` : spiel.boss ? `Besiege den ${R.BOSSE[spiel.boss.art].name}` : spiel.armeen.length > 2 ? `${mission.name} · ${g[1]} von ${spiel.gebiete.length}` : `${mission.name} · ${g[1]} gegen ${g[2]}`;
  }
  const GRIFFE = ['bomben', 'hilfe'];
  function lage() {
    const g = [0, 0, 0, 0, 0], b = spiel.befehl[ich], kopf = spiel.kopf[ich], ge = $('general'), reif = kopf.ruhe <= 0; spiel.gebiete.forEach(o => g[o.besitzer]++);
    $('levelname').textContent = zielstand(g);
    $('anteile').innerHTML = [ich, 0, ...[1, 2, 3, 4].filter(i => i !== ich)].map(i => (g[i] ? `<i style="flex:${g[i]};background:${F[i].f}"></i>` : '')).join('');
    $('befehl').firstChild.style.width = b + '%';
    GRIFFE.forEach(w => { const geht = b >= R.EINSATZ[w].preis; if (!geht && modus === w) modus = null; $(w).setAttribute('aria-disabled', !geht); $(w).setAttribute('aria-pressed', modus === w); });
    ge.style.setProperty('--v', 100 - kopf.ruhe / R.GENERAL.takt * 100); ge.className = reif ? 'bereit' : ''; ge.setAttribute('aria-disabled', !reif); bauZeigen();
    if (uhr <= hinweisBis || modus) return;
    if (folgt.length) return sagen(folgt.shift(), 6);
    if (runde && !g[ich]) $('hinweis').textContent = '';
    else if (!gesendet) $('hinweis').textContent = 'Wische von deinem Gebiet in ein Nachbargebiet.';
    else if (reif && !stand.generalErklaert) { stand.generalErklaert = true; sichern(); sagen(`${R.GENERAELE[kopf.general].name} ist bereit! Tippe oben rechts auf das Bild: ${R.GENERAELE[kopf.general].kann}.`, 7); }
    else if (!stand.bauErklaert && spiel.bau.length && spiel.gebiete.some(g => g.besitzer === ich && g.art === 'stadt' && g.zahl > 18)) { stand.bauErklaert = true; sichern(); sagen('Tippe doppelt auf eine deiner Städte. Für ein paar Soldaten kannst du sie ausbauen.', 7); }
    else if (!erklaert.griff && spiel.frei.bomben && b >= R.EINSATZ.bomben.preis && uhr > 12) { erklaert.griff = 1; sagen('Du kannst eingreifen: Tippe unten auf Bomben oder Fallschirme.', 5); } else $('hinweis').textContent = '';
  }
  function leeren() { teile = []; wellen = []; wache = []; schuesse = []; folgt = []; wahl.clear(); zeiger = null; ziel = -1; modus = null; ende = 0; wackel = 0; bauId = -1; tippWeg(); }
  const tippWeg = () => { if (tipp) clearTimeout(tipp.uhr); tipp = null; };
  function neueDemo() {
    demo = new R.Spiel(1 + Math.floor(Math.random() * 60)); let takt = 1; const alt = demo.lauf;
    demo.lauf = function (dt) { alt.call(this, dt); if ((takt -= dt) <= 0) { takt = 1.8; this.kiZug(1, 1.2); this.kiEingriff(1); } };
    for (let i = 0; i < 300; i++) { if (i % 50 === 0) demo.kiZug(1, 1.2); demo.schritt(R.SCHRITT); }
    demo.ereignisse.length = 0; leeren(); masse();
  }

  // ---------- Menüs ----------
  function zeige(name) { ordenZeigen(); for (const s of ['start', 'mehr', 'feldzuege', 'werkstatt', 'sammlung', 'welt', 'fenster', 'hud']) $(s).hidden = s !== name; if (name === 'fenster') $('hud').hidden = !spiel; }
  // mission: { feld, nochmal } im Feldzug, { endlos: Nummer } oder { tag: Kalendertag }
  function start(m) {
    const imFeldzug = m.feld !== undefined, tag = m.tag ? R.tagesinsel(m.tag) : null, o = imFeldzug && welt.w.gebiete[m.feld], finale = imFeldzug && m.feld === welt.w.haupt;
    const stufe = tag ? stand.tag.stufe : !imFeldzug ? m.endlos : m.nochmal ? sternStand(m.feld)[1] : R.feldstufe(stand.feldzug, welt.stufe());
    mission = m; m.name = tag ? tag.name : imFeldzug ? o.name : 'Insel ' + m.endlos; m.stufe = stufe; m.ziel = tag ? tag.ziel : imFeldzug ? o.ziel : R.zielFuer(m.endlos);
    const p = R.plan(stufe, tag ? stand.tag.pech : m.nochmal ? m.pech : imFeldzug ? stand.pech : stand.endlosPech, finale, m.ziel, imFeldzug && o.boss, stand.armeen); aufWelt = false;
    p.land = tag ? tag.land : imFeldzug ? welt.w.land : R.LAND[(m.endlos * 3) % 8][0]; p.form = tag ? tag.form : imFeldzug ? m.feld * 3 + stand.feldzug : m.endlos * 3; p.general = stand.general;
    if (tag) { p.regel = tag.regel; p.bomben = p.hilfe = true; p.neu = ''; if (tag.regel === 'minen') p.minen = 12; }
    const nr = tag ? tag.nr : imFeldzug ? stand.feldzug * 1000 + m.feld * 7 : 200000 + m.endlos * 50 + stand.versuche % 50; // Endlos: auch nach einer Niederlage eine neue Insel
    spiel = new R.Spiel(nr, p, stand.ausbau); leeren(); gesendet = 0; uhr = 0; schussTakt = 0; hinweisBis = 0; erklaert = {}; laeuft = true;
    GRIFFE.forEach(w => { $(w).hidden = !spiel.frei[w]; }); $('unten').className = p.hilfe ? '' : 'ohne'; $('unten').style.gridTemplateColumns = p.hilfe && !p.bomben ? innerWidth <= 380 ? '1fr 80px' : '1fr 96px' : '';
    if (m.endlos) { stand.versuche++; sichern(); } portrait($('general').firstChild, stand.general);
    masse(); zeige('hud'); lage();
    if (tag) folgt.push(`${tag.name}: ${tag.text}`);
    if (m.ziel !== 'alles') folgt.push('Ziel: ' + AUFTRAG[m.ziel](p)); else if (stand.armeen > 2) folgt.push('Jeder gegen jeden: Besiege alle anderen Armeen.');
    if (p.neu && stand.neu < stufe) { // springt die Stufe, wird Übersprungenes trotzdem erklärt
      for (let n = stand.neu + 1; n < stufe; n++) if (R.NEUES[n]) folgt.push(R.NEUES[n][1]);
      stand.neu = stufe; sichern(); folgt.push(p.neu); }
    else if (!tag && stufe >= (stand.nachholen || [99])[0]) { folgt.push(R.NEUES[stand.nachholen.shift()][1]); sichern(); } // kam erst nach diesem Spielstand dazu
    if (folgt.length) sagen(folgt.shift(), 6);
  }
  const stufeJetzt = () => R.feldstufe(stand.feldzug, welt.stufe());
  const welt = window.Weltkarte({ feld, c, leinwand, stand, sterne: id => sternStand(id)[0], gewaehlt(id) {
      const g = welt.w.gebiete[id], n = welt.w.gebiete.length, geht = id >= 0 && welt.angreifbar(id), mein = !!g && welt.wem(id) === 1 && id !== welt.w.heimat; $('angriff').hidden = !!g && !geht && !mein; $('angriff').className = mein ? '' : 'haupt'; $('angriff').feld = id; $('angriff').textContent = geht ? 'Angreifen' : mein ? 'Noch einmal spielen' : 'Alle Feldzüge';
      $('kTitel').textContent = g ? g.name : welt.erobert() === n ? 'Die Welt gehört dir!' : stand.feldzug + '. ' + welt.w.name;
      $('kText').textContent = !g ? (welt.erobert() === n ? 'Du hast alle Felder erobert. Auf zum nächsten Feldzug!' : 'Tippe auf ein Feld mit gelbem Zeichen.') + ` Sterne: ${feldSterne(stand.feldzug)} von ${(n - 1) * 3}.`
        : mein ? `Dieses Feld gehört dir. Du hast ${sternStand(id)[0]} von 3 Sternen. ${sternStand(id)[0] < 3 ? 'Hol dir die fehlenden, das Feld kannst du dabei nicht verlieren.' : 'Besser geht es nicht!'}` : welt.wem(id) === 1 ? 'Hier hat alles angefangen.' : geht ? (id === welt.w.haupt ? 'Die letzte Schlacht. ' : welt.wem(id) === 2 ? 'Vom Gegner besetzt. ' : '') + AUFTRAG[g.ziel](R.plan(stufeJetzt(), stand.pech, id === welt.w.haupt, g.ziel, g.boss)) + ' Schwierigkeit: ' + schwer(stufeJetzt()) + (stand.pech ? ' (Gegner lässt nach)' : '')
        : id === welt.w.haupt ? 'Erobere zuerst alle anderen Felder.' : 'Zu weit weg. Du kannst nur Nachbarfelder angreifen.';
  } });
  const schwer = s => (s < 6 ? 'leicht' : s < 14 ? 'mittel' : s < 24 ? 'schwer' : 'sehr schwer');
  function weltZeigen(neu, alt) {
    spiel = null; laeuft = false; aufWelt = true; welt.masse(); zeige('welt'); const n = welt.w.gebiete, e = welt.erobert(), f = n.filter(g => welt.wem(g.id) === 2).length;
    $('weltstand').textContent = `${e} von ${n.length}`; $('weltbalken').innerHTML = `<i style="flex:${e};background:${F[1].f}"></i><i style="flex:${n.length - e - f}"></i><i style="flex:${f};background:${F[2].f}"></i>`;
    if (neu !== undefined) { welt.zeigen(neu, true); if (alt !== welt.wem(neu)) welt.faerben(neu, alt); } else { const z = n.filter(g => welt.angreifbar(g.id)).sort((a, b) => b.y - a.y)[0]; welt.zeigen(z ? z.id : welt.w.heimat, true); }
    portrait($('wGeneral').firstChild, stand.general); welt.waehlen(-1);
  }
  function feldzugWaehlen(k) {
    if (!stand.welten[k]) stand.welten[k] = {}; stand.feldzug = k; stand.welt = stand.welten[k]; stand.pech = 0; welt.laden(k); if (!stand.welt[welt.w.heimat]) weltAnfang(); sichern(); weltZeigen();
  }
  function feldzuege() {
    $('liste').innerHTML = '';
    for (let k = 1; k <= R.FELDZUEGE; k++) {
      const f = R.feldzug(k), zu = k > stand.offen, da = Object.values(stand.welten[k] || {}).filter(x => x === 1).length, b = document.createElement('button'); b.disabled = zu; b.dataset.k = k; if (k === stand.feldzug) b.className = 'jetzt';
      b.innerHTML = `<b>${k}</b><span>${f.name}<small>${zu ? 'Gesperrt' : k < stand.offen || stand.fertig ? 'Gewonnen' : da > 1 ? da + ' Felder erobert' : 'Neu'}${da > 1 ? ` · ★ ${feldSterne(k)}` : ''}</small></span>`; b.style.setProperty('--land', Z.LAENDER[f.land].boden); b.onclick = () => feldzugWaehlen(k); $('liste').append(b);
    }
    zeige('feldzuege'); const j = document.querySelector('#liste .jetzt'); $('liste').scrollTop = j.offsetTop - $('liste').offsetTop - 120;
  }
  function weltAnfang() { for (const k in stand.welt) delete stand.welt[k]; stand.welt[welt.w.heimat] = 1; stand.welt[welt.w.haupt] = 2; stand.pech = 0; sichern(); }
  function seiteZeigen() { $('rot').setAttribute('aria-pressed', stand.rot); $('blau').setAttribute('aria-pressed', !stand.rot); }
  function menue() {
    spiel = null; laeuft = false; aufWelt = false; neueDemo(); $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; seiteZeigen();
    $('feldzug').innerHTML = `Feldzug ${stand.feldzug}<small>${welt.w.name}: ${welt.erobert()} von ${welt.w.gebiete.length} Feldern</small>`; $('endlos').innerHTML = `Endlos<small>Insel ${stand.endlos}</small>`; const h = heute(), t = R.tagesinsel(h), da = stand.tag && stand.tag.nr === h && stand.tag.fertig;
    $('tag').innerHTML = `Tagesinsel<small>${da ? 'Geschafft!' : t.name}</small>`; $('zuGeneral').lastChild.textContent = R.GENERAELE[stand.general].name.split(' ').pop(); $('zuSammlung').lastChild.textContent = `${stand.erfolge.length} von ${ERFOLGE.length}`; armeenZeigen(); zeige('start');
  }
  function armeenZeigen() { document.querySelectorAll('#armeen button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.a === stand.armeen)); }
  const heute = () => { const d = new Date(); return Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5); };
  function tagesinsel() {
    const h = heute(), t = R.tagesinsel(h); if (!stand.tag || stand.tag.nr !== h) { stand.tag = { nr: h, stufe: Math.max(8, Math.round(0.9 * Math.max(stand.endlos, stufeJetzt()))), pech: 0, fertig: false }; sichern(); }
    const p = R.plan(stand.tag.stufe, 0, false, t.ziel);
    fenster('Insel des Tages', `${t.name}: ${t.text} ${AUFTRAG[t.ziel](p)} ${stand.tag.fertig ? 'Heute hast du sie schon geschafft, noch einmal spielen bringt wenig Orden.' : 'Dafür gibt es doppelt so viele Orden. Morgen wartet eine neue Insel.'}`, [['Angreifen', () => start({ tag: h })], ['Zurück', menue]]);
  }
  function fenster(titel, text, k, sterne, neu) {
    $('fTitel').textContent = titel; $('fText').textContent = text; $('fText').hidden = !text; for (let i = 2; i < 5; i++) $('f' + i).hidden = k.length < i;
    $('fSterne').hidden = !sterne; $('fSterne').innerHTML = sterne ? sterne.map(([da, t]) => `<div class="${da ? 'da' : ''}"><b>★</b>${t}</div>`).join('') : ''; $('fNeu').hidden = !neu; $('fNeu').textContent = neu || '';
    k.forEach(([t, f], i) => { $('f' + (i + 1)).textContent = t; $('f' + (i + 1)).onclick = f; }); zeige('fenster');
  }
  function pause() {
    if (runde) return mehr.pause();
    if (!spiel || !laeuft || spiel.sieger) return;
    laeuft = false; wahl.clear(); zeiger = null; ziel = -1; modus = null;
    bauId = -1; bauZeigen(); fenster('Pause', mission.feld !== undefined ? 'Drei Sterne gibt es für: ' + sternZiele().join(', ') + '.' : '', [['Weiterspielen', weiter], ['Neu starten', () => start(mission)], mission.feld !== undefined ? ['Zur Weltkarte', () => weltZeigen(mission.feld, welt.wem(mission.feld))] : ['Zum Menü', menue]]);
  }
  function weiter() { laeuft = true; zeige('hud'); }
  // ---------- Sterne ----------
  const sternZiele = () => ['gewonnen', spiel.ziel.art === 'halten' ? '3 Gebiete dazu erobert' : `in ${minuten(spiel.zeitziel())} geschafft`, 'kein Gebiet verloren'];
  // [Sterne, Stufe beim ersten Sieg]; Felder aus der Zeit davor zählen als ein Stern
  const sternStand = id => (stand.sterne[stand.feldzug] || {})[id] || [welt.wem(id) === 1 ? 1 : 0, R.feldstufe(stand.feldzug, Math.ceil(welt.erobert() / 2))];
  const feldSterne = k => Math.max(0, Object.values(stand.welten[k] || {}).filter(x => x === 1).length - 1) + Object.values(stand.sterne[k] || {}).reduce((s, x) => s + x[0] - 1, 0);
  const feldzuegeGewonnen = () => (stand.fertig ? R.FELDZUEGE : stand.offen - 1);

  // ---------- Generäle, Looks, Erfolge ----------
  const ZAHL = { feldzuege: feldzuegeGewonnen, sterne: () => Object.keys(stand.welten).reduce((s, k) => s + feldSterne(k), 0) }, zahl = w => (ZAHL[w] ? ZAHL[w]() : stand.zahlen[w] || 0);
  const ERFOLGE = [ // Name, was zählt, wie viel, Text, neuer Look
    ['Erste Siege', 'siege', 10, 'Gewinne 10 Schlachten'], ['Feldherr', 'siege', 50, 'Gewinne 50 Schlachten'], ['Legende', 'siege', 250, 'Gewinne 250 Schlachten'],
    ['Bossbezwinger', 'bosse', 3, 'Besiege 3 Bosse', 'ritter'], ['Schrottplatz', 'bosse', 20, 'Besiege 20 Bosse'],
    ['Tagesausflug', 'tage', 3, 'Schaffe 3 Tagesinseln', 'piraten'], ['Inselhüpfer', 'tage', 20, 'Schaffe 20 Tagesinseln'],
    ['Sternensammler', 'sterne', 60, 'Sammle 60 Sterne', 'roboter'], ['Milchstraße', 'sterne', 300, 'Sammle 300 Sterne'],
    ['Welteroberer', 'feldzuege', 2, 'Gewinne 2 Feldzüge', 'astronaut'], ['Unaufhaltsam', 'feldzuege', 10, 'Gewinne 10 Feldzüge'],
    ['Eisern', 'ohne', 15, 'Gewinne 15-mal, ohne ein Gebiet zu verlieren'], ['Baumeister', 'bauten', 25, 'Baue 25 Gebiete aus'], ['Dinobändiger', 'dinos', 30, 'Erobere 30 wilde Gebiete'], ['Einer gegen alle', 'vier', 5, 'Gewinne 5-mal gegen drei andere Armeen']
  ];
  const LOOKS = { '': 'Soldaten', ritter: 'Ritter', piraten: 'Piraten', roboter: 'Roboter', astronaut: 'Astronauten' }, lookFrei = l => !l || ERFOLGE.some(e => e[4] === l && stand.erfolge.includes(e[0]));
  const generalFrei = id => { const a = R.GENERAELE[id].ab; return !a || Object.keys(a).every(w => zahl(w) >= a[w]); };
  function erfolgePruefen() { // gibt die neuen zurück
    const neu = ERFOLGE.filter(e => !stand.erfolge.includes(e[0]) && zahl(e[1]) >= e[2]); neu.forEach(e => { stand.erfolge.push(e[0]); stand.orden += 20; }); return neu;
  }
  function portrait(l, id, wer = 1) { l.width = l.height = 156; const g = l.getContext('2d'); g.scale(1.56, 1.56); g.translate(50, 55); g.scale(1.02, 1.02); Z.PORTRAIT[id](g, F[wer]); }
  let sammlungVon = null;
  function blatt(titel, von) { sammlungVon = von; $('sTitel').textContent = titel; $('stuecke').innerHTML = ''; zeige('sammlung'); $('stuecke').scrollTop = 0; }
  function karte(html, klasse) { const d = document.createElement('div'); d.className = 'teil ' + klasse; d.innerHTML = html; $('stuecke').append(d); return d; }
  function generaele(von) {
    blatt('General', von);
    for (const id in R.GENERAELE) {
      const a = R.GENERAELE[id], frei = generalFrei(id), jetzt = id === stand.general, ab = a.ab && (a.ab.bosse ? `Besiege ${a.ab.bosse} ${a.ab.bosse > 1 ? 'Bosse' : 'Boss'} (${Math.min(zahl('bosse'), a.ab.bosse)} von ${a.ab.bosse})` : `Gewinne ${a.ab.feldzuege} ${a.ab.feldzuege > 1 ? 'Feldzüge' : 'Feldzug'} (${Math.min(zahl('feldzuege'), a.ab.feldzuege)} von ${a.ab.feldzuege})`);
      const d = karte(`<canvas></canvas><b>${a.name}</b><button>${jetzt ? 'Dabei' : frei ? 'Wählen' : 'Gesperrt'}</button><span class="matt">${frei ? a.immer : ab}</span><p><b>${a.kann}:</b> ${a.text}</p>`, (jetzt ? 'jetzt' : '') + (frei ? '' : ' zu')); d.id = 'general-' + id; portrait(d.querySelector('canvas'), id);
      const k = d.querySelector('button'); k.disabled = !frei || jetzt; k.onclick = () => { stand.general = id; sichern(); klang([523, 659]); const y = $('stuecke').scrollTop; generaele(von); $('stuecke').scrollTop = y; };
    }
  }
  function sammlung(von) {
    blatt('Sammlung', von); const h = t => { const e = document.createElement('h3'); e.textContent = t; $('stuecke').append(e); }; h('Deine Armee');
    const l = document.createElement('div'); l.id = 'looks'; $('stuecke').append(l);
    for (const id in LOOKS) {
      const b = document.createElement('button'), frei = lookFrei(id), e = ERFOLGE.find(e => e[4] === id); b.disabled = !frei; b.dataset.look = id; b.className = (id === stand.look ? 'jetzt' : '') + (frei ? '' : ' zu'); b.innerHTML = `<canvas></canvas>${LOOKS[id]}<small>${frei ? (id === stand.look ? 'Im Einsatz' : 'Antippen') : e[3]}</small>`;
      const k = b.querySelector('canvas'), g = (k.width = k.height = 192, k.getContext('2d')); g.scale(2.1, 2.1); g.translate(42, 82); Z.FIGUREN.soldat.malen(g, F[1], 0.7, true, id); b.onclick = () => { stand.look = id; sichern(); klang([523, 659]); sammlung(von); }; l.append(b);
    }
    h(`Erfolge: ${stand.erfolge.length} von ${ERFOLGE.length}`);
    for (const e of ERFOLGE) { const n = Math.min(e[2], zahl(e[1])), da = stand.erfolge.includes(e[0]); karte(`<i class="s">★</i><b>${e[0]}</b><span class="matt">${e[3]}${e[4] ? `. Bringt dir ${LOOKS[e[4]]}` : ''}</span><span class="stand">${da ? 'Geschafft' : n + ' von ' + e[2]}</span><div class="stufen"><i style="width:${(da ? 1 : n / e[2]) * 100}%"></i></div>`, 'erfolg' + (da ? ' da' : '')); }
  }

  // ---------- Ausbauen in der Schlacht ----------
  // Wirkung gegenüber der Stadt, direkt aus den Spielwerten gerechnet
  function wirkung(art) {
    const a = R.ARTEN[art], s = R.ARTEN.stadt, z = [];
    for (const [w, name] of [['wachstum', 'Soldaten'], ['abwehr', 'Abwehr']]) { const p = Math.round((a[w] / s[w] - 1) * 10) * 10; if (p) z.push([p > 0, `${p > 0 ? '+' : '−'}${Math.abs(p)} % ${name}`]); }
    if (art === 'turm') z.unshift([true, 'Schießt selbst']);
    return z.sort((x, y) => y[0] - x[0]);
  }
  function halten(id) { if (!runde) spiel.halt = id; else if (id !== haltAlt) runde.befehl(['halt', id]); haltAlt = id; }
  function bauZeigen() {
    const k = $('bau'), g = spiel && spiel.gebiete[bauId]; if (!g || g.besitzer !== ich || g.art !== 'stadt' || !laeuft || spiel.sieger) { bauId = -1; k.hidden = true; if (spiel) halten(-1); return; }
    halten(bauId);
    if (+k.dataset.id !== bauId || k.hidden) {
      k.dataset.id = bauId; k.innerHTML = ''; k.hidden = false;
      for (const art of spiel.bau) {
        const b = document.createElement('button'), l = document.createElement('canvas'), n = spiel.bauPreis(art, ich); l.width = l.height = 144; const c2 = l.getContext('2d'); c2.scale(1.05, 1.05); c2.translate(68, 105); Z.HAEUSER[art](c2, F[ich]);
        b.append(l, { kaserne: 'Kaserne', burg: 'Burg', turm: 'Turm' }[art]); const p = document.createElement('b'); p.textContent = n; b.append(p); const wirkt = wirkung(art); for (const [gut, t] of wirkt) { const s = document.createElement('small'); s.textContent = t; if (gut) s.className = 'gut'; b.append(s); } b.dataset.art = art; b.setAttribute('aria-label', `${R.ARTEN[art].name} für ${n} Soldaten bauen: ${wirkt.map(z => z[1]).join(', ')}`); b.onclick = () => { if (tun(['bau', bauId, art])) { bauId = -1; bauZeigen(); } }; k.append(b);
      }
      const o = { x: OX + g.x * M / dpr, y: OY + g.y * M / dpr }, w = k.offsetWidth, h = k.offsetHeight, hoch = o.y - 62 * M / dpr - h; k.style.left = Math.max(8, Math.min(B - w - 8, o.x - w / 2)) + 'px'; k.style.top = (hoch > 70 ? hoch : Math.max(70, Math.min(o.y + 70 * M / dpr, $('unten').offsetTop - h - 8))) + 'px';
    }
    k.querySelectorAll('button').forEach(b => { b.disabled = g.zahl < spiel.bauPreis(b.dataset.art, ich) + 1; });
  }

  // ---------- Werkstatt ----------
  const ordenZeigen = () => document.querySelectorAll('.orden:not(.preis)').forEach(o => { o.textContent = stand.orden; });
  const BILD = { start: ['soldat', 0.6], wachstum: ['kaserne', 0.42], abwehr: ['burg', 0.35], tempo: ['reiter', 0.45], hilfe: ['springer', 0.34], bomben: ['flieger', 0.26], funk: null };
  function werkbild(l, id) {
    l.width = l.height = 156; const g = l.getContext('2d'), b = BILD[id]; g.scale(3, 3); g.translate(26, 26);
    if (!b) { // Funkgerät
      Z.form(g, '#d8dbe0', q => q.roundRect(9, -24, 3, 22, 1), 1.5); Z.form(g, F[1].f, q => q.roundRect(-18, -6, 36, 26, 4), 2); Z.form(g, '#1b1a22', Z.oval(-7, 7, 8)); Z.form(g, F[1].h, Z.oval(-7, 7, 4)); Z.form(g, '#ffd23f', q => q.roundRect(5, 0, 10, 6, 1), 1.5); Z.form(g, '#fff', Z.oval(10, 13, 2.6), 1.5); return;
    }
    const f = Z.FIGUREN[b[0]]; if (b[0] === 'flieger') g.rotate(-0.8); else g.translate(0, f ? 24 - (f.h - f.y) * b[1] * 0.6 : 20); g.scale(b[1], b[1]); if (f) f.malen(g, F[1], 0.6); else Z.HAEUSER[b[0]](g, F[1]);
  }
  let werkVon = null;
  function werkstatt(von) {
    werkVon = von; $('teile').innerHTML = '';
    for (const id in R.WERKSTATT) {
      const w = R.WERKSTATT[id], n = stand.ausbau[id] || 0, voll = n >= R.MAXSTUFE, zu = w.ab && stand.neu < w.ab, p = R.preis(n), d = document.createElement('div'); d.className = 'teil'; d.id = 'teil-' + id;
      d.innerHTML = `<canvas></canvas><b>${w.name}${n ? ` <small>Stufe ${n}</small>` : ''}</b><button>${zu ? 'Gesperrt' : voll ? 'Fertig' : `<span class="orden preis">${p}</span>`}</button><span class="matt">${zu ? 'Kommt im Lauf des Spiels dazu' : n ? w.text(n * w.je) : voll ? '' : 'Nächste Stufe: ' + w.text(w.je)}</span><div class="stufen"><i style="width:${n / R.MAXSTUFE * 100}%"></i></div>`;
      const k = d.querySelector('button'); k.disabled = zu || voll || stand.orden < p; k.setAttribute('aria-label', w.name + (zu ? ' gesperrt' : voll ? ' fertig ausgebaut' : ` verbessern für ${p} Orden`)); werkbild(d.querySelector('canvas'), id);
      k.onclick = () => { if (stand.orden < p) return; stand.orden -= p; stand.ausbau[id] = n + 1; sichern(); klang([440, 660, 880]); const y = $('teile').scrollTop; werkstatt(von); $('teile').scrollTop = y; };
      $('teile').append(d);
    }
    zeige('werkstatt');
  }
  const werkAusFenster = ['Werkstatt', () => werkstatt(() => zeige('fenster'))];

  function fertig() {
    if (runde) return mehr.fertig();
    laeuft = false; bauId = -1; bauZeigen();
    const m = mission, dauer = minuten(spiel.zeit), sieg = spiel.sieger === 1, imFeldzug = m.feld !== undefined, st = spiel.sterne(), wieder = m.nochmal || (m.tag && stand.tag.fertig), warum = sieg ? '' : { halten: 'Dein Hauptquartier ist gefallen. ', konvoi: 'Der Konvoi wurde zerstört. ' }[spiel.grund] || '';
    let l = R.lohn(m.stufe, sieg, m.ziel); if (sieg && wieder) l = Math.round(l / 4); else if (sieg && m.tag) l *= 2;
    const gesperrt = Object.keys(R.GENERAELE).filter(id => !generalFrei(id)), z = stand.zahlen, plus = (w, n) => { z[w] = (z[w] || 0) + n; }; plus('dinos', spiel.zaehler.dinos); plus('bauten', spiel.zaehler.bauten);
    if (sieg) { plus('siege', 1); if (m.ziel === 'boss') plus('bosse', 1); if (st[2]) plus('ohne', 1); if (spiel.armeen.length > 3) plus('vier', 1); if (m.tag && !stand.tag.fertig) plus('tage', 1); }
    let sterne = null; const alt = imFeldzug && welt.wem(m.feld);
    if (sieg && imFeldzug) { // jeder neue Stern nach dem ersten bringt 5 Orden extra
      const n = st.filter(Boolean).length, vor = alt === 1 ? sternStand(m.feld) : [0, m.stufe]; l += 5 * Math.max(0, n - Math.max(1, vor[0]));
      (stand.sterne[stand.feldzug] = stand.sterne[stand.feldzug] || {})[m.feld] = [Math.max(n, vor[0]), vor[1]]; sterne = sternZiele().map((t, i) => [st[i], t[0].toUpperCase() + t.slice(1)]);
    }
    stand.orden += l; klang(sieg ? [392, 494, 587, 784] : [294, 247, 196], 0.07); const bekommen = ` Du bekommst ${l} Orden.`, wechseln = ['General wechseln', () => generaele(() => zeige('fenster'))];
    let zeigen;
    if (imFeldzug) {
      if (!m.nochmal) { stand.welt[m.feld] = sieg ? 1 : 2; stand.pech = sieg ? 0 : stand.pech + 1; } else m.pech = sieg ? 0 : (m.pech || 0) + 1;
      const karte = () => weltZeigen(m.feld, alt), alles = !m.nochmal && welt.erobert() === welt.w.gebiete.length, nochmal = ['Noch einmal', () => start(m)];
      if (sieg && alles) { if (stand.feldzug === R.FELDZUEGE) stand.fertig = true; stand.offen = Math.min(R.FELDZUEGE, Math.max(stand.offen, stand.feldzug + 1)); }
      if (sieg && alles) zeigen = ['Die Welt gehört dir!', 'Du hast die Hauptstadt des Gegners erobert und den Feldzug „' + welt.w.name + '“ gewonnen.' + bekommen, [stand.feldzug < R.FELDZUEGE ? ['Nächster Feldzug', () => feldzugWaehlen(stand.feldzug + 1)] : ['Alle Feldzüge', feldzuege], ['Weltkarte ansehen', karte], werkAusFenster]];
      else if (sieg) zeigen = ['Gewonnen!', `${m.name} ${m.nochmal ? 'hast du wieder geschafft' : 'gehört jetzt dir'}, nach ${dauer} Minuten.${bekommen}`, [['Zur Weltkarte', karte], werkAusFenster].concat(m.nochmal && !st.every(Boolean) ? [nochmal] : [])];
      else zeigen = ['Verloren', `${warum}${m.nochmal ? m.name + ' bleibt trotzdem deins.' : m.name + ' geht an den Gegner.'} Beim nächsten Versuch lässt der Gegner etwas nach.${bekommen}`, [nochmal, werkAusFenster, ['Zur Weltkarte', karte], wechseln]];
    } else if (m.tag) {
      if (sieg) stand.tag.fertig = true; else stand.tag.pech++;
      zeigen = sieg ? ['Tagesinsel geschafft!', `${m.name}, in ${dauer} Minuten.${bekommen} Morgen wartet eine neue Insel.`, [['Zum Menü', menue], werkAusFenster]] : ['Verloren', `${warum}Beim nächsten Versuch lässt der Gegner etwas nach.${bekommen}`, [['Noch einmal', () => start(m)], werkAusFenster, ['Zum Menü', menue], wechseln]];
    } else {
      if (sieg) { stand.rekord = Math.max(stand.rekord, m.endlos); stand.endlos = Math.max(stand.endlos, m.endlos + 1); stand.endlosPech = 0; } else stand.endlosPech++;
      zeigen = sieg ? ['Gewonnen!', `Insel ${m.endlos} geschafft in ${dauer} Minuten. Die nächste wird etwas schwerer.${bekommen}`, [['Insel ' + (m.endlos + 1), () => start({ endlos: m.endlos + 1 })], werkAusFenster, ['Zum Menü', menue]]]
        : ['Verloren', `${warum}Insel ${m.endlos} geht an den Gegner. Beim nächsten Versuch lässt er etwas nach.${bekommen}`, [['Noch einmal', () => start(m)], werkAusFenster, ['Zum Menü', menue], wechseln]];
    }
    const neu = erfolgePruefen().map(e => `Erfolg: ${e[0]}! 20 Orden extra${e[4] ? `. Neuer Look: ${LOOKS[e[4]]}` : ''}`).concat(gesperrt.filter(generalFrei).map(id => `Neuer General: ${R.GENERAELE[id].name}!`)); sichern();
    fenster(...zeigen, sterne, neu.join('\n'));
  }

  // ---------- Steuerung ----------
  const inWelt = e => ({ x: (e.clientX - OX) * dpr / M, y: (e.clientY - OY) * dpr / M });
  function bewegt(e) {
    finger = inWelt(e); const px = dpr / M;
    // Eigene Gebiete, über deren Gebäude der Finger hinwegzieht, schicken mit
    for (const k of spiel.gebiete) if (k.besitzer === ich && !wahl.has(k.id) && Math.hypot(k.x - finger.x, k.y - finger.y) < 30 * px) { wahl.add(k.id); anker = k.id; }
    if (!wahl.has(anker)) anker = wahl.size ? [...wahl].pop() : -1; // Startgebiet ging unterwegs verloren
    ziel = anker < 0 ? -1 : spiel.zielSuchen(anker, [...wahl], finger.x, finger.y, px);
  }
  function getippt(k, zeit) { // Zeit der Berührung zählt, damit es auch bei Rucklern klappt
    if (griffAb.doppelt) { tippWeg(); return ausbauen(k); }
    if (griffAb.offen >= 0) return tippWeg(); // hat nur das Baumenü geschlossen
    tippWeg(); const sp = spiel; tipp = { k, zeit, uhr: setTimeout(() => { if (spiel === sp && laeuft && sp.gebiete[k].besitzer === ich && sp.gebiete[k].route !== null && tun(['ende', k])) { sagen('Route beendet.', 3); klang([392, 294], 0.03); } }, 450) };
  }
  function ausbauen(k) {
    const g = spiel.gebiete[k]; if (g.besitzer !== ich) return;
    if (!spiel.bau.length) return sagen('Ausbauen lernst du bald. Dafür brauchst du zuerst Kasernen.', 3);
    if (g.art !== 'stadt') return sagen('Hier steht schon etwas Besonderes. Ausbauen kannst du nur Städte.', 3);
    bauId = k; bauZeigen(); klang([523, 659], 0.03);
    const n = Math.min(...spiel.bau.map(a => spiel.bauPreis(a, ich))) + 1; if (g.zahl < n) sagen(`Noch zu wenig Soldaten: Du brauchst mindestens ${n}. Solange das Menü offen ist, bleiben alle hier.`, 5);
  }
  function einsatzWaehlen() {
    const g = spiel.gebietBei(finger.x, finger.y);
    if (g < 0 || (spiel.darf(modus, g, ich) && tun(['einsatz', modus, g]))) { modus = null; hinweisBis = 0; } else sagen(modus === 'hilfe' ? 'Fallschirmjäger landen nur in deinen eigenen Gebieten.' : 'Bomben gehen nur auf fremde Gebiete.', 3);
    lage();
  }
  // Große Karte: neben dem eigenen Land schieben, mit zwei Fingern zoomen
  const haende = new Map(); let schub = null, kneif = false;
  function gezogen(e) { // true = war Schieben oder Zoomen
    const h = haende.get(e.pointerId); if (!h || !gross()) return false; const dx = e.clientX - h.x, dy = e.clientY - h.y, alt = [...haende.values()].map(p => ({ ...p })); h.x = e.clientX; h.y = e.clientY;
    if (kneif) {
      if (haende.size < 2 || !laeuft) return true; const [a, b] = [...haende.values()], w = p => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), mitte = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      kamera(mitte.x - (alt[0].x + alt[1].x) / 2, mitte.y - (alt[0].y + alt[1].y) / 2, w([a, b]) / Math.max(20, w(alt)), mitte); return true;
    }
    if (!schub || schub.id !== e.pointerId) return false; schub.weit += Math.hypot(dx, dy); if (laeuft && schub.weit > 8) kamera(dx, dy, 1); return true;
  }
  function losgelassen(e) {
    haende.delete(e.pointerId); if (kneif) { if (!haende.size) kneif = false; return true; }
    if (!schub || schub.id !== e.pointerId) return false; const kurz = schub.weit <= 8; schub = null; if (kurz && modus && laeuft && spiel) einsatzWaehlen(); return true;
  }
  feld.addEventListener('pointerdown', e => {
    if (aufWelt) return welt.runter(e);
    if (gross() && laeuft) { // zweiter Finger: zoomen statt wischen
      haende.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (haende.size > 1) { zeiger = null; schub = null; kneif = true; wahl.clear(); ziel = -1; tippWeg(); return; }
    }
    if (!spiel || !laeuft || (zeiger !== null && !e.isPrimary)) return; const offen = bauId; bauId = -1; bauZeigen();
    wahl.clear(); zeiger = null; finger = inWelt(e); if (modus && !gross()) return einsatzWaehlen();
    const k = modus ? -1 : spiel.startSuchen(finger.x, finger.y, dpr / M * (gross() ? 0.5 : 1), ich); if (k < 0) { if (gross()) schub = { id: e.pointerId, weit: 0 }; return; }
    zeiger = e.pointerId; try { feld.setPointerCapture(zeiger); } catch (x) { /* nicht nötig */ } wahl.add(k); ziel = anker = k; griffAb = { x: e.clientX, y: e.clientY, weit: 0, offen, doppelt: !!tipp && tipp.k === k && e.timeStamp - tipp.zeit < 450 }; if (griffAb.doppelt) clearTimeout(tipp.uhr);
  });
  feld.addEventListener('pointermove', e => { if (aufWelt) return welt.zieht(e); if (gezogen(e)) return; if (e.pointerId === zeiger && laeuft) { griffAb.weit = Math.max(griffAb.weit, Math.hypot(e.clientX - griffAb.x, e.clientY - griffAb.y)); bewegt(e); } });
  feld.addEventListener('pointerup', e => {
    if (aufWelt) return welt.hoch(e); if (losgelassen(e)) return;
    if (e.pointerId !== zeiger) return; zeiger = null;
    if (spiel && laeuft) {
      if (griffAb.weit < 18) { // zweimal tippen öffnet das Baumenü, einmal tippen beendet die Route
        const k = [...wahl][0]; wahl.clear(); ziel = -1; if (k !== undefined) getippt(k, e.timeStamp); return;
      }
      tippWeg();
      bewegt(e); let ok = false;
      if (ziel >= 0) wahl.forEach(id => { if (id !== ziel && spiel.gebiete[id].besitzer === ich && spiel.weg(id, ziel) && tun(['route', id, ziel, stand.menge])) ok = true; });
      if (ok) {
        gesendet++; klang([523], 0.03);
        if (gesendet === 1 && stand.gespielt < 3) { // nur in den ersten drei Missionen erklären
          stand.gespielt++; sichern(); sagen('Gut so! Die Truppen gehen jetzt immer dorthin. Tippe das Startgebiet an, um das zu beenden.', 6);
          folgt.push('Du eroberst ein Gebiet, wenn mehr Truppen ankommen, als dort stehen.');
        }
      }
    }
    wahl.clear(); ziel = -1;
  });
  feld.addEventListener('pointercancel', () => { haende.clear(); schub = null; kneif = false; welt.ab(); zeiger = null; wahl.clear(); ziel = -1; });
  GRIFFE.forEach(w => { $(w).onclick = () => {
    if (!spiel || !laeuft) return;
    if (spiel.befehl[ich] < R.EINSATZ[w].preis) sagen('Noch nicht genug Befehlspunkte. Der gelbe Balken muss sich erst füllen.', 3);
    else { modus = modus === w ? null : w; erklaert.griff = 1; sagen(modus ? (w === 'bomben' ? 'Tippe auf ein fremdes Gebiet.' : 'Tippe auf eins deiner Gebiete.') : '', 0); }
    lage();
  }; });
  function mengeZeigen() { document.querySelectorAll('#menge button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === stand.menge)); }
  document.querySelectorAll('#menge button').forEach(b => { b.onclick = () => {
    stand.menge = +b.dataset.m; sichern();
    mengeZeigen();
  }; });
  const seite = rot => { stand.rot = rot; sichern(); Z.farbe(rot); seiteZeigen(); neueDemo(); };
  $('rot').onclick = () => seite(true); $('blau').onclick = () => seite(false); $('feldzug').onclick = () => weltZeigen(); $('endlos').onclick = () => start({ endlos: stand.endlos });
  $('tag').onclick = tagesinsel; $('zuGeneral').onclick = () => generaele(menue); $('zuSammlung').onclick = () => sammlung(menue); $('sZurueck').onclick = () => sammlungVon();
  $('wGeneral').onclick = () => generaele(() => { portrait($('wGeneral').firstChild, stand.general); zeige('welt'); });
  document.querySelectorAll('#armeen button').forEach(b => { b.onclick = () => { stand.armeen = +b.dataset.a; sichern(); armeenZeigen(); klang([523]); }; });
  $('general').onclick = () => { if (!spiel || !laeuft) return; const k = spiel.kopf[ich]; if (k.ruhe > 0) sagen(`${R.GENERAELE[k.general].name} braucht noch ${Math.ceil(k.ruhe)} Sekunden.`, 2); else tun(['general']); lage(); };
  $('zuWerkstatt').onclick = () => werkstatt(menue); $('weltWerkstatt').onclick = () => werkstatt(() => zeige('welt')); $('werkZurueck').onclick = () => werkVon(); $('listeZurueck').onclick = () => weltZeigen();
  $('weltMenue').onclick = menue; $('angriff').onclick = () => { const id = $('angriff').feld; if (id < 0) feldzuege(); else if (welt.angreifbar(id)) start({ feld: id }); else if (welt.wem(id) === 1) start({ feld: id, nochmal: true, pech: 0 }); }; $('pauseKnopf').onclick = pause;
  $('ton').onclick = () => { stand.ton = !stand.ton; sichern(); $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; klang([523]); };
  $('datenschutz').onclick = () => fenster('Datenschutz', 'Der Anbieter bekommt keine Daten. Spielstand und Einstellungen liegen nur auf deinem Gerät. Im Mehrspieler verbinden sich die Handys direkt über Bluetooth oder euer WLAN, ganz ohne Server. Dabei gehen nur dein Spielername, dein General und deine Spielzüge an die Mitspieler. Ist die Android-Sicherung eingeschaltet, kann Android den Spielstand in deinem eigenen Google-Konto sichern. Vollständige Erklärung: github.com/phillhf/sporenflut', [['Zurück', menue]]);
  // Zurück-Taste von Android: true = hier erledigt, false = App verlassen
  window.zurueckTaste = () => {
    if (runde || !$('mehr').hidden) { if (bauId >= 0) { bauId = -1; bauZeigen(); } else if (modus) { modus = null; lage(); } else mehr.zurueck(); return true; }
    if (!$('feldzuege').hidden) { weltZeigen(); return true; }
    if (!$('werkstatt').hidden) { werkVon(); return true; }
    if (!$('sammlung').hidden) { sammlungVon(); return true; }
    if (spiel) { if (bauId >= 0) { bauId = -1; bauZeigen(); } else if (modus) { modus = null; lage(); } else if (laeuft) pause(); else if (spiel.sieger) { if (mission.feld !== undefined) weltZeigen(); else menue(); } else weiter(); return true; }
    if ($('start').hidden) { menue(); return true; } return false;
  };
  window.pausieren = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('resize', masse);
  // ---------- Mehrspieler ----------
  const mehr = window.Mehrspieler({ $, F, Z, R, stand, sichern, zeige, fenster, menue, portrait, klang, sagen,
    setze(r) { runde = r; if (!r) { ich = 1; kam = null; $('hud').className = ''; } },
    laeuft(an) { if (laeuft === an) return; laeuft = an; if (!an) { wahl.clear(); zeiger = null; ziel = -1; modus = null; bauId = -1; haende.clear(); schub = null; kneif = false; bauZeigen(); } },
    beginnen() { // Karte ist da
      spiel = runde.spiel; ich = runde.ich; aufWelt = false; mission = { mehr: true, name: 'Mehrspieler' }; kam = null; haltAlt = -1; leeren(); gesendet = 0; uhr = 0; schussTakt = 0; hinweisBis = 0; erklaert = {};
      GRIFFE.forEach(w => { $(w).hidden = false; }); $('unten').className = ''; $('unten').style.gridTemplateColumns = ''; portrait($('general').firstChild, spiel.kopf[ich].general, ich); $('hud').className = 'gross'; masse(); folgt.push('Zwei Finger zoomen. Neben deinem Land kannst du die Karte schieben.');
    },
    ersetzen() { spiel = runde.spiel; ich = runde.ich; haltAlt = -1; schmutzig = true; wellen = []; wache = []; },
    raeumen() { spiel = null; laeuft = false; bauId = -1; $('bau').hidden = true; kam = null; neueDemo(); }
  });
  $('mehrspieler').onclick = mehr.oeffnen;
  window.krieg = { mehr, get runde() { return runde; }, get kam() { return kam; }, get ich() { return ich; }, heute, generaele, sammlung, menue, get spiel() { return spiel; }, welt, feldzugWaehlen, start, weltZeigen, stand, ort: k => ({ x: OX + k.x * M / dpr, y: OY + k.y * M / dpr }) };
  welt.laden(stand.feldzug); if (!stand.welt[welt.w.heimat]) weltAnfang();
  if (stand.offen < 2 && welt.erobert() === welt.w.gebiete.length) stand.offen = 2;
  if (stand.orden === null) { // Siege aus der Zeit vor der Werkstatt nachträglich belohnen
    stand.orden = 0; for (let s = 1; s < welt.erobert(); s++) stand.orden += R.lohn(s, true); for (let s = 1; s < stand.endlos; s++) stand.orden += R.lohn(s, true); sichern();
  }
  if (!stand.nachholen) { stand.nachholen = [8, 10].filter(n => n <= stand.neu); sichern(); }
  if (!stand.zahlen) { // Bisheriges nachträglich zählen
    let siege = stand.endlos - 1, bosse = 0; for (const k in stand.welten) for (const g of R.weltBauen(+k).gebiete) if (stand.welten[k][g.id] === 1) { siege++; if (g.ziel === 'boss') bosse++; }
    stand.zahlen = { siege: siege - Object.keys(stand.welten).length, bosse }; for (let n = 4; n < stand.endlos; n++) if (R.zielFuer(n) === 'boss') stand.zahlen.bosse++;
  }
  erfolgePruefen(); sichern();
  Z.farbe(stand.rot); mengeZeigen(); menue(); requestAnimationFrame(bildlauf);
})();
