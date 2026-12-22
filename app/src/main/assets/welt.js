// Weltkarte des Feldzugs: scrollen, Feld antippen, Eroberungen färben sich ein
(function (root) {
  'use strict';
  const R = root.Regeln, Z = root.Bilder, F = Z.F;
  // h: { feld, c, leinwand, stand, gewaehlt(id) }
  root.Weltkarte = function (h) {
    let w, pfade, kueste; const c = h.c;
    let B = 0, H = 0, dpr = 1, M = 1, oben = 0, unten = 0, y = 0, ziel = null, schwung = 0, uhr = 0, wahl = -1, welle = null, bild = null, grund = null, haus = {}, griff = null;

    function laden(nr) { w = R.weltBauen(nr); pfade = w.gebiete.map(g => Z.pfad(g.form, true)); kueste = w.kueste.map(k => Z.pfad(k)); wahl = -1; welle = null; bild = grund = null; haus = {}; }
    const wem = id => h.stand.welt[id] || 0;
    const angreifbar = id => wem(id) !== 1 && w.gebiete[id].nachbarn.some(n => wem(n.zu) === 1) && (id !== w.haupt || erobert() >= w.gebiete.length - 1);
    const erobert = () => w.gebiete.filter(g => wem(g.id) === 1).length;
    const grenze = v => Math.max(0, Math.min(R.WELTMASS.h * M / dpr - (H - oben - unten), v));

    function masse() {
      B = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2); M = Math.min(B, 620) / R.WELTMASS.b * dpr;
      h.feld.width = B * dpr; h.feld.height = H * dpr; oben = 74; unten = 196; bild = grund = null; haus = {}; y = grenze(y);
    }
    const rand = () => (B - R.WELTMASS.b * M / dpr) / 2; // auf breiten Geräten mittig
    function malen() { // ganze Welt einmal in ein Bild, danach wird nur noch verschoben
      const b = R.WELTMASS.b * M, hoch = R.WELTMASS.h * M;
      if (!grund) {
        Z.land(w.land); grund = h.leinwand(b, hoch); const g = grund.getContext('2d'); g.scale(M, M); Z.untergrund(g, pfade, kueste, R.zufall(77), 0.62, 260);
      }
      bild = bild || h.leinwand(b, hoch); const g = bild.getContext('2d'), rnd = R.zufall(31); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(grund, 0, 0); g.setTransform(M, 0, 0, M, 0, 0); g.lineJoin = 'round';
      for (const k of w.kanten) if (k.see) Z.bruecke(g, k, 18);
      w.gebiete.forEach((o, i) => {
        const e = welle && welle.id === i ? welle : null; g.fillStyle = F[e ? e.alt : wem(i)].land; g.fill(pfade[i]); g.save(); g.clip(pfade[i]);
        if (e) { g.fillStyle = F[wem(i)].land; g.beginPath(); g.arc(o.x, o.y, e.r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); }
        g.strokeStyle = '#ffffff4d'; g.lineWidth = 14; g.stroke(pfade[i]); g.restore();
      });
      g.strokeStyle = '#2a2320'; g.lineWidth = 4; pfade.forEach(p => g.stroke(p));
      w.gebiete.forEach(o => { // ein paar Bäume je Feld
        for (let i = 0, n = 0; i < 14 && n < 3; i++) { const q = { x: o.x + (rnd() - 0.5) * 170, y: o.y + (rnd() - 0.5) * 150 }; if (R.drin(q, o.form) && Math.hypot(q.x - o.x, q.y - o.y) > 52 && o.form.every(f => Math.hypot(f.x - q.x, f.y - q.y) > 14)) { Z.baum(g, q.x, q.y, 20 + rnd() * 6, false); n++; } }
      });
    }
    function symbol(o) {
      if (o.ziel === 'boss' && wem(o.id) !== 1) { // Bosse sind schon von Weitem zu sehen
        const l = haus[o.boss] || (haus[o.boss] = h.leinwand(120 * M, 130 * M)), g = l.getContext('2d'); if (!l.fertig) { l.fertig = true; g.scale(M * 0.46, M * 0.46); g.translate(130, 262); g.scale(o.boss === 'rex' ? 0.82 : 1, o.boss === 'rex' ? 0.82 : 1); Z.FIGUREN[o.boss].malen(g, F[2], 0); }
        c.drawImage(l, o.x + (o.id === w.haupt ? 18 : -60), o.y - (o.id === w.haupt ? 60 : 75), 120, 130);
      }
      const b = wem(o.id), art = o.id === w.heimat || o.id === w.haupt ? 'burg' : b ? 'stadt' : null; if (!art) return;
      const s = art + b, l = haus[s] || (haus[s] = h.leinwand(150 * M, 150 * M)), g = l.getContext('2d');
      if (!l.fertig) { l.fertig = true; g.scale(M * 0.78, M * 0.78); g.translate(96, 118); Z.HAEUSER[art](g, F[b]); }
      c.drawImage(l, o.x - 75, o.y - 72, 150, 150);
    }

    function zeichne(dt) {
      uhr += dt;
      if (ziel !== null) { y += (ziel - y) * Math.min(1, dt * 5); if (Math.abs(ziel - y) < 0.5) ziel = null; } else if (!griff && Math.abs(schwung) > 5) { y = grenze(y + schwung * dt); schwung *= Math.pow(0.04, dt); }
      if (welle) { welle.warte -= dt; if (welle.warte < 0) welle.r += dt * 170; bild && malen(); if (welle.r > 190) { welle = null; malen(); } }
      if (!bild) malen();
      c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = Z.MEER; c.fillRect(0, 0, B * dpr, H * dpr);
      const ox = rand() * dpr, oy = (oben - y) * dpr; c.drawImage(bild, ox, oy); c.setTransform(M, 0, 0, M, ox, oy); c.lineJoin = c.lineCap = 'round';
      const puls = 0.5 + Math.sin(uhr * 4) * 0.5;
      for (const o of w.gebiete) {
        if (angreifbar(o.id)) { c.strokeStyle = `rgba(255,210,63,${0.45 + puls * 0.55})`; c.lineWidth = 9; c.stroke(pfade[o.id]); }
        if (wahl === o.id) { c.fillStyle = '#ffffff50'; c.fill(pfade[o.id]); c.strokeStyle = '#fff'; c.lineWidth = 11; c.stroke(pfade[o.id]); }
      }
      for (const o of w.gebiete) {
        symbol(o);
        if (wem(o.id) === 1 && o.id !== w.heimat) { const n = h.sterne(o.id); for (let i = 0; i < 3; i++) { c.fillStyle = i < n ? '#ffd23f' : '#0006'; c.strokeStyle = '#1b1a22'; c.lineWidth = 3; c.beginPath(); Z.stern(o.x - 24 + i * 24, o.y + 34, 12)(c); c.stroke(); c.fill(); } }
        if (angreifbar(o.id)) { // Fähnchen: hier kann man angreifen
          const q = o.y - 8 - puls * 9 - (wem(o.id) || o.ziel === 'boss' ? 74 : 0); c.fillStyle = '#1b1a22'; c.beginPath(); c.arc(o.x, q, 25, 0, 7); c.fill(); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(o.x, q, 20, 0, 7); c.fill();
          c.save(); c.translate(o.x, q); Z.ZEICHEN[o.ziel](c); c.restore();
        } else if (o.ziel !== 'alles' && o.ziel !== 'boss' && !wem(o.id)) { // Was einen dort später erwartet
          c.save(); c.globalAlpha = 0.5; c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(o.x, o.y - 8, 22, 0, 7); c.fill(); c.translate(o.x, o.y - 8); c.globalAlpha = 0.6; Z.ZEICHEN[o.ziel](c); c.restore();
        }
      }
    }

    const inWelt = e => ({ x: (e.clientX - rand()) * dpr / M, y: (e.clientY - oben + y) * dpr / M });
    function runter(e) { griff = { id: e.pointerId, y: e.clientY, x: e.clientX, y0: y, weit: 0, zeit: e.timeStamp, v: 0 }; schwung = 0; ziel = null; }
    function zieht(e) {
      if (!griff || e.pointerId !== griff.id) return; const alt = y, d = e.clientY - griff.y;
      griff.weit = Math.max(griff.weit, Math.hypot(d, e.clientX - griff.x)); if (griff.weit > 8) y = grenze(griff.y0 - d);
      const dt = Math.max(1, e.timeStamp - griff.zeit) / 1000; griff.v = griff.v * 0.6 + (y - alt) / dt * 0.4; griff.zeit = e.timeStamp;
    }
    function hoch(e) {
      if (!griff || e.pointerId !== griff.id) return; const g = griff; griff = null;
      if (g.weit > 8) { schwung = e.timeStamp - g.zeit < 80 ? Math.max(-2500, Math.min(2500, g.v)) : 0; return; }
      const p = inWelt(e), t = w.gebiete.find(o => R.drin(p, o.form)); wahl = t ? t.id : -1; h.gewaehlt(wahl);
    }
    function zeigen(id, sofort) { const v = grenze(w.gebiete[id].y * M / dpr - (H - oben - unten) / 2); if (sofort) { y = v; ziel = null; } else ziel = v; }
    return {
      get w() { return w; }, laden, wem, angreifbar, erobert, masse, zeichne, runter, zieht, hoch, zeigen,
      ab() { griff = null; }, waehlen(id) { wahl = id; h.gewaehlt(id); },
      faerben(id, alt) { welle = { id, alt, r: 0, warte: 0.6 }; },
      stufe: () => erobert(), // eine Eroberung = eine Stufe schwerer
      ort: id => ({ x: rand() + w.gebiete[id].x * M / dpr, y: oben - y + w.gebiete[id].y * M / dpr })
    };
  };
})(window);
