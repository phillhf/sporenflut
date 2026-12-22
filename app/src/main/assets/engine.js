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
    let ecken = [[-600, -600], [1600, -600], [1600, 3200], [-600, 3200]].map(([x, y]) => ({ x, y, zu: -1 }));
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
  // Aus Orten (die ersten n sind Land) werden Gebiete mit gemeinsamen Grenzen, Nachbarn und Küste
  function zerlegen(orte, n, rnd, mindest) {
    const seiten = {}, kanten = [], kueste = [];
    const gebiete = orte.slice(0, n).map((o, i) => {
      const e = zelle(orte, i), form = [], m = e.reduce((m, p) => ({ x: m.x + p.x / e.length, y: m.y + p.y / e.length }), { x: 0, y: 0 });
      e.forEach((a, k) => {
        const b = e[(k + 1) % e.length], j = a.zu, schon = seiten[j + '-' + i];
        const linie = schon ? schon.slice().reverse() : [...krumm(a, b, rnd, orte[j] && orte[j].land ? 0.34 : 0.6, 4), b];
        seiten[i + '-' + j] = linie; form.push(...linie.slice(0, -1));
        if (j < n && j > i && abstand(a, b) > mindest) kanten.push({ a: i, b: j, m: linie[8] });
      });
      return { id: i, x: m.x, y: m.y, form, nachbarn: [] };
    });
    for (const s in seiten) { const [i, j] = s.split('-').map(Number); if (i < n && j >= n) kueste.push(seiten[s]); }
    return { gebiete, kanten, kueste };
  }
  function verbinden({ gebiete, kanten }) {
    kanten.forEach((k, id) => {
      const a = gebiete[k.a], b = gebiete[k.b], m = k.m;
      Object.assign(k, { id, ax: a.x, ay: a.y, bx: b.x, by: b.y, cx: 2 * m.x - (a.x + b.x) / 2, cy: 2 * m.y - (a.y + b.y) / 2, laenge: abstand(a, m) + abstand(m, b) });
      a.nachbarn.push({ zu: k.b, kante: id }); b.nachbarn.push({ zu: k.a, kante: id });
    });
  }
  function teil(gebiete, von, ohne) { // alles, was von hier aus erreichbar ist
    const da = new Set([von]), q = [von];
    while (q.length) for (const x of gebiete[q.pop()].nachbarn) if (x.zu !== ohne && !da.has(x.zu)) { da.add(x.zu); q.push(x.zu); }
    return da;
  }
  function versuch(rnd, soll) {
    const orte = [], f = soll ? Math.sqrt(soll / 15.5) : 1;
    for (let z = -2; z < 10; z++) for (let s = -2; s < 6; s++) orte.push({ x: 145 + s * 237 + (z % 2 ? 118 : 0) + (rnd() - 0.5) * 95, y: 110 + z * 205 + (rnd() - 0.5) * 85 });
    orte.forEach(o => { const u = Math.hypot((o.x - 500) / (445 * f), (o.y - 740) / (700 * f)); o.land = u + (rnd() - 0.5) * 0.34 < 0.93 && o.x > 85 && o.x < 915 && o.y > 90 && o.y < 1410; });
    orte.sort((a, b) => b.land - a.land);
    const n = orte.filter(o => o.land).length; if (soll ? Math.abs(n - soll) > 1 : n < 13 || n > 18) return null;
    const k = zerlegen(orte, n, rnd, 65); verbinden(k);
    return teil(k.gebiete, 0).size < n || k.gebiete.some(g => !drin(g, g.form) || g.x < 75 || g.x > 925) ? null : k;
  }

  // ---------- Weltkarte für den Feldzug ----------
  const NAMEN = ['Kinderzimmer', 'Bauklotzbucht', 'Murmelmoor', 'Kreiselküste', 'Knopfingen', 'Teppichtal', 'Puppenstein', 'Würfelwald', 'Kissenberge', 'Schnurland', 'Pappkap', 'Brummkreiselheide', 'Dominodorf', 'Stelzenstrand', 'Zinnfeld', 'Trommelhügel', 'Drachenwiese', 'Schaukelpass', 'Kartenhausen', 'Kasperkliff', 'Lokomotivia', 'Gummientensee', 'Holzpferdhöhe', 'Blechstadt', 'Kleisterklamm', 'Wackelturm', 'Flummifels', 'Reifenrund', 'Seifenkistental', 'Knallerbsenkap', 'Lampionlagune', 'Konfettikamm', 'Rasselriff', 'Tretrollertor', 'Luftballonien', 'Puzzlepfad', 'Hampelmannheim', 'Glitzergrund', 'Schleifenburg', 'Zauberwürfel', 'Papierfliegerpass', 'Spieluhrspitze'];
  const WELTMASS = { b: 1000, h: 2330 };
  let welt = null;
  function weltBauen() { // immer dieselbe Welt
    if (welt) return welt;
    const land = [[420, 2070, 310, 180], [700, 1660, 250, 185], [265, 1390, 225, 215], [700, 1050, 250, 205], [290, 720, 240, 190], [610, 300, 310, 200]];
    for (let v = 1; !welt; v++) {
      const rnd = zufall(v * 71 + 5), orte = [];
      for (let z = -3; z < 18; z++) for (let s = -3; s < 9; s++) orte.push({ x: 60 + s * 185 + (z % 2 ? 92 : 0) + (rnd() - 0.5) * 75, y: 60 + z * 160 + (rnd() - 0.5) * 65 });
      orte.forEach(o => { o.land = o.x > 90 && o.x < 910 && o.y > 100 && o.y < 2230 && land.some(l => Math.hypot((o.x - l[0]) / l[2], (o.y - l[1]) / l[3]) + (rnd() - 0.5) * 0.2 < 1); });
      orte.sort((a, b) => b.land - a.land || b.y - a.y);
      const n = orte.filter(o => o.land).length; if (n < 28 || n > 38) continue;
      const k = zerlegen(orte, n, rnd, 45);
      // Seewege verbinden die Inseln über die kürzeste Strecke
      for (;;) {
        k.gebiete.forEach(g => { g.nachbarn = []; }); verbinden(k);
        const da = teil(k.gebiete, 0); if (da.size === n) break; let best = null;
        for (const i of da) for (const g of k.gebiete) if (!da.has(g.id)) { const d = abstand(k.gebiete[i], g); if (!best || d < best.d) best = { d, a: k.gebiete[i], b: g }; }
        k.kanten.push({ a: best.a.id, b: best.b.id, see: true, m: { x: (best.a.x + best.b.x) / 2 + 25, y: (best.a.y + best.b.y) / 2 } });
      }
      const heimat = k.gebiete.reduce((m, g) => (g.y > m.y ? g : m)).id, haupt = k.gebiete.reduce((m, g) => (g.y < m.y ? g : m)).id;
      if (teil(k.gebiete, heimat, haupt).size < n - 1 || k.gebiete.some(g => !drin(g, g.form))) continue;
      let i = 1; k.gebiete.forEach(g => { g.name = g.id === heimat ? NAMEN[0] : g.id === haupt ? 'Hauptstadt des Gegners' : NAMEN[i++]; });
      welt = { gebiete: k.gebiete, kanten: k.kanten, kueste: k.kueste, heimat, haupt };
    }
    return welt;
  }

  // ---------- Schwierigkeit ----------
  // Stufe 1 ist fast ein Spaziergang. Neues kommt einzeln dazu. pech = Niederlagen hintereinander, dann lässt der Gegner nach.
  const NEUES = { 3: ['kaserne', 'Neu: Kasernen bilden Soldaten schneller aus.'], 4: ['hilfe', 'Neu: Fallschirme. Schick Verstärkung in eins deiner Gebiete, wenn es eng wird.'], 5: ['burg', 'Neu: Burgen halten viel mehr aus.'], 6: ['wild', 'Neu: Auf wilden Gebieten leben Dinos. Wer sie besiegt, bekommt Beute.'], 7: ['bomben', 'Neu: Bomben. Triff ein Gebiet, das zu stark für dich ist.'], 9: ['stall', 'Neu: Der Reiterhof schickt schnelle Reiter.'], 11: ['werk', 'Neu: Das Panzerwerk baut langsame, starke Panzer.'], 13: ['gegner', 'Ab jetzt greift auch der Gegner mit Bomben und Fallschirmen ein.'] };
  function plan(stufe, pech, finale) {
    const s = Math.max(1, stufe), da = w => Object.keys(NEUES).some(n => n <= s && NEUES[n][0] === w), t = Math.min(1, (s - 1) / 32), mehr = Math.log2(1 + Math.max(0, s - 33) / 20), mild = Math.pow(0.85, Math.min(5, pech || 0));
    // Ab Stufe 11 rüstet auch der Gegner auf, damit die Werkstatt nötig bleibt
    const x = Math.max(0, s - 10), auf = (Math.min(1, x / 21) + 0.6 * Math.log2(1 + Math.max(0, x - 21) / 20)) * mild;
    return {
      stufe: s, gross: Math.min(17, 5 + Math.round((s - 1) * 0.5)), neu: NEUES[s] ? NEUES[s][1] : '', bomben: da('bomben'), hilfe: da('hilfe'), finale: !!finale,
      arten: ['wild', 'werk', 'kaserne', 'burg', 'stall', 'wild', 'burg'].filter(da),
      ki: { pause: (7 - 4.6 * t) / mild / (1 + 0.15 * mehr), wachstum: (0.4 + 0.5 * t + 0.12 * mehr) * mild + 0.4 * auf, abwehr: 1 + 0.4 * auf, start: 12 * auf, reserve: 1.8 - 0.55 * t, befehl: da('gegner') ? 0.12 + 0.25 * t : 0, warte: 14 - 10 * t }
    };
  }
  function karteBauen(nr, p) {
    const rnd = zufall(nr * 97 + 13); let k = null;
    while (!k) k = versuch(rnd, p && p.gross);
    const g = k.gebiete;
    // Der Spieler startet unten, der Gegner möglichst weit weg, ab neun Gebieten beide mit zweien
    const unten = g.reduce((m, o) => (o.y > m.y ? o : m)), oben = g.reduce((m, o) => (abstand(o, unten) > abstand(m, unten) ? o : m));
    g.forEach(o => { o.besitzer = 0; o.art = 'stadt'; o.zahl = Math.round(3 + rnd() * 6); });
    [unten, oben].forEach((o, i) => {
      o.besitzer = i + 1; o.zahl = 14;
      if (g.length < 9) return;
      const zwei = o.nachbarn.map(n => g[n.zu]).filter(x => !x.besitzer).sort((a, b) => abstand(a, o) - abstand(b, o))[0];
      if (zwei) { zwei.besitzer = i + 1; zwei.zahl = 8; }
    });
    // Besondere Gebäude in die Mitte, damit beide darum kämpfen
    const frei = g.filter(o => !o.besitzer).sort((a, b) => Math.abs(abstand(a, unten) - abstand(a, oben)) - Math.abs(abstand(b, unten) - abstand(b, oben)));
    if (p && p.finale) { oben.art = 'burg'; oben.zahl = 25; }
    const arten = (p ? p.arten : ['wild', 'werk', 'kaserne', 'burg', 'stall', 'wild', 'burg']).slice(0, frei.length - 1);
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

  // ---------- Werkstatt ----------
  // je = Wirkung pro Stufe; ab = Missionsstufe, ab der man es verbessern kann
  const WERKSTATT = {
    start: { name: 'Startarmee', je: 2, text: n => `Du beginnst mit ${n} Soldaten mehr` },
    wachstum: { name: 'Ausbildung', je: 6, text: n => `Truppen wachsen ${n} % schneller nach` },
    abwehr: { name: 'Verteidigung', je: 6, text: n => `Deine Gebiete halten ${n} % mehr aus` },
    tempo: { name: 'Marschtempo', je: 5, text: n => `Einheiten laufen ${n} % schneller` },
    hilfe: { name: 'Fallschirmjäger', je: 2, ab: 4, text: n => `Es landen ${HILFE + n} Soldaten` },
    bomben: { name: 'Bomben', je: 4, ab: 7, text: n => `Bomben zerstören ${45 + n} % der Truppen` },
    funk: { name: 'Funkgerät', je: 8, ab: 4, text: n => `Befehlspunkte füllen sich ${n} % schneller` }
  };
  const MAXSTUFE = 10, preis = n => Math.round(20 * Math.pow(1.35, n) / 5) * 5;
  const lohn = (stufe, sieg) => Math.round((20 + stufe * 6) * (sieg ? 1 : 0.25));

  // ---------- Schlacht ----------
  class Spiel {
    constructor(nr, p, ausbau) { // p = plan(...); ohne Plan ist alles freigeschaltet. ausbau = Stufen aus der Werkstatt
      this.plus = {}; for (const w in WERKSTATT) this.plus[w] = WERKSTATT[w].je * ((ausbau && ausbau[w]) || 0);
      Object.assign(this, karteBauen(nr, p)); this.frei = { bomben: !p || p.bomben, hilfe: !p || p.hilfe };
      this.ki = Object.assign({ pause: 2.6, wachstum: 0.9, reserve: 1.25, befehl: 0.35, warte: 3, abwehr: 1, start: 0 }, p && p.ki);
      for (const [w, n] of [[1, this.plus.start], [2, Math.round(this.ki.start)]]) this.gebiete.filter(g => g.besitzer === w).sort((a, b) => b.zahl - a.zahl)[0].zahl += n;
      this.truppen = []; this.einsaetze = []; this.befehl = [0, BEFEHL.start, 20];
      this.zeit = 0; this.rest = 0; this.sieger = 0; this.ereignisse = []; this.streif = STREIFZUG;
      this.rnd = zufall(nr * 31 + 7); this.denken = this.ki.warte; this.notruf = [];
    }
    abwehr(g) { return ARTEN[g.art].abwehr * (g.besitzer === 1 ? 1 + this.plus.abwehr / 100 : g.besitzer ? this.ki.abwehr : 1); }
    wachstum(g) { return g.besitzer ? ARTEN[g.art].wachstum * (g.besitzer === 2 ? this.ki.wachstum : 1 + this.plus.wachstum / 100) : 0; }
    macht(wem) { return this.gebiete.reduce((s, g) => s + (g.besitzer === wem ? g.zahl + 5 : 0), 0) + this.truppen.reduce((s, t) => s + (t.wem === wem ? t.kraft : 0), 0); }
    befehlTempo(wem) {
      const ich = this.macht(wem), er = this.macht(3 - wem);
      return BEFEHL.takt * (1 + BEFEHL.aufholen * Math.max(0, (er - ich) / (er + ich || 1))) * (wem === 2 ? this.ki.befehl : 1 + this.plus.funk / 100);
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
    darf(was, ziel, wem) { const g = this.gebiete[ziel]; return !!g && (wem === 1 ? this.frei[was] : this.ki.befehl > 0) && !this.sieger && this.befehl[wem] >= EINSATZ[was].preis && (was === 'hilfe') === (g.besitzer === wem); }
    eingreifen(was, ziel, wem) {
      if (!this.darf(was, ziel, wem)) return false;
      this.befehl[wem] -= EINSATZ[was].preis;
      this.einsaetze.push({ was, ziel, wem, rest: EINSATZ[was].dauer });
      this.ereignisse.push({ typ: 'einsatz', was, ziel, wem });
      return true;
    }
    wirken(e) {
      const g = this.gebiete[e.ziel], jaeger = HILFE + (e.wem === 1 ? this.plus.hilfe : 0);
      if (e.was === 'hilfe') {
        if (g.besitzer === e.wem) g.zahl += jaeger;
        else { g.zahl -= jaeger / this.abwehr(g); if (g.zahl < 0) this.erobern(g, e.wem, -g.zahl * this.abwehr(g)); } // Gebiet ging inzwischen verloren: Sie kämpfen darum
      } else if (g.besitzer !== e.wem) {
        g.zahl = Math.max(0, g.zahl * (0.55 - (e.wem === 1 ? this.plus.bomben / 100 : 0)) - 3); g.blitz = 1;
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
      for (const w of [1, 2]) if (!this.notruf[w] && this.zeit > 10 && (w === 1 ? this.frei.hilfe : this.ki.befehl > 0) && this.macht(w) < this.macht(3 - w) * BEFEHL.notruf) { this.notruf[w] = true; this.befehl[w] = BEFEHL.max; this.ereignisse.push({ typ: 'notruf', wem: w }); }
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
        t.s += EINHEIT[t.art].tempo * (t.wem === 1 ? 1 + this.plus.tempo / 100 : 1) * dt / ka.laenge;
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
  const api = { WELT, ARTEN, EINHEIT, EINSATZ, BEFEHL, HILFE, SCHRITT, Spiel, karteBauen, weltBauen, WELTMASS, plan, NEUES, WERKSTATT, MAXSTUFE, preis, lohn, punkt, drin, zufall };
  if (typeof module !== 'undefined') module.exports = api; else root.Regeln = api;
})(this);
