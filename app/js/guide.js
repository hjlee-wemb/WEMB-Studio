/* ── 따라 하기 — 처음 쓰는 사람에게 여섯 걸음만: AI 어시스턴트 · 블록 · 바꾸기 · 바로 고치기 · 브랜드 · 미리보기 ──
   처음 편집기를 열면 한 번 저절로(localStorage 'wembs-guide'), 위의 '사용법'을 누르면 다시. 자동 검사(navigator.webdriver)에서는 저절로 띄우지 않는다.
   화면을 가리지 않게 — 대상에 테두리만 두르고, 설명 카드는 대상 옆에 둔다(누르는 건 그대로 된다) */
WEMB2.guide = (function () {
  const KEY = 'wembs-guide';
  const STEPS = [
    { sel: '#gsRail [data-panel="ai"]', title: 'AI 어시스턴트', body: '고객이 하는 말을 <b>그대로</b> 적으면 가진 블록을 <b>한 디자인</b>으로 조합해 화면을 짜요. 모양 · 아이콘 · 색이 맞춰져 나오고, "표도 넣어 줘" · "색은 남색으로" · "다른 디자인으로"처럼 이어서 말하면 고쳐요.', open: 'ai' },
    { sel: '#gsRail [data-panel="blocks"]', open: 'blocks', title: '블록 넣기', body: '<b>추천 블록</b>은 통째로 놓기 좋은 것만 용도별로 모아 두었어요. 업종을 고르면 그 업종 블록만 보여요. 찾기 칸에 <b>알람 · 가동률 · 전력 추이</b>처럼 고객 말 그대로 적어도 돼요.' },
    { sel: '#gsStage', title: '다른 디자인으로 바꾸기', body: '블록을 누르고 도구 막대의 <b>⇄</b> 를 누르면 같은 자리 · 같은 크기로 계속 바꿔 볼 수 있어요. 글자가 너무 작아지면 알려 주고 <b>이 칸에 맞는 블록</b>을 바로 넣어 줘요.' },
    { sel: '#gsStage', title: '그 자리에서 고치기', body: '글자 · 숫자는 <b>두 번 눌러</b> 바로 고쳐요. 표 · 이벤트 · KPI · 차트 부품은 엑셀에서 표를 복사해 부품을 고른 채 <b>Ctrl+V</b> 하면 한 번에 바뀌어요. 실수하면 <b>Ctrl+Z</b>.' },
    { sel: '#gsRail [data-panel="styles"]', title: '고객 브랜드 · 한 디자인', body: '고객 로고 · 회사 이름 · 색은 <b>글로벌 스타일</b>에서 모든 화면에 한 번에. 여러 템플릿 블록이 섞였으면 <b>블록 디자인</b>에서 한 디자인으로 맞춰요.' },
    { sel: '#gsPreview', title: '보여 주기', body: '<b>미리보기(F5)</b> 는 숫자 · 시계 · 차트가 움직이는 실제 화면처럼 돌아가요. 숫자 키 1~5 로 정상 → 위험 상황을 바꿔 보여 줄 수 있어요.' },
  ];
  let box = null, ring = null, i = 0;
  function auto(E) {
    let seen = false;
    try { seen = !!localStorage.getItem(KEY); } catch (e) { /* 무시 */ }
    if (seen || navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent)) return;
    setTimeout(() => { if (E.root && E.root.isConnected) start(E); }, 900);
  }
  function stop(done) {
    if (box) box.remove();
    if (ring) ring.remove();
    box = ring = null;
    window.removeEventListener('resize', place);
    document.removeEventListener('keydown', key, true);
    if (done) { try { localStorage.setItem(KEY, '1'); } catch (e) { /* 무시 */ } }
  }
  const visible = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4; };
  function target() {
    const s = STEPS[i];
    return [...document.querySelectorAll(s.sel)].find(visible) || null;
  }
  function place() {
    if (!box) return;
    const el = target();
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2 - 150, top: innerHeight / 2 - 60, width: 300, height: 0, right: innerWidth / 2 + 150, bottom: innerHeight / 2 - 60 };
    ring.hidden = !el;
    if (el) Object.assign(ring.style, { left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' });
    const bw = box.offsetWidth, bh = box.offsetHeight, big = r.width > innerWidth * 0.4;
    let x, y;
    if (big) { x = r.left + r.width / 2 - bw / 2; y = Math.min(innerHeight - bh - 16, r.bottom - bh - 24); }
    else if (r.right + 16 + bw < innerWidth) { x = r.right + 16; y = r.top; }
    else { x = r.left - bw - 16; y = r.top; }
    box.style.left = Math.max(12, Math.min(innerWidth - bw - 12, x)) + 'px';
    box.style.top = Math.max(12, Math.min(innerHeight - bh - 12, y)) + 'px';
  }
  function show() {
    const s = STEPS[i];
    if (s.open && WEMB2.panels) WEMB2.panels.setLeft(s.open);
    box.innerHTML = `<div class="gs-gdn">${i + 1} / ${STEPS.length}</div><h4>${s.title}</h4><p>${s.body}</p>
      <div class="gs-gdb"><button class="gs-btn sm" data-g="docs">단축키 · 자세히</button><span class="gs-sp"></span>${i ? '<button class="gs-btn sm" data-g="prev">이전</button>' : ''}<button class="gs-btn sm primary" data-g="next">${i === STEPS.length - 1 ? '시작하기' : '다음'}</button></div>
      <button class="gs-gdx" data-g="end" title="그만 보기 (Esc)">✕</button>`;
    requestAnimationFrame(place);
  }
  function key(e) { if (e.key === 'Escape' && box) { e.stopPropagation(); stop(true); } }
  function start(E) {
    stop(false);
    i = 0;
    /* 첫 걸음(요구로 짜기)은 그 단추가 보일 때만 — 빈 화면이 아니면 틀 패널의 단추를 가리킨다 */
    ring = document.createElement('div'); ring.className = 'gs-gring';
    box = document.createElement('div'); box.className = 'gs-gcard'; box.setAttribute('role', 'dialog');
    document.body.appendChild(ring); document.body.appendChild(box);
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-g]'); if (!b) return;
      const g = b.dataset.g;
      if (g === 'end') return stop(true);
      if (g === 'docs') { if (WEMB2.panels && WEMB2.panels.docs) WEMB2.panels.docs(); return; }
      if (g === 'prev') { i = Math.max(0, i - 1); return show(); }
      if (i >= STEPS.length - 1) return stop(true);
      i++; show();
    });
    window.addEventListener('resize', place);
    document.addEventListener('keydown', key, true);
    show();
  }
  return { start, stop, auto, STEPS, on: () => !!box };
})();
