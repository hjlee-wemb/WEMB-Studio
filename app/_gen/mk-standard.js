// 표준 화면 뽑기 — V1 스튜디오의 기본 2D 대시보드(Overview · Production)와 디지털 트윈을 V2 블록(화면)으로 만든다.
//   node app/_gen/mk-standard.js "<V1 WEMB Studio 폴더>" [V1 주소, 기본 http://localhost:5510/]
// V1 서버가 켜져 있어야 한다. 헤드리스 Chrome 을 1920×1080 으로 띄워(CDP) V1 의 화면을 1920 크기로 고정하고,
//   · HTML  — 화면 뿌리 사본. 요소마다 data-node-id(std…) · data-name 을 붙여 V2 에서 하나씩 고를 수 있게 한다
//   · CSS   — 그 화면 안 요소에 실제로 걸리는 규칙만, 다크 · 라이트 따로 떠서 [data-theme] 로 나눈다(테마 변수 값 포함)
//   · 캔버스 — 3D 장면(WebGL)은 그림으로 찍어 <img> 로 바꾼다
//   · 그림  — CSS · HTML 이 쓰는 파일은 V1 에서 같은 경로로 복사한다
// 결과: app/standard/std-screens.js (window.__STANDARD_ASSETS · 빌더 · CSS), app/standard/*.png
// 화면 안 실제 기업 이름은 가상 이름으로 바꾼다(템플릿 안 기업 이름 금지 규칙).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const V1 = process.argv[2];
const V1URL = (process.argv[3] || 'http://localhost:5510/').replace(/\/?$/, '/');
if (!V1 || !fs.existsSync(path.join(V1, 'studio.html'))) { console.error('V1 폴더를 인자로 주세요'); process.exit(1); }
const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'app', 'standard');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => fs.existsSync(p));
const PORT = 9339;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SPECS = [
  { key: 'std2o', screen: 'dash', page: 'overview', title: '2D 대시보드 — Overview' },
  { key: 'std2p', screen: 'dash', page: 'production', title: '2D 대시보드 — Production' },
  { key: 'stddt', screen: 'dt', title: '디지털 트윈 — 종합현황' },
];
/* 화면 안 실제 기업 · 사업장 이름 → 가상 이름 */
const RENAME = [['한국서부발전(주)', 'WEMB 에너지(주)'], ['한국서부발전', 'WEMB 에너지'], ['당진화력발전소', '가온 화력발전소'], ['당진화력', '가온 화력']];

/* ── 페이지 안에서 도는 코드 ── */
/* 1) 화면 준비 — 종류 · 밝기 · 페이지를 고르고, 뿌리를 1920×1080 로 고정. 캔버스 자리를 돌려준다 */
async function PREP(spec, mode) {
  document.querySelectorAll('.askmodal, .modal, [class*="splash"], [id*="Splash"]').forEach((m) => { m.hidden = true; m.style.display = 'none'; });
  /* eslint-disable no-undef */
  state.mode = mode;
  state.screen = spec.screen;
  try { apply(); } catch (e) {}
  applyScreen();
  await new Promise((r) => setTimeout(r, 400));
  const R = spec.screen === 'dash' ? document.querySelector('.stage') : document.getElementById('dtStage');
  if (spec.page) {
    const tab = [...R.querySelectorAll('button, a, [role="tab"], li, span')].find((b) => b.textContent.trim().toLowerCase() === spec.page);
    if (tab) tab.click();
    R.querySelectorAll('.dashpage').forEach((p) => { p.hidden = p.dataset.page !== spec.page; });
  }
  Object.assign(R.style, { position: 'fixed', left: '0px', top: '0px', width: '1920px', height: '1080px', transform: 'none', zIndex: '2147483000', margin: '0' });
  R.hidden = false;
  window.dispatchEvent(new Event('resize'));
  await new Promise((r) => setTimeout(r, 1800));
  return [...R.querySelectorAll('canvas')].filter((c) => c.offsetWidth > 20).map((c, i) => { const b = c.getBoundingClientRect(); return { i, x: b.left, y: b.top, w: b.width, h: b.height }; });
}

