// Mehrspieler: Raum öffnen, beitreten, warten, Pause, Verbindungsabbruch. Funk (Java) übernimmt Bluetooth und WLAN, Runde die Regeln.
(function (root) {
  'use strict';
  const { Runde, FASSUNG } = root.Runden, FARBE = ['', 'Rot', 'Blau', 'Grün', 'Gelb'];
  root.Mehrspieler = function (S) {
    const { $, F, Z, R, stand, sichern, zeige, fenster, menue, klang } = S;
    let runde = null, wirt = false, was = '', ziel = '', schritt = 'zu', weg = false, uhr = 0, marke = '', wunsch = null, funde = new Map(), offenAls = '', ende = false, sicht = '';
    const funk = () => root.Funk, art = () => (stand.funk === 'wlan' ? 'wlan' : 'bluetooth');
    const neu = (typ, text, klasse) => { const e = document.createElement(typ); if (text) e.textContent = text; if (klasse) e.className = klasse; return e; };
    const knopf = (text, f, klasse) => { const b = neu('button', text, klasse); b.onclick = f; return b; };
    const name = nr => { const s = runde && runde.spieler.find(s => s.nr === nr); return s ? s.name : FARBE[nr] || 'Spieler'; };

    // ---------- Seiten ----------
    function seite(titel, ...teile) { $('mTitel').textContent = titel; $('mInhalt').replaceChildren(...teile); $('mZurueck').textContent = runde || schritt === 'sucht' || schritt === 'verbindet' ? 'Verlassen' : 'Zurück'; if ($('mehr').hidden) zeige('mehr'); }
    function auswahl() { // General für diese Runde. Hier hat jeder alle sechs, damit es gerecht bleibt.
      const g = R.GENERAELE[stand.mGeneral], d = neu('div', '', 'mGeneraele'), t = neu('p', '', 'matt'), nr = (runde && runde.ich) || 1; t.innerHTML = `<b>${g.name}.</b> ${g.immer} ${g.kann}: ${g.text}`;
      for (const id in R.GENERAELE) { const b = neu('button'), l = neu('canvas'); S.portrait(l, id, nr); b.append(l); b.dataset.general = id; b.setAttribute('aria-label', R.GENERAELE[id].name); b.setAttribute('aria-pressed', id === stand.mGeneral); b.onclick = () => { stand.mGeneral = id; sichern(); if (runde) runde.generalWaehlen(id); zeichnen(); }; d.append(b); }
      return [d, t];
    }
    function anfang(meldung) {
      schritt = 'anfang'; const l = neu('label', 'Dein Name'), e = neu('input'); e.maxLength = 14; e.value = stand.name || ''; e.placeholder = 'Spieler'; e.id = 'mName'; e.autocomplete = 'off'; e.oninput = () => { stand.name = e.value; sichern(); }; l.append(e);
      const w = neu('div', '', 'wahl'); w.id = 'mFunk'; for (const [k, t] of [['bluetooth', 'Bluetooth'], ['wlan', 'WLAN']]) { const b = knopf(t, () => { stand.funk = k; sichern(); anfang(); }); b.dataset.funk = k; b.setAttribute('aria-pressed', art() === k); w.append(b); }
      const teile = [l, w, neu('p', art() === 'wlan' ? 'Alle Handys müssen im selben WLAN sein. Ohne WLAN macht einer einen Hotspot auf und die anderen verbinden sich damit.' : 'Bleibt nah beieinander, am besten im selben Raum. Internet braucht ihr nicht.', 'matt'), ...auswahl()];
      if (meldung) { const m = neu('p', meldung); m.id = 'mMeldung'; m.style.color = 'var(--gold)'; m.style.fontWeight = 700; teile.unshift(m); }
      seite('Mehrspieler', ...teile, knopf('Spiel eröffnen', () => los('oeffnen'), 'haupt'), knopf('Beitreten', () => los('suchen'), 'haupt zwei'));
    }
    function suche(hinweis) {
      const d = neu('div'); d.id = 'mFunde'; funde.forEach((n, id) => d.append(knopf(n, () => verbinden(id))));
      seite('Beitreten', neu('p', funde.size ? (was === 'wlan' ? 'Tippe auf das Spiel, bei dem du mitmachen willst.' : 'Tippe auf das Handy, das das Spiel eröffnet hat.') : 'Suche nach Spielen …'), d, neu('p', hinweis || (was === 'wlan' ? 'Der Gastgeber muss zuerst „Spiel eröffnen“ gewählt haben.' : 'Der Gastgeber muss zuerst „Spiel eröffnen“ gewählt haben. Die Suche kann eine halbe Minute dauern.'), 'matt'));
    }
    function raum() {
      const l = runde.spieler.map(s => { const d = neu('div', '', 'mSpieler'), c = neu('canvas'); S.portrait(c, s.general, s.nr); d.style.setProperty('--f', F[s.nr].f); d.append(c, neu('b', s.name), neu('small', `${FARBE[s.nr]} · ${R.GENERAELE[s.general].name}`)); const i = [s.nr === runde.ich && 'Du', s.nr === 1 && 'Gastgeber'].filter(Boolean).join(', '); if (i) d.append(neu('i', i)); return d; });
      const n = runde.spieler.length; if (wirt && n < 4) l.push(neu('div', offenAls === null ? 'Wird eröffnet …' : n < 2 ? 'Warte auf Mitspieler …' : 'Noch Platz für ' + (4 - n), 'mSpieler leer'));
      if (wirt) { if (was === 'bluetooth' && offenAls) l.push(neu('p', `Die anderen tippen auf „Beitreten“ und wählen „${offenAls}“.`, 'matt')); const b = knopf(n < 2 ? 'Los geht’s' : `Los geht’s zu ${['', '', 'zweit', 'dritt', 'viert'][n]}`, () => { if (runde.start(1 + Math.floor(Math.random() * 1e6))) klang([523, 659, 784]); }, 'haupt'); b.id = 'mLos'; b.disabled = n < 2; b.style.opacity = n < 2 ? 0.5 : 1; l.push(b); }
      else l.push(neu('p', 'Gleich geht es los. Der Gastgeber startet das Spiel.'));
      seite(wirt ? 'Dein Spiel' : 'Spiel von ' + name(1), ...l, ...auswahl());
    }

    // Was ist gerade zu sehen? Leitet sich immer ganz aus dem Stand der Runde ab.
    function zeichnen() {
      if (!runde) { if (schritt === 'anfang') anfang(); return; }
      if (weg) { S.laeuft(false); sicht = 'weg'; return fenster('Verbindung verloren', 'Ich versuche, den Gastgeber wieder zu erreichen. Bleibt nah beieinander.', [['Spiel verlassen', verlassen]]); }
      if (runde.phase === 'raum') { if (sicht !== 'raum') { sicht = 'raum'; ende = false; } return raum(); }
      if (runde.phase !== 'spiel') return seite('Beitreten', neu('p', 'Verbunden. Warte auf den Gastgeber …'));
      if (!runde.spiel) return seite('Gleich geht es los', neu('p', 'Die Karte wird übertragen …')); if (ende) return;
      const fehlt = runde.fehlt(), laedt = runde.spieler.some(s => s.laedt && s.da && !s.raus), pausen = [...runde.pausen];
      if (fehlt.length) { S.laeuft(false); sicht = 'fehlt'; const f = fehlt[0]; return fenster('Warte auf ' + fehlt.map(s => s.name).join(' und '), 'Die Verbindung ist abgerissen. Sobald sie wieder steht, geht es weiter.', wirt ? [[`Ohne ${f.name} weiter`, () => runde.ohne(f.nr)], ['Spiel beenden', verlassen]] : [['Spiel verlassen', verlassen]]); }
      if (pausen.length) { S.laeuft(false); sicht = 'pause'; const ich = pausen.includes(runde.ich), andere = pausen.filter(n => n !== runde.ich).map(name); return fenster('Pause', andere.length ? `${andere.join(' und ')} ${andere.length > 1 ? 'machen' : 'macht'} Pause.` : 'Alle warten auf dich.', [...(ich ? [['Weiterspielen', () => runde.pause(false)]] : []), [wirt ? 'Spiel für alle beenden' : 'Spiel verlassen', verlassen]]); }
      if (sicht !== 'spiel') { sicht = 'spiel'; zeige('hud'); } S.laeuft(true); if (laedt) S.sagen('Warte, bis alle die Karte haben …', 1);
    }

    // ---------- Verbindung ----------
    function los(f) {
      if (!funk()) return anfang('Der Mehrspieler geht nur in der App auf dem Handy.'); if (!R.GENERAELE[stand.mGeneral]) stand.mGeneral = 'ziegel';
      was = art(); wunsch = f; marke = Math.random().toString(36).slice(2) + Date.now().toString(36); funk().erlauben(was);
    }
    const ichSelbst = () => ({ name: stand.name, general: stand.mGeneral, marke });
    function eroeffnen() { wirt = true; weg = ende = false; sicht = ''; offenAls = null; schritt = 'runde'; runde = new Runde(true, ichSelbst(), (an, n) => funk().senden(an, JSON.stringify(n)), gemeldet); S.setze(runde); Z.farbe(true); funk().oeffnen(was, runde.name); zeichnen(); }
    function verbinden(id) { ziel = id; wirt = false; schritt = 'verbindet'; const n = funde.get(id); seite('Beitreten', neu('p', `Verbinde mit ${n} …`)); funk().verbinden(was, id); }
    function schliessen() { runde = null; weg = ende = false; sicht = ''; S.setze(null); if (funk()) funk().schluss(); Z.farbe(stand.rot); S.raeumen(); }
    function verlassen(meldung) { const lief = !!runde; if (runde) runde.verlassen(); schliessen(); schritt = 'anfang'; anfang(typeof meldung === 'string' ? meldung : ''); return lief; }
    const FEHLER = { 'kein-bluetooth': 'Dieses Gerät hat kein Bluetooth.', 'bluetooth-aus': 'Bluetooth ist ausgeschaltet. Schalte es ein und versuch es noch einmal.', oeffnen: 'Das Spiel konnte nicht eröffnet werden. Prüfe, ob Bluetooth oder WLAN eingeschaltet ist.', suchen: 'Die Suche hat nicht geklappt. Schalte Bluetooth aus und wieder ein.', 'nicht-erreicht': 'Dort ist kein offenes Spiel zu erreichen. Hat der Gastgeber „Spiel eröffnen“ gewählt?' };
    const NEIN = { voll: 'Dieses Spiel ist schon voll.', laeuft: 'Dieses Spiel läuft schon. Warte auf die nächste Runde.', fassung: 'Ihr habt verschiedene Versionen des Spiels. Bringt alle Handys auf die neueste.' };
    root.funk = (w, a, b) => { // Meldungen aus Java
      if (w === 'erlaubt') {
        if (!wunsch) return; const f = wunsch; wunsch = null; if (b !== 'ja') return anfang(a === 'wlan' ? 'Ohne die Erlaubnis für Geräte in der Nähe findet ihr euch im WLAN nicht. Du kannst sie in den Einstellungen der App nachholen.' : 'Ohne die Erlaubnis für Geräte in der Nähe geht Bluetooth nicht. Du kannst sie in den Einstellungen der App nachholen.');
        if (f === 'oeffnen') eroeffnen(); else { funde = new Map(); schritt = 'sucht'; suche(); funk().suchen(was); }
      } else if (w === 'gefunden' && schritt === 'sucht') { if (funde.get(a) !== b) { funde.set(a, b || 'Spiel'); suche(); } }
      else if (w === 'nur-gekoppelte' && schritt === 'sucht') suche('Auf diesem Android findet das Spiel nur gekoppelte Handys. Koppelt euch zuerst in den Bluetooth-Einstellungen oder spielt über WLAN.');
      else if (w === 'offen' && wirt) { offenAls = a; zeichnen(); }
      else if (w === 'verbunden' && !wirt && (schritt === 'verbindet' || runde)) {
        if (!runde) { schritt = 'runde'; runde = new Runde(false, ichSelbst(), (_, n) => funk().senden(0, JSON.stringify(n)), gemeldet); S.setze(runde); Z.farbe(true); }
        weg = false; sicht = ''; runde.senden(0, { a: 'hallo', v: FASSUNG, name: runde.name, general: runde.general, marke }); zeichnen();
      } else if (w === 'nachricht' && runde) { let n; try { n = JSON.parse(b); } catch (e) { return; } runde.empfangen(+a, n); }
      else if (w === 'getrennt' && runde) runde.getrennt(+a);
      else if (w === 'fehler') { if (runde && !wirt) uhr = 2; else if (schritt !== 'anfang') { if (runde) runde.phase = 'aus'; verlassen(FEHLER[a] || 'Das hat nicht geklappt.'); } }
    };
    function gemeldet(m, d) {
      if (m === 'start') { ende = false; sicht = ''; S.beginnen(); zeichnen(); }
      else if (m === 'ersetzt') { S.ersetzen(); zeichnen(); }
      else if (m === 'raum') { if (runde.phase === 'raum' && sicht && sicht !== 'raum') S.raeumen(); zeichnen(); }
      else if (m === 'getrennt') { if (ende) return verlassen('Der Gastgeber ist nicht mehr da.'); weg = true; uhr = 1; zeichnen(); }
      else if (m === 'nein') verlassen(NEIN[d] || 'Beitreten ging nicht.');
      else if (m === 'schluss') verlassen('Der Gastgeber hat das Spiel beendet.');
    }
    $('mZurueck').onclick = () => api.zurueck();
    const api = {
      name, oeffnen() { stand.mGeneral = R.GENERAELE[stand.mGeneral] ? stand.mGeneral : 'ziegel'; anfang(); },
      takt(dt) { // jedes Bild
        if (weg && (uhr -= dt) <= 0) { uhr = 15; funk().verbinden(was, ziel); }
        const lief = runde.laeuft; runde.lauf(dt); if (runde && runde.spiel && !weg && (runde.laeuft !== lief || sicht !== 'spiel') && !ende && runde.phase === 'spiel') { if (runde.laeuft && sicht !== 'spiel') zeichnen(); }
      },
      pause() { if (runde.phase === 'spiel' && runde.spiel && !runde.spiel.sieger && !weg && !runde.pausen.has(runde.ich) && (wirt || runde.spiel.lebt(runde.ich))) runde.pause(true); else if (runde.phase === 'spiel' && !ende && !weg && !document.hidden && !runde.spiel.lebt(runde.ich)) fenster('Du bist raus', 'Schau zu, wer gewinnt, oder verlasse das Spiel.', [['Zuschauen', () => { sicht = ''; zeichnen(); }], [wirt ? 'Spiel für alle beenden' : 'Spiel verlassen', verlassen]]); },
      fertig() {
        ende = true; S.laeuft(false); sicht = 'ende'; const s = runde.spiel.sieger, ich = s === runde.ich, z = Math.floor(runde.spiel.zeit), dauer = Math.floor(z / 60) + ':' + String(z % 60).padStart(2, '0'); klang(ich ? [392, 494, 587, 784] : [294, 247, 196], 0.07);
        fenster(ich ? 'Gewonnen!' : s > 0 ? `${name(s)} gewinnt!` : 'Unentschieden', ich ? `Die ganze Insel gehört dir, nach ${dauer} Minuten.` : s > 0 ? `${FARBE[s]} hat nach ${dauer} Minuten alle besiegt.` : `Nach ${dauer} Minuten ist keine Armee mehr übrig.`, wirt ? [['Noch eine Runde', () => runde.zumRaum()], ['Beenden', verlassen]] : [['Verlassen', verlassen]]); if (!wirt) { $('fNeu').hidden = false; $('fNeu').textContent = 'Bleib hier, wenn du noch eine Runde spielen willst. Der Gastgeber startet sie.'; }
      },
      zurueck() { if (!runde) { if (schritt === 'anfang') { schritt = 'zu'; menue(); } else verlassen(); } else if (runde.phase === 'spiel' && runde.spiel && !ende && !weg) { if (runde.pausen.has(runde.ich)) runde.pause(false); else api.pause(); } else verlassen(); }
    };
    return api;
  };
})(this);
