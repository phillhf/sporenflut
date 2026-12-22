// Spielt die echte Oberfläche in einem unsichtbaren Chrome/Edge durch. Aufruf: node tests/ablauf.js
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'sporen-'));
const p = spawn(exe, ['--headless=new', '--do-not-de-elevate', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--no-first-run', '--window-size=412,900', 'about:blank']);
let zu = async () => {};
const T = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  // Edge kann sich vom Aufrufer lösen, daher den Anschluss aus dem Profilordner lesen
  let port = 0; for (let i = 0; i < 60 && !port; i++) { await T(150); try { port = +fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht da */ } }
  assert.ok(port, 'Browser startet nicht');
  const liste = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  const ws = new WebSocket(liste.find(s => s.type === 'page').webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let nr = 0; const offen = {}, fehler = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) offen[d.id](d); else if (d.method === 'Runtime.exceptionThrown') fehler.push(d.params.exceptionDetails.exception?.description); };
  const cdp = (method, params = {}) => new Promise(r => { offen[++nr] = r; ws.send(JSON.stringify({ id: nr, method, params })); });
  zu = () => Promise.race([cdp('Browser.close'), T(1500)]);
  const js = async t => { const d = await cdp('Runtime.evaluate', { expression: `(async()=>{const e=i=>document.getElementById(i),T=ms=>new Promise(r=>setTimeout(r,ms));${t}})()`, awaitPromise: true, returnByValue: true }); if (d.result.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails)); return d.result.result.value; };
  const finger = (type, q) => cdp('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y }] : [] });
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 412, height: 870, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  const datei = 'file:///' + path.resolve(__dirname, '../app/src/main/assets/index.html').replace(/\\/g, '/');
  await cdp('Page.navigate', { url: datei }); await T(1000);
  console.log('Bilder pro Sekunde:', await js(`let n=0,t=performance.now();while(performance.now()-t<1000){await new Promise(requestAnimationFrame);n++}return n`));
  await js(`window.spur=[];const t0=performance.now(),m=(n,x)=>spur.push(Math.round(performance.now()-t0)+' '+n+' '+(x||''));
    document.addEventListener('visibilitychange',()=>m('sichtbar',document.visibilityState));
    new MutationObserver(()=>m('titel',e('fTitel').textContent)).observe(e('fTitel'),{childList:true});
    addEventListener('click',x=>m('klick',x.target.id+' '+x.clientX+','+x.clientY),true);document.querySelector('[data-m="1"]').click();e('weiter').click()`);
  // Echte Fingerwische in Echtzeit, bis das Ergebnisfenster kommt
  let wische = 0, runden = 0; const ab = Date.now();
  while (Date.now() - ab < 30000 && await js(`return e('fenster').hidden`)) {
    runden++;
    const z = await js(`const s=sporenflut.spiel;let b=null;s.knoten.forEach(k=>{if(k.besitzer===1&&!k.auftrag)k.nachbarn.forEach(x=>{const y=s.knoten[x.zu],v=k.zahl-y.zahl*1.2;if(y.besitzer!==1&&v>3&&(!b||v>b.v))b={v,a:sporenflut.ort(k),b:sporenflut.ort(y)}})});return b`);
    // Absichtlich schlampig: daneben aufsetzen und schon nach 60 % des Wegs loslassen
    if (z) { const v = { x: z.b.x - z.a.x, y: z.b.y - z.a.y }; z.a.x += 22; z.a.y += 22; z.b = { x: z.a.x - 22 + v.x * 0.6 + 12, y: z.a.y - 22 + v.y * 0.6 - 12 };
      finger('touchStart', z.a); finger('touchMove', { x: (z.a.x + z.b.x) / 2, y: (z.a.y + z.b.y) / 2 }); finger('touchMove', z.b); finger('touchEnd'); wische++; }
    await T(200);
    if (Date.now() - ab > 10000) await js(`for(let i=0;i<60&&!sporenflut.spiel.sieger;i++)sporenflut.spiel.schritt(1/30)`);
  }
  console.log('Level 1 mit', wische, 'Wischen:', await js(`return e('fTitel').textContent+' | '+e('fText').textContent`));
  console.log('Spur:', await js(`const s=sporenflut.spiel;return spur.join(' / ')+' | Runden ${runden} Zeit '+Math.round(s.zeit)+' Sieger '+s.sieger+' Sporen '+s.sporen.length+' '+s.knoten.map(k=>k.besitzer+':'+Math.floor(k.zahl)+(k.auftrag?'*':'')).join(' ')`), fehler);
  assert.equal(await js(`return e('fTitel').textContent`), 'Der Wald gehört dir');
  assert.ok(await js(`return !sporenflut.spiel.knoten.some(k=>k.besitzer!==1)`));
  let st = await js(`return JSON.parse(localStorage.sporenflut)`); assert.deepEqual([st.frei, st.tau], [2, 24]);
  fs.writeFileSync(path.join(os.tmpdir(), 'sporenflut-sieg.png'), Buffer.from((await cdp('Page.captureScreenshot')).result.data, 'base64'));
  await js(`e('f1').click()`); await T(300); assert.equal(await js(`return sporenflut.spiel.nr`), 2);
  assert.equal(await js(`return zurueckTaste()`), true); assert.equal(await js(`return e('fTitel').textContent`), 'Pause');
  assert.ok(await js(`const z=sporenflut.spiel.zeit;await T(400);return z===sporenflut.spiel.zeit`), 'Pause hält nicht an');
  assert.ok(await js(`const z=sporenflut.spiel.zeit;zurueckTaste();await T(400);return sporenflut.spiel.zeit>z`), 'geht nicht weiter');
  await js(`sporenflut.spiel.sporen=[];sporenflut.spiel.knoten.forEach(k=>{if(k.besitzer===1){k.besitzer=2;k.auftrag=null}});await T(1500)`);
  assert.equal(await js(`return e('fTitel').textContent`), 'Überwuchert');
  await cdp('Page.navigate', { url: datei }); await T(800);
  assert.equal(await js(`return e('weiter').textContent`), 'Level 2 spielen'); // Spielstand übersteht Neustart
  assert.equal(await js(`return zurueckTaste()`), false);
  await js(`e('zuLevel').click();return 1`); assert.equal(await js(`return document.querySelectorAll('#raster button:not(:disabled)').length`), 2);
  // Rechenzeit je Bild im vollen Level
  console.log('Level 45, Bilder pro Sekunde und längstes Bild (ms):', await js(`localStorage.sporenflut=JSON.stringify({...JSON.parse(localStorage.sporenflut),frei:45});return 1`) && (await cdp('Page.navigate', { url: datei }), await T(800), await js(`e('weiter').click();const s=sporenflut.spiel;let n=0,max=0,a=performance.now(),v=a;while(v-a<4000){await new Promise(requestAnimationFrame);const j=performance.now();max=Math.max(max,j-v);v=j;n++;if(n%60===0)s.kiZug(1,1.15)}zurueckTaste();return [Math.round(n/4),Math.round(max),s.sporen.length]`)));
  await js(`zurueckTaste();zurueckTaste();[...document.querySelectorAll('#fenster button')].pop().click();e('zuLevel').click();return 1`);
  // Kleines und breites Gerät: alle Kolonien sichtbar?
  for (const [w, h] of [[320, 560], [412, 915], [800, 1200], [1200, 700]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
    assert.ok(await js(`document.querySelectorAll('#raster button')[1].click();await T(200);const r=sporenflut.spiel.knoten.map(k=>sporenflut.ort(k)).every(q=>q.x>10&&q.x<innerWidth-10&&q.y>70&&q.y<innerHeight-70);zurueckTaste();return r`), 'abgeschnitten bei ' + w + 'x' + h);
  }
  assert.deepEqual(fehler, []); console.log('Alles in Ordnung');
})().catch(e => { console.error('FEHLER', e.message); process.exitCode = 1; }).finally(async () => { await zu(); p.kill(); setTimeout(() => { try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Browser hält Dateien noch */ } process.exit(); }, 800); });
