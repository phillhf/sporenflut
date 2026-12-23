// Erzeugt Symbol, Vorstellungsgrafik und Bilder für den Play Store aus dem echten Spiel. Aufruf: node tests/bilder.js
const fs = require('fs'), path = require('path'), ziel = path.join(__dirname, '../store'), res = path.join(__dirname, '../app/src/main/res');
require('./browser.js')(async ({ cdp, js, datei, T, fehler }) => {
  const foto = async n => fs.writeFileSync(path.join(ziel, n), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'));
  const malen = async (b, h, code, ort) => fs.writeFileSync(ort, Buffer.from(await js(`const Z=Bilder,l=document.createElement('canvas');l.width=${b};l.height=${h};const g=l.getContext('2d');${code};return l.toDataURL('image/png').split(',')[1]`), 'base64'));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 432, height: 768, deviceScaleFactor: 2.5, mobile: true });
  await cdp('Page.navigate', { url: datei }); await T(1200);

  // Symbol: Major Ziegel, die Jacke halb rot, halb blau
  const general = `Z.farbe(true);const kopf=(x,y,k)=>{for(const s of[0,1]){g.save();g.translate(x,y);g.scale(k,k);g.beginPath();g.rect(s?0:-80,-80,80,200);g.clip();Z.form(g,'#1b1a22',g=>g.rect(-35.5,40,71,60));Z.form(g,Z.F[1+s].f,g=>g.rect(-32.5,38,65,62));Z.PORTRAIT.ziegel(g,Z.F[1+s]);Z.form(g,Z.F[1+s].f,g=>g.rect(-32.5,42,65,8));g.restore()}}`;
  const strahlen = (x, y, r) => `for(let i=0;i<16;i+=2){g.beginPath();g.moveTo(${x},${y});g.arc(${x},${y},${r},i*Math.PI/8,(i+1)*Math.PI/8);g.fillStyle='#ffdf66';g.fill()}`;
  await malen(512, 512, `${general};g.fillStyle='#ffc928';g.fillRect(0,0,512,512);${strahlen(256, 270, 420)}kopf(256,285,5.6)`, path.join(ziel, 'icon-512.png'));
  fs.mkdirSync(path.join(res, 'drawable-xxxhdpi'), { recursive: true });
  await malen(432, 432, `${general};kopf(216,238,3.25)`, path.join(res, 'drawable-xxxhdpi/icon_general.png'));

  // Vorstellungsgrafik: zwei Armeen auf einer Insel
  await malen(1024, 500, `${general};Z.land('wiese');let n=7;const rnd=()=>(n=(n*16807)%2147483647)/2147483647;
    const kante=(x0,y0,x1,y1,k)=>{const p=[];for(let i=0;i<k;i++)p.push({x:x0+(x1-x0)*i/k+(rnd()-.5)*18,y:y0+(y1-y0)*i/k+(rnd()-.5)*20});return p};
    const mitte=kante(500,232,530,560,9),links=[...kante(-40,262,500,232,16),...mitte,{x:530,y:560},{x:-40,y:560}],rechts=[...kante(500,232,1070,268,16),{x:1070,y:560},{x:530,y:560},...mitte.slice().reverse()];
    const L=Z.pfad(links,true),R=Z.pfad(rechts,true);Z.untergrund(g,[L,R],[L,R],rnd,1,150);
    [[L,1],[R,2]].forEach(([p,f])=>{g.fillStyle=Z.F[f].land;g.fill(p);g.save();g.clip(p);g.strokeStyle='#ffffff4d';g.lineWidth=20;g.stroke(p);g.restore();g.strokeStyle='#2a2320';g.lineWidth=5;g.stroke(p)});
    const haus=(a,f,x,y,k)=>{g.save();g.translate(x,y);g.scale(k,k);Z.HAEUSER[a](g,Z.F[f]);g.restore()};
    const fig=(a,f,x,y,k,s,look)=>{g.save();g.translate(x,y);g.scale(s?-k:k,k);Z.FIGUREN[a].malen(g,Z.F[f],rnd()*1.6-.8,true,look||'');g.restore()};
    for(const[x,y]of[[30,300],[335,292],[455,300],[575,300],[690,292],[995,300],[24,480],[1002,482]])Z.baum(g,x,y,46);
    haus('burg',1,130,345,1.15);haus('kaserne',1,265,335,.95);haus('burg',2,894,345,1.15);haus('werk',2,760,335,.95);
    fig('panzer',1,190,470,1.15);fig('soldat',1,335,400,1.35);fig('soldat',1,300,478,1.35);fig('soldat',1,400,462,1.35);fig('soldat',1,425,385,1.25);
    fig('panzer',2,835,470,1.15,1);fig('soldat',2,690,400,1.35,1);fig('soldat',2,725,478,1.35,1);fig('soldat',2,625,462,1.35,1);fig('soldat',2,600,385,1.25,1);
    const schrift=(t,y,s,f)=>{g.font='900 '+s+'px "Roboto Condensed","Arial Black",Arial,sans-serif';g.textAlign='center';g.lineJoin='round';g.fillStyle='#0009';g.strokeStyle='#0b2a38';g.lineWidth=s*.2;g.strokeText(t,512,y);g.fillStyle=f;g.fillText(t,512,y)};
    schrift('ISLAND GENERALS',122,84,'#ffd23f');
    g.font='900 44px "Roboto Condensed","Arial Black",Arial,sans-serif';g.textAlign='left';const w=['RED ','VS ','BLUE'],b=w.map(t=>g.measureText(t).width);let x=512-b.reduce((a,b)=>a+b)/2;w.forEach((t,i)=>{g.strokeStyle='#0b2a38';g.lineWidth=11;g.strokeText(t,x,184);g.fillStyle=['#ff7a66','#fff6df','#7fb2ff'][i];g.fillText(t,x,184);x+=b[i]})`, path.join(ziel, 'feature-1024x500.png'));

  // Bilder aus dem Spiel
  const spielen = async (was, sek, name, extra = '') => { await js(`krieg.stand.ton=false;${extra};krieg.start(${was});const s=krieg.spiel;for(let i=0;i<${sek}*30;i++){if(i%50===0)s.kiZug(1,1.2);s.schritt(1/30);if(s.sieger)throw Error('schon vorbei')}s.ereignisse.length=0;await T(700);e('hinweis').textContent='';await T(60)`); await foto('telefon/' + name + '.png'); };
  await foto('telefon/1-start.png');
  await spielen('{endlos:24}', 25, '2-vier-armeen', 'krieg.stand.armeen=4');
  await js(`krieg.menue();krieg.stand.armeen=2;const g=krieg.welt.w.gebiete,h=g.find(x=>x.id===krieg.welt.w.heimat);g.slice().sort((a,b)=>Math.hypot(a.x-h.x,a.y-h.y)-Math.hypot(b.x-h.x,b.y-h.y)).slice(0,13).forEach(x=>{krieg.stand.welt[x.id]=1});krieg.stand.zahlen.bosse=6;krieg.stand.zahlen.feldzuege=2;krieg.stand.offen=3;krieg.weltZeigen();await T(900)`); await foto('telefon/3-weltkarte.png');
  await spielen('{endlos:27}', 14, '4-schlacht');
  await spielen('{endlos:+(' + `[...Array(60).keys()].find(n=>n>12&&Regeln.zielFuer(n)==='boss')` + ')}', 9, '5-boss', `krieg.stand.look='ritter'`);
  await js(`krieg.menue();krieg.generaele(krieg.menue);await T(400)`); await foto('telefon/6-generaele.png');
  if (fehler.length) throw new Error(fehler.join('\n')); console.log('Bilder liegen in store/');
});
