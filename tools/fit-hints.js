// node tools/fit-hints.js — 템플릿 패널마다 '펼침 표시'를 미리 구워 app/js/fit-hints.js 로 쓴다.
//
// 펼침 표시: 교체로 들어온 고정 짜임 패널(Figma 에서 옮긴 고정 px)을 자리 상자에 맞게 넓힐 때
// 노드마다 "부모가 넓어진(높아진) 만큼 중 몇을 받나 · 오른쪽(아래)에 붙어 따라 옮겨지나" — 규칙은 app/js/fit.js weigh.
// 그리기 때마다 DOM 을 재서 추측하지 않고, 템플릿이 바뀌었을 때 이 도구로 한 번 다시 굽는다.
// 사람이 고칠 것은 app/js/fit-overrides.js (이 도구가 덮어쓰지 않음).
//
// 쓰는 법: WEMB Studio V2 를 켠 채(localhost:5520) `node tools/fit-hints.js` — 헤드리스 Chrome 으로 1~3분.
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const CH = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = 9471, URL = process.env.V2_URL || 'http://localhost:5520/';
const OUT = path.join(__dirname, '..', 'app', 'js', 'fit-hints.js');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 페이지 안에서 — 자산 하나를 원래 크기로 그려 펼침 표시를 굽는다 */
const PAGE_FN = `async (ids) => {
  const S = WEMB2.stock, out = {}, bad = [];
  let host = document.getElementById('__fitbake');
  if (!host) { host = document.createElement('div'); host.id = '__fitbake'; host.style.cssText = 'position:fixed;left:-30000px;top:0;width:4000px;height:4000px;overflow:hidden;pointer-events:none'; document.body.appendChild(host); }
  for (const id of ids) {
    const s = S.get(id);
    try {
      await Promise.race([S.ready(s), new Promise((r) => setTimeout(r, 8000))]);
      const page = { items: [{ id: 'bake', t: 'stock', ref: id, x: 0, y: 0, w: +s.w, h: +s.h, nw: +s.w, nh: +s.h }] };
      const box = WEMB2.render.pageBox(page, 'dark', '', { w: Math.max(+s.w, 10), h: Math.max(+s.h, 10) });
      host.innerHTML = ''; host.appendChild(box);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const root = box.querySelector('.v2-inner') && box.querySelector('.v2-inner').firstElementChild;
      const b = root && !root.classList.contains('v2-loading') ? WEMB2.fit.bake(root, +s.w) : null;
      if (b && Object.keys(b.w).length) out[id] = b; else if (!b) bad.push(id);
    } catch (e) { bad.push(id + ' ' + e.message); }
  }
  host.innerHTML = '';
  return { out, bad };
}`;

(async () => {
  const prof = path.join(os.tmpdir(), 'wemb-fithints-' + PORT); fs.mkdirSync(prof, { recursive: true });
  const proc = spawn(CH, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--window-size=1600,900', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 50 && !v; i++) { try { v = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    const t = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: 'PUT' })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let id = 0; const w = new Map();
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && w.has(d.id)) { w.get(d.id)(d); w.delete(d.id); } };
    const send = (m, p) => new Promise((r) => { const i = ++id; w.set(i, r); ws.send(JSON.stringify({ id: i, method: m, params: p || {} })); });
    const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.navigate', { url: URL }); await sleep(3500);
    /* 구울 자산 — 교체 후보가 되는 패널 · 차트 · 이벤트 · 분자 · 부품 중 표준 패널(chain — 다시 흐름)이 아닌 것 */
    const ids = await ev(`WEMB2.stock.ITEMS.filter((i) => /^(panel|chart|event|molecule|symbol)$/.test(i.cat) && !i.chain && +i.w > 0 && +i.h > 0).map((i) => i.id)`);
    console.log('구울 자산 ' + ids.length + '개');
    const all = {}, bad = [];
    for (let i = 0; i < ids.length; i += 40) {
      const r = await ev('(' + PAGE_FN + ')(' + JSON.stringify(ids.slice(i, i + 40)) + ')');
      Object.assign(all, r.out); bad.push(...r.bad);
      process.stdout.write('\r' + Math.min(i + 40, ids.length) + ' / ' + ids.length);
    }
    console.log('');
    const keysSorted = Object.keys(all).sort();
    const body = keysSorted.map((k) => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n');
    fs.writeFileSync(OUT, '/* 펼침 표시 — tools/fit-hints.js 가 구운 것(손으로 고치지 말 것 — 고칠 것은 app/js/fit-overrides.js).\n' +
      '   자산 id → { n: 노드 수(짜임이 바뀌었는지 보는 서명), w: { 노드 열쇠: [wx, wy, mx, my] } } — 뜻은 app/js/fit.js 짜임 펼치기.\n' +
      '   구운 날 ' + new Date().toISOString().slice(0, 10) + ' · 자산 ' + keysSorted.length + '개 */\n' +
      'window.WEMB2_FIT_HINTS = {\n' + body + '\n};\n');
    console.log('썼어요: ' + OUT + ' (' + keysSorted.length + '개, ' + Math.round(fs.statSync(OUT).size / 1024) + ' KB)' + (bad.length ? ' · 못 구운 것 ' + bad.length + ': ' + bad.slice(0, 8).join(', ') : ''));
    ws.close();
  } catch (e) { console.error(e); process.exitCode = 1; } finally { proc.kill(); }
})();
