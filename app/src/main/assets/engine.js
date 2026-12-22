// Spielregeln, Landkarte und Gegner. Ohne Anzeige, damit alles automatisch testbar ist.
(function (root) {
  'use strict';
  const WELT = { b: 1000, h: 1500 }, SCHRITT = 1 / 30;
  // Jedes Gebiet hat ein Gebäude. Es bestimmt, wie schnell Truppen nachkommen, wie viel es aushält und wer losmarschiert.
  const ARTEN = {
    stadt: { name: 'Stadt', wachstum: 0.7, abwehr: 1, max: 30, einheit: 'soldat' },
    kaserne: { name: 'Kaserne', wachstum: 1.25, abwehr: 0.9, max: 35, einheit: 'soldat' },
    burg: { name: 'Burg', wachstum: 0.5, abwehr: 1.7, max: 40, einheit: 'soldat' },
    stall: { name: 'Reiterhof', wachstum: 0.7, abwehr: 0.9, max: 28, einheit: 'reiter' },
    werk: { name: 'Panzerwerk', wachstum: 0.75, abwehr: 1.1, max: 36, einheit: 'panzer' },
    wild: { name: 'Wildes Gebiet', wachstum: 0, abwehr: 1.2, max: 30, einheit: 'soldat' }
  };
  const EINHEIT = { soldat: { kraft: 1, tempo: 120 }, reiter: { kraft: 1, tempo: 215 }, panzer: { kraft: 4, tempo: 85 }, dino: { kraft: 4, tempo: 70 } };
  const AUSSTOSS = 8; // Kampfkraft pro Sekunde, die aus einem Gebiet marschiert
  // Eingreifen: gemeinsamer Vorrat an Befehlspunkten. Wer zurückliegt, bekommt sie schneller.
  const EINSATZ = { bomben: { preis: 60, dauer: 1.7 }, hilfe: { preis: 45, dauer: 1.3 } };
  const BEFEHL = { max: 100, start: 45, takt: 2.2, aufholen: 8, beute: 40, notruf: 0.45 }, HILFE = 18, BEUTE = 8, STREIFZUG = 20;

  function zufall(seed) {
    let a = (seed * 2654435761) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function punkt(k, t) { // Punkt auf dem Marschweg
    const u = 1 - t;
    return { x: u * u * k.ax + 2 * u * t * k.cx + t * t * k.bx, y: u * u * k.ay + 2 * u * t * k.cy + t * t * k.by };
  }
  function drin(p, form) {
    let ja = false;
    for (let i = 0, j = form.length - 1; i < form.length; j = i++) {
      const a = form[i], b = form[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) ja = !ja;
    }
    return ja;
  }

  // ---------- Landkarte ----------
  // Zelle = alles, was diesem Ort am nächsten liegt. Jede Seite merkt sich, an wen sie grenzt.
  function zelle(orte, i) {
    let ecken = [[-600, -600], [1600, -600], [1600, 2100], [-600, 2100]].map(([x, y]) => ({ x, y, zu: -1 }));
    const p = orte[i];
    orte.forEach((q, j) => {
      if (j === i || abstand(p, q) > 900) return;
      const nx = q.x - p.x, ny = q.y - p.y, m = (nx * (p.x + q.x) + ny * (p.y + q.y)) / 2, neu = [];
      ecken.forEach((a, n) => {
        const b = ecken[(n + 1) % ecken.length], da = nx * a.x + ny * a.y - m, db = nx * b.x + ny * b.y - m;
        if (da <= 0) neu.push(a);
        if ((da <= 0) !== (db <= 0)) { const t = da / (da - db); neu.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, zu: da <= 0 ? j : a.zu }); }
      });
      ecken = neu;
    });
    return ecken;
  }
  function krumm(a, b, rnd, stark, tiefe) { // gewachsene statt gerader Grenze
    if (!tiefe) return [a];
    const w = (rnd() - 0.5) * stark, m = { x: (a.x + b.x) / 2 - (b.y - a.y) * w, y: (a.y + b.y) / 2 + (b.x - a.x) * w };
    return krumm(a, m, rnd, stark, tiefe - 1).concat(krumm(m, b, rnd, stark, tiefe - 1));
  }
  function versuch(rnd) {
    let orte = [];
    for (let z = -2; z < 10; z++) for (let s = -2; s < 6; s++) orte.push({ x: 145 + s * 237 + (z % 2 ? 118 : 0) + (rnd() - 0.5) * 95, y: 110 + z * 205 + (rnd() - 0.5) * 85 });
    orte.forEach(o => { const u = Math.hypot((o.x - 500) / 445, (o.y - 740) / 700); o.land = u + (rnd() - 0.5) * 0.34 < 0.93 && o.x > 85 && o.x < 915 && o.y > 90 && o.y < 1410; });
    orte.sort((a, b) => b.land - a.land);
    const n = orte.filter(o => o.land).length; if (n < 13 || n > 18) return null;
    const ecken = orte.slice(0, n).map((o, i) => zelle(orte, i)), seiten = {}, kanten = [];
    const gebiete = ecken.map((e, i) => {
      const form = [], s = e.reduce((m, p) => ({ x: m.x + p.x / e.length, y: m.y + p.y / e.length }), { x: 0, y: 0 });
      e.forEach((a, k) => {
        const b = e[(k + 1) % e.length], j = a.zu, schon = seiten[j + '-' + i];
        let linie = schon ? schon.slice().reverse() : [...krumm(a, b, rnd, orte[j] && orte[j].land ? 0.34 : 0.6, 4), b];
        seiten[i + '-' + j] = linie;
        form.push(...linie.slice(0, -1));
        if (j < n && j > i && abstand(a, b) > 65) kanten.push({ a: i, b: j, m: linie[8] });
      });
      return { id: i, x: s.x, y: s.y, form, nachbarn: [] };
    });
    kanten.forEach((k, id) => {
      const a = gebiete[k.a], b = gebiete[k.b], m = k.m;
      Object.assign(k, { id, ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: 2 * m.x - (a.x + b.x) / 2, cy: 2 * m.y - (a.y + b.y) / 2, laenge: abstand(a, m) + abstand(m, b) });
      a.nachbarn.push({ zu: k.b, kante: id }); b.nachbarn.push({ zu: k.a, kante: id });
    });
    const da = new Set([0]), q = [0];
    while (q.length) for (const x of gebiete[q.pop()].nachbarn) if (!da.has(x.zu)) { da.add(x.zu); q.push(x.zu); }
    if (da.size < n || gebiete.some(g => !drin(g, g.form) || g.x < 75 || g.x > 925)) return null;
    const kueste = [];
    for (const s in seiten) { const [i, j] = s.split('-').map(Number); if (i < n && j >= n) kueste.push(seiten[s]); }
    return { gebiete, kanten, kueste };
  }
  function karteBauen(nr) {
    const rnd = zufall(nr * 97 + 13); let k = null;
    while (!k) k = versuch(rnd);
    const g = k.gebiete;
    // Der Spieler startet unten, der Gegner möglichst weit weg, beide mit zwei Gebieten
    const unten = g.reduce((m, o) => (o.y > m.y ? o : m)), oben = g.reduce((m, o) => (abstand(o, unten) > abstand(m, unten) ? o : m));
    g.forEach(o => { o.besitzer = 0; o.art = 'stadt'; o.zahl = Math.round(3 + rnd() * 6); });
    [unten, oben].forEach((o, i) => {
      o.besitzer = i + 1; o.zahl = 14;
      const zwei = o.nachbarn.map(n => g[n.zu]).filter(x => !x.besitzer).sort((a, b) => abstand(a, o) - abstand(b, o))[0];
      if (zwei) { zwei.besitzer = i + 1; zwei.zahl = 8; }
    });
    // Besondere Gebäude in die Mitte, damit beide darum kämpfen
    const frei = g.filter(o => !o.besitzer).sort((a, b) => Math.abs(abstand(a, unten) - abstand(a, oben)) - Math.abs(abstand(b, unten) - abstand(b, oben)));
    const arten = ['wild', 'werk', 'kaserne', 'burg', 'stall', 'wild', 'burg'].slice(0, frei.length - 1);
    arten.forEach((a, i) => { frei[i].art = a; if (a === 'wild') frei[i].wildnis = true, frei[i].zahl = 14 + Math.round(rnd() * 4); if (a === 'burg') frei[i].zahl = 7; });
    g.forEach(o => { // Plätze, auf denen Figuren stehen und herumlaufen können
      o.plaetze = [];
      for (let v = 0; v < 400 && o.plaetze.length < 12; v++) {
        const p = { x: o.x + (rnd() - 0.5) * 260, y: o.y + (rnd() - 0.5) * 230 };
        if (Math.hypot((p.x - o.x) / 62, (p.y - o.y + 8) / 56) > 1 && drin(p, o.form) && o.form.every(f => abstand(f, p) > 24) && o.plaetze.every(f => abstand(f, p) > 22)) o.plaetze.push(p);
      }
      Object.assign(o, { auftrag: null, takt: 0, blitz: 0 });
    });
    return { nr, gebiete: g, kanten: k.kanten, kueste: k.kueste };
  }

  // ---------- Schlacht ----------
  class Spiel {
    constructor(nr, stark) {
      Object.assign(this, karteBauen(nr));
      this.ki = Object.assign({ pause: 2.6, wachstum: 0.9, reserve: 1.25, befehl: 0.35 }, stark);
      this.truppen = []; this.einsaetze = []; this.befehl = [0, BEFEHL.start, 20];
      this.zeit = 0; this.rest = 0; this.sieger = 0; this.ereignisse = []; this.streif = STREIFZUG;
      this.rnd = zufall(nr * 31 + 7); this.denken = 3; this.notruf = [];
    }
    abwehr(g) { return ARTEN[g.art].abwehr; }
    wachstum(g) { return g.besitzer ? ARTEN[g.art].wachstum * (g.besitzer === 2 ? this.ki.wachstum : 1) : 0; }
    macht(wem) { return this.gebiete.reduce((s, g) => s + (g.besitzer === wem ? g.zahl + 5 : 0), 0) + this.truppen.reduce((s, t) => s + (t.wem === wem ? t.kraft : 0), 0); }
    befehlTempo(wem) {
      const ich = this.macht(wem), er = this.macht(3 - wem);
      return BEFEHL.takt * (1 + BEFEHL.aufholen * Math.max(0, (er - ich) / (er + ich || 1))) * (wem === 2 ? this.ki.befehl : 1);
    }
    weg(von, nach) { // kürzester Weg; unterwegs nur durch eigenes Land
      if (von === nach) return null;
      const wem = this.gebiete[von].besitzer, d = { [von]: 0 }, her = {}, offen = new Set([von]), fertig = new Set();
      while (offen.size) {
        let n = -1;
        offen.forEach(i => { if (n < 0 || d[i] < d[n]) n = i; });
        offen.delete(n); fertig.add(n);
        if (n === nach) break;
        if (n !== von && this.gebiete[n].besitzer !== wem) continue;
        for (const { zu, kante } of this.gebiete[n].nachbarn) {
          const w = d[n] + this.kanten[kante].laenge;
          if (!fertig.has(zu) && (d[zu] === undefined || w < d[zu])) { d[zu] = w; her[zu] = { n, kante }; offen.add(zu); }
        }
      }
      if (!her[nach]) return null;
      const weg = [];
      for (let n = nach; n !== von; n = her[n].n) weg.unshift({ zu: n, kante: her[n].kante });
      return weg;
    }
    gebietBei(x, y) { const g = this.gebiete.find(g => drin({ x, y }, g.form)); return g ? g.id : -1; }
    // Welches Gebiet ist gemeint? px = Welteinheiten je Bildschirmpixel. Knapp daneben zählt auch.
    startSuchen(x, y, px, wem) {
      const g = this.gebietBei(x, y); if (g >= 0 && this.gebiete[g].besitzer === wem) return g;
      let best = -1, w = 60 * px;
      for (const k of this.gebiete) { const d = Math.hypot(k.x - x, k.y - y); if (k.besitzer === wem && d < w) { w = d; best = k.id; } }
      return best;
    }
    zielSuchen(anker, quellen, x, y, px) {
      const a = this.gebiete[anker], weit = Math.hypot(x - a.x, y - a.y), hier = this.gebietBei(x, y);
      if (weit < (quellen.length > 1 ? 40 : 24) * px) return anker;
      if (hier >= 0 && !quellen.includes(hier) && quellen.some(q => this.weg(q, hier))) return hier;
      let best = -1, w = 0.87; // zu kurz oder ins Wasser gewischt: Die Richtung zählt
      for (const { zu } of a.nachbarn) {
        const k = this.gebiete[zu], c = ((k.x - a.x) * (x - a.x) + (k.y - a.y) * (y - a.y)) / (abstand(k, a) * weit), g = Math.acos(Math.max(-1, Math.min(1, c)));
        if (!quellen.includes(zu) && g < w) { w = g; best = zu; }
      }
      return best;
    }
    senden(von, nach, anteil, wem) {
      const g = this.gebiete[von];
      if (g.besitzer !== wem || this.sieger) return false;
      const weg = this.weg(von, nach), menge = Math.floor(g.zahl * anteil);
      if (!weg || menge < 1) return false;
      g.auftrag = { weg, menge }; g.reihe = 0;
      return true;
    }
    // Eingreifen: Bomben treffen jedes Gebiet, das einem nicht gehört. Fallschirmjäger landen nur im eigenen.
    darf(was, ziel, wem) { const g = this.gebiete[ziel]; return !!g && !this.sieger && this.befehl[wem] >= EINSATZ[was].preis && (was === 'hilfe') === (g.besitzer === wem); }
    eingreifen(was, ziel, wem) {
      if (!this.darf(was, ziel, wem)) return false;
      this.befehl[wem] -= EINSATZ[was].preis;
      this.einsaetze.push({ was, ziel, wem, rest: EINSATZ[was].dauer });
      this.ereignisse.push({ typ: 'einsatz', was, ziel, wem });
      return true;
    }
    wirken(e) {
      const g = this.gebiete[e.ziel];
      if (e.was === 'hilfe') {
        if (g.besitzer === e.wem) g.zahl += HILFE;
        else { g.zahl -= HILFE / this.abwehr(g); if (g.zahl < 0) this.erobern(g, e.wem, -g.zahl * this.abwehr(g)); } // Gebiet ging inzwischen verloren: Sie kämpfen darum
      } else if (g.besitzer !== e.wem) {
        g.zahl = Math.max(0, g.zahl * 0.55 - 3); g.blitz = 1;
        for (const t of this.truppen) if (t.wem !== e.wem && drin(this.ort(t), g.form)) { t.tot = true; this.ereignisse.push({ typ: 'gefallen', ...this.ort(t), wem: t.wem, art: t.art }); }
        this.truppen = this.truppen.filter(t => !t.tot);
      }
      this.ereignisse.push({ typ: e.was, ziel: e.ziel, wem: e.wem });
    }
    ort(t) { const k = this.kanten[t.weg[t.i].kante]; return punkt(k, t.von === k.a ? t.s : 1 - t.s); }
    schritt(dt) {
      this.zeit += dt;
      if (!this.sieger) for (const w of [1, 2]) this.befehl[w] = Math.min(BEFEHL.max, this.befehl[w] + this.befehlTempo(w) * dt);
      // Letztes Aufgebot: Wer das erste Mal weit zurückfällt, darf sofort voll eingreifen
      for (const w of [1, 2]) if (!this.notruf[w] && this.zeit > 10 && this.macht(w) < this.macht(3 - w) * BEFEHL.notruf) { this.notruf[w] = true; this.befehl[w] = BEFEHL.max; this.ereignisse.push({ typ: 'notruf', wem: w }); }
      for (const e of this.einsaetze) if ((e.rest -= dt) <= 0) this.wirken(e);
      this.einsaetze = this.einsaetze.filter(e => e.rest > 0);
      for (const g of this.gebiete) {
        g.blitz = Math.max(0, g.blitz - dt * 3);
        const max = ARTEN[g.art].max;
        if (g.besitzer && g.zahl < max) g.zahl = Math.min(max, g.zahl + this.wachstum(g) * dt);
        if (!g.auftrag) continue;
        g.takt += dt * AUSSTOSS;
        while (g.auftrag) {
          let art = ARTEN[g.art].einheit; const m = Math.min(g.auftrag.menge, Math.floor(g.zahl));
          if (m < 1) { g.auftrag = null; g.takt = 0; break; }
          if (m < EINHEIT[art].kraft) art = 'soldat'; // der Rest geht zu Fuß
          const kraft = EINHEIT[art].kraft;
          if (g.takt < kraft) break;
          g.takt -= kraft; g.zahl -= kraft; g.auftrag.menge -= kraft;
          this.truppen.push({ wem: g.besitzer, art, kraft, weg: g.auftrag.weg, i: 0, s: 0, von: g.id, seite: art === 'panzer' ? 0 : (g.reihe++ % 3) - 1, tot: false });
        }
      }
      // Wilde Gebiete schicken ab und zu ein Tier auf Streifzug
      if ((this.streif -= dt) <= 0) {
        this.streif = STREIFZUG * (0.7 + this.rnd() * 0.6);
        const w = this.gebiete.filter(g => g.art === 'wild' && !g.besitzer && g.nachbarn.some(n => this.gebiete[n.zu].besitzer));
        if (w.length) {
          const g = w[Math.floor(this.rnd() * w.length)], z = g.nachbarn.filter(n => this.gebiete[n.zu].besitzer), n = z[Math.floor(this.rnd() * z.length)];
          this.truppen.push({ wem: 0, art: 'dino', kraft: EINHEIT.dino.kraft, weg: [n], i: 0, s: 0, von: g.id, seite: 0, tot: false });
          this.ereignisse.push({ typ: 'streifzug', von: g.id });
        }
      }
      const jeKante = new Map();
      for (const t of this.truppen) {
        const st = t.weg[t.i], ka = this.kanten[st.kante];
        t.s += EINHEIT[t.art].tempo * dt / ka.laenge;
        if (t.s >= 1) { this.ankunft(t, st.zu); if (t.tot) continue; }
        const jetzt = t.weg[t.i].kante, l = jeKante.get(jetzt);
        if (l) l.push(t); else jeKante.set(jetzt, [t]);
      }
      jeKante.forEach((liste, id) => { // Zusammenstoß auf demselben Weg
        if (liste.length < 2 || liste.every(t => t.wem === liste[0].wem)) return;
        const ka = this.kanten[id], hin = [], her = [];
        for (const t of liste) { t.pos = t.von === ka.a ? t.s : 1 - t.s; (t.von === ka.a ? hin : her).push(t); }
        hin.sort((x, y) => y.pos - x.pos); her.sort((x, y) => x.pos - y.pos);
        for (const a of hin) for (const b of her) {
          if (a.tot || b.pos > a.pos) break;
          if (b.tot || a.wem === b.wem || a.pos - b.pos > 0.25) continue;
          const m = Math.min(a.kraft, b.kraft), p = punkt(ka, a.pos);
          for (const t of [a, b]) if ((t.kraft -= m) <= 0) { t.tot = true; this.ereignisse.push({ typ: 'gefallen', x: p.x, y: p.y, wem: t.wem, art: t.art }); }
        }
      });
      this.truppen = this.truppen.filter(t => !t.tot);
      if ((this.denken -= dt) <= 0) { this.denken = this.ki.pause * (0.7 + this.rnd() * 0.6); this.kiZug(2, this.ki.reserve); this.kiEingriff(2); }
      if (!this.sieger) {
        const lebt = w => this.gebiete.some(g => g.besitzer === w) || this.truppen.some(t => t.wem === w);
        if (!lebt(1)) this.sieger = -1; else if (!lebt(2)) this.sieger = 1;
      }
    }
    erobern(g, wem, rest) {
      const vorher = g.besitzer, wild = g.art === 'wild';
      g.besitzer = wem; g.zahl = Math.max(1, rest || 0); g.auftrag = null; g.takt = 0;
      if (wild) { g.art = 'stadt'; g.zahl += BEUTE; this.befehl[wem] = Math.min(BEFEHL.max, this.befehl[wem] + BEFEHL.beute); }
      this.ereignisse.push({ typ: 'erobert', ziel: g.id, wem, vorher, wild });
    }
    ankunft(t, ziel) {
      const g = this.gebiete[ziel];
      if (t.wem && g.besitzer === t.wem) {
        if (t.i < t.weg.length - 1) { t.i++; t.s = 0; t.von = ziel; return; }
        g.zahl += t.kraft; t.tot = true; return;
      }
      t.tot = true; g.blitz = 1;
      const p = punkt(this.kanten[t.weg[t.i].kante], t.von === this.kanten[t.weg[t.i].kante].a ? 0.86 : 0.14);
      this.ereignisse.push({ typ: 'gefallen', x: p.x, y: p.y, wem: t.wem, art: t.art });
      g.zahl -= t.kraft / this.abwehr(g);
      if (!t.wem) g.zahl = Math.max(0, g.zahl); // Tiere plündern, erobern aber nicht
      else if (g.zahl < 0) this.erobern(g, t.wem);
    }
    kiZug(wem, reserve) {
      const mein = this.gebiete.filter(g => g.besitzer === wem), ziele = new Set(); let best = null;
      mein.forEach(g => g.nachbarn.forEach(n => { if (this.gebiete[n.zu].besitzer !== wem) ziele.add(n.zu); }));
      ziele.forEach(z => {
        const g = this.gebiete[z], nah = mein.filter(m => m.nachbarn.some(n => n.zu === z) && m.zahl > 4 && !m.auftrag).sort((a, b) => b.zahl - a.zahl);
        const schon = this.truppen.reduce((s, t) => s + (t.wem === wem && t.weg[t.weg.length - 1].zu === z ? t.kraft : 0), 0);
        const noetig = (g.zahl + this.wachstum(g) * 3 + 2) * this.abwehr(g) * reserve - schon;
        if (noetig <= 0) return;
        let summe = 0; const wer = [];
        for (const m of nah) { if (summe >= noetig) break; wer.push(m); summe += m.zahl * 0.9; }
        if (summe < noetig) return;
        const wert = (ARTEN[g.art].wachstum + (g.art === 'wild' ? 1 : 0) + (g.besitzer ? 0.6 : 0)) / (noetig + 6) * (0.8 + this.rnd() * 0.4);
        if (!best || wert > best.wert) best = { z, wer, wert, anteil: Math.min(1, noetig / summe) };
      });
      if (best) best.wer.forEach(m => this.senden(m.id, best.z, Math.max(0.5, 0.9 * best.anteil), wem));
      const front = mein.filter(g => g.nachbarn.some(n => this.gebiete[n.zu].besitzer !== wem));
      mein.forEach(g => { // Hinterland schickt Nachschub an die Front
        if (g.zahl < 12 || g.auftrag || front.includes(g) || !front.length) return;
        this.senden(g.id, front.reduce((a, b) => (abstand(g, a) <= abstand(g, b) ? a : b)).id, 0.8, wem);
      });
    }
    kiEingriff(wem) {
      // Bedrohtes eigenes Gebiet retten, sonst das stärkste feindliche Grenzgebiet bombardieren
      const gefahr = this.gebiete.filter(g => g.besitzer === wem).map(g => ({ g, n: this.truppen.reduce((s, t) => s + (t.wem === 3 - wem && t.weg[t.weg.length - 1].zu === g.id ? t.kraft : 0), 0) }))
        .filter(x => x.n > x.g.zahl * this.abwehr(x.g) && x.n < (x.g.zahl + HILFE) * this.abwehr(x.g))[0];
      if (gefahr) return this.eingreifen('hilfe', gefahr.g.id, wem);
      const z = this.gebiete.filter(g => g.besitzer === 3 - wem && g.zahl > 20 && g.nachbarn.some(n => this.gebiete[n.zu].besitzer === wem)).sort((a, b) => b.zahl - a.zahl)[0];
      if (z && this.eingreifen('bomben', z.id, wem)) return true;
      // Im Rückstand nicht sparen: Fallschirmjäger für den Gegenangriff
      if (this.macht(wem) > this.macht(3 - wem) * 0.75) return false;
      const f = this.gebiete.filter(g => g.besitzer === wem && g.nachbarn.some(n => this.gebiete[n.zu].besitzer !== wem)).sort((a, b) => b.zahl - a.zahl)[0];
      return !!f && this.eingreifen('hilfe', f.id, wem);
    }
    lauf(dt) { // feste Schrittweite, unabhängig von der Bildrate
      this.rest = Math.min(this.rest + dt, 0.2);
      while (this.rest >= SCHRITT) { this.schritt(SCHRITT); this.rest -= SCHRITT; }
    }
  }
  const api = { WELT, ARTEN, EINHEIT, EINSATZ, BEFEHL, HILFE, SCHRITT, Spiel, karteBauen, punkt, drin, zufall };
  if (typeof module !== 'undefined') module.exports = api; else root.Regeln = api;
})(this);
