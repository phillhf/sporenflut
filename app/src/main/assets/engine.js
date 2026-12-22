// Spielregeln, Levelerzeugung und Gegner. Ohne Anzeige, damit alles automatisch testbar ist.
(function (root) {
  'use strict';
  const WELT = { b: 1000, h: 1700 };
  const ARTEN = {
    normal: { name: 'Kolonie', wachstum: 1, abwehr: 1, max: 50, r: 60 },
    brut: { name: 'Brutpilz', wachstum: 1.7, abwehr: 0.85, max: 40, r: 53 },
    wehr: { name: 'Wehrpilz', wachstum: 0.65, abwehr: 1.6, max: 70, r: 68 },
    schleuder: { name: 'Schleuderpilz', wachstum: 0.6, abwehr: 1, max: 45, r: 58 },
    boss: { name: 'Riesenpilz', wachstum: 1.8, abwehr: 1.3, max: 120, r: 88 }
  };
  const TEMPO = 190, AUSSTOSS = 14, SCHRITT = 1 / 30;
  const SCHUSS = { takt: 0.35, weite: 330 }, REGEN = { alle: 26, dauer: 9, faktor: 2 };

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

  function punkt(k, t) { // Punkt auf dem gebogenen Faden
    const u = 1 - t;
    return { x: u * u * k.ax + 2 * u * t * k.cx + t * t * k.bx, y: u * u * k.ay + 2 * u * t * k.cy + t * t * k.by };
  }

  function levelBauen(nr) {
    const rnd = zufall(nr * 97 + 13);
    const gegner = nr < 5 ? 1 : nr < 14 ? 1 + (nr % 2) : nr < 25 ? 2 : 2 + (nr % 2);
    const anzahl = Math.min(20, Math.round(6 + nr * 0.45 + rnd() * 2 + gegner));
    const orte = [];
    let min = 330;
    while (orte.length < anzahl) {
      let ok = false;
      for (let v = 0; v < 60 && !ok; v++) {
        const p = { x: 100 + rnd() * (WELT.b - 200), y: 120 + rnd() * (WELT.h - 260) };
        if (orte.every(o => abstand(o, p) > min)) { orte.push(p); ok = true; }
      }
      if (!ok) min *= 0.94;
    }
    // Startplätze: möglichst weit auseinander, der Spieler unten
    const start = [orte.reduce((m, o, i) => (o.y > orte[m].y ? i : m), 0)];
    while (start.length <= gegner) {
      let best = -1, wert = -1;
      orte.forEach((o, i) => {
        if (start.includes(i)) return;
        const d = Math.min(...start.map(s => abstand(o, orte[s])));
        if (d > wert) { wert = d; best = i; }
      });
      start.push(best);
    }
    const knoten = orte.map((o, i) => {
      const s = start.indexOf(i), w = rnd();
      const art = s >= 0 || nr < 3 ? 'normal' : w < 0.17 ? 'brut' : w < 0.32 && nr > 4 ? 'wehr' : 'normal';
      return {
        id: i, x: o.x, y: o.y, art, besitzer: s >= 0 ? s + 1 : 0,
        zahl: s >= 0 ? 15 : Math.round(4 + rnd() * Math.min(14, 5 + nr * 0.5)), auftrag: null, takt: 0, nachbarn: [], blitz: 0
      };
    });
    // Gabriel-Graph: zusammenhängend und ohne sich kreuzende Fäden
    const kanten = [];
    for (let i = 0; i < anzahl; i++) for (let j = i + 1; j < anzahl; j++) {
      const a = orte[i], b = orte[j], m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, r = abstand(a, b) / 2;
      if (orte.some((o, k) => k !== i && k !== j && abstand(o, m) < r)) continue;
      const bogen = (rnd() - 0.5) * 0.28;
      const k = {
        id: kanten.length, a: i, b: j, ax: a.x, ay: a.y, bx: b.x, by: b.y,
        cx: m.x - (b.y - a.y) * bogen, cy: m.y + (b.x - a.x) * bogen, laenge: r * 2 * (1 + bogen * bogen)
      };
      kanten.push(k);
      knoten[i].nachbarn.push({ zu: j, kante: k.id });
      knoten[j].nachbarn.push({ zu: i, kante: k.id });
    }
    // Besonderheiten: eigener Zufall, damit die Karten selbst gleich bleiben
    const bes = zufall(nr * 53 + 9), mit = (ab, chance) => { const w = bes(); return nr >= ab && (nr < ab + 10 || w < chance); };
    const regeln = { einbahn: mit(11, 0.55), schleuder: mit(21, 0.6), regen: mit(31, 0.55), boss: nr % 10 === 0 };
    if (regeln.boss) { const b = knoten[start[1]]; b.art = 'boss'; b.zahl = 15 + Math.min(45, nr / 2); }
    if (regeln.schleuder) {
      const frei = knoten.filter(k => !k.besitzer).sort((a, b) => b.nachbarn.length - a.nachbarn.length);
      frei.slice(0, nr > 30 ? 2 : 1).forEach(k => { k.art = 'schleuder'; });
    }
    if (regeln.einbahn) {
      let rest = 2 + Math.floor(bes() * 3 + Math.min(3, nr / 25));
      for (const k of kanten.slice().sort(() => bes() - 0.5)) {
        if (!rest) break;
        k.richtung = bes() < 0.5 ? 1 : -1;
        // Nur, wenn danach weiterhin jede Kolonie von jeder aus erreichbar ist
        if (alleErreichbar(anzahl, kanten)) rest--; else k.richtung = 0;
      }
      knoten.forEach(k => { k.nachbarn = k.nachbarn.filter(n => offen(kanten[n.kante], k.id)); });
    }
    const typen = ['stuermer', 'hueter', 'lauerer'], ab = Math.floor(bes() * 3), gegnerArt = [];
    for (let i = 0; i < gegner; i++) gegnerArt[i + 2] = nr < 6 || nr === 10 ? 'normal' : typen[(ab + i) % 3];
    return { nr, gegner, knoten, kanten, regeln, gegnerArt };
  }
  // Darf man von dieser Kolonie aus in den Faden hinein?
  const offen = (k, von) => !k.richtung || (k.richtung === 1 ? k.a : k.b) === von;
  function alleErreichbar(n, kanten) {
    for (const rueck of [false, true]) {
      const da = new Set([0]), q = [0];
      while (q.length) {
        const i = q.pop();
        for (const k of kanten) {
          if (k.a !== i && k.b !== i) continue;
          const j = k.a === i ? k.b : k.a;
          if (!da.has(j) && offen(k, rueck ? j : i)) { da.add(j); q.push(j); }
        }
      }
      if (da.size < n) return false;
    }
    return true;
  }

  function gegnerStaerke(nr) {
    const s = Math.min(1, (nr - 1) / 45), mehr = Math.log2(1 + Math.max(0, nr - 46) / 25); // danach langsam, aber ohne Ende
    return { pause: 3.6 - 2.4 * s, wachstum: 0.65 + 0.6 * s + 0.16 * mehr, reserve: 1.45 - 0.35 * s, abwehr: 1 + 0.08 * mehr };
  }

  class Spiel {
    constructor(nr, ausbau) {
      const l = levelBauen(nr), a = Object.assign({ start: 0, wachstum: 0, abwehr: 0 }, ausbau);
      Object.assign(this, l);
      this.ki = gegnerStaerke(nr);
      this.bonus = { wachstum: 1 + wirkung('wachstum', a.wachstum) / 100, abwehr: 1 + wirkung('abwehr', a.abwehr) / 100 };
      this.knoten.forEach(k => { if (k.besitzer === 1) k.zahl += wirkung('start', a.start); });
      this.sporen = []; this.zeit = 0; this.rest = 0; this.sieger = 0; this.ereignisse = [];
      this.regen = 0; this.regenIn = 14; this.schwung = [];
      this.denken = []; this.rnd = zufall(nr * 31 + 7);
      for (let i = 2; i <= this.gegner + 1; i++) this.denken[i] = 1.5 + this.rnd() * this.ki.pause;
    }
    abwehr(k) { return ARTEN[k.art].abwehr * (k.besitzer === 1 ? this.bonus.abwehr : k.besitzer ? this.ki.abwehr : 1); }
    wachstum(k) {
      if (!k.besitzer) return 0;
      return ARTEN[k.art].wachstum * (k.besitzer === 1 ? this.bonus.wachstum : this.ki.wachstum) * (this.regen > 0 ? REGEN.faktor : 1);
    }
    // Kürzester Weg; unterwegs nur durch eigene Kolonien
    weg(von, nach) {
      if (von === nach) return null;
      const wem = this.knoten[von].besitzer, d = { [von]: 0 }, her = {}, offen = new Set([von]), fertig = new Set();
      while (offen.size) {
        let n = -1;
        offen.forEach(i => { if (n < 0 || d[i] < d[n]) n = i; });
        offen.delete(n); fertig.add(n);
        if (n === nach) break;
        if (n !== von && this.knoten[n].besitzer !== wem) continue;
        for (const { zu, kante } of this.knoten[n].nachbarn) {
          const w = d[n] + this.kanten[kante].laenge;
          if (!fertig.has(zu) && (d[zu] === undefined || w < d[zu])) { d[zu] = w; her[zu] = { n, kante }; offen.add(zu); }
        }
      }
      if (!her[nach]) return null;
      const weg = [];
      for (let n = nach; n !== von; n = her[n].n) weg.unshift({ zu: n, kante: her[n].kante });
      return weg;
    }
    // Welche eigene Kolonie ist beim Aufsetzen des Fingers gemeint? px = Welteinheiten je Bildschirmpixel
    startSuchen(x, y, px, wem) {
      let best = -1, w = 80 * px;
      for (const k of this.knoten) { const d = Math.hypot(k.x - x, k.y - y); if (k.besitzer === wem && d < w) { w = d; best = k.id; } }
      return best;
    }
    // Welches Ziel meint der Finger? Er muss es nicht genau treffen: Nahe Kolonien ziehen ihn an,
    // sonst zählt die Richtung des Wischs. Rückgabe: Kolonie oder -1.
    zielSuchen(anker, quellen, x, y, px) {
      const a = this.knoten[anker], weit = Math.hypot(x - a.x, y - a.y);
      // Zurück auf der Startkolonie = abbrechen; auf einer unterwegs mitgenommenen = dorthin schicken
      if (weit < (quellen.length > 1 ? 44 : 26) * px) return anker;
      const nah = this.knoten.filter(k => k.id !== anker && !quellen.includes(k.id))
        .map(k => ({ id: k.id, d: Math.hypot(k.x - x, k.y - y) })).filter(k => k.d < 75 * px).sort((p, q) => p.d - q.d);
      for (const k of nah) if (quellen.some(q => this.weg(q, k.id))) return k.id;
      let best = -1, w = 0.87; // etwa 50 Grad zu jeder Seite
      for (const { zu } of a.nachbarn) {
        const k = this.knoten[zu], c = ((k.x - a.x) * (x - a.x) + (k.y - a.y) * (y - a.y)) / (abstand(k, a) * weit), g = Math.acos(Math.max(-1, Math.min(1, c)));
        if (!quellen.includes(zu) && g < w) { w = g; best = zu; }
      }
      return best;
    }
    senden(von, nach, anteil, wem) {
      const k = this.knoten[von];
      if (k.besitzer !== wem || this.sieger) return false;
      const weg = this.weg(von, nach), menge = Math.floor(k.zahl * anteil);
      if (!weg || menge < 1) return false;
      k.auftrag = { weg, menge };
      return true;
    }
    schritt(dt) {
      this.zeit += dt;
      if (this.regeln.regen) {
        if (this.regen > 0) this.regen -= dt;
        else if ((this.regenIn -= dt) <= 0) { this.regen = REGEN.dauer; this.regenIn = REGEN.alle; this.ereignisse.push({ typ: 'regen' }); }
      }
      for (const k of this.knoten) {
        k.blitz = Math.max(0, k.blitz - dt * 3);
        const max = ARTEN[k.art].max;
        if (k.besitzer && k.zahl < max) k.zahl = Math.min(max, k.zahl + this.wachstum(k) * dt);
        if (!k.auftrag) continue;
        k.takt += dt * AUSSTOSS;
        while (k.takt >= 1 && k.auftrag) {
          k.takt--;
          if (k.zahl < 1 || k.auftrag.menge < 1) { k.auftrag = null; k.takt = 0; break; }
          k.zahl--; k.auftrag.menge--;
          this.sporen.push({ wem: k.besitzer, weg: k.auftrag.weg, i: 0, s: 0, von: k.id, seite: this.rnd() * 2 - 1, tot: false });
        }
      }
      const jeKante = new Map();
      for (const s of this.sporen) {
        const st = s.weg[s.i], ka = this.kanten[st.kante];
        s.s += TEMPO * dt / ka.laenge;
        if (s.s >= 1) { this.ankunft(s, st.zu); if (s.tot) continue; }
        const jetzt = s.weg[s.i].kante, l = jeKante.get(jetzt);
        if (l) l.push(s); else jeKante.set(jetzt, [s]);
      }
      // Gegnerische Sporen auf demselben Faden heben sich gegenseitig auf
      jeKante.forEach((liste, id) => {
        if (liste.length < 2 || liste.every(s => s.wem === liste[0].wem)) return;
        const ka = this.kanten[id], hin = [], her = [];
        for (const s of liste) { s.pos = s.von === ka.a ? s.s : 1 - s.s; (s.von === ka.a ? hin : her).push(s); }
        hin.sort((x, y) => y.pos - x.pos); her.sort((x, y) => x.pos - y.pos);
        for (const a of hin) for (const b of her) {
          if (b.pos > a.pos) break;
          if (b.tot || a.wem === b.wem || a.pos - b.pos > 0.25) continue;
          a.tot = b.tot = true;
          this.ereignisse.push({ typ: 'puff', kante: id, t: a.pos, wem: a.wem });
          break;
        }
      });
      this.sporen = this.sporen.filter(s => !s.tot);
      for (const k of this.knoten) if (k.art === 'schleuder' && k.besitzer) this.schleudern(k, dt);
      for (let i = 2; i <= this.gegner + 1; i++) if ((this.denken[i] -= dt) <= 0) {
        const art = this.gegnerArt[i], eile = this.schwung[i] > 0 ? 0.35 : art === 'stuermer' ? 0.65 : 1;
        this.denken[i] = this.ki.pause * (0.7 + this.rnd() * 0.6) * eile;
        this.kiZug(i, this.ki.reserve, art);
      }
      const da = new Set();
      this.knoten.forEach(k => k.besitzer && da.add(k.besitzer));
      this.sporen.forEach(s => da.add(s.wem));
      if (!this.sieger) {
        if (!da.has(1)) this.sieger = -1;
        else if (da.size === 1) this.sieger = 1;
      }
    }
    // Schleuderpilze schießen fremde Sporen von den Fäden, die an ihnen hängen
    schleudern(k, dt) {
      if ((k.laden = (k.laden || 0) - dt) > 0) return;
      let best = null, w = SCHUSS.weite;
      for (const s of this.sporen) {
        if (s.wem === k.besitzer || s.tot) continue;
        const ka = this.kanten[s.weg[s.i].kante];
        if (ka.a !== k.id && ka.b !== k.id) continue;
        const p = punkt(ka, s.von === ka.a ? s.s : 1 - s.s), d = abstand(p, k);
        if (d < w) { w = d; best = { s, p }; }
      }
      if (!best) return;
      best.s.tot = true; k.laden = SCHUSS.takt;
      this.sporen = this.sporen.filter(s => !s.tot);
      this.ereignisse.push({ typ: 'schuss', von: k.id, x: best.p.x, y: best.p.y, wem: k.besitzer });
    }
    ankunft(s, ziel) {
      const k = this.knoten[ziel];
      if (k.besitzer === s.wem) {
        if (s.i < s.weg.length - 1) { s.i++; s.s = 0; s.von = ziel; return; }
        k.zahl++; s.tot = true; return;
      }
      s.tot = true;
      k.zahl -= 1 / this.abwehr(k);
      k.blitz = 1;
      if (k.zahl < 0) {
        const vorher = k.besitzer;
        k.besitzer = s.wem; k.zahl = 1; k.auftrag = null; k.takt = 0;
        this.ereignisse.push({ typ: 'erobert', knoten: ziel, wem: s.wem, vorher });
      }
    }
    kiZug(wem, reserve, art) {
      const mein = this.knoten.filter(k => k.besitzer === wem);
      // Lauerer sammelt, bis seine Kolonien gut gefüllt sind, und schlägt dann mehrmals schnell zu
      if (art === 'lauerer') {
        const voll = mein.reduce((s, k) => s + k.zahl, 0) / (mein.reduce((s, k) => s + ARTEN[k.art].max, 0) || 1);
        if (this.schwung[wem] > 0) this.schwung[wem]--; else if (voll > 0.6) this.schwung[wem] = 5;
      }
      const vorrat = art === 'hueter' ? 12 : 0; // Hüter lässt immer eine Wache zurück
      let best = null;
      const ziele = new Set();
      mein.forEach(k => k.nachbarn.forEach(n => { if (this.knoten[n.zu].besitzer !== wem) ziele.add(n.zu); }));
      ziele.forEach(z => {
        const k = this.knoten[z];
        if (art === 'lauerer' && k.besitzer && !(this.schwung[wem] > 0)) return;
        const wache = k.besitzer ? vorrat : 0;
        const nah = mein.filter(m => m.nachbarn.some(n => n.zu === z) && m.zahl > 4 && !m.auftrag).sort((a, b) => b.zahl - a.zahl);
        const schon = this.sporen.filter(s => s.wem === wem && s.weg[s.weg.length - 1].zu === z).length;
        const noetig = (k.zahl + this.wachstum(k) * 2.5 + 2) * this.abwehr(k) * reserve * (art === 'stuermer' ? 0.88 : 1) + (k.art === 'schleuder' && k.besitzer ? 8 : 0) - schon;
        if (noetig <= 0) return;
        let summe = 0; const wer = [];
        for (const m of nah) { if (summe >= noetig) break; wer.push(m); summe += Math.max(0, m.zahl - wache) * 0.9; }
        if (summe < noetig) return;
        const wert = (ARTEN[k.art].wachstum + (k.besitzer ? (art === 'stuermer' ? 1.4 : art === 'hueter' ? 0.2 : 0.5) : 0)) / (noetig + 6) * (0.8 + this.rnd() * 0.4);
        if (!best || wert > best.wert) best = { z, wer, wert, anteil: Math.min(1, noetig / summe), wache };
      });
      if (best) best.wer.forEach(m => this.senden(m.id, best.z, Math.min(Math.max(0.5, 0.9 * best.anteil), 1 - best.wache / Math.max(m.zahl, best.wache + 1)), wem));
      // Hinterland schickt Nachschub an die Front
      const front = mein.filter(k => k.nachbarn.some(n => this.knoten[n.zu].besitzer !== wem));
      mein.forEach(k => {
        if (k.zahl < 18 || k.auftrag || front.includes(k) || !front.length) return;
        const f = front.reduce((a, b) => (abstand(k, a) <= abstand(k, b) ? a : b));
        this.senden(k.id, f.id, 0.8, wem);
      });
    }
    lauf(dt) { // feste Schrittweite, unabhängig von der Bildrate
      this.rest = Math.min(this.rest + dt, 0.2);
      while (this.rest >= SCHRITT) { this.schritt(SCHRITT); this.rest -= SCHRITT; }
    }
  }
  const lohn = nr => (20 + nr * 4) * (nr % 10 ? 1 : 3);
  const preis = stufe => Math.round(30 * Math.pow(1.32, Math.min(stufe, 12))) + Math.max(0, stufe - 12) * 60;
  // Ab Stufe 12 bringt jede weitere Stufe etwas weniger. Startsporen in Stück, sonst in Prozent
  function wirkung(was, n) { const viel = Math.min(n, 12), rest = Math.max(0, n - 12); return was === 'start' ? viel * 3 + rest * 2 : viel * 7 + rest * 4; }
  const api = { WELT, ARTEN, SCHRITT, Spiel, levelBauen, punkt, zufall, lohn, preis, wirkung, gegnerStaerke, REGEN, MAXSTUFE: 25 };
  if (typeof module !== 'undefined') module.exports = api; else root.Regeln = api;
})(this);
