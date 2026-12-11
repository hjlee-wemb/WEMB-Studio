/* ── V2 저장소 — 프로젝트 · 페이지 · 항목 · 피드백 핀 ──

   프로젝트 = 화면(페이지) 여러 장을 묶은 발표 단위(PPT 한 파일). 페이지마다 1920×1080 캔버스에 항목을 절대 좌표로 놓는다.
     project { v:2, id, name, theme:'dark'|'light', pages:[page], createdAt, updatedAt }
     page    { id, name, bg, items:[item], pins:[pin] }
     item    { id, t:'stock'|'text'|'rect'|'image', ref(스톡 id), x, y, w, h, nw, nh, lock, hide,
               edits:{ text:{노드id:글자}, hide:[노드id] }, text, style:{…}, src(그림 data URL) }
     pin     { id, x, y, text, done, at }  — 고객 피드백 메모(번호 핀)
   항목은 스톡 id 만 기억한다(마크업 복사 없음) → 저장 용량이 작고, 원본 템플릿이 고쳐지면 같이 고쳐진다.

   저장 — localStorage 'wembs-projects'(목록 · 메타) + 'wembs-p:<id>'(본문). 이 프로젝트는 포트(5520)가 달라 V1 과 저장소가 아예 따로다.
   파일 — 내보내기/가져오기 .wemb2.json (다른 PC 로 옮기거나 고객사에 남길 때). */
