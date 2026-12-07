/* ── 코드 보기 · 내보내기 — Show Code(HTML · CSS · JSON) · HTML 파일 · PNG · 피드백 정리 ── */
window.WEMB2 = window.WEMB2 || {};
WEMB2.code = (function () {
  const esc = (s) => WEMB2.stock.esc(s);
  const fileName = (s) => String(s || 'project').replace(/[\\/:*?"<>|]+/g, '_');
  function download(name, text, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  /* 이 화면이 쓰는 템플릿 시트(글로벌 색을 입힌 지금 값) */
  function usedCss(page) {
    const pxs = new Set();
    page.items.flatMap(WEMB2.render.assets).forEach((s) => {
      if (!s.px) return;
      pxs.add(s.px);
      (WEMB2.stock.SCREENS[s.px]?.deps || []).forEach((px) => pxs.add(px));
    });
    const out = [];
    pxs.forEach((px) => {
      const S = WEMB2.stock.SCREENS[px] || {};
      [px + '-style', px + '-light-style', S.extra].forEach((id) => { const st = id && document.getElementById(id); if (st) out.push('/* ' + id + ' */\n' + st.textContent); });
    });
    const v1 = [...document.styleSheets].find((s) => s.href && /app\/css\/assets\.css/.test(s.href));
    try { if (v1) out.unshift('/* 블록 공통 */\n' + [...v1.cssRules].map((r) => r.cssText).join('\n')); } catch (e) {}
    const comps = [...document.styleSheets].find((s) => s.href && /app\/css\/comps\.css/.test(s.href));
    try { if (comps) out.push([...comps.cssRules].filter((r) => r.selectorText?.startsWith('.v2c')).map((r) => r.cssText).join('\n')); } catch (e) {}
    out.push(...WEMB2.tint.blockSheets(page.items.concat(page.items.flatMap(WEMB2.molecules.content.paletteItems))));
    const ty = document.getElementById('wembs-type');
    if (ty && ty.textContent) out.push(ty.textContent);
    out.unshift('.v2-page{position:relative;overflow:hidden}.v2-item{position:absolute}.v2-item.is-hide{display:none}.v2-inner{position:absolute;left:0;top:0;transform-origin:0 0}.v2-inner>.v2-screen{position:absolute;inset:0}.v2-text{width:100%;height:100%;white-space:pre-wrap}.v2-rect{width:100%;height:100%}.v2-img,.v2-icon{width:100%;height:100%;object-fit:contain;display:block}');
    return out.join('\n\n');
  }
  function pageHtml(E) {
    const box = WEMB2.render.pageBox(E.page, E.P.theme, '', E.P.size);
    box.style.background = E.page.bg || E.P.globals.canvasBg || (E.P.theme === 'light' ? '#f3f5f9' : '#0b0d14');
    return box.outerHTML;
  }
  function standalone(E) {
    const html = pageHtml(E);
    return '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><title>' + esc(E.P.name + ' — ' + E.page.name) + '</title>\n' +
      '<base href="' + location.origin + location.pathname.replace(/[^/]*$/, '') + '">\n' +
      '<link rel="stylesheet" href="src/vendor/pretendard/pretendard.css">\n<style>body{margin:0;background:#000}\n' + usedCss(E.page) + '</style></head>\n<body>\n' + html + '\n</body></html>\n';
  }
  function show(E) {
    const d = document.createElement('div');
    d.className = 'gs-modal';
    const html = pageHtml(E), css = usedCss(E.page), json = JSON.stringify(E.P, null, 1);
    const big = (s) => (s.length > 400000 ? s.slice(0, 400000) + '\n\n… (' + Math.round(s.length / 1024) + ' KB 중 앞 400 KB 만 보여요 — 전체는 내려받기)' : s);
    d.innerHTML = `<div class="gs-dlg code"><div class="gs-row"><h3>코드 보기 — ${esc(E.page.name)}</h3><span class="gs-sp"></span>
        <div class="gs-seg" id="gsCT"><button data-t="html" class="on">HTML</button><button data-t="css">CSS</button><button data-t="json">JSON</button></div></div>
      <p class="gs-note">HTML · CSS 는 지금 화면 그대로(글로벌 색 · 고친 글자 · 숨긴 요소 포함), JSON 은 프로젝트 원본이에요. 그림 경로는 이 스튜디오 폴더 기준이라 서버를 켠 채 열어야 그림이 나와요.</p>
      <textarea class="gs-code" readonly spellcheck="false"></textarea>
      <div class="gs-row"><span class="gs-note" id="gsCSize"></span><span class="gs-sp"></span><button class="gs-btn" data-copy>복사</button><button class="gs-btn" data-dl>내려받기</button><button class="gs-btn primary" data-close>닫기</button></div></div>`;
    document.body.appendChild(d);
    const ta = d.querySelector('textarea');
    const data = { html, css, json };
    let cur = 'html';
    const set = (t) => { cur = t; ta.value = big(data[t]); d.querySelector('#gsCSize').textContent = Math.round(data[t].length / 1024) + ' KB'; d.querySelectorAll('#gsCT button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); };
    set('html');
    d.querySelector('#gsCT').onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) set(b.dataset.t); };
    d.querySelector('[data-copy]').onclick = () => { navigator.clipboard.writeText(data[cur]).then(() => WEMB2.toast('복사했어요'), () => WEMB2.toast('복사하지 못했어요', 'err')); };
    d.querySelector('[data-dl]').onclick = () => {
      if (cur === 'json') return WEMB2.store.exportFile(E.P);
      if (cur === 'css') return download(fileName(E.page.name) + '.css', css, 'text/css');
      download(fileName(E.P.name + ' - ' + E.page.name) + '.html', standalone(E), 'text/html');
    };
    const close = () => { d.remove(); document.removeEventListener('keydown', k, true); };
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', k, true);
    d.querySelector('[data-close]').onclick = close;
    d.addEventListener('click', (e) => { if (e.target === d) close(); });
  }
  function downloadHtml(E) { download(fileName(E.P.name + ' - ' + E.page.name) + '.html', standalone(E), 'text/html'); }
  function feedbackMd(P) {
    const lines = ['# ' + P.name + ' — 현장 피드백', '', '정리 시각: ' + new Date().toLocaleString('ko-KR'), ''];
    P.pages.forEach((g, gi) => {
      if (!g.pins.length) return;
      lines.push('## ' + (gi + 1) + '. ' + g.name, '');
      g.pins.forEach((p, i) => lines.push('- [' + (p.done ? 'x' : ' ') + '] ' + (gi + 1) + '-' + (i + 1) + ' ' + (p.text || '(메모 없음)')));
      lines.push('');
    });
    if (lines.length <= 4) return WEMB2.toast('아직 남긴 피드백이 없어요', 'warn');
    download(fileName(P.name) + ' 피드백.md', lines.join('\n'), 'text/markdown');
  }
  function png(E) {
    if (typeof html2canvas !== 'function') return WEMB2.toast('PNG 도구를 싣지 못했어요', 'err');
    WEMB2.toast('PNG 만드는 중… 무거운 화면은 10초쯤 걸려요');
    const host = document.createElement('div');
    host.className = 'gs-offscreen';
    const box = WEMB2.render.pageBox(E.page, E.P.theme, '', E.P.size);
    box.style.background = E.page.bg || E.P.globals.canvasBg || '';
    host.appendChild(box);
    document.body.appendChild(host);
    WEMB2.stock.ready(E.page.items.flatMap(WEMB2.render.assets)).then(() => {
      WEMB2.render.sync(box, E.page, E.P.theme, { offscreen: true });
      setTimeout(() => html2canvas(box, { backgroundColor: null, scale: 1, width: E.W, height: E.H, logging: false }).then((cv) => {
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = fileName(E.P.name + ' - ' + E.page.name) + '.png';
        a.click(); host.remove();
      }).catch((err) => { console.warn(err); host.remove(); WEMB2.toast('PNG 를 만들지 못했어요', 'err'); }), 300);
    });
  }
  return { show, downloadHtml, feedbackMd, png, standalone };
})();
