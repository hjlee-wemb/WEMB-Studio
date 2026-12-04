/* ── 차트 블록(it.t === 'chart') — 현장에서 '이걸 막대로' · '이 값으로'를 바로 하는 V2 기본 차트 ──
   it.chart = { type, title, labels:[…], series:[{ name, values:[…] }], legend }
   type: bar 세로 막대 · hbar 가로 막대 · line 꺾은선 · area 영역 · donut 도넛
   색은 글로벌 스타일의 Primary · Secondary(+ 보조 색)를 따른다. 템플릿 차트를 '차트 바꾸기' 하면 원래 노드는 숨기고 그 자리에 이 블록을 놓는다.
   미리보기의 실시간 층이 막대 높이 · 선 흐름을 그대로 움직인다(rect · path) */
WEMB2.charts = (function () {
  const TYPES = [['bar', '세로 막대'], ['hbar', '가로 막대'], ['line', '꺾은선'], ['area', '영역'], ['donut', '도넛']];
  const esc = (s) => String(s == null ? '' : s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  function palette() {
    let p = '#6780e4', s = '#9971db';
    try { const b = WEMB2.tint.baseColors(WEMB2.editor.P); const g = (WEMB2.editor.P && WEMB2.editor.P.globals) || {}; p = g.primary || b.primary || p; s = g.secondary || b.secondary || s; } catch (e) {}
    return [p, s, '#22c55e', '#f59e0b', '#06b6d4', '#ef4444'];
  }
  /* 새 차트 — 종류에 맞는 보기 값 */
  function sample(type, title) {
    const labels = type === 'donut' ? ['정상', '경고', '주의', '위험'] : ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00'];
    const rnd = (a, b) => Math.round(a + Math.random() * (b - a));
    const series = type === 'donut' ? [{ name: '설비', values: [62, 18, 12, 8] }]
      : [{ name: '사용량', values: labels.map(() => rnd(40, 95)) }, { name: '전일', values: labels.map(() => rnd(30, 85)) }];
    return { type, title: title || '차트', labels, series, legend: true };
  }
  const nice = (v) => { if (v <= 0) return 10; const e = Math.pow(10, Math.floor(Math.log10(v))); const m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e; };
  const fmt = (v) => (Math.abs(v) >= 1000 ? Math.round(v).toLocaleString() : String(Math.round(v * 10) / 10));
  /* SVG — w × h(블록 크기), 글자 · 선 색은 테마에 맞춘다 */
  function svg(c, w, h, theme) {
    const light = theme === 'light';
    const ink = light ? '#4b5563' : '#a3abbd', grid = light ? 'rgba(17,24,39,.10)' : 'rgba(255,255,255,.08)', strong = light ? '#111827' : '#eef1f7';
    const col = palette();
    const fs = Math.max(11, Math.min(16, Math.round(Math.min(w, h) / 22)));
    const cOf = (x, i) => (x && x.color === 'muted' ? (light ? '#9aa4b5' : '#67728a') : (x && x.color) || col[i % col.length]);   /* 계열마다 색(비교 계열은 흐리게) */
    const titleH = c.title ? fs + 14 : 6;
    const series = (c.series || []).filter((s) => s && (s.values || []).length);
    const labels = c.labels || [];
    const legendH = c.legend !== false && series.length > (c.type === 'donut' ? 0 : 1) ? fs + 12 : 0;
    let body = '';
    const head = c.title ? `<text x="${fs * 0.6}" y="${fs + 4}" fill="${strong}" font-size="${fs + 1}" font-weight="700">${esc(c.title)}</text>` : '';
    if (c.type === 'donut') {
      const vals = (series[0] || { values: [] }).values.map((v) => Math.max(0, +v || 0));
      const tot = vals.reduce((a, b) => a + b, 0) || 1;
      const lw = Math.min(w * 0.42, 220);
      const cx = (w - lw) / 2 + 4, cy = titleH + (h - titleH) / 2, r = Math.max(10, Math.min((w - lw) / 2 - 12, (h - titleH) / 2 - 10) / 1.17), sw = Math.max(8, r * 0.32);
      const C = 2 * Math.PI * r;
      let acc = 0;
      body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${grid}" stroke-width="${sw}"/>`;
      vals.forEach((v, i) => {
        const len = (v / tot) * C;
        body += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${col[i % col.length]}" stroke-width="${sw}" stroke-dasharray="${Math.max(0, len - 2).toFixed(2)} ${(C - len + 2).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 ${cx} ${cy})"/>`;
        acc += len;
      });
      body += `<text x="${cx}" y="${cy + fs * 0.4}" text-anchor="middle" fill="${strong}" font-size="${fs * 1.6}" font-weight="800">${c.center !== undefined ? esc(c.center) : fmt(tot)}</text>`;
      const lx = w - lw + 6;
      vals.forEach((v, i) => {
        const y = cy - (vals.length * (fs + 10)) / 2 + i * (fs + 10) + fs;
        body += `<rect x="${lx}" y="${y - fs * 0.75}" width="${fs * 0.75}" height="${fs * 0.75}" rx="2" fill="${col[i % col.length]}"/><text x="${lx + fs * 1.2}" y="${y}" fill="${ink}" font-size="${fs}">${esc(labels[i] || '항목 ' + (i + 1))}</text><text x="${w - 10}" y="${y}" text-anchor="end" fill="${strong}" font-size="${fs}" font-weight="700">${Math.round((v / tot) * 100)}%</text>`;
      });
      return wrap(w, h, head + body);
    }
    const all = series.flatMap((s) => s.values.map((v) => +v || 0));
    const max = nice(Math.max(1, ...all));
    const padL = Math.max(fs * 3.2, fmt(max).length * fs * 0.62 + 14), padR = 12, padT = titleH + 6, padB = fs + 14 + legendH;
    const pw = Math.max(10, w - padL - padR), ph = Math.max(10, h - padT - padB);
    const n = Math.max(1, labels.length || (series[0] ? series[0].values.length : 1));
    /* 눈금 */
    if (c.type === 'hbar') {
      for (let i = 0; i <= 4; i++) { const x = padL + (pw * i) / 4; body += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + ph}" stroke="${grid}"/><text x="${x}" y="${padT + ph + fs + 4}" text-anchor="middle" fill="${ink}" font-size="${fs - 1}">${fmt((max * i) / 4)}</text>`; }
      const bandH = ph / n, inner = bandH * 0.7, bh = inner / Math.max(1, series.length);
      for (let j = 0; j < n; j++) {
        const y0 = padT + j * bandH + (bandH - inner) / 2;
        body += `<text x="${padL - 8}" y="${y0 + inner / 2 + fs * 0.35}" text-anchor="end" fill="${ink}" font-size="${fs - 1}">${esc(labels[j] || '')}</text>`;
        series.forEach((s, si) => { const v = Math.max(0, +s.values[j] || 0); body += `<rect x="${padL}" y="${(y0 + si * bh).toFixed(1)}" width="${((pw * v) / max).toFixed(1)}" height="${(bh - 2).toFixed(1)}" rx="3" fill="${cOf(s, si)}"/>`; });
      }
    } else {
      for (let i = 0; i <= 4; i++) { const y = padT + ph - (ph * i) / 4; body += `<line x1="${padL}" y1="${y}" x2="${padL + pw}" y2="${y}" stroke="${grid}"/><text x="${padL - 8}" y="${y + fs * 0.35}" text-anchor="end" fill="${ink}" font-size="${fs - 1}">${fmt((max * i) / 4)}</text>`; }
      const band = pw / n;
      for (let j = 0; j < n; j++) body += `<text x="${padL + band * j + band / 2}" y="${padT + ph + fs + 4}" text-anchor="middle" fill="${ink}" font-size="${fs - 1}">${esc(labels[j] || '')}</text>`;
      if (c.type === 'bar') {
        const inner = band * 0.62, bw = inner / Math.max(1, series.length);
        for (let j = 0; j < n; j++) series.forEach((s, si) => {
          const v = Math.max(0, +s.values[j] || 0), bh = (ph * v) / max;
          body += `<rect x="${(padL + band * j + (band - inner) / 2 + si * bw + 1).toFixed(1)}" y="${(padT + ph - bh).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${cOf(s, si)}"/>`;
        });
      } else {
        series.forEach((s, si) => {
          const pts = s.values.slice(0, n).map((v, j) => [padL + band * j + band / 2, padT + ph - (ph * Math.max(0, +v || 0)) / max]);
          if (!pts.length) return;
          const d = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
          const cl = cOf(s, si);
          if (c.type === 'area') body += `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)} ${padT + ph} L${pts[0][0].toFixed(1)} ${padT + ph} Z" fill="${cl}" fill-opacity="${si ? 0.14 : 0.24}" stroke="none"/>`;
          body += `<path d="${d}" fill="none" stroke="${cl}" stroke-width="${Math.max(2, fs / 6)}" stroke-linejoin="round" stroke-linecap="round"/>`;
          pts.forEach((p) => { body += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${Math.max(2.5, fs / 5)}" fill="${cl}"/>`; });
        });
      }
    }
    /* 범례 */
    if (legendH) {
      let x = padL; const y = h - 8;
      series.forEach((s, si) => { body += `<rect x="${x}" y="${y - fs * 0.75}" width="${fs * 0.75}" height="${fs * 0.75}" rx="2" fill="${cOf(s, si)}"/><text x="${x + fs}" y="${y}" fill="${ink}" font-size="${fs - 1}">${esc(s.name || '계열 ' + (si + 1))}</text>`; x += fs * 1.6 + String(s.name || '계열').length * fs * 0.62 + 14; });
    }
    return wrap(w, h, head + body);
  }
  const wrap = (w, h, inner) => `<svg class="v2-chart" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="'Pretendard Variable', Pretendard, 'Malgun Gothic', sans-serif">${inner}</svg>`;
  /* '9, 10, 11' 같은 글을 배열로 */
  const parseList = (t) => String(t || '').split(/[,\t]/).map((x) => x.trim()).filter((x) => x !== '');
  const parseNums = (t) => parseList(t).map((x) => +x.replace(/[^\d.\-]/g, '') || 0);
  return { TYPES, sample, svg, parseList, parseNums };
})();
