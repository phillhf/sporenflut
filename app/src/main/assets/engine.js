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
    turm: { name: 'Geschützturm', wachstum: 0.4, abwehr: 1.1, max: 25, einheit: 'soldat' },
    wild: { name: 'Wildes Gebiet', wachstum: 0, abwehr: 1.2, max: 30, einheit: 'soldat' }
  };
  const EINHEIT = { soldat: { kraft: 1, tempo: 120 }, reiter: { kraft: 1, tempo: 215 }, panzer: { kraft: 4, tempo: 85 }, dino: { kraft: 4, tempo: 70 } };
  const AUSSTOSS = 8; // Kampfkraft pro Sekunde, die aus einem Gebiet marschiert
  // Eingreifen: gemeinsamer Vorrat an Befehlspunkten. Wer zurückliegt, bekommt sie schneller.
  const EINSATZ = { bomben: { preis: 60, dauer: 1.7 }, hilfe: { preis: 45, dauer: 1.3 } };
  const BEFEHL = { max: 100, start: 45, takt: 2.2, aufholen: 8, beute: 40, notruf: 0.45 }, HILFE = 18, BEUTE = 8, STREIFZUG = 20;
  const TURM = { weit: 215, takt: 0.8 }, MINE = { weit: 78, zurueck: 25 };
  const BOSSE = { robo: { name: 'Riesenroboter', tempo: 46 }, rex: { name: 'Riesendino', tempo: 60 } };

  // In der Schlacht ausbauen: Eine Stadt wird für ein paar Soldaten zu etwas Besserem
  const BAU = { kaserne: 15, burg: 15, turm: 12 };
  // Generäle: plus wirkt immer (wie die Werkstatt), kann ist die Fähigkeit auf Knopfdruck. ab = Bosse oder Feldzüge, die man dafür besiegt haben muss
  const GENERAL = { start: 25, takt: 55 };
  const GENERAELE = {
    ziegel: { name: 'Major Ziegel', plus: { abwehr: 10 }, immer: 'Deine Gebiete halten 10 % mehr aus.', kann: 'Schutzwall', text: '12 Sekunden lang halten deine Gebiete doppelt so viel aus.' },
    galopp: { name: 'Rittmeister Galopp', plus: { tempo: 12 }, immer: 'Deine Einheiten laufen 12 % schneller.', kann: 'Sturmlauf', text: '10 Sekunden lang rücken deine Truppen fast doppelt so schnell aus und vor.', ab: { bosse: 1 } },
    schraube: { name: 'Ingenieurin Schraube', plus: {}, immer: 'Ausbauen in der Schlacht kostet dich ein Drittel weniger.', kann: 'Nachschubkiste', text: 'Jedes deiner Gebiete bekommt sofort 5 Soldaten.', ab: { bosse: 3 } },
    kette: { name: 'Panzergeneral Kette', plus: { start: 5 }, immer: 'Du beginnst mit 5 Soldaten mehr.', kann: 'Panzerkolonne', text: 'Aus deinen vier stärksten Frontgebieten rollen je zwei Panzer auf den schwächsten Nachbarn.', ab: { feldzuege: 1 } },
    kralle: { name: 'Dino-Zähmerin Kralle', plus: {}, immer: 'Wilde Dinos lassen deine Gebiete in Ruhe.', kann: 'Dinoruf', text: 'Ein wildes Nachbargebiet läuft zu dir über. Gibt es keins, greifen vier deiner Dinos an.', ab: { bosse: 6 } },
    wolke: { name: 'Fliegerin Wolke', plus: { funk: 20 }, immer: 'Deine Befehlspunkte füllen sich 20 % schneller.', kann: 'Bombenteppich', text: 'Drei Bomber treffen die drei stärksten Gebiete deiner Gegner.', ab: { feldzuege: 2 } }
  };
  const REGELN = {
    panzer: ['Panzertag', 'Aus allen Gebieten rollen Panzer.'], tempo: ['Eiltag', 'Alle Einheiten laufen doppelt so schnell.'], dinos: ['Dinotag', 'Überall wilde Gebiete, ständig sind Dinos unterwegs.'],
    funk: ['Bombentag', 'Befehlspunkte füllen sich dreimal so schnell.'], wachstum: ['Großer Andrang', 'Truppen wachsen überall doppelt so schnell nach.'], minen: ['Minenfeld', 'Auf fast allen Wegen liegen Minen.']
  };

  function zufall(seed, stand) { // stand = Fortsetzung aus einem übertragenen Spiel
    let a = stand === undefined ? (seed * 2654435761) >>> 0 : stand;
    const f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.stand = () => a; return f;
  }
  const abstand = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // In der Schlacht nur mit Wurzel gerechnet: Das Ergebnis ist auf jedem Gerät bis aufs letzte Bit gleich, hypot nicht
  const strecke = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return Math.sqrt(x * x + y * y); };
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
    const w = orte.gross ? 4000 : 1600, h = orte.gross ? 4600 : 3200; let ecken = [[-600, -600], [w, -600], [w, h], [-600, h]].map(([x, y]) => ({ x, y, zu: -1 }));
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
  // Inselformen: kleiner Wert = eher Land. x und y laufen etwa von -1 bis 1.
  const FORMEN = {
    oval: (x, y) => Math.hypot(x, y),
    ring: (x, y) => Math.abs(Math.hypot(x, y) - 0.74),
    sichel: (x, y) => Math.abs(Math.hypot(x, y) - 0.7) + (x > 0.35 && Math.abs(y) < 0.4 ? 1 : 0),
    zwei: (x, y) => Math.min(Math.hypot(x, (y + 0.56) * 1.9), Math.hypot(x, (y - 0.56) * 1.9)),
    drei: (x, y) => Math.min(Math.hypot((x + 0.5) * 1.8, (y - 0.55) * 2), Math.hypot((x - 0.5) * 1.8, y * 2), Math.hypot((x + 0.4) * 1.8, (y + 0.58) * 2)),
    sanduhr: (x, y) => Math.max(Math.abs(y), Math.abs(x) / (0.28 + 0.8 * Math.abs(y))),
    kreuz: (x, y) => Math.min(Math.max(Math.abs(x) * 2.6, Math.abs(y)), Math.max(Math.abs(x), Math.abs(y) * 3.4)),
    schlange: (x, y) => Math.max(Math.abs(x - 0.62 * Math.sin(y * 3.3)) * 1.7, Math.abs(y)),
    quer: (x, y) => Math.max(Math.abs(x - y * 0.75) * 1.35, Math.abs(y)),
    breit: (x, y) => Math.max(Math.abs(x), Math.abs(y) * 1.9)
  };
  const FORMNAMEN = Object.keys(FORMEN);
  function versuch(rnd, soll, art, mal) { // mal = Größe der Karte, 1 passt genau auf ein Handy
    mal = mal || 1; const orte = []; orte.gross = mal > 1; const f = FORMEN[art], b = 1000 * mal, h = 1500 * mal, zeilen = mal > 1 ? Math.ceil(h / 205) + 3 : 10, spalten = mal > 1 ? Math.ceil(b / 237) + 2 : 6;
    for (let z = -2; z < zeilen; z++) for (let s = -2; s < spalten; s++) orte.push({ x: 145 + s * 237 + (z % 2 ? 118 : 0) + (rnd() - 0.5) * 95, y: 110 + z * 205 + (rnd() - 0.5) * 85 });
    orte.forEach(o => { const platz = o.x > 85 && o.x < b - 85 && o.y > 90 && o.y < h - 90; o.wert = platz ? f((o.x - b / 2) / (b / 2 - 55), (o.y - h / 2 + 10) / (h / 2 - 50)) + (rnd() - 0.5) * 0.24 : 9; });
    orte.sort((a, b) => a.wert - b.wert); orte.forEach((o, i) => { o.land = i < soll; });
    if (orte[soll - 1].wert > 5) return null;
    const k = zerlegen(orte, soll, rnd, 65); if (k.gebiete.some(g => !drin(g, g.form) || g.x < 75 || g.x > b - 75)) return null;
    return bruecken(k, 3, 480) ? k : null;
  }
  // Getrennte Teile über die kürzeste Strecke verbinden. false = zu viele oder zu lange Brücken
  function bruecken(k, hoechstens, weit) {
    for (let n = 0; ; n++) {
      k.gebiete.forEach(g => { g.nachbarn = []; }); verbinden(k);
      const da = teil(k.gebiete, 0); if (da.size === k.gebiete.length) return true; let best = null;
      for (const i of da) for (const g of k.gebiete) if (!da.has(g.id)) { const d = abstand(k.gebiete[i], g); if (!best || d < best.d) best = { d, a: k.gebiete[i], b: g }; }
      if (n >= hoechstens || best.d > weit) return false;
      k.kanten.push({ a: best.a.id, b: best.b.id, see: true, m: { x: (best.a.x + best.b.x) / 2 + 25, y: (best.a.y + best.b.y) / 2 } });
    }
  }
  // Acht Landschaften. Die Farben dazu stehen in bilder.js.
  const LAND = [['wiese', 'Wiesen'], ['wueste', 'Wüste'], ['schnee', 'Eisland'], ['tropen', 'Inseln'], ['herbst', 'Wälder'], ['vulkan', 'Feuerland'], ['zucker', 'Zuckerland'], ['mond', 'Mondland']];
  const WER = ['Bauklötze', 'Murmeln', 'Kreisel', 'Puppen', 'Teddybären', 'Zinnsoldaten', 'Dampfloks', 'Drachen', 'Trommeln', 'Papierflieger', 'Gummienten', 'Knöpfe', 'Würfel'];
  const FELDZUEGE = 100, feldzug = k => ({ nr: k, land: LAND[(k - 1) % 8][0], name: `${LAND[(k - 1) % 8][1]} der ${WER[(k - 1) % 13]}` });
  // Jeder Feldzug beginnt leichter, als der vorige aufhörte, und endet schwerer
  const feldstufe = (k, erobert) => (k < 2 ? erobert : Math.round(14 + (k - 2) * 5 + erobert * 0.6));

  // ---------- Missionsziele ----------
  // alles = jedes Gebiet, haupt = gegnerisches Hauptquartier, halten = eigenes Hauptquartier auf Zeit, konvoi = Laster ans Ziel, boss = Boss besiegen
  const zielFuer = n => { // je zehn Missionen dieselbe Mischung, aber immer neu gemischt
    if (n < 4) return 'alles'; const l = ['haupt', 'halten', 'alles', 'konvoi', 'boss', 'alles', 'haupt', 'konvoi', 'halten', 'boss'], z = Math.floor((n - 4) / 10), rnd = zufall(z + 40);
    // beginnt nie mit dem Boss und endet immer damit, so kommt auch über die Zehnergrenze nichts doppelt
    const doppelt = () => l[9] !== 'boss' || l[0] === 'boss' || l.some((a, i) => i && a === l[i - 1]);
    if (z) do for (let i = 9; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } while (doppelt()); return l[(n - 4) % 10];
  };

  // Insel des Tages: tag = laufende Nummer des Kalendertags. Überall dieselbe Insel, ganz ohne Internet.
  function tagesinsel(tag) {
    const rnd = zufall(tag + 900), regeln = Object.keys(REGELN), n = tag % regeln.length, regel = regeln[(n + Math.floor(tag / regeln.length)) % regeln.length];
    return { nr: 500000 + tag, regel, name: REGELN[regel][0], text: REGELN[regel][1], ziel: ['alles', 'haupt', 'konvoi', 'boss', 'halten'][Math.floor(rnd() * 5)], land: LAND[Math.floor(rnd() * 8)][0], form: Math.floor(rnd() * 10) };
  }

  // ---------- Weltkarte für den Feldzug ----------
  const NAMEN = ['Kinderzimmer', 'Bauklotzbucht', 'Murmelmoor', 'Kreiselküste', 'Knopfingen', 'Teppichtal', 'Puppenstein', 'Würfelwald', 'Kissenberge', 'Schnurland', 'Pappkap', 'Brummkreiselheide', 'Dominodorf', 'Stelzenstrand', 'Zinnfeld', 'Trommelhügel', 'Drachenwiese', 'Schaukelpass', 'Kartenhausen', 'Kasperkliff', 'Lokomotivia', 'Gummientensee', 'Holzpferdhöhe', 'Blechstadt', 'Kleisterklamm', 'Wackelturm', 'Flummifels', 'Reifenrund', 'Seifenkistental', 'Knallerbsenkap', 'Lampionlagune', 'Konfettikamm', 'Rasselriff', 'Tretrollertor', 'Luftballonien', 'Puzzlepfad', 'Hampelmannheim', 'Glitzergrund', 'Schleifenburg', 'Zauberwürfel', 'Papierfliegerpass', 'Spieluhrspitze'];
  const WELTMASS = { b: 1000, h: 2330 };
  const welten = {};
  function weltBauen(nr) { // je Feldzug immer dieselbe Welt
    nr = nr || 1; if (welten[nr]) return welten[nr]; let welt = null;
    const erste = [[420, 2070, 310, 180], [700, 1660, 250, 185], [265, 1390, 225, 215], [700, 1050, 250, 205], [290, 720, 240, 190], [610, 300, 310, 200]];
    for (let v = 1; !welt; v++) {
      const rnd = zufall(v * 71 + 5 + (nr - 1) * 7919), orte = [];
      let land = erste;
      if (nr > 1) { // mal schmale Kette, mal dicke Brocken
        const n = 4 + Math.floor(rnd() * 5), seite = rnd() < 0.5 ? 1 : -1, weit = 90 + rnd() * 190; land = [];
        for (let i = 0; i < n; i++) land.push([500 + (i % 2 ? seite : -seite) * weit * (0.6 + rnd() * 0.6), 260 + i * 1800 / (n - 1), 150 + rnd() * 190, 1000 / n * (0.75 + rnd() * 0.45)]);
      }
      for (let z = -3; z < 18; z++) for (let s = -3; s < 9; s++) orte.push({ x: 60 + s * 185 + (z % 2 ? 92 : 0) + (rnd() - 0.5) * 75, y: 60 + z * 160 + (rnd() - 0.5) * 65 });
      orte.forEach(o => { o.land = o.x > 90 && o.x < 910 && o.y > 100 && o.y < 2230 && land.some(l => Math.hypot((o.x - l[0]) / l[2], (o.y - l[1]) / l[3]) + (rnd() - 0.5) * 0.2 < 1); });
      orte.sort((a, b) => b.land - a.land || b.y - a.y);
      const n = orte.filter(o => o.land).length; if (n < (nr > 1 ? 22 : 28) || n > 38) continue;
      const k = zerlegen(orte, n, rnd, 45);
      if (!bruecken(k, 6, 1200)) continue;
      const heimat = k.gebiete.reduce((m, g) => (g.y > m.y ? g : m)).id, haupt = k.gebiete.reduce((m, g) => (g.y < m.y ? g : m)).id;
      if (teil(k.gebiete, heimat, haupt).size < n - 1 || k.gebiete.some(g => !drin(g, g.form))) continue;
      const namen = NAMEN.slice(1); if (nr > 1) for (let j = namen.length - 1; j > 0; j--) { const q = Math.floor(rnd() * (j + 1)); [namen[j], namen[q]] = [namen[q], namen[j]]; }
      let i = 0; k.gebiete.forEach(g => { g.name = g.id === heimat ? NAMEN[0] : g.id === haupt ? 'Hauptstadt des Gegners' : namen[i++]; });
      // Jedes Feld hat ein festes Missionsziel, nah an der Heimat nur das einfache
      const weit = { [heimat]: 0 }, q = [heimat]; while (q.length) { const a = q.shift(); for (const n of k.gebiete[a].nachbarn) if (weit[n.zu] === undefined) { weit[n.zu] = weit[a] + 1; q.push(n.zu); } }
      k.gebiete.filter(g => g.id !== heimat && g.id !== haupt).sort((a, b) => weit[a.id] - weit[b.id] || b.y - a.y).forEach((g, n) => { g.ziel = nr > 1 ? zielFuer(n + nr * 40) : zielFuer(n + 1); g.boss = n % 2 ? 'rex' : 'robo'; });
      k.gebiete[heimat].ziel = 'alles'; k.gebiete[haupt].ziel = 'boss'; k.gebiete[haupt].boss = 'robo';
      welten[nr] = welt = { ...feldzug(nr), gebiete: k.gebiete, kanten: k.kanten, kueste: k.kueste, heimat, haupt };
    }
    return welt;
  }

  // ---------- Schwierigkeit ----------
  // Stufe 1 ist fast ein Spaziergang. Neues kommt einzeln dazu. pech = Niederlagen hintereinander, dann lässt der Gegner nach.
  const NEUES = { 3: ['kaserne', 'Neu: Kasernen bilden Soldaten schneller aus.'], 4: ['hilfe', 'Neu: Fallschirme. Schick Verstärkung in eins deiner Gebiete, wenn es eng wird.'], 5: ['burg', 'Neu: Burgen halten viel mehr aus.'], 6: ['wild', 'Neu: Auf wilden Gebieten leben Dinos. Wer sie besiegt, bekommt Beute.'], 7: ['bomben', 'Neu: Bomben. Triff ein Gebiet, das zu stark für dich ist.'], 8: ['turm', 'Neu: Geschütztürme. Wem einer gehört, für den schießt er auf Feinde in der Nähe.'], 10: ['minen', 'Neu: Minen auf den Wegen. Sie treffen jeden und sind nach einer Weile wieder scharf.'], 9: ['stall', 'Neu: Der Reiterhof schickt schnelle Reiter.'], 11: ['werk', 'Neu: Das Panzerwerk baut langsame, starke Panzer.'], 13: ['gegner', 'Ab jetzt greift auch der Gegner mit Bomben und Fallschirmen ein.'] };
  // Durchschnittlicher Ausbau, den man sich bis zu dieser Stufe leisten kann
  const erwartet = s => { let geld = 0, n = 0; for (let i = 1; i < s; i++) geld += lohn(i, true); geld /= 7; while (n < MAXSTUFE && geld >= preis(n)) geld -= preis(n++); return n; };
  // mehr Armeen brauchen mehr Platz: ab drei mindestens 9, ab vier mindestens 12 Gebiete
  const platz = (n, armeen) => (armeen > 2 ? Math.min(17, Math.max(n + armeen - 2, armeen > 3 ? 12 : 9)) : n);
  function plan(stufe, pech, finale, ziel, bossArt, armeen) {
    const s = Math.max(1, stufe), da = w => Object.keys(NEUES).some(n => n <= s && NEUES[n][0] === w), t = Math.min(1, (s - 1) / 32), mehr = Math.log2(1 + Math.max(0, s - 33) / 20), mild = Math.pow(0.85, Math.min(5, pech || 0));
    // Ab Stufe 11 rüstet auch der Gegner auf, damit die Werkstatt nötig bleibt
    const auf = Math.min(1, Math.max(0, s - 10) / 12) * (erwartet(s) / 18 + 0.08 * mehr) * mild, x = s < 32 ? s : 31 + 14 * Math.log2(1 + (s - 31) / 25);
    return {
      ziel: finale ? 'boss' : ziel || 'alles', minen: da('minen') ? Math.min(4, 2 + Math.floor((s - 10) / 8)) : 0, dauer: Math.min(180, 90 + Math.round(s / 5) * 15), etappen: Math.min(5, 3 + Math.floor(s / 12)),
      konvoi: Math.round(18 + 0.5 * x),
      boss: { art: finale ? 'robo' : bossArt || (s % 2 ? 'robo' : 'rex'), leben: Math.round((45 + 6.5 * x) * (finale ? 1.2 : 1) * mild), wucht: Math.round((9 + 0.45 * x) * mild) },
      stufe: s, armeen: armeen || 2, gross: platz(Math.min(17, 5 + Math.round((s - 1) * 0.5)), armeen), bau: Object.keys(BAU).filter(da), neu: NEUES[s] ? NEUES[s][1] : '', neuArt: NEUES[s] ? NEUES[s][0] : '', bomben: da('bomben'), hilfe: da('hilfe'), finale: !!finale,
      arten: ['wild', 'turm', 'werk', 'kaserne', 'burg', 'stall', 'wild', 'burg'].filter(da),
      ki: { pause: (7 - 4.6 * t) / mild / (1 + 0.1 * mehr), wachstum: (0.4 + 0.5 * t + 0.06 * mehr) * mild + 0.4 * auf, abwehr: 1 + 0.4 * auf, start: 12 * auf, reserve: 1.8 - 0.55 * t, befehl: da('gegner') ? 0.12 + 0.25 * t : 0, warte: 14 - 10 * t, bau: s > 15 ? 0.2 : 0 }
    };
  }
  // ---------- Karten für mehrere Menschen ----------
  // Deutlich größer als im Feldzug. Jeder startet mit drei Gebieten, und in jedem Startbereich liegen dieselben Gebäude.
  const DUELL = { 2: 30, 3: 40, 4: 50 }, DUELLFORMEN = ['oval', 'ring', 'drei', 'sanduhr', 'kreuz', 'quer', 'zwei'];
  function wege(gebiete, von) { // Schritte bis zu jedem Gebiet
    const d = { [von]: 0 }, q = [von]; while (q.length) { const a = q.shift(); for (const n of gebiete[a].nachbarn) if (d[n.zu] === undefined) { d[n.zu] = d[a] + 1; q.push(n.zu); } } return d;
  }
  function duellStarts(g, n) { // so weit auseinander wie möglich, mit möglichst gleich viel Land für jeden
    const d = g.map(o => wege(g, o.id)), rand = g.filter(o => o.nachbarn.length > 1); let best = null;
    for (const erster of rand) {
      const s = [erster]; while (s.length < n) s.push(rand.filter(o => !s.includes(o)).reduce((m, o) => { const w = Math.min(...s.map(x => d[x.id][o.id] * 1000 + abstand(x, o))); return !m || w > m.w ? { w, o } : m; }, null).o);
      const nah = Math.min(...s.flatMap((a, i) => s.slice(i + 1).map(b => d[a.id][b.id]))), land = s.map(() => []);
      g.forEach(o => { const w = s.map(x => d[x.id][o.id] * 1000 + abstand(x, o)); land[w.indexOf(Math.min(...w))].push(o); });
      const zahl = land.map(l => l.length), wert = nah * 1.5 - (Math.max(...zahl) - Math.min(...zahl)) - (Math.max(...s.map(x => x.nachbarn.length)) - Math.min(...s.map(x => x.nachbarn.length))) * 0.5;
      if (nah > 2 && (!best || wert > best.wert)) best = { wert, s, land: land.map((l, i) => l.sort((a, b) => d[s[i].id][a.id] - d[s[i].id][b.id] || abstand(a, s[i]) - abstand(b, s[i]))) };
    }
    return best;
  }
  function duellKarte(rnd, n) {
    const soll = DUELL[n], mal = Math.sqrt(soll / 17); let best = null, form = '';
    for (let v = 0, da = 0; da < 8 && (v < 60 || !best); v++) { // aus acht Inseln die fairste
      const f = v > 50 ? 'oval' : DUELLFORMEN[Math.floor(rnd() * DUELLFORMEN.length)], k = versuch(rnd, soll, f, mal), s = k && duellStarts(k.gebiete, n);
      if (s) { da++; if (!best || s.wert > best.s.wert) { best = { k, s }; form = f; } }
    }
    const { k, s } = best, g = k.gebiete, klein = Math.min(...s.land.map(l => l.length)); g.forEach(o => { o.besitzer = 0; o.art = 'stadt'; o.zahl = 6; });
    s.land.forEach((l, i) => {
      l.slice(0, 3).forEach((o, j) => { o.besitzer = i + 1; o.zahl = j ? 10 : 20; }); l[0].art = 'burg';
      ['kaserne', 'wild', 'stall', 'burg', 'werk', 'turm', 'wild'].forEach((a, j) => { const o = l[3 + Math.round(j * (klein - 4) / 6)]; if (o && !o.besitzer && o.art === 'stadt') { o.art = a; if (a === 'wild') { o.wildnis = true; o.zahl = 15; } } });
    });
    return { k, form, starts: s.s.map(o => o.id) };
  }
  const duellPlan = generaele => ({ duell: generaele.length, armeen: generaele.length, generaele, ziel: 'alles', minen: generaele.length * 2, bau: Object.keys(BAU), bomben: true, hilfe: true, arten: [], ki: { pause: 1e9, wachstum: 1, abwehr: 1, start: 0, befehl: 1, warte: 1e9 } });

  function karteBauen(nr, p) {
    const rnd = zufall(nr * 97 + 13); let k = null; if (p && p.duell) return duellFertig(rnd, nr, p);
    // Kleine Inseln sind rund, größere haben jedes Mal eine andere Form
    const soll = (p && p.gross) || 13 + Math.floor(rnd() * 5); let form = soll < 8 ? 'oval' : p && p.form !== undefined ? FORMNAMEN[p.form % 10] : FORMNAMEN[Math.floor(rnd() * FORMNAMEN.length)];
    for (let v = 0; !k; v++) { if (v > 25) form = 'oval'; k = versuch(rnd, soll, form); }
    const g = k.gebiete;
    const dreh = soll < 8 ? 0 : (rnd() - 0.5) * 2.4, hoch = o => o.y * Math.cos(dreh) + o.x * 1.4 * Math.sin(dreh); // Startseite wechselt
    // Der Spieler startet eher unten, der Gegner möglichst weit weg, ab neun Gebieten beide mit zweien
    const unten = g.reduce((m, o) => (hoch(o) > hoch(m) ? o : m)), oben = g.reduce((m, o) => (abstand(o, unten) > abstand(m, unten) ? o : m));
    g.forEach(o => { o.besitzer = 0; o.art = 'stadt'; o.zahl = Math.round(3 + rnd() * 6); });
    [unten, oben].forEach((o, i) => {
      o.besitzer = i + 1; o.zahl = 14;
      if (g.length < 9) return;
      const zwei = o.nachbarn.map(n => g[n.zu]).filter(x => !x.besitzer).sort((a, b) => abstand(a, o) - abstand(b, o))[0];
      if (zwei) { zwei.besitzer = i + 1; zwei.zahl = 8; }
    });
    // Besondere Gebäude in die Mitte, damit beide darum kämpfen
    const frei = g.filter(o => !o.besitzer).sort((a, b) => Math.abs(abstand(a, unten) - abstand(a, oben)) - Math.abs(abstand(b, unten) - abstand(b, oben)));
    const ziel = (p && p.ziel) || 'alles'; let route = null;
    if (ziel === 'haupt' || (p && p.finale)) { oben.art = 'burg'; oben.zahl = p.finale ? 25 : 18; }
    if (ziel === 'halten') { // Übermacht von oben: Der Gegner hat schon ein Viertel der Insel
      unten.art = 'burg'; unten.zahl = 20;
      frei.slice().sort((a, b) => abstand(b, unten) - abstand(a, unten)).slice(0, Math.round(g.length / 4)).forEach(o => { o.besitzer = 2; o.zahl = 8; frei.splice(frei.indexOf(o), 1); });
    }
    if (ziel === 'konvoi') { // möglichst weit, aber nicht durch das Startland des Gegners
      const her = { [unten.id]: -1 }, tief = { [unten.id]: 0 }, q = [unten.id]; while (q.length) { const a = q.shift(); for (const n of g[a].nachbarn) if (her[n.zu] === undefined && g[n.zu].besitzer !== 2) { her[n.zu] = a; tief[n.zu] = tief[a] + 1; q.push(n.zu); } }
      const z = frei.filter(o => tief[o.id] <= p.etappen).sort((a, b) => tief[b.id] - tief[a.id] || abstand(b, unten) - abstand(a, unten))[0]; route = []; for (let i = z.id; i >= 0; i = her[i]) route.unshift(i);
    }
    // Dritte und vierte Armee: so weit weg wie möglich von allen anderen, mit einem starken Gebiet
    for (let w = 3; w <= ((p && p.armeen) || 2); w++) {
      const da = g.filter(o => o.besitzer), fern = o => Math.min(...da.map(d => abstand(d, o) * (d.besitzer === 1 ? 0.8 : 1))), o = frei.filter(o => !route || !route.includes(o.id)).sort((a, b) => fern(b) - fern(a))[0];
      if (o) { o.besitzer = w; o.zahl = 18; frei.splice(frei.indexOf(o), 1); }
    }
    // Minen nur abseits der Startgebiete und nie auf der Strecke des Konvois
    const aufRoute = k2 => route && route.some((x, i) => (k2.a === x && k2.b === route[i + 1]) || (k2.b === x && k2.a === route[i + 1]));
    const wege = k.kanten.filter(w => !g[w.a].besitzer && !g[w.b].besitzer && !aufRoute(w)), minen = [];
    for (let n = p ? p.minen : 3; n > 0 && wege.length; n--) { const w = wege.splice(Math.floor(rnd() * wege.length), 1)[0]; minen.push({ kante: w.id, ...punkt(w, 0.5), rest: 0 }); }
    let arten = p ? p.arten.slice() : ['wild', 'turm', 'werk', 'kaserne', 'burg', 'stall', 'wild', 'burg'];
    if (p && p.stufe > 5) { // jede Insel mit eigener Mischung, das Neue ist sicher dabei
      const topf = arten.filter(a => a !== p.neuArt), n = Math.round((0.35 + rnd() * 0.5) * frei.length); arten = arten.filter(a => a === p.neuArt).slice(0, 1); let wilde = arten.filter(a => a === 'wild').length;
      while (arten.length < n) { const a = topf[Math.floor(rnd() * topf.length)]; if (a !== 'wild' || ++wilde < 4) arten.push(a); }
    }
    if (p && p.regel === 'dinos') arten = ['wild', 'wild', 'wild', 'wild', 'turm', 'burg'];
    arten = arten.slice(0, Math.max(0, frei.length - 1));
    arten.forEach((a, i) => { frei[i].art = a; if (a === 'wild') frei[i].wildnis = true, frei[i].zahl = 14 + Math.round(rnd() * 4); if (a === 'burg') frei[i].zahl = 7; });
    plaetzeSetzen(g, rnd);
    return { nr, form, land: (p && p.land) || LAND[Math.floor(rnd() * 8)][0], gebiete: g, kanten: k.kanten, kueste: k.kueste, minen, ziel: { art: ziel, id: ziel === 'haupt' || ziel === 'boss' ? oben.id : ziel === 'konvoi' ? route[route.length - 1] : unten.id, route } };
  }
  function duellFertig(rnd, nr, p) {
    const { k, form, starts } = duellKarte(rnd, p.duell), g = k.gebiete, minen = [], frei = k.kanten.filter(w => !g[w.a].besitzer && !g[w.b].besitzer);
    for (let n = p.minen; n > 0 && frei.length; n--) { const w = frei.splice(Math.floor(rnd() * frei.length), 1)[0]; minen.push({ kante: w.id, ...punkt(w, 0.5), rest: 0 }); }
    plaetzeSetzen(g, rnd);
    // Gerundet, weil die ganze Karte an die anderen Handys geht
    const rund = o => { for (const x in o) if (typeof o[x] === 'number') o[x] = Math.round(o[x] * 10) / 10; }; const punkte = new Set([...g.flatMap(o => [...o.form, ...o.plaetze]), ...k.kueste.flat(), ...minen]); punkte.forEach(rund);
    k.kanten.forEach(w => { delete w.m; rund(w); }); g.forEach(o => { o.x = Math.round(o.x * 10) / 10; o.y = Math.round(o.y * 10) / 10; });
    return { nr, form, starts, land: LAND[Math.floor(rnd() * 8)][0], gebiete: g, kanten: k.kanten, kueste: k.kueste, minen, ziel: { art: 'alles', id: starts[0], route: null } };
  }
  function plaetzeSetzen(g, rnd) {
    g.forEach(o => { // Plätze, auf denen Figuren stehen und herumlaufen können
      o.plaetze = [];
      for (let v = 0; v < 400 && o.plaetze.length < 12; v++) {
        const p = { x: o.x + (rnd() - 0.5) * 260, y: o.y + (rnd() - 0.5) * 230 };
        if (Math.hypot((p.x - o.x) / 62, (p.y - o.y + 8) / 56) > 1 && drin(p, o.form) && o.form.every(f => abstand(f, p) > 24) && o.plaetze.every(f => abstand(f, p) > 22)) o.plaetze.push(p);
      }
      Object.assign(o, { auftrag: null, route: null, wache: 1, takt: 0, blitz: 0 });
    });
  }

  // ---------- Werkstatt ----------
  // je = Wirkung pro Stufe; ab = Missionsstufe, ab der man es verbessern kann
  const WERKSTATT = {
    start: { name: 'Startarmee', je: 1, text: n => `Du beginnst mit ${n} ${n === 1 ? 'Soldat' : 'Soldaten'} mehr` },
    wachstum: { name: 'Ausbildung', je: 3, text: n => `Truppen wachsen ${n} % schneller nach` },
    abwehr: { name: 'Verteidigung', je: 3, text: n => `Deine Gebiete halten ${n} % mehr aus` },
    tempo: { name: 'Marschtempo', je: 2, text: n => `Einheiten laufen ${n} % schneller` },
    hilfe: { name: 'Fallschirmjäger', je: 1, ab: 4, text: n => `Es landen ${HILFE + n} Soldaten` },
    bomben: { name: 'Bomben', je: 1, ab: 7, text: n => `Bomben zerstören ${45 + n} % der Truppen` },
    funk: { name: 'Funkgerät', je: 4, ab: 4, text: n => `Befehlspunkte füllen sich ${n} % schneller` }
  };
  const MAXSTUFE = 40, preis = n => Math.round((20 + 3 * n + 0.25 * n * n) / 5) * 5;
  const lohn = (stufe, sieg, ziel) => Math.round((30 + Math.min(70, stufe)) * (sieg ? (ziel === 'boss' ? 1.5 : 1) : 0.25));

  // ---------- Schlacht ----------
  class Spiel {
    constructor(nr, p, ausbau) { // p = plan(...); ohne Plan ist alles freigeschaltet. ausbau = Stufen aus der Werkstatt
      // kopf = was zu einer Armee gehört: General, Verbesserungen, laufende Fähigkeiten. duell = alle Armeen werden von Menschen geführt
      this.duell = (p && p.duell) || 0; this.kopf = [0, 1, 2, 3, 4].map(w => {
        const plus = {}, name = w && p ? (this.duell ? p.generaele[w - 1] : w === 1 ? p.general : '') : '', general = GENERAELE[name] ? name : ''; for (const x in WERKSTATT) plus[x] = w === 1 && !this.duell ? WERKSTATT[x].je * ((ausbau && ausbau[x]) || 0) : 0;
        if (general) for (const x in GENERAELE[general].plus) plus[x] += GENERAELE[general].plus[x]; return { general, plus, ruhe: GENERAL.start, wall: 0, sturm: 0, halt: -1 };
      });
      this.regel = (p && p.regel) || ''; this.zaehler = { verloren: 0, dinos: 0, bauten: 0 }; this.bau = p ? p.bau : Object.keys(BAU);
      Object.assign(this, karteBauen(nr, p)); this.frei = { bomben: !p || p.bomben, hilfe: !p || p.hilfe };
      this.ki = Object.assign({ pause: 2.6, wachstum: 0.9, reserve: 1.25, befehl: 0.35, warte: 3, abwehr: 1, start: 0 }, p && p.ki);
      this.armeen = [1, 2, 3, 4].filter(w => this.gebiete.some(g => g.besitzer === w)); this.anfang = this.gebiete.filter(g => g.besitzer === 1).length;
      for (const w of this.armeen) { const n = this.mensch(w) ? this.kopf[w].plus.start : Math.round(this.ki.start); this.gebiete.filter(g => g.besitzer === w).sort((a, b) => b.zahl - a.zahl)[0].zahl += n; }
      this.truppen = []; this.einsaetze = []; this.befehl = this.duell ? [0, 1, 2, 3, 4].map(w => (w ? BEFEHL.start : 0)) : [0, BEFEHL.start, 20, 20, 20];
      this.zeit = 0; this.rest = 0; this.sieger = 0; this.ereignisse = []; this.streif = STREIFZUG;
      this.rnd = zufall(nr * 31 + 7); this.denken = this.ki.warte; this.notruf = []; this.grund = '';
      const z = this.ziel; this.boss = this.konvoi = null; this.turmTakt = {};
      if (z.art === 'halten') z.dauer = p.dauer;
      if (z.art === 'boss') this.boss = { ...p.boss, max: p.boss.leben, ort: z.id, von: z.id, weg: null, s: 0, warte: this.ki.warte + 12, blitz: 0 };
      if (z.art === 'konvoi') this.konvoi = { route: z.route, i: 0, s: 0, faehrt: 0, warte: 4, leben: p.konvoi, max: p.konvoi };
    }
    mensch(w) { return this.duell ? w > 0 : w === 1; }
    get plus() { return this.kopf[1].plus; } get general() { return this.kopf[1].general; }
    get ruhe() { return this.kopf[1].ruhe; } set ruhe(n) { this.kopf[1].ruhe = n; }
    get wall() { return this.kopf[1].wall; } set wall(n) { this.kopf[1].wall = n; }
    get sturm() { return this.kopf[1].sturm; } set sturm(n) { this.kopf[1].sturm = n; }
    get halt() { return this.kopf[1].halt; } set halt(n) { this.kopf[1].halt = n; }
    abwehr(g) { const k = this.kopf[g.besitzer]; return ARTEN[g.art].abwehr * (this.mensch(g.besitzer) ? (1 + k.plus.abwehr / 100) * (k.wall > 0 ? 2 : 1) : g.besitzer ? this.ki.abwehr : 1); }
    wachstum(g) { return g.besitzer ? ARTEN[g.art].wachstum * (this.regel === 'wachstum' ? 2 : 1) * (this.mensch(g.besitzer) ? 1 + this.kopf[g.besitzer].plus.wachstum / 100 : this.ki.wachstum) : 0; }
    macht(wem) { return this.gebiete.reduce((s, g) => s + (g.besitzer === wem ? g.zahl + 5 : 0), 0) + this.truppen.reduce((s, t) => s + (t.wem === wem ? t.kraft : 0), 0); }
    gegenmacht(wem) { return Math.max(0, ...this.armeen.filter(w => w !== wem).map(w => this.macht(w))); } // der stärkste der anderen
    befehlTempo(wem) {
      const ich = this.macht(wem), er = this.gegenmacht(wem);
      return (this.regel === 'funk' ? 3 : 1) * BEFEHL.takt * (1 + BEFEHL.aufholen * Math.max(0, (er - ich) / (er + ich || 1))) * (this.mensch(wem) ? 1 + this.kopf[wem].plus.funk / 100 : this.ki.befehl);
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
          const w = d[n] + this.kanten[kante].laenge + (this.minen.some(m => m.kante === kante && !m.rest) ? 200 : 0); // Minen umgehen, wenn es geht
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
    // Dauerroute: schickt sofort den Anteil und danach laufend alles, was über den zurückgebliebenen Rest hinaus nachwächst oder ankommt
    routeLegen(von, nach, anteil, wem) {
      const g = this.gebiete[von]; if (g.besitzer !== wem || this.sieger || !this.weg(von, nach)) return false;
      this.senden(von, nach, anteil, wem); g.route = nach; g.wache = Math.max(1, Math.ceil(g.zahl - Math.floor(g.zahl * anteil)));
      for (let z = nach, n = 0; this.gebiete[z].route !== null && n < 40; n++) { const w = this.gebiete[z].route; if (w === von) { this.gebiete[z].route = null; break; } z = w; } // nie im Kreis
      return true;
    }
    routeEnde(von) { const g = this.gebiete[von]; if (g.route === null) return false; g.route = null; g.auftrag = null; return true; }
    // ---------- Ausbauen, General, Sterne ----------
    bauPreis(art, wem) { return Math.round(BAU[art] * (this.kopf[wem].general === 'schraube' ? 2 / 3 : 1)); }
    bauen(id, art, wem) {
      const g = this.gebiete[id]; if (!g || !BAU[art]) return false; const n = this.bauPreis(art, wem); if ( this.sieger || g.besitzer !== wem || g.art !== 'stadt' || !this.bau.includes(art) || g.zahl < n + 1) return false;
      g.zahl -= n; g.art = art; if (g.auftrag) g.auftrag.menge = Math.min(g.auftrag.menge, Math.floor(g.zahl)); if (wem === 1) this.zaehler.bauten++; this.ereignisse.push({ typ: 'gebaut', ziel: id, wem, art }); return true;
    }
    front(wem) { return this.gebiete.filter(g => g.besitzer === wem && g.nachbarn.some(n => this.gebiete[n.zu].besitzer !== wem)).sort((a, b) => b.zahl - a.zahl); }
    vorstoss(art, gebiete, je, wem) { // kostenlose Einheiten auf den schwächsten Nachbarn
      for (const g of gebiete) {
        const n = g.nachbarn.filter(n => this.gebiete[n.zu].besitzer !== wem).sort((a, b) => { const x = this.gebiete[a.zu], y = this.gebiete[b.zu]; return x.zahl * this.abwehr(x) - y.zahl * this.abwehr(y); })[0];
        for (let i = 0; i < je; i++) this.truppen.push({ wem, art, kraft: EINHEIT[art].kraft, weg: [n], i: 0, s: 0.12 * i, von: g.id, seite: 0, tot: false });
      }
    }
    faehigkeit(wem = 1) {
      const k = this.kopf[wem], w = k.general; if (!w || k.ruhe > 0 || this.sieger) return false; const mein = this.gebiete.filter(g => g.besitzer === wem), front = this.front(wem); if (!mein.length) return false;
      if (w === 'ziegel') k.wall = 12; else if (w === 'galopp') k.sturm = 10; else if (w === 'schraube') mein.forEach(g => { g.zahl += 5; });
      else if (w === 'kette') this.vorstoss('panzer', front.slice(0, 4), 2, wem);
      else if (w === 'kralle') { const z = front.flatMap(g => g.nachbarn.map(n => this.gebiete[n.zu])).filter(g => g.art === 'wild' && !g.besitzer)[0]; if (z) this.erobern(z, wem, z.zahl / 2); else this.vorstoss('dino', front.slice(0, 2), 2, wem); }
      else this.gebiete.filter(g => g.besitzer && g.besitzer !== wem).sort((a, b) => b.zahl - a.zahl).slice(0, 3).forEach((g, i) => this.einsaetze.push({ was: 'bomben', ziel: g.id, wem, rest: EINSATZ.bomben.dauer + i * 0.3 }));
      k.ruhe = GENERAL.takt; this.ereignisse.push({ typ: 'general', was: w, wem }); return true;
    }
    // Drei Sterne: gewonnen, zügig (beim Halten: Land dazugewonnen), kein Gebiet verloren
    zeitziel() { const n = this.gebiete.length, a = this.armeen.length; return Math.round(({ alles: 45 + 6.5 * n, haupt: 35 + 5 * n, konvoi: 35 + 4 * n, boss: 40 + 3.2 * n }[this.ziel.art] || 0) * (this.ziel.art === 'alles' ? 1 + (a - 2) * 0.2 : 1) / 10) * 10; }
    sterne() { const land = this.gebiete.filter(g => g.besitzer === 1).length; return [this.sieger === 1, this.sieger === 1 && (this.ziel.art === 'halten' ? land >= this.anfang + 3 : this.zeit <= this.zeitziel()), this.sieger === 1 && !this.zaehler.verloren]; }
    // Eingreifen: Bomben treffen jedes Gebiet, das einem nicht gehört. Fallschirmjäger landen nur im eigenen.
    darf(was, ziel, wem) { const g = this.gebiete[ziel]; return !!g && (this.mensch(wem) ? this.frei[was] : this.ki.befehl > 0) && !this.sieger && this.befehl[wem] >= EINSATZ[was].preis && (was === 'hilfe') === (g.besitzer === wem); }
    eingreifen(was, ziel, wem) {
      if (!this.darf(was, ziel, wem)) return false;
      this.befehl[wem] -= EINSATZ[was].preis;
      this.einsaetze.push({ was, ziel, wem, rest: EINSATZ[was].dauer });
      this.ereignisse.push({ typ: 'einsatz', was, ziel, wem });
      return true;
    }
    wirken(e) {
      const g = this.gebiete[e.ziel], jaeger = HILFE + this.kopf[e.wem].plus.hilfe;
      if (e.was === 'hilfe') {
        if (g.besitzer === e.wem) g.zahl += jaeger;
        else { g.zahl -= jaeger / this.abwehr(g); if (g.zahl < 0) this.erobern(g, e.wem, -g.zahl * this.abwehr(g)); } // Gebiet ging inzwischen verloren: Sie kämpfen darum
      } else if (g.besitzer !== e.wem) {
        g.zahl = Math.max(0, g.zahl * (0.55 - this.kopf[e.wem].plus.bomben / 100) - 3); g.blitz = 1;
        for (const t of this.truppen) if (t.wem !== e.wem && drin(this.ort(t), g.form)) { t.tot = true; this.ereignisse.push({ typ: 'gefallen', ...this.ort(t), wem: t.wem, art: t.art }); }
        this.truppen = this.truppen.filter(t => !t.tot);
        if (e.wem === 1 && this.boss && (this.boss.weg ? drin(this.bossOrt(), g.form) : this.boss.ort === g.id)) this.bossTreffen(18 + this.plus.bomben / 2);
      }
      this.ereignisse.push({ typ: e.was, ziel: e.ziel, wem: e.wem });
    }
    ort(t) { const k = this.kanten[t.weg[t.i].kante]; return punkt(k, t.von === k.a ? t.s : 1 - t.s); }
    // ---------- Boss, Konvoi, Geschütztürme, Minen ----------
    bossOrt() { const b = this.boss, g = this.gebiete[b.ort]; if (!b.weg) return { x: g.x + 66, y: g.y + 40 }; const k = this.kanten[b.weg.kante]; return punkt(k, b.von === k.a ? b.s : 1 - b.s); }
    bossTreffen(n) { const b = this.boss; if (b.leben <= 0) return; b.leben = Math.max(0, b.leben - n); b.blitz = 1; if (!b.leben) this.ereignisse.push({ typ: 'bossTot', ...this.bossOrt(), art: b.art }); }
    bossSchritt(dt) {
      const b = this.boss; if (!b || b.leben <= 0) return; b.blitz = Math.max(0, b.blitz - dt * 4);
      if (!b.weg) {
        if ((b.warte -= dt) > 0) return;
        const her = { [b.ort]: null }, q = [b.ort]; let z = -1; // zum nächsten Gebiet des Spielers
        while (q.length && z < 0) { const a = q.shift(); if (this.gebiete[a].besitzer === 1) z = a; else for (const n of this.gebiete[a].nachbarn) if (her[n.zu] === undefined) { her[n.zu] = { a, n }; q.push(n.zu); } }
        if (z < 0 || z === b.ort) { b.warte = 2; return; }
        while (her[z].a !== b.ort) z = her[z].a;
        b.weg = her[z].n; b.von = b.ort; b.s = 0; this.ereignisse.push({ typ: 'bossLos' }); return;
      }
      const k = this.kanten[b.weg.kante]; b.s += BOSSE[b.art].tempo * dt / k.laenge;
      const pos = b.von === k.a ? b.s : 1 - b.s;
      for (const t of this.truppen) if (t.wem !== 2 && t.weg[t.i].kante === k.id && Math.abs((t.von === k.a ? t.s : 1 - t.s) - pos) < 0.12) { t.tot = true; this.ereignisse.push({ typ: 'gefallen', ...this.ort(t), wem: t.wem, art: t.art }); this.bossTreffen(t.kraft); }
      if (b.s < 1 || b.leben <= 0) return;
      const g = this.gebiete[b.weg.zu], weg = b.weg;
      if (g.besitzer === 2) { b.ort = g.id; b.weg = null; b.warte = 6; return; }
      const wehr = this.abwehr(g), hart = Math.min(g.zahl * wehr, b.wucht); g.zahl -= b.wucht / wehr; g.blitz = 1; this.ereignisse.push({ typ: 'stampfer', ziel: g.id });
      if (g.zahl < 0) { this.erobern(g, 2, 3); b.ort = g.id; b.weg = null; b.warte = 8; } else { b.weg = { zu: b.von, kante: weg.kante }; b.von = g.id; b.s = 0; } // abgewehrt: Er stapft zurück
      this.bossTreffen(hart * 0.5);
    }
    konvoiOrt() { const v = this.konvoi, g = this.gebiete[v.route[v.i]]; if (!v.faehrt) return { x: g.x - 62, y: g.y + 44 }; const k = this.konvoiWeg(), von = v.faehrt > 0 ? g.id : v.route[v.i + 1]; return punkt(k, von === k.a ? v.s : 1 - v.s); }
    konvoiWeg() { const v = this.konvoi; return this.kanten[this.gebiete[v.route[v.i]].nachbarn.find(n => n.zu === v.route[v.i + 1]).kante]; }
    konvoiSchritt(dt) {
      const v = this.konvoi; if (!v || this.sieger) return; const mein = i => this.gebiete[v.route[i]].besitzer === 1, weg = () => { v.leben = 0; this.ereignisse.push({ typ: 'konvoiTot', ...this.konvoiOrt() }); };
      if (!v.faehrt) {
        if (!mein(v.i)) { // Gebiet verloren: zurück ins vorige, wenn das noch steht
          v.leben -= 6; if (v.leben <= 0 || !v.i || !mein(v.i - 1)) return weg(); v.i--; v.faehrt = -1; v.s = 0; this.ereignisse.push({ typ: 'rueckzug' }); return;
        } v.leben = Math.min(v.max, v.leben + dt);
        if ((v.warte -= dt) <= 0 && mein(v.i + 1)) { v.faehrt = 1; v.s = 0; } return;
      }
      const k = this.konvoiWeg(), von = v.faehrt > 0 ? v.route[v.i] : v.route[v.i + 1]; v.s += 62 * dt / k.laenge; const pos = von === k.a ? v.s : 1 - v.s;
      for (const t of this.truppen) if (!t.tot && t.wem !== 1 && t.weg[t.i].kante === k.id && Math.abs((t.von === k.a ? t.s : 1 - t.s) - pos) < 0.1) { t.tot = true; v.leben -= t.kraft; this.ereignisse.push({ typ: 'gefallen', ...this.ort(t), wem: t.wem, art: t.art }); if (v.leben <= 0) return weg(); }
      if (v.s < 1) return;
      if (v.faehrt > 0 && mein(v.i + 1)) { v.i++; v.faehrt = 0; v.warte = 2; this.ereignisse.push({ typ: 'etappe', ziel: v.route[v.i] }); } else if (v.faehrt > 0) { v.faehrt = -1; v.s = 0; } else if (mein(v.i)) { v.faehrt = 0; v.warte = 1; } else weg();
    }
    fallen(dt) {
      for (const g of this.gebiete) { // Geschütztürme treffen den nächsten Feind in Reichweite
        if (g.art !== 'turm' || !g.besitzer || (this.turmTakt[g.id] = (this.turmTakt[g.id] || 0) - dt) > 0) continue; let best = null, w = TURM.weit;
        for (const t of this.truppen) if (!t.tot && t.wem !== g.besitzer) { const o = this.ort(t), d = strecke(o, g); if (d < w) { w = d; best = { t, o }; } }
        const b = g.besitzer === 1 && this.boss && this.boss.leben > 0 ? this.bossOrt() : null;
        if (b && abstand(b, g) < w) { this.bossTreffen(1); best = { o: b }; } else if (best && --best.t.kraft <= 0) { best.t.tot = true; this.ereignisse.push({ typ: 'gefallen', ...best.o, wem: best.t.wem, art: best.t.art }); }
        if (best) { this.turmTakt[g.id] = TURM.takt; this.ereignisse.push({ typ: 'schuss', von: g.id, x: best.o.x, y: best.o.y }); }
      }
      for (const m of this.minen) {
        if (m.rest) { m.rest = Math.max(0, m.rest - dt); continue; }
        const da = this.truppen.filter(t => !t.tot && t.weg[t.i].kante === m.kante).map(t => ({ t, d: strecke(this.ort(t), m) })), b = this.boss && this.boss.leben > 0 && this.boss.weg && abstand(this.bossOrt(), m) < 14;
        if (!b && !da.some(x => x.d < 9)) continue;
        m.rest = MINE.zurueck; this.ereignisse.push({ typ: 'mine', x: m.x, y: m.y }); if (b) this.bossTreffen(8);
        for (const x of da) if (x.d < MINE.weit) { x.t.tot = true; this.ereignisse.push({ typ: 'gefallen', ...this.ort(x.t), wem: x.t.wem, art: x.t.art }); }
      }
      this.truppen = this.truppen.filter(t => !t.tot);
    }
    zielPruefen() {
      const z = this.ziel, g = this.gebiete[z.id], aus = (w, grund) => { if (!this.sieger) { this.sieger = w; this.grund = grund; } };
      if (z.art === 'haupt' && g.besitzer === 1) aus(1, 'haupt');
      if (z.art === 'halten') { if (g.besitzer !== 1) aus(-1, 'halten'); else if (this.zeit >= z.dauer) aus(1, 'halten'); }
      if (this.konvoi) { if (this.konvoi.leben <= 0) aus(-1, 'konvoi'); else if (this.konvoi.i === z.route.length - 1) aus(1, 'konvoi'); }
      if (this.boss && this.boss.leben <= 0) aus(1, 'boss');
      const lebt = w => this.gebiete.some(g => g.besitzer === w) || this.truppen.some(t => t.wem === w);
      if (this.duell) { const da = this.armeen.filter(lebt); if (da.length < 2) aus(da[0] || -1, ''); return; } // der Letzte gewinnt
      if (!lebt(1)) aus(-1, ''); else if (!this.boss && !this.armeen.some(w => w > 1 && lebt(w))) aus(1, '');
    }
    wunsch(wem, z) { // Was fürs Missionsziel zählt, ist den Computerspielern wichtiger
      const m = this.ziel, v = this.konvoi;
      if (m.art === 'haupt') return wem === 1 && z === m.id ? 3 : 1; if (m.art === 'halten') return wem > 1 && z === m.id ? 1.6 : 1;
      if (v) return z === v.route[wem === 1 ? v.i + 1 : v.i] ? (wem === 1 ? 4 : 1.6) : 1; return this.boss && wem === 1 && !this.boss.weg && z === this.boss.ort ? 2 : 1;
    }
    schritt(dt) {
      this.zeit += dt; for (const k of this.kopf) { k.ruhe = Math.max(0, k.ruhe - dt); k.wall -= dt; k.sturm -= dt; }
      if (!this.sieger) for (const w of this.armeen) this.befehl[w] = Math.min(BEFEHL.max, this.befehl[w] + this.befehlTempo(w) * dt);
      // Letztes Aufgebot: Wer das erste Mal weit zurückfällt, darf sofort voll eingreifen
      for (const w of this.armeen) if (!this.notruf[w] && this.zeit > 10 && (this.mensch(w) ? this.frei.hilfe : this.ki.befehl > 0) && this.macht(w) > 0 && this.macht(w) < this.gegenmacht(w) * BEFEHL.notruf) { this.notruf[w] = true; this.befehl[w] = BEFEHL.max; this.ereignisse.push({ typ: 'notruf', wem: w }); }
      for (const e of this.einsaetze) if ((e.rest -= dt) <= 0) this.wirken(e);
      this.einsaetze = this.einsaetze.filter(e => e.rest > 0);
      for (const g of this.gebiete) {
        g.blitz = Math.max(0, g.blitz - dt * 3);
        const max = ARTEN[g.art].max;
        if (g.besitzer && g.zahl < max) g.zahl = Math.min(max, g.zahl + this.wachstum(g) * dt);
        if (g.route !== null && !g.auftrag && g.zahl >= g.wache + 4) {
          const weg = this.weg(g.id, g.route); if (weg) { g.auftrag = { weg, menge: Math.floor(g.zahl) - g.wache }; g.reihe = g.reihe || 0; }
        }
        if (!g.auftrag || g.id === this.kopf[g.besitzer].halt) continue; // offenes Baumenü: Soldaten sammeln sich, die Route wartet
        g.takt += dt * AUSSTOSS * (this.kopf[g.besitzer].sturm > 0 ? 2 : 1);
        while (g.auftrag) {
          let art = this.regel === 'panzer' ? 'panzer' : ARTEN[g.art].einheit; const m = Math.min(g.auftrag.menge, Math.floor(g.zahl));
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
        this.streif = STREIFZUG * (0.7 + this.rnd() * 0.6) * (this.regel === 'dinos' ? 0.3 : 1); const beute = n => { const b = this.gebiete[n.zu].besitzer; return b > 0 && this.kopf[b].general !== 'kralle'; };
        const w = this.gebiete.filter(g => g.art === 'wild' && !g.besitzer && g.nachbarn.some(beute));
        if (w.length) {
          const g = w[Math.floor(this.rnd() * w.length)], z = g.nachbarn.filter(beute), n = z[Math.floor(this.rnd() * z.length)];
          this.truppen.push({ wem: 0, art: 'dino', kraft: EINHEIT.dino.kraft, weg: [n], i: 0, s: 0, von: g.id, seite: 0, tot: false });
          this.ereignisse.push({ typ: 'streifzug', von: g.id });
        }
      }
      const jeKante = new Map();
      for (const t of this.truppen) {
        const st = t.weg[t.i], ka = this.kanten[st.kante];
        t.s += EINHEIT[t.art].tempo * (1 + this.kopf[t.wem].plus.tempo / 100) * (this.kopf[t.wem].sturm > 0 ? 1.8 : 1) * (this.regel === 'tempo' ? 2 : 1) * dt / ka.laenge;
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
      this.fallen(dt); this.bossSchritt(dt); this.konvoiSchritt(dt); this.truppen = this.truppen.filter(t => !t.tot);
      if ((this.denken -= dt) <= 0) { this.denken = this.ki.pause * (0.7 + this.rnd() * 0.6); for (const w of this.armeen) if (!this.mensch(w)) { this.kiZug(w, this.ki.reserve); this.kiEingriff(w); if (this.ki.bau && this.rnd() < this.ki.bau) this.kiBau(w); } }
      if (!this.sieger) this.zielPruefen();
    }
    erobern(g, wem, rest) {
      const vorher = g.besitzer, wild = g.art === 'wild'; if (vorher === 1) this.zaehler.verloren++; if (wild && wem === 1) this.zaehler.dinos++;
      g.besitzer = wem; g.zahl = Math.max(1, rest || 0); g.auftrag = null; g.route = null; g.takt = 0;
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
      if (this.boss && this.boss.leben > 0 && !this.boss.weg && this.boss.ort === ziel && t.wem !== 2) return this.bossTreffen(t.kraft); // Der Boss stellt sich davor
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
        const noetig = (g.zahl + this.wachstum(g) * 3 + 2) * this.abwehr(g) * reserve + (g.art === 'turm' && g.besitzer ? 4 : 0) + (wem === 1 && this.boss && !this.boss.weg && this.boss.ort === z ? Math.min(15, this.boss.leben) : 0) - schon;
        if (noetig <= 0) return;
        let summe = 0; const wer = [];
        for (const m of nah) { if (summe >= noetig) break; wer.push(m); summe += m.zahl * 0.9; }
        if (summe < noetig) return;
        const wert = (ARTEN[g.art].wachstum + (g.art === 'wild' ? 1 : 0) + (g.besitzer ? 0.6 : 0)) / (noetig + 6) * (0.8 + this.rnd() * 0.4) * this.wunsch(wem, z);
        if (!best || wert > best.wert) best = { z, wer, wert, anteil: Math.min(1, noetig / summe) };
      });
      if (best) best.wer.forEach(m => this.senden(m.id, best.z, Math.max(0.5, 0.9 * best.anteil), wem));
      const front = mein.filter(g => g.nachbarn.some(n => this.gebiete[n.zu].besitzer !== wem));
      mein.forEach(g => { // Hinterland schickt Nachschub an die Front
        if (g.zahl < 12 || g.auftrag || front.includes(g) || !front.length) return;
        this.senden(g.id, front.reduce((a, b) => (abstand(g, a) <= abstand(g, b) ? a : b)).id, 0.8, wem);
      });
    }
    kiBau(wem) { // im Hinterland Kasernen, an der Front Geschütztürme
      const g = this.gebiete.filter(g => g.besitzer === wem && g.art === 'stadt' && !g.auftrag && g.zahl >= 22).sort((a, b) => b.zahl - a.zahl)[0]; if (!g) return false;
      return this.bauen(g.id, g.nachbarn.some(n => { const b = this.gebiete[n.zu].besitzer; return b && b !== wem; }) ? 'turm' : 'kaserne', wem);
    }
    kiEingriff(wem) {
      // Bedrohtes eigenes Gebiet retten, sonst das stärkste feindliche Grenzgebiet bombardieren
      const gefahr = this.gebiete.filter(g => g.besitzer === wem).map(g => ({ g, n: this.truppen.reduce((s, t) => s + (t.wem && t.wem !== wem && t.weg[t.weg.length - 1].zu === g.id ? t.kraft : 0), 0) }))
        .filter(x => x.n > x.g.zahl * this.abwehr(x.g) && x.n < (x.g.zahl + HILFE) * this.abwehr(x.g))[0];
      if (gefahr) return this.eingreifen('hilfe', gefahr.g.id, wem);
      if (wem === 1 && this.boss && !this.boss.weg && this.eingreifen('bomben', this.boss.ort, 1)) return true;
      const z = this.gebiete.filter(g => g.besitzer && g.besitzer !== wem && g.zahl > 20 && g.nachbarn.some(n => this.gebiete[n.zu].besitzer === wem)).sort((a, b) => b.zahl - a.zahl)[0];
      if (z && this.eingreifen('bomben', z.id, wem)) return true;
      // Im Rückstand nicht sparen: Fallschirmjäger für den Gegenangriff
      if (this.macht(wem) > this.gegenmacht(wem) * 0.75) return false;
      const f = this.gebiete.filter(g => g.besitzer === wem && g.nachbarn.some(n => this.gebiete[n.zu].besitzer !== wem)).sort((a, b) => b.zahl - a.zahl)[0];
      return !!f && this.eingreifen('hilfe', f.id, wem);
    }
    // ---------- Mehrspieler ----------
    // Befehle kommen auch von anderen Handys, deshalb wird hier alles geprüft
    ausfuehren(wem, b) {
      if (!Array.isArray(b) || !this.armeen.includes(wem)) return false; const [was, x, y, z] = b, ort = i => Number.isInteger(i) && i >= 0 && i < this.gebiete.length;
      if (was === 'route') return ort(x) && ort(y) && (z === 0.5 || z === 1) && this.routeLegen(x, y, z, wem);
      if (was === 'ende') return ort(x) && this.gebiete[x].besitzer === wem && this.routeEnde(x);
      if (was === 'bau') return ort(x) && this.bauen(x, y, wem);
      if (was === 'einsatz') return (x === 'bomben' || x === 'hilfe') && ort(y) && this.eingreifen(x, y, wem);
      if (was === 'general') return this.faehigkeit(wem);
      if (was === 'halt') { this.kopf[wem].halt = ort(x) ? x : -1; return true; }
      if (was === 'raus') { // gibt auf: Land wird frei, Truppen verschwinden
        this.gebiete.forEach(g => { if (g.besitzer === wem) { g.besitzer = 0; g.auftrag = g.route = null; } }); this.truppen = this.truppen.filter(t => t.wem !== wem); this.einsaetze = this.einsaetze.filter(e => e.wem !== wem); this.ereignisse.push({ typ: 'raus', wem }); return true;
      }
      return false;
    }
    lebt(w) { return this.gebiete.some(g => g.besitzer === w) || this.truppen.some(t => t.wem === w); }
    pruefsumme() { // gleiche Zahl = gleicher Stand auf beiden Handys
      const s = JSON.stringify([this.zeit, this.befehl, this.rnd.stand(), this.gebiete.map(g => [g.besitzer, g.art, g.zahl, g.takt, g.route]), this.truppen.map(t => [t.wem, t.kraft, t.s, t.von]), this.kopf.map(k => [k.ruhe, k.halt])]);
      let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0;
    }
    abbild() { const o = { ...this, rnd: this.rnd.stand(), ereignisse: [], rest: 0 }; return JSON.parse(JSON.stringify(o)); }
    static aus(bild) { const s = Object.assign(Object.create(Spiel.prototype), bild); s.rnd = zufall(0, bild.rnd); s.ereignisse = []; return s; }
    lauf(dt) { // feste Schrittweite, unabhängig von der Bildrate
      this.rest = Math.min(this.rest + dt, 0.2);
      while (this.rest >= SCHRITT) { this.schritt(SCHRITT); this.rest -= SCHRITT; }
    }
  }
  const api = { DUELL, duellPlan, BAU, GENERAL, GENERAELE, REGELN, tagesinsel, FELDZUEGE, feldzug, feldstufe, FORMNAMEN, LAND, erwartet, TURM, MINE, BOSSE, zielFuer, WELT, ARTEN, EINHEIT, EINSATZ, BEFEHL, HILFE, SCHRITT, Spiel, karteBauen, weltBauen, WELTMASS, plan, NEUES, WERKSTATT, MAXSTUFE, preis, lohn, punkt, drin, zufall };
  if (typeof module !== 'undefined') module.exports = api; else root.Regeln = api;
})(this);
