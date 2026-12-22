// Spielt die besonderen Missionen in der echten Oberfläche. Aufruf: node tests/ablauf-ziele.js [Ordner für Bilder]
const fs = require('fs'), path = require('path'), assert = require('assert'), ordner = process.argv[2];
require('./browser.js')(async ({ cdp, js, finger, datei, T, fehler }) => {
  const foto = async n => { if (ordner) fs.writeFileSync(path.join(ordner, n + '.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64')); };
  const text = id => js(`return e('${id}').textContent`), vor = sek => js(`const s=krieg.spiel;for(let i=0;i<30*${sek}&&!s.sieger;i++){if(i%60===0)s.kiZug(1,1.2);s.schritt(1/30)}s.ereignisse.length=0;await T(400)`);
  await cdp('Page.navigate', { url: datei }); await T(1200);
  // Alter Spielstand, der schon weiter ist: Türme und Minen werden nachträglich erklärt
  await js(`localStorage.setItem('spielzeugkrieg',JSON.stringify({neu:11,endlos:12,welt:Object.fromEntries(krieg.welt.w.gebiete.map(g=>[g.id,krieg.welt.w.gebiete[krieg.welt.w.haupt].y+1100<g.y?1:0])),orden:50}))`);
  await cdp('Page.navigate', { url: datei }); await T(900); assert.deepEqual(await js(`return krieg.stand.nachholen`), [8, 10]);
  await js(`krieg.welt.w.gebiete.forEach(g=>{if(!krieg.stand.welt[g.id])delete krieg.stand.welt[g.id]});krieg.stand.welt[krieg.welt.w.haupt]=2;krieg.weltZeigen()`); await T(500); await foto('z-welt');
  for (const z of ['haupt', 'halten', 'konvoi', 'boss']) { const da = await js(`const g=krieg.welt.w.gebiete.find(g=>g.ziel==='${z}'&&krieg.welt.wem(g.id)!==1);krieg.welt.waehlen(g.id);return e('kText').textContent`); assert.ok(da.length > 20); assert.ok(await js(`const k=e('kText').getBoundingClientRect(),a=e('angriff').getBoundingClientRect();return e('angriff').hidden||k.bottom<=a.top`)); }
  const nr = await js(`return Object.fromEntries(['haupt','halten','konvoi','boss'].map(z=>{let n=14;while(Regeln.zielFuer(n)!==z)n++;return[z,n]}))`);
  await js(`krieg.start({endlos:${nr.haupt}})`); await T(900); assert.match(await text('hinweis'), /Hauptquartier/); assert.equal(await text('levelname'), 'Erobere das Hauptquartier'); await foto('z-haupt');
  await js(`const s=krieg.spiel;Object.assign(s.gebiete[s.ziel.id],{besitzer:1,zahl:20});for(let i=0;i<90&&e('fenster').hidden;i++)await T(100)`); assert.equal(await text('fTitel'), 'Gewonnen!');
  await js(`krieg.start({endlos:${nr.halten}})`); await vor(14); assert.match(await text('levelname'), /^Halte durch: noch [12]:\d\d$/); await foto('z-halten');
  await js(`const s=krieg.spiel;Object.assign(s.gebiete[s.ziel.id],{besitzer:2,zahl:20});for(let i=0;i<90&&e('fenster').hidden;i++)await T(100)`); assert.equal(await text('fTitel'), 'Verloren'); assert.match(await text('fText'), /Hauptquartier ist gefallen/);
  await js(`krieg.start({endlos:${nr.konvoi}});const s=krieg.spiel;s.denken=99;Object.assign(s.gebiete[s.ziel.route[1]],{besitzer:1,zahl:12});await T(200)`); await js(`const s=krieg.spiel;while(!s.konvoi.faehrt||s.konvoi.s<0.35)s.schritt(1/30);await T(200)`); assert.match(await text('levelname'), /^Konvoi: Etappe 1 von/); await foto('z-konvoi');
  await js(`const s=krieg.spiel;s.ziel.route.forEach(i=>Object.assign(s.gebiete[i],{besitzer:1,zahl:20}));while(!s.sieger)s.schritt(1/30);for(let i=0;i<90&&e('fenster').hidden;i++)await T(100)`); assert.equal(await text('fTitel'), 'Gewonnen!');
  await js(`krieg.start({endlos:${nr.boss}})`); await js(`const s=krieg.spiel;while(!s.boss.weg||s.boss.s<0.4)s.schritt(1/30);await T(250)`); assert.match(await text('levelname'), /^Besiege den Riesen/); await foto('z-boss');
  await js(`krieg.spiel.bossTreffen(9999);await T(350)`); await foto('z-boss-tot'); await js(`for(let i=0;i<90&&e('fenster').hidden;i++)await T(100)`); assert.equal(await text('fTitel'), 'Gewonnen!');
  // Nachschub: über zwei Gebiete bis nach vorn wischen, läuft weiter, Antippen beendet
  const w = await js(`krieg.start({endlos:14});const s=krieg.spiel;s.denken=s.streif=999;s.minen=[];s.gebiete.forEach(g=>{if(g.besitzer===1)g.besitzer=0});
    const a=s.gebiete.reduce((m,g)=>g.y>m.y?g:m),frei=n=>s.gebiete[n.zu].besitzer!==2,b=s.gebiete[a.nachbarn.find(frei).zu],c=s.gebiete[b.nachbarn.find(n=>n.zu!==a.id&&frei(n)).zu];
    for(const g of[a,b,c])Object.assign(g,{besitzer:1,zahl:15,art:'stadt'});await T(300);e('menge').querySelector('[data-m=route]').click();return[a,b,c].map(g=>({id:g.id,...krieg.ort(g)}))`);
  const routen = () => js(`return[${w[0].id},${w[1].id},${w[2].id}].map(i=>krieg.spiel.gebiete[i].route)`);
  await finger('touchStart', w[0]);
  for (const [p, q] of [[0, 1], [1, 2]]) for (let i = 1; i <= 8; i++) { await finger('touchMove', { x: w[p].x + (w[q].x - w[p].x) * i / 8, y: w[p].y + (w[q].y - w[p].y) * i / 8 }); await T(16); }
  await finger('touchEnd'); await T(1500);
  assert.deepEqual(await routen(), [w[2].id, w[2].id, null]); assert.ok(await js(`return krieg.spiel.truppen.filter(t=>t.wem===1).length`) > 0); await foto('z-nachschub');
  await js(`e('menge').querySelector('[data-m="0.5"]').click()`); await finger('touchStart', w[0]); await finger('touchEnd'); await T(200);
  assert.deepEqual(await routen(), [null, w[2].id, null], 'Antippen beendet Route nicht');
  // Hauptstadt mit Roboter; Turm in Aktion
  await js(`krieg.welt.w.gebiete.forEach(g=>{if(g.id!==krieg.welt.w.haupt)krieg.stand.welt[g.id]=1});krieg.start({feld:krieg.welt.w.haupt})`); await T(700); await foto('z-finale');
  await js(`const s=krieg.spiel,g=s.gebiete.find(g=>!g.besitzer&&g.nachbarn.length>1),n=s.gebiete[g.nachbarn[0].zu];s.denken=99;Object.assign(g,{besitzer:1,zahl:12,art:'turm'});Object.assign(n,{besitzer:2,zahl:30});s.senden(n.id,g.id,1,2);await T(1300)`); await foto('z-turm');
  console.log('Bilder pro Sekunde:', await js(`let n=0,t=performance.now();while(performance.now()-t<1000){await new Promise(requestAnimationFrame);n++}return n`));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 560, deviceScaleFactor: 1, mobile: true }); await js(`delete krieg.stand.welt[krieg.welt.w.haupt];krieg.stand.pech=1;krieg.weltZeigen();krieg.welt.waehlen(krieg.welt.w.haupt);await T(300)`); await foto('z-320');
  assert.ok(await js(`return e('kText').getBoundingClientRect().bottom<=e('angriff').getBoundingClientRect().top+1`), 'Text zu lang');
  assert.deepEqual(fehler, []); console.log('Besondere Missionen in Ordnung');
});
