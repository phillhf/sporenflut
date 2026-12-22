// Erzeugt die Bilder für den Play Store aus dem echten Spiel. Aufruf: node tests/bilder.js
const fs = require('fs'), path = require('path'), ziel = path.join(__dirname, '../store');
require('./browser.js')(async ({ cdp, js, datei, T, fehler }) => {
  const foto = async n => fs.writeFileSync(path.join(ziel, n), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 432, height: 864, deviceScaleFactor: 2.5, mobile: true });
  await cdp('Page.navigate', { url: datei }); await T(1000); await foto('telefon/1-start.png');
  let i = 2;
  for (const [nr, sek, warte] of [[10, 14, ''], [22, 22, ''], [16, 16, ''], [35, 15.5, 'regen']]) {
    await js(`localStorage.sporenflut=JSON.stringify({frei:${nr},tau:640,ausbau:{start:4,wachstum:5,abwehr:3},ton:false,menge:.5,gesehen:['boss','einbahn','schleuder','regen']})`);
    await cdp('Page.navigate', { url: datei }); await T(600);
    await js(`e('weiter').click();const s=sporenflut.spiel;for(let i=0;i<${sek}*30;i++){if(i%45===0)s.kiZug(1,1.2);s.schritt(1/30)}await T(500);if(s.sieger)throw new Error('schon vorbei')`);
    await foto(`telefon/${i++}-level${nr}.png`);
  }
  await js(`zurueckTaste();[...document.querySelectorAll('#fenster button')].pop().click();e('zuAusbau').click()`); await foto('telefon/6-ausbau.png');
  await cdp('Page.navigate', { url: 'about:blank' }); await T(300); // Grafiken ohne laufendes Spiel
  const pilz = (x, y, g, f, d) => `<g transform="translate(${x} ${y}) scale(${g}) translate(-54 -56)"><ellipse cx="54" cy="79" rx="27" ry="7" fill="#0009"/><path fill="#E6DCC0" d="M47,54C49,66 47,72 44,78Q54,83 64,78C61,72 59,66 61,54z"/><path fill="${f}" d="M28,56C30,24 78,24 80,56C72,62 36,62 28,56z"/><path fill="${d}" d="M28,56C36,62 72,62 80,56C79,50 77,46 75,43C66,54 42,55 29,50z" opacity=".55"/><path fill="#FFF0C4" d="M38,47a4,3.4 0,1 0,8 0a4,3.4 0,1 0,-8 0M51,39a4.5,3.6 0,1 0,9 0a4.5,3.6 0,1 0,-9 0M62,49a4.5,3.8 0,1 0,9 0a4.5,3.8 0,1 0,-9 0"/></g>`;
  const faden = d => `<path d="${d}" fill="none" stroke="#0a1413" stroke-width="13"/><path d="${d}" fill="none" stroke="#8fa391" stroke-width="5"/>`;
  const seite = async (b, h, svg, name) => {
    await cdp('Emulation.setDeviceMetricsOverride', { width: b, height: h, deviceScaleFactor: 1, mobile: false });
    await js(`document.body.innerHTML=${JSON.stringify(`<svg xmlns="http://www.w3.org/2000/svg" width="${b}" height="${h}" style="position:fixed;inset:0">${svg}</svg>`)}`); await T(150); await foto(name);
  };
  await seite(512, 512, `<rect width="512" height="512" fill="#1C332C"/>${faden('M256,380C190,390 90,350 -10,410M256,380C330,400 420,350 522,430M256,380C250,430 210,470 190,522M256,380C290,430 310,470 350,522')}${pilz(256, 262, 6.6, '#FFB52E', '#A35C05')}`, 'icon-512.png');
  const sporen = [[610, 236], [640, 222], [668, 214], [700, 203]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#FFB52E"/>`).join('');
  await seite(1024, 500, `<defs><radialGradient id="g" cx=".7" cy=".4" r=".8"><stop offset="0" stop-color="#2b483d"/><stop offset="1" stop-color="#0f1b1a"/></radialGradient></defs><rect width="1024" height="500" fill="url(#g)"/>${faden('M560,290C620,220 700,190 800,150M560,290C660,340 720,360 800,390M800,150C850,230 850,310 800,390M800,150C880,140 960,170 1040,120M800,390C880,380 950,400 1040,440')}${sporen}${pilz(560, 270, 3.3, '#FFB52E', '#A35C05')}${pilz(800, 135, 2.5, '#E8508A', '#8A1C4B')}${pilz(800, 375, 2.4, '#8583FF', '#3F3AA8')}<text x="50" y="275" font-family="Georgia,serif" font-weight="700" font-size="70" fill="#F3ECD6" letter-spacing="-2">Sporenflut</text>`, 'feature-1024x500.png');
  if (fehler.length) throw new Error(fehler.join('\n')); console.log('Bilder liegen in store/');
});
