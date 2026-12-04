/* ── 브랜드 — 고객 로고 · 회사 이름 · 시스템 이름을 모든 템플릿 헤더에 한 번에 ──
   글로벌 스타일 › Brand 에서 정한다(P.globals.brand = { logo: dataURL, name, system }).
   블록이 그려질 때마다(render.sync · 블록 타일 · 시작 화면) apply(root) 로 바꾼다 — 원본 템플릿은 그대로.
   · 로고 그림: 헤더의 로고 그림(src 에 logo 가 든 img — 로그아웃 아이콘은 빼고)을 고객 로고로(비율 유지 · 왼쪽 맞춤)
   · 회사 이름: 'WEMB Studio' · 'WEMB 에너지(주)' 같은 워드마크 글자를 회사 이름으로
   · 시스템 이름: 로고가 든 브랜드 칸(Brand · BI · Logo Group …) 안의 다른 첫 글자(FMS Dashboard · One-View …)를 시스템 이름으로 */
WEMB2.brand = (function () {
  let cur = null;
  let key = '';
  function set(b) {
    cur = b && (b.logo || b.symbol || b.name || b.system) ? b : null;
    key = cur ? [(cur.logo || '').length, (cur.logo || '').slice(-24), (cur.symbol || '').length, cur.name || '', cur.system || ''].join('|') : '';
  }
  const LOGO_SRC = /logo|wemb|(^|[\/_-])bi[\/_.-]|brand/i;
  const NOT_LOGO = /logout|log-out|sign-?out/i;
  const BRAND_NAME = /(^|[\s/_-])(logo|brand|bi|ci)(?=$|[\s/_\d-])/i;
  const WORDMARK = /^(wemb studio|wemb 에너지\(주\)|wemb)$/i;
  const named = (el, re, depth) => { for (let q = el, d = 0; q && d < depth; q = q.parentElement, d++) if (re.test((q.getAttribute && q.getAttribute('data-name')) || '')) return q; return null; };
  const brandBox = (el) => named(el, /(^|[\s/_-])(brand|bi|ci|logo group|logo slot|header brand|title group)(?=$|[\s/_\d-])/i, 4);
  function apply(root) {
    if (!cur || !root) return 0;
    let n = 0;
    const boxes = new Set();
    /* 로고 그림 */
    if (cur.logo || cur.symbol) {
      root.querySelectorAll('img').forEach((img) => {
        const src = img.getAttribute('src') || '';
        if (NOT_LOGO.test(src) || img.classList.contains('v2-brand-logo')) return;
        if (!(LOGO_SRC.test(src) && (named(img, BRAND_NAME, 4) || /logo/i.test(src)))) return;
        /* 로고 칩 · 마크(정사각 자리)엔 심볼, 가로 로고 자리엔 로고 — 한쪽만 있으면 있는 것으로 */
        const square = /chip|mark|symbol|emblem|icon/i.test(src);
        const pic = (square ? cur.symbol || cur.logo : cur.logo || cur.symbol);
        if (!pic) return;
        img.setAttribute('src', pic);
        img.classList.add('v2-brand-logo');
        img.style.setProperty('object-fit', 'contain', 'important');
        img.style.setProperty('object-position', 'left center', 'important');
        const bx = brandBox(img); if (bx) boxes.add(bx);
        n++;
      });
      /* V2 가 바꿔 끼운 로고 칩(반도체 FMS 허브) */
      root.querySelectorAll('img.v2-brand-chip').forEach((img) => { img.setAttribute('src', cur.symbol || cur.logo); img.style.objectFit = 'contain'; n++; });
    }
    /* 회사 이름 · 시스템 이름 */
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const words = [];
    let t;
    while ((t = tw.nextNode())) if (WORDMARK.test(t.data.trim())) words.push(t);
    words.forEach((w) => {
      const bx = brandBox(w.parentElement) || named(w.parentElement, BRAND_NAME, 3);
      if (bx) boxes.add(bx);
      if (cur.name) { w.data = w.data.replace(w.data.trim(), cur.name); unclip(w.parentElement); w.parentElement.classList.add('v2-brand-name'); n++; }
    });
    if (cur.system) boxes.forEach((bx) => {
      const t2 = document.createTreeWalker(bx, NodeFilter.SHOW_TEXT);
      let x;
      while ((x = t2.nextNode())) {
        const s = x.data.trim();
        if (!s || s === cur.name || WORDMARK.test(s) || s.length > 30 || /^[\d\s.:\-/·|]+$/.test(s) || (WEMB2.clock && WEMB2.clock.isClock(s))) continue;
        /* 제목이 이웃한 글자 조각 여럿이면(FMS + Dashboard) 묶음 전체를 한 제목으로 — 첫 조각에 쓰고 나머지는 비운다 */
        let grp = x.parentElement;
        while (grp.parentElement && grp.parentElement !== bx && (grp.parentElement.textContent || '').trim().length <= 40 && !WORDMARK.test((grp.parentElement.textContent || '').trim()) && !(cur.name && grp.parentElement.textContent.includes(cur.name))) grp = grp.parentElement;
        const t3 = document.createTreeWalker(grp, NodeFilter.SHOW_TEXT);
        let y, first = true;
        while ((y = t3.nextNode())) { if (!y.data.trim()) continue; if (first) { y.data = y.data.replace(y.data.trim(), cur.system); unclip(y.parentElement); first = false; } else y.data = ''; }
        n++; break;
      }
    });
    return n;
  }
  /* 글자 칸이 Figma 고정 폭이면 잘린다 — 한 줄로, 넘쳐도 보이게 */
  function unclip(el) {
    if (!el || el.children.length) return;
    el.style.setProperty('white-space', 'nowrap', 'important');
    el.style.setProperty('overflow', 'visible', 'important');
    el.style.setProperty('text-overflow', 'clip', 'important');
    el.style.setProperty('width', 'auto', 'important');
    el.style.setProperty('max-width', 'none', 'important');
  }
  return { set, apply, get key() { return key; }, get cur() { return cur; } };
})();
