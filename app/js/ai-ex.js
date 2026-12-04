/* ── AI 어시스턴트 예시 — 처음 여는 사람이 무엇을 어떻게 말하면 되는지 보고 배우게 ──
   START   첫 화면에 보이는 예시(업종 6갈래 × 6). 짧은 말 · 자리 지정 · 크기 · 색 · 3D · 회사 이름이 골고루 섞여 있다
   follow  화면을 짠 뒤 이어서 할 말 — 지금 화면에 있는 항목으로 만든다
   match   치는 글과 비슷한 문장 — 자모로 풀어 견주므로 글자를 다 치기 전에도 찾는다(words = 찾을 문장 묶음)
   여기 적힌 문장은 모두 실제로 짜서 글자 · 화면 사진으로 확인한 것만 둔다(바꾸면 다시 확인) */
WEMB2.aiEx = (function () {
  const START = [
    ['공장 · 제조', [
      '공장 대시보드 만들어 줘',
      '반도체 공장 클린룸 화면이에요. 파티클 수, 온도, 습도, 차압이랑 장비 상태, 최근 알람 10건 보여 주세요',
      '자동차 부품 공장인데 라인별 생산량 막대그래프하고 불량 원인, 작업 일정표가 필요해요',
      '왼쪽에 생산량 추이, 가운데에 용접 로봇 상태를 크게, 오른쪽에 정비 일정 넣어 줘',
      '공장을 3D로 보여 주고 왼쪽에 설비 가동률, 오른쪽에 전력 사용량 추이, 아래에 알람 목록',
      '식품 공장 냉동 창고 온도를 크게 보고 싶고, 이상 알람은 오른쪽에 두세요',
    ]],
    ['발전 · 에너지', [
      '발전소 상황실에서 볼 화면이에요. 발전량, 설비 상태, 알람이 보여야 하고 회사는 가온 에너지예요',
      '태양광 발전 현황을 보고 싶어요. 오늘 발전량, 일사량 추이, 인버터 상태, 월별 발전량 그래프',
      '전기 요금이 걱정이라 용도별 전력 비중이랑 시간대별 사용량, 요금 추이를 보고 싶어요',
      '변전소를 3D로 보여 주세요. 전압, 전류, 부하율하고 차단기 상태, 이벤트가 필요해요',
      'ESS 충전율 게이지하고 충방전 추이, 배터리 온도, 장애 이력 표. 색은 초록 계열로요',
      '풍력 발전기 상태랑 풍속, 발전량 순위를 보여 줘',
    ]],
    ['금융 · IT', [
      '왼쪽에는 서버 목록, 가운데 네트워크 트래픽 그래프, 오른쪽에 CPU 메모리 디스크 사용률을 놓고 싶어요',
      '은행 IT 운영팀이 자리에서 볼 화면, 서버 사용률 게이지랑 거래 추이 차트가 필요해요',
      '쇼핑몰 주문 건수, 결제 실패율, 접속자 수를 크게 보여 주고 시간대별 주문 추이도 넣어 주세요',
      '데이터센터를 3D로 보여 줘. 서버 온도, 전력 사용량, 장애 알람',
      '콜센터 화면이요. 대기 인원, 평균 응답 시간, 상담원 상태, 시간대별 통화량 그래프',
      '보안 관제 화면이에요. 공격 탐지 건수, 공격 유형별 비중, 차단 이력, 위험 이벤트',
    ]],
    ['빌딩 · 시설', [
      '빌딩 에너지 화면. 층별 전력 사용량, 공조 상태, 실내 온도 습도, 출입 이력',
      '호텔 관리팀용이에요. 객실 점유율, 객실 온도, 엘리베이터 상태, 민원 목록',
      '주차장 남은 자리랑 입출차 현황, 요금 매출을 보고 싶어요',
      '박물관 전시실 온습도, 관람객 수, 화재 경보. 밝은 화면으로 해 주세요',
      '대학교 캠퍼스 건물별 전력 사용량 순위하고 CCTV 영상',
      '사무실을 3D로 보고 층별 재실 인원, 회의실 사용률, 공조 상태를 보여 줘',
    ]],
    ['물류 · 교통', [
      '물류 센터 출고 현황판. 입고, 출고, 재고, 도크 상태, 지연 차량 목록',
      '지하철 역사 관제. 혼잡도, 에스컬레이터 상태, 열차 도착 정보, 화재 경보',
      '고속도로 터널 CO 농도, 환풍기 상태, 사고 알람, CCTV 영상',
      '선박 운항 일정이랑 연료 사용량 차트가 필요해요. 회사는 새봄해운이고 색은 남색으로요',
      '공항 화면이에요. 지연 항공편 목록을 크게, 활주로 상태, 기상 정보도요',
      '버스 운행 상태, 노선별 배차 간격, 고장 버스 목록',
    ]],
    ['생활 · 공공', [
      '병원 응급실 화면이에요. 대기 환자 수, 병상 상태, 구급차 도착 알림',
      '스마트팜 온습도, 토양 수분, 관수 상태 그리고 카메라도 하나 넣어 주세요',
      '정수장에서 쓸 건데요, 유입 유량이랑 탁도, 잔류염소를 크게 보고 싶고 펌프 상태도 알았으면 해요',
      '대표님이 보실 거라 매출, 영업이익, 월별 매출 추이만 간단하게 보여 주세요. 하얀 배경이 좋아요',
      '매장 오늘 매출, 방문객 수, 인기 상품 순위, 시간대별 매출. 보라색 톤으로요',
      '양식장 수온, 용존 산소, 먹이 공급 일정이랑 급이기 상태',
    ]],
  ];
  const ALL = [].concat(...START.map(([g, l]) => l.map((t) => ({ g, t }))));
  /* 갈래마다 하나씩 번갈아 — n 번째 묶음(6개씩). 갈래마다 다른 줄에서 골라 짧은 말 · 긴 말이 섞인다 */
  const PAGES = START[0][1].length;
  const page = (n) => START.map(([g, l], i) => ({ g, t: l[(n + i) % l.length] }));
  const pick = (seed, n) => Array.from({ length: n }, (_, i) => ALL[(seed * 7 + i * 13) % ALL.length].t).filter((x, i, l) => l.indexOf(x) === i);

  /* 이어서 할 말 — 지금 화면(brief)에 맞춰. 이미 있는 것은 넣자고 하지 않고, 없는 것은 빼자고 하지 않는다 */
  const MORE = {
    energy: ['설비 상태', '발전량 추이', '장애 이력 표', '정비 일정표', '부하율 게이지', '용도별 전력 비중'],
    factory: ['설비 상태', '불량률 추이', '작업 일정표', '설비별 가동률 순위', '불량 유형별 비중', '장애 이력 표'],
    it: ['서버 상태', '응답 시간 추이', '장애 이력 표', '서버별 CPU 순위', '채널별 거래 비중', '점검 일정표'],
    building: ['공조 상태', '전력 사용량 추이', '출입 이력 표', '층별 전력 사용량 순위', '용도별 에너지 비중', '점검 일정표'],
    logistics: ['도크 상태', '출고 추이', '지연 차량 목록', '입고 일정표', '센터별 출고 막대그래프', '상품군별 비중'],
    security: ['CCTV 상태', '출입 건수 추이', '출입 이력 표', '구역별 감지 건수 막대그래프', '점검 일정표'],
    public: ['구역 상태', '에너지 사용량 추이', '민원 목록', '점검 일정표', '유형별 민원 비중'],
    '': ['설비 상태', '전력 사용량 추이', '장애 이력 표', '점검 일정표', '구역별 사용량 막대그래프', '가동률 게이지'],
  };
  const jo = (w, a, b) => { const c = String(w).replace(/[)\]]+$/, '').charCodeAt(String(w).replace(/[)\]]+$/, '').length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
  const bare = (s) => String(s).replace(/\s?(표|목록|그래프|막대그래프|게이지)$/, '');
  function follow(a, n, turn) {
    if (!a || !(a.needs || []).length) return [];
    const ns = a.needs, has = (lb) => ns.some((x) => bare(x.label) === bare(lb) || x.label.includes(bare(lb))), out = [], dt = a.screen === 'dt';
    const add = (MORE[a.dom || ''] || MORE['']).filter((x) => !has(x));
    const A = add.map((x) => x + (jo(x, '도', '도')) + ' 넣어 줘');
    const panels = ns.filter((x) => !/^(kpi|asset)$/.test(x.kind)), kp = ns.filter((x) => x.kind === 'kpi' && x.topic), ev = ns.find((x) => x.kind === 'events');
    const B = [];
    if (ev && !dt && ev.pos !== 'R' && panels.length > 1) B.push(ev.label + jo(ev.label, '은', '는') + ' 오른쪽으로 옮겨 줘');
    const mv = panels.slice(1).find((x) => x !== ev && !x.pos);   /* 첫 패널은 이미 왼쪽이다 */
    if (mv && panels.length > 2) B.push(mv.label + jo(mv.label, '을', '를') + ' 왼쪽에 놓아 줘');
    if (kp.length > 1 && !kp.some((x) => x.big)) B.push(kp[0].label + jo(kp[0].label, '을', '를') + ' 크게 보여 줘');
    const bg = panels.find((x) => !x.big && /chart|status/.test(x.kind));
    if (bg && panels.length > 1 && !panels.some((x) => x.big) && !dt) B.push(bg.label + jo(bg.label, '을', '를') + ' 크게 보여 줘');
    const C = [];
    if (ns.length > 2) { const z = ns[ns.length - 1]; C.push(z.label + jo(z.label, '은', '는') + ' 빼 줘'); }
    if (!ns.some((x) => /CCTV|카메라/.test(x.label))) C.push('CCTV 영상도 넣어 줘');
    if (!a.co) C.push('회사 이름은 다온 시스템이에요');
    const D = ['색은 초록 계열로 바꿔 줘', '색은 주황 톤으로', '밝은 화면으로 바꿔 줘', '색은 보라색 계열로 해 줘'];
    if (a.theme === 'light') D[2] = '어두운 화면으로 바꿔 줘';
    /* 말한 곳의 3D 모형이 없으면(정수장 …) 3D 로 바꾸자고 하지 않는다 */
    const said = [a.place || ''].concat((a.needs || []).map((n) => n.label)).join(' ');
    const has3d = !a.site ? ['factory', 'energy', 'it', 'building'].includes(a.dom) && !/쇼핑몰|매장|점포|은행|콜센터|상담|게임|주문|결제/.test(said) : Object.values(WEMB2.meaning.SCENE_SITE).some((l) => l.includes(a.site));
    const F = [dt ? '2D 대시보드로 바꿔 줘' : has3d ? '3D 디지털 트윈으로 바꿔 줘' : '밝은 화면으로 바꿔 줘', a.lib === 'standard' || !a.lib ? '다른 디자인으로 보여 줘' : '표준 템플릿으로 보여 줘'];
    /* 넣기 · 옮기기 · 빼기 · 색 · 모양을 번갈아 */
    const L = [A, B, D, F, C], t = turn || 0;
    for (let r = 0; out.length < 40 && r < 8; r++) L.forEach((l) => { if (l.length > r) out.push(l[(r + t) % l.length]); });
    return [...new Set(out)].slice(0, n || 6);
  }
  const followAll = (a) => follow(a, 99, 0);

  /* 찾을 문장 묶음 — 짠 화면이 없으면 처음 예시, 있으면 이어 말하기에 항목마다의 크게 · 빼기 · 옮기기와 색 · 넣기를 더한 것 */
  function words(a) {
    if (!a || !(a.needs || []).length) return ALL;
    const ns = a.needs, dt = a.screen === 'dt', out = followAll(a);
    const has = (lb) => ns.some((x) => bare(x.label) === bare(lb) || x.label.includes(bare(lb)));
    const panels = ns.filter((x) => !/^(kpi|asset)$/.test(x.kind)), kp = ns.filter((x) => x.kind === 'kpi' && x.topic);
    if (!dt && panels.length > 1 && !panels.some((x) => x.big)) panels.filter((x) => /chart|status/.test(x.kind)).forEach((x) => out.push(x.label + jo(x.label, '을', '를') + ' 크게 보여 줘'));
    if (kp.length > 1 && !kp.some((x) => x.big)) kp.forEach((x) => out.push(x.label + jo(x.label, '을', '를') + ' 크게 보여 줘'));
    if (ns.length > 2) ns.forEach((x) => out.push(x.label + jo(x.label, '은', '는') + ' 빼 줘'));
    if (!dt && panels.length > 2) panels.slice(1).filter((x) => !x.pos).forEach((x) => out.push(x.label + jo(x.label, '을', '를') + ' 왼쪽에 놓아 줘'));
    (MORE[a.dom || ''] || []).concat(MORE['']).filter((x) => !has(x)).forEach((x) => out.push(x + '도 넣어 줘'));
    ['파란색', '남색', '초록', '주황', '보라색', '빨간색'].forEach((c) => out.push('색은 ' + c + ' 계열로 바꿔 줘'));
    return [...new Set(out)].map((t) => ({ g: '', t }));
  }

  /* 글자를 자모로 — '탱'(태양을 치는 중) 도 '태양' 의 앞부분으로 알아본다 */
  const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
  const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅗㅏ', 'ㅗㅐ', 'ㅗㅣ', 'ㅛ', 'ㅜ', 'ㅜㅓ', 'ㅜㅔ', 'ㅜㅣ', 'ㅠ', 'ㅡ', 'ㅡㅣ', 'ㅣ'];
  const JONG = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  const jamo = (s) => [...String(s).toLowerCase()].map((c) => { const k = c.charCodeAt(0) - 0xac00; return k < 0 || k > 11171 ? c : CHO[Math.floor(k / 588)] + JUNG[Math.floor((k % 588) / 28)] + JONG[k % 28]; }).join('');
  const SEP = /[\s,.·()]+/;
  const JOSA = /(으로|에서|이랑|하고|을|를|이|가|은|는|도|의|과|와|랑|로)$/;
  function match(text, list, n) {
    const raw = String(text).replace(/\s+/g, ' ').trim();
    if (!raw || raw.length > 24 || /\n/.test(text)) return [];
    const tk = raw.split(SEP).filter(Boolean);
    if (!tk.length) return [];
    const rate = (x, w) => {
      const one = (z) => {
        const j = jamo(z); if (j.length < 2) return 0;
        if (x.w.some((v) => v.startsWith(j))) return 3;
        if (z.length > 1 && x.all.includes(j)) return 2;
        return x.gw.some((v) => v.startsWith(j)) ? 1 : 0;
      };
      return one(w) || (w.length > 2 && JOSA.test(w) ? one(w.replace(JOSA, '')) : 0);
    };
    const L = list.map((x, i) => { const w = x.t.split(SEP).filter(Boolean); return { t: x.t, i, w: w.map(jamo), all: jamo(x.t.replace(/[\s,.·()]/g, '')), gw: (x.g || '').split(SEP).filter(Boolean).map(jamo) }; }).filter((x) => x.t !== raw);
    const sc = L.map((x) => ({ x, s: tk.map((w) => rate(x, w)) }));
    let ok = sc.filter((o) => o.s.every(Boolean));
    if (!ok.length && tk.length > 1 && tk[tk.length - 1].length > 1) ok = sc.filter((o) => o.s[o.s.length - 1] === 3);   /* 다른 말이 섞였으면 지금 치는 낱말로 */
    const sum = (o) => o.s.reduce((p, v) => p + v, 0);
    return ok.sort((p, q) => sum(q) - sum(p) || p.x.i - q.x.i).slice(0, n || 3).map((o) => o.x.t);
  }
  return { START, ALL, PAGES, page, pick, follow, followAll, words, match, jamo };
})();
