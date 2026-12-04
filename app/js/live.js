/* ── 미리보기 실시간 층 — 미리보기(발표)를 실제로 데이터를 받아 돌아가는 관제 화면처럼 ──

   1) 템플릿 라이브 층: 화면 한 장(템플릿) 블록이면 V1 의 그 템플릿 라이브 스크립트(src/<템플릿>-live.js 의 initXxx(root))를 켠다.
      손으로 쓴 것이라 시계 · 차트 움직임 · 마우스 오버 · 눌림(메뉴 · 탭 · 표 줄 · 팝업)까지 템플릿에 맞게 돈다.
      화면 모듈을 실을 때(js/core/tpl-modules.js) 라이브 파일도 같이 실린다.
   2) 공통 실시간 층: 라이브 스크립트가 없는 블록(패널 · 차트 · 분자 · WEMB 표준 화면 · SVG 에셋)에 얹는다.
      · 시계 — 헤더 자리(위쪽) · 큰 글자의 날짜 · 시각이 지금으로 흐른다(요일도)
      · 숫자 — 지표 숫자가 원래 값 둘레에서 오르내린다(자리수 · 쉼표 · 단위 · 소수 자리 유지, 숫자가 굴러 바뀜)
      · 꺾은선 · 영역 — 선이 왼쪽으로 흐르고 새 값이 오른쪽에서 들어온다(같은 계열의 선 · 영역은 같이)
      · 막대 — 높이가 바뀐다(바닥 고정) · 도넛 · 게이지 — 채움이 조금씩 바뀐다
      · 마우스 — 단추 · 탭 · 메뉴 · 표 줄 · 칩에 오버 · 눌림 반응
   사람이 고친 글자(edits.text)는 건드리지 않는다. 미리보기를 끝내거나 화면을 넘기면 모두 멈추고 지운다. */
