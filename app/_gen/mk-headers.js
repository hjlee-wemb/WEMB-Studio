// 헤더 블록 뽑기 — 템플릿 화면마다 맨 위 헤더(판 폭을 가로지르는 막대)를 찾아 '헤더' 패널 블록으로 등록한다.
//   node app/_gen/mk-headers.js [V2 주소, 기본 http://localhost:5520/]
// V2 서버가 켜져 있어야 한다. 헤드리스 Chrome(CDP)으로 V2 를 열고, 화면 블록을 1920×1080 으로 하나씩 그려
//   data-node-id 가 붙은 HTML 요소 중 '맨 위(top ≤ 40) · 왼쪽 끝(left ≤ 70) · 폭 1500 이상 · 높이 24~160 · 안에 글자나 그림이 있는' 것을 헤더로 본다.
//   이름(data-name)에 header · gnb · top 이 있으면 먼저, 없으면 자식이 가장 많은 것.
// 같은 템플릿 안에서 높이 · 이름이 같은 헤더는 하나만(켜진 메뉴만 다른 사본). 이미 헤더 패널이 등록된 템플릿은 건너뛴다(같은 헤더가 둘이 됨).
// 로그인 · 팝업 화면은 뺀다. 표준(WEMB 표준)은 V1 CSS 조건('.stage .header')을 맞추려 조상 고리(chain)를 같이 남긴다.
// 결과: app/extra/header-assets.js (window.__V2_HEADERS = [{ id, lib, px, nid, name, w, h, chain? }])
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const URL = (process.argv[2] || 'http://localhost:5520/').replace(/\/?$/, '/');
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'app', 'extra', 'header-assets.js');
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const PORT = 9347;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── 페이지 안: 화면 하나를 그려 헤더 후보를 찾는다 ── */
async function FIND(px) {
  const S = WEMB2.stock;
  const it = S.get('scr:' + px);
  await S.ready([it]);
  let host = document.getElementById('hdrHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'hdrHost';
    Object.assign(host.style, { position: 'fixed', left: '0px', top: '0px', width: '1920px', height: '1080px', zIndex: '2147483000', overflow: 'hidden', background: '#000' });
    document.body.appendChild(host);
  }
  host.innerHTML = S.render(it, it.defTheme);
  await new Promise((r) => setTimeout(r, 700));
  const root = host.firstElementChild;
  if (!root) return null;
  const R0 = root.getBoundingClientRect();
  const cands = [];
  root.querySelectorAll('[data-node-id]').forEach((el) => {
    const r = el.getBoundingClientRect();
    const x = r.left - R0.left, y = r.top - R0.top;
    /* 판 끝에 붙은 막대뿐 아니라 여백을 두고 떠 있는 헤더(표준 2D · STATCOM DCIM)도. 인라인 SVG 안 묶음(g)은 따로 떼면 안 그려지므로 HTML 요소만 */
    if (!(el instanceof HTMLElement)) return;
    if (y > 40 || y < -4 || x > 70 || x < -4 || r.width < 1500 || r.width > 2100 || r.height < 24 || r.height > 160) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    const txt = (el.innerText || '').trim();
    const pics = el.querySelectorAll('img, svg, canvas').length;
    if (!el.children.length || (!txt && !pics)) return;
    const name = el.getAttribute('data-name') || '';
    cands.push({ el, nid: el.getAttribute('data-node-id'), name, w: Math.round(r.width), h: Math.round(r.height), x, y,
      kids: el.querySelectorAll('*').length, named: /header|헤더|gnb|top ?bar|topbar|^top$|nav ?bar|title ?bar/i.test(name) ? 1 : 0, txt: txt.replace(/\s+/g, ' ').slice(0, 80) });
  });
  if (!cands.length) return null;
  /* 이름이 헤더인 것 먼저 → 자식이 많은 것(배경 판보다 막대 전체) → 바깥 것 */
  cands.sort((a, b) => b.named - a.named || b.kids - a.kids || b.h - a.h);
  const c = cands[0];
  let chain = null;
  if (it.lib === 'standard') {
    chain = [];
    for (let p = c.el.parentElement; p && p !== root; p = p.parentElement) {
      const cls = p.getAttribute('class');
      const dp = p.getAttribute('data-page');
      chain.unshift('<' + p.tagName.toLowerCase() + (cls ? ' class="' + cls + '"' : '') + (dp ? ' data-page="' + dp + '"' : '') + ' style="display:contents">');
    }
  }
  return { nid: c.nid, name: c.name, w: c.w, h: c.h, x: Math.round(c.x), y: Math.round(c.y), txt: c.txt, chain, n: cands.length };
}