/* 2) 뜨기 — HTML(다크 때 한 번) · CSS(밝기마다) */
function CAPTURE(spec, mode, canvasSrc, withHtml) {
  const R = spec.screen === 'dash' ? document.querySelector('.stage') : document.getElementById('dtStage');
  const scope = spec.key + '-root[data-theme="' + mode + '"] .std-scope';
  const origin = location.origin + '/';
  const urls = new Set();
  const rel = (u, base) => {
    try {
      const a = new URL(u, base);
      if (a.origin + '/' !== origin) return u;
      const p = decodeURIComponent(a.pathname.slice(1));
      urls.add(p);
      return p;
    } catch (e) { return u; }
  };
  const fixUrls = (text, base) => text.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => (/^(data:|#)/.test(u) ? m : 'url("' + rel(u, base) + '")'));

  /* ── CSS: 이 화면 안 요소에 걸리는 규칙만 ── */
  const STATE = /:(hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|placeholder-shown|-webkit-[a-z-]+|-moz-[a-z-]+)\b/g;
  const PSEUDO = /::?(before|after|placeholder|selection|marker|backdrop|-webkit-[a-z-]+|first-line|first-letter)\b(\([^)]*\))?/g;
  const splitSel = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()).filter(Boolean); };
  const hits = (sel) => {
    let test = sel.replace(PSEUDO, '').replace(STATE, '').replace(/:not\(\s*\)/g, '').trim();
    if (!test || /^[>+~]/.test(test)) return false;
    test = test.replace(/[>+~]\s*$/, '');
    try {
      if (R.matches(test)) return true;
      const list = document.querySelectorAll(test);
      for (const el of list) if (R.contains(el)) return true;
    } catch (e) { return false; }
    return false;
  };
  /* 바깥 조상(.main[data-mode] · body · html · :root)에 걸린 조건은 밝기 범위(scope)로 바꾼다 */
  const rescope = (sel) => {
    let s = sel.replace(/\[data-mode=["']?(dark|light)["']?\]/g, '');
    s = s.replace(/^(html|:root|body)(?=[\s.#[:>]|$)/, '').replace(/^\s*(html|body)\b/, '').trim();
    /* 뿌리(R)보다 바깥 조상 고리(.main · .app …)는 떼어 낸다 — 사본에는 R 부터만 있다 */
    const ownClass = R.classList.contains('stage') ? '.stage' : '#dtStage';
    const at = s.indexOf(ownClass);
    if (at > 0) { const head = s.slice(0, at); if (!/[>+~]\s*$/.test(head)) s = s.slice(at); }
    s = s.replace(/^[>+~]\s*/, '');
    return '.' + scope + ' ' + s;
  };
  const vars = new Set();
  const css = [];
  const walk = (rules, base) => {
    for (const r of rules) {
      if (r.type === 1) {
        const keep = splitSel(r.selectorText).filter(hits);
        if (!keep.length) continue;
        const body = fixUrls(r.style.cssText, base);
        body.replace(/var\(\s*(--[\w-]+)/g, (m, v) => { vars.add(v); return m; });
        css.push(keep.map(rescope).join(',') + '{' + body + '}');
      } else if (r.type === 4) {
        if (window.matchMedia(r.media.mediaText).matches) walk(r.cssRules, base);
      } else if (r.type === 12) {
        walk(r.cssRules, base);
      } else if (r.type === 7 && mode === 'dark') {
        css.push(fixUrls(r.cssText, base));
      }
    }
  };
  for (const sh of document.styleSheets) {
    let rules;
    try { rules = sh.cssRules; } catch (e) { continue; }
    if (!rules || (sh.ownerNode && sh.ownerNode.closest && R.contains(sh.ownerNode))) continue;
    walk(rules, sh.href || location.href);
  }
  /* 테마 변수 값 — 화면 뿌리에서 계산된 값을 그 밝기 범위에 */
  const cs = getComputedStyle(R);
  let more = true;
  while (more) {
    more = false;
    [...vars].forEach((v) => { const val = cs.getPropertyValue(v); val.replace(/var\(\s*(--[\w-]+)/g, (m, x) => { if (!vars.has(x)) { vars.add(x); more = true; } return m; }); });
  }
  const varDecl = [...vars].map((v) => { const val = cs.getPropertyValue(v).trim(); return val ? v + ':' + fixUrls(val, location.href) : ''; }).filter(Boolean).join(';');
  /* 바깥 조상(.main 등)에서 물려받던 글자 성질 — 사본에는 그 조상이 없으니 뿌리 범위에 계산값으로 */
  const inh = ['color', 'font-family', 'font-size', 'line-height', 'letter-spacing', 'font-weight'].map((p) => p + ':' + cs.getPropertyValue(p)).join(';');
  /* 바탕색도 바깥(.main)이 칠하던 것 — 뿌리부터 위로 처음 만나는 칠해진 바탕 */
  let bg = '';
  for (let a = R; a && !bg; a = a.parentElement) { const c = getComputedStyle(a).backgroundColor; if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) bg = c; }
  css.unshift('.' + scope + '{' + varDecl + ';' + inh + (bg ? ';background-color:' + bg : '') + '}');

  if (!withHtml) return { css: css.join('\n'), urls: [...urls] };

  /* ── HTML: 사본 + 노드 id · 이름 ── */
  const orig = [R, ...R.querySelectorAll('*')];
  const clone = R.cloneNode(true);
  const copy = [clone, ...clone.querySelectorAll('*')];
  const drop = [];
  const title = (c) => c.replace(/^(is|has|js)-/, '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()).trim();
  let n = 0;
  orig.forEach((el, i) => {
    const c = copy[i];
    const inSvg = el.ownerSVGElement && el.tagName.toLowerCase() !== 'svg';
    if (!inSvg && el !== R && getComputedStyle(el).display === 'none') { drop.push(c); return; }
    if (inSvg) return;
    c.setAttribute('data-node-id', spec.key + ':' + (n++).toString(36));
    const tag = el.tagName.toLowerCase();
    const cls = [...el.classList].find((x) => !/^(on|active|is-|hidden|show)/.test(x));
    const txt = el.children.length === 0 && el.textContent.trim();
    const name = tag === 'svg' ? 'Graphic' : tag === 'img' ? 'Image' : cls ? title(cls) : txt ? 'Text' : title(tag);
    c.setAttribute('data-name', name);
  });
  drop.forEach((c) => c.remove());
  /* 캔버스 → 찍은 그림(밝기마다 바뀌면 라이트 CSS 가 content 로 바꾼다) */
  [...clone.querySelectorAll('canvas')].forEach((cv, i) => {
    const src = canvasSrc[i];
    if (!src) { cv.remove(); return; }
    const im = document.createElement('img');
    [...cv.attributes].forEach((a) => { if (a.name !== 'width' && a.name !== 'height') im.setAttribute(a.name, a.value); });
    im.classList.add('std-canvas', 'std-canvas-' + i);
    im.setAttribute('src', src);
    im.setAttribute('alt', '');
    cv.replaceWith(im);
  });
  /* 그림 · 인라인 url */
  clone.querySelectorAll('[src]').forEach((e) => { const s = e.getAttribute('src'); if (s && !/^(data:|app\/standard)/.test(s)) e.setAttribute('src', rel(s, location.href)); });
  clone.querySelectorAll('[style]').forEach((e) => e.setAttribute('style', fixUrls(e.getAttribute('style'), location.href)));
  /* 들어오는 움직임(패널마다 늦춰 떠오름)은 끈다 — 블록으로 잘라 쓰거나 다시 그릴 때마다 처음부터 투명하게 시작해 비어 보인다 */
  clone.querySelectorAll('[style*="animation-delay"]').forEach((e) => { e.style.removeProperty('animation-delay'); e.setAttribute('data-std-still', ''); if (!e.getAttribute('style')) e.removeAttribute('style'); });
  clone.querySelectorAll('[href]').forEach((e) => { if (e.tagName.toLowerCase() === 'a') e.setAttribute('href', '#'); });
  clone.querySelectorAll('script, template, .previewhint').forEach((e) => e.remove());
  clone.removeAttribute('hidden');
  /* 폭 · 높이는 칸을 따른다 — 기본은 1920×1080, 와이드는 2560 으로 넓어지면 V1 의 flex · grid 가 다시 놓는다(responsive 'fluid') */
  clone.style.cssText = 'position:relative;width:100%;height:100%;margin:0;transform:none;left:auto;top:auto;z-index:auto';
  /* 블록 — 패널 · 카드 · KPI 처럼 따로 쓸 만한 덩어리(서로 겹쳐 담기지 않은 것만) */
  const pick = [];
  orig.forEach((el, i) => {
    if (el === R || !clone.contains(copy[i]) || !copy[i].getAttribute('data-node-id')) return;
    const k = [...el.classList].join(' ');
    if (!/(^|\s|-)(panel|card|kpi|widget|box|tile|section)(\s|-|$)/i.test(k)) return;
    const b = el.getBoundingClientRect();
    if (b.width < 140 || b.height < 60 || b.width > 1800) return;
    if (pick.some((p) => p.el.contains(el))) return;
    for (let j = pick.length - 1; j >= 0; j--) if (el.contains(pick[j].el)) pick.splice(j, 1);
    pick.push({ el, c: copy[i], w: Math.round(b.width), h: Math.round(b.height) });
  });
  /* 이름 — 머리(또는 블록) 안 첫 글자 잎. 종류 칩(▦테이블) · 기호는 뺀다 */
  const label = (el) => {
    const head = el.querySelector('.ph, .lab, h1, h2, h3, h4, [class*=title], [class*=head]') || el;
    const leaf = [...head.querySelectorAll('*'), head].find((x) => x.children.length === 0 && /[가-힣A-Za-z]/.test(x.textContent) && getComputedStyle(x).display !== 'none');
    return (leaf ? leaf.textContent : head.textContent).replace(/[^\p{L}\p{N}\s&/()·.%-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 24);
  };
  /* 조상 고리 — 잘라 쓸 때 CSS 의 '.stage .panel' 같은 조상 조건이 맞게, 뿌리부터 부모까지를 display:contents 껍데기로 */
  const chainOf = (el) => {
    const out = [];
    for (let a = el.parentElement; a && a !== R.parentElement; a = a.parentElement) {
      const attrs = [...a.attributes].filter((x) => x.name !== 'style' && x.name !== 'hidden' && x.name !== 'data-node-id' && x.name !== 'data-name').map((x) => x.name + '="' + x.value.replace(/"/g, '&quot;') + '"').join(' ');
      out.unshift('<' + a.tagName.toLowerCase() + (attrs ? ' ' + attrs : '') + ' style="display:contents">');
    }
    return out;
  };
  const blocks = pick.map((p) => ({ nid: p.c.getAttribute('data-node-id'), name: p.c.getAttribute('data-name'), text: label(p.el), chain: chainOf(p.el), w: p.w, h: p.h }));
  return { css: css.join('\n'), urls: [...urls], html: '<div class="std-scope">' + clone.outerHTML + '</div>', blocks };
}

/* ── CDP ── */
async function main() {
  if (!CHROME) throw new Error('Chrome/Edge 를 찾지 못했어요');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'wembstd-'));
  const proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + PORT, '--user-data-dir=' + prof, '--window-size=1920,1080', '--hide-scrollbars', '--force-device-scale-factor=1', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  try {
    let ver = null;
    for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch('http://127.0.0.1:' + PORT + '/json/version')).json(); } catch (e) { await sleep(200); } }
    if (!ver) throw new Error('헤드리스 브라우저가 뜨지 않았어요');
    const tgt = await (await fetch('http://127.0.0.1:' + PORT + '/json/new?about:blank', { method: 'PUT' })).json();
    const ws = new WebSocket(tgt.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0;
    const waits = new Map(), events = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waits.has(d.id)) { const w = waits.get(d.id); waits.delete(d.id); d.error ? w.j(new Error(d.error.message)) : w.r(d.result); } else if (d.method) events.push(d.method); };
    const send = (method, params) => new Promise((r, j) => { const i = ++id; waits.set(i, { r, j }); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
    const evaluate = async (expr) => {
      const res = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails) throw new Error('페이지 오류: ' + (res.exceptionDetails.exception && res.exceptionDetails.exception.description || res.exceptionDetails.text));
      return res.result.value;
    };
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: V1URL + 'studio.html#/studio' });
    for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
    await sleep(3500);

    const out = { screens: {}, panels: [] };
    const allUrls = new Set();
    const parts = [];
    for (const spec of SPECS) {
      const res = {};
      for (const mode of ['dark', 'light']) {
        await send('Page.reload', { ignoreCache: false }); events.length = 0;
        for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
        await sleep(3000);
        const cv = await evaluate('(' + PREP.toString() + ')(' + JSON.stringify(spec) + ',' + JSON.stringify(mode) + ')');
        const srcs = [];
        for (const c of cv) {
          const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88, clip: { x: c.x, y: c.y, width: c.w, height: c.h, scale: 1 } });
          const file = spec.key + '-scene-' + c.i + '-' + mode + '.jpg';
          fs.writeFileSync(path.join(OUT, file), Buffer.from(shot.data, 'base64'));
          srcs.push('app/standard/' + file);
        }
        res[mode] = await evaluate('(' + CAPTURE.toString() + ')(' + JSON.stringify(spec) + ',' + JSON.stringify(mode) + ',' + JSON.stringify(srcs) + ',' + (mode === 'dark') + ')');
        res[mode].srcs = srcs;
        res[mode].urls.forEach((u) => allUrls.add(u));
      }
      let html = res.dark.html;
      RENAME.forEach(([a, b]) => { html = html.split(a).join(b); });
      /* 라이트에서 장면 그림이 다르면 content 로 바꾼다 */
      let light = res.light.css;
      res.dark.srcs.forEach((s, i) => { if (res.light.srcs[i]) light += '\n.' + spec.key + '-root[data-theme="light"] .std-scope img.std-canvas-' + i + '{content:url("' + res.light.srcs[i] + '")}'; });
      const base = '.' + spec.key + '-root{position:absolute;inset:0;overflow:hidden}.' + spec.key + '-root .std-scope{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;font-family:var(--font,"Pretendard Variable",Pretendard,sans-serif)}.' + spec.key + '-root .std-scope img.std-canvas{object-fit:cover}';
      const fn = 'build_' + spec.key, cssName = spec.key.toUpperCase() + '_CSS';
      parts.push('window.' + cssName + ' = ' + JSON.stringify(base + '[data-std-still]{animation:none!important;opacity:1}\n' + res.dark.css + '\n' + light) + ';');
      parts.push('window.' + fn + ' = function () { return ' + JSON.stringify(html) + '; };');
      out.screens[spec.key] = { build: fn, css: cssName, title: spec.title, base: '', fluid: true };
      res.dark.blocks.forEach((b) => out.panels.push({ id: 'std_' + spec.key + '_' + b.nid.split(':')[1], name: (b.text || b.name) + (spec.screen === 'dt' ? ' · DT' : ' · 2D'), fig: b.name, px: spec.key, nid: b.nid, chain: ['<div class="std-scope" style="display:contents">'].concat(b.chain), w: b.w, h: b.h, fit: 1 }));
      console.log(spec.key, 'html', Math.round(html.length / 1024) + 'KB', 'css', Math.round((res.dark.css.length + light.length) / 1024) + 'KB', 'blocks', res.dark.blocks.length, 'canvas', res.dark.srcs.length);
    }
    const head = '/* 자동 생성 — app/_gen/mk-standard.js. V1 스튜디오의 표준 2D 대시보드 · 디지털 트윈을 뜬 것. 손으로 고치지 말고 다시 뽑을 것. */\n';
    fs.writeFileSync(path.join(OUT, 'std-screens.js'), head + 'window.__STANDARD_ASSETS = ' + JSON.stringify(out, null, 1) + ';\n' + parts.join('\n') + '\n');
    /* 쓰인 파일 복사 */
    let copied = 0, missing = [];
    allUrls.forEach((u) => {
      if (/^app\/standard\//.test(u)) return;
      const from = path.join(V1, u), to = path.join(ROOT, u);
      if (fs.existsSync(to)) return;
      if (!fs.existsSync(from)) { missing.push(u); return; }
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to); copied++;
    });
    console.log('files: refs', allUrls.size, 'copied', copied, 'missing', missing.length, missing.slice(0, 8).join(' '));
    ws.close();
  } finally {
    proc.kill();
    await sleep(500);
    try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {}
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
