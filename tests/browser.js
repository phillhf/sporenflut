// Steuert einen unsichtbaren Chrome/Edge für ablauf.js und bilder.js
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'sporen-'));
const p = spawn(exe, ['--headless=new', '--do-not-de-elevate', '--remote-debugging-port=0', '--user-data-dir=' + profil, '--no-first-run', '--window-size=412,900', 'about:blank']);
let zu = async () => {};
const T = ms => new Promise(r => setTimeout(r, ms));
module.exports = async arbeit => { try {
  // Edge kann sich vom Aufrufer lösen, daher den Anschluss aus dem Profilordner lesen
  let port = 0; for (let i = 0; i < 60 && !port; i++) { await T(150); try { port = +fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch (e) { /* noch nicht da */ } }
  assert.ok(port, 'Browser startet nicht');
  const liste = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  const ws = new WebSocket(liste.find(s => s.type === 'page').webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let nr = 0; const offen = {}, fehler = [];
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) offen[d.id](d); else if (d.method === 'Runtime.exceptionThrown') fehler.push(d.params.exceptionDetails.exception?.description || JSON.stringify(d.params.exceptionDetails)); };
  const cdp = (method, params = {}) => new Promise(r => { offen[++nr] = r; ws.send(JSON.stringify({ id: nr, method, params })); });
  zu = () => Promise.race([cdp('Browser.close'), T(1500)]);
  const js = async t => { const d = await cdp('Runtime.evaluate', { expression: `(async()=>{const e=i=>document.getElementById(i),T=ms=>new Promise(r=>setTimeout(r,ms));${t}})()`, awaitPromise: true, returnByValue: true }); if (d.result.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails)); return d.result.result.value; };
  const finger = (type, q) => cdp('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y }] : [] });
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 412, height: 870, deviceScaleFactor: 2, mobile: true });
  await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  const datei = 'file:///' + path.resolve(__dirname, '../app/src/main/assets/index.html').replace(/\\/g, '/');
  // Eigene Frist, damit nie ein unsichtbarer Browser übrig bleibt
  await Promise.race([arbeit({ cdp, js, finger, datei, T, fehler }), T(+process.env.FRIST || 100000).then(() => { throw new Error('Zeit abgelaufen'); })]);
} catch (e) { console.error('FEHLER', e.message, (e.stack || '').split('\n').filter(z => z.includes('ablauf')).slice(0, 2).join(' ')); process.exitCode = 1; } finally { await zu(); p.kill(); setTimeout(() => { try { fs.rmSync(profil, { recursive: true, force: true }); } catch (e) { /* Browser hält Dateien noch */ } process.exit(); }, 800); }; };