(async () => {
  if (!CHROME) throw new Error('Chrome 없음');
  const prof = path.join(os.tmpdir(), 'wembhdr-' + PORT);
  fs.mkdirSync(prof, { recursive: true });
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--window-size=1920,1080', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let v; for (let i = 0; i < 50 && !v; i++) { try { v = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    const pages = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
    const ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    let id = 0; const wait = new Map();
    ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
    const send = (method, params) => new Promise((r) => { const i = ++id; wait.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400)); return r.result.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: URL }); await sleep(3500);
    await ev(FIND.toString().replace(/^async function FIND/, 'window.__FIND = async function') + '; 1');
    const screens = await ev(`Object.values(WEMB2.stock.ITEMS).filter(i=>i.cat==='screen').map(i=>({px:i.px, lib:i.lib, title:i.name}))`);
    /* 이미 등록된 헤더 패널(템플릿 · 노드 · 높이) */
    const have = await ev(`WEMB2.stock.ITEMS.filter(i=>i.cat==='panel' && !/^hdr:/.test(i.id) && i.w>=1600 && i.h<=160 && /헤더|header|gnb|메뉴 바/i.test(i.name)).map(i=>({lib:i.lib, px:i.px, nid:i.nid, h:i.h}))`);
    const libNames = await ev(`WEMB2.stock.LIB_NAMES`);
    const found = [];
    for (const s of screens) {
      if (/로그인|login|팝업|popup|\(팝업\)|모달/i.test(s.title)) continue;
      let r = null;
      try { r = await ev(`window.__FIND(${JSON.stringify(s.px)})`); } catch (e) { console.warn('오류', s.px, e.message.slice(0, 120)); }
      console.log((r ? 'O ' : '- ') + s.px.padEnd(10) + ' ' + s.title + (r ? `  → ${r.name || '(이름 없음)'} ${r.w}x${r.h} 후보 ${r.n} · ${r.txt.slice(0, 40)}` : ''));
      if (r) found.push(Object.assign({ px: s.px, lib: s.lib, title: s.title }, r));
    }
    /* 고르기 — 이미 있는 것과 겹치면 빼고, 같은 템플릿 안 같은 꼴(이름 · 높이 ±4)은 하나만 */
    const out = [];
    for (const f of found) {
      if (have.some((h) => h.lib === f.lib)) continue;
      if (out.some((o) => o.lib === f.lib && o.name === f.name && Math.abs(o.h - f.h) <= 4)) continue;
      out.push(f);
    }
    /* 이름 — '헤더 (<템플릿 묶음 이름>)', 한 묶음에 여럿이면 화면 이름을 덧붙인다 */
    const perLib = {};
    out.forEach((o) => { perLib[o.lib] = (perLib[o.lib] || 0) + 1; });
    const items = out.map((o) => {
      const lib = libNames[o.lib] || o.lib;
      /* 표준은 '2D 대시보드 — Overview' · '디지털 트윈 — 종합현황' → 앞쪽(화면 종류)이 구분, 나머지는 뒤쪽(화면 이름) */
      const parts = String(o.title).split(/\s+[—-]\s+/);
      const scr = (o.lib === 'standard' ? parts[0] : parts.slice(1).join(' ')) || o.px;
      const item = { id: 'hdr:' + o.px + ':' + o.nid, lib: o.lib, px: o.px, nid: o.nid, name: '헤더 (' + lib + (perLib[o.lib] > 1 ? ' · ' + scr : '') + ')', w: o.w, h: o.h };
      if (o.chain) item.chain = o.chain;
      return item;
    });
    const js = '/* 생성물 — node app/_gen/mk-headers.js. 템플릿 화면의 맨 위 헤더를 헤더 블록(패널)으로 등록한다(stock.js 가 읽음) */\n' +
      'window.__V2_HEADERS = ' + JSON.stringify(items, null, 1) + ';\n';
    fs.writeFileSync(OUT, js);
    console.log('\n헤더 ' + items.length + '개 → ' + path.relative(ROOT, OUT));
    items.forEach((i) => console.log('  ' + i.name + '  ' + i.w + 'x' + i.h));
    ws.close();
  } finally { proc.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
