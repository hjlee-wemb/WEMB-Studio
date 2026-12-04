/* ── 시계 도장 — 템플릿 · 블록 속 시계는 늘 '이 페이지를 연 시각'으로 보인다 ──

   템플릿은 Figma 그대로라 헤더 시계가 만든 날의 시각(2026-04-13 09:00:00 · 0000-00-00 00:00:00 같은 자리표)으로 박혀 있다.
   블록이 그려질 때마다(캔버스 · 페이지 썸네일 · 블록 타일 · 시작 화면 · 미리보기 · 내보내기) 시계 글자를 연 시각으로 바꾼다.
   · 시계 = 날짜 · 시각 모양의 글자(2026-11-30 · 08:24:17 / 08시 24분 42초 / 2026. 11. 30. / 2026-04-13 TUE / 09:00:00).
     시각만 있는 것은 초까지 있거나 '시 · 분' 모양일 때만(축의 18:00 같은 것은 빼기). 모양(구분자 · 한글 · 요일)은 그대로 두고 숫자만.
   · 이벤트 목록 · 표의 발생 시각은 데이터라 그대로 둔다 — 같은 모양의 형제 줄이 둘 이상 더 있는 자리.
   · 그림 시계 — 글자가 아니라 경로(SVG path)로 그린 시계(SK하이닉스 1층 · UPS 팝업의 Date · Time 레이어)는
     경로를 숨기고 같은 자리 · 크기 · 색의 글자를 얹는다(그 뒤로는 글자 시계와 같다 — 미리보기에선 흐른다).
   미리보기의 실시간 층(app/js/live.js)은 같은 규칙으로 찾아 지금 시각으로 흘린다. */
