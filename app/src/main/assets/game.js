// Anzeige, Steuerung, Menüs, Klang und Spielstand
(function () {
  'use strict';
  const R = window.Regeln, $ = id => document.getElementById(id);
  const FARBE = ['#9a9482', '#ffb52e', '#e8508a', '#8583ff', '#38c7ae'], DUNKEL = ['#5a5649', '#a35c05', '#8a1c4b', '#3f3aa8', '#12705f'];
  const feld = $('feld'), c = feld.getContext('2d');

  // ---------- Spielstand ----------
  let stand = { frei: 1, tau: 0, ausbau: { start: 0, wachstum: 0, abwehr: 0 }, ton: true, menge: 0.5, gesehen: [] };
  try { const g = JSON.parse(localStorage.getItem('sporenflut')); if (g) stand = Object.assign(stand, g, { ausbau: Object.assign(stand.ausbau, g.ausbau) }); } catch (e) { /* neuer Spielstand */ }
  const sichern = () => { try { localStorage.setItem('sporenflut', JSON.stringify(stand)); } catch (e) { /* ohne Speicher weiterspielen */ } };

  // ---------- Klang ----------
  let ac = null;
  function klang(noten, art, laut) {
    if (!stand.ton) return;
    try {
      ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume();
      noten.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
        o.type = art || 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.22);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut || 0.12, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.27);
      });
    } catch (e) { /* ohne Ton weiterspielen */ }
  }

  // ---------- Zeichnen ----------
  let B = 0, H = 0, dpr = 1, M = 1, OX = 0, OY = 0, boden = null, bilder = {};
  let spiel = null, demo = null, laeuft = false, wahl = new Set(), anker = -1, finger = null, zeiger = null, ziel = -1, teile = [], blitze = [], gesendet = 0, uhr = 0, ende = 0;

  function leinwand(b, h) { const l = document.createElement('canvas'); l.width = Math.ceil(b); l.height = Math.ceil(h); return l; }
  function hut(g, x, y, b, h, wer, flach) {
    // Stiel
    g.fillStyle = '#e6dcc0'; g.beginPath();
    g.moveTo(x - b * 0.2, y - 2); g.quadraticCurveTo(x - b * 0.13, y + h * 0.5, x - b * 0.27, y + h * 0.85);
    g.quadraticCurveTo(x, y + h, x + b * 0.27, y + h * 0.85); g.quadraticCurveTo(x + b * 0.13, y + h * 0.5, x + b * 0.2, y - 2); g.fill();
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(x, y + h * 0.13, b * 0.34, h * 0.13, 0, 0, 7); g.fill();
    // Hut
    const form = new Path2D(), k = flach ? 0.86 : 1.3;
    form.moveTo(x - b, y); form.bezierCurveTo(x - b * 0.95, y - h * k, x + b * 0.95, y - h * k, x + b, y);
    form.bezierCurveTo(x + b * 0.7, y + h * 0.24, x - b * 0.7, y + h * 0.24, x - b, y);
    const v = g.createLinearGradient(x - b * 0.4, y - h, x + b * 0.3, y + h * 0.2);
    v.addColorStop(0, FARBE[wer]); v.addColorStop(1, DUNKEL[wer]);
    g.fillStyle = v; g.fill(form);
    // Muster je Mitspieler, damit man sie auch ohne Farben unterscheidet
    g.save(); g.clip(form); g.fillStyle = g.strokeStyle = '#fff6dd'; g.globalAlpha = 0.5; g.lineWidth = b * 0.09;
    if (wer === 1) for (const [px, py, r] of [[-0.62, -0.25, 0.13], [0.66, -0.2, 0.12], [-0.3, -0.74, 0.1], [0.3, -0.78, 0.12], [0.85, 0, 0.07]]) { g.beginPath(); g.ellipse(x + px * b, y + py * h, r * b, r * b * 0.75, 0, 0, 7); g.fill(); }
    if (wer === 2) for (const px of [-0.85, -0.6, 0.6, 0.85]) { g.beginPath(); g.moveTo(x + px * b * 0.4, y - h * 1.1); g.lineTo(x + px * b, y + h * 0.2); g.stroke(); }
    if (wer === 3) { g.beginPath(); g.ellipse(x, y + h * 0.1, b * 0.94, h * 0.2, 0, 0, 7); g.stroke(); g.beginPath(); g.ellipse(x, y - h * 0.9, b * 0.3, h * 0.12, 0, 0, 7); g.fill(); }
    if (wer === 4) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(x - b + i * b / 4, y + (i % 2 ? -h * 0.14 : h * 0.1)); g.stroke(); }
    g.restore();
  }
  function bild(art, wer) {
    const s = art + wer; if (bilder[s]) return bilder[s];
    const r = R.ARTEN[art].r, l = leinwand(r * 4 * M, r * 4 * M), g = l.getContext('2d');
    g.scale(M, M); g.translate(r * 2, r * 2);
    const schein = g.createRadialGradient(0, 8, r * 0.3, 0, 8, r * 1.95);
    schein.addColorStop(0, FARBE[wer] + (wer ? '66' : '22')); schein.addColorStop(1, FARBE[wer] + '00');
    g.fillStyle = schein; g.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    g.fillStyle = '#0b1513aa'; g.beginPath(); g.ellipse(0, r * 0.72, r * 1.15, r * 0.36, 0, 0, 7); g.fill();
    if (art === 'wehr') { // Steinring
      for (let i = 0; i < 9; i++) { const w = i / 9 * 6.28; g.fillStyle = i % 2 ? '#75807a' : '#5b6661'; g.beginPath(); g.ellipse(Math.cos(w) * r * 1.08, r * 0.6 + Math.sin(w) * r * 0.36, r * 0.24, r * 0.17, w, 0, 7); g.fill(); }
      hut(g, 0, 0, r * 1.05, r * 0.95, wer, true);
    } else if (art === 'brut') { // Büschel aus kleinen Pilzen
      hut(g, -r * 0.95, r * 0.4, r * 0.36, r * 0.42, wer); hut(g, r * 0.98, r * 0.34, r * 0.4, r * 0.46, wer);
      hut(g, 0, 0, r * 0.88, r * 0.92, wer); hut(g, r * 0.55, r * 0.72, r * 0.25, r * 0.3, wer); hut(g, -r * 0.5, r * 0.76, r * 0.22, r * 0.26, wer);
    } else if (art === 'schleuder') { // Kelch, aus dem geschossen wird
      g.fillStyle = '#e6dcc0'; g.beginPath(); g.moveTo(-r * 0.16, 0); g.lineTo(-r * 0.3, r * 0.8); g.quadraticCurveTo(0, r * 0.95, r * 0.3, r * 0.8); g.lineTo(r * 0.16, 0); g.fill();
      const v = g.createLinearGradient(-r * 0.5, -r, r * 0.4, r * 0.5); v.addColorStop(0, FARBE[wer]); v.addColorStop(1, DUNKEL[wer]); g.fillStyle = v;
      g.beginPath(); g.moveTo(-r * 0.98, -r * 0.72); g.bezierCurveTo(-r * 0.8, r * 0.1, -r * 0.3, r * 0.4, 0, r * 0.42); g.bezierCurveTo(r * 0.3, r * 0.4, r * 0.8, r * 0.1, r * 0.98, -r * 0.72); g.fill();
      g.fillStyle = DUNKEL[wer]; g.strokeStyle = '#fff6dd'; g.lineWidth = r * 0.08; g.beginPath(); g.ellipse(0, -r * 0.72, r * 0.98, r * 0.26, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = FARBE[wer]; for (const q of [-0.5, 0, 0.5]) { g.beginPath(); g.arc(q * r, -r * (q ? 0.74 : 0.84), r * 0.14, 0, 7); g.fill(); }
    } else if (art === 'boss') { // Riesenhut mit Krone aus kleinen Pilzen
      for (const q of [-0.62, 0.62, -0.32, 0.32, 0]) hut(g, q * r, -r * (0.98 - Math.abs(q) * 0.5), r * 0.2, r * 0.3, wer);
      hut(g, -r * 0.98, r * 0.46, r * 0.26, r * 0.32, wer); hut(g, r * 0.98, r * 0.46, r * 0.26, r * 0.32, wer);
      hut(g, 0, 0, r * 1.08, r * 0.95, wer);
    } else { hut(g, r * 0.8, r * 0.5, r * 0.3, r * 0.34, wer); hut(g, 0, 0, r, r * 0.85, wer); }
    return (bilder[s] = l);
  }
  function bodenMalen(sp) {
    boden = leinwand(B * dpr, H * dpr);
    const g = boden.getContext('2d'), rnd = R.zufall(sp.nr + 500); g.scale(dpr, dpr);
    const v = g.createRadialGradient(B * 0.45, H * 0.4, 20, B / 2, H / 2, Math.max(B, H) * 0.75);
    v.addColorStop(0, '#263f36'); v.addColorStop(1, '#0f1b1a'); g.fillStyle = v; g.fillRect(0, 0, B, H);
    for (let i = 0; i < 46; i++) { // Moospolster
      const x = rnd() * B, y = rnd() * H, r = 25 + rnd() * 75; g.fillStyle = rnd() < 0.5 ? '#3c60491c' : '#0913121f';
      g.beginPath(); for (let j = 0; j < 9; j++) { const w = j / 9 * 6.28, q = r * (0.75 + rnd() * 0.4); g.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q * 0.7); } g.closePath(); g.fill();
    }
    for (let i = 0; i < 90; i++) { // Laub und Nadeln
      g.save(); g.translate(rnd() * B, rnd() * H); g.rotate(rnd() * 6.28); g.globalAlpha = 0.25 + rnd() * 0.3;
      const r = 3 + rnd() * 6;
      if (i % 3) { g.strokeStyle = '#7c6a45'; g.lineWidth = 1; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, r * 0.4, r, 0); g.stroke(); }
      else { g.fillStyle = ['#6b4a2b', '#59602f', '#7a5a2c'][i % 9 / 3]; g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.8, r, 0); g.quadraticCurveTo(0, r * 0.8, -r, 0); g.fill(); }
      g.restore();
    }
    g.setTransform(M, 0, 0, M, OX * dpr, OY * dpr); g.lineCap = 'round';
    for (const k of sp.kanten) { // Myzelfäden mit feinen Seitenfäden, Einbahnfäden mit Pfeilen
      const zug = (f, b) => { g.strokeStyle = f; g.lineWidth = b; g.beginPath(); g.moveTo(k.ax, k.ay); g.quadraticCurveTo(k.cx, k.cy, k.bx, k.by); g.stroke(); };
      zug('#0a1413', 15); zug('#6d8272', 6); zug('#b9c6ac', 2);
      g.strokeStyle = '#8da08a66'; g.lineWidth = 1.6;
      for (let t = 0.12; t < 0.9; t += 0.09) { const p = R.punkt(k, t), w = rnd() * 6.28, q = 14 + rnd() * 24; g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(p.x + Math.cos(w) * q, p.y + Math.sin(w) * q, p.x + Math.cos(w + 0.6) * q * 1.5, p.y + Math.sin(w + 0.6) * q * 1.5); g.stroke(); }
      if (k.richtung) for (const t of [0.35, 0.5, 0.65]) {
        const p = R.punkt(k, t), q = R.punkt(k, t + 0.02 * k.richtung);
        g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(q.y - p.y, q.x - p.x));
        g.beginPath(); g.moveTo(-13, -17); g.lineTo(11, 0); g.lineTo(-13, 17); g.lineJoin = 'round'; g.strokeStyle = '#0a1413'; g.lineWidth = 16; g.stroke(); g.strokeStyle = '#e9e3c8'; g.lineWidth = 8; g.stroke(); g.restore();
      }
    }
  }
  function masse() {
    B = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5);
    feld.width = B * dpr; feld.height = H * dpr;
    // Level so groß wie möglich zwischen Kopfzeile und Mengenwahl einpassen
    const sp = spiel || demo, xs = sp.knoten.map(k => k.x), ys = sp.knoten.map(k => k.y);
    const l = Math.min(...xs) - 125, r = Math.max(...xs) + 125, o = Math.min(...ys) - 90, u = Math.max(...ys) + 90;
    const oben = $('hinweis').textContent && spiel ? 128 : 72, unten = 72, m = Math.min(B / (r - l), (H - oben - unten) / (u - o), B / 720);
    M = m * dpr; OX = B / 2 - (l + r) / 2 * m; OY = oben + (H - oben - unten) / 2 - (o + u) / 2 * m;
    bilder = {}; boden = null;
  }
  function faden(k) { c.beginPath(); c.moveTo(k.ax, k.ay); c.quadraticCurveTo(k.cx, k.cy, k.bx, k.by); c.stroke(); }

  function malen(sp) {
    if (!boden) bodenMalen(sp);
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(boden, 0, 0);
    c.setTransform(M, 0, 0, M, OX * dpr, OY * dpr); c.lineCap = 'round';
    if (wahl.size && ziel >= 0) wahl.forEach(id => { // Weg anzeigen
      const weg = sp.weg(id, ziel); if (!weg) return;
      c.strokeStyle = FARBE[1]; c.lineWidth = 9; c.setLineDash([4, 20]); c.lineDashOffset = -uhr * 60;
      weg.forEach(w => faden(sp.kanten[w.kante])); c.setLineDash([]);
    });
    if (wahl.size && finger && sp.knoten[anker]) { // Band von der Kolonie zum Finger
      const a = sp.knoten[anker]; c.strokeStyle = '#fff3cf40'; c.lineWidth = 22; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(finger.x, finger.y); c.stroke();
    }
    for (const s of sp.sporen) {
      const st = s.weg[s.i], k = sp.kanten[st.kante], vor = s.von === k.a, t = vor ? s.s : 1 - s.s;
      const p = R.punkt(k, t), q = R.punkt(k, Math.min(1, t + 0.02)), dx = q.x - p.x, dy = q.y - p.y, n = Math.hypot(dx, dy) || 1, a = s.seite * 17 * Math.sin(Math.PI * Math.min(1, s.s * 1.1));
      const x = p.x - dy / n * a, y = p.y + dx / n * a;
      c.fillStyle = FARBE[s.wem] + '55'; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
      c.fillStyle = FARBE[s.wem]; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill();
    }
    const reihe = sp.knoten.slice().sort((a, b) => a.y - b.y);
    for (const k of reihe) {
      const r = R.ARTEN[k.art].r, gross = 1 + k.blitz * 0.07 + (k.besitzer ? Math.sin(uhr * 2 + k.id) * 0.012 : 0);
      if (wahl.has(k.id) || (wahl.size && ziel === k.id)) {
        c.strokeStyle = ziel === k.id && k.id !== anker ? FARBE[1] : '#fff3cf'; c.lineWidth = ziel === k.id ? 10 : 5; c.beginPath(); c.ellipse(k.x, k.y + r * 0.5, r * 1.5, r * 0.85, 0, 0, 7); c.stroke();
      }
      const b = bild(k.art, k.besitzer), g = r * 4 * gross; c.drawImage(b, k.x - g / 2, k.y - g / 2, g, g);
      c.font = '800 ' + (r * 0.74) + 'px system-ui,Roboto,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = '#14100bd9'; c.fillStyle = '#fffaf0';
      const z = Math.floor(k.zahl); c.strokeText(z, k.x, k.y - r * 0.22); c.fillText(z, k.x, k.y - r * 0.22);
    }
    for (const t of teile) { c.globalAlpha = Math.max(0, t.leben / t.max); c.fillStyle = t.farbe; c.beginPath(); c.arc(t.x, t.y, t.r, 0, 7); c.fill(); } c.globalAlpha = 1;
    for (const b of blitze) { c.globalAlpha = Math.max(0, b.leben / 0.18); c.strokeStyle = '#fff6dd'; c.lineWidth = 6; c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke(); } c.globalAlpha = 1;
    if (sp.regen > 0) { // Regen über dem ganzen Bild
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.globalAlpha = Math.min(1, sp.regen, 9.2 - sp.regen); c.fillStyle = '#5fb6d01c'; c.fillRect(0, 0, B, H);
      c.strokeStyle = '#bfeaf580'; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0; i < 70; i++) { const x = (i * 97.3) % (B + 40) - 10, y = (i * 53.7 + uhr * (520 + i % 7 * 40)) % (H + 40) - 20; c.moveTo(x, y); c.lineTo(x - 3, y + 16); }
      c.stroke(); c.globalAlpha = 1; c.setTransform(M, 0, 0, M, OX * dpr, OY * dpr);
    }
    if (sp === spiel && laeuft && spiel.nr === 1 && !gesendet && !wahl.size) { // Fingerzeig im ersten Level
      const k = sp.knoten.find(k => k.besitzer === 1); if (!k) return;
      const t = Math.min(1, (uhr % 2) / 1.4), n = k.nachbarn[0], ka = sp.kanten[n.kante], p = R.punkt(ka, ka.a === k.id ? t : 1 - t);
      c.strokeStyle = '#fffaf0'; c.lineWidth = 6; c.fillStyle = '#fffaf055'; c.beginPath(); c.arc(p.x, p.y, 34, 0, 7); c.fill(); c.stroke();
    }
  }
  function streuen(x, y, farbe, n) {
    for (let i = 0; i < n && teile.length < 300; i++) { const w = Math.random() * 6.28, v = 40 + Math.random() * 190, l = 0.35 + Math.random() * 0.5; teile.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: 3 + Math.random() * 6, farbe, leben: l, max: l }); }
  }

  // ---------- Ablauf ----------
  let zuletzt = 0, lageTakt = 0;
  function bildlauf(jetzt) {
    requestAnimationFrame(bildlauf);
    const dt = Math.min(0.1, (jetzt - zuletzt) / 1000 || 0); zuletzt = jetzt;
    const sp = spiel || demo; if (!sp || !B) return;
    if (spiel ? laeuft : !document.hidden) { uhr += dt; sp.lauf(dt); }
    for (const e of sp.ereignisse.splice(0)) {
      if (e.typ === 'puff') { const p = R.punkt(sp.kanten[e.kante], e.t); streuen(p.x, p.y, FARBE[e.wem], 2); }
      else if (e.typ === 'schuss') { const k = sp.knoten[e.von]; blitze.push({ x1: k.x, y1: k.y - 45, x2: e.x, y2: e.y, leben: 0.18 }); streuen(e.x, e.y, FARBE[e.wem], 3); }
      else if (e.typ === 'regen') { if (sp === spiel) klang([880, 740, 660], 'sine', 0.05); }
      else {
        const k = sp.knoten[e.knoten]; streuen(k.x, k.y, FARBE[e.wem], 22);
        if (e.vorher === 1) wahl.delete(e.knoten);
        if (sp === spiel) { if (e.wem === 1) klang([392, 587]); else if (e.vorher === 1) klang([196, 147], 'triangle'); }
      }
    }
    teile = teile.filter(t => (t.leben -= dt) > 0); teile.forEach(t => { t.x += t.vx * dt; t.y += t.vy * dt; t.vx *= 0.95; t.vy *= 0.95; });
    blitze = blitze.filter(b => (b.leben -= dt) > 0);
    malen(sp);
    if (sp === demo) { if (demo.sieger) neueDemo(); return; }
    if ((lageTakt -= dt) <= 0) { lageTakt = 0.2; lage(); }
    if (spiel.sieger && laeuft && (ende += dt) > 0.9) fertig();
  }
  function lage() {
    const name = levelname(spiel.nr) + (spiel.regen > 0 ? ' · Regen: alles wächst doppelt' : ''); if ($('levelname').textContent !== name) $('levelname').textContent = name;
    const s = [0, 0, 0, 0, 0]; spiel.knoten.forEach(k => { if (k.besitzer) s[k.besitzer] += k.zahl; }); spiel.sporen.forEach(p => s[p.wem]++);
    $('anteile').innerHTML = s.map((v, i) => (v ? `<i style="flex:${v};background:${FARBE[i]}"></i>` : '')).join('');
  }
  function neueDemo() { demo = new R.Spiel(24 + Math.floor(Math.random() * 20), {}); demo.denken[1] = 1; const alt = demo.lauf; demo.lauf = function (dt) { alt.call(this, dt); if ((this.d1 = (this.d1 || 2) - dt) <= 0) { this.d1 = 2; this.kiZug(1, 1.2); } }; masse(); }

  function zeige(name) {
    for (const s of ['start', 'levelwahl', 'ausbau', 'fenster', 'hud']) $(s).hidden = s !== name;
    if (name === 'fenster') $('hud').hidden = !spiel;
  }
  const levelname = nr => 'Level ' + nr + (nr % 10 ? '' : ' · Riesenpilz');
  const NAME = ['', '', 'Rosa', 'Violett', 'Türkis'], TUT = { stuermer: 'greift ständig an', hueter: 'verschanzt sich', lauerer: 'sammelt und schlägt dann zu' };
  const NEU = [
    ['boss', 'Rosa besitzt einen Riesenpilz. Er wächst schnell und hält viel aus. Der Sieg bringt dreimal so viel Tau.'],
    ['einbahn', 'Neu: Fäden mit Pfeilen führen nur in eine Richtung.'],
    ['schleuder', 'Neu: Schleuderpilze schießen fremde Sporen von ihren Fäden. Greif von mehreren Seiten an.'],
    ['regen', 'Neu: Wenn es regnet, wächst alles doppelt so schnell.']];
  // Beim ersten Mal wird Neues erklärt, sonst steht dort, wie die Gegner spielen
  function hinweis(nr) {
    const fest = { 1: 'Wische von deiner goldenen Kolonie zu einer Nachbarin. Erobere den ganzen Wald.', 2: 'Wische über mehrere eigene Kolonien, um sie gemeinsam loszuschicken.', 3: 'Pilzbüschel wachsen schneller, halten aber weniger aus.', 5: 'Pilze im Steinring sind schwer zu erobern, wachsen aber langsam.' };
    if (fest[nr]) return fest[nr];
    const n = NEU.find(([id]) => spiel.regeln[id] && !stand.gesehen.includes(id));
    if (n) { stand.gesehen.push(n[0]); sichern(); return n[1]; }
    const t = spiel.gegnerArt.map((a, i) => (TUT[a] ? NAME[i] + ' ' + TUT[a] : '')).filter(Boolean);
    return t.length ? t.join(', ') + '.' : '';
  }
  function start(nr) {
    spiel = new R.Spiel(nr, stand.ausbau); boden = null; teile = []; blitze = []; wahl.clear(); zeiger = null; ziel = -1; ende = 0; gesendet = 0; uhr = 0; laeuft = true;
    $('hinweis').textContent = hinweis(nr);
    masse(); zeige('hud'); lage();
  }
  function menue() { spiel = null; laeuft = false; teile = []; wahl.clear(); zeiger = null; neueDemo(); $('weiter').textContent = 'Level ' + stand.frei + ' spielen'; $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; zeige('start'); }
  function fenster(titel, text, k) {
    $('fTitel').textContent = titel; $('fText').textContent = text; $('fText').hidden = !text;
    $('f2').hidden = k.length < 2; $('f3').hidden = k.length < 3;
    k.forEach(([t, f], i) => { $('f' + (i + 1)).textContent = t; $('f' + (i + 1)).onclick = f; }); zeige('fenster');
  }
  function pause() {
    if (!spiel || !laeuft || spiel.sieger) return;
    laeuft = false; wahl.clear(); zeiger = null; ziel = -1;
    fenster('Pause', '', [['Weiterspielen', weiter], ['Neu starten', () => start(spiel.nr)], ['Zum Menü', menue]]);
  }
  function weiter() { laeuft = true; zeige('hud'); }
  function fertig() {
    laeuft = false; const nr = spiel.nr, zeit = Math.round(spiel.zeit), dauer = Math.floor(zeit / 60) + ':' + String(zeit % 60).padStart(2, '0');
    if (spiel.sieger === 1) {
      const neu = nr >= stand.frei, l = neu ? R.lohn(nr) : Math.round(R.lohn(nr) / 3);
      stand.tau += l; if (neu) stand.frei = nr + 1; sichern(); klang([392, 494, 587, 784]);
      fenster('Der Wald gehört dir', `Level ${nr} in ${dauer} Minuten geschafft. Du bekommst ${l} Tau und hast jetzt ${stand.tau}.`, [['Level ' + (nr + 1), () => start(nr + 1)], ['Ausbau', () => { menue(); ausbau(); }], ['Zum Menü', menue]]);
    } else {
      klang([294, 247, 196], 'triangle');
      fenster('Überwuchert', 'Deine letzte Kolonie ist gefallen. Ein Ausbau kann helfen, oder du greifst früher gemeinsam an.', [['Noch einmal', () => start(nr)], ['Ausbau', () => { menue(); ausbau(); }], ['Zum Menü', menue]]);
    }
  }
  function levelwahl() {
    const bis = Math.ceil((stand.frei + 5) / 20) * 20; $('raster').innerHTML = '';
    for (let i = 1; i <= bis; i++) { const b = document.createElement('button'); b.textContent = i; b.disabled = i > stand.frei; b.className = (i === stand.frei ? 'neu' : '') + (i % 10 ? '' : ' boss'); b.setAttribute('aria-label', levelname(i)); b.onclick = () => start(i); $('raster').append(b); }
    zeige('levelwahl'); const n = $('raster').querySelector('.neu'); if (n) n.scrollIntoView({ block: 'center' });
  }
  const STUFEN = [
    ['start', 'Startsporen', n => `Du beginnst mit ${15 + R.wirkung('start', n)} Sporen`],
    ['wachstum', 'Wachstum', n => `Deine Kolonien wachsen ${R.wirkung('wachstum', n)} % schneller`],
    ['abwehr', 'Abwehr', n => `Deine Kolonien halten ${R.wirkung('abwehr', n)} % mehr aus`]];
  function ausbau() {
    $('tau').textContent = stand.tau; $('stufen').innerHTML = '';
    for (const [id, name, text] of STUFEN) {
      const n = stand.ausbau[id], voll = n >= R.MAXSTUFE, p = R.preis(n), d = document.createElement('div'); d.className = 'stufe';
      d.innerHTML = `<b>${name}</b><span class="matt">${text(n)}</span><button><span${voll ? '' : ' class="tau"'}>${voll ? 'Voll' : p}</span></button><div class="balken"><i style="width:${n / R.MAXSTUFE * 100}%"></i></div>`;
      const b = d.querySelector('button'); b.disabled = voll || stand.tau < p; b.setAttribute('aria-label', name + (voll ? ' voll ausgebaut' : ' ausbauen für ' + p + ' Tau'));
      b.onclick = () => { if (stand.tau < p) return; stand.tau -= p; stand.ausbau[id]++; sichern(); klang([440, 660]); ausbau(); };
      $('stufen').append(d);
    }
    zeige('ausbau');
  }

  // ---------- Steuerung ----------
  const inWelt = e => ({ x: (e.clientX - OX) * dpr / M, y: (e.clientY - OY) * dpr / M });
  function bewegt(e) {
    finger = inWelt(e); const px = dpr / M;
    // Eigene Kolonien, über die der Finger wirklich hinwegzieht, schicken mit
    for (const k of spiel.knoten) if (k.besitzer === 1 && !wahl.has(k.id) && Math.hypot(k.x - finger.x, k.y - finger.y) < 30 * px) { wahl.add(k.id); anker = k.id; }
    if (!wahl.has(anker)) anker = wahl.size ? [...wahl].pop() : -1; // Startkolonie ging unterwegs verloren
    ziel = anker < 0 ? -1 : spiel.zielSuchen(anker, [...wahl], finger.x, finger.y, px);
  }
  feld.addEventListener('pointerdown', e => {
    if (!spiel || !laeuft || (zeiger !== null && !e.isPrimary)) return;
    wahl.clear(); zeiger = null; finger = inWelt(e);
    const k = spiel.startSuchen(finger.x, finger.y, dpr / M, 1); if (k < 0) return;
    zeiger = e.pointerId; try { feld.setPointerCapture(zeiger); } catch (x) { /* nicht nötig */ } wahl.add(k); ziel = anker = k;
  });
  feld.addEventListener('pointermove', e => { if (e.pointerId === zeiger && laeuft) bewegt(e); });
  feld.addEventListener('pointerup', e => {
    if (e.pointerId !== zeiger) return; zeiger = null;
    if (spiel && laeuft) {
      bewegt(e); let ok = false;
      if (ziel >= 0) wahl.forEach(id => { if (id !== ziel && spiel.senden(id, ziel, stand.menge, 1)) ok = true; });
      if (ok) { gesendet++; klang([523], 'sine', 0.08); if (gesendet === 1 && spiel.nr === 1) $('hinweis').textContent = 'Gut so! Angriffe gelingen, wenn mehr Sporen ankommen, als dort stehen.'; if (gesendet === 4) $('hinweis').textContent = ''; }
    }
    wahl.clear(); ziel = -1;
  });
  feld.addEventListener('pointercancel', () => { zeiger = null; wahl.clear(); ziel = -1; });
  const mengeZeigen = () => document.querySelectorAll('#menge button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.m === stand.menge));
  document.querySelectorAll('#menge button').forEach(b => { b.onclick = () => { stand.menge = +b.dataset.m; sichern(); mengeZeigen(); }; });
  $('pauseKnopf').onclick = pause; $('weiter').onclick = () => start(stand.frei); $('zuLevel').onclick = levelwahl; $('zuAusbau').onclick = ausbau;
  $('ton').onclick = () => { stand.ton = !stand.ton; sichern(); $('ton').textContent = stand.ton ? 'Ton ist an' : 'Ton ist aus'; klang([523]); };
  $('datenschutz').onclick = () => fenster('Datenschutz', 'Sporenflut erhebt, überträgt und teilt keine Daten. Level, Tau, Ausbau und Einstellungen liegen nur auf deinem Gerät. Ist die Android-Sicherung eingeschaltet, kann Android den Spielstand in deinem eigenen Google-Konto sichern. Vollständige Erklärung: github.com/phillhf/sporenflut', [['Zurück', menue]]);
  document.querySelectorAll('.zurueck').forEach(b => { b.onclick = menue; });
  // Zurück-Taste von Android: true = hier erledigt, false = App verlassen
  window.zurueckTaste = () => {
    if (spiel) { if (laeuft) pause(); else if (spiel.sieger) menue(); else weiter(); return true; }
    if ($('start').hidden) { menue(); return true; } return false;
  };
  window.pausieren = pause;
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('resize', masse);
  window.sporenflut = { get spiel() { return spiel; }, ort: k => ({ x: OX + k.x * M / dpr, y: OY + k.y * M / dpr }) };
  mengeZeigen(); menue(); requestAnimationFrame(bildlauf);
})();
