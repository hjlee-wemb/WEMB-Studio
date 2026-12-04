/* ── 앱 — 홈(프로젝트) · 편집기 · 미리보기(발표), 주소 라우팅 ──
   #/          시작 화면 — 무엇을 만들까요?(빈 캔버스로 시작 · 프로젝트 템플릿 · 워크스테이션)
   #/projects  워크스테이션 — 만들고 고친 작업 모음
   #/p/<id>    편집기 */
window.WEMB2 = window.WEMB2 || {};
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => WEMB2.stock.esc(s);
  const view = $('#app');
  const LOGO = '<svg viewBox="0 0 64 64" width="26" height="26"><path d="M20.8 39.6a5.5 5.5 0 1 0 10.2 4.1l7.8-19.5a5.5 5.5 0 1 0-10.2-4.1z" fill="#3F64A8"/><path d="M37.2 39.6a5.5 5.5 0 1 0 10.2 4.1l7.8-19.5a5.5 5.5 0 1 0-10.2-4.1z" fill="#F16043"/><path d="M20.2 43.8a5.5 5.5 0 1 0 10.2-4.1l-7.8-19.5a5.5 5.5 0 1 0-10.2 4.1z" fill="#6BC382"/><path d="M36.6 43.8a5.5 5.5 0 1 0 10.2-4.1L39 20.2a5.5 5.5 0 1 0-10.2 4.1z" fill="#F4C559"/></svg>';

  WEMB2.toast = function (msg, type, act) {
    let box = $('#gsToasts');
    if (!box) { box = document.createElement('div'); box.id = 'gsToasts'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'gs-toast ' + (type || '') + (act ? ' act' : '');
    const m = document.createElement('span');
    m.textContent = msg;
    t.appendChild(m);
    const out = () => { t.classList.add('out'); setTimeout(() => t.remove(), 300); };
    if (act && act.label) {
      const b = document.createElement('button');
      b.className = 'gs-tact';
      b.textContent = act.label;
      b.onclick = () => { out(); try { act.fn(); } catch (e) { console.error(e); } };
      t.appendChild(b);
    }
    box.appendChild(t);
    setTimeout(out, act ? 7000 : type === 'err' ? 5000 : type === 'warn' ? 4000 : 2400);
  };
  WEMB2.confirm = function (title, body, ok) {
    return new Promise((res) => {
      const d = document.createElement('div');
      d.className = 'gs-modal';
      d.innerHTML = `<div class="gs-dlg sm" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p class="gs-note">${esc(body || '')}</p>
        <div class="gs-row"><span class="gs-sp"></span><button class="gs-btn" data-no>취소</button><button class="gs-btn danger" data-yes>${esc(ok || '지우기')}</button></div></div>`;
      document.body.appendChild(d);
      const end = (v) => { d.remove(); document.removeEventListener('keydown', k, true); res(v); };
      const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); end(false); } if (e.key === 'Enter') { e.stopPropagation(); end(true); } };
      document.addEventListener('keydown', k, true);
      d.querySelector('[data-no]').onclick = () => end(false);
      d.querySelector('[data-yes]').onclick = () => end(true);
      d.addEventListener('click', (e) => { if (e.target === d) end(false); });
      d.querySelector('[data-yes]').focus();
    });
  };

  /* ── 홈 ── */
  function cover(c, ref, theme, globals) {
    const it = WEMB2.stock.get(ref);
    if (!it) return;
    WEMB2.stock.ready(it).then(() => {
      const html = WEMB2.stock.render(it, theme);
      if (!html) return;
      const k = Math.min(c.clientWidth / it.w, c.clientHeight / it.h);
      c.innerHTML = '<div class="gs-cfit" style="width:' + it.w + 'px;height:' + it.h + 'px;transform:translate(-50%,-50%) scale(' + k + ')">' + html + '</div>';
      WEMB2.clock.stamp(c);
      WEMB2.tint.paintImages(c);
    });
  }
  /* ── 시작 화면(#/) — "무엇을 만들까요?" 빈 캔버스로 시작 · 프로젝트 템플릿 · 워크스테이션 ──
     빈 캔버스는 편집기에서 2D 대시보드 / 디지털 트윈을 고르고(기본 틀 또는 그 종류의 템플릿을 블록으로 풀어 깔기, editor.drawStart),
     워크스테이션은 빈 캔버스 · 템플릿으로 만들고 고친 작업을 모아 둔 곳(#/projects) */
  const ICON = {
    ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z"/><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/></svg>',
    brief: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8M9 2.5h6v3H9z"/><rect x="4.5" y="4" width="15" height="17.5" rx="2"/><path d="m8 11 1.6 1.6L12.5 9.7M8 16.5l1.6 1.6 2.9-2.9M14.5 11.5h2M14.5 17h2"/></svg>',
    blank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" stroke-dasharray="3 2.6"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    tpl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2.5 8 12 13l9.5-5z"/><path d="M2.5 12.5 12 17.5l9.5-5M2.5 16.5 12 21.5l9.5-5"/></svg>',
    ws: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M8 20.5h8M12 16.5v4"/><path d="M6.5 8h5M6.5 11h8"/></svg>',
  };
  function openFile(input) {
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = '';
      let text;
      try { text = await file.text(); }
      catch (e) { WEMB2.toast('파일을 읽을 수 없어요. 파일을 다시 골라 주세요.', 'err'); return; }
      try {
        const p = WEMB2.store.importText(text);
        location.hash = '#/p/' + p.id;
      } catch (e) { WEMB2.toast(e.message, 'err'); }
    };
  }
  function home() {
    WEMB2.editor.close();
    WEMB2.tint.apply({});
    const list = WEMB2.store.list();
    const card = (k, name, desc) => `<button class="gs-lcard" data-start="${k}"><span class="gs-lico">${ICON[k]}</span><b>${name}</b><span>${desc}</span></button>`;
    view.innerHTML = `<div class="gs-launch">
      <header class="gs-ltop"><a class="gs-logo" href="#/">${LOGO}<b>WEMB Studio</b><i>V2</i></a><span class="gs-sp"></span>
        <label class="gs-link">파일 열기<input type="file" accept=".json,application/json" id="gsOpen" hidden></label>
        <a class="gs-link" href="#/projects">워크스테이션${list.length ? ` <small>${list.length}</small>` : ''}</a></header>
      <main class="gs-lmain">
        <h1>무엇을 만들까요?</h1>
        <p>시작할 방법을 하나 고르세요.</p>
        <div class="gs-lgrid four">
          ${card('ai', 'AI 어시스턴트로 시작', '고객이 하는 말을 그대로 적으면 가진 블록으로 화면을 짜요. 처음이면 여기서.')}
          ${card('blank', '빈 캔버스로 시작', '2D · DT 틀을 골라 블록으로 채워요.')}
          ${card('tpl', '프로젝트 템플릿', '고객 프로젝트 화면 묶음으로 시작해요.')}
          ${card('ws', '워크스테이션', list.length ? `만든 작업 ${list.length}개가 모여 있어요.` : '만든 작업이 여기 모여요.')}
        </div>
        ${list.length ? `<div class="gs-lmore"><a class="gs-link" href="#/p/${list[0].id}">최근 작업 이어서 — ${esc(list[0].name)}</a></div>` : ''}
      </main></div>`;
    view.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.start;
      if (k === 'tpl') return pickTemplate();
      if (k === 'ws') { location.hash = '#/projects'; return; }
      if (k === 'ai') {
        const p = WEMB2.store.create('AI 화면');
        p.origin = 'blank'; p.openAI = 1; p.byAI = 1;   /* byAI — 말로 짜는 작업이라 2D · 디지털 트윈 고르기 창을 안 띄운다 */
        WEMB2.store.save(p);
        location.hash = '#/p/' + p.id;
        return;
      }
      const p = WEMB2.store.create('새 캔버스');
      p.origin = 'blank';
      WEMB2.store.save(p);
      location.hash = '#/p/' + p.id;
    }));
    openFile($('#gsOpen'));
  }

  /* ── 워크스테이션(#/projects) — 빈 캔버스 · 프로젝트 템플릿으로 만들고 고친 작업 모음, 최근 고친 것부터 ── */
  let wsFilter = 'all';
  function projects() {
    WEMB2.editor.close();
    WEMB2.tint.apply({});
    const all = WEMB2.store.list();
    const n = { all: all.length, blank: all.filter((p) => p.origin === 'blank').length, tpl: all.filter((p) => p.origin === 'tpl').length };
    const list = wsFilter === 'all' ? all : all.filter((p) => p.origin === wsFilter);
    const ago = (iso) => {
      const s = (Date.now() - Date.parse(iso)) / 1000;
      if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전';
      return new Date(iso).toLocaleDateString('ko-KR');
    };
    const badge = (p) => (p.origin === 'tpl' ? `<i class="gs-orig tpl">템플릿${p.from ? ' · ' + esc(p.from) : ''}</i>` : '<i class="gs-orig blank">빈 캔버스</i>');
    view.innerHTML = `<div class="gs-home">
      <header class="gs-top"><a class="gs-logo" href="#/">${LOGO}<b>WEMB Studio</b><i>V2</i></a><span class="gs-tag">워크스테이션 — 빈 캔버스 · 프로젝트 템플릿으로 만들고 고친 작업</span><span class="gs-sp"></span>
        <label class="gs-btn">파일 열기<input type="file" accept=".json,application/json" id="gsOpen" hidden></label>
        <a class="gs-btn primary" href="#/">＋ 새로 만들기</a></header>
      <section class="gs-hs"><h2>워크스테이션 <small>${all.length}</small></h2>
        <div class="gs-wsf">${[['all', '전체'], ['blank', '빈 캔버스'], ['tpl', '프로젝트 템플릿']].map(([k, t]) => `<button data-wsf="${k}" class="${wsFilter === k ? 'on' : ''}">${t} <small>${n[k]}</small></button>`).join('')}</div>
        ${list.length ? `<div class="gs-plist">${list.map((p) => `<article class="gs-pcard" data-open="${p.id}">
          <div class="gs-pcover" data-cover="${esc(p.cover || '')}" data-theme="${p.theme}"></div>
          <div class="gs-pmeta"><b>${esc(p.name)}</b><span>${badge(p)} 화면 ${p.pages} · ${ago(p.updatedAt)}${p.pins ? ` · <em>피드백 ${p.pins}</em>` : ''}</span></div>
          <div class="gs-pact"><button data-dup="${p.id}" title="복제">⧉</button><button data-del="${p.id}" title="삭제">✕</button></div></article>`).join('')}</div>`
          : `<div class="gs-hempty"><p>${all.length ? '이 갈래에는 아직 작업이 없어요.' : '아직 작업이 없어요.'}</p><p><a class="gs-link" href="#/">＋ 새로 만들기</a>에서 <b>빈 캔버스로 시작</b>하거나 <b>프로젝트 템플릿</b>을 고르면 여기에 모여요.</p></div>`}
      </section></div>`;
    view.querySelectorAll('[data-wsf]').forEach((b) => b.addEventListener('click', () => { wsFilter = b.dataset.wsf; projects(); }));
    view.querySelectorAll('[data-open]').forEach((c) => c.addEventListener('click', async (e) => {
      const dup = e.target.closest('[data-dup]'), del = e.target.closest('[data-del]');
      if (dup) { WEMB2.store.duplicate(dup.dataset.dup); return projects(); }
      if (del) {
        const m = all.find((x) => x.id === del.dataset.del);
        if (await WEMB2.confirm('“' + m.name + '” 작업을 지울까요?', '이 브라우저에서 영구히 지워져요. 필요하면 먼저 파일로 내보내 두세요.')) { WEMB2.store.remove(m.id); projects(); }
        return;
      }
      location.hash = '#/p/' + c.dataset.open;
    }));
    view.querySelectorAll('[data-cover]').forEach((c) => { if (c.dataset.cover) cover(c, c.dataset.cover, c.dataset.theme); });
    openFile($('#gsOpen'));
  }
  function pickTemplate() {
    const libs = WEMB2.stock.libs().map((l) => Object.assign(l, { screens: WEMB2.stock.search('', { cat: 'screen', lib: l.key }) })).filter((l) => l.screens.length && l.key !== 'standard');
    const d = document.createElement('div');
    d.className = 'gs-modal';
    d.innerHTML = `<div class="gs-dlg wide" role="dialog" aria-modal="true"><h3>프로젝트 템플릿으로 시작</h3><p class="gs-note">고른 템플릿의 화면이 모두 페이지로 들어와요. 필요 없는 화면은 지우고, 블록에서 다른 템플릿의 부품을 끌어와 섞어도 돼요.</p>
      <div class="gs-tgrid">${libs.map((l) => `<button class="gs-tcard" data-lib="${l.key}"><div class="gs-pcover" data-scr="${l.screens[0].id}"></div><b>${esc(l.name)}</b><span>화면 ${l.screens.length} · 블록 ${l.count - l.screens.length}</span></button>`).join('')}</div>
      <div class="gs-row"><span class="gs-sp"></span><button class="gs-btn" data-no>닫기</button></div></div>`;
    document.body.appendChild(d);
    const close = () => d.remove();
    d.querySelector('[data-no]').onclick = close;
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
    const io = new IntersectionObserver((ents) => ents.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      const sc = WEMB2.stock.get(en.target.dataset.scr);
      cover(en.target, en.target.dataset.scr, (sc && sc.defTheme) || 'dark');
    }), { root: d.querySelector('.gs-tgrid'), rootMargin: '200px' });
    d.querySelectorAll('[data-scr]').forEach((c) => io.observe(c));
    d.querySelectorAll('[data-lib]').forEach((b) => b.addEventListener('click', () => {
      const l = libs.find((x) => x.key === b.dataset.lib);
      const p = WEMB2.store.create(l.name, (l.screens[0] && l.screens[0].defTheme) || 'dark');
      p.themeFix = 1;
      p.origin = 'tpl'; p.from = l.name;
      p.pages = l.screens.map((s) => {
        const g = WEMB2.store.newPage(s.name.split(/\s+[—-]\s+/).pop());
        g.items.push({ id: WEMB2.store.uid('it'), t: 'stock', ref: s.id, x: 0, y: 0, w: 1920, h: 1080, nw: 1920, nh: 1080, lock: true, edits: {} });
        return g;
      });
      WEMB2.store.save(p);
      close();
      location.hash = '#/p/' + p.id;
    }));
  }

  /* ── 미리보기(발표) ── */
  WEMB2.present = (function () {
    let on = false, P = null, i = 0, box = null;
    function start(project, at) {
      P = project; i = at || 0; on = true;
      WEMB2.live.resetAlerts();
      WEMB2.live.onMode = (m) => setMode(m);   /* 조치 막대의 '정상 상황으로' */
      box = document.createElement('div');
      box.className = 'gs-present';
      box.innerHTML = '<div class="gs-pstage"></div><div class="gs-pbar"><b class="gs-plive" title="실시간 미리보기 — 시계 · 숫자 · 차트가 흐르고, 마우스 오버 · 클릭에 반응해요">● LIVE</b><span class="gs-psc" title="상황 — 숫자 키 1~5"><button data-sc="normal">정상</button><button data-sc="warning">경고</button><button data-sc="minor">주의</button><button data-sc="major">경계</button><button data-sc="critical">위험</button></span><button class="gs-pev" data-p="event" title="지금 이상 발생 (N)">⚡ 이상 발생</button><button data-p="prev">‹</button><span class="gs-pinfo"></span><button data-p="next">›</button><button data-p="edit" title="이 화면 고치기 (E)">이 화면 고치기</button><button data-p="end">끝내기 (Esc)</button></div>';
      document.body.appendChild(box);
      box.querySelector('[data-p="prev"]').onclick = () => go(i - 1);
      box.querySelector('[data-p="next"]').onclick = () => go(i + 1);
      box.querySelector('[data-p="end"]').onclick = () => stop();
      /* 시나리오 — 상황 바꾸기 · 지금 이벤트 발생(왼쪽 레일 '시나리오'와 같은 값, 프로젝트에 저장) */
      box.querySelectorAll('.gs-psc [data-sc]').forEach((b) => (b.onclick = () => setMode(b.dataset.sc)));
      box.querySelector('[data-p="event"]').onclick = () => fire();
      markMode();
      box.querySelector('[data-p="edit"]').onclick = () => stop(true);
      /* 화면을 눌러도 넘어가지 않는다 — 클릭은 컴포넌트(메뉴 · 탭 · 표 줄 · 팝업)로 간다. 넘기기는 아래 막대 · ←→ 키.
         템플릿 안 링크(<a href>)는 다른 페이지로 나가 미리보기가 꺼지므로 막는다 */
      box.querySelector('.gs-pstage').addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (a && !/^#?$/.test(a.getAttribute('href') || '')) e.preventDefault(); }, true);
      document.addEventListener('keydown', key, true);
      window.addEventListener('resize', fitP);
      try { box.requestFullscreen && box.requestFullscreen().catch(() => {}); } catch (e) {}
      document.addEventListener('fullscreenchange', fsOut);
      /* 아래 막대는 처음 잠깐 보여 주고 숨긴다(올리면 다시) — 화면 아래 컴포넌트를 가리지 않게 */
      const bar = box.querySelector(".gs-pbar"); bar.classList.add("show"); setTimeout(() => bar && bar.classList.remove("show"), 2600);
      go(i);
    }
    function markMode() { const m = WEMB2.live.normScenario(P.scenario).mode; box.querySelectorAll('.gs-psc [data-sc]').forEach((b) => b.classList.toggle('on', b.dataset.sc === m)); }
    function setMode(m) {
      P.scenario = WEMB2.live.normScenario(Object.assign({}, P.scenario, { mode: m }));
      WEMB2.live.setScenario(P.scenario);
      try { WEMB2.editor.commit({ noThumb: true }); } catch (e) {}
      markMode();
    }
    function fire() { if (!WEMB2.live.fireEvent()) WEMB2.toast('화면이 다 뜬 뒤에 눌러 주세요'); }
    function fsOut() { if (on && !document.fullscreenElement && box && box.__fs) stop(); if (document.fullscreenElement) box.__fs = true; }
    let goSeq = 0;
    function go(n) {
      if (n < 0 || n >= P.pages.length) return;
      i = n;
      const my = ++goSeq;
      WEMB2.live.stop();
      const st = box.querySelector('.gs-pstage');
      st.innerHTML = '<div class="gs-ploading">불러오는 중…</div>';
      box.querySelector('.gs-pinfo').textContent = (i + 1) + ' / ' + P.pages.length + ' · ' + P.pages[i].name;
      /* 블록 모듈을 다 실은 뒤 그리고, 한 프레임 뒤(배치가 끝난 뒤) 실시간 층을 켠다 */
      const page = P.pages[i];
      const stocks = page.items.filter((it) => it.t === 'stock').map((it) => WEMB2.stock.get(it.ref)).filter(Boolean);
      WEMB2.stock.ready(stocks).then(() => {
        if (!on || my !== goSeq) return;
        st.innerHTML = '';
        const pg = WEMB2.render.pageBox(page, P.theme, 'gs-pslide', P.size);
        pg.style.background = page.bg || (P.globals && P.globals.canvasBg) || '';
        st.appendChild(pg);
        fitP();
        requestAnimationFrame(() => requestAnimationFrame(() => { if (on && my === goSeq) WEMB2.live.start(pg, P, page, (n) => go(n)); }));
      });
    }
    function fitP() {
      const s = box && box.querySelector('.gs-pslide');
      if (!s) return;
      s.style.transform = 'translate(-50%,-50%) scale(' + Math.min(innerWidth / P.size.w, innerHeight / P.size.h) + ')';
    }
    /* 넘기기 키만 가로챈다 — 화면 안 입력 칸 · 단추가 쓰는 키(글자 · Enter · Space)는 컴포넌트로 보낸다 */
    function key(e) {
      if (!on) return;
      const ae = document.activeElement;
      if (ae && (/INPUT|TEXTAREA|SELECT/.test(ae.tagName) || ae.isContentEditable)) { if (e.key === 'Escape') ae.blur(); return; }
      const k = e.key;
      let hit = true;
      if (['ArrowRight', 'PageDown'].includes(k)) go(i + 1);
      else if (['ArrowLeft', 'PageUp'].includes(k)) go(i - 1);
      else if (k === 'Home') go(0);
      else if (k === 'End') go(P.pages.length - 1);
      else if (k === 'Escape') { if (!WEMB2.live.escape()) stop(); }
      else if (k === 'e' || k === 'E') stop(true);
      else if (/^[1-5]$/.test(k)) setMode(['normal', 'warning', 'minor', 'major', 'critical'][+k - 1]);
      else if (k === 'n' || k === 'N' || e.code === 'KeyN') fire();
      else hit = false;
      if (hit) { e.preventDefault(); e.stopPropagation(); }
    }
    function stop(edit) {
      if (!on) return;
      on = false;
      WEMB2.live.stop();
      WEMB2.live.resetAlerts();
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('fullscreenchange', fsOut);
      window.removeEventListener('resize', fitP);
      try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) {}
      box.remove(); box = null;
      WEMB2.editor.gotoPage(i);
      if (edit) WEMB2.toast('“' + P.pages[i].name + '” 화면이에요 — 고치거나 피드백(C)을 남기세요');
    }
    return { start, stop, on: () => on };
  })();

  /* ── 라우팅 ── */
  function route() {
    const m = /^#\/p\/([^/?]+)/.exec(location.hash);
    if (m) {
      const p = WEMB2.store.load(m[1]);
      if (!p) { WEMB2.toast('이 브라우저에 없는 프로젝트예요', 'warn'); location.replace('#/'); return; }
      document.title = p.name + ' — WEMB Studio V2';
      if (WEMB2.editor.project && WEMB2.editor.project.id === p.id) return;
      WEMB2.editor.close();
      /* 새 버전으로 새로고침했으면 보던 화면(페이지)으로 돌아간다 */
      let pi = 0;
      try { const k = JSON.parse(sessionStorage.getItem('v2keep') || 'null'); if (k && k.id === p.id) pi = k.pi || 0; sessionStorage.removeItem('v2keep'); } catch (e) { /* 무시 */ }
      WEMB2.editor.open(view, p, pi);
      return;
    }
    document.title = 'WEMB Studio V2';
    if (location.hash.indexOf('#/projects') === 0) projects(); else home();
  }
  window.addEventListener('hashchange', route);

  /* ── 새 버전 감지 — 이 앱은 처음 열 때 한 번만 코드를 읽는다. 열어 둔 채로 코드가 바뀌면(index.html 의 ?v= 가 다르면)
     저장하고 저절로 새로고침한다(보던 화면 유지). 끌거나 글자를 치는 중에는 미룬다. 창으로 돌아올 때 · 화면 이동 때 · 15초마다 확인 */
  (() => {
    const sig = (doc) => [...doc.querySelectorAll('script[src], link[rel="stylesheet"][href]')]
      .map((e) => e.getAttribute('src') || e.getAttribute('href')).filter((u) => /\?v=/.test(u)).sort().join('|');
    const mine = sig(document);
    let busy = false, down = false;
    window.addEventListener('pointerdown', () => { down = true; }, true);
    window.addEventListener('pointerup', () => { down = false; }, true);
    const typing = () => { const el = document.activeElement; return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable); };
    async function check() {
      if (busy || down || typing() || !mine) return;   /* 숨은 탭도 새로고침해 둔다(돌아오면 이미 새 버전) */
      busy = true;
      try {
        const t = await (await fetch('index.html', { cache: 'no-store' })).text();
        const next = sig(new DOMParser().parseFromString(t, 'text/html'));
        if (next && next !== mine) {
          const E = WEMB2.editor;
          if (E && E.P) { try { sessionStorage.setItem('v2keep', JSON.stringify({ id: E.P.id, pi: E.pi })); } catch (e) { /* 무시 */ } }
          try { sessionStorage.setItem('v2upd', '1'); } catch (e) { /* 무시 */ }
          if (E && E.P) E.close();
          location.reload();
          return;
        }
      } catch (e) { /* 서버가 잠깐 없으면 다음에 */ }
      busy = false;
    }
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('hashchange', check);
    setInterval(check, 15000);
    try { if (sessionStorage.getItem('v2upd')) { sessionStorage.removeItem('v2upd'); setTimeout(() => WEMB2.toast('새 버전으로 바꿨어요'), 600); } } catch (e) { /* 무시 */ }
  })();
  window.addEventListener('beforeunload', () => WEMB2.editor.close());
  route();
})();
