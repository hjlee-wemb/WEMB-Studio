/* ── 편집기 본체 — 캔버스 · 선택 · 옮기기 · 크기 · 맞춤선 · 안쪽 편집 · 핀 · 단축키 ──

   화면 구성(GrapesJS 편집기와 같은 자리):
     [상단 바]  로고 · 프로젝트 이름 · 저장 상태 · 코드 보기 · 캔버스 밝기 · 사용법
     [레일]     블록(＋) · 페이지 & 레이어 · 글로벌 스타일 · 시나리오 · 피드백
     [왼쪽 패널] 레일에서 고른 것 (js/panels.js)
     [캔버스]   위 도구 막대(배율 · 화면 크기 · 윤곽선 · 핀 · 미리보기 · 전체 화면 · 코드 · 내보내기 · 비우기 · 저장 · 되돌리기)
     [오른쪽]   Styles(스타일 관리자) · Properties(속성) (js/panels.js)
   이 파일은 상태와 캔버스 조작만 맡고, 패널은 E.on('change') 를 듣고 다시 그린다.

   상태 E: P(프로젝트) · pi(페이지) · sel(고른 항목 id[]) · inner(안쪽 편집 중인 항목 id) · nid(안쪽에서 고른 노드 id) */
window.WEMB2 = window.WEMB2 || {};
WEMB2.editor = (function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => WEMB2.stock.esc(s);
  const R = () => WEMB2.render;
  const ST = () => WEMB2.stock;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ICON = (p) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  const I = {
    plus: ICON('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>'),
    layers: ICON('<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="M2 13l10 5 10-5"/><path d="M2 18l10 5 10-5" opacity=".5"/>'),
    styles: ICON('<path d="M4 20h16"/><path d="M6 16 14.5 7.5a2.1 2.1 0 0 1 3 3L9 19H6z"/><circle cx="7" cy="6" r="2"/>'),
    assets: ICON('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'),
    chat: ICON('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    pulse: ICON('<path d="M2 12h4l3-8 4 16 3-8h6"/>'),
    spark: ICON('<path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z"/><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>'),
    atom: ICON('<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>'),
    desktop: ICON('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'),
    wide: ICON('<rect x="1.5" y="7" width="21" height="9" rx="1.5"/><path d="M9 20h6M12 16v4"/>'),
    outline: ICON('<path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4"/>'),
    eye: ICON('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    full: ICON('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
    code: ICON('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'),
    down: ICON('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
    trash: ICON('<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>'),
    save: ICON('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    undo: ICON('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    redo: ICON('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
    up: ICON('<path d="M12 19V5M5 12l7-7 7 7"/>'),
    move: ICON('<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>'),
    copy: ICON('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
    swap: ICON('<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>'),
    dots: ICON('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'),
    sun: ICON('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    book: ICON('<path d="M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z"/>'),
    close: ICON('<path d="M18 6 6 18M6 6l12 12"/>'),
    icons: ICON('<rect x="3" y="3" width="7" height="7" rx="1.5"/><circle cx="17.5" cy="6.5" r="3.5"/><path d="M6.5 13.5l4 7h-8z"/><rect x="14" y="14" width="7" height="7" rx="3.5"/>'),
    bulb: ICON('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.2 1.1 2V16h5v-.2c0-.8.4-1.5 1.1-2A6 6 0 0 0 12 3z"/>'),
  };

  const E = {
    P: null, pi: 0, sel: [], inner: null, nid: null, pinMode: false, outline: localStorage.getItem('wembs-outline') === '1', I,
    dev: 'desktop', view: null,   /* 지금 기기(기본 · 와이드)와 그 기기로 그린 사본(js/responsive.js) */
    get page() { return this.P.pages[this.pi]; },
    get items() { return this.page.items; },
    get W() { return this.view ? this.view.W : this.P.size.w; },   /* 지금 보이는 캔버스 크기 */
    get H() { return this.view ? this.view.H : this.P.size.h; },
    get BW() { return this.P.size.w; },                             /* 기본 화면 크기 — 새 블록은 여기에 놓는다 */
    get BH() { return this.P.size.h; },
  };
  const byId = (id) => E.items.find((i) => i.id === id);
  const selItems = () => E.sel.map(byId).filter(Boolean);
  E.byId = byId;
  /* ── 그룹(겹침 가능) — 항목에는 맨 안쪽 그룹 id(it.g)만 달고, 그룹은 page.groups[g] = { name, parent } 로 바깥 그룹을 가리킨다.
     항목은 그대로 납작하게 두어 그리기 · 반응형 · 내보내기는 바뀌지 않는다.
     누르면 바깥 그룹부터 골라지고, 골라진 그룹을 다시 누를 때마다 한 단계씩 안으로(그룹 → 안 그룹 → 블록 → 요소). Ctrl+누르기는 바로 요소로 */
  const G = () => E.page.groups || {};
  const parentOf = (g) => (G()[g] || {}).parent || null;
  /* 그룹 고리 — 안쪽 → 바깥 */
  function chainOf(g) { const out = []; for (let x = g, n = 0; x && n < 50; x = parentOf(x), n++) out.push(x); return out; }
  const topOf = (it) => { const c = chainOf(it && it.g); return c[c.length - 1] || null; };
  const members = (g) => (g ? E.items.filter((i) => i.g && chainOf(i.g).includes(g)) : []);
  /* 고른 블록에 바깥 그룹 통째를 더한다(끌어서 고르기 · Shift) */
  const withGroups = (ids) => { const out = new Set(ids); ids.forEach((id) => { const t = topOf(byId(id)); if (t) members(t).forEach((m) => out.add(m.id)); }); return [...out]; };
  /* 지금 고른 것이 그룹 하나 통째인가 — 그 그룹 id */
  function selGroup() {
    const l = selItems();
    if (E.inner || l.length < 2 || !l[0].g) return null;
    const ids = new Set(l.map((i) => i.id));
    for (const g of chainOf(l[0].g)) { const ms = members(g); if (ms.length === l.length && ms.every((m) => ids.has(m.id))) return g; }
    return null;
  }
  const groupName = (g) => (G()[g] || {}).name || '그룹';
  /* 고른 것을 단위로 — 통째로 골라진 가장 바깥 그룹은 그룹 하나로, 나머지는 블록 하나로 */
  function units(list) {
    const ids = new Set(list.map((i) => i.id));
    const out = new Map();
    list.forEach((it) => {
      let top = null;
      for (const g of chainOf(it.g)) { if (members(g).every((m) => ids.has(m.id))) top = g; else break; }
      const key = top ? 'g:' + top : 'i:' + it.id;
      if (!out.has(key)) out.set(key, top ? { g: top, parent: parentOf(top) } : { it, parent: it.g || null });
    });
    return [...out.values()];
  }
  /* 자식(블록 + 안 그룹)이 둘 미만인 그룹은 풀어서 자식을 한 단계 위로 올린다(삭제 · 붙여넣기 · 되돌리기 뒤) */
  function tidyGroups() {
    if (!E.P) return;
    E.P.pages.forEach((pg) => {
      const gs = (pg.groups = pg.groups || {});
      for (let pass = 0; pass < 20; pass++) {
        const n = {};
        pg.items.forEach((i) => { if (i.g) n[i.g] = (n[i.g] || 0) + 1; });
        Object.keys(gs).forEach((g) => { const p = gs[g].parent; if (p) n[p] = (n[p] || 0) + 1; });
        pg.items.forEach((i) => { if (i.g && !gs[i.g]) gs[i.g] = { name: '그룹' }; });  /* 이름표가 없는 옛 그룹 */
        const weak = Object.keys(gs).find((g) => !(n[g] >= 2));
        if (!weak) break;
        const up = gs[weak].parent || null;
        pg.items.forEach((i) => { if (i.g === weak) { if (up) i.g = up; else delete i.g; } });
        Object.keys(gs).forEach((g) => { if (gs[g].parent === weak) gs[g].parent = up; });
        delete gs[weak];
      }
    });
  }
  function newGroupName() {
    const used = new Set(E.P.pages.flatMap((pg) => Object.values(pg.groups || {}).map((x) => x.name)));
    let k = 1; while (used.has('그룹 ' + k)) k++;
    return '그룹 ' + k;
  }
  function group() {
    const all = selItems();
    const list = all.filter((i) => !i.lock);
    const us = units(list);
    if (us.length < 2) { WEMB2.toast(all.length >= 2 && list.length < 2 ? '잠긴 블록은 묶을 수 없어요 — 잠금을 풀고 묶으세요' : '블록 · 그룹을 두 개 이상 고른 뒤 묶을 수 있어요 (Shift+누르기 · 끌어서 고르기)', 'warn'); return; }
    const g = WEMB2.store.uid('grp');
    /* 모두 같은 그룹 안에 있으면 새 그룹도 그 안에, 아니면 맨 바깥에 */
    const ps = new Set(us.map((u) => u.parent));
    const parent = ps.size === 1 ? [...ps][0] : null;
    const name = newGroupName();
    E.page.groups = Object.assign({}, E.page.groups, { [g]: { name, parent } });
    us.forEach((u) => { if (u.g) E.page.groups[u.g] = Object.assign({}, E.page.groups[u.g], { parent: g }); else u.it.g = g; });
    /* 겹침 순서는 맨 위에 있던 블록 자리로 모은다(레이어에서 한 덩어리로 보이게) */
    const arr = E.items, ms = members(g), top = Math.max(...ms.map((i) => arr.indexOf(i)));
    const ordered = ms.slice().sort((a, b) => arr.indexOf(a) - arr.indexOf(b));
    const before = arr.filter((i, n) => n <= top && !ms.includes(i)), after = arr.filter((i, n) => n > top && !ms.includes(i));
    E.page.items = before.concat(ordered, after);
    E.sel = ms.map((i) => i.id); E.inner = null; E.nid = null;
    draw(); commit();
    WEMB2.toast('“' + name + '” 으로 묶었어요' + (parent ? ' (“' + groupName(parent) + '” 안)' : '') + (list.length < all.length ? ' — 잠긴 블록은 뺐어요' : '') + ' · 풀기 Ctrl+Shift+G');
  }
  /* 풀기 — 고른 그룹을 한 단계만 푼다(안 그룹은 그대로 남아 한 단계 위로). 그룹 안 블록 하나를 골랐으면 그 블록이 든 그룹을 푼다 */
  function ungroup() {
    const list = selItems();
    let gs = units(list).filter((u) => u.g).map((u) => u.g);
    if (!gs.length && list.length === 1 && list[0].g) gs = [list[0].g];
    if (!gs.length) { WEMB2.toast('고른 것 중에 그룹이 없어요', 'warn'); return; }
    const keep = new Set(list.map((i) => i.id));
    gs.forEach((g) => {
      const up = parentOf(g);
      E.items.forEach((i) => { if (i.g === g) { if (up) i.g = up; else delete i.g; } });
      Object.keys(G()).forEach((x) => { if (G()[x].parent === g) G()[x] = Object.assign({}, G()[x], { parent: up }); });
      delete E.page.groups[g];
    });
    E.sel = [...keep]; E.inner = null; E.nid = null;
    draw(); commit();
    WEMB2.toast('그룹을 풀었어요' + (gs.length > 1 ? ' (' + gs.length + '개)' : ''));
  }
  /* 누른 블록에서 이번에 고를 단계 — 그룹 id 또는 null(블록 단계: 원래 흐름대로 블록 · 요소).
     지금 고른 것의 바로 바깥 그룹(맥락) 안을 누르면 그 아래 단계, 밖을 누르면 가장 바깥 그룹. 이미 골라진 것을 누르면 한 단계 더 안으로 */
  function pickLevel(it) {
    const chain = chainOf(it.g);
    if (!chain.length) return null;
    const sg = selGroup();
    const cur = byId(E.inner) || (!sg && E.sel.length === 1 ? byId(E.sel[0]) : null);
    const ctx = sg ? parentOf(sg) : cur ? cur.g || null : null;
    const cs = new Set(chainOf(ctx));
    const i = chain.findIndex((g) => cs.has(g));   /* 지금 맥락과 같이 든 가장 가까운 바깥 그룹 */
    let target = i > 0 ? chain[i - 1] : i === 0 ? null : chain[chain.length - 1];
    if (target && sg === target) { const j = chain.indexOf(target); target = j > 0 ? chain[j - 1] : null; }
    return target;
  }
  Object.assign(E, { members, withGroups, selGroup, groupName, group, ungroup, chainOf, parentOf, topOf, units });
  /* 기기별 배치 — 보이는 자리(geoOf)와 고칠 자리(geoTarget: 기본이면 항목 자체, 아니면 it.dev[기기].geo) */
  const geoOf = (it) => (E.view && E.view.map && E.view.map.get(it.id)) || it;
  const pickable = (it) => !!it && (it.t === 'stock' || it.t === 'comp');   /* 안쪽 요소를 하나씩 고를 수 있는 항목 */
  function geoTarget(it) {
    if (E.dev === 'desktop') return it;
    const g = geoOf(it);
    it.dev = Object.assign({}, it.dev);
    const d = (it.dev[E.dev] = Object.assign({}, it.dev[E.dev]));
    d.geo = Object.assign({ x: g.x, y: g.y, w: g.w, h: g.h }, d.geo);
    return d.geo;
  }
  /* 요소 고침이 들어갈 곳 — 기본이면 it.edits, 와이드면 it.dev.wide (글자는 늘 공통) */
  function bucket(it) {
    if (E.dev === 'desktop') { it.edits = Object.assign({}, it.edits); return it.edits; }
    it.dev = Object.assign({}, it.dev);
    return (it.dev[E.dev] = Object.assign({}, it.dev[E.dev]));
  }
  const bucketRead = (it) => (E.dev === 'desktop' ? it.edits || {} : (it.dev && it.dev[E.dev]) || {});
  Object.assign(E, { geoOf, geoTarget, bucket, bucketRead });
  E.selItems = selItems;
  Object.defineProperty(E, 'project', { get: () => E.P });

  /* ── 알림(패널들이 듣는다) ── */
  const subs = [];
  E.on = (fn) => subs.push(fn);
  let notifyT = 0;
  const notify = (why) => { cancelAnimationFrame(notifyT); notifyT = requestAnimationFrame(() => subs.forEach((f) => { try { f(why || 'change'); } catch (e) { console.error(e); } })); };
  E.notify = notify;

  /* ── 기록 · 저장 ── */
  let hist = [], hpos = -1, saveT = 0, thumbT = 0, savedProject = '';
  const snap = () => JSON.stringify({ pages: E.P.pages, name: E.P.name, theme: E.P.theme, size: E.P.size, globals: E.P.globals, assets: E.P.assets });
  const projectState = ({ updatedAt, ...data }) => JSON.stringify(data);
  function commit(opts) {
    tidyGroups();
    const v = snap();
    if (hist[hpos]?.state === v) return;
    hist = hist.slice(0, hpos + 1);
    hist.push({ state: v, replacement: opts && opts.replacement });
    if (hist.length > 80) hist.shift();
    hpos = hist.length - 1;
    scheduleSave();
    if (!(opts && opts.noThumb)) { clearTimeout(thumbT); thumbT = setTimeout(() => notify('thumb'), 500); }
    notify('commit');
  }
  E.commit = commit;
  /* 여러 단계를 되돌리기 한 번으로 — 표시(histMark) 뒤 쌓인 기록을 마지막 하나로 합친다(AI 어시스턴트 · brief.build) */
  E.histMark = () => hpos;
  E.squash = (mark) => { if (mark == null || mark < 0 || hpos <= mark + 1) return; hist = hist.slice(0, mark + 1).concat([hist[hpos]]); hpos = hist.length - 1; };
  E.canUndo = () => hpos > 0;
  E.canRedo = () => hpos < hist.length - 1;
  function travel(d) {
    const n = hpos + d;
    if (n < 0 || n >= hist.length) return;
    const { replacement } = hist[Math.max(hpos, n)];
    hpos = n;
    const v = JSON.parse(hist[hpos].state);
    Object.assign(E.P, v);
    E.pi = Math.min(E.pi, E.P.pages.length - 1);
    E.sel = E.sel.filter((id) => byId(id));
    if (E.inner && !byId(E.inner)) { E.inner = null; E.nid = null; }
    if (E.rep) {
      if (replacement && replacement.page === E.page.id) {
        const [from, to] = d < 0 ? [replacement.to, replacement.from] : [replacement.from, replacement.to];
        if (E.rep === from && byId(to)) { E.rep = to; E.sel = [to]; E.inner = null; E.nid = null; }
      }
      if (byId(E.rep)) E.repDirty = true;
      else endReplace();
    }
    if (E.repScope) {
      if (E.repScope.page !== E.page.id || !byId(E.repScope.id)) endReplace();
      else { E.repScope = { ...E.repScope, pending: false }; E.repDirty = true; }
    }
    applyGlobals(); fit(); draw(); scheduleSave(); notify('thumb');
  }
  E.undo = () => travel(-1);
  E.redo = () => travel(1);
  function scheduleSave() {
    clearTimeout(saveT);
    const project = E.P;
    if (projectState(project) === savedProject) { E.saved = '저장됨'; return; }
    E.saved = '저장 중…';
    saveT = setTimeout(() => { if (E.P === project) flushSave(); }, 350);
  }
  function flushSave(quiet = false) {
    clearTimeout(saveT);
    if (!E.P) return true;
    const state = projectState(E.P);
    const ok = state === savedProject || WEMB2.store.save(E.P, quiet);
    if (ok) savedProject = state;
    E.saved = ok ? '저장됨' : '저장 실패';
    notify('saved');
    return ok;
  }
  E.flushSave = flushSave;
  E.saveNow = () => { if (flushSave()) WEMB2.toast('저장했어요'); };
  function applyGlobals() {
    WEMB2.brand.set(E.P.globals && E.P.globals.brand);
    WEMB2.tint.apply(E.P.globals);
    if (els.board) els.board.dataset.theme = E.P.theme;
  }
  E.applyGlobals = applyGlobals;
  E.setGlobals = (patch, live) => {
    E.P.globals = Object.assign({}, E.P.globals, patch);
    applyGlobals();
    if (root && E.view) syncBoard();
    if (!live) commit();
    else notify('globals');
  };

  /* ── 열기 · 닫기 ── */
  let els = {};
  let root = null;
  let wrapResize = null;
  const narrowScreen = matchMedia('(max-width: 980px)');
  E.narrowEditor = () => narrowScreen.matches;
  function narrowInspector(on) {
    if (!root || !E.narrowEditor()) return false;
    const right = $('#gsRight', root), toggle = $('#gsInspectorToggle', root);
    if (on) WEMB2.panels.setLeft(null);
    const changed = right.classList.contains('is-open') !== on;
    right.classList.toggle('is-open', on);
    toggle.classList.toggle('on', on);
    toggle.setAttribute('aria-expanded', String(on));
    if (changed) requestAnimationFrame(fit);
    return changed;
  }
  E.closeNarrowInspector = () => narrowInspector(false);
  function open(container, project, pageIndex) {
    E.P = project;
    E.pi = clamp(pageIndex || 0, 0, project.pages.length - 1);
    E.sel = []; E.inner = null; E.nid = null; E.rep = null; E.repScope = null; E.repDirty = false; E.pinMode = false; zoom = null; E.dev = 'desktop'; E.view = null;
    placementDrag = null;
    hist = []; hpos = -1; E.saved = '저장됨';
    const fixTheme = !project.themeFix;
    if (fixTheme) project.themeFix = 1;
    savedProject = projectState(project);
    container.innerHTML = template();
    root = container.firstElementChild;
    E.root = root;
    els = {
      wrap: $('#gsWrap', root), stage: $('#gsStage', root), board: $('#gsBoard', root), sel: $('#gsSel', root), ctb: $('#gsCtb', root),
      gv: $('#gsGv', root), gh: $('#gsGh', root), marq: $('#gsMarq', root), hover: $('#gsHover', root), pins: $('#gsPins', root),
      size: $('#gsZsize', root), hint: $('#gsHint', root), slots: $('#gsSlots', root), dropTarget: $('#gsDropTarget', root), start: $('#gsStart', root), hid: $('#gsHid', root),
    };
    E.els = els;
    /* 예전 프로젝트 — 다크 프로젝트에 깔린 '기본이 라이트인' 블록을 한 번 라이트로 바로잡는다(themeFix 표시 후엔 사람이 고른 대로) */
    if (fixTheme) {
      project.pages.forEach((pg) => pg.items.forEach((i) => {
        const s = i.t === 'stock' && WEMB2.stock.get(i.ref);
        if (s && !i.theme && !i.paletteLib && s.defTheme === 'light' && project.theme !== 'light') i.theme = 'light';
      }));
    }
    bindCanvas(); bindKeys(); bindToolbar();
    applyGlobals();
    if (relayOld()) WEMB2.toast('이 화면을 새 배치 규칙으로 다시 앉혔어요');
    commit({ noThumb: true });
    WEMB2.panels.mount(E, root);
    wrapResize = new ResizeObserver(fit);
    wrapResize.observe(els.wrap);
    fit(); draw();
    notify('open');
    /* 시작 화면의 '고객 요구로 시작'으로 만든 프로젝트 — 열자마자 답대로 짠다 */
    if (E.page.pendingBrief && E.page.brief) {
      delete E.page.pendingBrief;
      WEMB2.brief.build(E, E.page.brief, { unified: true });
    }
    /* 시작 화면의 'AI 어시스턴트로 시작' — 열자마자 AI 패널 */
    if (E.P.openAI) { delete E.P.openAI; askBrief(); scheduleSave(); }
    if (WEMB2.guide) WEMB2.guide.auto(E);
  }
  function close(discard = false) {
    if (!discard && !flushSave()) return false;
    clearTimeout(saveT);
    clearTimeout(thumbT);
    clearTimeout(onKey.t);
    cancelAnimationFrame(notifyT);
    wrapResize?.disconnect(); wrapResize = null;
    subs.length = 0;
    E.P = null; root = null;
    return true;
  }
  E.open = open; E.close = close;

  function template() {
    const tb = (id, ic, title) => `<button class="gs-ib" id="${id}" title="${title}" aria-label="${title}">${I[ic]}</button>`;
    return `<div class="gs-app">
  <header class="gs-top">
    <a class="gs-logo" href="#/projects" title="워크스테이션"><svg viewBox="0 0 64 64" width="24" height="24"><path d="M20.8 39.6a5.5 5.5 0 1 0 10.2 4.1l7.8-19.5a5.5 5.5 0 1 0-10.2-4.1z" fill="#3F64A8"/><path d="M37.2 39.6a5.5 5.5 0 1 0 10.2 4.1l7.8-19.5a5.5 5.5 0 1 0-10.2-4.1z" fill="#F16043"/><path d="M20.2 43.8a5.5 5.5 0 1 0 10.2-4.1l-7.8-19.5a5.5 5.5 0 1 0-10.2 4.1z" fill="#6BC382"/><path d="M36.6 43.8a5.5 5.5 0 1 0 10.2-4.1L39 20.2a5.5 5.5 0 1 0-10.2 4.1z" fill="#F4C559"/></svg><b>WEMB Studio</b><i>V2</i></a>
    <input class="gs-pname" id="gsName" maxlength="80" aria-label="프로젝트 이름">
    <span class="gs-saved" id="gsSaved" role="status"></span>
    <span class="gs-sp"></span>
    <button class="gs-btn primary" id="gsShowCode">${I.code}코드 보기</button>
    <button class="gs-ib" id="gsMode" title="캔버스 다크 · 라이트">${I.sun}</button>
    <button class="gs-link" id="gsDocs">${I.book}사용법</button>
    <span class="gs-avatar" title="WEMB">W</span>
  </header>
  <div class="gs-body">
    <nav class="gs-rail" id="gsRail">
      <button data-panel="ai" class="ai" title="AI 어시스턴트 — 고객 말을 그대로 적으면 가진 블록으로 화면을 짜요">${I.spark}</button>
      <button data-panel="blocks" title="블록 — 템플릿 화면 · 패널 · 차트 · 부품">${I.plus}</button>
      <button data-panel="layers" title="페이지 & 레이어">${I.layers}</button>
      <button data-panel="styles" title="글로벌 스타일 — 색 · 테마 · 글꼴">${I.styles}</button>
      <button data-panel="scenario" title="시나리오 — 미리보기의 실시간 데이터 연출(정상 · 주의 · 경보 · 장애)">${I.pulse}</button>
      <button data-panel="feedback" title="피드백">${I.chat}<em id="gsFbBadge"></em></button>
      <button id="gsInspectorToggle" title="스타일 · 속성" aria-label="스타일 및 속성" aria-controls="gsRight" aria-expanded="false">${I.styles}</button>
    </nav>
    <aside class="gs-left" id="gsLeft"><div class="gs-lhead"><b id="gsLeftTitle"></b><button class="gs-ib sm" id="gsLeftClose" title="닫기">${I.close}</button></div><div class="gs-lbody" id="gsLeftBody"></div></aside>
    <main class="gs-center">
      <div class="gs-ctool">
        <div class="gs-seg" id="gsZoom"><button data-z="out" title="축소 (Ctrl -)">−</button><button data-z="fit" id="gsZl" title="맞춤 (Ctrl+0)">맞춤</button><button data-z="in" title="확대 (Ctrl +)">+</button></div>
        <span class="gs-sp"></span>
        <div class="gs-seg dev" id="gsDev"><button data-dev="desktop" title="기본 — 원래 배치 1920 × 1080">${I.desktop}</button><button data-dev="wide" title="와이드 — 2560 × 1080 에 맞춰 늘이기">${I.wide}</button></div>
        <span class="gs-devlabel" id="gsDevLabel"></span>
        ${tb('gsOutline', 'outline', '윤곽선 보기 — 모든 레이어에 점선')}${tb('gsPinBtn', 'chat', '피드백 핀 (C)')}${tb('gsPreview', 'eye', '미리보기 · 발표 (F5)')}${tb('gsFull', 'full', '전체 화면')}${tb('gsCode', 'code', '코드 보기')}${tb('gsExport', 'down', '내보내기')}${tb('gsClear', 'trash', '이 화면 비우기')}${tb('gsSave', 'save', '저장 (Ctrl+S)')}${tb('gsUndo', 'undo', '되돌리기 (Ctrl+Z)')}${tb('gsRedo', 'redo', '다시 하기 (Ctrl+Y)')}
        <div class="gs-pop" id="gsExpPop" hidden><button data-ex="fig">Figma 파일 (.fig · 이 화면)</button><button data-ex="figall">Figma 파일 (.fig · 모든 화면)</button><button data-ex="html">HTML 파일 (이 화면)</button><button data-ex="png">PNG 그림 (이 화면)</button><button data-ex="md">피드백 정리 (.md)</button><button data-ex="file">프로젝트 파일 (.wemb2.json)</button></div>
      </div>
      <div class="gs-canvas" id="gsWrap">
        <div class="gs-zsize" id="gsZsize"></div>
        <div class="gs-stage" id="gsStage">
          <div class="v2-page" id="gsBoard"></div>
          <div class="gs-slots" id="gsSlots" hidden></div>
          <div class="gs-drop-target" id="gsDropTarget" hidden><span></span></div>
          <div class="gs-hover" id="gsHover" hidden><span></span></div>
          <div class="gs-sel" id="gsSel" hidden><span class="gs-badge"></span>${['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((h) => `<i data-h="${h}"></i>`).join('')}</div>
          <div class="gs-ctb" id="gsCtb" hidden><button data-c="up" title="상위 요소">${I.up}</button><button data-c="swap" title="바꾸기 — 블록이면 다른 블록, 분자면 같은 종류 분자, 같은 자리 · 같은 크기로">${I.swap}</button><button data-c="icon" title="아이콘 바꾸기">${I.icons}</button><button data-c="move" title="끌어서 옮기기">${I.move}</button><button data-c="dup" title="복제 (Ctrl+D)">${I.copy}</button><button data-c="del" title="삭제 (Delete)">${I.trash}</button><button data-c="more" title="더 보기">${I.dots}</button></div>
          <i class="gs-guide v" id="gsGv" hidden></i><i class="gs-guide h" id="gsGh" hidden></i>
          <div class="gs-marq" id="gsMarq" hidden></div>
          <div class="gs-pins" id="gsPins"></div>
        </div>
        <div class="gs-start" id="gsStart" hidden></div>
        <div class="gs-aiboard" id="gsAiBoard" hidden></div>
        <div class="gs-hint" id="gsHint" hidden></div>
        <div class="gs-hid" id="gsHid" hidden></div>
      </div>
    </main>
    <aside class="gs-right" id="gsRight"></aside>
  </div>
  <div class="gs-ctxmenu" id="gsMore" role="menu" hidden></div>
</div>`;
  }

  /* ── 배율 · 화면 크기 ── */
  let scale = 1, zoom = null;
  const ZOOMS = [0.1, 0.17, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2];
  const fitScale = () => Math.max(0.03, Math.min((els.wrap.clientWidth - 48) / E.W, (els.wrap.clientHeight - 48) / E.H));
  function fit() {
    if (!root) return;
    scale = zoom == null ? fitScale() : zoom;
    const w = E.W * scale, h = E.H * scale;
    els.board.style.width = E.W + 'px'; els.board.style.height = E.H + 'px';
    els.stage.style.width = E.W + 'px'; els.stage.style.height = E.H + 'px';
    els.stage.style.transform = 'scale(' + scale + ')';
    els.stage.style.left = Math.max(24, (els.wrap.clientWidth - w) / 2) + 'px';
    els.stage.style.top = Math.max(24, (els.wrap.clientHeight - h) / 2) + 'px';
    els.stage.style.setProperty('--px', 1 / scale + 'px');
    els.size.style.width = w + 48 + 'px'; els.size.style.height = h + 48 + 'px';
    els.wrap.style.overflow = zoom == null ? 'hidden' : 'auto';
    $('#gsZl', root).textContent = (zoom == null ? '맞춤 ' : '') + Math.round(scale * 100) + '%';
    root.querySelectorAll('#gsDev [data-dev]').forEach((b) => b.classList.toggle('on', b.dataset.dev === E.dev));
    const dl = $('#gsDevLabel', root);
    if (dl) { dl.textContent = (WEMB2.responsive.DEV[E.dev] || {}).label + ' ' + E.W + ' × ' + E.H; dl.dataset.dev = E.dev; }
    drawSel(); drawPins();
    WEMB2.panels.drawAiBoard();
  }
  E.fit = fit;
  E.emptyTips = () => { if (root && els.start) { drawStart(); hint(); } };   /* 빈 판 안내(고르기 창 · AI 예시 · 아래 한 줄) 다시 */
  function setZoom(z) { zoom = z == null ? null : clamp(z, 0.05, 4); fit(); if (z == null) els.wrap.scrollTo(0, 0); }
  function stepZoom(d) {
    const next = d > 0 ? ZOOMS.find((z) => z > scale + 0.001) : [...ZOOMS].reverse().find((z) => z < scale - 0.001);
    setZoom(next == null ? (d > 0 ? 4 : 0.05) : next);
  }
  const toStage = (e) => { const r = els.stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };

  /* ── 그리기 ── */
  function draw() {
    if (!root) return;
    const g = E.page;
    els.board.style.background = g.bg || E.P.globals.canvasBg || '';
    els.board.dataset.theme = E.P.theme;
    syncBoard();
    els.board.classList.toggle('inner-on', !!E.inner);
    els.board.classList.toggle('outline-on', !!E.outline);
    markInner();
    drawStart(); drawSel(); drawPins(); hint(); drawHidden();
    notify('draw');
  }
  E.draw = draw;
  /* 판을 지금 기기의 사본으로 맞춘다 */
  let lastSize = '';
  function syncBoard() {
    E.view = WEMB2.responsive.derive(E.P, E.page, E.dev);
    R().sync(els.board, { items: E.view.items }, E.P.theme, { onLoaded: () => { syncBoard(); drawSel(); markInner(); notify('loaded'); } });
    const sz = E.W + 'x' + E.H;
    if (sz !== lastSize) { lastSize = sz; fit(); }
  }
  E.syncBoard = syncBoard;
  function setDevice(dev) {
    if (!WEMB2.responsive.DEV[dev] || dev === E.dev) return;
    if (E.pinMode) setPinMode(false);
    E.dev = dev; E.sel = []; E.inner = null; E.nid = null; zoom = null;
    draw(); fit(); hint(); notify('device');
  }
  E.setDevice = setDevice;
  function hint() {
    const h = els.hint;
    const devHint = E.dev === 'wide' ? '와이드 보기 — 화면 폭에 맞춰 늘렸어요. 여기서 옮기거나 바꾼 위치 · 스타일 · 숨김은 와이드에만 적용돼요(글자는 공통)' : '';
    const t = E.pinMode ? '피드백 모드 — 캔버스를 누르면 그 자리에 메모 핀이 꽂혀요 · Esc 로 끝내기'
      : E.repScope?.kind === 'icon' ? '아이콘 — 왼쪽 목록에서 고르면 이 아이콘만 같은 자리 · 같은 크기로 바뀌어요 · ↑ 상위 요소로 올라가면 분자 · Esc 끝내기'
      : E.repScope?.kind === 'panel' ?'패널 디자인 — 왼쪽 후보를 고르면 이 화면의 패널에 적용돼요 · Esc 끝내기'
      : E.repScope?.kind === 'molecule' ? (E.repScope.one ? '분자 — 왼쪽 후보를 고르면 이 분자가 같은 자리 · 같은 크기로 바뀌어요 · 안쪽을 다시 누르면 글자 · 아이콘 · Esc 끝내기' : '분자 — 왼쪽 후보를 고르면 이 화면의 같은 종류에 모두 적용돼요 · Esc 끝내기')
      : E.rep ? '바꾸기 — 왼쪽에서 디자인을 고르면 같은 자리 · 같은 크기로 바로 바뀌어요 · 캔버스에서 다른 블록을 누르면 그 블록을 바꿔요 · Esc 끝내기'
      : E.inner ? '요소 선택 — 끌어서 옮기기 · 손잡이로 크기 · 오른쪽 Styles 로 세부 조절 · 두 번 눌러 글자 · Delete 숨기기 · Esc 상위 요소'
      : selGroup() ? '그룹 — 끌면 같이 옮겨져요 · 다시 누를 때마다 한 단계 안으로 · Ctrl+누르기는 바로 요소 · Esc 바깥 그룹 · 그룹끼리 Ctrl+G 로 또 묶기 · 풀기 Ctrl+Shift+G'
      : E.sel.length > 1 ? E.sel.length + '개 골랐어요 — Ctrl+G 로 그룹 묶기 · 정렬은 오른쪽 배치'
      : tableTarget() ? '글자 · 숫자는 두 번 눌러 바로 고쳐요 · 엑셀에서 표를 복사해 Ctrl+V 하면 ' + (tableTarget().t === 'chart' ? '차트' : WEMB2.comps.PASTE[tableTarget().kind]) + '이 한 번에 바뀌어요 · ⇄ 로 다른 디자인'
      : WEMB2.panels.aiEmpty() ? ''
      : !E.page.items.length ? '왼쪽 블록(＋)에서 원하는 블록을 골라 캔버스에 끌어 놓거나 클릭해서 추가하세요.'
      : devHint || '요소를 누르면 하나씩 골라져요 — Alt+누르기는 블록 통째로 · 바탕 화면 위를 끌면 여러 블록 고르기 · Ctrl+G 그룹';
    h.textContent = t; h.hidden = !t;
  }
  function bbox(list) {
    if (!list.length) return null;
    list = list.map(geoOf);
    const x = Math.min(...list.map((i) => i.x)), y = Math.min(...list.map((i) => i.y));
    return { x, y, w: Math.max(...list.map((i) => i.x + i.w)) - x, h: Math.max(...list.map((i) => i.y + i.h)) - y };
  }
  const place = (el, b) => { el.style.left = b.x + 'px'; el.style.top = b.y + 'px'; el.style.width = b.w + 'px'; el.style.height = b.h + 'px'; };
  const elBox = (el) => { const sr = els.stage.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: (r.left - sr.left) / scale, y: (r.top - sr.top) / scale, w: r.width / scale, h: r.height / scale }; };
  function itemName(it) {
    if (!it) return '';
    if (it.name) return it.name;
    if (it.t === 'stock') { const s = ST().get(it.ref); return s ? s.name : it.ref; }
    if (it.t === 'chart') return (it.chart && it.chart.title) || '차트';
    if (it.t === 'comp') return (it.data && it.data.title) || (WEMB2.comps && WEMB2.comps.NAME[it.kind]) || '부품';
    return { text: '텍스트', rect: '사각형', image: '그림' }[it.t] || it.t;
  }
  E.itemName = itemName;
  E.nodeName = (el) => (el ? el.getAttribute('data-name') || el.tagName.toLowerCase() : '');
  function drawSel() {
    if (!root) return;
    const scope = E.repScope;
    if (scope && (scope.page !== E.page.id || !E.sel.includes(scope.id) || scope.selectionNid !== (E.nid || null))) endReplace();
    drawSlots();
    const s = els.sel, ctb = els.ctb;
    let b = null, label = '', kind = '';
    if (E.inner) {
      const el = innerEl();
      if (el) { b = elBox(el); label = E.nodeName(el); kind = 'is-inner'; }
    } else {
      const list = selItems();
      b = bbox(list);
      if (b) {
        const g = selGroup();
        label = g ? groupName(g) + ' · ' + list.length + '개' : list.length > 1 ? list.length + '개 선택' : itemName(list[0]);
        kind = (list.length > 1 ? 'is-multi' : '') + (g ? ' is-group' : '') + (list.length === 1 && list[0].lock ? ' is-lock' : '');
        /* 글자가 많이 줄어든 블록 — 이름표에 글자 배율을 같이(app/js/fit.js WARN_K) */
        if (list.length === 1) { const kk = WEMB2.fit.textK(viewOf(list[0])); if (kk < WEMB2.fit.WARN_K) { label += ' · 글자 ' + Math.round(kk * 100) + '%'; kind += ' is-small'; } }
      }
    }
    hint();
    if (!b) { s.hidden = true; ctb.hidden = true; closeMore(); return; }
    place(s, b);
    s.className = 'gs-sel ' + kind;
    s.querySelector('.gs-badge').textContent = label;
    s.hidden = false;
    /* 부품 도구 막대 — 선택 상자 오른쪽 위, 화면에서 늘 같은 크기 */
    ctb.hidden = false;
    ctb.classList.toggle('node', !!E.inner);
    const ic = iconTarget();
    ctb.classList.toggle('icon', !!ic);
    ctb.querySelector('[data-c="icon"]').classList.toggle('on', E.repScope?.kind === 'icon');
    ctb.classList.toggle('multi', !E.inner && selItems().length > 1);
    ctb.style.left = b.x + b.w + 'px';
    ctb.style.top = (b.y < 40 / scale ? b.y + b.h : b.y) + 'px';
    ctb.classList.toggle('below', b.y < 40 / scale);
  }
  E.drawSel = drawSel;

  /* ── 항목 만들기 ── */
  function canvasPalette(old) {
    const screen = E.items.findLast((it) => it.t === 'stock' && it.lock && !it.hide && ST().get(it.ref)?.cat === 'screen');
    const lib = (screen && ST().get(screen.ref).lib) || E.page.brief?.lib || E.items.find((it) => it.kit)?.kit || old?.paletteLib || (old?.t === 'stock' && ST().get(old.ref)?.lib);
    const theme = (screen ? screen.theme : old?.theme) || E.P.theme;
    return lib ? { lib, theme } : null;
  }
  function matchPalette(it, target) {
    if (!target) return;
    it.paletteLib = target.lib;
    if (target.theme !== E.P.theme) it.theme = target.theme;
    else delete it.theme;
  }
  function addStock(id, at, dropSlot) {
    const s = ST().get(id);
    if (!s) return;
    if (s.cat === 'screen') {
      if (E.items.length && !at) addPage(s.name.split(/\s+[—-]\s+/).pop(), true);
      const it = { id: WEMB2.store.uid('it'), t: 'stock', ref: id, x: 0, y: 0, w: 1920, h: 1080, nw: 1920, nh: 1080, lock: true, edits: {} };
      if (themeFor(s)) it.theme = themeFor(s);
      if (at && E.dev === 'desktop') { it.x = Math.round(clamp(at.x - 960, 0, Math.max(0, E.BW - 1920))); it.y = Math.round(clamp(at.y - 540, 0, Math.max(0, E.BH - 1080))); }
      E.items.unshift(it);
      if (/^(새 화면|화면 \d+)$/.test(E.page.name)) E.page.name = s.name.split(/\s+[—-]\s+/).pop();
      E.sel = [it.id];
      draw(); commit();
      return;
    }
    let w = s.w, h = s.h;
    const k = Math.min(1, (E.BW * 0.9) / w, (E.BH * 0.9) / h);
    w = Math.round(w * k); h = Math.round(h * k);
    const c = (E.dev === 'desktop' && at) || { x: E.BW / 2 + (E.items.length % 6) * 16, y: E.BH / 2 + (E.items.length % 6) * 16 };
    const it = { id: WEMB2.store.uid('it'), t: 'stock', ref: id, x: Math.round(clamp(c.x - w / 2, 0, E.BW - Math.min(w, E.BW))), y: Math.round(clamp(c.y - h / 2, 0, E.BH - Math.min(h, E.BH))), w, h, nw: s.w, nh: s.h, edits: {} };
    if (themeFor(s)) it.theme = themeFor(s);
    matchPalette(it, canvasPalette());
    /* 아이콘 · 분자처럼 패널 크기로 늘리지 않는 자산은 레이아웃에서도 원래 비율을 쓴다. */
    const view = (E.view && E.view.items) || E.items;
    const slot = dropSlot || (at && E.dev === 'desktop' && E.page.layout && !dropRole(id) && LY().slotAt(E.page.layout, E.W, E.H, at.x, at.y, false, view));
    if (dropSlot) seatDrop(it, dropSlot, at);
    else if (slot) { it.slot = slot.id; it.so = LY().orderAt(view, slot.id, at.y); }
    E.items.push(it);
    if (slot) LY().renumber(E.items);
    E.sel = [it.id]; E.inner = null;
    draw(); commit();
  }
  function mkBasic(kind, theme = E.P.theme) {
    const lt = theme === 'light';
    if (kind === 'text') return { t: 'text', text: '텍스트를 입력하세요', w: 520, h: 64, style: { size: 40, weight: 700, color: lt ? '#1b1f2a' : '#ffffff', align: 'left' } };
    if (kind === 'rect') return { t: 'rect', w: 480, h: 280, style: { fill: lt ? 'rgba(20,30,60,.06)' : 'rgba(255,255,255,.06)', radius: 12, stroke: 1, strokeColor: lt ? '#d5dae5' : '#2c3040' } };
    if (kind === 'chart') return { t: 'chart', w: 640, h: 360, chart: WEMB2.charts.sample('bar', '새 차트') };
  }
  function addBasic(kind, at, dropSlot) {
    const c = (E.dev === 'desktop' && at) || { x: E.BW / 2, y: E.BH / 2 };
    const target = canvasPalette();
    const it = mkBasic(kind, target?.theme);
    if (!it) return pickImage(c);
    matchPalette(it, target);
    Object.assign(it, { id: WEMB2.store.uid('it'), x: Math.round(clamp(c.x - it.w / 2, 0, E.BW - it.w)), y: Math.round(clamp(c.y - it.h / 2, 0, E.BH - it.h)) });
    if (dropSlot) seatDrop(it, dropSlot, at);
    E.items.push(it);
    if (dropSlot) LY().renumber(E.items);
    E.sel = [it.id]; E.inner = null;
    draw(); commit();
  }
  function addImageSrc(src, iw, ih, at) {
    let w = iw, h = ih;
    const f = Math.min(1, (E.BW * 0.6) / w, (E.BH * 0.6) / h);
    w = Math.round(w * f); h = Math.round(h * f);
    const c = (E.dev === 'desktop' && at) || { x: E.BW / 2, y: E.BH / 2 };
    const it = { id: WEMB2.store.uid('it'), t: 'image', src, x: Math.round(clamp(c.x - w / 2, 0, E.BW - w)), y: Math.round(clamp(c.y - h / 2, 0, E.BH - h)), w, h };
    E.items.push(it);
    E.sel = [it.id]; E.inner = null;
    draw(); commit();
  }
  function pickImage(c) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => { if (inp.files[0]) readImage(inp.files[0]).then((r) => { addAsset(r); addImageSrc(r.src, r.w, r.h, c); }); };
    inp.click();
  }
  /* 그림 — 저장 공간을 아끼려 긴 변 1920 이하로 줄여 data URL 로 */
  function readImage(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = rej;
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, 1920 / Math.max(img.width, img.height));
          let src = fr.result;
          if (k < 1 || file.size > 600000) {
            const cv = document.createElement('canvas');
            cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            src = cv.toDataURL(/png|svg/.test(file.type) ? 'image/png' : 'image/jpeg', 0.86);
          }
          res({ src, w: Math.round(img.width * k), h: Math.round(img.height * k), name: file.name });
        };
        img.onerror = rej;
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function addAsset(r) {
    E.P.assets = (E.P.assets || []).filter((a) => a.src !== r.src);
    E.P.assets.unshift({ id: WEMB2.store.uid('as'), name: r.name || '그림', src: r.src, w: r.w, h: r.h });
  }
  Object.assign(E, { addStock, addBasic, addImageSrc, readImage, addAsset, pickImage });

  /* ── 화면 틀 · 기본 부품(app/js/layout.js · app/js/comps.js) ──
     틀을 고르면 page.layout 이 생기고 칸(헤더 · 왼쪽 메뉴 · 열 · 하단)이 판 위에 점선으로 보인다.
     부품을 칸에 놓으면 it.slot 이 붙고 자리 · 크기는 틀이 정한다(열 경계를 끌거나 와이드로 바꾸면 따라 흐른다) */
  const LY = () => WEMB2.layout;
  /* 칸에 들어가는 항목 — 기본 부품 · 차트 · 사각형 · 템플릿 블록(잠긴 바탕 화면 제외) */
  const slottable = (it) => !!it && (it.t === 'comp' || it.t === 'chart' || it.t === 'rect' || (it.t === 'stock' && !it.lock));
  const sceneLike = (it) => !!it && (it.slot === 'scene' || it.kind === 'scene' || it.fit === 'cover');
  const isDT = () => !!(E.page && E.page.layout && E.page.layout.dt);
  const realCols = (S) => S.filter((s) => LY().isCol(s.id) && !s.hollow);
  function seatDrop(it, slot, at) {
    const F = WEMB2.fit;
    const natural = F.natOf(it);
    if (it.t === 'stock') F.swapSize(it, slot, { keepBox: true });
    it.slotSizing = { ...LY().sizingOf(it), natural, fill: true };
    it.slot = slot.id;
    it.so = LY().orderAt((E.view && E.view.items) || E.items, slot.id, at.y, null, at.x);
  }
  function defaultSlot(kind) {
    const L = E.page.layout;
    const S = LY().slots(L, E.W, E.H);
    const has = (id) => S.find((s) => s.id === id);
    if (kind === 'scene') return has('scene') || null;
    if (kind === 'header' && has('header')) return has('header');
    if (kind === 'nav' && has('side')) return has('side');
    const cols = realCols(S);
    if (!cols.length) return null;
    const load = (s) => E.items.filter((i) => i.slot === s.id && !i.hide).reduce((a, i) => a + Math.max(0.1, +i.fh || 1), 0);
    return cols.reduce((a, b) => (load(b) < load(a) ? b : a));
  }
  /* 기본 부품 하나 — DT 틀에서는 장면 위에 뜨는 유리 패널(skin 'glass') */
  function mkComp(kind, slot) {
    const C = WEMB2.comps, sz = C.SIZE[kind] || [620, 300];
    const it = { id: WEMB2.store.uid('it'), t: 'comp', kind, data: C.sample(kind), x: 0, y: 0, w: sz[0], h: sz[1], nw: sz[0], nh: sz[1] };
    if (isDT() && kind !== 'scene') it.skin = 'glass';
    if (slot) { it.slot = slot; it.so = 999; }
    return it;
  }
  function addComp(kind, at, dropSlot) {
    const C = WEMB2.comps;
    if (!C.NAME[kind]) return;
    const it = mkComp(kind);
    matchPalette(it, canvasPalette());
    const slot = E.page.layout && (kind === 'scene' || !at) && defaultSlot(kind);
    if (dropSlot) seatDrop(it, dropSlot, at);
    else if (slot) {
      it.slot = slot.id;
      it.so = 999;
    } else {
      const c = (E.dev === 'desktop' && at) || { x: E.BW / 2 + (E.items.length % 6) * 16, y: E.BH / 2 + (E.items.length % 6) * 16 };
      it.w = Math.min(it.w, E.BW); it.h = Math.min(it.h, E.BH);
      it.x = Math.round(clamp(c.x - it.w / 2, 0, E.BW - it.w)); it.y = Math.round(clamp(c.y - it.h / 2, 0, E.BH - it.h));
      if (kind === 'header') { it.x = 0; it.y = 0; it.w = E.BW; }
    }
    if (kind === 'scene') E.items.unshift(it); else E.items.push(it);   /* 장면은 맨 뒤(바탕) */
    LY().renumber(E.items);
    E.sel = [it.id]; E.inner = null; E.nid = null;
    draw(); commit();
    return it;
  }
  /* 풀어 깐 템플릿 화면(applyTemplate) 에 틀을 고르면 — 블록을 새 틀 칸에 다시 앉힌다(처리했으면 true).
     자리는 늘 템플릿에서 잰 원래 상자(it.o) 기준이라 틀을 몇 번 바꿔도 흩어지지 않는다.
     - 바탕(잠긴 템플릿 화면)은 DT 틀이면 3D 장면 칸, 2D 틀이면 칸 없는 맨 뒤 바탕
     - 헤더 블록 → 헤더 칸, 메뉴 → 왼쪽 메뉴 칸(틀에 있으면)
     - 아래쪽 넓은 블록(이벤트 표 …) → 하단 칸. 하단 칸이 없고 받을 만큼 넓은 열도 없으면 틀에 하단을 붙인다
     - 나머지 → 틀의 열(col) 칸. 원래 세로줄끼리 묶어 왼쪽 → 오른쪽 순서를 지킨 채 열마다 고르게 나눠 담는다(colSplit)
     칸 안 크기 · 위치는 layout.flowPage(흐름 배치) */
  const tplBgOf = () => E.items.find((i) => i.t === 'stock' && i.lock && /^scr:/.test(i.ref) && i.edits && i.edits.hide && i.edits.hide.length);
  const isHeaderBlock = (i) => /^hdr:/.test(i.ref || '') || (i.t === 'comp' && i.kind === 'header') || i.pk === 'header';
  /* 칸 블록 — 블록 통째로 바꾸는 자리(헤더 · 왼쪽 메뉴). 왼쪽 메뉴는 패널 디자인이 없는 것만(있으면 판 누르기 = 패널 디자인 그대로) */
  const slotKind = (i, panel) => isHeaderBlock(i) || i.slot === 'header' ? 'header'
    : !panel && (i.pk === 'nav' || i.slot === 'side' || (i.t === 'comp' && i.kind === 'nav')) ? 'nav' : null;
  const oBox = (i) => i.o || [i.x, i.y, i.w, i.h];
  const isWideBottom = (i) => { const o = oBox(i); return o[2] >= 860 && o[1] + o[3] / 2 > 600; };
  /* 배치 규칙 판(FV) — 열 채우기 · KPI 줄 · 숨김 규칙이 바뀌면 올린다. 옛 판으로 앉힌 페이지는 열 때 다시 앉힌다(relayOld) */
  const FV = 3;
  function relayOld() {
    const L = E.page && E.page.layout;
    if (!L || !L.flow || L.fv === FV || !tplBgOf()) return false;
    tplFrame(false);
    return true;
  }
  function tplFrame(fresh) {
    const bg = tplBgOf();
    if (!bg) return false;
    const L = E.page.layout;
    L.flow = 1;
    L.fv = FV;
    /* 열 배율 기준(L.c0) — 틀을 처음 앉힐 때의 열 비율. 이 뒤로 열 경계를 끌거나 열 비율을 바꾸면 그 열 안 내용이 비율만큼 커지고 작아진다(layout.flowPage) */
    if (fresh || !L.c0 || L.c0.length !== (L.cols || [1]).length) L.c0 = (L.cols || [1]).slice();
    /* 지난 틀에서 자리가 모자라 숨겼던 블록(fhide)은 되살리고 다시 잰다 */
    E.page.items.forEach((i) => { if (i.fhide) { delete i.fhide; delete i.hide; } delete i.krow; if (fresh) { delete i.fh; delete i.mh; } });
    const blocks = E.items.filter((i) => i !== bg && !i.hide && !(i.t === 'comp' && (i.kind === 'scene' || (i.kind === 'nav' && i.slot === 'side'))));
    /* 헤더 칸 높이 = 템플릿 헤더의 원래 높이(위 여백 포함) — 열이 헤더 바로 아래에서 시작한다 */
    const hb = blocks.find(isHeaderBlock);
    if (fresh && hb && L.header) { const o = oBox(hb); L.header = Math.round(o[2] >= E.BW - 40 ? o[3] : o[1] + o[3]); }
    let S = LY().slots(L, E.BW, E.BH);
    /* 아래쪽 넓은 블록을 받을 곳 — 하단 칸이 없고 열도 좁으면 틀에 하단을 붙인다 */
    const wides = blocks.filter((i) => !isHeaderBlock(i) && isWideBottom(i));
    if (fresh && wides.length && !L.footer) {
      const widest = Math.max(0, ...realCols(S).map((c) => c.w));
      if (widest < Math.max(...wides.map((i) => oBox(i)[2])) * 0.6) { L.footer = Math.round(Math.min(260, Math.max(...wides.map((i) => oBox(i)[3])))); S = LY().slots(L, E.BW, E.BH); }
    }
    const has = (id) => S.some((x) => x.id === id && !x.hollow);
    if (has('scene')) { bg.slot = 'scene'; bg.so = 0; bg.fit = 'cover'; }
    else { delete bg.slot; delete bg.so; delete bg.fit; Object.assign(bg, { x: 0, y: 0, w: E.BW, h: E.BH }); }
    /* 예전 틀이 넣은 장면 자리 · 메뉴 부품은 정리(바탕 · 잘라 온 메뉴가 맡는다) */
    E.page.items = E.page.items.filter((i) => !(i.t === 'comp' && i.kind === 'scene') && !(i.t === 'comp' && i.kind === 'nav' && i.slot === 'side' && (!has('side') || blocks.some((b) => b.pk === 'nav'))));
    const all = S.filter((x) => LY().isCol(x.id));
    const cols = all.filter((x) => !x.hollow);
    const gap = +L.gap || 0;
    const toCols = [];
    const strip = new Set();
    {
      const small = blocks.filter((i) => !isHeaderBlock(i) && !i.pk && oBox(i)[3] <= 170 && oBox(i)[3] >= 60);
      small.forEach((i) => {
        const row = small.filter((j) => Math.abs(oBox(j)[1] - oBox(i)[1]) < 10);
        const span = Math.max(...row.map((j) => oBox(j)[0] + oBox(j)[2])) - Math.min(...row.map((j) => oBox(j)[0]));
        if (row.length >= 3 && span >= 900) row.forEach((j) => strip.add(j));
      });
    }
    /* 비운 열(3D 장면)이 있는 틀은 열 전체를 가로지르는 띠를 못 둔다 → KPI 카드를 원래 가로 위치로 가까운 열에 나눠 그 열 맨 위 한 줄로 */
    const hollowFrame = all.some((x) => x.hollow);
    const krowH = {};
    if (hollowFrame && strip.size && cols.length) {
      const x0 = all[0].x, x1 = all[all.length - 1].x + all[all.length - 1].w;
      [...strip].sort((p, q) => oBox(p)[0] - oBox(q)[0]).forEach((i) => {
        const o = oBox(i), px = x0 + ((o[0] + o[2] / 2) / 1920) * (x1 - x0);
        const c = cols.reduce((p, q) => (Math.abs(q.x + q.w / 2 - px) < Math.abs(p.x + p.w / 2 - px) ? q : p));
        i.slot = c.id; i.krow = 1; i.so = -10000 + o[0];
        krowH[c.id] = krowH[c.id] || [];
        krowH[c.id].push(o);
      });
      strip.clear();
    }
    blocks.sort((p, q) => oBox(p)[1] - oBox(q)[1] || oBox(p)[0] - oBox(q)[0]).forEach((i, n) => {
      const o = oBox(i);
      if (i.krow) return;
      i.so = n;
      if (strip.has(i)) { i.slot = 'strip'; i.so = o[0]; return; }
      if (isHeaderBlock(i) && has('header')) { i.slot = 'header'; return; }
      if (i.pk === 'nav' && has('side')) { i.slot = 'side'; return; }
      if (isWideBottom(i) && has('footer')) { i.slot = 'footer'; return; }
      if (!cols.length) { delete i.slot; delete i.so; return; }
      toCols.push(i);
    });
    /* 하단 칸이 비면 템플릿 맨 아래 줄(바닥에 닿는 낮은 패널 2개 이상)을 하단으로 — 빈 하단 칸이 남지 않게 */
    if (has('footer') && !blocks.some((i) => i.slot === 'footer')) {
      const maxB = Math.max(0, ...toCols.map((i) => oBox(i)[1] + oBox(i)[3]));
      const row = toCols.filter((i) => oBox(i)[1] + oBox(i)[3] >= maxB - 10 && oBox(i)[3] <= 320);
      if (row.length >= 2) row.forEach((i) => { i.slot = 'footer'; i.so = oBox(i)[0]; toCols.splice(toCols.indexOf(i), 1); });
    }
    /* 열 높이에서 위 띠 · KPI 줄이 먹는 몫(원래 크기 기준) */
    const stripCut = strip.size ? Math.max(...[...strip].map((i) => oBox(i)[3])) + gap : 0;
    const extra = {};
    cols.forEach((c) => {
      const os = krowH[c.id];
      if (!os) { extra[c.id] = stripCut; return; }
      const per = Math.max(1, Math.floor((c.w + gap) / (KROW_MIN + gap))), rows = Math.ceil(os.length / per);
      extra[c.id] = rows * (Math.max(...os.map((o) => o[3])) * KMIN + gap);
    });
    const hid = colSplit(toCols, cols, gap, extra);
    if (fresh && hid) WEMB2.toast('자리가 모자라 블록 ' + hid + '개는 숨겼어요 — 넓은 틀을 고르면 다시 나와요(레이어에서 켤 수도 있어요)');
    return true;
  }
  /* 열 칸에 나눠 담기 — 틀의 열(col) 하나 = 자리 하나. 블록은 열 폭을 꽉 채우고 위 → 아래로 쌓여 열 높이를 채운다(layout.flowPage).
     1) 원래 세로줄 묶기: 원래 상자가 가로로 절반 넘게 겹치면 같은 줄, 줄은 왼쪽 → 오른쪽, 줄 안은 위 → 아래
     2) 작은 막대(메뉴 버튼 · 도구 모음, 높이 110 미만)는 같은 줄 바로 다음 블록에 붙여 한 덩이로(혼자 열을 차지하지 않게)
     3) 그 순서를 끊지 않고 열 수만큼 나눈다 — 열마다 '쌓인 원래 높이 ÷ 열 높이'의 최댓값이 가장 작게, 원래 줄을 쪼개면 조금 손해 */
  /* 글자 배율 하한 — 이보다 작아져야 들어가면 그 열의 뒤쪽 블록을 숨긴다(찌그러뜨리거나 깨알 글자로 우겨넣지 않음) */
  const KMIN = 0.7, KROW_MIN = 180;
  function colSplit(list, cols, gap, extra) {
    extra = extra || {};
    if (!list.length || !cols.length) return 0;
    const ob = list.map((i) => ({ i, o: oBox(i) }));
    ob.sort((p, q) => (p.o[0] + p.o[2] / 2) - (q.o[0] + q.o[2] / 2));
    const lanes = [];
    ob.forEach((b) => {
      const ln = lanes.find((l) => { const ov = Math.min(l.x1, b.o[0] + b.o[2]) - Math.max(l.x0, b.o[0]); return ov > Math.min(l.x1 - l.x0, b.o[2]) * 0.5; });
      if (ln) { ln.m.push(b); ln.x0 = Math.min(ln.x0, b.o[0]); ln.x1 = Math.max(ln.x1, b.o[0] + b.o[2]); }
      else lanes.push({ x0: b.o[0], x1: b.o[0] + b.o[2], m: [b] });
    });
    lanes.sort((p, q) => p.x0 - q.x0);
    /* 덩이(unit) — 줄 번호를 달고, 작은 막대는 다음 블록에 붙인다 */
    const units = [];
    lanes.forEach((ln, li) => {
      ln.m.sort((p, q) => p.o[1] - q.o[1] || p.o[0] - q.o[0]);
      let carry = [];
      ln.m.forEach((b) => {
        carry.push(b);
        if (b.o[3] >= 110) { units.push({ li, m: carry, h: carry.reduce((s, c) => s + c.o[3], 0) + gap * (carry.length - 1) }); carry = []; }
      });
      if (carry.length) {
        const h = carry.reduce((s, c) => s + c.o[3], 0) + gap * (carry.length - 1);
        if (units.length && units[units.length - 1].li === li) { const u = units[units.length - 1]; u.m = u.m.concat(carry); u.h += gap + h; }
        else units.push({ li, m: carry, h });
      }
    });
    const n = units.length, C = Math.min(cols.length, n);
    /* 열에 담긴 덩이가 넘치면 — 맨 뒤 덩이부터 숨긴다(첫 덩이는 남김). 들어가는 조건(실제 px):
       KMIN × 원래 높이 합 + 사이 간격 + 위 띠 · KPI 줄 몫(extra) ≤ 열 높이. 숨긴 블록 수를 돌려준다 */
    let hidN = 0;
    const trim = (us, col) => {
      const need = () => KMIN * us.reduce((s, u) => s + u.h, 0) + gap * (us.length - 1) + (extra[col.id] || 0);
      while (us.length > 1 && need() > col.h + 0.5) {
        const u = us.pop();
        u.m.forEach((x) => { x.i.hide = 1; x.i.fhide = 1; delete x.i.slot; hidN++; });
      }
    };
    /* 덩이가 열보다 적으면 — 덩이마다 원래 가로 위치에 가장 가까운 열(왼쪽 → 오른쪽 순서 유지, 열 하나에 하나) */
    if (n < cols.length) {
      const x0 = cols[0].x, x1 = cols[cols.length - 1].x + cols[cols.length - 1].w;
      let last = -1;
      units.forEach((u, t) => {
        const cx = u.m.reduce((s, b) => s + b.o[0] + b.o[2] / 2, 0) / u.m.length, px = x0 + (cx / 1920) * (x1 - x0);
        let k = cols.reduce((bi, c, ci) => (Math.abs(c.x + c.w / 2 - px) < Math.abs(cols[bi].x + cols[bi].w / 2 - px) ? ci : bi), 0);
        k = Math.min(Math.max(k, last + 1), cols.length - (n - t));
        last = k;
        u.m.forEach((b, so) => { b.i.slot = cols[k].id; b.i.so = so; });
        trim([u], cols[k]);
      });
      return hidN;
    }
    /* 나누기(DP) — cost(a..b, 열 c) = 쌓인 높이 ÷ 열 높이 (+ 줄을 쪼개면 0.12) */
    const cost = (a, b, c) => {
      let h = 0; for (let t = a; t <= b; t++) h += units[t].h;
      h += gap * (b - a);
      const brk = (a > 0 && units[a - 1].li === units[a].li ? 0.12 : 0) + (b < n - 1 && units[b + 1].li === units[b].li ? 0.12 : 0);
      return (h + (extra[cols[c].id] || 0)) / Math.max(1, cols[c].h) + brk;
    };
    /* 열이 덩이보다 많으면 가운데 쪽 열부터 비우지 않고 — 넓은 열 순으로 C 개를 고른다(왼쪽 → 오른쪽 순서는 유지) */
    const use = cols.map((c, k) => ({ c, k })).sort((p, q) => q.c.w - p.c.w).slice(0, C).sort((p, q) => p.k - q.k).map((x) => x.c);
    const best = [], from = [];
    for (let c = 0; c < C; c++) { best.push(new Array(n).fill(Infinity)); from.push(new Array(n).fill(-1)); }
    for (let b = 0; b < n; b++) best[0][b] = cost(0, b, cols.indexOf(use[0]));
    for (let c = 1; c < C; c++) {
      const ci = cols.indexOf(use[c]);
      for (let b = c; b < n; b++) for (let a = c; a <= b; a++) {
        const v = Math.max(best[c - 1][a - 1], cost(a, b, ci));
        if (v < best[c][b] - 1e-9) { best[c][b] = v; from[c][b] = a; }
      }
    }
    let b = n - 1;
    for (let c = C - 1; c >= 0; c--) {
      const a = c === 0 ? 0 : from[c][b];
      const us = units.slice(a, b + 1);
      trim(us, use[c]);
      let so = 0;
      us.forEach((u) => u.m.forEach((x) => { x.i.slot = use[c].id; x.i.so = so++; }));
      b = a - 1;
    }
    return hidN;
  }
  /* 틀 고르기 — 'none' 은 틀 걷기(칸에 있던 부품은 지금 자리에 그대로 남는다).
     빈 화면이거나 fill 이면 칸마다 기본 부품(layout.FILL)을 채워 바로 완성된 시안 꼴이 된다 — 그다음 블록을 하나씩 눌러 ⇄ 교체로 쌓아 둔 자산을 넣는다 */
  function applyFrame(key, opts) {
    const pr = LY().PRESETS.find((p) => p.key === key);
    if (!pr) {
      if (!E.page.layout) return;
      delete E.page.layout;
      E.items.forEach((i) => { delete i.slot; delete i.so; delete i.fh; delete i.mh; delete i.slotSizing; });
      draw(); commit(); WEMB2.toast('화면 틀을 없앴어요 — 블록은 지금 자리에 그대로 있어요');
      return;
    }
    const fill = (opts && (opts.fill || opts.kinds)) || !E.items.length;
    const wasDT = isDT();
    E.items.forEach((i) => { delete i.slotSizing; });
    E.page.layout = Object.assign(LY().clone(pr.layout), (opts && opts.patch) || {}, { key: pr.key, name: pr.name });
    E.page.layout.c0 = (E.page.layout.cols || [1]).slice();
    const S = LY().slots(E.page.layout, E.BW, E.BH);
    const ids = S.filter((s) => !s.hollow).map((s) => s.id);
    const cols = realCols(S).map((s) => s.id);
    const lastCol = cols[cols.length - 1] || 'c0';
    if (!tplFrame(true)) E.items.forEach((i) => { if (i.slot && !ids.includes(i.slot)) { i.slot = i.slot === 'scene' ? null : LY().isCol(i.slot) || i.slot === 'footer' ? lastCol : cols[0]; if (!i.slot) delete i.slot; i.so = 999; } });
    /* DT ↔ 2D 로 바꾸면 패널 겉모양(유리 · 판)도 따라 바꾼다 */
    if (wasDT !== !!pr.layout.dt) E.items.forEach((i) => { if (i.t === 'comp' && i.kind !== 'scene') { if (pr.layout.dt) i.skin = 'glass'; else delete i.skin; } });
    const empty = (id) => ids.includes(id) && !E.items.some((i) => i.slot === id && !i.hide);
    const put = (kind, slot) => { const it = mkComp(kind, slot); if (kind === 'scene') E.items.unshift(it); else E.items.push(it); };
    if (empty('scene')) put('scene', 'scene');
    if (empty('header')) put('header', 'header');
    if (empty('side')) put('nav', 'side');
    /* 칸마다 넣을 부품 — 질문지(brief.plan)가 정한 것(opts.kinds), 없으면 틀의 기본(FILL) */
    if (fill) Object.entries((opts && opts.kinds) || LY().FILL[pr.key] || {}).forEach(([slot, kinds]) => { if (slot !== 'scene' && empty(slot)) kinds.forEach((k) => put(k, slot)); });
    LY().renumber(E.items);
    E.sel = []; E.inner = null; E.nid = null;
    draw(); commit();
    if (!(opts && opts.quiet)) WEMB2.toast(fill ? pr.name + ' — 블록을 누르고 ⇄ 로 다른 디자인을 넣어 보세요' : '화면 틀: ' + pr.name + ' — 왼쪽 블록을 칸에 끌어 놓으세요');
  }
  /* 틀 숫자 고치기(헤더 높이 · 간격 · 열 비율 …) — 열 수가 줄면 사라진 열의 부품을 마지막 열로 */
  function setFrame(patch, live) {
    if (!E.page.layout) return;
    Object.assign(E.page.layout, patch);
    /* 열 수가 바뀌면 열 배율 기준(c0)도 새 열로 */
    if (E.page.layout.cols && !(E.page.layout.c0 && E.page.layout.c0.length === E.page.layout.cols.length)) E.page.layout.c0 = E.page.layout.cols.slice();
    const L = E.page.layout;
    if (L.hollow) L.hollow = L.hollow.filter((i) => i < (L.cols || [1]).length);
    const S = LY().slots(L, E.BW, E.BH);
    const ids = S.filter((s) => !s.hollow).map((s) => s.id);
    const cols = realCols(S).map((s) => s.id);
    if (!(L.flow && tplFrame(false))) E.items.forEach((i) => { if (i.slot && !ids.includes(i.slot)) { i.slot = cols[cols.length - 1] || 'c0'; i.so = 999; } });
    LY().renumber(E.items);
    draw(); if (!live) commit();
  }
  /* 열 배율 되돌리기 — 'width': 열 너비를 틀을 앉힐 때로(안 내용도 100%), 'base': 지금 열 너비를 새 기준으로(안 내용만 100%) */
  function colReset(mode) {
    const L = E.page.layout;
    if (!L || !L.cols) return;
    if (mode === 'width' && L.c0 && L.c0.length === L.cols.length) L.cols = L.c0.slice();
    else L.c0 = L.cols.slice();
    draw(); commit(); notify('geom');
    WEMB2.toast(mode === 'width' ? '열 너비를 처음대로 되돌렸어요' : '지금 열 크기를 기본(글자 100%)으로 정했어요');
  }
  Object.assign(E, { addComp, applyFrame, setFrame, slottable, colReset });
  /* 선택 · 배치 중에만 보이는 가이드와, 열 너비를 바꾸는 손잡이 */
  let placementDrag = null;
  function drawSlots() {
    const host = els.slots;
    if (!host || !E.P) return;
    const L = E.page.layout;
    const view = (E.view && E.view.items) || E.items;
    const S = LY().slots(L, E.W, E.H, view);
    const cols = S.filter((s) => LY().isCol(s.id));
    const slots = S.filter((s) => !s.bg && !s.hollow && s.w > 0 && s.h > 0);
    const outline = (box, attr, active = false) => `<div class="gs-slot${active ? ' hot' : ''}" ${attr} style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px"></div>`;
    let guides = '';
    if (!E.pinMode && placementDrag?.mode === 'library') {
      const { ref, at } = placementDrag;
      const role = dropRole(ref);
      if (role && L) {
        guides = slots.filter((s) => slotRole(s.id) === role).map((s) => outline(s, `data-slot="${s.id}"`)).join('');
      } else if (role) {
        const distance = (it) => Math.hypot(Math.max(it.x - at.x, at.x - it.x - it.w, 0), Math.max(it.y - at.y, at.y - it.y - it.h, 0));
        guides = view.filter((it) => !it.lock && hasPlacement(it) && placementRole(it) === role)
          .sort((a, b) => distance(a) - distance(b)).slice(0, 3)
          .map((it) => outline(it, `data-item="${esc(it.id)}"`)).join('');
      }
    } else if (!E.pinMode && placementDrag?.mode === 'move') {
      const slot = slots.find((s) => s.id === placementDrag.slot);
      if (slot) guides = outline(slot, `data-slot="${slot.id}"`, true);
    } else if (!E.pinMode) {
      const list = selItems().filter((it) => alignmentBlock(geoOf(it)));
      const id = list[0]?.slot;
      const slot = id && list.every((it) => it.slot === id) && slots.find((s) => s.id === id);
      if (slot) guides = outline(slot, `data-slot="${slot.id}"`);
      else if (list.length) guides = selectionGuides(bbox(list), alignmentPeers(list));
    }

    const sum = (L?.cols || [1]).reduce((a, b) => a + (+b || 1), 0);
    const dividers = E.pinMode || placementDrag ? '' : cols.slice(0, -1).map((s, i) => `<div class="gs-coldiv" data-col="${i}" style="left:${s.x + s.w + (+L.gap || 0) / 2}px;top:${s.y}px;height:${Math.max(s.h, cols[i + 1].h)}px" title="끌어서 열 너비 바꾸기"><i>${Math.round(((+L.cols[i] || 1) / sum) * 100)}% | ${Math.round(((+L.cols[i + 1] || 1) / sum) * 100)}%</i></div>`).join('');
    const markup = guides + dividers;
    if (markup !== host.__markup) { host.innerHTML = markup; host.__markup = markup; }
    host.hidden = !markup;
  }
  E.drawSlots = drawSlots;
  function startColDrag(e, i) {
    e.preventDefault(); e.stopPropagation();
    const L = E.page.layout;
    if (!(L.c0 && L.c0.length === L.cols.length)) L.c0 = L.cols.slice();
    const S = LY().slots(L, E.W, E.H).filter((s) => LY().isCol(s.id));
    const a = S[i], b = S[i + 1];
    const both = a.w + b.w, pair = (+L.cols[i] || 1) + (+L.cols[i + 1] || 1);
    const gap = +L.gap || 0;
    const div = els.slots.querySelector('[data-col="' + i + '"]');
    if (div) div.classList.add('on');
    const move = (ev) => {
      const p = toStage(ev);
      const wa = clamp(p.x - a.x - gap / 2, 120, both - 120);
      const cols = L.cols.slice();
      cols[i] = Math.round((pair * wa / both) * 100) / 100;
      cols[i + 1] = Math.round((pair - cols[i]) * 100) / 100;
      L.cols = cols;
      syncBoard(); drawSel();
      const d = els.slots.querySelector('[data-col="' + i + '"]'); if (d) d.classList.add('on');
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); els.slots.querySelector('.gs-coldiv.on')?.classList.remove('on'); commit(); notify('geom'); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  /* 칸 사이 옮기기 — 놓은 자리(중심)가 든 칸 · 순서로. 칸 밖(DT 가운데 빈 곳 포함)이면 칸에서 빼 자유 배치(장면 위에 뜬 패널) */
  function reslot(list) {
    const L = E.page.layout;
    if (!L) return;
    const view = (E.view && E.view.items) || E.items;
    list.forEach((src) => {
      if (!slottable(src) || sceneLike(src)) return;
      const g = geoOf(src);
      const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
      const s = LY().slotAt(L, E.W, E.H, cx, cy, false, view);
      if (s) {
        if (src.slot !== s.id) delete src.slotSizing;
        src.slot = s.id;
        src.so = LY().orderAt(view, s.id, cy, geoOf(src));
        if (src.dev && src.dev[E.dev]) delete src.dev[E.dev].geo;
      } else if (src.slot) {
        if (E.dev === 'desktop') { src.x = Math.round(g.x); src.y = Math.round(g.y); src.w = Math.round(g.w); src.h = Math.round(g.h); }
        delete src.slot; delete src.so; delete src.fh; delete src.slotSizing;
      }
    });
    LY().renumber(E.items);
  }
  /* ── 블록 교체 — 캔버스에서 블록을 고르고 왼쪽(블록 패널의 교체 모드)에서 쌓아 둔 자산을 고르면 같은 자리 · 같은 칸에 바뀐다.
     교체 모드는 켜 둔 채로 다른 블록을 눌러 계속 바꿀 수 있다(Esc 로 끝). E.rep = 바꿀 항목 id */
  function startReplace(id) {
    const it = byId(id);
    if (!it) return;
    if (E.rep !== it.id) WEMB2.panels.resetReplace();
    E.repScope = null;
    E.rep = it.id; E.repDirty = true;
    if (E.sel.join() !== it.id || E.inner) { E.sel = [it.id]; E.inner = null; E.nid = null; }
    markInner(); drawSel(); hint(); notify('replace');
  }
  function endReplace() {
    if (!E.rep && !E.repScope && !E.repMode) return;
    E.rep = null; E.repScope = null; E.repMode = false; E.repDirty = true;
    WEMB2.panels.resetReplace();
    markInner(); hint(); notify('replace');
  }
  function openReplaceScope(kind, target, selectionNid) {
    const nid = target.nid || null, current = E.repScope;
    if (current?.kind === kind && current.id === target.it.id && current.nid === nid && current.page === E.page.id) { current.selectionNid = selectionNid; return; }
    E.rep = null;
    E.repScope = { kind, id: target.it.id, nid, selectionNid, page: E.page.id, role: target.role, family: target.family };
    /* 분자는 블록 교체처럼 고른 하나만이 기본('같은 종류 모두'로 넓힐 수 있다). 후보는 고른 자리의 비율 · 템플릿에 가까운 것부터 */
    if (kind === 'molecule') {
      Object.assign(E.repScope, { one: true, w: target.el ? target.el.offsetWidth : 0, h: target.el ? target.el.offsetHeight : 0,
        lib: (target.it.t === 'stock' && (ST().get(target.it.ref) || {}).lib) || target.it.paletteLib || '' });
    }
    E.repDirty = true;
    WEMB2.panels.resetReplace();
  }
  function scopeTargets() {
    const scope = E.repScope;
    if (!scope || scope.page !== E.page.id) return [];
    if (scope.kind === 'icon') {
      const it = byId(scope.id);
      if (!it) return [];
      if (scope.block) return [{ it }];
      const el = els.board.querySelector('.v2-item[data-id="' + it.id + '"] ' + R().sel(scope.nid));
      return el ? [{ it, nid: scope.nid, el }] : [];
    }
    return scope.kind === 'panel' ? WEMB2.panelSkin.entries(E) : WEMB2.molecules.content.targets(E, scope);
  }
  async function applyReplaceScope(sid) {
    const scope = E.repScope;
    if (!scope || scope.pending) return;
    const isCurrent = () => E.repScope === scope;
    scope.pending = true;
    try {
      const count = scope.kind === 'panel' ? await WEMB2.panelSkin.apply(E, sid, isCurrent) : await WEMB2.molecules.content.apply(E, scope, sid, isCurrent);
      if (count && isCurrent()) {
        E.repDirty = true;
        notify('replace');
        WEMB2.toast(scope.kind === 'panel' ? '패널 ' + count + '개의 디자인을 바꿨어요' : '콘텐츠 분자 ' + count + '개를 바꿨어요');
      }
    } catch (error) {
      console.error(error);
      if (isCurrent()) WEMB2.toast('후보를 불러오지 못했어요.', 'err');
    } finally { scope.pending = false; }
  }
  function replaceSelection(it = byId(E.inner) || selItems()[0]) {
    if (!it) return;
    const node = E.inner ? innerEl() : null;
    /* 블록 통째를 고른 채 ⇄ = 블록 교체(같은 자리 · 같은 크기로 다른 블록). 예전엔 패널 블록이면 패널 디자인만 열려 블록을 바꿀 수 없었다.
       패널 디자인은 패널 판 누르기 · Alt+클릭 · ⋮ '패널 디자인 바꾸기' */
    if (isIconBlock(it) && !node) { openIcons(); return; }
    if (!node) { startReplace(it.id); return; }
    /* 아이콘 원자 — 헤더 · 분자 안이어도 아이콘 후보(가장 작은 조각) */
    if (iconAtom(it, node)) return selectNodeOrItem(it, node, false, true);
    const mol = WEMB2.molecules.content.locate(E, it, node);
    const panel = WEMB2.panelSkin.selected(E, it, node);
    /* 헤더 · 왼쪽 메뉴 블록 안의 원자에서 ⇄ = 그 블록 교체 */
    if (slotKind(it, panel) && (!mol || mol.role === 'header')) { startReplace(it.id); return; }
    if (mol) return selectNodeOrItem(it, node, false, true);
    if (panel && panel.surface) return selectNodeOrItem(it, node, false, true);
    /* 원자(글자 · 아이콘 · 도형) — 예전엔 패널 디자인으로 넘어가 '패널만 바뀐다'는 지적을 받았다 */
    if (iconTarget()) return openIcons();
    WEMB2.toast('이 요소는 같은 종류 후보가 없어요 — 글자는 두 번 눌러 고치고, 패널 디자인은 ⋮ › 패널 전체 고르기에서 바꿔요');
  }
  function selectPanel(it = byId(E.inner) || selItems()[0], node = innerEl()) {
    const panel = WEMB2.panelSkin.selected(E, it, node);
    if (panel) selectNodeOrItem(it, panel.nid ? panel.el : null);
    else if (E.inner) exitInner();
  }
  /* opts.quiet — 알림 없이, opts.batch — 되돌리기 기록은 부른 쪽이 한 번에(질문지 · 디자인 맞추기) */
  function replaceWith(sid, opts) {
    opts = opts || {};
    const old = byId(opts.target || E.rep);
    if (!old) return;
    const target = !opts.batch && canvasPalette(old);
    let it;
    if (sid.indexOf('comp:') === 0) {
      const k = sid.slice(5);
      if (!WEMB2.comps.NAME[k]) return;
      it = mkComp(k);
    } else if (sid.startsWith('basic:')) {
      it = mkBasic(sid.slice(6), target?.theme);
      if (!it) return;
      it.id = WEMB2.store.uid('it');
    } else {
      const s = ST().get(sid);
      if (!s) return;
      it = { id: WEMB2.store.uid('it'), t: 'stock', ref: sid, x: 0, y: 0, w: s.w, h: s.h, nw: s.w, nh: s.h, edits: {} };
      if (themeFor(s)) it.theme = themeFor(s);
    }
    if (!sceneLike(old)) matchPalette(it, target);
    /* 교체는 늘 원래 블록의 자리 · 크기 그대로 — 디자인 · 내용만 바뀐다(사용자 지시).
       - 장면 칸 · 바탕 화면: 비율 지켜 꽉 채움(cover)
       - 그 밖의 블록: it.flex(다시 흐름)로 상자에 맞춘다. 짜임이 다시 흐르는 표준 패널은 그 크기로 다시 놓이고,
         고정 짜임 템플릿 패널(it.rw × rh = 원래 크기)은 뿌리(카드)만 상자 모양으로 맞추고 내용은 잘리지 않는 배율로(render.sync)
       - 흐름 배치(L.flow)에서도 같은 자리를 받게 원래 블록의 원래 상자(o) · 역할(pk · krow)을 물려받는다 */
    WEMB2.fit.swapSize(it, old, { scene: old.slot === 'scene' || sceneLike(old), keepBox: !opts.batch });
    if (it.t === 'comp' && old.nw && (old.flex || old.t === 'comp')) { const k0 = old.w / old.nw; it.nw = Math.round(old.w / k0); it.nh = Math.round(old.h / k0); }
    if (old.slot) {
      it.slot = old.slot; it.so = old.so;
      if (old.fh) it.fh = old.fh;
      if (old.slotSizing || (!opts.batch && E.page.layout)) {
        it.slotSizing = LY().sizingOf(old);
        if (old.mh) it.mh = old.mh;
      }
    }
    const devices = Object.entries(old.dev || {}).filter(([, d]) => d?.geo);
    if (devices.length) it.dev = Object.fromEntries(devices.map(([device, d]) => [device, { geo: { ...d.geo } }]));
    const stretch = WEMB2.responsive.wideStretch(old);
    if ((!opts.batch || old.wideStretch != null) && stretch !== WEMB2.responsive.wideStretch(it)) it.wideStretch = stretch;
    if (old.o) it.o = old.o.slice();
    if (old.pk) it.pk = old.pk;
    if (old.krow) it.krow = 1;
    if (old.g) it.g = old.g;
    if (old.hide) it.hide = old.hide;
    if (old.lock) it.lock = true;
    /* 교체 기준 종류를 이어 간다 — 무엇으로 바꿔 넣든 이 자리의 추천은 처음 종류(헤더 · KPI …) 그대로 */
    const rk = WEMB2.panels && WEMB2.panels.repKindOf ? WEMB2.panels.repKindOf(old) : old.rk;
    if (rk) it.rk = rk;
    it.rb = old.rb || [old.w, old.h];   /* 처음 자리 크기 — 추천 순서(비율)를 이 상자로 잰다 */
    E.items.splice(E.items.indexOf(old), 1, it);
    if (E.page.scTargets) E.page.scTargets = E.page.scTargets.filter((t) => String(t.nid || t).indexOf(old.id + ':') !== 0 && t.it !== old.id);
    E.sel = [it.id]; E.inner = null; E.nid = null;
    if (!opts.target || E.rep) { E.rep = it.id; E.repDirty = true; }
    draw();
    if (!opts.batch) commit({ replacement: { page: E.page.id, from: old.id, to: it.id } });
    if (opts.quiet) return;
    /* 칸보다 훨씬 큰 블록을 넣어 글자가 많이 작아졌으면 알리고, 같은 디자인 · 같은 용도에서 이 칸에 맞는 블록을 바로 넣을 수 있게 */
    const kk = WEMB2.fit.textK(viewOf(it));
    if (kk < WEMB2.fit.WARN_K) {
      const s = ST().get(sid), M = WEMB2.meaning;
      const alt = s && M && M.pick(rk || M.kindOf(s), geoOf(it), { lib: s.lib, minK: 0.7, not: [sid] });
      WEMB2.toast('글자가 ' + Math.round(kk * 100) + '%로 작아졌어요 — 이 칸보다 큰 블록이에요' + (alt ? '' : '. 목록 앞쪽(칸 모양에 가까운 것)을 골라 보세요'), 'warn',
        alt ? { label: '이 칸에 맞는 블록으로', fn: () => { if (!byId(it.id)) return; if (E.rep !== it.id) startReplace(it.id); replaceWith(alt.id); } } : null);
      return;
    }
    /* 다른 디자인이 처음 섞이면 한 번 알린다 — 글로벌 스타일 › 블록 디자인에서 한 디자인으로 맞출 수 있다 */
    const mx = WEMB2.brief ? WEMB2.brief.mix(E) : [];
    if (mx.length >= 2 && !E.page.mixTold) {
      E.page.mixTold = 1;
      WEMB2.toast('이 화면에 디자인 ' + mx.length + '종이 섞였어요 — 한 디자인으로 맞출 수 있어요', '', { label: '디자인 맞추기', fn: () => WEMB2.panels.setLeft('styles') });
    }
  }
  Object.assign(E, { startReplace, endReplace, replaceWith, applyReplaceScope, scopeTargets, selectPanel, sceneLike });
  /* 빈 캔버스 고르기 — 판이 비었고 틀도 없으면 캔버스 위에 '2D 대시보드 · 디지털 트윈' 두 가지만 이름으로 띄운다(AI · 설명글 없음, 12-04 사용자 지시).
     고르면 그 종류의 WEMB 표준 화면을 바로 블록으로 풀어 깐다(applyTemplate). 고객 프로젝트 템플릿은 시작 화면의 '프로젝트 템플릿'에서 */
  const START_STD = [
    ['scr:std2o', '2D 대시보드'],
    ['scr:stddt', '디지털 트윈'],
  ];
  function drawStart() {
    const box = els.start;
    if (!box) return;
    WEMB2.panels.drawAiBoard();
    const show = !!(E.page && !WEMB2.panels.aiEmpty() && !E.page.items.length && !E.page.layout && !E.page.noStart && !E.P.byAI && E.dev === 'desktop' && !E.pinMode);
    box.hidden = !show;
    const sig = String(E.pi) + E.page.id;
    if (!show || box.dataset.pg === sig) return;
    box.dataset.pg = sig;
    const opts = START_STD.filter(([id]) => ST().get(id));
    box.innerHTML = `<div class="gs-startin pair"><h3>무엇으로 시작할까요?</h3>
      <div class="gs-startcs">${opts.map(([id, name]) => `<button class="gs-startc" draggable="true" data-tpl="${id}" title="클릭하거나 캔버스에 끌어 놓으세요"><b>${name}</b></button>`).join('')}</div></div>`;
  }
  E.drawStart = drawStart;
  /* AI 어시스턴트 열기 — 고객 말을 적는 칸에 바로 글자를 칠 수 있게(app/js/ai.js · panels.js renderAI) */
  function askBrief() {
    if (!root) return;
    WEMB2.panels.setLeft('ai');
    requestAnimationFrame(() => { const q = document.querySelector('#gsAiQ'); if (q) q.focus(); });
  }
  E.askBrief = askBrief;

  /* 템플릿 화면을 블록으로 풀어 깔기 — 화면은 맨 뒤 바탕(잠김)으로 두고, 그 화면에 등록된 패널 · 차트 · 이벤트 · 헤더 블록을
     화면에서 잰 자리에 하나씩 얹는다. 얹은 블록의 원래 노드는 바탕에서 숨긴다(edits.hide) → 겉보기는 템플릿 그대로, 블록마다 ⇄ 교체가 된다.
     등록 안 된 부분 중 따로 선 덩어리(메뉴 · 도구 모음 · 이벤트 표 …)도 그 자리에서 잘라 블록으로 얹는다(P.parts, stock.addPart).
     판 전체를 덮는 것(3D 장면 · 바탕 그림)만 바탕에 남는다 */
  /* 조상 고리 — 표준 화면은 V1 CSS 조건('.stage .panel')을 맞추려 조상을 display:contents 껍데기로 다시 씌운다(stock.render chain) */
  /* 그룹의 chainOf(g) 와 이름이 같아 뒤의 것이 앞의 것을 덮어썼다(그룹 고리 · 블록 ⋮ 메뉴가 깨짐) — 이름을 따로 둔다 */
  function shellChainOf(el, root) {
    const out = [];
    for (let p = el.parentElement; p && p !== root; p = p.parentElement) {
      const cls = p.getAttribute('class'), id = p.getAttribute('id'), dp = p.getAttribute('data-page');
      out.unshift('<' + p.tagName.toLowerCase() + (cls ? ' class="' + cls.replace(/"/g, '') + '"' : '') + (id ? ' id="' + id + '"' : '') + (dp ? ' data-page="' + dp + '"' : '') + ' style="display:contents">');
    }
    return out;
  }
  function measureBlocks(sc, theme) {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1920px;height:1080px;overflow:hidden;pointer-events:none;contain:strict';
    document.body.appendChild(host);
    host.innerHTML = ST().render(sc, theme);
    return new Promise((res) => setTimeout(() => {
      const root = host.firstElementChild;
      const out = [];
      if (root) {
        const R0 = root.getBoundingClientRect();
        const cands = ST().ITEMS.filter((i) => i.px === sc.px && (i.cat === 'panel' || i.cat === 'chart' || i.cat === 'event')).map((i) => {
          const el = root.querySelector('[data-node-id="' + i.nid + '"]');
          if (!el) return null;
          const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
          if (r.width < 20 || r.height < 20 || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return null;
          return { i, el, x: r.left - R0.left, y: r.top - R0.top, w: r.width, h: r.height };
        }).filter((c) => c && c.x > -6 && c.y > -6 && c.x + c.w < 1926 && c.y + c.h < 1086 && !(c.w >= 1880 && c.h >= 1000));
        /* 안에 든 것(다른 등록 블록 속)은 빼고 바깥 블록만 */
        cands.filter((c) => !cands.some((o) => o !== c && o.el.contains(c.el)))
          .sort((p, q) => (p.el.compareDocumentPosition(q.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))   /* 화면의 쌓임 순서(문서 순서) 그대로 */
          .forEach((c) => out.push(c));
        /* 남은 덩어리 — 등록 블록을 품은 상자는 안으로 들어가고, 아무 블록도 안 품은 상자는 통째로 하나의 블록.
           판 전체를 덮는 것(장면 · 바탕)은 품은 게 없으면 바탕에 남긴다. 보이는 내용(글자 · 그림)이 있는 것만 */
        const regEls = cands.map((c) => c.el);
        const std = (ST().SCREENS[sc.px] || {}).lib === 'standard';
        const vis = (e) => { const cs = getComputedStyle(e); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity !== 0; };
        const walk = (e) => {
          for (const c of e.children) {
            if (!vis(c) || regEls.includes(c)) continue;
            const r = c.getBoundingClientRect();
            const b = { x: r.left - R0.left, y: r.top - R0.top, w: r.width, h: r.height };
            if (b.w < 24 || b.h < 24) continue;
            if (regEls.some((x) => c.contains(x))) { walk(c); continue; }
            if (b.w >= 1800 && b.h >= 900) continue;
            if (b.x < -6 || b.y < -6 || b.x + b.w > 1926 || b.y + b.h > 1086) continue;
            const nid = c.getAttribute('data-node-id');
            const txt = c.textContent.trim().replace(/\s+/g, ' ');
            if (!nid || !(txt || c.querySelector('img,svg,canvas'))) continue;
            const key = (c.getAttribute('class') || '') + ' ' + (c.getAttribute('data-name') || '');
            const pk = b.y < 12 && b.w >= 1500 ? 'header' : /nav|menu|gnb|lnb|메뉴/i.test(key) ? 'nav' : '';
            const cat = /log|event|alarm|이벤트|알람/i.test(key + ' ' + txt.slice(0, 20)) ? 'event' : 'panel';
            const label = pk === 'nav' ? '메뉴' : pk === 'header' ? '헤더' : txt.split(' ').slice(0, cat === 'event' ? 2 : 3).join(' ') || c.getAttribute('data-name') || '부분';
            out.push({ part: { id: 'cut:' + sc.px + ':' + nid, px: sc.px, nid, w: Math.round(b.w), h: Math.round(b.h), cat, name: label + ' (' + (sc.name.split(/\s+[—-]\s+/)[0] || sc.px) + ')', chain: std ? shellChainOf(c, root) : null }, pk, x: b.x, y: b.y, w: b.w, h: b.h });
          }
        };
        walk(root);
      }
      host.remove();
      res(out);
    }, 400));
  }
  async function applyTemplate(ref) {
    const sc = ST().get(ref);
    if (!sc || !E.P) return;
    const project = E.P, page = E.page, itemsBefore = page.items;
    const count = itemsBefore.length, layout = page.layout;
    /* 템플릿을 재는 동안 화면을 옮겼거나 블록을 넣었으면 기존 작업을 덮지 않는다. */
    const current = () => E.P === project && E.page === page && page.items === itemsBefore && page.items.length === count && page.layout === layout;
    await ST().ready(sc);
    if (!current()) return;
    const theme = themeFor(sc) || project.theme;
    const blocks = await measureBlocks(sc, theme);
    if (!current()) return;
    /* 잘라 만든 블록은 스톡에 등록하고 프로젝트에 정의를 남긴다(다시 열 때 store.load 가 등록) */
    blocks.forEach((b) => { if (b.part) { ST().addPart(b.part); project.parts = project.parts || {}; project.parts[b.part.id] = b.part; b.i = ST().get(b.part.id); } });
    const ok = blocks.filter((b) => b.i);
    const bg = { id: WEMB2.store.uid('it'), t: 'stock', ref, x: 0, y: 0, w: 1920, h: 1080, nw: 1920, nh: 1080, lock: true, edits: { hide: ok.map((b) => b.i.nid) } };
    if (themeFor(sc)) bg.theme = themeFor(sc);
    const items = ok.map((b) => {
      const box = [Math.round(b.x), Math.round(b.y), Math.round(b.w), Math.round(b.h)];
      const it = { id: WEMB2.store.uid('it'), t: 'stock', ref: b.i.id, x: box[0], y: box[1], w: box[2], h: box[3], nw: b.i.w, nh: b.i.h, edits: {}, o: box };
      if (b.i.chain) { it.flex = 1; it.nw = box[2]; it.nh = box[3]; }   /* 표준 블록은 상자 크기에 맞게 다시 흐른다(render.sync) — 원래 크기 = 화면에서 잰 상자 */
      if (b.pk) it.pk = b.pk;
      if (themeFor(b.i)) it.theme = themeFor(b.i);
      return it;
    });
    page.items = [bg].concat(items);
    page.noStart = 1;
    if (/^(새 화면|화면 \d+)$/.test(page.name)) page.name = sc.name.split(/\s+[—-]\s+/).pop();
    E.sel = []; E.inner = null; E.nid = null;
    draw(); commit();
    WEMB2.toast(items.length ? `템플릿을 블록 ${items.length}개로 나눠 놓았어요 — 블록을 누르고 ⇄ 로 다른 디자인으로 바꿔 보세요` : '이 템플릿은 나눌 블록이 없어 화면 통째로 놓았어요 — 화면을 누르고 ⇄ 로 바꿀 수 있어요');
  }
  E.applyTemplate = applyTemplate;
  /* 그 템플릿 화면에서 블록으로 떨어지는 조각들의 노드 id — 다 숨기면 바탕(3D 장면)만 남는다(brief.build 의 3D 장면) */
  /* 화면 조각(메뉴 · 도구 · 이벤트 표 …)을 블록으로 등록만 한다(stdtpl — 표준 디지털 트윈) → 조각들의 노드 id */
  E.stdParts = async (ref) => {
    const sc = ST().get(ref);
    if (!sc) return [];
    await ST().ready(sc);
    const bl = await measureBlocks(sc, themeFor(sc) || E.P.theme);
    bl.forEach((b) => { if (b.part) { ST().addPart(b.part); E.P.parts = E.P.parts || {}; E.P.parts[b.part.id] = b.part; } });
    return bl.map((b) => (b.i ? b.i.nid : b.part.nid));
  };
  E.sceneHide = async (ref) => { const sc = ST().get(ref); if (!sc || sc.cat !== 'screen') return []; await ST().ready(sc); return (await measureBlocks(sc, themeFor(sc) || E.P.theme)).map((b) => (b.i ? b.i.nid : b.part.nid)); };


  /* ── 캔버스 조작 ── */
  const BLOCK_DRAG = 'text/v2';
  const START_TEMPLATE = 'start-template:';
  function dropRole(ref) {
    if (!ref) return null;
    if (ref.startsWith('comp:')) {
      const kind = ref.slice(5);
      if (kind === 'scene' || !WEMB2.comps.NAME[kind]) return null;
      return kind === 'header' ? 'header' : kind === 'nav' ? 'side' : 'panel';
    }
    if (ref === 'basic:rect' || ref === 'basic:chart') return 'panel';
    const stock = ST().get(ref);
    if (!stock || !['panel', 'chart', 'event'].includes(stock.cat)) return null;
    return ref.startsWith('hdr:') ? 'header' : 'panel';
  }
  const slotRole = (id) => id === 'header' || id === 'side' ? id : 'panel';
  const hasPlacement = (it) => !it.hide && !sceneLike(it) && (it.slot || it.o || it.rb);
  const placementRole = (it) => it.slot ? slotRole(it.slot) : isHeaderBlock(it) ? 'header' : it.pk === 'nav' ? 'side' : 'panel';
  function dropPlacement(ref, at) {
    const role = dropRole(ref);
    if (!role) return null;
    const L = E.page.layout;
    const slot = L && LY().slotAt(L, E.W, E.H, at.x, at.y, false, E.view.items);
    /* 슬롯에 든 부품과 템플릿에서 떼어 낸 패널은 자기 자리를 유지한 채 바꿀 수 있다. */
    let item = E.items.findLast((it) => {
      const box = geoOf(it);
      if (!hasPlacement(box)) return false;
      return at.x >= box.x && at.x < box.x + box.w && at.y >= box.y && at.y < box.y + box.h;
    });
    /* 흐름 틀의 헤더는 내부 여백이 있어도 한 자리로 취급한다. */
    if (L?.flow && slot?.id === 'header' && role === 'header') {
      item = E.items.findLast((it) => it.slot === 'header' && hasPlacement(geoOf(it))) || item;
    }
    if (item?.lock) return null;
    if (item && role === placementRole(item)) return { mode: 'replace', item, box: geoOf(item), label: '이 자리 크기로 교체' };
    if (slot && slotRole(slot.id) === role) return { mode: 'slot', slot, box: slot, label: slot.label + '에 맞춰 추가' };
    return null;
  }
  function bindCanvas() {
    const wrap = els.wrap;
    const marker = els.dropTarget, label = marker.firstElementChild;
    let draggedRef = null;
    E.startBlockDrag = (e, ref) => {
      draggedRef = ref;
      e.dataTransfer.setData(BLOCK_DRAG, ref);
      e.dataTransfer.effectAllowed = 'copy';
    };
    const insideStage = (p) => p.x >= 0 && p.y >= 0 && p.x <= E.W && p.y <= E.H;
    const showDrop = (target) => {
      marker.hidden = !target;
      if (!target) { delete marker.dataset.mode; return; }
      marker.dataset.mode = target.mode;
      if (label.textContent !== target.label) label.textContent = target.label;
      place(marker, target.box);
    };
    const clearDrop = () => {
      wrap.classList.remove('block-drop-active');
      showDrop(null);
      if (placementDrag?.mode === 'library') { placementDrag = null; drawSlots(); }
    };
    wrap.addEventListener('wheel', (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); stepZoom(e.deltaY < 0 ? 1 : -1); }, { passive: false });
    wrap.addEventListener('dragover', (e) => {
      const types = e.dataTransfer.types;
      const block = types.includes(BLOCK_DRAG);
      const files = types.includes('Files');
      if (E.pinMode) {
        clearDrop();
        if (block || files) { e.preventDefault(); e.dataTransfer.dropEffect = 'none'; }
        return;
      }
      const at = toStage(e);
      const overStage = block && insideStage(at);
      if (overStage) {
        wrap.classList.add('block-drop-active');
        placementDrag = { mode: 'library', ref: draggedRef, at };
        drawSlots();
        showDrop(dropPlacement(draggedRef, at));
      } else clearDrop();
      if (block ? overStage : files) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
      }
    });
    wrap.addEventListener('dragleave', (e) => { if (!wrap.contains(e.relatedTarget)) clearDrop(); });
    root.addEventListener('dragend', () => { draggedRef = null; clearDrop(); });
    wrap.addEventListener('drop', (e) => {
      draggedRef = null;
      clearDrop();
      if (E.pinMode) { e.preventDefault(); return; }
      const at = toStage(e);
      const v = e.dataTransfer.getData(BLOCK_DRAG);
      if (v) {
        e.preventDefault();
        if (!insideStage(at)) return;
        const target = dropPlacement(v, at);
        if (target?.item) return replaceWith(v, { target: target.item.id });
        const slot = target?.slot;
        if (v.startsWith(START_TEMPLATE)) applyTemplate(v.slice(START_TEMPLATE.length));
        else if (v.indexOf('basic:') === 0) addBasic(v.slice(6), at, slot);
        else if (v.indexOf('comp:') === 0) addComp(v.slice(5), at, slot);
        else if (v.indexOf('frame:') === 0) applyFrame(v.slice(6));
        else if (v.indexOf('asset:') === 0) { const a = (E.P.assets || []).find((x) => x.id === v.slice(6)); if (a) addImageSrc(a.src, a.w, a.h, at); }
        else addStock(v, at, slot);
        return;
      }
      const f = [...(e.dataTransfer.files || [])].find((x) => /^image\//.test(x.type));
      if (f) {
        e.preventDefault();
        const project = E.P, page = E.page;
        readImage(f).then((r) => { if (E.P === project && E.page === page && !E.pinMode) { addAsset(r); addImageSrc(r.src, r.w, r.h, at); } });
      }
    });
    els.start.addEventListener('pointerdown', (e) => e.stopPropagation());
    els.start.addEventListener('dragstart', (e) => {
      const b = e.target.closest('[data-tpl]');
      if (b) E.startBlockDrag(e, START_TEMPLATE + b.dataset.tpl);
    });
    els.start.addEventListener('click', (e) => { const tp = e.target.closest('[data-tpl]'); if (tp) { applyTemplate(tp.dataset.tpl); return; } const b = e.target.closest('[data-start]'); if (!b) return; if (b.dataset.start === 'none') { E.page.noStart = 1; drawStart(); commit({ noThumb: true }); return; } applyFrame(b.dataset.start, { fill: true }); });
    els.slots.addEventListener('pointerdown', (e) => { const d = e.target.closest('[data-col]'); if (d) startColDrag(e, +d.dataset.col); });
    wrap.addEventListener('pointerdown', onDown);
    wrap.addEventListener('dblclick', onDbl);
    wrap.addEventListener('pointermove', onHover);
    wrap.addEventListener('pointerleave', () => { els.hover.hidden = true; });
    els.ctb.addEventListener('pointerdown', (e) => e.stopPropagation());
    els.ctb.addEventListener('click', onCtb);
    els.ctb.querySelector('[data-c="move"]').addEventListener('pointerdown', (e) => {
      const list = selItems().filter((i) => !i.lock);
      if (!E.inner && list.length) startMove(e, toStage(e), list);
    });
    const menu = $('#gsMore', root);
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      closeMore();
      const m = b.dataset.m, list = selItems(), it = byId(E.inner);
      if (m === 'front') zorder('top'); if (m === 'back') zorder('bottom');
      if (m === 'lock') { const v = !list.every((i) => i.lock); list.forEach((i) => { i.lock = v; }); draw(); commit(); }
      if (m === 'natural') { list.forEach((i) => { if (i.nw) { i.w = i.nw; i.h = i.nh; } }); draw(); commit(); }
      if (m === 'dup') duplicate();
      if (m === 'group') group();
      if (m === 'ungroup') ungroup();
      if (m === 'del') removeSel();
      if (m === 'swap' || m === 'chart') replaceSelection();
      if (m === 'skin' && list.length === 1) selectNodeOrItem(list[0], null);
      if (m === 'parent') selectParent();
      if (m === 'block') selectPanel();
      if (m === 'text') editTextInline();
      if (m === 'hide' && it && E.nid) { hideNode(it, E.nid, true); exitInner(); }
      if (m === 'dupnode' && it && E.nid) dupNode(it, E.nid);
      if (m === 'sct' && it && E.nid) toggleTarget(it, E.nid);
      if (m === 'chartback' && list[0]) chartBack(list[0]);
      if (m === 'icon') openIcons();
      if (m === 'reset' && it && E.nid) {
        resetNode(it, E.nid);
      }
    });
    /* 메뉴 밖을 누르거나 굴리면 닫는다 */
    document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('#gsMore, .gs-ctb [data-c="more"]')) closeMore(); }, true);
    els.wrap.addEventListener('wheel', closeMore, { passive: true });
    els.wrap.addEventListener('scroll', closeMore, { passive: true });
    if (!bindCanvas.pasteOn) {
      bindCanvas.pasteOn = true;
      document.addEventListener('paste', (e) => {
        if (!root || !root.isConnected || /INPUT|TEXTAREA/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return;
        const f = [...(e.clipboardData.files || [])].find((x) => /^image\//.test(x.type));
        if (f) { e.preventDefault(); readImage(f).then((r) => { addAsset(r); addImageSrc(r.src, r.w, r.h); }); return; }
        /* 엑셀 · 표 붙여넣기 — 표 · 이벤트 · 설비 상태 · KPI · 게이지 · 차트 부품(또는 차트 블록)을 고른 채 */
        const txt = e.clipboardData.getData('text/plain') || '';
        const it = tableTarget();
        if (it && /[\t\n]/.test(txt.trim())) { e.preventDefault(); pasteTable(it, txt); return; }
        if (clip) { e.preventDefault(); paste(); }
      });
    }
  }
  function onCtb(e) {
    const b = e.target.closest('[data-c]'); if (!b) return;
    const c = b.dataset.c;
    if (c === 'up') selectParent();
    if (c === 'swap') replaceSelection();
    if (c === 'icon') { if (E.repScope?.kind === 'icon') endReplace(); else openIcons(); }
    if (c === 'dup') duplicate();
    if (c === 'del') { if (E.inner && E.nid) { hideNode(byId(E.inner), E.nid, true); E.nid = null; drawSel(); notify(); } else removeSel(); }
    if (c === 'more') { const m = $('#gsMore', root); if (m.hidden) openMore(b); else closeMore(); }
  }
  /* 더 보기 메뉴 — 캔버스(배율로 줄어드는 판) 밖 최상단 층에 화면 좌표로 띄운다. 고른 것(요소 · 블록)에 맞는 항목만 */
  function openMore(btn) {
    const m = $('#gsMore', root);
    const node = !!(E.inner && E.nid);
    const list = selItems();
    const it = byId(E.inner);
    const isText = node && isTextNode(innerEl());
    const molecule = node && WEMB2.molecules.content.locate(E, it, innerEl());
    const surfacePicked = node && !molecule && !!(WEMB2.panelSkin.selected(E, it, innerEl()) || {}).surface;
    const row = (k, ic, label, key, cls) => `<button data-m="${k}"${cls ? ' class="' + cls + '"' : ''}><span class="gs-mi">${ic}</span><span>${label}</span>${key ? '<kbd>' + key + '</kbd>' : ''}</button>`;
    const sep = '<hr>';
    m.innerHTML = node
      ? `<div class="gs-mh">요소 · ${esc(E.nodeName(innerEl()))}</div>` +
        row('parent', '↑', '상위 요소 고르기', 'Esc') + row('block', '▣', '패널 전체 고르기', 'Alt+클릭') + (molecule ? row('swap', '⇄', '같은 종류 분자로 바꾸기', '') : surfacePicked ? row('swap', '⇄', '패널 디자인 바꾸기', '') : '') + sep +
        (isText ? row('text', 'T', '글자 고치기', '두 번 클릭') : '') +
        (iconTarget() ? row('icon', '◈', '아이콘 바꾸기', '') : '') +
        row('reset', '↺', '이 요소 원래대로', '', ((it && (bucketRead(it).style || {})[E.nid]) || ((it && bucketRead(it).move) || {})[E.nid] || ((it && it.edits && it.edits.icon) || {})[E.nid]) ? '' : 'off') + sep +
        row('dupnode', '⧉', '이 요소 복제 (줄 · 항목 추가)', '') +
        row('sct', '⚠', isTarget(it, E.nid) ? '시나리오 이상 대상에서 빼기' : '시나리오 이상 대상으로 지정', '') + sep +
        row('hide', '⦸', '이 요소 숨기기', 'Delete', 'danger')
      : `<div class="gs-mh">${selGroup() ? esc(groupName(selGroup())) + ' · ' + list.length + '개' : '블록 · ' + esc(list.length > 1 ? list.length + '개' : itemName(list[0]))}</div>` +
        (units(list.filter((i) => !i.lock)).length > 1 ? row('group', '⊞', selGroup() || list.some((i) => i.g) ? '그룹으로 묶기 (그룹 안에 그룹)' : '그룹으로 묶기', 'Ctrl+G') : '') +
        (list.some((i) => i.g) ? row('ungroup', '⊟', '그룹 풀기', 'Ctrl+Shift+G') : '') +
        (list.length > 1 || list.some((i) => i.g) ? sep : '') +
        (list.length === 1 ? row('swap', '⇄', '다른 블록으로 바꾸기', '') + (WEMB2.panelSkin.selected(E, list[0], null) ? row('skin', '▦', '패널 디자인 바꾸기', 'Alt+클릭') : '') + (iconTarget() ? row('icon', '◈', '아이콘 바꾸기', '') : '') + sep : '') +
        row('front', '⤒', '맨 앞으로', 'Ctrl+Shift+]') + row('back', '⤓', '맨 뒤로', 'Ctrl+Shift+[') + sep +
        row('lock', list.every((i) => i.lock) ? '🔓' : '🔒', list.every((i) => i.lock) ? '잠금 풀기' : '잠그기') +
        (list.some((i) => i.nw && (i.w !== i.nw || i.h !== i.nh)) ? row('natural', '⤢', '원래 크기로') : '') +
        row('dup', '⧉', '복제', 'Ctrl+D') + (list.length === 1 && list[0].t === 'chart' && list[0].replaced ? sep + row('chartback', '↩', '원래 템플릿 차트로', '') : '') + sep + row('del', '✕', '삭제', 'Delete', 'danger');
    m.hidden = false;
    const r = btn.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    let x = r.right - mw, y = r.bottom + 6;
    if (y + mh > innerHeight - 8) y = Math.max(8, r.top - mh - 6);
    x = Math.max(8, Math.min(x, innerWidth - mw - 8));
    m.style.left = x + 'px'; m.style.top = y + 'px';
    btn.classList.add('on');
  }
  /* ── 아이콘 바꾸기 — 고른 요소가 아이콘(그림 · svg 하나뿐인 칸)이거나, 판에 놓은 아이콘 블록이면.
     목록은 왼쪽 블록 메뉴에 아이콘만(E.repScope.kind 'icon', panels.js fillIcons) — 예전엔 도구 막대 옆 작은 창이었다 ── */
  function iconTarget() {
    if (E.inner && E.nid) {
      const it = byId(E.inner), el = R().iconIn(innerEl());
      if (!it || !el) return null;
      const r = el.getBoundingClientRect(), s = els.board.getBoundingClientRect().width / (els.board.offsetWidth || 1);
      if (r.width < 1 || r.width / s > 120 || r.height / s > 120) return null;
      return { it, nid: E.nid };
    }
    const l = selItems();
    if (l.length === 1 && isIconBlock(l[0])) return { it: l[0], block: true };
    return null;
  }
  const isIconBlock = (it) => !!it && it.t === 'stock' && !it.lock && (ST().get(it.ref) || {}).cat === 'icon';
  /* 누른 자리의 아이콘 원자 — V1 원자 변경처럼 가장 작은 조각을 먼저 고른다(분자 · 패널 · 헤더보다 먼저).
     그림(img · svg) 하나뿐인 작은 칸, 또는 이름이 아이콘인 겹 그림 칸. 템플릿 12화면 탐침으로 정한 규칙:
     선 · 구분선 · 배경 · 로고 · 표식 · 배지 · 상태 점 같은 장식 그림과, 이름 없는 큰 그림 · 긴 막대(스파크라인 · 연결선)는 아이콘이 아니다 */
  const ICON_WORD = /icon(?!s)|ico\b/i;
  /* 늘 장식 — 이름에 icon 이 있어도(아이콘 뒤 배경 판 'Icon Background' 등). logo 는 'Logout'(로그아웃 단추 아이콘)을 빼고 */
  const NOT_ICON_HARD = /logo(?!ut)|brand|divider|background|(^|[^a-z])bg([^a-z]|$)/i;
  /* 이름에 icon 이 없을 때만 장식 — 'icon-outline-bell' · 'icon-status-ok' 같은 아이콘 파일은 살린다 */
  const NOT_ICON = /line|mask|shadow|connector|shape|highlight|plate|ring|indicator|tree|branch|click|marker|bullet|badge|radio|status|(^|[^a-z])dot([^a-z]|$)|lens|light|figure|cloud|body|visual|chart|gauge|spark|graph(?!ic)|separator|border|glow|frame|deco/i;
  function iconAtom(it, node) {
    const host = node && els.board.querySelector('.v2-item[data-id="' + it.id + '"] .v2-inner');
    if (!host || !host.contains(node) || node === host) return null;
    const s = els.board.getBoundingClientRect().width / (els.board.offsetWidth || 1) || 1;
    const nameOf = (el) => (el && el.getAttribute && el.getAttribute('data-name')) || '';
    const up = (el) => el.parentElement && el.parentElement.closest('[data-node-id]');
    /* 0 = 아이콘 아님(더 위도 아님), 1 = 아이콘, 2 = 이 칸은 아니지만 위 칸을 더 본다 */
    const judge = (el) => {
      if ((el.textContent || '').trim()) return 0;   /* 글자가 든 칸부터는 아이콘이 아니다 */
      const ic = R().iconIn(el);
      if (!ic) return el.querySelectorAll('img, svg').length > 1 ? 0 : 2;
      if (!(ic === node || ic.contains(node) || node.contains(ic))) return 0;   /* 옆 칸의 그림을 잡지 않게 */
      if (ic.closest('.v2-brand')) return 0;
      const file = ((ic.getAttribute && ic.getAttribute('src')) || '').split('/').pop().replace(/\.\w+$/, '');
      const own = nameOf(el) + ' ' + (ic !== el ? nameOf(ic) : '') + ' ' + file;
      if (NOT_ICON_HARD.test(own) || (!ICON_WORD.test(own) && NOT_ICON.test(own))) return 2;   /* 장식 조각 — 위 칸이 겹 그림 아이콘일 수 있다 */
      const named = ICON_WORD.test(own) || ICON_WORD.test(nameOf(up(el)));
      if (ic === el && !/^(img|svg)$/i.test(el.tagName)) {
        /* 겹 그림 — 조각이 한 자리에 겹쳐 있어야 아이콘 하나(나란히 놓인 아이콘 묶음 제외) */
        const rs = [...el.querySelectorAll('img, svg')].filter((x) => !x.parentElement.closest('svg')).map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height);
        if (!rs.length) return 2;
        const u = rs.reduce((a, r) => ({ l: Math.min(a.l, r.left), t: Math.min(a.t, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity });
        if ((u.r - u.l) * (u.b - u.t) > Math.max(...rs.map((r) => r.width * r.height)) * 1.8) return 0;
      }
      const b = ic.getBoundingClientRect(), w = b.width / s, h = b.height / s, lo = Math.min(w, h), hi = Math.max(w, h);
      return (named ? hi <= 100 && lo >= 6 && hi / lo <= 2.2 : hi <= 48 && lo >= 9 && hi / lo <= 1.5) ? 1 : 2;
    };
    /* 가장 안쪽 아이콘 칸 — 다만 그 위에 조각을 묶은 '아이콘 하나'(겹 그림 칸)가 있으면 그것(렌즈 · 몸통 조각 하나만 바뀌지 않게) */
    let hit = null;
    for (let el = node, k = 0; el && el !== host && host.contains(el) && k < 6; el = up(el), k++) {
      const j = judge(el);
      if (j === 0) break;
      if (j !== 1) continue;
      if (!hit) { hit = el; continue; }
      if (R().iconIn(el) === el && !/^(img|svg)$/i.test(el.tagName)) return el;
    }
    return hit;
  }
  /* 아이콘 후보 목록을 왼쪽에 연다 — 고른 것(E.sel · E.inner · E.nid)은 부른 쪽이 맞춰 둔다 */
  function openIconScope(it, nid) {
    const cur = E.repScope;
    if (cur?.kind === 'icon' && cur.id === it.id && cur.nid === (nid || null) && cur.page === E.page.id) return;
    E.rep = null;
    E.repScope = { kind: 'icon', id: it.id, nid: nid || null, selectionNid: nid || null, page: E.page.id, block: !nid };
    E.repDirty = true;
    WEMB2.panels.resetReplace();
  }
  /* 도구 막대 아이콘 단추 · ⋮ '아이콘 바꾸기' · ⇄ — 지금 고른 것으로 */
  function openIcons() {
    const t = iconTarget();
    if (!t) return;
    closeMore();
    openIconScope(t.it, t.block ? null : t.nid);
    markInner(); drawSel(); hint(); notify('replace');
  }
  /* 지금 그 자리 아이콘 그림 주소 */
  function iconNow(t) {
    if (t.block) return ST().iconSrc(ST().get(t.it.ref));
    const e = ((t.it.edits || {}).icon || {})[t.nid];
    if (e) return typeof e === 'string' ? e : ST().iconSrc(ST().get(e.ref));
    const el = R().iconIn(innerEl());
    return (el && el.getAttribute('src')) || '';
  }
  /* 왼쪽 목록 자료 — 이 화면 · 같은 템플릿 아이콘 먼저(mine), 나머지(rest). 자료실에 없는 템플릿(lselectric)은 화면에서 모은 그림을 맨 앞에 */
  function iconList() {
    const t = iconTarget();
    if (!t) return null;
    const cur = iconNow(t), all = ST().ITEMS.filter((i) => i.cat === 'icon' && (i.src || i.html));
    const dir = (s) => (/src\/([^/]+)\//.exec(s || '') || [])[1] || '';
    const lib = (ST().get(t.it.ref) || {}).lib;
    const edited = !t.block && !!((t.it.edits || {}).icon || {})[t.nid];
    const known = new Set(all.map((i) => i.src)), local = [], seen = [];
    const add = (s) => { if (s && !/^data:/.test(s) && !known.has(s) && !local.some((x) => x.src === s) && local.length < 60) local.push({ id: '', lib, src: s, name: s.split('/').pop().replace(/\.\w+$/, '') + ' (이 화면)' }); };
    if (!t.block) {
      if (!edited) add(cur);   /* 바꾼 뒤의 그림은 다른 템플릿 것일 수 있다 */
      /* 이 화면의 아이콘 — 누를 때와 같은 판정(로고 · 구분선 · 배경 · 장식 그림은 빼고), 이미 바꾼 칸도 빼고 */
      const host = els.board.querySelector('.v2-item[data-id="' + t.it.id + '"]');
      if (host) host.querySelectorAll('[data-node-id]').forEach((el) => { const ic = R().iconIn(el); if (!ic || ic.tagName !== 'IMG' || ic.dataset.v2icon || iconAtom(t.it, el) !== el) return; const s = ic.getAttribute('src'); seen.push(s); add(s); });
    }
    /* '이 템플릿' 폴더 — 바꾸기 전 그림이면 그 폴더, 이미 바꿨으면 화면 원래 아이콘들이 가장 많이 쓰는 폴더 */
    const freq = {};
    seen.forEach((s) => { const k = dir(s); if (k) freq[k] = (freq[k] || 0) + 1; });
    const d0 = (!edited && dir(cur)) || Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0] || '';
    const row = (i) => {
      const file = (i.src || i.id).split('/').pop().replace(/\.\w+$/, '').replace(/[-_]/g, ' ');
      return { id: i.id, src: i.src || '', thumb: i.src || ST().iconSrc(i), name: i.name, q: (i.name + ' ' + (ST().LIB_NAMES[i.lib] || '') + ' ' + file).toLowerCase() };
    };
    const mineSrc = local.concat(all.filter((i) => (lib && lib !== 'standard' && i.lib === lib) || (d0 && dir(i.src) === d0)));
    const rest = all.filter((i) => !mineSrc.includes(i));
    return { cur, mine: mineSrc.map(row), rest: rest.map(row), edited, light: (t.it.theme || E.P.theme) === 'light' };
  }
  /* 찾기 — 비슷한 말 묶음(알람 = 경보 · 벨 …) */
  const ICON_SYN = [['알람', '경보', '알림', '이벤트', '벨', 'alarm', 'alert', 'bell', 'event'], ['설정', '톱니', 'setting', 'gear'], ['사용자', '사람', '계정', '로그인', 'user', 'account', 'person'], ['닫기', '취소', 'close'], ['홈', '집', 'home'], ['검색', '찾기', '돋보기', 'search'], ['시계', '시간', 'clock', 'time'], ['전력', '전기', '에너지', '번개', 'power', 'energy'], ['온도', '온습도', 'temp'], ['화살표', 'arrow'], ['카메라', 'cctv', 'camera'], ['화재', '소방', 'fire']];
  function iconMatch(q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return () => true;
    const words = [q].concat(...ICON_SYN.filter((g) => g.some((w) => w.includes(q) || q.includes(w))).map((g) => q.length >= 2 ? g : []));
    return (row) => words.some((w) => row.q.includes(w));
  }
  /* 고르면 그 자리 아이콘만 — 요소면 edits.icon(기기 공통), 아이콘 블록이면 블록 자체를 그 아이콘으로 */
  function pickIcon(id, src) {
    const t = iconTarget();
    if (!t) return;
    const asset = id && ST().get(id);
    if (t.block) {
      if (asset?.cat !== 'icon') return;
      t.it.ref = id;
    } else {
      const value = asset?.html ? { ref: id } : src;
      if (!value) return;
      t.it.edits = Object.assign({}, t.it.edits);
      t.it.edits.icon = Object.assign({}, t.it.edits.icon, { [t.nid]: value });
    }
    E.repDirty = true;
    draw(); commit();
  }
  function resetIcon() {
    const t = iconTarget();
    if (!t || t.block || !((t.it.edits || {}).icon || {})[t.nid]) return;
    t.it.edits = Object.assign({}, t.it.edits); t.it.edits.icon = Object.assign({}, t.it.edits.icon); delete t.it.edits.icon[t.nid];
    E.repDirty = true;
    draw(); commit();
  }
  Object.assign(E, { iconTarget, iconAtom, openIcons, iconList, iconMatch, pickIcon, resetIcon });
  function closeMore() {
    const m = root && $('#gsMore', root);
    if (!m || m.hidden) return;
    m.hidden = true;
    const b = els.ctb && els.ctb.querySelector('[data-c="more"]');
    if (b) b.classList.remove('on');
  }
  function selectParent() {
    if (E.inner) {
      const el = innerEl();
      let p = el && el.parentElement && el.parentElement.closest('[data-node-id]');
      /* 아이콘 목록에서 올라갈 때 — 같은 그림 하나만 감싼 칸(아이콘 단추 틀 등)은 건너뛴다: 한 번 올라가면 분자 쪽(⇄ 가 다시 아이콘 목록이 되지 않게) */
      if (el && E.repScope?.kind === 'icon') {
        const g = R().iconIn(el) || el;
        while (p && innerHost().contains(p) && !(p.textContent || '').trim() && R().iconIn(p) === g) p = p.parentElement && p.parentElement.closest('[data-node-id]');
      }
      if (p && innerHost().contains(p)) { E.nid = p.getAttribute('data-node-id'); drawSel(); notify('select'); }
      else exitInner();
    }
  }
  E.selectParent = selectParent;
  function itemAt(target) {
    const el = target.closest && target.closest('.v2-item');
    if (!el || !els.board.contains(el)) return null;
    return byId(el.dataset.id);
  }
  function onDown(e) {
    if (e.button !== 0 || !root) return;
    if (e.target.closest('.gs-pin, .gs-pinpop, .gs-ctb, .gs-pop')) return;
    closeMore();
    const at = toStage(e);
    if (E.pinMode) { e.preventDefault(); addPin(at); return; }
    if (e.target.isContentEditable) return;
    const handle = e.target.closest('.gs-sel [data-h]');
    if (handle) { e.preventDefault(); return E.inner && E.nid ? startNodeResize(e, handle.dataset.h) : startResize(e, handle.dataset.h); }
    const it = itemAt(e.target);
    if (!it) {
      if (!e.shiftKey) { E.sel = []; E.inner = null; E.nid = null; markInner(); }
      return startMarquee(e, at);
    }
    e.preventDefault(); /* 템플릿 안의 입력 칸 · 단추가 초점을 가져가지 않게 */
    if (e.shiftKey) {
      E.inner = null; E.nid = null;
      /* 그룹에 든 블록은 가장 바깥 그룹 통째로 더하고 뺀다 */
      const ids = it.g ? members(topOf(it)).map((m) => m.id) : [it.id];
      E.sel = ids.every((id) => E.sel.includes(id)) ? E.sel.filter((x) => !ids.includes(x)) : [...new Set(E.sel.concat(ids))];
      markInner(); drawSel(); notify('select');
      return;
    }
    /* 그룹 — 처음 누르면 가장 바깥 그룹을 통째로 고르고(끌면 같이 옮김), 골라진 그룹을 다시 누를 때마다 한 단계씩 안으로(pickLevel).
       블록 단계가 되면 아래 원래 흐름(누르면 요소 · 끌면 옮기기). Ctrl+누르기는 바로 요소로 */
    if (it.g && !(e.ctrlKey || e.metaKey)) {
      const tg = pickLevel(it);
      /* 이미 골라진 그룹 안을 누름 — 끌면 골라진 그룹째 옮기고, 그냥 떼면 한 단계 안으로(안 그룹 또는 요소) */
      const sg = selGroup();
      if (sg && chainOf(it.g).includes(sg)) {
        const node = pickable(it) && !e.altKey ? nodeAt(e.target, it, e) : null;
        const inward = () => {
          if (tg) { E.sel = members(tg).map((m) => m.id); E.inner = null; E.nid = null; markInner(); drawSel(); notify('select'); }
          else selectNodeOrItem(it, node, e.ctrlKey || e.metaKey);
        };
        const free = selItems().filter((m) => !m.lock);
        if (free.length) return startMove(e, at, free, false, inward);
        return inward();
      }
      if (tg) {
        const list = members(tg);
        E.sel = list.map((m) => m.id); E.inner = null; E.nid = null;
        markInner(); drawSel(); hint(); notify('select');
        const free = list.filter((m) => !m.lock);
        if (free.length) startMove(e, at, free);
        return;
      }
    }
    /* 블록 안에서 누른 요소 — 한 번 누르면 바로 그 요소가 골라진다(GrapesJS 처럼). Alt 를 누르면 블록 통째로 */
    const deep = !e.altKey || (it.lock && it.t === 'stock' && ST().get(it.ref)?.cat === 'screen');
    const node = pickable(it) && deep ? nodeAt(e.target, it, e) : null;
    const select = () => {
      if (e.altKey && node && WEMB2.panelSkin.selected(E, it, node)) return selectPanel(it, node);
      selectNodeOrItem(it, e.altKey ? null : node, e.ctrlKey || e.metaKey);
    };
    /* 고른 요소 안을 잡고 끌면 고른 요소가 움직이고, 그냥 떼면 누른 자리의 (더 안쪽) 요소가 골라진다 */
    const selEl = E.inner === it.id && E.nid ? innerEl() : null;
    if (selEl && node && selEl.contains(node)) return startNodeMove(e, at, it, selEl, select);
    const sameItem = !E.nid && E.sel.length && E.sel.includes(it.id);
    if (sameItem && !it.lock) return startMove(e, at, selItems().filter((i) => !i.lock), false, () => { if (node || e.altKey || E.sel.length === 1) select(); });
    /* 처음 누른 곳 — 끌면 블록을 옮기고(잠긴 바탕 화면은 제외), 그냥 떼면 그 요소를 고른다 */
    let moved = false;
    const move = (ev) => {
      const p = toStage(ev);
      if (moved || (Math.abs(p.x - at.x) * scale < 4 && Math.abs(p.y - at.y) * scale < 4)) return;
      moved = true;
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      /* 잠긴 바탕 화면(템플릿) 위에서 끌면 끌어서 고르기 — 템플릿을 깐 뒤 그 위 블록 여러 개를 골라 묶을 수 있게 */
      if (it.lock) { E.sel = []; E.inner = null; E.nid = null; markInner(); startMarquee(ev, at); return; }
      E.sel = [it.id]; E.inner = null; E.nid = null; markInner(); drawSel(); notify('select');
      startMove(ev, at, [it], true);
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (!moved) select();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  /* 누른 자리의 템플릿 요소. 맨 위 요소(e.target)에서 가장 가까운 노드가 기본이다.
     그런데 템플릿에는 화면 크기의 층(Background · Dim · Scene Image · 빛)이 글자 · 패널 위에 깔려 있거나,
     CSS 로 pointer-events:none 을 준 요소(클릭이 아래로 빠짐)가 많다 — 그러면 보이는 것이 아니라 큰 판이 골라지거나 아무것도 안 골라진다.
     표 칸 · 카드 안 글자에 pointer-events:none 이 걸려 칸(Td · Card)이 골라지거나, 작은 테두리 · 격자 층이 글자 위에 얹힌 경우도 같다.
     그래서 그 자리를 덮는 노드 가운데 실제로 그려지는(글자 · 그림 · 면 · 선) 가장 작은 것을 고른다(GrapesJS 처럼 가장 안쪽). 없으면 맨 위 노드 */
  /* 화면 좌표 (x, y) 가 SVG 도형의 칠한 면이나 선 위인가 — 2 = 바로 위, 1 = 얇은 선을 봐 준 2px 둘레, 0 = 아님 */
  function onShape(el, x, y) {
    const m = el.getScreenCTM && el.getScreenCTM();
    if (!m) return 2;
    const cs = getComputedStyle(el);
    const fill = cs.fill !== 'none' && parseFloat(cs.fillOpacity) !== 0;
    const stroke = cs.stroke !== 'none' && parseFloat(cs.strokeWidth) > 0 && parseFloat(cs.strokeOpacity) !== 0;
    if (!fill && !stroke) return 0;
    try {
      const inv = m.inverse();
      for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const p = new DOMPoint(x + dx, y + dy).matrixTransform(inv);
        if ((fill && el.isPointInFill(p)) || (stroke && el.isPointInStroke(p))) return dx || dy ? 1 : 2;
      }
      return 0;
    } catch (e) { return 2; }
  }
  function nodeAt(target, it, ev) {
    const host = els.board.querySelector('.v2-item[data-id="' + it.id + '"] .v2-inner');
    if (!host) return null;
    const n = target.closest && target.closest('[data-node-id]');
    const first = n && host.contains(n) ? n : null;
    if (!ev || ev.clientX == null) return first;
    const area = (r) => r.width * r.height;
    const x = ev.clientX, y = ev.clientY;
    const hits = [];
    host.querySelectorAll('[data-node-id]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (!(x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && area(r) >= 4)) return;
      /* SVG 도형(SK하이닉스 · 이천 에셋, 차트)은 상자가 아니라 실제로 칠해진 면 · 선 위를 눌렀을 때만 */
      const on = el instanceof SVGGeometryElement ? onShape(el, x, y) : 2;
      if (!on) return;
      hits.push([el, area(r), on]);
    });
    if (!hits.length) return first;
    /* 그 자리에 칠해진 SVG 도형이 여럿이면 눈에 보이는 것 = 문서 순서상 맨 뒤(위에 그려짐) 하나만 남긴다 — 작은 것이 밑에 깔려 있을 수 있다 */
    let geo = hits.filter(([el]) => el instanceof SVGGeometryElement);
    if (geo.some((h) => h[2] === 2)) geo = geo.filter((h) => h[2] === 2); /* 바로 위를 누른 도형이 있으면 둘레로 걸린 것보다 먼저 */
    if (hits.some((h) => h[0] instanceof SVGGeometryElement)) {
      const top = geo.reduce((a, b) => (a[0].compareDocumentPosition(b[0]) & Node.DOCUMENT_POSITION_FOLLOWING ? b : a));
      for (let i = hits.length - 1; i >= 0; i--) if (hits[i][0] instanceof SVGGeometryElement && hits[i] !== top) hits.splice(i, 1);
    }
    /* 넓이가 같으면(글자 상자가 부모와 꼭 맞을 때) 안쪽 요소가 먼저 */
    hits.sort((a, b) => a[1] - b[1] || (a[0].contains(b[0]) ? 1 : b[0].contains(a[0]) ? -1 : 0));
    /* 보이는가 — 숨김 · 투명이 아니고, 넘침을 자르는 조상(목록 · 표 스크롤 칸) 밖으로 잘려 나간 자리가 아닐 것 */
    const shown = (el) => {
      for (let p = el; p && p !== host; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if (cs.visibility === 'hidden' || cs.opacity === '0' || cs.display === 'none') return false;
        /* 실제로 내용이 넘치는 스크롤 칸(목록 · 표)만 — Figma 에서 옮긴 템플릿은 overflow:hidden 묶음 밖으로 절대 위치 자식이 나가 있어도
           잘리지 않고 보이는 경우가 많아, 넘침 속성만 보고 빼면 보이는 글자를 놓친다 */
        if (p !== el && /auto|scroll/.test(cs.overflow + cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) { const r = p.getBoundingClientRect(); if (r.width && (x < r.left || x > r.right || y < r.top || y > r.bottom)) return false; }
      }
      return true;
    };
    const alpha = (c) => !/^(transparent|rgba\([^)]*,\s*0\))$/.test(c);
    /* 그려지는가 — 글자 · 그림을 가진 잎 노드(글자는 노드 id 없는 <p> · <span> 자식에 들어 있는 경우가 많다), 또는 면 · 선 · 그림자가 있는 노드 */
    const painted = (el) => {
      if (el instanceof SVGGeometryElement || /^(img|canvas|video|image|use)$/i.test(el.tagName)) return true;
      /* <svg> 는 안에 고를 도형이 있으면 묶음(그 자리를 덮는 도형이 먼저) */
      if (/^svg$/i.test(el.tagName)) return !el.querySelector('[data-node-id]');
      for (const c of el.childNodes) if (c.nodeType === 3 && c.data.trim()) return true;
      if (!el.querySelector('[data-node-id]') && (el.textContent.trim() || el.querySelector('img, svg, canvas'))) return true;
      const box = (cs) => alpha(cs.backgroundColor) || cs.backgroundImage !== 'none' || (parseFloat(cs.borderTopWidth) > 0 && alpha(cs.borderTopColor)) || cs.boxShadow !== 'none';
      if (box(getComputedStyle(el))) return true;
      /* Figma 에서 옮긴 템플릿은 안쪽 선을 ::after 테두리로 그린다(가스 모니터링 지도 표식 등) */
      return ['::before', '::after'].some((ps) => { const c = getComputedStyle(el, ps); return c.content !== 'none' && c.content !== 'normal' && box(c); });
    };
    const vis = hits.filter(([el]) => shown(el));
    const pick = (vis.find(([el]) => painted(el)) || vis[0] || [])[0];
    return pick || first;
  }
  function selectNodeOrItem(it, node, raw = false, forceScope = false) {
    /* 블록 교체(E.rep) 중에 다른 블록을 누르면 그 블록이 새 교체 대상 — 안쪽 제목 · 칩 분자나 패널 디자인으로 빠져 교체 모드가 꺼지지 않게.
       지금 교체 대상 블록 안을 누르면 아래 원래 흐름(분자 · 원자) */
    if (E.rep && !forceScope && it.id !== E.rep) {
      E.sel = [it.id]; E.inner = null; E.nid = null;
      markInner(); drawSel(); hint(); notify('select');
      return;
    }
    /* 아이콘 — V1 원자 변경처럼 가장 작은 조각. 누른 아이콘 하나를 고르고 왼쪽에 아이콘 후보만 띄운다(분자 · 패널 · 헤더 후보보다 먼저).
       분자 통째는 ↑ 상위 요소로 올라가 ⇄. 판에 놓은 아이콘 블록도 누르면 바로 아이콘 목록 */
    const iconEl = !raw && !isIconBlock(it) && iconAtom(it, node);
    if (!raw && (iconEl || isIconBlock(it))) {
      E.sel = [it.id];
      if (iconEl) { E.inner = it.id; E.nid = iconEl.getAttribute('data-node-id'); } else { E.inner = null; E.nid = null; }
      openIconScope(it, E.nid);
      markInner(); drawSel(); hint(); notify('select');
      return;
    }
    const panel = !raw && WEMB2.panelSkin.selected(E, it, node);
    const text = !forceScope && isTextNode(node);
    const found = !raw && node && WEMB2.molecules.content.locate(E, it, node);
    /* 헤더 · 왼쪽 메뉴 블록은 블록 통째가 바꿀 단위 — 헤더 막대 자체를 '헤더' 분자로 잡지 않는다 */
    const slot = !raw && slotKind(it, panel);
    /* 패널 머리글 제목 · 칩도 각자 종류(제목 · 칩) 분자 — 패널 통째를 품은 것만 분자가 아니다 */
    const molecule = found && !(slot && found.role === 'header') && (found.role === 'header' || !(panel && panel.el && found.el.contains(panel.el))) ? found : null;
    /* 헤더 · 왼쪽 메뉴 블록 — 안쪽 분자(메뉴 항목 · 브랜드 · 시계)가 아닌 곳을 누르면 그 블록 교체(헤더 · 메뉴 후보)를 바로 띄운다.
       예전엔 안쪽 원자만 골라지고 ⇄ 도 '후보 없음'이라 헤더를 바꿀 길이 없었다. 이미 교체 대상인 블록 안을 다시 누르면 누른 원자를 고른다(목록은 그대로) */
    if (slot && !molecule && (E.rep !== it.id || forceScope)) { startReplace(it.id); return; }
    /* 패널 디자인은 패널 판 · 머리글 바탕을 눌렀을 때만(⇄ 교체 · Alt+클릭은 언제나). 패널 안 아이콘 · 도형 · 글자(머리글 제목 포함) 같은 원자는 그 원자를 고른다 —
       예전엔 글자가 아닌 것을 누르면 무조건 패널 통째로 바뀌어(패널 디자인 열림) 원자를 고를 수 없었다 */
    const area = (el) => { const r = el.getBoundingClientRect(); return r.width * r.height; };
    const surface = !!panel && (panel.surface || (!!node && !!panel.el && area(node) >= area(panel.el) * 0.7));
    const panelPick = !!panel && (forceScope || surface);
    if (molecule) {
      /* 분자 안을 누르면(글자를 눌러도) 분자 하나를 통째로 고르고 왼쪽 블록 메뉴에 같은 종류 후보를 바로 띄운다.
         이미 고른 분자 안을 다시 누르면 누른 요소(글자 · 아이콘)로 들어가고 후보는 그대로 — 글자 고치기는 두 번 누르기 */
      const cur = E.inner === it.id && E.nid ? innerEl() : null;
      if (!node.hasAttribute('data-molecule-text') && !(cur && molecule.el.contains(cur))) node = molecule.el;
      openReplaceScope('molecule', molecule, node.getAttribute('data-node-id'));
    } else if (panelPick) {
      if (!text) node = panel.nid ? panel.el : null;
      openReplaceScope('panel', panel, node?.getAttribute('data-node-id') || null);
    }
    else if (E.repScope) endReplace();
    E.sel = [it.id];
    if (node) { E.inner = it.id; E.nid = node.getAttribute('data-node-id'); } else { E.inner = null; E.nid = null; }
    markInner(); drawSel(); hint(); notify('select');
  }
  E.selectNodeOrItem = selectNodeOrItem;
  /* 템플릿 안 요소 하나 옮기기 — 끄는 동안은 그 요소에 바로 입히고, 놓을 때 기록(edits.move)한다 */
  /* 요소 좌표 1px 이 캔버스(판) 몇 px 인지 — translate 는 부모 좌표, width 는 자기 좌표(요소 transform 에 확대가 있을 수 있다) */
  const parentScale = (el) => { const p = el.parentElement || el; return p.offsetWidth ? p.getBoundingClientRect().width / scale / p.offsetWidth : 1; };
  const ownScale = (el) => (el.offsetWidth ? el.getBoundingClientRect().width / scale / el.offsetWidth : parentScale(el));
  function startNodeMove(e, at, it, el, onClick) {
    const nid = el.getAttribute('data-node-id');
    const m0 = Object.assign({ x: 0, y: 0 }, (bucketRead(it).move || {})[nid]);
    const base = R().baseTranslate(el);
    const k = parentScale(el);
    let moved = false, cur = m0;
    const move = (ev) => {
      const p = toStage(ev);
      let dx = (p.x - at.x) / k, dy = (p.y - at.y) / k;
      if (!moved && Math.abs(dx * k) * scale < 3 && Math.abs(dy * k) * scale < 3) return;
      moved = true;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      cur = { x: Math.round(m0.x + dx), y: Math.round(m0.y + dy) };
      el.style.setProperty('translate', R().combine(base, cur.x, cur.y), 'important');
      drawSel(); notify('geom');
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (moved) setNodeMove(it, nid, cur);
      else if (onClick) onClick();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  function setNodeMove(it, nid, m) {
    const b = bucket(it);
    const all = Object.assign({}, b.move);
    if (m && (m.x || m.y)) all[nid] = { x: m.x, y: m.y }; else delete all[nid];
    b.move = all;
    draw(); commit();
  }
  E.setNodeMove = setNodeMove;
  /* 템플릿 안 요소 크기 — 너비 · 높이 덮어쓰기(왼쪽 · 위 손잡이는 옮김도 함께) */
  function startNodeResize(e, h) {
    const it = byId(E.inner), el = innerEl();
    if (!it || !el) return;
    const nid = E.nid, k = ownScale(el), kp = parentScale(el);
    const w0 = el.offsetWidth || el.getBoundingClientRect().width / scale / k, h0 = el.offsetHeight || el.getBoundingClientRect().height / scale / k;
    const m0 = Object.assign({ x: 0, y: 0 }, (bucketRead(it).move || {})[nid]);
    const base = R().baseTranslate(el);
    const at = toStage(e);
    let res = null;
    const move = (ev) => {
      const p = toStage(ev);
      const dx = (p.x - at.x) / k, dy = (p.y - at.y) / k;
      let w = w0, hh = h0, mx = m0.x, my = m0.y;
      if (h.includes('e')) w = w0 + dx;
      if (h.includes('s')) hh = h0 + dy;
      if (h.includes('w')) { w = w0 - dx; mx = m0.x + (p.x - at.x) / kp; }
      if (h.includes('n')) { hh = h0 - dy; my = m0.y + (p.y - at.y) / kp; }
      res = { w: Math.round(Math.max(4, w)), h: Math.round(Math.max(4, hh)), mx: Math.round(mx), my: Math.round(my) };
      if (h.includes('e') || h.includes('w')) el.style.setProperty('width', res.w + 'px', 'important');
      if (h.includes('n') || h.includes('s')) el.style.setProperty('height', res.h + 'px', 'important');
      if (((h.includes('e') || h.includes('w')) && flexMainIs(el, 'width')) || ((h.includes('n') || h.includes('s')) && flexMainIs(el, 'height'))) el.style.setProperty('flex', '0 0 auto', 'important');
      el.style.setProperty('translate', R().combine(base, res.mx, res.my), 'important');
      drawSel(); notify('geom');
    };
    const up = () => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
      if (!res) return;
      const b = bucket(it);
      const all = Object.assign({}, b.style), st = Object.assign({}, all[nid]);
      if (h.includes('e') || h.includes('w')) st.width = res.w + 'px';
      if (h.includes('n') || h.includes('s')) st.height = res.h + 'px';
      if (st.flex == null && ((st.width && flexMainIs(el, 'width')) || (st.height && flexMainIs(el, 'height')))) st.flex = '0 0 auto';
      all[nid] = st; b.style = all;
      setNodeMove(it, nid, { x: res.mx, y: res.my });
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  /* 부모가 Flex 이고 그 주축이 이 크기(width/height)인가 — 그러면 flex(늘이기)가 크기를 정해 width/height 가 무시된다 */
  function flexMainIs(el, prop) {
    const p = el && el.parentElement;
    if (!p) return false;
    const pc = getComputedStyle(p);
    if (!/flex/.test(pc.display)) return false;
    return (/column/.test(pc.flexDirection) ? 'height' : 'width') === prop;
  }
  /* 스타일 패널에서 width/height 를 넣거나 지울 때 — 넣으면 flex: 0 0 auto 를 같이, 지우면 우리가 넣은 것만 걷는다 */
  E.fixFlexSize = (it, nid, el, prop, val) => {
    if (!flexMainIs(el, prop)) return;
    const ov = (bucketRead(it).style || {})[nid] || {};
    if (val === '' || val == null) { if (ov.flex === '0 0 auto') setNodeStyle(it, nid, 'flex', '', true); return; }
    if (ov.flex == null) setNodeStyle(it, nid, 'flex', '0 0 auto', true);
  };
  function startMove(e, at, list, _, onClick) {
    e.preventDefault(); e.stopPropagation();
    const bb0 = bbox(list);
    const start = list.map((src) => { const g = geoOf(src); return { src, dev: src.dev, x: g.x, y: g.y }; });
    let moved = false;
    const L = E.page.layout;
    const canSlot = L && list.some((it) => slottable(it) && !sceneLike(it));
    const slotFor = (b) => canSlot && LY().slotAt(L, E.W, E.H, b.x + b.w / 2, b.y + b.h / 2, false, E.view.items);
    const move = (ev) => {
      const p = toStage(ev);
      let dx = p.x - at.x, dy = p.y - at.y;
      if (!moved && Math.abs(dx) * scale < 3 && Math.abs(dy) * scale < 3) return;
      if (!moved) {
        start.forEach((s) => { s.target = geoTarget(s.src); if (L && s.src.slot) s.src._drag = 1; });
        if (L) syncBoard();
      }
      moved = true;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      const box = { x: bb0.x + dx, y: bb0.y + dy, w: bb0.w, h: bb0.h };
      let v = null, h = null;
      if (!ev.altKey && !slotFor(box)) {
        const peers = alignmentPeers(list);
        v = matchingGuide(box, peers, 'x', 6 / scale);
        h = matchingGuide(box, peers, 'y', 6 / scale);
        dx += v?.delta || 0; dy += h?.delta || 0;
      }
      start.forEach((s) => { s.target.x = Math.round(s.x + dx); s.target.y = Math.round(s.y + dy); });
      syncBoard();
      const slot = slotFor(bbox(list));
      placementDrag = { mode: 'move', slot: slot?.id };
      showAlignment(els.gv, slot ? null : v, 'x');
      showAlignment(els.gh, slot ? null : h, 'y');
      drawSel();
    };
    const end = (ev) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      els.gv.hidden = els.gh.hidden = true;
      if (!moved) { if (ev.type === 'pointerup' && onClick) onClick(); return; }
      const canceled = ev.type === 'pointercancel';
      if (canceled) {
        start.forEach((s) => {
          if (E.dev === 'desktop') Object.assign(s.src, { x: s.x, y: s.y });
          else if (s.dev) s.src.dev = s.dev;
          else delete s.src.dev;
        });
      } else if (L) reslot(list);
      if (L) list.forEach((i) => { delete i._drag; });
      placementDrag = null;
      if (L || canceled) syncBoard();
      drawSel();
      if (!canceled) commit();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }
  const alignmentBlock = (it) => !it.hide && !sceneLike(it) && it.w > 0 && it.h > 0 && !(it.lock && it.w >= E.W * 0.9 && it.h >= E.H * 0.9);
  function alignmentPeers(list) {
    const ids = new Set(list.map((it) => it.id));
    return (E.view?.items || E.items).filter((it) => !ids.has(it.id) && alignmentBlock(it));
  }
  function matchingGuide(box, peers, axis, tolerance, useBoard = true) {
    const vertical = axis === 'x', size = vertical ? 'w' : 'h';
    const cross = vertical ? 'y' : 'x', crossSize = vertical ? 'h' : 'w';
    const limit = vertical ? E.W : E.H, crossLimit = vertical ? E.H : E.W;
    const edges = (b) => [b[axis], b[axis] + b[size] / 2, b[axis] + b[size]];
    const own = edges(box);
    let best = null;
    const consider = (line, peer) => {
      const distance = peer ? Math.max(peer[cross] - box[cross] - box[crossSize], box[cross] - peer[cross] - peer[crossSize], 0) : Infinity;
      for (const edge of own) {
        const delta = line - edge;
        if (Math.abs(delta) > tolerance) continue;
        if (best && (Math.abs(best.delta) < Math.abs(delta) || (Math.abs(best.delta) === Math.abs(delta) && best.distance <= distance))) continue;
        const from = peer ? Math.min(box[cross], peer[cross]) : 0;
        const to = peer ? Math.max(box[cross] + box[crossSize], peer[cross] + peer[crossSize]) : crossLimit;
        best = { line, delta, from, to, distance };
      }
    };
    peers.forEach((peer) => edges(peer).forEach((line) => consider(line, peer)));
    if (useBoard) [0, limit / 2, limit].forEach((line) => consider(line));
    return best;
  }
  function alignmentBox(guide, axis) {
    const vertical = axis === 'x', limit = vertical ? E.H : E.W, extent = vertical ? E.W : E.H;
    const from = clamp(guide.from, 0, limit), length = Math.max(0, Math.min(guide.to, limit) - from);
    const width = 1 / scale, line = clamp(guide.line, 0, extent - width);
    return vertical ? { x: line, y: from, w: width, h: length } : { x: from, y: line, w: length, h: width };
  }
  function showAlignment(el, guide, axis) {
    el.hidden = !guide;
    if (guide) place(el, alignmentBox(guide, axis));
  }
  function selectionGuides(box, peers) {
    const v = matchingGuide(box, peers, 'x', 1 / scale, false) || { line: box.x, from: 0, to: box.y };
    const h = matchingGuide(box, peers, 'y', 1 / scale, false) || { line: box.y, from: 0, to: box.x };
    return ['x', 'y'].map((axis) => {
      const b = alignmentBox(axis === 'x' ? v : h, axis);
      return b.w > 0 && b.h > 0 ? `<i class="gs-layout-axis ${axis}" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></i>` : '';
    }).join('');
  }
  /* 지금 보이는 판(와이드 등 E.view)에서의 항목 — 크기 · 배율을 볼 때 */
  function viewOf(it) { return ((E.view && E.view.items) || []).find((v) => v.id === it.id) || it; }
  function startResize(e, h) {
    const list = selItems();
    if (list.length !== 1 || list[0].lock) return;
    const it = geoTarget(list[0]);
    const src = list[0];
    const s0 = { x: it.x, y: it.y, w: it.w, h: it.h };
    if (src.t === 'comp' && !src.nw) { src.nw = it.w; src.nh = it.h; }
    const at = toStage(e);
    const corner = h.length === 2;
    const ratioDefault = src.t === 'stock' || src.t === 'image';
    const move = (ev) => {
      const p = toStage(ev);
      const dx = p.x - at.x, dy = p.y - at.y;
      let { x, y, w, h: hh } = s0;
      if (h.includes('e')) w = s0.w + dx;
      if (h.includes('s')) hh = s0.h + dy;
      if (h.includes('w')) { w = s0.w - dx; x = s0.x + dx; }
      if (h.includes('n')) { hh = s0.h - dy; y = s0.y + dy; }
      if (corner && ratioDefault !== ev.shiftKey) {
        const k = Math.max(w / s0.w, hh / s0.h);
        w = s0.w * k; hh = s0.h * k;
        if (h.includes('w')) x = s0.x + s0.w - w;
        if (h.includes('n')) y = s0.y + s0.h - hh;
      }
      if (src.slot && E.page.layout) { slotResize(src, h, s0, w, hh); syncBoard(); drawSel(); notify('geom'); return; }
      Object.assign(it, { x: Math.round(x), y: Math.round(y), w: Math.round(Math.max(8, w)), h: Math.round(Math.max(8, hh)) });
      syncBoard();
      drawSel(); notify('geom');
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); commit(); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }
  /* 칸 안 크기 — 같은 칸 부품들의 지금 높이(가로 칸은 너비)를 비율로 삼고 이 부품만 새 값으로 → 틀이 칸에 맞춰 다시 나눈다 */
  function slotResize(src, hd, s0, w, hh) {
    if (sceneLike(src) || (src.t === 'stock' && !WEMB2.fit.reflowable(src))) return;   /* 장면은 판 전체 · 다시 흐르지 않는 템플릿 블록은 비율대로 */
    const horiz = src.slot === 'header' || src.slot === 'footer' || src.slot === 'strip';
    if (horiz ? !/[ew]/.test(hd) : !/[ns]/.test(hd)) return;
    const view = (E.view && E.view.items) || E.items;
    const mates = E.items.filter((i) => i.slot === src.slot && !i.hide);
    if (mates.length < 2) return;
    delete src.slotSizing;   /* 손잡이로 직접 나눌 때 새 블록의 배치 기준을 쓴다 */
    mates.concat(src).forEach((m) => { delete m.mh; });
    mates.forEach((m) => { const g = view.find((v) => v.id === m.id) || m; m.fh = Math.max(20, Math.round(horiz ? g.w : g.h)); });
    src.fh = Math.max(40, Math.round(horiz ? w : hh));
  }
  function startMarquee(e, at) {
    const m = els.marq;
    const base = e.shiftKey ? E.sel.slice() : [];
    let on = false;
    const move = (ev) => {
      const p = toStage(ev);
      const b = { x: Math.min(at.x, p.x), y: Math.min(at.y, p.y), w: Math.abs(p.x - at.x), h: Math.abs(p.y - at.y) };
      if (!on && b.w * scale < 4 && b.h * scale < 4) return;
      on = true;
      place(m, b); m.hidden = false;
      const hit = E.items.filter((i) => { const g = geoOf(i); return !i.lock && !g.hide && g.x < b.x + b.w && g.x + g.w > b.x && g.y < b.y + b.h && g.y + g.h > b.y; }).map((i) => i.id);
      E.sel = withGroups([...new Set(base.concat(hit))]);
      drawSel();
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); m.hidden = true; drawSel(); notify('select'); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    drawSel(); notify('select');
  }

  /* ── 안쪽 편집 ── */
  const innerHost = () => E.inner && els.board.querySelector('.v2-item[data-id="' + E.inner + '"]');
  function innerEl() { const h = innerHost(); return h && E.nid ? h.querySelector(R().sel(E.nid)) : null; }
  E.innerHost = innerHost; E.innerEl = innerEl;
  function enterInner(itemId, nid) {
    E.sel = [itemId]; E.inner = itemId; E.nid = nid || null;
    if (!nid) { const host = els.board.querySelector('.v2-item[data-id="' + itemId + '"] .v2-inner'); const first = host && host.querySelector('[data-node-id]'); if (first) E.nid = first.getAttribute('data-node-id'); }
    markInner(); drawSel(); hint(); notify('select');
  }
  E.enterInner = enterInner;
  function exitInner() {
    E.inner = null; E.nid = null;
    els.hover.hidden = true;
    markInner(); drawSel(); hint(); notify('select');
  }
  E.exitInner = exitInner;
  function markInner() {
    const targets = scopeTargets();
    const panels = new Set(targets.filter((t) => !t.nid).map((t) => t.it.id));
    els.board.querySelectorAll('.v2-item').forEach((x) => {
      x.classList.toggle('inner-host', x.dataset.id === E.inner);
      x.classList.toggle('is-rep', x.dataset.id === E.rep || panels.has(x.dataset.id));
    });
    els.board.querySelectorAll('.v2-rep-part').forEach((el) => el.classList.remove('v2-rep-part'));
    targets.forEach((t) => { if (t.nid) t.el.classList.add('v2-rep-part'); });
    markTargets();
  }
  E.markInner = markInner;

  /* ── 요소 복제 · 차트 바꾸기 · 시나리오 이상 대상 ── */
  /* 요소 복제 — 같은 자리 바로 뒤에 사본(표 줄 · 목록 항목 · 카드). 절대 위치 요소면 아래로 한 칸 밀어 놓는다 */
  function dupNode(it, nid) {
    const el = innerEl(); if (!el) return;
    it.edits = Object.assign({}, it.edits);
    const arr = (it.edits.dup || []).map((d) => Object.assign({}, d));
    let d = arr.find((x) => x.nid === nid);
    if (!d) { d = { nid, n: 0 }; arr.push(d); }
    d.n++;
    it.edits.dup = arr;
    const pos = getComputedStyle(el).position;
    if (pos === 'absolute' || pos === 'fixed') {
      const bk = bucket(it);
      bk.move = Object.assign({}, bk.move, { [nid + '~' + d.n]: { x: 0, y: Math.round((el.offsetHeight + 8) * d.n) } });
    }
    E.nid = nid + '~' + d.n;
    draw(); commit();
    WEMB2.toast('복제했어요 — 사본의 글자는 두 번 눌러 고치고, 지우려면 Delete(숨기기)');
  }
  function replaceChart(it, nid, type) {
    const el = els.board.querySelector('.v2-item[data-id="' + it.id + '"] ' + R().sel(nid));
    const target = el && WEMB2.molecules.content.locate(E, it, el);
    if (target?.role !== 'chart') return;
    selectNodeOrItem(it, target.el, false, true);
    return applyReplaceScope('molecule-chart:' + type);
  }
  function chartBack(c) {
    const r = c.replaced; const it = r && byId(r.it);
    E.page.items = E.items.filter((x) => x !== c);
    if (it) hideNode(it, r.nid, false);
    E.sel = it ? [it.id] : []; E.inner = null; E.nid = null;
    draw(); commit();
  }
  /* 시나리오 이상 대상 — 미리보기에서 이상을 낼 때 이 요소부터(page.scTargets, 순서대로) */
  const isTarget = (it, nid) => !!(it && (E.page.scTargets || []).some((t) => t.it === it.id && t.nid === nid));
  function toggleTarget(it, nid) {
    const list = (E.page.scTargets || []).slice();
    const i = list.findIndex((t) => t.it === it.id && t.nid === nid);
    if (i >= 0) { list.splice(i, 1); WEMB2.toast('시나리오 이상 대상에서 뺐어요'); }
    else {
      const el = innerEl();
      /* 이름 = 요소 안의 첫 '이름 같은' 글자(숫자 · 시각 · 상태 낱말이 아닌 것) — 레이어 이름(Kpi)보다 화면 글자(C/C)가 알아보기 쉽다 */
      let name = '';
      if (el) {
        const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = tw.nextNode())) { const s = n.data.replace(/\s+/g, ' ').trim(); if (s.length >= 2 && s.length <= 24 && !/^[\d\s.,:%/+\-▲▼|]+$/.test(s) && !WEMB2.clock.isClock(s)) { name = s; break; } }
      }
      name = name || E.nodeName(el);
      list.push({ it: it.id, nid, name });
      WEMB2.toast('“' + name + '” — 시나리오 이상 대상 ' + list.length + '번 (미리보기에서 이상이 나면 여기부터)');
    }
    E.page.scTargets = list;
    markTargets(); commit({ noThumb: true }); notify('select');
  }
  function markTargets() {
    if (!els.board) return;
    els.board.querySelectorAll('.v2-sct').forEach((e) => { e.classList.remove('v2-sct'); e.removeAttribute('data-sct'); });
    (E.page && E.page.scTargets || []).forEach((t, i) => {
      const host = els.board.querySelector('.v2-item[data-id="' + CSS.escape(t.it) + '"]');
      const el = host && host.querySelector('[data-node-id="' + CSS.escape(t.nid) + '"]');
      if (el) { el.classList.add('v2-sct'); el.setAttribute('data-sct', '⚠ 이상 대상 ' + (i + 1)); }
    });
  }
  Object.assign(E, { dupNode, replaceChart, chartBack, toggleTarget, markTargets });
  /* 두 번 누르기 — 글자 요소면 그 자리에서 고치기, 텍스트 블록이면 글자 고치기 */
  function onDbl(e) {
    if (E.pinMode) return;
    /* 작은 글자는 고르는 순간 크기 손잡이가 글자를 덮는다 — 손잡이를 두 번 눌러도 글자 고치기 */
    if (E.inner && E.nid && e.target.closest('[data-h]')) return editTextInline();
    const it = itemAt(e.target);
    if (!it) return;
    if (it.t === 'text') return editPlainText(it);
    if (it.t === 'comp' && it.kind === 'scene') return startReplace(it.id);   /* 장면 자리는 두 번 눌러 바로 고르기 */
    if (!pickable(it)) return;
    const node = nodeAt(e.target, it, e);
    if (!node) return;
    const text = isTextNode(node);
    selectNodeOrItem(it, node, text);
    if (text) editTextInline();
  }
  /* 자리가 모자라 숨긴 블록(fhide) — 캔버스 왼쪽 아래에 늘 보이게 두고, 펼치면 하나씩 · 모두 다시 보이게(가장 덜 찬 열로) */
  let hidOpen = false;
  function drawHidden() {
    const box = els.hid;
    if (!box) return;
    const L = E.items.filter((i) => i.fhide && i.hide);
    box.hidden = !L.length || E.dev !== 'desktop' || E.pinMode;
    if (box.hidden) { hidOpen = false; return; }
    const sig = L.map((i) => i.id).join() + (hidOpen ? '+' : '');
    if (box.dataset.sig === sig) return;
    box.dataset.sig = sig;
    box.innerHTML = `<button class="gs-hidb" data-hid="toggle" title="틀의 칸보다 블록이 많아 글자가 너무 작아지지 않게 숨겼어요">자리가 모자라 숨긴 블록 <b>${L.length}</b>개 <i>${hidOpen ? '접기' : '보기'}</i></button>` +
      (hidOpen ? `<div class="gs-hidl"><p>칸보다 블록이 많아 숨겼어요. <b>넓은 틀</b>(4열 · 3열 + 하단)을 고르면 다시 나와요. 여기서 다시 보이게 하면 가장 덜 찬 열에 들어가요(글자가 작아질 수 있어요).</p>${L.map((i) => `<div class="gs-hidr"><span>${esc(itemName(i))}</span><button class="gs-btn sm" data-hid="${i.id}">보이기</button></div>`).join('')}<button class="gs-btn sm wide" data-hid="all">모두 보이기</button></div>` : '');
    box.onclick = (e) => {
      const b = e.target.closest('[data-hid]'); if (!b) return;
      if (b.dataset.hid === 'toggle') { hidOpen = !hidOpen; box.dataset.sig = ''; drawHidden(); return; }
      showHidden(b.dataset.hid === 'all' ? L.map((i) => i.id) : [b.dataset.hid]);
    };
  }
  function showHidden(ids) {
    ids.forEach((id) => {
      const i = byId(id);
      if (!i) return;
      delete i.hide; delete i.fhide;
      const s = E.page.layout ? defaultSlot('panel') : null;
      if (s) { i.slot = s.id; i.so = 999; }
    });
    LY().renumber(E.items);
    E.sel = ids.filter(byId); E.inner = null; E.nid = null;
    draw(); commit();
    WEMB2.toast('숨긴 블록 ' + ids.length + '개를 다시 보이게 했어요 — 칸이 좁으면 글자가 작아질 수 있어요');
  }
  E.showHidden = showHidden;
  /* 올림 표시 — 자리 찾기가 노드를 훑으므로 한 화면 그림(프레임)에 한 번만 */
  let hovRaf = 0, hovEv = null;
  function onHover(e) {
    hovEv = e;
    if (!hovRaf) hovRaf = requestAnimationFrame(() => { hovRaf = 0; hoverNow(hovEv); });
  }
  function hoverNow(e) {
    if (E.pinMode || e.buttons) return;
    let n = null, label = '';
    const itEl = e.target.closest && e.target.closest('.v2-item');
    if (itEl && els.board.contains(itEl)) {
      const it = byId(itEl.dataset.id);
      const node = pickable(it) && !e.altKey ? nodeAt(e.target, it, e) : null;
      if (node && !(E.inner === it.id && E.nid === node.getAttribute('data-node-id'))) { n = node; label = E.nodeName(node); }
      else if (!node && it && !(E.sel.includes(it.id) && !E.nid)) { n = itEl; label = itemName(it); }
    }
    if (!n) { els.hover.hidden = true; return; }
    place(els.hover, elBox(n));
    els.hover.firstElementChild.textContent = label;
    els.hover.hidden = false;
  }
  const isTextNode = (el) => !!el && (el.hasAttribute('data-molecule-text') || (!el.querySelector('[data-node-id], svg, img') && el.textContent.trim().length > 0));
  E.isTextNode = isTextNode;
  function editTextInline() {
    const el = innerEl(), it = byId(E.inner);
    if (!isTextNode(el) || !it) return;
    drawSel();
    el.contentEditable = 'plaintext-only';
    if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
    el.classList.add('gs-editing');
    el.focus();
    const r = document.createRange(); r.selectNodeContents(el);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const nid = E.nid;
    const done = (cancel) => {
      el.removeEventListener('blur', onBlur); el.removeEventListener('keydown', onK);
      el.contentEditable = 'false'; el.classList.remove('gs-editing');
      if (cancel) { const host = innerHost(); if (host) host.__key = null; draw(); return; }
      setText(it, nid, el.textContent);
    };
    const onBlur = () => done(false);
    const onK = (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); el.blur(); }
      if (ev.key === 'Escape') { ev.preventDefault(); el.removeEventListener('blur', onBlur); done(true); }
    };
    el.addEventListener('blur', onBlur); el.addEventListener('keydown', onK);
  }
  E.editTextInline = editTextInline;
  function setText(it, nid, txt) {
    if (it.t === 'text' && !nid) { if (it.text !== txt) { it.text = txt; draw(); commit(); } return; }
    /* 기본 부품 — 고친 글자를 부품 값(data)으로(오른쪽 내용 칸 · 엑셀 붙여넣기와 같은 값) */
    if (it.t === 'comp' && String(nid).indexOf(it.id + ':') === 0 && WEMB2.comps.setText(it, String(nid).slice(it.id.length + 1), txt)) { draw(); commit(); return; }
    it.edits = Object.assign({}, it.edits);
    it.edits.text = Object.assign({}, it.edits.text, { [nid]: txt });
    draw(); commit();
  }
  function hideNode(it, nid, on) {
    const b = bucket(it);
    const h = new Set(b.hide || []);
    if (on) h.add(nid); else h.delete(nid);
    b.hide = [...h];
    draw(); commit();
  }
  /* 안쪽 요소 스타일 덮어쓰기 — 스타일 패널이 부른다. val '' 이면 지운다 */
  function setNodeStyle(it, nid, prop, val, live) {
    const b = bucket(it);
    const all = Object.assign({}, b.style);
    const st = Object.assign({}, all[nid]);
    if (val === '' || val == null) delete st[prop]; else st[prop] = val;
    if (Object.keys(st).length) all[nid] = st; else delete all[nid];
    b.style = all;
    draw();
    if (!live) commit();
  }
  function editPlainText(it) {
    const el = els.board.querySelector('.v2-item[data-id="' + it.id + '"] .v2-text');
    if (!el) return;
    el.contentEditable = 'true';
    el.classList.add('gs-editing');
    el.focus();
    const r = document.createRange(); r.selectNodeContents(el);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const done = () => {
      el.removeEventListener('blur', done); el.removeEventListener('keydown', onK);
      el.contentEditable = 'false'; el.classList.remove('gs-editing');
      setText(it, null, el.innerText.replace(/\n$/, ''));
    };
    const onK = (ev) => { ev.stopPropagation(); if (ev.key === 'Escape') el.blur(); };
    el.addEventListener('blur', done); el.addEventListener('keydown', onK);
  }
  /* 이 요소 원래대로 — 지금 기기의 스타일 · 옮김 · 숨김을 걷는다(기본에서는 글자도) */
  function resetNode(it, nid) {
    const b = bucket(it);
    ['style', 'move'].concat(E.dev === 'desktop' ? ['text'] : []).forEach((k) => { if (b[k]) { b[k] = Object.assign({}, b[k]); delete b[k][nid]; } });
    if (b.hide) b.hide = b.hide.filter((n) => n !== nid);
    if (it.edits && it.edits.icon && it.edits.icon[nid]) { it.edits = Object.assign({}, it.edits); it.edits.icon = Object.assign({}, it.edits.icon); delete it.edits.icon[nid]; }
    if (it.molecules?.[nid]) delete it.molecules[nid];
    if (it.panelStyles?.[nid]) delete it.panelStyles[nid];
    draw(); commit();
  }
  Object.assign(E, { setText, hideNode, setNodeStyle, resetNode });

  /* 엑셀 표를 받을 대상 — 한 개만 고른(또는 그 안 요소를 고른) 표 · 이벤트 · 설비 상태 · KPI · 게이지 · 차트 · 메뉴 부품, 차트 블록 */
  function tableTarget() {
    const l = selItems();
    const it = E.inner ? byId(E.inner) : l.length === 1 ? l[0] : null;
    if (!it) return null;
    if (it.t === 'chart' || (E.inner === it.id && WEMB2.molecules.content.chartData(it, E.nid))) return it;
    if (it.fill && WEMB2.std && WEMB2.std.PASTE[it.fill.k]) return it;   /* AI 가 짠 표준 블록 */
    return it.t === 'comp' && WEMB2.comps.PASTE[it.kind] ? it : null;
  }
  function pasteTable(it, txt) {
    const C = WEMB2.comps;
    const rows = C.rowsOf(txt).length;
    const molecules = WEMB2.molecules.content;
    const chart = E.inner === it.id && molecules.chartData(it, E.nid);
    if (chart) {
      const data = C.fromRows('chartblock', txt, chart);
      if (data) { molecules.setChart(it, E.nid, data); draw(); commit(); }
      return;
    }
    if (it.fill) {
      /* 값 글자를 고쳐 둔 것은 새 값으로, 제목을 고친 것은 남긴다 */
      const keep = {}, host = els.board.querySelector('.v2-item[data-id="' + it.id + '"]');
      const tx = (it.edits || {}).text || {};
      Object.keys(tx).forEach((n) => { const el = host && host.querySelector(R().sel(n)); if (el && el.matches('h3, .lab')) keep[n] = tx[n]; });
      const nm = WEMB2.std.pasteRows(it, txt);
      if (!nm) { WEMB2.toast('이 블록에 넣을 수 있는 표가 아니에요'); return; }
      if (it.edits && it.edits.text) it.edits = Object.assign({}, it.edits, { text: keep });
      draw(); commit();
      WEMB2.toast('붙여 넣은 표 ' + rows + '줄로 ' + nm + (/[가-힣]$/.test(nm) && (nm.charCodeAt(nm.length - 1) - 0xac00) % 28 === 0 ? '를' : '을') + ' 바꿨어요 (Ctrl+Z 로 되돌리기)');
      return;
    }
    if (it.t === 'chart') {
      const c = C.fromRows('chartblock', txt, it.chart || {});
      if (!c) return;
      it.chart = Object.assign({}, it.chart, c);
    } else {
      const d = C.fromRows(it.kind, txt, it.data);
      if (!d) return;
      it.data = d;
    }
    draw(); commit();
    WEMB2.toast('붙여 넣은 표 ' + rows + '줄로 ' + (it.t === 'chart' ? '차트' : C.PASTE[it.kind]) + '을 바꿨어요 (Ctrl+Z 로 되돌리기)');
  }
  E.pasteTable = pasteTable;

  /* ── 명령 ── */
  let clip = null;
  function removeSel() {
    const ids = new Set(E.sel);
    E.page.items = E.items.filter((i) => !ids.has(i.id));
    E.sel = []; E.inner = null; E.nid = null;
    draw(); commit();
  }
  function paste() {
    if (!clip) return;
    /* 그룹째 복사한 것은 새 그룹이 된다(원래 그룹에 끼지 않게). 한 개만 복사된 그룹 표시는 commit 의 tidyGroups 가 지운다 */
    const gmap = {};
    const copies = clip.map((c) => {
      const n = Object.assign(JSON.parse(JSON.stringify(c)), { id: WEMB2.store.uid('it'), x: c.x + 24, y: c.y + 24, lock: false });
      if (c.g) {
        /* 고리(안 → 바깥)를 통째로 새 id 로. 하나만 든 바깥 그룹은 tidyGroups 가 풀어 준다 */
        const ch = chainOf(c.g).length ? chainOf(c.g) : [c.g];
        E.page.groups = Object.assign({}, E.page.groups);
        ch.forEach((x) => { if (!gmap[x]) gmap[x] = WEMB2.store.uid('grp'); });
        ch.forEach((x) => { if (!E.page.groups[gmap[x]]) E.page.groups[gmap[x]] = { name: groupName(x) + ' 사본', parent: parentOf(x) ? gmap[parentOf(x)] : null }; });
        n.g = gmap[c.g];
      }
      return n;
    });
    clip = copies.map((c) => JSON.parse(JSON.stringify(c)));
    copies.forEach((c) => E.items.push(c));
    E.sel = copies.map((c) => c.id); E.inner = null;
    draw(); commit();
  }
  function duplicate() { const l = selItems(); if (!l.length) return; clip = JSON.parse(JSON.stringify(l)); paste(); }
  function zorder(how) {
    const arr = E.items, ids = new Set(E.sel);
    const sel = arr.filter((i) => ids.has(i.id)), rest = arr.filter((i) => !ids.has(i.id));
    if (how === 'top') E.page.items = rest.concat(sel);
    else if (how === 'bottom') E.page.items = sel.concat(rest);
    else {
      const a = arr.slice();
      const order = how === 'up' ? [...a.keys()].reverse() : [...a.keys()];
      order.forEach((i) => {
        const j = how === 'up' ? i + 1 : i - 1;
        if (j < 0 || j >= a.length || !ids.has(a[i].id) || ids.has(a[j].id)) return;
        [a[i], a[j]] = [a[j], a[i]];
      });
      E.page.items = a;
    }
    draw(); commit();
  }
  function align(how) {
    const src = selItems().filter((i) => !i.lock);
    if (!src.length) return;
    const bb = src.length > 1 ? bbox(src) : { x: 0, y: 0, w: E.W, h: E.H };
    const list = src.map(geoTarget);
    list.forEach((i) => {
      if (how === 'l') i.x = bb.x; if (how === 'r') i.x = bb.x + bb.w - i.w; if (how === 'c') i.x = Math.round(bb.x + (bb.w - i.w) / 2);
      if (how === 't') i.y = bb.y; if (how === 'b') i.y = bb.y + bb.h - i.h; if (how === 'm') i.y = Math.round(bb.y + (bb.h - i.h) / 2);
    });
    if ((how === 'dh' || how === 'dv') && list.length > 2) {
      const hz = how === 'dh';
      const s = list.slice().sort((a, b) => (hz ? a.x - b.x : a.y - b.y));
      const gap = ((hz ? bb.w : bb.h) - s.reduce((n, i) => n + (hz ? i.w : i.h), 0)) / (s.length - 1);
      let p = hz ? bb.x : bb.y;
      s.forEach((i) => { if (hz) i.x = Math.round(p); else i.y = Math.round(p); p += (hz ? i.w : i.h) + gap; });
    }
    draw(); commit();
  }
  function select(ids) { E.sel = ids; E.inner = null; E.nid = null; draw(); notify('select'); }
  Object.assign(E, { removeSel, paste, duplicate, zorder, align, select });

  /* ── 페이지 ── */
  function addPage(name, silent) {
    const g = WEMB2.store.newPage(name || '화면 ' + (E.P.pages.length + 1));
    E.P.pages.splice(E.pi + 1, 0, g);
    E.pi += 1;
    E.sel = []; E.inner = null; E.nid = null;
    resetBoard();
    if (!silent) { draw(); commit(); }
    notify('pages');
  }
  function resetBoard() { els.board.__v2map = null; els.board.innerHTML = ''; }
  function gotoPage(i) {
    if (!E.P || i === E.pi || i < 0 || i >= E.P.pages.length) return;
    E.pi = i; E.sel = []; E.inner = null; E.nid = null;
    const re = relayOld();
    resetBoard(); draw(); notify('pages');
    if (re) { commit(); WEMB2.toast('이 화면을 새 배치 규칙으로 다시 앉혔어요'); }
  }
  function dupPage(i) {
    const c = JSON.parse(JSON.stringify(E.P.pages[i]));
    c.id = WEMB2.store.uid('pg'); c.name += ' 사본'; c.pins = [];
    c.items.forEach((it) => { it.id = WEMB2.store.uid('it'); });
    E.P.pages.splice(i + 1, 0, c);
    E.pi = i + 1; E.sel = [];
    resetBoard(); draw(); commit(); notify('pages');
  }
  async function delPage(i) {
    if (E.P.pages.length === 1) return WEMB2.toast('화면은 한 장 이상 있어야 해요', 'warn');
    if (E.P.pages[i].items.length && !(await WEMB2.confirm('“' + E.P.pages[i].name + '” 화면을 지울까요?', '되돌리기(Ctrl+Z)로 다시 살릴 수 있어요.'))) return;
    E.P.pages.splice(i, 1);
    E.pi = Math.min(E.pi >= i && E.pi > 0 ? E.pi - 1 : E.pi, E.P.pages.length - 1);
    E.sel = []; resetBoard(); draw(); commit(); notify('pages');
  }
  function movePage(from, to) {
    const cur = E.P.pages[E.pi];
    const [m] = E.P.pages.splice(from, 1);
    E.P.pages.splice(to, 0, m);
    E.pi = E.P.pages.indexOf(cur);
    commit({ noThumb: true }); notify('pages');
  }
  Object.assign(E, { addPage, gotoPage, dupPage, delPage, movePage });
  E.setSize = (w, h) => { E.P.size = { w, h }; zoom = null; fit(); draw(); commit(); };
  /* 프로젝트 테마 바꾸기 — 모든 블록이 이 테마를 따른다(기본이 라이트인 템플릿의 항목 테마도 지움) */
  E.setTheme = (m) => { E.P.theme = m; E.P.pages.forEach((pg) => pg.items.forEach((i) => { delete i.theme; })); applyGlobals(); draw(); commit(); };
  /* 넣는 블록의 기본 테마가 프로젝트와 다르면 항목에 적는다 */
  const themeFor = (s) => (s && s.defTheme === 'light' && E.P.theme !== 'light' ? 'light' : undefined);   /* 기본이 라이트인 것만 */

  /* ── 피드백 핀 ── */
  function setPinMode(on) {
    if (on && E.dev !== 'desktop') { WEMB2.toast('피드백 핀은 기본 화면에서 꽂아요 — 위 기기 단추에서 기본을 고르세요', 'warn'); return; }
    E.pinMode = on;
    if (on && E.inner) exitInner();
    root.classList.toggle('pin-mode', on);
    $('#gsPinBtn', root).classList.toggle('on', on);
    drawSel();
  }
  E.setPinMode = setPinMode;
  function addPin(at) {
    const pin = { id: WEMB2.store.uid('pn'), x: Math.round(at.x), y: Math.round(at.y), text: '', done: false, at: new Date().toISOString() };
    E.page.pins.push(pin);
    drawPins(); openPin(pin, true);
  }
  function drawPins() {
    if (!root) return;
    if (E.dev !== 'desktop') { els.pins.innerHTML = ''; return; }
    els.pins.innerHTML = E.page.pins.map((p, i) => `<button class="gs-pin${p.done ? ' done' : ''}" data-pin="${p.id}" style="left:${p.x}px;top:${p.y}px" title="${esc(p.text)}">${i + 1}</button>`).join('');
    els.pins.querySelectorAll('[data-pin]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); openPin(E.page.pins.find((p) => p.id === b.dataset.pin)); }));
  }
  function openPin(pin, fresh) {
    if (!pin) return;
    els.pins.querySelectorAll('.gs-pinpop').forEach((x) => x.remove());
    const pop = document.createElement('div');
    pop.className = 'gs-pinpop';
    pop.style.left = pin.x + 'px'; pop.style.top = pin.y + 'px';
    pop.innerHTML = `<textarea rows="3" placeholder="고객 의견 · 고칠 점">${esc(pin.text)}</textarea>
      <div class="gs-row"><label class="gs-chk"><input type="checkbox"${pin.done ? ' checked' : ''}> 반영 완료</label><span class="gs-sp"></span><button class="gs-link danger" data-x>삭제</button><button class="gs-btn primary sm" data-ok>확인</button></div>`;
    els.pins.appendChild(pop);
    const ta = pop.querySelector('textarea'), chk = pop.querySelector('input');
    const finish = (del) => {
      if (del || (fresh && !ta.value.trim())) E.page.pins = E.page.pins.filter((p) => p.id !== pin.id);
      else { pin.text = ta.value.trim(); pin.done = chk.checked; }
      pop.remove(); drawPins(); commit({ noThumb: true });
    };
    pop.addEventListener('pointerdown', (e) => e.stopPropagation());
    pop.querySelector('[data-ok]').onclick = () => finish(false);
    pop.querySelector('[data-x]').onclick = () => finish(true);
    ta.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(false); } if (e.key === 'Escape') finish(false); });
    setTimeout(() => ta.focus(), 0);
  }
  E.openPin = (gi, id) => { gotoPage(gi); openPin(E.page.pins.find((p) => p.id === id)); };

  /* ── 도구 막대 ── */
  function bindToolbar() {
    const inspectorToggle = $('#gsInspectorToggle', root);
    inspectorToggle.onclick = () => narrowInspector(inspectorToggle.getAttribute('aria-expanded') !== 'true');
    $('#gsZoom', root).addEventListener('click', (e) => { const b = e.target.closest('[data-z]'); if (!b) return; if (b.dataset.z === 'fit') setZoom(null); else stepZoom(b.dataset.z === 'in' ? 1 : -1); });
    $('#gsDev', root).addEventListener('click', (e) => { const b = e.target.closest('[data-dev]'); if (b) setDevice(b.dataset.dev); });
    $('#gsOutline', root).classList.toggle('on', E.outline);
    /* 윤곽선 보기 — 블록과 템플릿 안 모든 레이어(data-node-id)에 점선. 켠 상태는 다음에 열어도 이어진다 */
    $('#gsOutline', root).onclick = () => { E.outline = !E.outline; localStorage.setItem('wembs-outline', E.outline ? '1' : '0'); $('#gsOutline', root).classList.toggle('on', E.outline); draw(); WEMB2.toast(E.outline ? '윤곽선 보기 — 모든 레이어에 점선을 그려요' : '윤곽선 끔'); };
    $('#gsPinBtn', root).onclick = () => setPinMode(!E.pinMode);
    $('#gsPreview', root).onclick = () => WEMB2.present.start(E.P, E.pi);
    $('#gsFull', root).onclick = () => { const c = root.querySelector('.gs-center'); if (document.fullscreenElement) document.exitFullscreen(); else c.requestFullscreen && c.requestFullscreen().catch(() => {}); };
    $('#gsCode', root).onclick = () => WEMB2.code.show(E);
    $('#gsShowCode', root).onclick = () => WEMB2.code.show(E);
    const pop = $('#gsExpPop', root);
    $('#gsExport', root).onclick = (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; };
    root.addEventListener('click', (e) => { if (!e.target.closest('#gsExport')) pop.hidden = true; });
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ex]'); if (!b) return;
      if (b.dataset.ex === 'file') WEMB2.store.exportFile(E.P);
      if (b.dataset.ex === 'md') WEMB2.code.feedbackMd(E.P);
      if (b.dataset.ex === 'png') WEMB2.code.png(E);
      if (b.dataset.ex === 'html') WEMB2.code.downloadHtml(E);
      /* Figma 로 옮기기 — 레이어로 바꾼 .fig(app/js/figma.js), Figma 에 끌어다 놓으면 새 파일로 열린다 */
      if (b.dataset.ex === 'fig' || b.dataset.ex === 'figall') WEMB2.figma.exportFig(E, { all: b.dataset.ex === 'figall' });
    });
    $('#gsClear', root).onclick = async () => {
      if (!E.items.length) return;
      if (await WEMB2.confirm('이 화면을 비울까요?', '“' + E.page.name + '” 의 항목 ' + E.items.length + '개를 지워요. 되돌리기(Ctrl+Z)로 살릴 수 있어요.', '비우기')) {
        E.page.items = []; E.sel = []; E.inner = null; resetBoard(); draw(); commit();
      }
    };
    $('#gsSave', root).onclick = () => E.saveNow();
    $('#gsUndo', root).onclick = () => travel(-1);
    $('#gsRedo', root).onclick = () => travel(1);
    $('#gsMode', root).onclick = () => E.setTheme(E.P.theme === 'light' ? 'dark' : 'light');
    const nm = $('#gsName', root);
    nm.value = E.P.name;
    nm.addEventListener('change', () => { E.P.name = nm.value.trim() || '이름 없는 프로젝트'; nm.value = E.P.name; document.title = E.P.name + ' — WEMB Studio V2'; commit({ noThumb: true }); });
    E.on(() => {
      if (!root) return;
      $('#gsUndo', root).disabled = !E.canUndo();
      $('#gsRedo', root).disabled = !E.canRedo();
      $('#gsSaved', root).textContent = E.saved || '';
    });
  }

  /* ── 키보드 ── */
  function bindKeys() { if (!bindKeys.on) { bindKeys.on = true; document.addEventListener('keydown', onKey, true); } }
  function onKey(e) {
    if (!root || !root.isConnected || WEMB2.present.on() || document.querySelector('.gs-modal') || e.isComposing) return;
    const ae = document.activeElement;
    const typing = /INPUT|TEXTAREA|SELECT/.test(ae.tagName) || ae.isContentEditable;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    if (k === 'Escape' && (E.rep || E.repScope) && (!typing || ae.matches('#gsQ, #gsRepLib'))) { e.preventDefault(); endReplace(); return; }
    if (typing) return;
    if (!mod && (k === 'Enter' || k === ' ') && ae.matches('button, a[href], [role="button"]')) return;
    if (k === 'F5' || (mod && k === 'Enter')) { e.preventDefault(); WEMB2.present.start(E.P, E.pi); return; }
    if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); travel(e.shiftKey ? 1 : -1); return; }
    if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); travel(1); return; }
    if (mod && k === '0') { e.preventDefault(); setZoom(null); return; }
    if (mod && (k === '=' || k === '+')) { e.preventDefault(); stepZoom(1); return; }
    if (mod && k === '-') { e.preventDefault(); stepZoom(-1); return; }
    if (mod && k === 's') { e.preventDefault(); E.saveNow(); return; }
    if (k === 'Escape') {
      if (!$('#gsMore', root).hidden) return closeMore();
      if (E.pinMode) return setPinMode(false);
      if (E.closeNarrowInspector()) { $('#gsInspectorToggle', root).focus(); return; }
      if (E.inner) return selectParent();
      /* 그룹 안 블록 하나를 고르고 있으면 Esc = 그룹 통째로 */
      const one = E.sel.length === 1 && byId(E.sel[0]);
      if (one && one.g) { E.sel = members(one.g).map((m) => m.id); drawSel(); notify('select'); return; }
      const sg = selGroup(), up = sg && parentOf(sg);
      if (up) { E.sel = members(up).map((m) => m.id); drawSel(); notify('select'); return; }
      E.sel = []; drawSel(); notify('select'); return;
    }
    /* 그룹 — Ctrl+G 묶기 · Ctrl+Shift+G 풀기(브라우저 '다음 찾기'를 막는다). 요소를 고르고 있으면 그 블록 기준 */
    if (mod && (k === 'g' || k === 'G' || e.code === 'KeyG')) { e.preventDefault(); if (e.shiftKey) ungroup(); else group(); return; }
    if (E.inner) {
      const it = byId(E.inner);
      if ((k === 'Delete' || k === 'Backspace') && E.nid && it) { e.preventDefault(); hideNode(it, E.nid, true); E.nid = null; drawSel(); notify('select'); }
      if (k === 'Enter' && E.nid) { e.preventDefault(); editTextInline(); }
      if (/^Arrow/.test(k) && E.nid && it) {
        e.preventDefault();
        const d = e.shiftKey ? 10 : 1, m = Object.assign({ x: 0, y: 0 }, (bucketRead(it).move || {})[E.nid]);
        if (k === 'ArrowLeft') m.x -= d; if (k === 'ArrowRight') m.x += d; if (k === 'ArrowUp') m.y -= d; if (k === 'ArrowDown') m.y += d;
        const bk = bucket(it);
        bk.move = Object.assign({}, bk.move, { [E.nid]: m });
        syncBoard(); drawSel(); notify('geom');
        clearTimeout(onKey.t); onKey.t = setTimeout(() => commit(), 300);
      }
      if (mod && (k === 'z' || k === 'y')) return;
      return;
    }
    if (k === 'c' && !mod) { setPinMode(!E.pinMode); return; }
    if (mod && k === 'a') { e.preventDefault(); E.sel = E.items.filter((i) => !i.lock && !i.hide).map((i) => i.id); drawSel(); notify('select'); return; }
    /* 표를 받을 부품을 골랐으면 붙여넣기 이벤트로 넘긴다(엑셀 표 · 없으면 그 안에서 블록 붙여넣기) */
    if (mod && k === 'v') { if (clip && !tableTarget()) { e.preventDefault(); paste(); } return; }
    const list = selItems();
    if (!list.length) return;
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeSel(); return; }
    if (mod && k === 'c') { e.preventDefault(); clip = JSON.parse(JSON.stringify(list)); WEMB2.toast(list.length + '개 복사'); return; }
    if (mod && k === 'x') { e.preventDefault(); clip = JSON.parse(JSON.stringify(list)); removeSel(); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
    if (mod && k === ']') { e.preventDefault(); zorder(e.shiftKey ? 'top' : 'up'); return; }
    if (mod && k === '[') { e.preventDefault(); zorder(e.shiftKey ? 'bottom' : 'down'); return; }
    if (k === 'Enter' && list.length === 1 && pickable(list[0])) { e.preventDefault(); enterInner(list[0].id, null); return; }
    if (/^Arrow/.test(k)) {
      e.preventDefault();
      const d = e.shiftKey ? 10 : 1;
      list.filter((i) => !i.lock).map(geoTarget).forEach((i) => {
        if (k === 'ArrowLeft') i.x -= d; if (k === 'ArrowRight') i.x += d;
        if (k === 'ArrowUp') i.y -= d; if (k === 'ArrowDown') i.y += d;
      });
      syncBoard(); drawSel(); notify('geom');
      clearTimeout(onKey.t); onKey.t = setTimeout(() => commit(), 300);
    }
  }

  return E;
})();
