// Anzeige, Steuerung, Menüs, Klang und Spielstand
(function () {
  'use strict';
  const R = window.Regeln, Z = window.Bilder, F = Z.F, $ = id => document.getElementById(id);
  const feld = $('feld'), c = feld.getContext('2d'), WILD = '#7fa650';

  // ---------- Spielstand ----------
  let stand = { rot: true, ton: true, menge: 0.5, welt: {}, gespielt: 0, pech: 0, endlos: 1, endlosPech: 0, rekord: 0, neu: 0, orden: null, ausbau: {} };
  try { stand = Object.assign(stand, JSON.parse(localStorage.getItem('spielzeugkrieg'))); } catch (e) { /* neuer Spielstand */ }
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
  let teile = [], wellen = [], wache = [], uhr = 0, ende = 0, gesendet = 0, wackel = 0, hinweisBis = 0, erklaert = {}, schussTakt = 0;

  function leinwand(b, h) { const l = document.createElement('canvas'); l.width = Math.max(1, Math.ceil(b)); l.height = Math.max(1, Math.ceil(h)); return l; }
  const PHASEN = [0, 0.7, 1, 0.7, 0, -0.7, -1, -0.7];
  function figur(art, wer, phase) {
    const s = art + wer + phase; if (bilder[s]) return bilder[s];
    const d = Z.FIGUREN[art], l = leinwand(d.b * M, d.h * M), g = l.getContext('2d');
    g.scale(M, M); g.translate(d.b / 2, d.y); d.malen(g, F[wer], PHASEN[phase]); return (bilder[s] = l);
  }
  function gebaeude(art, wer) { // 170 Einheiten groß, Boden bei y = 143
    const s = 'haus' + art + wer; if (bilder[s]) return bilder[s];
    const l = leinwand(170 * M, 170 * M), g = l.getContext('2d');
    g.scale(M * 1.12, M * 1.12); g.translate(75.9, 128); Z.form(g, '#0003', Z.oval(4, 8, 60, 13)); Z.HAEUSER[art](g, F[wer]); return (bilder[s] = l);
  }
  function setze(art, wer, x, y, phase, links, gross) {
    const d = Z.FIGUREN[art], b = figur(art, wer, phase), k = gross || 1;
    c.save(); c.translate(x, y); c.scale(links ? -k : k, k); c.drawImage(b, -d.b / 2, -d.y, d.b, d.h); c.restore();
  }
  function kartenbild(sp) {
    pfade = sp.gebiete.map(g => Z.pfad(g.form, true)); const kueste = sp.kueste.map(k => Z.pfad(k)), rnd = R.zufall(sp.nr + 500);
    meer = leinwand(B * dpr, H * dpr); let g = meer.getContext('2d');
    g.setTransform(M, 0, 0, M, OX * dpr, OY * dpr); Z.untergrund(g, pfade, kueste, rnd, 1, 150);
    deko = leinwand(B * dpr, H * dpr); g = deko.getContext('2d'); g.setTransform(M, 0, 0, M, OX * dpr, OY * dpr);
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
    land = leinwand(B * dpr, H * dpr); schmutzig = true;
  }
  const bodenfarbe = g => (g.art === 'wild' ? WILD : F[g.besitzer].land);
  function landMalen(sp) { // nur wenn sich ein Besitzer ändert oder Farbe gerade über das Land läuft
    const g = land.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, land.width, land.height); g.setTransform(M, 0, 0, M, OX * dpr, OY * dpr); g.lineJoin = g.lineCap = 'round';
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
    const l = Math.min(...xs) - 12, r = Math.max(...xs) + 12, o = Math.min(...ys) - 40, u = Math.max(...ys) + 28;
    const oben = spiel ? 104 : 20, unten = spiel ? 126 : 20, m = Math.min(B / (r - l), (H - oben - unten) / (u - o), B / 560);
    M = m * dpr; OX = B / 2 - (l + r) / 2 * m; OY = oben + (H - oben - unten) / 2 - (o + u) / 2 * m;
    bilder = {}; meer = null;
  }

  // ---------- Figuren, die in den Gebieten herumlaufen ----------
  function wachen(sp, dt) {
    if (wache.length !== sp.gebiete.length) wache = sp.gebiete.map(() => []);
    sp.gebiete.forEach((g, i) => {
      const w = wache[i], wild = g.art === 'wild', soll = Math.min(g.plaetze.length, wild ? 3 : 8, Math.ceil(g.zahl / (wild ? 7 : 4)));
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
      if (modus && sp.darf(modus, g.id, 1)) { c.strokeStyle = 'rgba(255,255,255,' + (0.6 + Math.sin(uhr * 7) * 0.35) + ')'; c.lineWidth = 11; c.stroke(pfade[g.id]); }
      if (wahl.has(g.id)) { c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(pfade[g.id]); }
    }
    if (wahl.size && ziel >= 0 && !wahl.has(ziel)) {
      c.fillStyle = '#ffffff40'; c.fill(pfade[ziel]); c.strokeStyle = '#ffd23f'; c.lineWidth = 12; c.stroke(pfade[ziel]);
      c.lineWidth = 13; c.setLineDash([26, 20]); c.lineDashOffset = -uhr * 90;
      wahl.forEach(id => (sp.weg(id, ziel) || []).forEach(s => {
        const k = sp.kanten[s.kante], vor = s.zu === k.b;
        c.beginPath(); c.moveTo(vor ? k.ax : k.bx, vor ? k.ay : k.by); c.quadraticCurveTo(k.cx, k.cy, vor ? k.bx : k.ax, vor ? k.by : k.ay); c.stroke();
      }));
      c.setLineDash([]);
    }
    for (const e of sp.einsaetze) { // Zielmarke am Boden
      const g = sp.gebiete[e.ziel]; c.strokeStyle = e.was === 'bomben' ? '#ffd23f' : '#fff'; c.lineWidth = 8; c.setLineDash([22, 16]); c.lineDashOffset = uhr * 60;
      c.beginPath(); c.arc(g.x, g.y, 84 + Math.sin(uhr * 9) * 5, 0, 7); c.stroke(); c.setLineDash([]);
    }
  }
  function aufstellung(sp) { // Alles, was steht oder läuft, von hinten nach vorn
    const l = [], TAKT = { dino: 7, reiter: 17 };
    sp.gebiete.forEach((g, i) => {
      const wild = g.art === 'wild', k = 1 + g.blitz * 0.05;
      l.push({ y: g.y + 6, m: () => c.drawImage(gebaeude(g.art, g.besitzer), g.x - 85 * k, g.y + 12 - 143.4 * k, 170 * k, 170 * k) });
      (wache[i] || []).forEach(f => l.push({ y: f.y, m: () => setze(wild ? 'dino' : 'soldat', g.besitzer, f.x, f.y, Math.floor(f.lauf / (wild ? 5 : 4)) % 8, f.links, wild ? 0.72 : 0.86) }));
    });
    for (const t of sp.truppen) {
      const k = sp.kanten[t.weg[t.i].kante], vor = t.von === k.a, s = vor ? t.s : 1 - t.s, p = R.punkt(k, s), q = R.punkt(k, Math.min(1, s + 0.02)), v = R.punkt(k, Math.max(0, s - 0.02));
      const dx = (q.x - v.x) * (vor ? 1 : -1), dy = (q.y - v.y) * (vor ? 1 : -1), n = Math.hypot(dx, dy) || 1, a = t.seite * 21, x = p.x - dy / n * a, y = p.y + dx / n * a;
      if (t.links === undefined || Math.abs(dx / n) > 0.12) t.links = dx < 0;
      l.push({ y, m: () => setze(t.art, t.wem, x, y, Math.floor(uhr * (TAKT[t.art] || 12) + t.seite * 2 + 8) % 8, t.links, t.art === 'dino' ? 0.9 : 1) });
    }
    l.sort((a, b) => a.y - b.y).forEach(o => o.m());
  }
  function schilder(sp) { // Truppenstärke
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 40px "Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif';
    for (const g of sp.gebiete) {
      const y = g.y + 36, z = Math.floor(g.zahl), b = z > 9 ? 66 : 52;
      c.fillStyle = '#1b1a22'; c.beginPath(); c.roundRect(g.x - b / 2 - 4, y - 25, b + 8, 50, 14); c.fill();
      c.fillStyle = g.art === 'wild' ? '#3f7d33' : g.besitzer ? F[g.besitzer].f : F[0].d; c.beginPath(); c.roundRect(g.x - b / 2, y - 21, b, 42, 11); c.fill();
      c.fillStyle = '#fff'; c.fillText(z, g.x, y + 2);
    }
  }
  function luft(sp) {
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
    const g = sp.gebiete.filter(g => g.besitzer === 1).sort((a, b) => b.zahl - a.zahl)[0]; if (!g) return;
    const n = g.nachbarn.find(n => !sp.gebiete[n.zu].besitzer) || g.nachbarn[0], ka = sp.kanten[n.kante], t = Math.min(1, (uhr % 2) / 1.3), p = R.punkt(ka, ka.a === g.id ? t : 1 - t);
    c.strokeStyle = '#fff'; c.lineWidth = 8; c.fillStyle = '#ffffff70'; c.beginPath(); c.arc(p.x, p.y, 38, 0, 7); c.fill(); c.stroke();
  }
  function malen(sp) {
    if (!meer) kartenbild(sp);
    if (schmutzig || wellen.length) landMalen(sp);
    const sx = Math.sin(uhr * 90) * wackel * 9 * dpr, sy = Math.cos(uhr * 77) * wackel * 7 * dpr;
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(meer, 0, 0); c.drawImage(land, sx, sy); c.drawImage(deko, sx, sy);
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
  const EREIGNIS = {
    gefallen(e, mit) { umfallen(e); if (mit && uhr > schussTakt) { const p = e.art === 'panzer'; schussTakt = uhr + 0.09; knall(p ? 0.16 : 0.05, p ? 0.25 : 0.07, 700); } },
    erobert(e, mit, g) {
      wellen = wellen.filter(w => w.id !== e.ziel); wellen.push({ id: e.ziel, x: g.x, y: g.y, r: 10, alt: e.wild ? WILD : F[e.vorher].land });
      wache[e.ziel] = []; streuen(g.x, g.y - 30, F[e.wem].f, 20, 260, 9); streuen(g.x, g.y - 30, '#ffd23f', 8, 260, 7); if (e.vorher === 1) wahl.delete(e.ziel);
      if (!mit) return;
      if (e.wem === 1) klang(e.wild ? [392, 523, 659, 784] : [392, 587]); else if (e.vorher === 1) klang([220, 165]);
      if (e.wild && e.wem === 1) sagen('Dinos besiegt! Du bekommst Verstärkung und Befehlspunkte.', 4);
    },
    einsatz(e, mit) { if (!mit) return; if (e.was === 'bomben') knall(0.12, 1.6, 160); if (e.wem === 2) sagen(e.was === 'bomben' ? 'Feindlicher Bomber im Anflug!' : 'Der Gegner schickt Fallschirmjäger.', 3); },
    bomben(e, mit, g) {
      for (let i = 0; i < 7; i++) { const x = g.x + (Math.random() - 0.5) * 150, y = g.y + (Math.random() - 0.5) * 110; streuen(x, y, '#4a4540', 3, 60, 24, true); streuen(x, y, '#ff7a2b', 4, 150, 18, true); streuen(x, y, '#ffd23f', 3, 190, 11); }
      if (g.besitzer !== e.wem) (wache[e.ziel] || []).splice(0).forEach(f => umfallen({ x: f.x, y: f.y, art: g.art === 'wild' ? 'dino' : 'soldat', wem: g.besitzer }));
      wackel = 0.5; if (mit) knall(0.5, 0.9, 110);
    },
    hilfe(e, mit, g) { streuen(g.x, g.y, '#fff', 12, 160, 8); if (mit) klang([523, 659, 784]); },
    notruf(e, mit) { if (mit && e.wem === 1) { sagen('Letztes Aufgebot! Deine Befehlspunkte sind voll. Wende das Blatt!', 6); klang([523, 523, 784], 0.08); } },
    streifzug(e, mit) { if (mit && !erklaert.streif) { erklaert.streif = 1; sagen('Ein Dino zieht los und plündert ein Nachbargebiet.', 4); } }
  };
  let zuletzt = 0, lageTakt = 0;
  function bildlauf(jetzt) {
    requestAnimationFrame(bildlauf);
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000 || 0), sp = spiel || demo; zuletzt = jetzt; if (aufWelt) return welt.zeichne(dt); if (!sp || !B) return;
    if (spiel ? laeuft : !document.hidden) {
      uhr += dt; sp.lauf(dt); wachen(sp, dt); wackel = Math.max(0, wackel - dt);
      for (const w of wellen) if ((w.r += dt * 420) > 330) schmutzig = true;
      wellen = wellen.filter(w => w.r <= 330); teile = teile.filter(t => (t.leben -= dt) > 0);
      for (const t of teile) { t.x += t.vx * dt; t.y += t.vy * dt; if (t.fall) { t.vy += t.fall * dt; t.dreh += t.dv * dt; } else { t.vx *= 0.94; t.vy *= 0.94; } }
    }
    for (const e of sp.ereignisse.splice(0)) EREIGNIS[e.typ](e, sp === spiel, sp.gebiete[e.ziel]);
    malen(sp);
    if (sp === demo) { if (demo.sieger) neueDemo(); return; }
    if ((lageTakt -= dt) <= 0) { lageTakt = 0.15; lage(); }
    if (spiel.sieger && laeuft && (ende += dt) > 1.2) fertig();
  }
  function sagen(text, sek) { $('hinweis').textContent = text; hinweisBis = uhr + sek; }
  const GRIFFE = ['bomben', 'hilfe'];
  function lage() {
    const g = [0, 0, 0], b = spiel.befehl[1]; spiel.gebiete.forEach(o => g[o.besitzer]++);
    $('levelname').textContent = `${mission.name} · ${g[1]} gegen ${g[2]}`;
    $('anteile').innerHTML = [1, 0, 2].map(i => (g[i] ? `<i style="flex:${g[i]};background:${F[i].f}"></i>` : '')).join('');
    $('befehl').firstChild.style.width = b + '%';
    GRIFFE.forEach(w => { const geht = b >= R.EINSATZ[w].preis; if (!geht && modus === w) modus = null; $(w).setAttribute('aria-disabled', !geht); $(w).setAttribute('aria-pressed', modus === w); });
    if (uhr <= hinweisBis || modus) return;
    if (!gesendet) $('hinweis').textContent = 'Wische von deinem Gebiet in ein Nachbargebiet.';
    else if (!erklaert.griff && spiel.frei.bomben && b >= R.EINSATZ.bomben.preis && uhr > 12) { erklaert.griff = 1; sagen('Du kannst eingreifen: Tippe unten auf Bomben oder Fallschirme.', 5); } else $('hinweis').textContent = '';
  }
  function leeren() { teile = []; wellen = []; wache = []; wahl.clear(); zeiger = null; ziel = -1; modus = null; ende = 0; wackel = 0; }
  function neueDemo() {
    demo = new R.Spiel(1 + Math.floor(Math.random() * 60)); let takt = 1; const alt = demo.lauf;
    demo.lauf = function (dt) { alt.call(this, dt); if ((takt -= dt) <= 0) { takt = 1.8; this.kiZug(1, 1.2); this.kiEingriff(1); } };
    for (let i = 0; i < 300; i++) { if (i % 50 === 0) demo.kiZug(1, 1.2); demo.schritt(R.SCHRITT); }
    demo.ereignisse.length = 0; leeren(); masse();
  }

  // ---------- Menüs ----------
  function zeige(name) { ordenZeigen(); for (const s of ['start', 'werkstatt', 'welt', 'fenster', 'hud']) $(s).hidden = s !== name; if (name === 'fenster') $('hud').hidden = !spiel; }
  // mission: { feld } im Feldzug, sonst { endlos: Nummer }
  function start(m) {
    const imFeldzug = m.feld !== undefined, stufe = imFeldzug ? welt.stufe() : m.endlos, finale = imFeldzug && m.feld === welt.w.haupt;
    mission = m; m.name = imFeldzug ? welt.w.gebiete[m.feld].name : 'Insel ' + m.endlos; m.stufe = stufe;
    const p = R.plan(stufe, imFeldzug ? stand.pech : stand.endlosPech, finale); aufWelt = false;
    spiel = new R.Spiel(imFeldzug ? 1000 + m.feld * 7 : 2000 + m.endlos, p, stand.ausbau); leeren(); gesendet = 0; uhr = 0; schussTakt = 0; hinweisBis = 0; erklaert = {}; laeuft = true;
    GRIFFE.forEach(w => { $(w).hidden = !spiel.frei[w]; }); $('unten').className = p.hilfe ? '' : 'ohne'; $('unten').style.gridTemplateColumns = p.hilfe && !p.bomben ? '1fr 96px' : '';
    masse(); zeige('hud'); lage();
    if (p.neu && stand.neu < stufe) { stand.neu = stufe; sichern(); sagen(p.neu, 8); }
  }
  const welt = window.Weltkarte({ feld, c, leinwand, stand, gewaehlt(id) {
      const g = welt.w.gebiete[id], n = welt.w.gebiete.length, geht = id >= 0 && welt.angreifbar(id); $('angriff').hidden = !geht; $('angriff').feld = id;
      $('kTitel').textContent = g ? g.name : welt.erobert() === n ? 'Die Welt gehört dir!' : 'Wähle ein Feld';
      $('kText').textContent = !g ? (welt.erobert() === n ? 'Du hast alle Felder erobert. Im Endlosmodus geht es weiter.' : 'Tippe auf ein Feld mit gelbem Stern.')
        : welt.wem(id) === 1 ? 'Dieses Feld gehört dir.' : geht ? (id === welt.w.haupt ? 'Die letzte Schlacht. ' : welt.wem(id) === 2 ? 'Vom Gegner besetzt. Hol es dir zurück! ' : '') + 'Schwierigkeit: ' + schwer(welt.stufe()) + (stand.pech ? ' (Gegner lässt nach)' : '')
        : id === welt.w.haupt ? 'Erobere zuerst alle anderen Felder.' : 'Zu weit weg. Du kannst nur Nachbarfelder angreifen.';
  } });
  const schwer = s => (s < 6 ? 'leicht' : s < 14 ? 'mittel' : s < 24 ? 'schwer' : 'sehr schwer');
  function weltZeigen(neu, alt) {
    spiel = null; laeuft = false; aufWelt = true; welt.masse(); zeige('welt'); const n = welt.w.gebiete, e = welt.erobert(), f = n.filter(g => welt.wem(g.id) === 2).length;
    $('weltstand').textContent = `${e} von ${n.length}`; $('weltbalken').innerHTML = `<i style="flex:${e};background:${F[1].f}"></i><i style="flex:${n.length - e - f}"></i><i style="flex:${f};background:${F[2].f}"></i>`;
    if (neu !== undefined) { welt.zeigen(neu, true); if (alt !== welt.wem(neu)) welt.faerben(neu, alt); } else { const z = n.filter(g => welt.angreifbar(g.id)).sort((a, b) => b.y - a.y)[0]; welt.zeigen(z ? z.id : welt.w.heimat, true); }
    welt.waehlen(-1);
  }
  function weltAnfang() { for (const k in stand.welt) delete stand.welt[k]; stand.welt[welt.w.heimat] = 1; stand.welt[welt.w.haupt] = 2; stand.pech = 0; sichern(); }
  function seiteZeigen() { $('rot').setAttribute('aria-pressed', stand.rot); $('blau').setAttribute('aria-pressed', !stand.rot); }
  function menue() {
    spiel = null; laeuft = false; aufWelt = false; neueDemo(); $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; seiteZeigen();
    $('feldzug').innerHTML = `Feldzug<small>${welt.erobert()} von ${welt.w.gebiete.length} Feldern erobert</small>`; $('endlos').innerHTML = `Endlos<small>Weiter mit Insel ${stand.endlos}</small>`; zeige('start');
  }
  function fenster(titel, text, k) {
    $('fTitel').textContent = titel; $('fText').textContent = text; $('fText').hidden = !text; $('f2').hidden = k.length < 2; $('f3').hidden = k.length < 3;
    k.forEach(([t, f], i) => { $('f' + (i + 1)).textContent = t; $('f' + (i + 1)).onclick = f; }); zeige('fenster');
  }
  function pause() {
    if (!spiel || !laeuft || spiel.sieger) return;
    laeuft = false; wahl.clear(); zeiger = null; ziel = -1; modus = null;
    fenster('Pause', '', [['Weiterspielen', weiter], ['Neu starten', () => start(mission)], mission.feld !== undefined ? ['Zur Weltkarte', () => weltZeigen(mission.feld, welt.wem(mission.feld))] : ['Zum Menü', menue]]);
  }
  function weiter() { laeuft = true; zeige('hud'); }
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
      d.innerHTML = `<canvas></canvas><b>${w.name}</b><button>${zu ? 'Gesperrt' : voll ? 'Fertig' : `<span class="orden preis">${p}</span>`}</button><span class="matt">${zu ? 'Kommt im Lauf des Spiels dazu' : n ? w.text(n * w.je) : voll ? '' : 'Nächste Stufe: ' + w.text(w.je)}</span><div class="stufen">${Array.from({ length: R.MAXSTUFE }, (_, i) => `<i${i < n ? ' class="an"' : ''}></i>`).join('')}</div>`;
      const k = d.querySelector('button'); k.disabled = zu || voll || stand.orden < p; k.setAttribute('aria-label', w.name + (zu ? ' gesperrt' : voll ? ' fertig ausgebaut' : ` verbessern für ${p} Orden`)); werkbild(d.querySelector('canvas'), id);
      k.onclick = () => { if (stand.orden < p) return; stand.orden -= p; stand.ausbau[id] = n + 1; sichern(); klang([440, 660, 880]); const y = $('teile').scrollTop; werkstatt(von); $('teile').scrollTop = y; };
      $('teile').append(d);
    }
    zeige('werkstatt');
  }
  const werkAusFenster = ['Werkstatt', () => werkstatt(() => zeige('fenster'))];

  function fertig() {
    laeuft = false; const m = mission, zeit = Math.round(spiel.zeit), dauer = Math.floor(zeit / 60) + ':' + String(zeit % 60).padStart(2, '0'), sieg = spiel.sieger === 1, l = R.lohn(m.stufe, sieg), bekommen = ` Du bekommst ${l} Orden.`;
    stand.orden += l;
    klang(sieg ? [392, 494, 587, 784] : [294, 247, 196], 0.07);
    if (m.feld !== undefined) {
      const alt = welt.wem(m.feld); stand.welt[m.feld] = sieg ? 1 : 2; stand.pech = sieg ? 0 : stand.pech + 1; sichern(); const karte = () => weltZeigen(m.feld, alt), alles = welt.erobert() === welt.w.gebiete.length;
      if (sieg && alles) fenster('Die Welt gehört dir!', 'Du hast die Hauptstadt des Gegners erobert und den Feldzug gewonnen.' + bekommen, [['Weltkarte ansehen', karte], ['Neuer Feldzug', () => { weltAnfang(); weltZeigen(); }], ['Zum Menü', menue]]);
      else if (sieg) fenster('Gewonnen!', `${m.name} gehört jetzt dir, nach ${dauer} Minuten.${bekommen}`, [['Zur Weltkarte', karte], werkAusFenster]);
      else fenster('Verloren', `${m.name} geht an den Gegner. Beim nächsten Versuch lässt er etwas nach.${bekommen}`, [['Noch einmal', () => start(m)], werkAusFenster, ['Zur Weltkarte', karte]]);
    } else {
      if (sieg) { stand.rekord = Math.max(stand.rekord, m.endlos); stand.endlos = Math.max(stand.endlos, m.endlos + 1); stand.endlosPech = 0; } else stand.endlosPech++; sichern();
      if (sieg) fenster('Gewonnen!', `Insel ${m.endlos} geschafft in ${dauer} Minuten. Die nächste wird etwas schwerer.${bekommen}`, [['Insel ' + (m.endlos + 1), () => start({ endlos: m.endlos + 1 })], werkAusFenster, ['Zum Menü', menue]]);
      else fenster('Verloren', `Insel ${m.endlos} geht an den Gegner. Beim nächsten Versuch lässt er etwas nach.${bekommen}`, [['Noch einmal', () => start(m)], werkAusFenster, ['Zum Menü', menue]]);
    }
  }

  // ---------- Steuerung ----------
  const inWelt = e => ({ x: (e.clientX - OX) * dpr / M, y: (e.clientY - OY) * dpr / M });
  function bewegt(e) {
    finger = inWelt(e); const px = dpr / M;
    // Eigene Gebiete, über deren Gebäude der Finger hinwegzieht, schicken mit
    for (const k of spiel.gebiete) if (k.besitzer === 1 && !wahl.has(k.id) && Math.hypot(k.x - finger.x, k.y - finger.y) < 30 * px) { wahl.add(k.id); anker = k.id; }
    if (!wahl.has(anker)) anker = wahl.size ? [...wahl].pop() : -1; // Startgebiet ging unterwegs verloren
    ziel = anker < 0 ? -1 : spiel.zielSuchen(anker, [...wahl], finger.x, finger.y, px);
  }
  function einsatzWaehlen() {
    const g = spiel.gebietBei(finger.x, finger.y);
    if (g < 0 || spiel.eingreifen(modus, g, 1)) { modus = null; hinweisBis = 0; } else sagen(modus === 'hilfe' ? 'Fallschirmjäger landen nur in deinen eigenen Gebieten.' : 'Bomben gehen nur auf fremde Gebiete.', 3);
    lage();
  }
  feld.addEventListener('pointerdown', e => {
    if (aufWelt) return welt.runter(e);
    if (!spiel || !laeuft || (zeiger !== null && !e.isPrimary)) return;
    wahl.clear(); zeiger = null; finger = inWelt(e); if (modus) return einsatzWaehlen();
    const k = spiel.startSuchen(finger.x, finger.y, dpr / M, 1); if (k < 0) return;
    zeiger = e.pointerId; try { feld.setPointerCapture(zeiger); } catch (x) { /* nicht nötig */ } wahl.add(k); ziel = anker = k;
  });
  feld.addEventListener('pointermove', e => { if (aufWelt) return welt.zieht(e); if (e.pointerId === zeiger && laeuft) bewegt(e); });
  feld.addEventListener('pointerup', e => {
    if (aufWelt) return welt.hoch(e);
    if (e.pointerId !== zeiger) return; zeiger = null;
    if (spiel && laeuft) {
      bewegt(e); let ok = false;
      if (ziel >= 0) wahl.forEach(id => { if (id !== ziel && spiel.senden(id, ziel, stand.menge, 1)) ok = true; });
      if (ok) { gesendet++; klang([523], 0.03); if (gesendet === 1) sagen('Gut so! Du eroberst ein Gebiet, wenn mehr Truppen ankommen, als dort stehen.', 5); }
    }
    wahl.clear(); ziel = -1;
  });
  feld.addEventListener('pointercancel', () => { welt.ab(); zeiger = null; wahl.clear(); ziel = -1; });
  GRIFFE.forEach(w => { $(w).onclick = () => {
    if (!spiel || !laeuft) return;
    if (spiel.befehl[1] < R.EINSATZ[w].preis) sagen('Noch nicht genug Befehlspunkte. Der gelbe Balken muss sich erst füllen.', 3);
    else { modus = modus === w ? null : w; erklaert.griff = 1; sagen(modus ? (w === 'bomben' ? 'Tippe auf ein fremdes Gebiet.' : 'Tippe auf eins deiner Gebiete.') : '', 0); }
    lage();
  }; });
  const mengeZeigen = () => document.querySelectorAll('#menge button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === stand.menge));
  document.querySelectorAll('#menge button').forEach(b => { b.onclick = () => { stand.menge = +b.dataset.m; sichern(); mengeZeigen(); }; });
  const seite = rot => { stand.rot = rot; sichern(); Z.farbe(rot); seiteZeigen(); neueDemo(); };
  $('rot').onclick = () => seite(true); $('blau').onclick = () => seite(false); $('feldzug').onclick = () => weltZeigen(); $('endlos').onclick = () => start({ endlos: stand.endlos });
  $('zuWerkstatt').onclick = () => werkstatt(menue); $('weltWerkstatt').onclick = () => werkstatt(() => zeige('welt')); $('werkZurueck').onclick = () => werkVon();
  $('weltMenue').onclick = menue; $('angriff').onclick = () => { const id = $('angriff').feld; if (welt.angreifbar(id)) start({ feld: id }); }; $('pauseKnopf').onclick = pause;
  $('ton').onclick = () => { stand.ton = !stand.ton; sichern(); $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; klang([523]); };
  $('datenschutz').onclick = () => fenster('Datenschutz', 'Das Spiel erhebt, überträgt und teilt keine Daten. Spielstand und Einstellungen liegen nur auf deinem Gerät. Ist die Android-Sicherung eingeschaltet, kann Android den Spielstand in deinem eigenen Google-Konto sichern. Vollständige Erklärung: github.com/phillhf/sporenflut', [['Zurück', menue]]);
  // Zurück-Taste von Android: true = hier erledigt, false = App verlassen
  window.zurueckTaste = () => {
    if (!$('werkstatt').hidden) { werkVon(); return true; }
    if (spiel) { if (modus) { modus = null; lage(); } else if (laeuft) pause(); else if (spiel.sieger) { if (mission.feld !== undefined) weltZeigen(); else menue(); } else weiter(); return true; }
    if ($('start').hidden) { menue(); return true; } return false;
  };
  window.pausieren = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('resize', masse);
  window.krieg = { get spiel() { return spiel; }, welt, start, weltZeigen, stand, ort: k => ({ x: OX + k.x * M / dpr, y: OY + k.y * M / dpr }) };
  if (!stand.welt[welt.w.heimat]) weltAnfang();
  if (stand.orden === null) { // Siege aus der Zeit vor der Werkstatt nachträglich belohnen
    stand.orden = 0; for (let s = 1; s < welt.erobert(); s++) stand.orden += R.lohn(s, true); for (let s = 1; s < stand.endlos; s++) stand.orden += R.lohn(s, true); sichern();
  }
  Z.farbe(stand.rot); mengeZeigen(); menue(); requestAnimationFrame(bildlauf);
})();
