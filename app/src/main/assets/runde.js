// Mehrspieler-Runde ohne Server: Ein Handy ist Gastgeber und rechnet, die anderen spielen dieselben Befehle
// im selben Takt nach. Ohne Anzeige und ohne Funk, damit alles automatisch testbar ist.
(function (root) {
  'use strict';
  const R = typeof module !== 'undefined' ? require('./engine.js') : root.Regeln;
  const FASSUNG = 1, HOECHSTENS = 4, PRUEF = 60, BUENDEL = 0.1;
  const kurz = n => (typeof n === 'string' ? n.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 14) : '') || 'Spieler';
  const general = g => (typeof g === 'string' && Object.prototype.hasOwnProperty.call(R.GENERAELE, g) ? g : 'ziegel');

  // senden(an, nachricht): an = Verbindung, beim Gast egal. melden(was, daten) sagt der Anzeige Bescheid.
  class Runde {
    constructor(wirt, ich, senden, melden) {
      Object.assign(this, { wirt, senden, melden, spiel: null, ich: wirt ? 1 : 0, spieler: [], pausen: new Set(), phase: wirt ? 'raum' : 'wartet', marke: ich.marke, name: kurz(ich.name), general: general(ich.general) });
      this.takt = this.bis = this.akku = this.uhr = 0; this.offen = []; this.log = []; this.summen = new Map(); this.pruef = null; this.holt = false;
      if (wirt) this.spieler = [{ nr: 1, name: this.name, general: this.general, marke: ich.marke, an: null, da: true }];
    }
    get laeuft() { return this.phase === 'spiel' && !!this.spiel && !this.pausen.size && !this.fehlt().length && !this.spieler.some(s => s.laedt && s.da && !s.raus); }
    fehlt() { return this.phase === 'spiel' && this.spiel && !this.spiel.sieger ? this.spieler.filter(s => !s.da && !s.raus && this.spiel.lebt(s.nr)) : []; }
    alle(n) { for (const s of this.spieler) if (s.an !== null && s.da) this.senden(s.an, n); }
    liste() { return this.spieler.map(({ nr, name, general, da, raus }) => ({ nr, name, general, da, raus: !!raus })); }

    // ---------- Gastgeber ----------
    raumMelden() { for (const s of this.spieler) if (s.an !== null && s.da) this.senden(s.an, { a: 'raum', du: s.nr, phase: this.phase, spieler: this.liste(), pausen: [...this.pausen] }); this.melden('raum'); }
    start(nr) {
      if (!this.wirt) return false; this.spieler = this.spieler.filter(s => s.da); if (this.spieler.length < 2) { this.raumMelden(); return false; }
      this.spieler.forEach((s, i) => { s.nr = i + 1; s.raus = false; }); this.spiel = new R.Spiel(nr, R.duellPlan(this.spieler.map(s => s.general)));
      this.phase = 'spiel'; this.pausen.clear(); this.takt = this.bis = this.akku = this.uhr = 0; this.offen = []; this.log = []; this.pruef = null; this.raumMelden();
      const bild = this.spiel.abbild(); this.spieler.forEach(s => { s.laedt = s.an !== null; }); this.alle({ a: 'stand', takt: 0, s: bild }); this.melden('start'); return true;
    }
    zumRaum() { if (!this.wirt) return; this.phase = 'raum'; this.spiel = null; this.pausen.clear(); this.spieler = this.spieler.filter(s => s.da); this.spieler.forEach((s, i) => { s.nr = i + 1; }); this.raumMelden(); }
    ohne(nr) { // Gastgeber spielt ohne den Verschwundenen weiter
      const s = this.spieler.find(s => s.nr === nr); if (!this.wirt || !s || s.da) return; s.raus = true; this.offen.push([nr, ['raus']]); this.raumMelden();
    }
    hallo(an, n) {
      if (n.v !== FASSUNG) return this.senden(an, { a: 'nein', grund: 'fassung' }); const marke = typeof n.marke === 'string' ? n.marke.slice(0, 40) : '';
      const alt = marke && this.spieler.find(s => s.an !== null && s.marke === marke);
      if (alt && !alt.raus) { alt.an = an; alt.da = true; this.raumMelden(); if (this.spiel) this.standSenden(alt); return; } // wieder da
      if (this.phase !== 'raum') return this.senden(an, { a: 'nein', grund: 'laeuft' }); if (this.spieler.length >= HOECHSTENS) return this.senden(an, { a: 'nein', grund: 'voll' });
      this.spieler.push({ nr: this.spieler.length + 1, name: kurz(n.name), general: general(n.general), marke, an, da: true }); this.raumMelden();
    }
    standSenden(s) { s.laedt = true; this.buendeln(); this.senden(s.an, { a: 'stand', takt: this.takt, s: this.spiel.abbild() }); }
    buendeln() {
      if (this.bis === this.takt) return; const n = { a: 't', bis: this.takt }; if (this.log.length) n.b = this.log; if (this.pruef) n.h = this.pruef; this.bis = this.takt; this.log = []; this.pruef = null; this.alle(n);
    }

    // ---------- Beide ----------
    empfangen(an, n) {
      if (!n || typeof n !== 'object') return; if (!this.wirt) return this.vomWirt(n);
      const s = this.spieler.find(s => s.an === an && s.da); if (n.a === 'hallo') { if (!s) this.hallo(an, n); return; } if (!s) return;
      if (n.a === 'general' && this.phase === 'raum') { s.general = general(n.g); this.raumMelden(); }
      else if (n.a === 'b' && this.phase === 'spiel' && this.offen.length < 200) this.offen.push([s.nr, n.b]);
      else if (n.a === 'pause') this.pauseSetzen(s.nr, !!n.an);
      else if (n.a === 'neu' && this.spiel) this.standSenden(s);
      else if (n.a === 'da') s.laedt = false; // hat die Karte, jetzt kann es losgehen
      else if (n.a === 'weg') { s.gegangen = true; this.getrennt(an); }
    }
    vomWirt(n) {
      if (n.a === 'nein') { this.phase = 'aus'; this.melden('nein', n.grund); }
      else if (n.a === 'raum' && Array.isArray(n.spieler)) {
        this.ich = n.du; this.spieler = n.spieler.map(s => ({ ...s, name: kurz(s.name), general: general(s.general) })); this.phase = n.phase; this.pausen = new Set(n.pausen); if (n.phase === 'raum') this.spiel = null; this.melden('raum');
      } else if (n.a === 'stand') {
        const neu = !this.spiel; this.spiel = R.Spiel.aus(n.s); this.takt = this.bis = n.takt; this.akku = 0; this.offen = []; this.summen.clear(); this.holt = false; this.senden(0, { a: 'da' }); this.melden(neu ? 'start' : 'ersetzt');
      } else if (n.a === 't' && this.spiel && !this.holt) {
        this.bis = n.bis; if (n.b) this.offen.push(...n.b); if (n.h) { this.summen.set(n.h[0], n.h[1]); this.vergleichen(n.h[0]); }
      } else if (n.a === 'schluss') { this.phase = 'aus'; this.melden('schluss'); }
    }
    getrennt(an) { // Verbindung ist weg
      if (!this.wirt) { if (this.phase !== 'aus') this.melden('getrennt'); return; }
      const s = this.spieler.find(s => s.an === an && s.da); if (!s) return; s.da = false; this.pausen.delete(s.nr);
      if (this.phase === 'raum') { this.spieler = this.spieler.filter(x => x !== s); this.spieler.forEach((x, i) => { x.nr = i + 1; }); }
      else if (s.gegangen) return this.ohne(s.nr);
      this.raumMelden();
    }
    generalWaehlen(g) { this.general = general(g); if (this.wirt) { this.spieler[0].general = this.general; this.raumMelden(); } else this.senden(0, { a: 'general', g: this.general }); }
    pauseSetzen(nr, an) { if (this.phase !== 'spiel' || this.pausen.has(nr) === an) return; if (an) this.pausen.add(nr); else this.pausen.delete(nr); this.raumMelden(); }
    pause(an) { if (this.wirt) this.pauseSetzen(1, an); else this.senden(0, { a: 'pause', an }); }
    befehl(b) { if (!this.spiel || this.spiel.sieger) return; if (this.wirt) this.offen.push([1, b]); else this.senden(0, { a: 'b', b }); }
    vergleichen(takt) { // Rechnet dieses Handy noch dasselbe wie der Gastgeber? Sonst den Stand neu holen
      const w = this.summen.get(takt), i = this.summen.get(-takt); if (w === undefined || i === undefined) return; this.summen.delete(takt); this.summen.delete(-takt);
      if (w !== i && !this.holt) { this.holt = true; this.abweichungen = (this.abweichungen || 0) + 1; this.senden(0, { a: 'neu' }); }
    }
    schritt() {
      const s = this.spiel;
      if (this.wirt) { for (const [wem, b] of this.offen.splice(0)) { this.log.push([this.takt, wem, b]); s.ausfuehren(wem, b); } }
      else while (this.offen.length && this.offen[0][0] <= this.takt) { const [, wem, b] = this.offen.shift(); s.ausfuehren(wem, b); }
      s.schritt(R.SCHRITT); this.takt++;
      if (this.takt % PRUEF === 0) { const h = s.pruefsumme(); if (this.wirt) this.pruef = [this.takt, h]; else { this.summen.set(-this.takt, h); this.vergleichen(this.takt); } }
    }
    lauf(dt) {
      if (!this.spiel || this.holt) return;
      if (this.wirt) {
        if (!this.laeuft) { this.buendeln(); return; }
        this.akku = Math.min(this.akku + dt, 0.25); while (this.akku >= R.SCHRITT) { this.akku -= R.SCHRITT; this.schritt(); }
        if ((this.uhr += dt) >= BUENDEL) { this.uhr = 0; this.buendeln(); } return;
      }
      const rueck = this.bis - this.takt; if (rueck <= 0) { this.akku = 0; return; }
      this.akku += dt * (rueck > 5 ? 1.15 : 1); let n = Math.floor(this.akku / R.SCHRITT); this.akku -= n * R.SCHRITT; if (rueck > 15) n += Math.min(20, Math.ceil(rueck / 8)); // hinterher: aufholen
      for (n = Math.min(n, rueck); n > 0 && !this.holt; n--) this.schritt();
    }
    verlassen() { if (this.phase === 'aus') return; if (this.wirt) this.alle({ a: 'schluss' }); else this.senden(0, { a: 'weg' }); this.phase = 'aus'; }
  }
  const api = { Runde, FASSUNG, HOECHSTENS };
  if (typeof module !== 'undefined') module.exports = api; else root.Runden = api;
})(this);