WEMB2.live = (function () {
  const BY_BUILD = { buildSkhynixHub: 'initSkhynixHub', buildSkhynixHvac: 'initSkhynixHvac' };
  const SPECIAL = { lselectric: 'initLsElectric' };
  const cap = (s) => s.replace(/(^|-)([a-z])/g, (m, a, b) => b.toUpperCase());
  /* 화면 접두어 → 라이브 init · dispose 함수 이름 */
  function liveFns(px) {
    const S = WEMB2.stock.SCREENS[px];
    if (!S || !S.build) return null;
    const M = window.WEMB && WEMB.tplModules;
    if (BY_BUILD[S.build]) return { init: BY_BUILD[S.build], dispose: BY_BUILD[S.build].replace('init', 'dispose') };
    const tpl = M && M.tplOf ? M.tplOf(S.build) : null;
    if (!tpl) return null;
    const init = SPECIAL[tpl] || 'init' + cap(tpl);
    return { init, dispose: init.replace('init', 'dispose') };
  }

  let runs = [];   /* 지금 켜진 것 — { stop() } */
  const timers = new Set();
  const every = (ms, fn) => { const t = setInterval(() => { try { fn(); } catch (e) {} }, ms); timers.add(t); return t; };
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); try { fn(); } catch (e) {} }, ms); timers.add(t); return t; };

  /* ── 화면 옮기기 — V1 라이브 스크립트는 메뉴를 누르면 window.__goto<템플릿>Scene(장면) 을 부른다(없으면 V1 페이지 주소로 넘어가 미리보기가 꺼진다).
     미리보기 동안 이 훅을 받아 장면 → 화면 빌더(app/live/live-scenes.js) → 그 화면이 깔린 프로젝트 페이지로 넘긴다 */
  const HOOKS = {
    __gotoBemsScene: 'bems', __gotoCcppScene: 'ccpp', __gotoDatacenterScene: 'datacenter', __gotoDrawingScene: 'drawing', __gotoFemsScene: 'fems',
    __gotoGasmonScene: 'gasmon', __gotoIndparkScene: 'indpark', __gotoLsScene: 'lselectric', __gotoNewbizScene: 'newbiz', __gotoOfficeScene: 'office',
    __gotoOneviewScene: 'oneview', __gotoPlantdpScene: 'plantdp', __gotoPoscoScene: 'posco', __gotoSecmonScene: 'secmon', __gotoShinhanScene: 'shinhan',
    __gotoStatcomScene: 'statcom', __gotoWnmsScene: 'wnms', __gotoWooriScene: 'woori', __openHanaScreen: 'hana', __openHanjinScreen: 'hanjin', __openPoscoScreen: 'posco',
  };
  let navHooked = false;
  function installNav(project, goPage) {
    navHooked = true;
    Object.keys(HOOKS).forEach((h) => {
      window[h] = (scene) => {
        const tpl = HOOKS[h];
        const build = ((window.__LIVE_SCENES || {})[tpl] || {})[scene];
        const SC = WEMB2.stock.SCREENS;
        const px = build && Object.keys(SC).find((p) => SC[p].build === build);
        const idx = px ? project.pages.findIndex((pg) => pg.items.some((it) => it.ref === 'scr:' + px && !it.hide)) : -1;
        if (idx >= 0) { goPage(idx); return; }
        const name = px ? String(SC[px].title || px).split(/\s+[—-]\s+/).pop() : scene;
        WEMB2.toast('“' + name + '” 화면은 이 프로젝트에 없어요 — 블록 › 화면에서 페이지로 넣으면 눌렀을 때 그 화면으로 넘어가요');
      };
    });
  }
  function removeNav() { if (!navHooked) return; navHooked = false; Object.keys(HOOKS).forEach((h) => { try { delete window[h]; } catch (e) { window[h] = undefined; } }); }

  /* ── 시나리오(왼쪽 레일 '시나리오' · 미리보기 아래 막대) — 실시간 데이터를 손으로 연출한다 ──
     mode  : normal 정상(초록) · warning 경고(파랑) · minor 주의(노랑) · major 경계(주황) · critical 위험(빨강)
             — 상태 글자 · 색 · 화면 빛 · 지표 값 · 새 이벤트 등급. 경고~위험은 '이상'을 만들고, 화면 전체 경보(빛 · 경보 창)는 위험에서만 — 경고 · 주의 · 경계는 조치 막대 · 알림만
     vol   : 숫자 · 차트 변동 폭 배수(0.25 ~ 3) · speed : 흐름 속도 배수(0.5 ~ 3)
     every : 새 이벤트 간격(초, 0 = 끔) · clock : 'now' 지금 시각 | 'fixed' at(HH:MM)부터 흐름 */
  const SC_DEF = { mode: 'normal', vol: 1, speed: 1, every: 8, clock: 'now', at: '09:00' };
  const normSc = (x) => {
    const o = Object.assign({}, SC_DEF, x || {});
    o.mode = ({ caution: 'minor', alarm: 'critical', fault: 'critical' })[o.mode] || o.mode;
    if (!/^(normal|warning|minor|major|critical)$/.test(o.mode)) o.mode = 'normal';
    o.vol = Math.max(0.25, Math.min(3, +o.vol || 1)); o.speed = Math.max(0.5, Math.min(3, +o.speed || 1));
    o.every = Math.max(0, Math.min(120, +o.every || 0)); if (!/^\d{1,2}:\d{2}$/.test(o.at)) o.at = '09:00';
    return o;
  };
  let SC = normSc(), liveBox = null, chartTimer = 0, clockT0 = Date.now(), clockBase = 0;
  function setClockBase() {
    clockT0 = Date.now();
    const [h, m] = SC.at.split(':').map(Number);
    const d = new Date(); d.setHours(h, m, 0, 0); clockBase = d.getTime();
  }
  const clockNow = () => (SC.clock === 'fixed' ? new Date(clockBase + (Date.now() - clockT0)) : new Date());
  function schedule() {
    if (chartTimer) { clearInterval(chartTimer); timers.delete(chartTimer); }
    chartTimer = every(Math.round(1700 / SC.speed), chartTick);
  }
  /* 시나리오 바꾸기(미리보기 중에도) */
  function setScenario(x) {
    const prevClock = SC.clock + SC.at, prevMode = SC.mode;
    SC = normSc(x);
    if (prevClock !== SC.clock + SC.at) setClockBase();
    const up = liveBox && rank(SC.mode) > rank(prevMode);
    if (liveBox) { schedule(); applyMode(up); clockTick(); }
    return SC;
  }

  /* ── 시작 · 멈춤 ── */
  function start(box, project, page, goPage) {
    stop();
    SC = normSc(project && project.scenario);
    setClockBase();
    liveBox = box;
    session = { project, page, pi: project ? project.pages.indexOf(page) : 0, goPage };
    if (goPage) installNav(project, goPage);
    box.classList.add('v2-live');
    const items = new Map((page.items || []).map((it) => [it.id, it]));
    box.querySelectorAll('.v2-item').forEach((el) => {
      const it = items.get(el.dataset.id);
      const inner = el.firstElementChild;
      if (!it || !inner || it.hide) return;
      /* 표준 화면 패널의 떠오름 애니메이션(편집에선 멈춰 둠)을 다시 켠다 */
      inner.querySelectorAll('[data-std-still]').forEach((e) => e.removeAttribute('data-std-still'));
      let liveOn = false;
      const s = it.t === 'stock' && WEMB2.stock.get(it.ref);
      if (s && s.cat === 'screen') {
        const f = liveFns(s.px);
        const root = inner.firstElementChild;
        if (f && root && typeof window[f.init] === 'function') {
          try {
            window[f.init](root);
            liveOn = true;
            runs.push({ stop: () => { try { if (typeof window[f.dispose] === 'function') window[f.dispose](root); } catch (e) {} } });
            /* 라이브가 다시 찍은 글자 위로 사람이 고친 글자를 되살린다 */
            if (it.edits && it.edits.text) WEMB2.render.applyEdits(inner, it);
          } catch (e) { console.warn('[v2 live]', s.px, e); }
        }
      }
      if (!liveOn) { generic(inner, it, box, null); return; }
      /* 라이브 스크립트는 템플릿마다 하는 일이 달라(어떤 것은 시계 · 클릭만) 숫자 · 차트 흐름이 빠질 수 있다.
         그래서 2.5초 동안 라이브가 직접 바꾸는 노드를 지켜본 뒤, 그것만 빼고 공통 층을 더 얹는다 */
      /* 글자를 바꾼 노드 · 자식을 갈아 끼운 노드 · 그림 속성(d · 높이 · 점선)을 바꾼 노드를 따로 적는다 — 바깥 묶음의 배치 · 클래스 변경까지 세면 화면 전체가 빠진다 */
      const touched = { chr: new Set(), kids: new Set(), attr: new Set() };
      const GEO = /^(d|points|height|width|y|x|stroke-dashoffset|stroke-dasharray|transform)$/;
      const mo = new MutationObserver((ms) => ms.forEach((m) => {
        if (m.type === 'characterData') touched.chr.add(m.target);
        else if (m.type === 'childList') touched.kids.add(m.target);
        else if (m.type === 'attributes' && (GEO.test(m.attributeName) || (m.attributeName === 'style' && m.target.childElementCount === 0))) touched.attr.add(m.target);
      }));
      mo.observe(inner, { subtree: true, characterData: true, attributes: true, childList: true });
      later(2500, () => { mo.disconnect(); generic(inner, it, box, touched); });
      runs.push({ stop: () => mo.disconnect() });
    });
    clockTick();
    every(1000, clockTick);
    every(400, numberTick);
    schedule();
    every(1000, feedTick);
    /* 상황 빛 · 알약을 얹을 층 — 라이브 노드 둘러보기(2.5초) 뒤에 상태 글자까지 다 모이면 한 번 더 */
    const fx = document.createElement('div'); fx.className = 'v2-sc-fx'; box.appendChild(fx);
    applyMode();
    /* 라이브 노드 둘러보기(2.5초) 뒤 — 상태 글자까지 모인 다음 상황 적용 · 이상 만들기, 다른 쪽에서 '위치로 이동'해 왔으면 확대 */
    later(2700, () => {
      const first = !anomalies.some((x) => x.pi === session.pi);
      applyMode(first);
      if (pendingFocus) { const an = anomalies.find((x) => x.id === pendingFocus); pendingFocus = null; if (an) focusAn(an); }
    });
  }
  function stop() {
    removeNav();
    runs.forEach((r) => r.stop());
    runs = [];
    timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
    timers.clear();
    clocks = []; nums = []; lines = []; bars = []; rings = []; feeds = []; statuses = [];
    chartTimer = 0;
    unfocus();
    const pr = presentRoot(); if (pr) pr.querySelectorAll('.v2-alarm, .v2-al-toast').forEach((e) => e.remove());
    if (liveBox) { liveBox.removeAttribute('data-sc'); liveBox.querySelectorAll('.v2-sc-fx, .v2-sc-pill, .v2-sc-banner').forEach((e) => e.remove()); }
    liveBox = null;
  }

  /* ── 공통 실시간 층 ── */
  let clocks = [], nums = [], lines = [], bars = [], rings = [], feeds = [], statuses = [];
  const editedSet = (it) => new Set(Object.keys((it.edits && it.edits.text) || {}));
  function generic(inner, it, box, touched) {
    const host = inner.closest('.v2-item'); if (host && !touched) host.classList.add('v2-gen');
    /* 라이브 스크립트가 맡은 노드(또는 그 안) — 공통 층이 같이 건드리면 서로 덮는다 */
    const owned = (el) => {
      if (!touched) return false;
      if (touched.chr.has(el) || touched.attr.has(el) || touched.kids.has(el)) return true;   /* kids = 라이브가 자식을 넣고 빼는 목록 */
      /* 자식을 갈아 끼운 곳(목록 다시 그리기 · 칸 글자 바꾸기)은 세 단계 위까지 */
      for (let q = el.parentNode, d = 0; q && q !== inner && d < 3; q = q.parentNode, d++) if (touched.kids.has(q)) return true;
      return false;
    };
    const edited = editedSet(it);
    const isEdited = (el) => { const n = el.closest && el.closest('[data-node-id]'); return n && edited.has(n.getAttribute('data-node-id')); };
    const top0 = box.getBoundingClientRect().top, k = box.getBoundingClientRect().height / box.offsetHeight || 1;
    /* 글자 */
    const walker = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT);
    let tn;
    const found = [], cand = [], plain = [];
    const clockSet = new Set(WEMB2.clock.find(inner));
    const left0 = box.getBoundingClientRect().left;
    while ((tn = walker.nextNode())) { const t = tn.data.trim(); if (t && t.length < 40) found.push(tn); }
    found.forEach((node) => {
      const el = node.parentElement;
      if (!el || isEdited(el) || el.closest('svg defs') || owned(node)) return;
      const t = node.data.trim();
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) || 12;
      const y = (el.getBoundingClientRect().top - top0) / k;
      if (clockSet.has(node)) { clocks.push({ node, src: node.data }); return; }
      if (STATUS_RE.test(t) && !el.closest('.v2-sc-pill, .v2-sc-banner') && !headLike(el)) { statuses.push({ node, src: node.data, el, r: Math.random() }); return; }
      if (/^-?\d+(\.\d+)?%?$/.test(t)) { const r = el.getBoundingClientRect(); plain.push({ el, v: parseFloat(t), x: (r.left + r.width / 2 - left0) / k, l: (r.left - left0) / k, r: (r.right - left0) / k, y: (r.top + r.height / 2 - top0) / k, fs }); }
      const num = parseNum(t);
      if (num && fs >= 11 && !axisLike(el)) cand.push(Object.assign(num, { node, el, cur: num.v, walk: 0, sens: num.pct || Math.random() < 0.4, due: Date.now() + 800 + Math.random() * 3000, lead: node.data.match(/^\s*/)[0], tail: node.data.match(/\s*$/)[0] }));
    });
    /* 축 눈금 — 같은 줄(가로축) 또는 같은 칸(세로축)에 셋 이상 늘어선 숫자가 거의 등간격이면 축이다(0 · 25 · 51 · 76 · 102 · 1 2 3 … 14) */
    const axisEls = new Set();
    const isProg = (vs) => { if (vs.length < 3) return false; const d = vs.slice(1).map((v, i) => v - vs[i]); const m = d.reduce((a, b) => a + b, 0) / d.length; return Math.abs(m) > 0 && d.every((x) => Math.sign(x) === Math.sign(m) && Math.abs(x - m) <= Math.abs(m) * 0.2 + 0.5); };
    const scan = (key, ord) => {
      const groups = new Map();
      plain.forEach((p) => { const g = Math.round(p[key] / 3) + '|' + p.fs; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(p); });
      groups.forEach((arr) => { if (arr.length < 3) return; arr.sort((a, b) => a[ord] - b[ord]); if (isProg(arr.map((p) => p.v))) arr.forEach((p) => axisEls.add(p.el)); });
    };
    scan('y', 'x');   /* 가로축 — 같은 높이, 왼쪽 → 오른쪽 */
    scan('x', 'y');   /* 세로축 — 같은 칸, 위 → 아래 */
    scan('l', 'y'); scan('r', 'y');   /* 세로축 — 왼쪽 · 오른쪽 정렬(숫자 폭이 달라 가운데가 어긋난 것) */
    for (let i = cand.length - 1; i >= 0; i--) if (axisEls.has(cand[i].el)) cand.splice(i, 1);
    /* 축 눈금 — 같은 묶음 안 숫자 셋 이상이 등차(0 · 25 · 50 · 75 · 100)면 빼기 */
    const byGroup = new Map();
    cand.forEach((n) => { const g = (n.el.parentElement && n.el.parentElement.parentElement) || n.el; if (!byGroup.has(g)) byGroup.set(g, []); byGroup.get(g).push(n); });
    byGroup.forEach((arr) => {
      if (arr.length >= 3) {
        const vs = arr.map((n) => n.v).sort((a, b) => a - b), d0 = vs[1] - vs[0];
        if (d0 > 0 && vs.every((v, i) => i === 0 || Math.abs(v - vs[i - 1] - d0) < 1e-6)) return;
      }
      arr.forEach((n) => { if (nums.length < 200) nums.push(n); });
    });
    /* 이벤트 · 알람 목록 — 시각이 든 줄이 셋 이상 늘어선 목록은 새 줄이 위에서 들어온다 */
    findFeeds(inner, owned).forEach((fd) => feeds.push(fd));
    /* 꺾은선 · 영역(SVG path · polyline) */
    inner.querySelectorAll('svg path, svg polyline').forEach((p) => {
      if (p.closest('defs, mask, clipPath, pattern, marker, symbol') || owned(p)) return;
      const s = p.tagName.toLowerCase() === 'polyline' ? seriesFromPoints(p) : seriesFromPath(p);
      if (s) lines.push(s);
    });
    /* 막대(DOM · SVG rect) */
    findBars(inner).forEach((b) => { if (!owned(b.el)) bars.push(b); });
    findFills(inner).forEach((b) => { if (!owned(b.el) && !bars.some((x) => x.el === b.el || x.el.contains(b.el) || b.el.contains(x.el))) bars.push(b); });
    /* 도넛 · 게이지 — 점선 길이로 그린 원 */
    inner.querySelectorAll('svg circle, svg path').forEach((c) => {
      const cs = getComputedStyle(c);
      if (cs.strokeDasharray === 'none' || cs.stroke === 'none' || owned(c)) return;
      const arr = cs.strokeDasharray.split(/[ ,]+/).map(parseFloat).filter((n) => !isNaN(n));
      if (arr.length < 2 || arr[0] < 4) return;
      const off = parseFloat(cs.strokeDashoffset) || 0;
      const len = arr[0] + arr[1];
      rings.push({ el: c, off, span: Math.min(arr[0], len * 0.08) });
      c.style.transition = 'stroke-dashoffset 1.2s cubic-bezier(.22,.8,.24,1)';
    });
  }

  /* 시계 · 날짜 글자 — 모양(구분자 · 한글 시분초 · 요일)은 그대로 두고 숫자 자리만 지금으로 바꾼다 */
  const WD_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
  const DATE_RE = /(\d{4})(\s*[-./년]\s*)(\d{1,2})(\s*[-./월]\s*)(\d{1,2})/;
  const TIME_RE = /(\d{1,2})(\s*[:시]\s*)(\d{2})(?:(\s*[:분]\s*)(\d{2}))?/;
  const WD_RE = /\b(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b|([(（]\s*)([일월화수목금토])(요일)?(\s*[)）])/;
  function isClock(t) {
    const d = DATE_RE.exec(t), h = TIME_RE.exec(t);
    if (!d && !h) return false;
    /* 시각만 있으면 초까지 있거나 '시 · 분' 모양일 때만(축의 18:00 같은 것은 빼기) */
    if (!d && h && h[5] == null && !/시/.test(h[2])) return false;
    const rest = t.replace(DATE_RE, '').replace(TIME_RE, '').replace(WD_RE, '').replace(/[\s.·,:\-/초일요()（）|]/g, '');
    return rest.length === 0;
  }
  const pad = (n, w) => String(n).padStart(Math.max(2, w || 2), '0');
  function fmtClock(src, d) {
    return src
      .replace(DATE_RE, (m, y, s1, mo, s2, dd) => d.getFullYear() + s1 + (mo.length === 1 ? d.getMonth() + 1 : pad(d.getMonth() + 1)) + s2 + (dd.length === 1 ? d.getDate() : pad(d.getDate())))
      .replace(TIME_RE, (m, hh, s1, mi, s2, ss) => pad(d.getHours()) + s1 + pad(d.getMinutes()) + (s2 != null ? s2 + pad(d.getSeconds()) : ''))
      .replace(WD_RE, (m, en, o, ko, yo, c) => {
        if (en) { const w = WD_EN[d.getDay()]; return en === en.toUpperCase() ? w : w[0] + w.slice(1).toLowerCase(); }
        return o + WD_KO[d.getDay()] + (yo || '') + c;
      });
  }
  function clockTick() {
    const d = clockNow();
    clocks.forEach((c) => { const v = WEMB2.clock.format(c.node, c.src, d); if (c.node.data !== v) c.node.data = v; });
  }
  /* 축 · 눈금 · 범례 안 글자 */
  const AXIS_RE = /(^|[\s/_-])(axis|x ?axis|y ?axis|ticks?|scale|grid ?lines?|gridlines?|x ?labels?|y ?labels?|legend)(?=$|[\s/_\d-])/i;
  const axisLike = (el) => { for (let q = el, d = 0; q && d < 5; q = q.parentElement, d++) { if (AXIS_RE.test(q.getAttribute && q.getAttribute('data-name') || '') || AXIS_RE.test(typeof q.className === 'string' ? q.className.replace(/-/g, ' ') : '')) return true; } return false; };

  /* 숫자 — '12,345' · '98.5%' · '1,234 kW' · '+3.2' */
  const UNIT = '(K|M|B|k|%|℃|°C|°|kW|MW|GW|kWh|MWh|GWh|kV|V|A|Hz|ms|s|건|개|대|명|원|회|t|ton|m³|㎥|ppm|bar|MPa|kPa|rpm|GB|TB|MB|Mbps|Gbps|TPS|tps|ea|EA|L|ℓ|lux|%RH)';
  const NUM_RE = new RegExp('^([+\\-]?)(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d+)?(\\s?)' + UNIT + '?$');
  function parseNum(t) {
    const m = NUM_RE.exec(t);
    if (!m) return null;
    const int = m[2], dec = m[3] || '', unit = m[5] || '';
    const v = parseFloat(int.replace(/,/g, '') + dec);
    if (!isFinite(v) || v === 0) return null;
    /* 연도 · 작은 정수(순번 · 개수 1~9)는 그대로 */
    if (!unit && !dec && !int.includes(',') && (/^(19|20)\d\d$/.test(int) || v < 10)) return null;
    return { v, sign: m[1], comma: int.includes(','), dp: dec ? dec.length - 1 : 0, sp: m[4], unit, pct: unit === '%' || unit === '%RH' };
  }
  function fmtNum(n, x) {
    let s = Math.abs(x).toFixed(n.dp);
    if (n.comma) { const [a, b] = s.split('.'); s = a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (b ? '.' + b : ''); }
    const sign = x < 0 ? '-' : n.sign === '+' ? '+' : '';
    return sign + s + n.sp + n.unit;
  }
  function numberTick() {
    const now = Date.now();
    nums.forEach((n) => {
      if (n.anim) return;
      if (now < n.due) return;
      n.due = now + (2200 + Math.random() * 3800) / SC.speed;
      /* 원래 값 둘레에서 오르내림(되돌아오는 힘) — ±6% × 변동 폭 */
      const lim = Math.min(0.3, 0.06 * SC.vol);
      n.walk = Math.max(-lim, Math.min(lim, n.walk * 0.7 + (Math.random() - 0.5) * 0.035 * SC.vol));
      /* 상황 — 민감한 지표(퍼센트 · 일부 수치)가 오르거나(주의 · 경보) 떨어진다(장애) */
      const bias = n.sens ? ({ normal: 1, warning: 1.04, minor: 1.08, major: 1.15, critical: 1.25 })[SC.mode] : 1;
      let to = n.hot ? n.hot * (1 + n.walk * 0.3) : n.v * (bias + n.walk);
      if (n.pct && n.sens && SC.mode === 'critical') to = Math.max(to, 90 + Math.random() * 8);
      if (n.pct && n.sens && SC.mode === 'major') to = Math.max(to, 80 + Math.random() * 8);
      if (!n.pct && !n.unit && !n.comma && n.v <= 100 && to > 100) to = 99 + Math.random();   /* 원래 100 이하인 점수 · 퍼센트형 숫자는 100 을 넘기지 않는다 */
      if (n.pct) to = Math.max(0, Math.min(100, to));
      if (!n.dp) { to = Math.round(to); if (to === n.cur && n.v >= 10) to = n.cur + (n.walk >= 0 ? 1 : -1); }
      if (n.pct) to = Math.max(0, Math.min(100, to));
      if (to === n.cur) return;
      const from = n.cur, t0 = performance.now(), dur = 650;
      n.anim = true;
      const step = (t) => {
        const q = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - q, 3);
        const x = from + (to - from) * e;
        n.node.data = n.lead + fmtNum(n, n.dp ? x : Math.round(x)) + n.tail;
        if (q < 1 && n.node.isConnected) requestAnimationFrame(step); else { n.cur = to; n.anim = false; }
      };
      requestAnimationFrame(step);
    });
  }

  /* 꺾은선 — 점이 x 순서로 늘어선 구간(오른쪽으로 가는 점들)의 y 를 한 칸씩 왼쪽으로 밀고 새 값을 넣는다.
     같은 계열의 선과 영역은 원래 y 가 같으므로 같은 새 값을 받는다(열쇠 = 원래 y 들) */
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function noise(key, n) { const x = Math.sin(key * 0.0001 + n * 12.9898) * 43758.5453; return x - Math.floor(x); }
  function runOf(pts) {
    /* 가장 긴 '오른쪽으로 가는' 연속 구간 */
    let best = [0, 0], s = 0;
    for (let i = 1; i <= pts.length; i++) {
      if (i === pts.length || pts[i].x <= pts[i - 1].x) { if (i - s > best[1] - best[0]) best = [s, i]; s = i; }
    }
    return best[1] - best[0] >= 5 ? best : null;
  }
  function seriesFromPoints(p) {
    const nums = (p.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number);
    if (nums.length < 10 || nums.some(isNaN)) return null;
    const pts = []; for (let i = 0; i + 1 < nums.length; i += 2) pts.push({ x: nums[i], y: nums[i + 1] });
    const run = runOf(pts); if (!run) return null;
    return mkSeries(p, pts, run, (ys) => p.setAttribute('points', pts.map((q, i) => q.x + ',' + (ys[i] != null ? ys[i] : q.y)).join(' ')));
  }
  function seriesFromPath(p) {
    const d = p.getAttribute('d') || '';
    if (/[^MLCHVZmlchvz0-9.,\-\s e]/.test(d) || /[mlchv]/.test(d) || d.length > 20000) return null;
    const cs = getComputedStyle(p);
    if (cs.stroke === 'none' && cs.fill === 'none') return null;
    /* 명령 → 끝점 목록(C 의 제어점은 앞 · 뒤 끝점에 딸린다) */
    const toks = d.match(/[MLCHVZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) || [];
    const segs = []; let cmd = '', i = 0, cx = 0, cy = 0;
    while (i < toks.length) {
      if (/[MLCHVZ]/i.test(toks[i])) { cmd = toks[i++]; if (cmd === 'Z' || cmd === 'z') { segs.push({ c: 'Z' }); } continue; }
      const n = () => +toks[i++];
      if (cmd === 'M' || cmd === 'L') { cx = n(); cy = n(); segs.push({ c: cmd, x: cx, y: cy }); if (cmd === 'M') cmd = 'L'; }
      else if (cmd === 'C') { const a = n(), b = n(), c2 = n(), d2 = n(); cx = n(); cy = n(); segs.push({ c: 'C', c1: [a, b], c2: [c2, d2], x: cx, y: cy }); }
      else if (cmd === 'H') { cx = n(); segs.push({ c: 'L', x: cx, y: cy }); }
      else if (cmd === 'V') { cy = n(); segs.push({ c: 'L', x: cx, y: cy }); }
      else return null;
    }
    const pts = segs.filter((s) => s.c !== 'Z');
    if (pts.length < 6) return null;
    const run = runOf(pts); if (!run) return null;
    const write = (ys) => {
      const dy = pts.map((q, k) => (ys[k] != null ? ys[k] - q.y : 0));
      let k = -1, out = '';
      segs.forEach((s) => {
        if (s.c === 'Z') { out += 'Z'; return; }
        k++;
        const y = s.y + dy[k];
        if (s.c === 'C') out += 'C' + s.c1[0] + ' ' + (s.c1[1] + (dy[k - 1] || 0)) + ' ' + s.c2[0] + ' ' + (s.c2[1] + dy[k]) + ' ' + s.x + ' ' + y;
        else out += s.c + s.x + ' ' + y;
      });
      p.style.d = 'path("' + out + '")';
    };
    p.style.transition = 'd 1.1s cubic-bezier(.22,.8,.24,1)';
    return mkSeries(p, pts, run, write);
  }
  function mkSeries(el, pts, run, write) {
    const [a, b] = run;
    const ys = pts.slice(a, b).map((q) => q.y);
    const lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 2) return null;   /* 평평한 선(축 · 격자)은 그대로 */
    const key = hash(ys.map((y) => Math.round(y)).join(','));
    return { el, pts, a, b, ys, lo, hi, key, t: 0, write };
  }
  function chartTick() {
    lines.forEach((s) => {
      if (!s.el.isConnected) return;
      s.t++;
      const n = s.ys.length, amp = (s.hi - s.lo) * 0.18 * SC.vol * ({ normal: 1, warning: 1.1, minor: 1.2, major: 1.4, critical: 1.7 })[SC.mode];
      const next = [];
      for (let i = 0; i < n; i++) {
        const base = s.ys[(i + s.t) % n];
        next.push(Math.max(s.lo - amp * 0.5, Math.min(s.hi + amp * 0.5, base + (noise(s.key, i + s.t) - 0.5) * 2 * amp)));
      }
      const full = []; for (let i = 0; i < s.pts.length; i++) full.push(i >= s.a && i < s.b ? next[i - s.a] : null);
      s.write(full);
    });
    bars.forEach((b) => {
      if (!b.el.isConnected || Math.random() < 0.35) return;
      if (b.scale) { const k = (b.lo + Math.random() * (b.hi - b.lo)).toFixed(3); b.el.style.scale = b.axis === 'x' ? k + ' 1' : '1 ' + k; return; }
      const k = 0.78 + Math.random() * 0.4;
      const h = Math.max(2, Math.min(b.max, b.h * k));
      if (b.svg) { b.el.style.height = h + 'px'; b.el.style.y = (b.bottom - h) + 'px'; }
      else { b.el.style.height = h + 'px'; if (b.topAnchored) b.el.style.top = (b.bottom - h) + 'px'; }
    });
    rings.forEach((r) => { if (Math.random() < 0.5) r.el.style.strokeDashoffset = (r.off + (Math.random() - 0.5) * 2 * r.span) + 'px'; });
  }

  /* 이벤트 · 알람 목록 찾기 — 같은 부모 아래 형제 줄 셋 이상이 각자 '날짜 시각'(2026-11-30 08:23:59 · 11/30 08:23 · 08:23:59) 글자를 가진 곳.
     줄이 흐름 배치(flex · block)일 때만 — 절대 위치로 박힌 줄은 끼워 넣으면 겹친다 */
  const STAMP_RE = /(\d{4}[-./]\d{1,2}[-./]\d{1,2}\s+)?\d{1,2}:\d{2}(:\d{2})?/;
  function findFeeds(inner, owned) {
    const out = [];
    const seen = new Set();
    const tw = document.createTreeWalker(inner, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (!STAMP_RE.test(n.data) || !/\d{1,2}:\d{2}/.test(n.data)) continue;
      /* 줄 = 위로 올라가며 형제 셋 이상이 같은 태그인 첫 조상 */
      for (let row = n.parentElement; row && row !== inner; row = row.parentElement) {
        const list = row.parentElement;
        if (!list || seen.has(list)) { if (list && seen.has(list)) break; continue; }
        const sib = [...list.children].filter((c) => c.tagName === row.tagName && c.children.length && STAMP_RE.test(c.textContent));
        if (sib.length >= 3) {
          seen.add(list);
          const cs = getComputedStyle(row);
          const flow = cs.position === 'static' || cs.position === 'relative';
          if (flow && !owned(list)) out.push({ list, tag: row.tagName, max: [...list.children].filter((c) => c.tagName === row.tagName).length, due: Date.now() + 3500 + Math.random() * 3000 });
          break;
        }
      }
    }
    return out;
  }
  function stampNow(row) {
    const d = new Date();
    const tw = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      if (!/\d{1,2}:\d{2}/.test(n.data)) continue;
      n.data = n.data
        .replace(/(\d{4})([-./])(\d{1,2})\2(\d{1,2})/, (m, y, s1, mo, dd) => d.getFullYear() + s1 + pad(d.getMonth() + 1) + s1 + pad(d.getDate()))
        .replace(/(\d{1,2}):(\d{2})(:(\d{2}))?/, (m, h, mi, s2) => pad(d.getHours()) + ':' + pad(d.getMinutes()) + (s2 ? ':' + pad(d.getSeconds()) : ''));
      break;
    }
  }
  /* ── 등급 — 정상(초록) · 경고(파랑) · 주의(노랑) · 경계(주황) · 위험(빨강) ── */
  const LV = ['normal', 'warning', 'minor', 'major', 'critical'];
  const LVN = {
    normal: { ko: '정상', en: 'Normal', c: '#22c55e' },
    warning: { ko: '경고', en: 'Warning', c: '#3b82f6' },
    minor: { ko: '주의', en: 'Minor', c: '#facc15' },
    major: { ko: '경계', en: 'Major', c: '#f97316' },
    critical: { ko: '위험', en: 'Critical', c: '#ef4444' },
  };
  const rank = (l) => LV.indexOf(l);
  /* 상황(mode)에서 상태 글자 하나의 등급 — r 은 글자마다 고정된 난수(같은 상황이면 늘 같은 곳이 바뀐다) */
  function levelFor(r) {
    switch (SC.mode) {
      case 'warning': return r < 0.25 ? 'warning' : null;
      case 'minor': return r < 0.25 ? 'minor' : r < 0.4 ? 'warning' : null;
      case 'major': return r < 0.2 ? 'major' : r < 0.4 ? 'minor' : null;
      case 'critical': return r < 0.25 ? 'critical' : r < 0.45 ? 'major' : null;
      default: return null;
    }
  }
  function feedTick() {
    if (!SC.every) return;
    const now = Date.now();
    feeds.forEach((fd) => {
      if (now < fd.due || !fd.list.isConnected) return;
      fd.due = now + SC.every * 1000 * (0.7 + Math.random() * 0.6);
      const r = Math.random(), m = rank(SC.mode);
      const lv = m <= 0 ? null : r < 0.5 ? SC.mode : r < 0.8 ? LV[Math.max(1, m - 1)] : null;
      addFeedRow(fd, lv);
    });
  }
  /* 새 이벤트 줄 — 아무 줄이나 하나를 본떠 시각은 지금, 등급은 lv(없으면 본뜬 그대로). 맨 위에 넣고 맨 아래 줄은 뺀다 */
  function addFeedRow(fd, lv) {
    const rows = [...fd.list.children].filter((c) => c.tagName === fd.tag);
    if (rows.length < 2) return null;
    const src = rows[Math.floor(Math.random() * Math.min(rows.length, 6))];
    const row = src.cloneNode(true);
    row.removeAttribute('id');
    row.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
    row.classList.remove('v2-feed-normal', 'v2-feed-warning', 'v2-feed-minor', 'v2-feed-major', 'v2-feed-critical');
    stampNow(row);
    if (lv) {
      const tw = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) if (STATUS_RE.test(n.data.trim())) { n.data = n.data.replace(n.data.trim(), statusWord(lv, n.data.trim())); markStatus(n.parentElement, lv); }
      row.classList.add('v2-feed-' + lv);
    }
    row.classList.add('v2-feed-new');
    fd.list.insertBefore(row, rows[0]);
    if (rows.length + 1 > fd.max) rows[rows.length - 1].remove();
    setTimeout(() => row.classList.remove('v2-feed-new'), 2400);
    return row;
  }
  const fmtHms = (d) => [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(':');

  /* 상태 글자 — 정상 · 경고 · 주의 · 경계 · 위험 · Normal · Warning · Minor · Major · Critical … */
  const STATUS_RE = /^(정상|경고|주의|경계|위험|경보|장애|고장|이상|Normal|NORMAL|OK|Good|GOOD|Warning|WARNING|Warn|WARN|Caution|CAUTION|Critical|CRITICAL|Major|MAJOR|Minor|MINOR|Alarm|ALARM|Fault|FAULT|Error|ERROR|Danger|DANGER)$/;
  /* 표 머리 · 범례의 등급 이름(Down · OK · Warn · Crit)은 상태가 아니다 — th · Th/ · Header · Legend 안이거나,
     같은 줄(두 단계 위)에 서로 다른 등급 낱말이 셋 이상 늘어선 곳 */
  const HEAD_RE = /(^|[\s/_-])(th|thead|header row|head|legend|column|col|filter|chip ?group|tabs?)(?=$|[\s/_\d-])/i;
  function headLike(el) {
    for (let q = el, d = 0; q && d < 4; q = q.parentElement, d++) {
      if (/^(TH|THEAD)$/.test(q.tagName) || HEAD_RE.test((q.getAttribute && q.getAttribute('data-name')) || '')) return true;
    }
    const row = el.parentElement && el.parentElement.parentElement;
    if (!row) return false;
    const words = new Set();
    const tw = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) { const t = n.data.trim(); if (STATUS_RE.test(t)) words.add(t.toLowerCase()); if (words.size >= 3) return true; }
    return false;
  }
  function statusWord(lv, src) {
    const ko = /[가-힣]/.test(src), up = src === src.toUpperCase();
    const w = ko ? LVN[lv].ko : LVN[lv].en;
    return up && !ko ? w.toUpperCase() : w;
  }
  const LV_CLS = LV.map((l) => 'v2-lv-' + l);
  function markStatus(el, lv) {
    if (!el) return;
    el.classList.remove(...LV_CLS);
    if (lv) el.classList.add('v2-lv-' + lv);
  }

  /* ── 이상(anomaly) — 위치(블록 · 노드), 등급, 이름, 시각. 미리보기 한 번 동안 쪽을 넘어가도 남는다 ── */
  let anomalies = [], anSeq = 0, session = { project: null, page: null, goPage: null }, pendingFocus = null;
  const presentRoot = () => liveBox && liveBox.closest('.gs-present');
  const esc = (t) => String(t == null ? '' : t).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  /* 이상이 난 '자리' — 상태 글자 · 숫자에서 위로 올라가 패널 · 카드만 한 크기의 노드 */
  function cardOf(el) {
    let best = null;
    for (let q = el, d = 0; q && d < 10 && !(q.classList && q.classList.contains('v2-inner')); q = q.parentElement, d++) {
      if (!q.hasAttribute || !q.hasAttribute('data-node-id')) continue;
      const w = q.offsetWidth, h = q.offsetHeight;
      if (w >= 140 && h >= 56 && w <= 1100 && h <= 760) { best = q; if (w >= 220 && h >= 90) break; }
    }
    return best;
  }
  const goodText = (t) => t.length >= 2 && t.length <= 40 && !/^[\d\s.,:%/+-]+$/.test(t) && !STATUS_RE.test(t) && !WEMB2.clock.isClock(t) && !/^tab\d/i.test(t);
  function firstText(el) {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) { const t = n.data.trim(); if (goodText(t)) return t; }
    return '';
  }
  /* 이상 이름 = 소속 패널 제목 · 카드 이름(어디인지 알 수 있게) — 패널 제목은 위로 올라가며 Title · Header 이름의 노드 */
  const TITLE_RE = /(^|[\s/_-])(title|panel title|header|head|ph|caption|name)(?=$|[\s/_\d-])/i;
  function titleOf(card) {
    const own = firstText(card) || (card.getAttribute('data-name') || '설비').split('/').pop();
    for (let q = card.parentElement, d = 0; q && d < 6 && !q.classList.contains('v2-inner'); q = q.parentElement, d++) {
      const h = [...q.children].find((c) => c !== card && !c.contains(card) && TITLE_RE.test(c.getAttribute('data-name') || c.className || '') && firstText(c));
      if (h) { const t = firstText(h); if (t && t !== own) return t + ' · ' + own; }
    }
    return own;
  }
  /* 이상 하나 만들기 — 지금 쪽에서 아직 이상이 아닌 카드를 고른다(상태 글자가 든 곳 → 민감한 지표 → 아무 패널) */
  function raise(lv, opt) {
    if (!liveBox) return null;
    const used = new Set(anomalies.filter((a) => a.pi === session.pi).map((a) => a.itemId + '|' + a.nid));
    /* 후보 — 지표 숫자(원인 = 현재 값) · 상태 글자(원인 = 상태) · 아무 패널 */
    const pool = [];
    /* 지표가 원인이면 그 값을 바로 임계값 위로 올리고(퍼센트 90%+ · 수치 ×1.3), 조치 완료 전까지 그 둘레에 머문다 */
    const hotNum = (n) => {
      const hi = n.pct ? 90 + Math.random() * 8 : n.v * (1.3 + Math.random() * 0.2);
      const thr = n.pct ? 85 : n.v * 1.2;
      n.hot = hi; n.cur = hi;
      n.node.data = n.lead + fmtNum(n, n.dp ? hi : Math.round(hi)) + n.tail;
      return '현재 값 ' + n.node.data.trim() + ' · 임계값 ' + fmtNum(n, n.dp ? thr : Math.round(thr)) + ' 초과';
    };
    nums.forEach((n) => { if (n.sens && n.node.isConnected && !n.hot) pool.push({ el: n.el, n, why: () => hotNum(n) }); });
    statuses.forEach((st) => { if (st.node.isConnected) pool.push({ el: st.el, why: () => '상태 ' + LVN[lv].ko + '(' + LVN[lv].en + ')' }); });
    if (!pool.length) liveBox.querySelectorAll('.v2-item [data-node-id]').forEach((e) => { if (e.offsetWidth >= 220 && e.offsetHeight >= 120 && e.offsetWidth <= 900) pool.push({ el: e, why: () => '' }); });
    let card = null, pick = null;
    /* 편집기에서 지정한 '시나리오 이상 대상'(page.scTargets) 이 있으면 그 요소부터 순서대로 */
    const tg = ((session.page && session.page.scTargets) || []).find((t) => !used.has(t.it + '|' + t.nid));
    if (tg) {
      const host = liveBox.querySelector('.v2-item[data-id="' + CSS.escape(tg.it) + '"]');
      const el = host && host.querySelector('[data-node-id="' + CSS.escape(tg.nid) + '"]');
      if (el) {
        card = el;
        const n = nums.find((x) => x.sens && el.contains(x.node) && !x.hot) || nums.find((x) => el.contains(x.node) && !x.hot);
        pick = n ? { el: n.el, n, why: () => hotNum(n) } : { el, why: () => '상태 ' + LVN[lv].ko + '(' + LVN[lv].en + ')' };
        pick.name = tg.name;
      }
    }
    for (let i = 0; i < 40 && pool.length && !card; i++) {
      const p = pool[Math.floor(Math.random() * pool.length)];
      const c = cardOf(p.el);
      const item = c && c.closest('.v2-item');
      if (c && item && !used.has(item.dataset.id + '|' + c.getAttribute('data-node-id'))) { card = c; pick = p; break; }
    }
    if (!card) return null;
    const item = card.closest('.v2-item');
    const why = (pick && pick.why()) || (opt && opt.why) || '임계값 초과';
    const an = { id: ++anSeq, lv, title: (pick && pick.name) || titleOf(card), pi: session.pi, page: (session.page && session.page.name) || '', itemId: item.dataset.id, nid: card.getAttribute('data-node-id'), at: clockNow(), why, src: (opt && opt.why) || '', step: 0, done: false, nums: pick && pick.n ? [pick.n] : [] };
    markCard(card, lv);
    /* 카드 안 상태 글자 · 첫 지표도 그 등급으로 */
    const tw = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) if (STATUS_RE.test(n.data.trim())) { n.data = n.data.replace(n.data.trim(), statusWord(lv, n.data.trim())); markStatus(n.parentElement, lv); }
    anomalies.unshift(an);
    barId = an.id;
    renderCenter();
    renderBar();
    if (lv === 'critical' && !(opt && opt.quiet)) showAlarm(an); else if (!(opt && opt.quiet)) toastAn(an);
    return an;
  }
  function markCard(card, lv) {
    card.classList.remove(...LV.map((l) => 'v2-anom-' + l));
    card.classList.add('v2-anom', 'v2-anom-' + lv);
    card.style.setProperty('--anc', LVN[lv].c);
  }
  /* 이 쪽에 남아 있던 이상 표시를 다시 입힌다(쪽을 넘어갔다 오면 DOM 이 새로 그려진다) */
  function reapply() {
    anomalies.filter((a) => a.pi === session.pi).forEach((a) => { const el = findAn(a); if (!el) return; if (a.done) settle(el); else markCard(el, a.lv); });
  }
  /* 조치 완료 — 맥박을 멈추고 카드 안 상태 글자를 정상으로 */
  function settle(el) {
    el.classList.remove('v2-anom', ...LV.map((l) => 'v2-anom-' + l));
    el.classList.add('v2-anom-done');
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) if (STATUS_RE.test(n.data.trim())) { n.data = n.data.replace(n.data.trim(), statusWord('normal', n.data.trim())); markStatus(n.parentElement, 'normal'); }
  }
  const doneEls = () => new Set(anomalies.filter((a) => a.done && a.pi === session.pi).map(findAn).filter(Boolean));
  function findAn(a) {
    if (!liveBox) return null;
    const item = liveBox.querySelector('.v2-item[data-id="' + CSS.escape(a.itemId) + '"]');
    return item && item.querySelector('[data-node-id="' + CSS.escape(a.nid) + '"]');
  }

  /* ── 강한 경보(위험만) — 화면 전체 번쩍임 · 위아래 경고 띠 · 가운데 경보 창(위치로 이동 · 확인) ── */
  function showAlarm(an) {
    const root = presentRoot(); if (!root) return;
    root.querySelectorAll('.v2-alarm').forEach((e) => e.remove());
    const L = LVN[an.lv];
    const d = document.createElement('div');
    d.className = 'v2-alarm v2-alarm-' + an.lv;
    d.style.setProperty('--al', L.c);
    d.innerHTML = '<div class="v2-al-frame"></div><div class="v2-al-tape top"></div><div class="v2-al-tape bottom"></div>' +
      '<div class="v2-al-card" role="alertdialog"><div class="v2-al-head"><span class="v2-al-ico">⚠</span><b>' + L.ko + ' 발생</b><em>' + L.en.toUpperCase() + '</em></div>' +
      '<div class="v2-al-body"><h3>' + esc(an.title) + '</h3><p>' + esc(an.page) + (an.why ? ' · ' + esc(an.why) : '') + '</p><dl><dt>발생 시각</dt><dd>' + fmtHms(an.at) + '</dd><dt>등급</dt><dd><i style="background:' + L.c + '"></i>' + L.ko + ' (' + L.en + ')</dd></dl></div>' +
      '<div class="v2-al-act"><button class="go">위치로 이동 →</button><button class="ok">확인</button></div></div>';
    d.querySelector('.go').onclick = (e) => { e.stopPropagation(); gotoAnomaly(an.id); };
    d.querySelector('.v2-al-body').insertAdjacentHTML('beforeend', '<p class="v2-al-guide">' + GUIDE[an.lv] + '</p>');
    d.querySelector('.ok').onclick = (e) => { e.stopPropagation(); d.remove(); };
    root.appendChild(d);
  }
  function toastAn(an) {
    if (!liveBox) return;
    const root = presentRoot(); if (!root) return;
    root.querySelectorAll('.v2-al-toast').forEach((e) => e.remove());
    const L = LVN[an.lv];
    const t = document.createElement('button');
    t.className = 'v2-al-toast';
    t.style.setProperty('--al', L.c);
    t.innerHTML = '<i></i><b>' + L.ko + '</b><span>' + esc(an.title) + '</span><em>위치 보기 →</em>';
    t.onclick = () => { t.remove(); gotoAnomaly(an.id); };
    root.appendChild(t);
    later(6000, () => t.remove());
  }

  /* ── 이상 알림 목록(미리보기 오른쪽 위) — 개수 · 가장 높은 등급 색, 누르면 목록, 항목을 누르면 그 위치로 ── */
  let centerOpen = false;
  function renderCenter() {
    const root = presentRoot(); if (!root) return;
    let c = root.querySelector('.v2-acenter');
    if (!anomalies.length) { if (c) c.remove(); return; }
    if (!c) { c = document.createElement('div'); c.className = 'v2-acenter'; root.appendChild(c); }
    const open = anomalies.filter((a) => !a.done);
    const top = open.reduce((m, a) => (rank(a.lv) > rank(m) ? a.lv : m), open.length ? 'warning' : 'normal');
    c.style.setProperty('--al', LVN[top].c);
    c.classList.toggle('hot', top === 'critical');
    c.innerHTML = '<button class="v2-ac-btn"><span>' + (open.length ? '⚠' : '✓') + '</span>' + (open.length ? '조치 대기 <b>' + open.length + '</b>' : '모두 조치') + '</button>' + (centerOpen ? '<div class="v2-ac-list">' + anomalies.map((a) => '<button data-an="' + a.id + '" class="' + (a.done ? 'done' : '') + '" style="--al:' + (a.done ? LVN.normal.c : LVN[a.lv].c) + '"><i></i><b>' + (a.done ? '완료' : LVN[a.lv].ko) + '</b><span>' + esc(a.title) + '<small>' + esc(a.page) + ' · ' + fmtHms(a.at) + ' · ' + (a.done ? '조치 완료' : STEPS[a.step] ? '다음: ' + STEPS[a.step] : '') + '</small></span><em>' + (a.done ? '보기' : '이동 →') + '</em></button>').join('') + '</div>' : '');
    c.querySelector('.v2-ac-btn').onclick = (e) => { e.stopPropagation(); centerOpen = !centerOpen; renderCenter(); };
    c.querySelectorAll('[data-an]').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); centerOpen = false; renderCenter(); gotoAnomaly(+b.dataset.an); }));
  }

  /* ── 위치로 이동 — 그 쪽으로 넘어가 이상 카드를 화면 가운데로 확대하고 둘레를 어둡게(스포트라이트) ── */
  function gotoAnomaly(id) {
    const an = anomalies.find((a) => a.id === id);
    if (!an) return;
    const root = presentRoot();
    if (root) root.querySelectorAll('.v2-alarm').forEach((e) => e.remove());
    barId = an.id;
    if (!an.done) an.step = Math.max(an.step, 1);
    renderBar(); renderCenter();
    if (an.pi !== session.pi && session.goPage) { pendingFocus = id; session.goPage(an.pi); return; }
    focusAn(an);
  }
  function focusAn(an) {
    const el = findAn(an);
    if (!el || !liveBox) { WEMB2.toast('이상 위치를 찾지 못했어요'); return; }
    unfocus();
    const B = liveBox.getBoundingClientRect(), k = B.width / liveBox.offsetWidth;
    const r = el.getBoundingClientRect();
    const pad = 14;
    const x = (r.left - B.left) / k - pad, y = (r.top - B.top) / k - pad, w = r.width / k + pad * 2, h = r.height / k + pad * 2;
    const W = liveBox.offsetWidth, H = liveBox.offsetHeight;
    const z = Math.max(1.15, Math.min(2.6, Math.min((W * 0.62) / w, (H * 0.62) / h)));
    let cx = x + w / 2, cy = y + h / 2;
    /* 판 가장자리가 화면 안으로 들어오지 않게(검은 바깥이 보이지 않게) 가운데를 제한 */
    const hw = innerWidth / (2 * k * z), hh = innerHeight / (2 * k * z);
    cx = hw * 2 >= W ? W / 2 : Math.max(hw, Math.min(W - hw, cx));
    cy = hh * 2 >= H ? H / 2 : Math.max(hh, Math.min(H - hh, cy));
    /* 미리보기 판은 transform: translate(-50%,-50%) scale(k) — translate · scale 속성을 더해 목표가 가운데로 오게 */
    const tx = (z - 1) * W / 2 - z * k * (cx - W / 2), ty = (z - 1) * H / 2 - z * k * (cy - H / 2);
    liveBox.style.transition = 'translate .75s cubic-bezier(.22,.8,.24,1), scale .75s cubic-bezier(.22,.8,.24,1)';
    liveBox.style.translate = tx.toFixed(1) + 'px ' + ty.toFixed(1) + 'px';
    liveBox.style.scale = z.toFixed(3);
    const L = LVN[an.lv];
    const s = document.createElement('div');
    s.className = 'v2-spot' + (y < 90 ? ' below' : '');
    s.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;--al:' + L.c;
    s.innerHTML = '<b><i></i>' + (an.done ? '조치 완료' : L.ko) + ' · ' + esc(an.title) + '<small>' + esc(an.why) + '</small></b>';
    liveBox.appendChild(s);
    const root = presentRoot();
    if (root) {
      const back = document.createElement('button');
      back.className = 'v2-spot-back';
      back.textContent = '↩ 전체 화면으로 (Esc)';
      back.onclick = (e) => { e.stopPropagation(); unfocus(); };
      root.appendChild(back);
      const catcher = document.createElement('div');
      catcher.className = 'v2-spot-catch';
      catcher.onclick = () => unfocus();
      root.appendChild(catcher);
    }
  }
  function unfocus() {
    if (liveBox) { liveBox.style.translate = ''; liveBox.style.scale = ''; liveBox.querySelectorAll('.v2-spot').forEach((e) => e.remove()); }
    const root = presentRoot() || document;
    root.querySelectorAll('.v2-spot-back, .v2-spot-catch').forEach((e) => e.remove());
  }
  /* Esc — 경보 창 · 확대 · 목록을 먼저 닫는다(닫은 게 있으면 true) */
  function escape() {
    const root = presentRoot();
    if (!root) return false;
    const al = root.querySelector('.v2-alarm'); if (al) { al.remove(); return true; }
    if (root.querySelector('.v2-spot-back')) { unfocus(); return true; }
    if (centerOpen) { centerOpen = false; renderCenter(); return true; }
    return false;
  }
  /* 미리보기 시작 · 끝 — 이상 목록을 비운다 */
  function resetAlerts() {
    anomalies = []; centerOpen = false; pendingFocus = null; unfocus();
    document.querySelectorAll('.v2-alarm, .v2-acenter, .v2-al-toast, .v2-ibar').forEach((e) => e.remove());
    barId = 0;
  }

  /* ── 조치 막대(미리보기 아래 가운데) — 무엇이 · 어디서 · 다음에 할 일. 예전 '위험 상황 — 즉시 조치…' 알약 대신 ──
     [등급 · 조치 대기 n] [◀ i/n ▶] [이상 이름 · 쪽 · 시각 · 원인 · 안내] [① 위치 확인 → ② 담당자 호출 → ③ 조치 완료]
     모두 조치하면 [정상 상황으로] — 상황 바꾸기는 미리보기(app.js)가 준 onMode 로 */
  const STEPS = ['위치 확인', '담당자 호출', '조치 완료'];
  const GUIDE = {
    warning: '지표를 지켜보세요. 계속 오르면 담당자에게 알려요.',
    minor: '위치를 확인하고 상태를 지켜보세요.',
    major: '위치를 확인하고 담당자를 호출한 뒤 조치하세요.',
    critical: '즉시 위치를 확인하고 담당자를 호출하세요. 조치 후 완료 처리해요.',
  };
  const NEXT = ['이상 위치를 확인하세요', '설비 담당자를 호출하세요', '조치를 마치면 완료로 처리하세요'];
  let barId = 0;
  function renderBar() {
    const root = presentRoot(); if (!root) return;
    let b = root.querySelector('.v2-ibar');
    const open = anomalies.filter((a) => !a.done);
    if (!anomalies.length && SC.mode === 'normal') { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'v2-ibar'; root.appendChild(b); }
    if (!open.length) {
      b.style.setProperty('--al', LVN.normal.c);
      b.className = 'v2-ibar ok';
      b.innerHTML = anomalies.length
        ? '<div class="v2-ib-lv"><i></i><b>정상화</b><span>이상 ' + anomalies.length + '건 모두 조치</span></div><div class="v2-ib-msg"><b>✓ 모든 이상을 조치했어요</b><span>' + (SC.mode !== 'normal' ? '상황은 아직 ' + LVN[SC.mode].ko + '이에요. 정상으로 되돌릴 수 있어요.' : '정상 상황이에요.') + '</span></div>' + (SC.mode !== 'normal' ? '<div class="v2-ib-act"><button class="v2-ib-step next" data-ib="normal">정상 상황으로 ▶</button></div>' : '')
        : '<div class="v2-ib-lv"><i></i><b>' + LVN[SC.mode].ko + '</b><span>이상 없음</span></div><div class="v2-ib-msg"><b>' + LVN[SC.mode].ko + ' 상황 — 아직 이상이 난 설비는 없어요</b><span>⚡ 이상 발생(N) 으로 시연할 수 있어요.</span></div>';
      b.querySelectorAll('[data-ib="normal"]').forEach((x) => (x.onclick = (e) => { e.stopPropagation(); if (api.onMode) api.onMode('normal'); }));
      if (SC.mode === 'normal' && anomalies.length) later(5000, () => { if (!anomalies.some((a) => !a.done) && SC.mode === 'normal') { const z = root.querySelector('.v2-ibar'); if (z) z.remove(); } });
      return;
    }
    let an = open.find((a) => a.id === barId) || open[0];
    barId = an.id;
    const i = open.indexOf(an);
    const L = LVN[an.lv];
    b.className = 'v2-ibar' + (an.lv === 'critical' ? ' hot' : '');
    b.style.setProperty('--al', L.c);
    const step = (k) => '<button class="v2-ib-step' + (an.step > k ? ' done' : an.step === k ? ' next' : '') + '" data-ib="' + k + '"><em>' + (an.step > k ? '✓' : k + 1) + '</em>' + STEPS[k] + '</button>';
    b.innerHTML = '<div class="v2-ib-lv"><i></i><b>' + L.ko + '</b><span>조치 대기 ' + open.length + '건</span></div>' +
      '<div class="v2-ib-nav">' + (open.length > 1 ? '<button data-ib="prev" title="이전 이상">◀</button><span>' + (i + 1) + ' / ' + open.length + '</span><button data-ib="next" title="다음 이상">▶</button>' : '<span>1 / 1</span>') + '</div>' +
      '<div class="v2-ib-msg" title="' + esc(GUIDE[an.lv]) + '"><b>' + esc(an.title) + '</b><span class="why">' + esc(an.why) + '</span><small>' + esc(an.page) + ' · 발생 ' + fmtHms(an.at) + '</small></div>' +
      '<div class="v2-ib-act"><p>다음 할 일 — <b>' + NEXT[Math.min(an.step, 2)] + '</b></p><div>' + step(0) + '<s>›</s>' + step(1) + '<s>›</s>' + step(2) + '</div></div>';
    b.querySelectorAll('[data-ib]').forEach((x) => (x.onclick = (e) => {
      e.stopPropagation();
      const k = x.dataset.ib;
      if (k === 'prev' || k === 'next') { barId = open[(i + (k === 'next' ? 1 : open.length - 1)) % open.length].id; renderBar(); return; }
      if (k === '0') gotoAnomaly(an.id);
      if (k === '1') { an.step = Math.max(an.step, 2); WEMB2.toast('“' + an.title + '” 담당자에게 호출을 보냈어요 (시연)'); renderBar(); renderCenter(); }
      if (k === '2') resolve(an.id);
    }));
  }
  function resolve(id) {
    const an = anomalies.find((a) => a.id === id);
    if (!an || an.done) return;
    an.done = true; an.step = 3;
    (an.nums || []).forEach((n) => { n.hot = 0; n.due = 0; });
    const el = an.pi === session.pi && findAn(an);
    if (el) settle(el);
    const spot = liveBox && liveBox.querySelector('.v2-spot');
    if (spot) { spot.style.setProperty('--al', LVN.normal.c); const t = spot.querySelector('b'); if (t) t.innerHTML = '<i></i>조치 완료 · ' + esc(an.title) + '<small>정상으로 돌아왔어요</small>'; later(1400, unfocus); }
    WEMB2.toast('“' + an.title + '” 조치 완료');
    const next = anomalies.find((a) => !a.done);
    barId = next ? next.id : 0;
    renderBar(); renderCenter();
  }

  /* 지금 이벤트 발생 — 이상 하나(상황이 경계 이상이면 그 등급, 아니면 경계) + 목록마다 새 줄 */
  function fireEvent() {
    if (!liveBox) return false;
    const lv = rank(SC.mode) >= 3 ? SC.mode : 'major';
    feeds.forEach((fd) => addFeedRow(fd, lv));
    liveBox.classList.remove('v2-sc-hit'); void liveBox.offsetWidth; liveBox.classList.add('v2-sc-hit');
    const an = raise(lv, { why: '이벤트 발생' });
    if (!an) WEMB2.toast(LVN[lv].ko + ' 이벤트가 들어왔어요');
    return true;
  }
  /* 상황 적용 — 화면 빛 · 아래 알약 · 상태 글자, 경계 · 위험이면 이상을 만든다 */
  function applyMode(fresh) {
    if (!liveBox) return;
    liveBox.setAttribute('data-sc', SC.mode);
    let nHot = 0;
    const settled = doneEls();
    const live = statuses.filter((x) => x.node.isConnected && ![...settled].some((d) => d.contains(x.node)));
    const minSt = live.length ? live.reduce((m, x) => (x.r < m.r ? x : m)) : null;
    statuses.forEach((st) => {
      if (!st.node.isConnected || [...settled].some((d) => d.contains(st.node))) return;
      const lv = levelFor(st.r) || (st === minSt && SC.mode !== 'normal' ? SC.mode : null);   /* 경고 이상이면 적어도 하나는 그 등급으로 */
      if (lv && rank(lv) >= 3) nHot++;
      const t = st.src.trim();
      st.node.data = lv ? st.src.replace(t, statusWord(lv, t)) : st.src;
      markStatus(st.el, lv);
    });
    liveBox.querySelectorAll('.v2-sc-pill').forEach((e) => e.remove());
    reapply();
    /* 상황을 올렸을 때(또는 그 상황으로 시작할 때) 이상을 만든다 — 경고 · 주의 · 경계 1건, 위험 2건(경계 · 위험은 경보 창) */
    if (fresh && rank(SC.mode) >= 1) {
      const n = SC.mode === 'critical' ? 2 : 1;
      for (let i = 0; i < n; i++) raise(SC.mode, { quiet: i > 0 });
    }
    renderBar();
  }

  /* 채움 · 막대 — data-name 이 Fill · Progress · Bar · Meter · Level 로 끝나는 것(진행률 · 게이지 막대 · 차트 막대),
     그리고 SVG 안에서 폭이 같고 바닥이 같은데 높이가 다른 형제(rect · path · g) 넷 이상 */
  const FILL_RE = /(^|[\s/_-])(Fill|Progress|Bar|Meter Fill|Level|Gauge Fill|Value Bar)(_\d+)?$/i;
  function scaleBar(el, axis) {
    const svg = el instanceof SVGElement;
    if (svg) el.style.transformBox = 'fill-box';
    el.style.transformOrigin = axis === 'x' ? 'left center' : 'center bottom';
    el.style.transition = 'scale 1.1s cubic-bezier(.22,.8,.24,1)';
    return { el, scale: true, axis, lo: 0.8, hi: 1.08 };
  }
  function findFills(inner) {
    const out = [];
    inner.querySelectorAll('[data-name]').forEach((el) => {
      if (!FILL_RE.test(el.getAttribute('data-name') || '') || el.closest('defs, mask, clipPath')) return;
      if (out.some((b) => b.el.contains(el))) return;
      let w, h;
      if (el instanceof SVGGraphicsElement) { try { const bb = el.getBBox(); w = bb.width; h = bb.height; } catch (e) { return; } }
      else { w = el.offsetWidth; h = el.offsetHeight; if (el.textContent.trim().length > 12) return; }
      if (!(w > 1 && h > 1)) return;
      out.push(scaleBar(el, h > w * 1.2 ? 'y' : 'x'));
    });
    /* SVG 막대 묶음 */
    const groups = new Map();
    inner.querySelectorAll('svg rect, svg path, svg g').forEach((el) => {
      if (el.closest('defs, mask, clipPath, pattern') || out.some((b) => b.el === el || b.el.contains(el))) return;
      const p = el.parentElement; if (!p) return;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(el);
    });
    groups.forEach((kids) => {
      if (kids.length < 4 || kids.length > 60) return;
      const bb = kids.map((el) => { try { const b = el.getBBox(); return { el, w: b.width, h: b.height, bottom: b.y + b.height }; } catch (e) { return null; } }).filter((b) => b && b.w > 1 && b.h > 2);
      if (bb.length < 4) return;
      const mode = (arr) => { const m = new Map(); arr.forEach((v) => m.set(v, (m.get(v) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1])[0]; };
      const [w0, wc] = mode(bb.map((b) => Math.round(b.w)));
      const [b0, bc] = mode(bb.map((b) => Math.round(b.bottom)));
      const sel = bb.filter((b) => Math.abs(b.w - w0) <= 1 && Math.abs(b.bottom - b0) <= 1.5);
      if (sel.length < 4 || wc < 4 || bc < 4) return;
      const hs = sel.map((b) => b.h);
      if (Math.max(...hs) - Math.min(...hs) < 3 || w0 > Math.max(...hs) * 1.5) return;
      sel.forEach((b) => out.push(scaleBar(b.el, 'y')));
    });
    return out;
  }

  /* 막대 찾기 — 같은 부모 아래 폭이 같고 바닥이 같은데 높이가 다른 형제가 넷 이상 */
  function findBars(inner) {
    const out = [];
    const groups = new Map();
    inner.querySelectorAll('div, rect').forEach((el) => {
      if (el.closest('defs, mask, clipPath, pattern')) return;
      const p = el.parentElement; if (!p) return;
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(el);
    });
    groups.forEach((kids) => {
      if (kids.length < 4 || kids.length > 80) return;
      const svg = kids[0].tagName.toLowerCase() === 'rect';
      const box = kids.map((el) => {
        if (svg) { const x = +el.getAttribute('x') || 0, y = +el.getAttribute('y') || 0, w = +el.getAttribute('width') || 0, h = +el.getAttribute('height') || 0; return { el, w, h, bottom: y + h }; }
        if (el.children.length > 1 || el.textContent.trim()) return null;
        return { el, w: el.offsetWidth, h: el.offsetHeight, bottom: el.offsetTop + el.offsetHeight, top: el.offsetTop };
      }).filter((b) => b && b.w > 1 && b.h > 1);
      if (box.length < 4) return;
      /* 가장 흔한 폭 · 바닥 */
      const mode = (arr) => { const m = new Map(); arr.forEach((v) => m.set(v, (m.get(v) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1])[0]; };
      const [w0, wc] = mode(box.map((b) => Math.round(b.w)));
      const [b0, bc] = mode(box.map((b) => Math.round(b.bottom)));
      const sel = box.filter((b) => Math.abs(b.w - w0) <= 1 && Math.abs(b.bottom - b0) <= 2);
      if (sel.length < 4 || wc < 4 || bc < 4) return;
      const hs = sel.map((b) => b.h);
      if (Math.max(...hs) - Math.min(...hs) < 4 || w0 > Math.max(...hs) * 1.6) return;   /* 높이가 다 같거나 가로로 긴 줄(표 · 목록)은 막대가 아님 */
      const max = Math.max(...hs) * 1.12;
      sel.forEach((b) => {
        const cs = svg ? null : getComputedStyle(b.el);
        const topAnchored = !svg && cs.position === 'absolute' && cs.bottom === 'auto';
        b.el.style.transition = (svg ? 'height 1.1s, y 1.1s' : 'height 1.1s, top 1.1s') + ' cubic-bezier(.22,.8,.24,1)';
        out.push({ el: b.el, h: b.h, bottom: b.bottom, max, svg, topAnchored });
      });
    });
    return out;
  }

  const stats = () => ({ runs: runs.length, clocks: clocks.length, nums: nums.length, lines: lines.length, bars: bars.length, rings: rings.length, feeds: feeds.length, statuses: statuses.length, mode: SC.mode });
  const api = { start, stop, liveFns, stats, setScenario, fireEvent, gotoAnomaly, resolve, escape, resetAlerts, anomalies: () => anomalies.slice(), scenario: () => SC, normScenario: normSc, LEVELS: LVN, onMode: null };
  return api;
})();
