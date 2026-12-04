/* 펼침 표시 손질 — 구운 표시(app/js/fit-hints.js)가 어색한 패널만 사람이 고친다. tools/fit-hints.js 가 다시 구워도 이 파일은 그대로.
   자산 id → { 노드 열쇠: [wx, wy, mx, my] } — 여기 적은 노드만 구운 값을 덮는다.
     wx · wy  부모가 넓어진(높아진) 만큼 중 이 노드가 받는 몫(0 ~ 1)
     mx · my  1 이면 absolute 로 놓인 이 노드를 부모가 넓어진(높아진) 만큼 오른쪽(아래)으로 옮긴다
     노드 열쇠  data-node-id(같은 id 가 여럿이면 'id#순번'), id 없는 노드는 '부모열쇠>자식번호'
   예) 'hn_hni2_1_21720': { '1:21730': [1, 1, 0, 0] } */
window.WEMB2_FIT_OVR = window.WEMB2_FIT_OVR || {};