window.WEMB2 = window.WEMB2 || {};
WEMB2.store = (function () {
  const LIST = 'wembs-projects';
  const KEY = (id) => 'wembs-p:' + id;
  const uid = (p) => (p || '') + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  const now = () => new Date().toISOString();
  const SAVE_ERROR = '브라우저 저장 공간이 모자라요 — 큰 그림을 줄이거나 파일로 내보내 주세요.';
  const revisions = new WeakMap();
  const raw = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const parse = (value, fallback) => { try { return JSON.parse(value) ?? fallback; } catch (e) { return fallback; } };
  const read = (k, d) => parse(raw(k), d);
  function write(k, v, quiet) {
    try { localStorage.setItem(k, JSON.stringify(v)); return true; }
    catch (e) { if (!quiet && WEMB2.toast) WEMB2.toast(SAVE_ERROR, 'err'); return false; }
  }

  const newPage = (name) => ({ id: uid('pg'), name: name || '새 화면', bg: null, items: [], pins: [] });
  /* 휴지통 — 지우면 목록의 메타에 deletedAt 만 달고 본문은 남긴다(되돌리기 · 복원). TRASH_DAYS 지나면 purgeOld 가 영구히 지운다 */
  const TRASH_DAYS = 30;
  const has = (ids) => { const set = new Set([].concat(ids)); return (x) => set.has(x.id); };
  function list() { return read(LIST, []).filter((x) => !x.deletedAt).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')); }
  function trashList() { return read(LIST, []).filter((x) => x.deletedAt).sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)); }
  const isTrashed = (id) => read(LIST, []).some((x) => x.id === id && x.deletedAt);
  function trash(ids) {
    const hit = has(ids), t = now();
    return write(LIST, read(LIST, []).map((x) => (hit(x) && !x.deletedAt ? Object.assign({}, x, { deletedAt: t }) : x)));
  }
  function restore(ids) {
    const hit = has(ids);
    return write(LIST, read(LIST, []).map((x) => { if (!hit(x)) return x; const y = Object.assign({}, x); delete y.deletedAt; return y; }));
  }
  function purgeOld() {
    const cut = Date.now() - TRASH_DAYS * 864e5;
    const old = read(LIST, []).filter((x) => x.deletedAt && Date.parse(x.deletedAt) < cut).map((x) => x.id);
    if (old.length) remove(old);
    return old.length;
  }
  function load(id) {
    const key = KEY(id), saved = raw(key), p = parse(saved, null);
    if (!p) return null;
    p.pages = (p.pages && p.pages.length ? p.pages : [newPage('화면 1')]).map((g) => Object.assign({ items: [], pins: [] }, g));
    p.size = p.size || { w: 1920, h: 1080 };
    p.globals = p.globals || {};
    p.assets = p.assets || [];
    /* 풀어 깐 템플릿에서 잘라 만든 블록(메뉴 · 이벤트 표 …) — 스톡에 다시 등록해야 그려진다 */
    if (p.parts && WEMB2.stock) Object.values(p.parts).forEach(WEMB2.stock.addPart);
    /* 항목 데이터 판 올리기(app/js/fit.js migrate) — 바뀌었으면 바로 저장 */
    const migrated = WEMB2.fit && WEMB2.fit.migrate(p);
    const backed = migrated && raw(key) === saved && write(key, p, true);
    revisions.set(p, backed ? JSON.stringify(p) : saved);
    return p;
  }
  function meta(p) {
    const first = p.pages[0] || {};
    return { id: p.id, name: p.name, theme: p.theme, globals: p.globals, pages: p.pages.length, items: p.pages.reduce((n, g) => n + g.items.length, 0),
      pins: p.pages.reduce((n, g) => n + g.pins.filter((x) => !x.done).length, 0),
      cover: (first.items || []).filter((i) => i.t === 'stock').slice(0, 1).map((i) => i.ref)[0] || null,
      /* 어디서 시작했나 — 'blank'(빈 캔버스) · 'tpl'(프로젝트 템플릿). 예전 프로젝트는 첫 화면이 잠긴 템플릿 화면이면 템플릿 */
      origin: p.origin || ((first.items || []).some((i) => i.t === 'stock' && i.lock && /^scr:/.test(i.ref) && !(i.edits && i.edits.hide && i.edits.hide.length)) ? 'tpl' : 'blank'),
      from: p.from || '',
      createdAt: p.createdAt, updatedAt: p.updatedAt };
  }
  function save(p, quiet) {
    const key = KEY(p.id);
    const fail = (message) => {
      if (!quiet && WEMB2.toast) WEMB2.toast(message, 'err', { label: '파일로 백업', fn: () => exportFile(p) });
      return false;
    };
    try {
      const previous = localStorage.getItem(key);
      const all = read(LIST, []), was = all.find((x) => x.id === p.id);
      if (was?.deletedAt || (revisions.has(p) && previous === null)) return fail('다른 탭에서 이 작업을 삭제했어요. 현재 변경사항은 파일로 백업할 수 있어요.');
      if (revisions.has(p) && revisions.get(p) !== previous) return fail('다른 탭에서 더 최신 내용을 저장했어요. 현재 변경사항을 파일로 백업한 뒤 최신 작업을 다시 열어 주세요.');
      const updatedAt = now(), next = { ...p, updatedAt };
      const body = JSON.stringify(next);
      const list = JSON.stringify(all.filter((x) => x.id !== p.id).concat(meta(next)));
      localStorage.setItem(key, body);
      try { localStorage.setItem(LIST, list); }
      catch (error) {
        if (localStorage.getItem(key) === body) {
          if (previous === null) localStorage.removeItem(key);
          else localStorage.setItem(key, previous);
        }
        throw error;
      }
      p.updatedAt = updatedAt;
      revisions.set(p, body);
      return true;
    } catch (error) { return fail(SAVE_ERROR); }
  }
  function create(name, theme, fields = {}) {
    const p = { v: 2, id: uid('p'), name: name || '새 프로젝트', theme: theme || 'dark', size: { w: 1920, h: 1080 }, globals: {}, assets: [], pages: [newPage('화면 1')], createdAt: now(), ...fields };
    return save(p) ? p : null;
  }
  /* 영구 삭제 — 휴지통 비우기 · 영구 삭제 · 30일 지난 것 */
  function remove(ids) {
    ids = [].concat(ids);
    ids.forEach((id) => { try { localStorage.removeItem(KEY(id)); } catch (e) {} });
    write(LIST, read(LIST, []).filter((x) => !ids.includes(x.id)));
  }
  function duplicate(id) {
    const p = load(id);
    if (!p) return null;
    const c = JSON.parse(JSON.stringify(p));
    c.id = uid('p');
    c.name = p.name + ' 사본';
    c.createdAt = now();
    return save(c) ? c : null;
  }
  /* 파일로 — 한 프로젝트 통째(그림 포함) */
  function exportFile(p) {
    const blob = new Blob([JSON.stringify(Object.assign({ format: 'wemb-studio-v2' }, p), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (p.name || 'project').replace(/[\\/:*?"<>|]+/g, '_') + '.wemb2.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  const record = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const optionalRecords = (v) => v == null || (Array.isArray(v) && v.every(record));
  function validPage(g) {
    return record(g) && ((typeof g.id === 'string' && g.id.length > 0) || Array.isArray(g.items)) &&
      optionalRecords(g.items) && optionalRecords(g.pins) &&
      (g.layout == null || (record(g.layout) && ['cols', 'c0', 'hollow'].every((k) => g.layout[k] == null || Array.isArray(g.layout[k])))) &&
      (g.groups == null || (record(g.groups) && Object.values(g.groups).every(record)));
  }
  function importText(txt) {
    let d;
    try { d = JSON.parse(txt); }
    catch (e) { throw new Error('프로젝트 파일을 읽을 수 없어요. 내보낸 .wemb2.json 파일을 골라 주세요.'); }
    if (!record(d) || d.format !== 'wemb-studio-v2') throw new Error('V2 프로젝트 파일이 아니에요');
    if (!Array.isArray(d.pages) || !d.pages.every(validPage) || !optionalRecords(d.assets) ||
        (d.globals != null && !record(d.globals)) ||
        (d.size != null && (!record(d.size) || ![d.size.w, d.size.h].every((v) => Number.isFinite(v) && v > 0)))) {
      throw new Error('프로젝트 파일의 화면 또는 블록 정보가 손상됐어요. 원본 파일을 다시 내보내 주세요.');
    }
    d.pages = d.pages.length ? d.pages.map((g, i) => ({
      ...g, id: g.id || uid('pg'), name: g.name || '화면 ' + (i + 1), items: g.items || [], pins: g.pins || [],
    })) : [newPage('화면 1')];
    d.name = typeof d.name === 'string' && d.name.trim() ? d.name : '새 프로젝트';
    d.theme = d.theme === 'light' ? 'light' : 'dark';
    delete d.format;
    d.id = uid('p'); /* 같은 파일을 두 번 열어도 덮어쓰지 않는다 */
    d.createdAt = d.createdAt || now();
    if (!save(d, true)) throw new Error(SAVE_ERROR);
    return d;
  }

  return { uid, newPage, list, trashList, isTrashed, trash, restore, purgeOld, TRASH_DAYS, load, save, create, remove, duplicate, exportFile, importText };
})();