WEMB2.clock = (function () {
  const OPEN = new Date();
  const WD_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'], WD_KO = ['일', '월', '화', '수', '목', '금', '토'];
  const DATE_RE = /(\d{4})(\s*[-./년]\s*)(\d{1,2})(\s*[-./월]\s*)(\d{1,2})/;
  const TIME_RE = /(\d{1,2})(\s*[:시]\s*)(\d{2})(?:(\s*[:분]\s*)(\d{2}))?/;
  const SHORT_RE = /(^|[^\d])(\d{1,2})([./])(\d{1,2})(?![./]?\d)/;
  const WORDS_RE = /(갱신|기준|업데이트|현재|최종|Updated|Update|Last update|As of|as of|Now)/g;
  const WD_RE = /\b(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b|([(（]\s*)([일월화수목금토])(요일)?(\s*[)）])/;
  function isClock(t) {
    t = String(t || '').trim();
    if (!t || t.length > 40) return false;
    const d = DATE_RE.exec(t), h = TIME_RE.exec(t);
    if (!d && !h) return false;
    const words = WORDS_RE.test(t); WORDS_RE.lastIndex = 0;
    /* 시각만 있으면 초까지 있거나 '시 · 분' 모양이거나 '갱신 · 기준' 이 붙은 것만(축의 18:00 같은 것은 빼기) */
    if (!d && h && h[5] == null && !/시/.test(h[2]) && !words) return false;
    let rest = t.replace(DATE_RE, '').replace(TIME_RE, '').replace(WD_RE, '').replace(/[일월화수목금토]요일/g, '').replace(WORDS_RE, '');
    if (!d && h) rest = rest.replace(SHORT_RE, '$1');
    return rest.replace(/[\s.·,:\-/초일요()（）|]/g, '').length === 0;
  }
  const pad = (n) => String(n).padStart(2, '0');
  function fmt(src, d) {
    let out = String(src);
    if (!DATE_RE.test(out) && TIME_RE.test(out)) out = out.replace(SHORT_RE, (m, pre, mo, sep, dd) => pre + (mo.length === 1 ? d.getMonth() + 1 : pad(d.getMonth() + 1)) + sep + (dd.length === 1 ? d.getDate() : pad(d.getDate())));
    return out
      .replace(DATE_RE, (m, y, s1, mo, s2, dd) => d.getFullYear() + s1 + (mo.length === 1 ? d.getMonth() + 1 : pad(d.getMonth() + 1)) + s2 + (dd.length === 1 ? d.getDate() : pad(d.getDate())))
      .replace(TIME_RE, (m, hh, s1, mi, s2) => pad(d.getHours()) + s1 + pad(d.getMinutes()) + (s2 != null ? s2 + pad(d.getSeconds()) : ''))
      .replace(/^(\s*[(（]?\s*)([일월화수목금토])((요일)?\s*[)）]?\s*)$/, (m, a, ko, b) => a + WD_KO[d.getDay()] + b)
      .replace(/([일월화수목금토])요일/, () => WD_KO[d.getDay()] + '요일')
      .replace(WD_RE, (m, en, o, ko, yo, c) => {
        if (en) { const w = WD_EN[d.getDay()]; return en === en.toUpperCase() ? w : w[0] + w.slice(1).toLowerCase(); }
        return o + WD_KO[d.getDay()] + (yo || '') + c;
      });
  }
  /* 목록 · 표 안의 시각인가 — 위로 올라가며, 같은 태그의 형제 가운데 시각 · 날짜 글자를 가진 것이 둘 이상이면 줄이다 */
  const STAMPISH = /\d{1,2}:\d{2}|\d{4}[-./]\d{1,2}[-./]\d{1,2}/;
  const sigOf = (e) => e.tagName + '|' + ((e.getAttribute('data-name') || '').replace(/[_\s]*\d+$/, '') || String(e.className && e.className.baseVal != null ? e.className.baseVal : e.className || '').replace(/\bn[I\d][\w;:-]*/g, '').replace(/[_-]?\d+\b/g, '').trim());
  const CAM_RE = /cctv|camera|\bcam\b|video|viewer|영상|카메라|feed|\bosd\b/i;
  const camLike = (el, root) => { for (let q = el, d = 0; q && q !== root && d < 5; q = q.parentElement, d++) { if (CAM_RE.test((q.getAttribute && q.getAttribute('data-name')) || '')) return true; } return false; };
  function inList(el, root) {
    if (camLike(el, root)) return false;
    for (let q = el, d = 0; q && q !== root && d < 7; q = q.parentElement, d++) {
      const p = q.parentElement;
      if (!p) break;
      const sg = sigOf(q);
      let n = 0;
      for (const c of p.children) if (c !== q && (sigOf(c) === sg || (c.tagName === q.tagName && c.childElementCount === q.childElementCount && c.childElementCount > 0)) && STAMPISH.test(c.textContent) && ++n >= 2) return true;
      if (/^(TR|LI)$/.test(q.tagName) || /\b(Row|Tr|Item|List)\b/.test(q.getAttribute('data-name') || '')) { for (const c of p.children) if (c !== q && c.tagName === q.tagName && STAMPISH.test(c.textContent) && ++n >= 2) return true; }
    }
    return false;
  }
  /* 타이머 · 경과 시간(00:12:34) 은 시계가 아니다 — 가까운 조상 이름으로 */
  const TIMER_RE = /timer|elapsed|duration|countdown|remain|stopwatch|경과|남은|소요/i;
  const timerLike = (el) => { for (let q = el, d = 0; q && d < 4; q = q.parentElement, d++) { if (TIMER_RE.test((q.getAttribute && q.getAttribute("data-name")) || "") || TIMER_RE.test(typeof q.className === "string" ? q.className : "")) return true; } return false; };
  /* 글자 시계 찾기 — 텍스트 노드 목록 */
  const WD_ONLY = /^\s*[(（]?\s*(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat|[일월화수목금토](요일)?)\s*[)）]?\s*$/;
  function find(root) {
    const out = [], wds = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
      const p = n.parentElement;
      if (!p || p.closest('style, script, defs')) continue;
      if (isClock(n.data) && !inList(p, root) && !timerLike(p)) out.push(n);
      else if (WD_ONLY.test(n.data)) wds.push(n);
    }
    wds.forEach((w) => {
      for (let q = w.parentElement, d = 0; q && q !== root && d < 3; q = q.parentElement, d++) {
        if (out.some((c) => q.contains(c) && DATE_RE.test(c.data))) { out.push(w); break; }
      }
    });
    return out.concat(findGroups(root, new Set(out)));
  }
  /* 그림 시계 — 이름이 Date · Time 인 SVG 묶음 안에 글자 없이 경로만 있고, 위 묶음이 Timestamp · Clock 인 것 */
  const GLYPH_RE = /^(Date|Time)(_\d+)?$/;
  function glyphClocks(root) {
    return [...root.querySelectorAll('svg g[data-name]')].filter((g) => {
      if (!GLYPH_RE.test(g.getAttribute('data-name')) || g.querySelector('text') || g.hasAttribute('data-clock')) return false;
      const up = g.parentElement && g.parentElement.closest('[data-name]');
      return up && /Timestamp|Clock/i.test(up.getAttribute('data-name') || '') && g.querySelector('path');
    });
  }
  function glyphToText(g, d, tries) {
    let bb = null;
    try { bb = g.getBBox(); } catch (e) {}
    /* 아직 화면에 붙기 전(썸네일 · 미리보기를 만드는 중)이면 붙은 뒤에 */
    if (!bb || !bb.width) { if ((tries || 0) < 40) requestAnimationFrame(() => glyphToText(g, d, (tries || 0) + 1)); return; }
    if (g.hasAttribute('data-clock')) return;
    const isDate = /^Date/.test(g.getAttribute('data-name'));
    const first = g.querySelector('path');
    const fill = (first && (first.getAttribute('fill') || getComputedStyle(first).fill)) || '#fff';
    const ns = 'http://www.w3.org/2000/svg';
    const tx = document.createElementNS(ns, 'text');
    tx.setAttribute('x', bb.x);
    tx.setAttribute('y', bb.y + bb.height);
    tx.setAttribute('textLength', bb.width);
    tx.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    tx.setAttribute('fill', fill);
    tx.setAttribute('class', 'v2-glyph-clock');
    tx.style.font = '500 ' + (bb.height * 1.36).toFixed(1) + 'px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif';
    tx.style.fontVariantNumeric = 'tabular-nums';
    tx.textContent = isDate ? fmt('0000-00-00', d) : fmt('00:00:00', d);
    [...g.children].forEach((c) => { c.style.display = 'none'; });
    g.appendChild(tx);
    g.setAttribute('data-clock', isDate ? 'date' : 'time');
  }
  /* ── 묶음 시계 ── */
  const G_TOKEN = /(\d{4}\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d{1,2}\s*[.일]?)|(\d{2}[-./]\d{1,2}[-./]\d{1,2})|(\d{1,2}\s*:\s*\d{2}(?:\s*:\s*\d{2})?)|(\d{1,2}\s*[-./]\s*\d{1,2})|(\d{2})|(am|pm|AM|PM|a\.m\.|p\.m\.|오전|오후)|(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat|[일월화수목금토](?:요일)?)|(갱신|기준|업데이트|현재|최종|Updated|Update|As of|as of|Now)|([\s[\]()（）·,|]+)/g;
  function groupKinds(text) {
    const t = text.replace(/\s+/g, ' ').trim();
    if (!t || t.length > 48) return null;
    const k = { ymd: 0, yymd: 0, time: 0, sec: 0, md: 0, num: 0, ampm: 0, wd: 0 };
    let pos = 0, m;
    G_TOKEN.lastIndex = 0;
    while ((m = G_TOKEN.exec(t))) {
      if (m.index !== pos) return null;   /* 모르는 글자가 끼면 시계가 아니다 */
      pos = G_TOKEN.lastIndex;
      if (m[1]) k.ymd++; else if (m[2]) k.yymd++; else if (m[3]) { k.time++; if (/:\s*\d{2}\s*:/.test(m[3])) k.sec++; } else if (m[4]) k.md++; else if (m[5]) k.num++; else if (m[6]) k.ampm++; else if (m[7]) k.wd++;
      if (!m[0]) G_TOKEN.lastIndex++;
    }
    if (pos !== t.length || k.time !== 1) return null;
    if (k.num > 1 || (k.num && k.sec)) return null;
    /* 시각 말고 하나는 더 있어야(날짜 · 요일 · 초 · am/pm) — 맨 시각(18:00)은 축일 수 있다 */
    if (!(k.ymd || k.yymd || k.md || k.wd || k.ampm || k.num || k.sec)) return null;
    return k;
  }
  const DATE_ONLY = /^(\d{4}\s*[-./년]\s*\d{1,2}\s*[-./월]\s*\d{1,2}\s*[.일]?|\d{2}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}\s*[-./]\s*\d{1,2})(\s*[[(（]?\s*(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat|[일월화수목금토](요일)?)\s*[\])）]?)?$/;
  const GROUP = new WeakMap();   /* 텍스트 노드 → 묶음 정보(am/pm · 따로 떨어진 초) */
  function findGroups(root, taken) {
    const out = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    const seen = new Set();
    while ((n = tw.nextNode())) {
      if (taken.has(n) || !/\d{1,2}\s*:\s*\d{2}/.test(n.data)) continue;
      const p = n.parentElement;
      if (!p || p.closest('style, script, defs') || timerLike(p)) continue;
      for (let e = p, d = 0; e && e !== root && d < 3; e = e.parentElement, d++) {
        const k = groupKinds(e.textContent);
        if (!k) continue;
        if (seen.has(e) || inList(e, root)) break;
        seen.add(e);
        const t2 = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        let x;
        while ((x = t2.nextNode())) {
          if (!x.data.trim() || taken.has(x)) continue;
          GROUP.set(x, { ampm: !!k.ampm, sec: !!k.num && !k.sec });
          out.push(x); taken.add(x);
        }
        /* 옆 칸(두 단계 위 안)의 날짜 칸 */
        for (let up = e.parentElement, u = 0; up && up !== root && u < 2; up = up.parentElement, u++) {
          [...up.querySelectorAll('*')].forEach((sib) => {
            if (sib.contains(e) || e.contains(sib) || sib.children.length > 3) return;
            const tx = sib.textContent.replace(/\s+/g, ' ').trim();
            if (tx.length > 24 || !DATE_ONLY.test(tx)) return;
            const t3 = document.createTreeWalker(sib, NodeFilter.SHOW_TEXT);
            let y;
            while ((y = t3.nextNode())) { if (!y.data.trim() || taken.has(y)) continue; GROUP.set(y, { ampm: false, sec: false }); out.push(y); taken.add(y); }
          });
        }
        break;
      }
    }
    return out;
  }
  /* 묶음 안 글자 하나를 d 로 */
  function fmtGroup(src, g, d) {
    const h24 = d.getHours(), h12 = h24 % 12 || 12, pm = h24 >= 12;
    const hh = g.ampm ? pad(h12) : pad(h24);
    let out = String(src);
    if (DATE_RE.test(out)) out = fmt(out.replace(TIME_RE, (m) => '\u0001' + m + '\u0001'), d).replace(/\u0001([^\u0001]*)\u0001/, '$1');
    out = out
      .replace(/(^|[^\d])(\d{2})([-./])(\d{1,2})\3(\d{1,2})(?!\d)/, (m, a, y, s1, mo, dd) => a + String(d.getFullYear()).slice(2) + s1 + (mo.length === 1 ? d.getMonth() + 1 : pad(d.getMonth() + 1)) + s1 + (dd.length === 1 ? d.getDate() : pad(d.getDate())))
      .replace(/(\d{1,2})(\s*:\s*)(\d{2})(?:(\s*:\s*)(\d{2}))?/, (m, a, s1, b, s2) => hh + s1 + pad(d.getMinutes()) + (s2 != null ? s2 + pad(d.getSeconds()) : ''));
    if (!/\d{4}/.test(src) && !/\d{1,2}\s*:\s*\d{2}/.test(src) && !/\d{2}[-./]\d{1,2}[-./]\d{1,2}/.test(src)) {
      out = out.replace(/^(\s*)(\d{1,2})(\s*[-./]\s*)(\d{1,2})(?!\d)/, (m, a, mo, s1, dd) => a + (mo.length === 1 ? d.getMonth() + 1 : pad(d.getMonth() + 1)) + s1 + (dd.length === 1 ? d.getDate() : pad(d.getDate())));
      if (g.sec) out = out.replace(/^(\s*)(\d{2})(\s*)$/, (m, a, x, b) => a + pad(d.getSeconds()) + b);
    }
    out = out
      .replace(/\b(am|pm|AM|PM)\b/, (m) => (m === m.toUpperCase() ? (pm ? 'PM' : 'AM') : (pm ? 'pm' : 'am')))
      .replace(/오전|오후/, pm ? '오후' : '오전')
      .replace(/([[(（]\s*)([일월화수목금토])(요일)?(\s*[\])）])/, (m, o, ko, yo, c) => o + WD_KO[d.getDay()] + (yo || '') + c)
      .replace(/\b(SUN|MON|TUE|WED|THU|FRI|SAT|Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b/, (m) => { const w = WD_EN[d.getDay()]; return m === m.toUpperCase() ? w : w[0] + w.slice(1).toLowerCase(); });
    return out;
  }
  /* 텍스트 노드 하나를 d 로 — 묶음 시계면 묶음 규칙, 아니면 글자 시계 규칙(미리보기의 실시간 층도 이것을 쓴다) */
  function format(node, src, d) { const g = GROUP.get(node); return g ? fmtGroup(src, g, d) : fmt(src, d); }

  /* 도장 — root 안의 시계를 d(기본 = 연 시각)로. 바꾼 개수를 돌려준다 */
  function stamp(root, d) {
    if (!root) return 0;
    const at = d || OPEN;
    let n = 0;
    find(root).forEach((node) => { const v = format(node, node.data, at); if (v !== node.data) { node.data = v; } n++; });
    glyphClocks(root).forEach((g) => { glyphToText(g, at); n++; });
    return n;
  }
  return { OPEN, isClock, fmt, format, find, inList, stamp };
})();
