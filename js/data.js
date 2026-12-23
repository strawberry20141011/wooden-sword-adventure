// ============================================================
//  게임 숫자 모음
//  여기 숫자만 고치면 밸런스(세기·확률)가 바뀝니다.
//  "임시값"이라고 적힌 것은 해 보면서 같이 정하기로 한 숫자예요.
// ============================================================

export const TILE = 32; // 한 칸 크기(픽셀)

// ---------------- 주인공 ----------------
export const PLAYER_BASE = {
  hp: 100,          // 처음 최대 HP
  mp: 100,          // 처음 최대 마나
  atk: 5,           // 처음 공격력 (무기 빼고)
  def: 2,           // 처음 방어력 (보호구 빼고)
  pointsPerLevel: 3,// 레벨업마다 받는 스탯 포인트
  maxLevel: Infinity, // 최고 레벨 없음 (예전 55)
  speed: 4.2,       // 이동 속도 (1초에 몇 칸)
  hpRegen: 0.01,    // 1초에 최대 HP의 1%씩 참
  mpRegen: 0.03,    // 1초에 최대 마나의 3%씩 참
};

// 스탯 1포인트를 찍으면 오르는 퍼센트 (임시값: 0.02 = 2%)
// 공격력·방어력·최대 HP·최대 마나는 (기본값 + 장비 합계)에 곱함
// 마나 스탯은 마나 차는 속도도, 체력 스탯은 HP 차는 속도도 같은 %만큼 올림
export const STAT_PCT = 0.02;
// 사용자: 한 스탯에 50포인트마다 그 능력치 +10% 보너스
export const STAT_BONUS_EVERY = 50, STAT_BONUS_PCT = 0.10;
// 마나 코어 (유튜브 「제없알 2세계 신규 가이드」·「채광 안하고 마나코어 빨리 올리는방법」 화면 그대로)
//  2세계에서 마나를 모두 2,000 쓰면 생김 · 코어 레벨 1당 모든 스탯 +0.25배 · 스탯 포인트 10개
//  재료를 넣으면 경험치: 마나석 100, 마나 응결 조각 700, 마력 정수 1.25K, 조화석 1500, 프로스티 정수 15500
//  필요 경험치: 영상 속 24레벨 866.43K, 53레벨 7.09B → 두 값을 그대로 지나는 500.57 × 1.364357^레벨
export const MANA_CORE = {
  makeMp: 2000, statMul: 0.25, points: 10,
  feed: [['마나석', 100], ['마나 응결 조각', 700], ['마력 정수', 1250], ['조화석', 1500], ['프로스티 정수', 15500],
    // 영상 「평딜 100M 까지의 과정」 마나코어 창 + 사용자가 알려 준 값 (심연·공간 티끌 10K, 망각석 20K)
    ['심연 티끌', 10000], ['공간 티끌', 10000], ['망각석', 20000], ['망각 응결체', 82000], ['정련된 망각석', 100000], ['마력 핵', 1500000], ['???정수', 10000000]],
};
export const coreNeed = (lv) => Math.round(500.57 * Math.pow(1.364357, lv));
export const STAT_NAMES = { atk: '공격력', def: '방어력', mp: '마나', hp: '체력' };

// 경험치: 다음 레벨까지 필요한 양
// 원작 (유튜브 「스텟 없이 100레벨 도전」 경험치 바: Lv3 109.33 · Lv4 132.95 · Lv5 161.68 … Lv14 940.15)
//  레벨마다 1.21605배 → Lv142 약 70.3T (사막 레이드 영상 70.24T와 맞음)
export function expToNext(lv) {
  return Math.round(73.93 * Math.pow(1.21605, lv - 1) * 100) / 100;
}

// ---------------- 싸움 ----------------
export const COMBAT = {
  attackCooldown: 0.42,   // 기본 공격 사이 시간(초)
  attackRange: 1.75,      // 기본 공격 거리(칸)
  attackArc: 130,         // 기본 공격 부채꼴 각도(도)
  critChance: 0.07,       // 치명타 확률
  critMul: 1.8,           // 치명타 배수
  defK: 60,               // 방어 계산: 받는 피해 = 피해 × K / (K + 방어력)
  dashDist: 5,            // 대쉬 거리(칸) - 사용자: 1.25배 (4 → 5)
  dashTime: 0.16,         // 대쉬 걸리는 시간(초) - 이 동안 무적
  dashCooldown: 0.2,      // 대쉬 쿨타임(초) - 사용자: 0.2초
  dashMp: 2,              // 대쉬 한 번에 드는 마나 - 사용자: 2
  potionCooldown: 0.8,    // 물약 사이 시간(초)
  villageRegenMul: 8,     // 마을에서는 HP·마나가 몇 배 빨리 참
};

// ---------------- 검 (위키 1세계 무기 20개) ----------------
// 공격력 = 최대 공격력 × (200 + 품질) × 1.07^강화 ÷ 300  (위키 공식)
// speed: 휘두르는 간격(위키 값). 실제 대기 시간 = speed × SWING_MUL 초
export const SWING_MUL = 0.6;
// 분류마다 닿는 거리·휘두르는 폭·모양
export const WEAPON_TYPES = {
  sword:  { name: '검',   range: 1.75, arc: 130, len: 1.0,  w: 1.0 },
  spear:  { name: '창',   range: 2.4,  arc: 60,  len: 1.55, w: 0.7 },
  dagger: { name: '단검', range: 1.4,  arc: 110, len: 0.6,  w: 0.9 },
  great:  { name: '대검', range: 2.1,  arc: 170, len: 1.35, w: 1.9 },
  axe:    { name: '도끼', range: 1.8,  arc: 150, len: 0.95, w: 0.8 },
  hammer: { name: '망치', range: 1.9,  arc: 160, len: 1.1,  w: 1.6 },
  pick:   { name: '곡괭이', range: 1.6, arc: 110, len: 0.9,  w: 1.0 },
};
export const WEAPONS = [
  { name: '나무 검',        type: 'sword',  min: 10,   max: 20,  speed: 0.7, gold: 300,   time: 30,  color: '#b07a43', mats: {} },
  { name: '돌 검',          type: 'sword',  min: 12,   max: 24,  speed: 0.7, gold: 500,   time: 60,  color: '#9a9a96', mats: { '고블린 피': 5, '돌': 10 } },
  { name: '철 검',          type: 'sword',  min: 16,   max: 32,  speed: 0.8, gold: 1000,  time: 60,  color: '#cfd6dd', mats: { '슬라임 점액': 30, '돌': 5, '철': 3 } },
  { name: '왕의 검',        type: 'sword',  min: 20,   max: 40,  speed: 0.7, gold: 1350,  time: 60,  color: '#e8c45a', mats: { '슬라임 점액': 25, '고블린 피': 15, '철': 5, '금': 2 } },
  { name: '고블린의 분노',  type: 'spear',  min: 20,   max: 40,  speed: 0.9, gold: 1500,  time: 30,  color: '#7cae4a', mats: { '고블린 피': 999 } },
  { name: '샌드 단검',      type: 'dagger', min: 12.5, max: 25,  speed: 0.3, gold: 1750,  time: 60,  color: '#e6c98a', mats: { '모래': 100, '슬라임 점액': 10, '철': 15, '금': 1 } },
  { name: '강철 대검',      type: 'great',  min: 28,   max: 56,  speed: 1.0, gold: 2100,  time: 90,  color: '#86a9cc', mats: { '슬라임 점액': 40, '고블린 피': 25, '철': 30, '고블린 코어': 1 } },
  { name: '맹세의 검',      type: 'sword',  min: 34,   max: 68,  speed: 0.7, gold: 3000,  time: 90,  color: '#f0f0ff', mats: { '모래': 250, '철': 25, '천': 16, '가죽': 2, '다이아몬드': 1 } },
  { name: '미라 학살자',    type: 'axe',    min: 29,   max: 58,  speed: 0.5, gold: 5000,  time: 120, color: '#d9cfab', mats: { '모래': 80, '철': 50, '천': 12, '사암': 15, '가죽': 4, '다이아몬드': 2 } },
  { name: '데저트의 전설',  type: 'sword',  min: 46,   max: 92,  speed: 0.8, gold: 7250,  time: 180, color: '#e6bd52', mats: { '모래': 500, '철': 105, '천': 25, '사암': 12, '가죽': 8, '다이아몬드': 10 } },
  { name: '골렘 파괴자',    type: 'axe',    min: 39,   max: 78,  speed: 0.4, gold: 8000,  time: 180, color: '#8d8d84', mats: { '돌': 300, '철': 120, '금': 30, '다이아몬드': 5, '마그마 코어': 1 } },
  { name: '마그마 대검',    type: 'great',  min: 57,   max: 114, speed: 0.7, gold: 8800,  time: 180, color: '#ff7a2a', glow: '#7a2a00', mats: { '철': 150, '다이아몬드': 3, '마그마 코어': 1, '골렘 코어': 1 } },
  { name: '카타나',         type: 'sword',  min: 62,   max: 124, speed: 0.6, gold: 10000, time: 180, color: '#f2f2fa', mats: { '철': 50, '천': 15, '옥': 25, '가죽': 10, '부러진 칼날': 4, '다이아몬드': 2, '데저트 코어': 1 } },
  { name: '일렉트릭 아이서', type: 'sword', min: 90,   max: 180, speed: 0.9, gold: 20000, time: 240, color: '#7ad8ff', glow: '#1a5a7a', mats: { '철': 200, '신비한 눈': 164, '예티의 이빨': 44, '금': 15, '옥': 100, '다이아몬드': 5, '태초의 전기': 1 } },
  { name: '선혈도',         type: 'sword',  min: 85,   max: 170, speed: 0.6, gold: 25000, time: 300, color: '#c42a2a', glow: '#5a0a0a', mats: { '철': 25, '천': 25, '옥': 100, '가죽': 3, '부러진 칼날': 10, '다이아몬드': 4, '부러진 선혈도': 1 } },
  { name: '냉기의 검',      type: 'sword',  min: 69,   max: 138, speed: 0.5, gold: 12500, time: 200, color: '#a6ecff', mats: { '돌': 50, '철': 100, '신비한 눈': 150, '옥': 35, '가죽': 2, '다이아몬드': 1, '데저트 코어': 1 } },
  { name: '툰드라의 기회',  type: 'sword',  min: 74,   max: 148, speed: 0.7, gold: 16000, time: 200, color: '#bfefff', mats: { '철': 80, '신비한 눈': 200, '옥': 50, '예티의 이빨': 28, '가죽': 3, '다이아몬드': 3, '마그마 코어': 1 } },
  { name: '여명의 손길',    type: 'sword',  min: 95,   max: 190, speed: 0.7, gold: 25000, time: 300, color: '#ffe9a0', glow: '#6a5010', mats: { '신비한 눈': 111, '옥': 111, '예티의 이빨': 21, '금': 51, '딱딱한 피부': 11, '다이아몬드': 3, '태초의 빛': 1 } },
  { name: '저주받은 눈',    type: 'sword',  min: 100,  max: 200, speed: 0.6, gold: 30000, time: 300, color: '#9b5aff', glow: '#3a1070', mats: { '철': 255, '신비한 눈': 166, '옥': 50, '예티의 이빨': 34, '딱딱한 피부': 15, '다이아몬드': 2, '태초의 광물': 1 } },
  { name: '겨울성의 재보',  type: 'spear',  min: 135,  max: 270, speed: 0.8, gold: 50000, time: 300, color: '#5fd0ff', glow: '#104a7a', mats: { '태초의 암석': 1, '태초의 전기': 1, '태초의 빛': 1, '태초의 광물': 1, '에테르': 1 } },
  // ---- 2세계 (위키 「무기」) ----
  { name: '다크파이어',     type: 'sword',  min: 140,  max: 280, speed: 0.7, gold: 60000, time: 0, color: '#3a2a5a', glow: '#8a2aff', mats: {}, drop: '다크 기사단장 1.5%, 다크 기사 0.5%', world: 2 },
  { name: '저주혈검',       type: 'sword',  min: 165,  max: 330, speed: 0.65, gold: 250000, time: 600, color: '#7a0a1a', glow: '#ff2a3a', mats: { '저주 핵': 1, '마나석': 100, '오래된 저주 껍데기': 1, '저주': 500 }, world: 2 },
  { name: '천멸추',         type: 'hammer', min: 180,  max: 360, speed: 1.2, gold: 80000, time: 0, color: '#e8d080', glow: '#7a5a10', mats: {}, drop: '더 할루시네이션 0.5%, 왕의 호위무사 0.05%', world: 2 },
  { name: '벚꽃도',         type: 'sword',  min: 190,  max: 380, speed: 0.7, gold: 1000000, time: 600, color: '#ffb6d0', glow: '#a04a70', mats: { '철': 1250, '벚꽃': 250, '골렘 코어': 3, '조화석': 100, '에테르': 1, '마력 정수': 500, '저주 핵': 1 }, world: 2 },
  // 곡괭이 (유튜브 「제없알 2세계 신규 가이드」: 마나 곡괭이 I 품질 74% → 54.8, 쿨 0.8 / 마나석 15개). 골드·시간은 영상에 없음
  { name: '마나 곡괭이 I',  type: 'pick',   min: 30,   max: 60,  speed: 0.8, gold: 0, time: 30, color: '#6ad0ff', glow: '#2a8ae0', mats: { '마나석': 15 }, world: 2, mine: 0 },
  // ---- 위키 무기 문서 그대로 (25번부터) ----
  { name: '급사의 파훼',    type: 'sword',  min: 220,  max: 440, speed: 0.7, gold: 1500000, time: 600, color: '#c0c8e0', glow: '#4a5070', mats: { '철': 1500, '조화석': 25, '마나석': 1000, '에테르': 3, '프로스티 정수': 5, '마력 정수': 250 }, world: 2 },
  { name: '용화도',         type: 'sword',  min: 230,  max: 460, speed: 0.6, gold: 0, time: 0, color: '#ff7a4a', glow: '#a02a10', mats: { '용력석': 1 }, needWeapon: '벚꽃도', world: 2 }, // 벚꽃도를 용력석으로 강화해 만듦
  { name: '프로스트론',     type: 'axe',    min: 260,  max: 520, speed: 0.8, gold: 2500000, time: 900, color: '#9ae8ff', glow: '#1a6a9a', mats: { '벚꽃': 125, '조화석': 125, '에테르': 5, '프로스티 정수': 35, '마력 정수': 100, '오래된 저주 껍데기': 1, '한철': 1 }, world: 2 },
  { name: '망각의 집행자',  type: 'great',  min: 550,  max: 1100, speed: 0.5, gold: 15382668, time: 1800, color: '#8a7aff', glow: '#2a1a6a', mats: {}, drop: '제작 레시피 삭제됨 (위키) — 거래소에서만', world: 2 },
  { name: '부서진 빙하',    type: 'sword',  min: 0,    max: 0,   speed: 1, gold: 0, time: 0, color: '#bfe8ff', mats: {}, drop: '크리스마스 이벤트 무료 지급 (공격력 0)' },
  { name: '얼음창',         type: 'sword',  min: 0,    max: 0,   speed: 1, gold: 0, time: 0, color: '#d8f4ff', mats: {}, drop: '크리스마스 이벤트 무료 지급 (공격력 0)' },
  { name: '혹한의 대검',    type: 'sword',  min: 0,    max: 0,   speed: 1, gold: 0, time: 0, color: '#a6d8ff', mats: {}, drop: '크리스마스 이벤트 무료 지급 (공격력 0)' },
];
// 예전 저장의 검 7개 → 새 검 번호
export const OLD_WEAPON_MAP = [0, 1, 2, 6, 9, 12, 19];

// ---------------- 재료 (위키 판매가 / 구매가, null = 못 팔거나 못 삼) ----------------
export const MATERIALS = {
  '고블린 피':         { sell: 10,     buy: 100,     icon: '🩸' },
  '슬라임 점액':       { sell: 7,      buy: 70,      icon: '🟢' },
  '돌':                { sell: 16,     buy: 160,     icon: '🪨' },
  '철':                { sell: 35,     buy: 350,     icon: '⛓️' },
  '금':                { sell: 200,    buy: 2000,    icon: '🥇' },
  '다이아몬드':        { sell: 2500,   buy: 25000,   icon: '💠' },
  '화염구':            { sell: 100,    buy: 1000,    icon: '🔥' }, // 위키 값 없음 → 기본값
  '마그마 코어':       { sell: 10000,  buy: 100000,  icon: '🌋' },
  '골렘 코어':         { sell: 25000,  buy: 250000,  icon: '🟤' },
  '맹독':              { sell: 2000,   buy: 20000,   icon: '☠️' },
  '독니':              { sell: 200,    buy: 2000,    icon: '🦷' },
  '마나석':            { sell: null,   buy: 500000,  icon: '🔷' },
  '알 수 없는 종이':   { sell: 1,      buy: null,    icon: '📄' },
  '무언가 적혀진 양피지': { sell: null, buy: null,    icon: '📜' }, // 위키: 2세계 이동 준비물
  // 2세계 전리품 (위키 「엔티티」 드랍표. 값은 위키에 없어서 기본값)
  '어둠':              { sell: 500,    buy: 5000,    icon: '🌑' },
  '저주':              { sell: 100,    buy: 1000,    icon: '🟣' },
  '저주 받은 영혼':    { sell: 2500,   buy: 25000,   icon: '👻' },
  '저주 핵':           { sell: 10000,  buy: 100000,  icon: '🔮' },
  '오래된 저주 껍데기': { sell: 25000, buy: 250000,  icon: '🐚' },
  '조화석':            { sell: 1000,   buy: 10000,   icon: '💎' },
  '마력 정수':         { sell: 500,    buy: 5000,    icon: '🧪' },
  '악령':              { sell: 2500,   buy: 25000,   icon: '😈' },
  '벚꽃':              { sell: 300,    buy: 3000,    icon: '🌸' },
  '청화':              { sell: 10000,  buy: 100000,  icon: '💠' },
  '파라다이스 수장의 인정': { sell: null, buy: null,   icon: '🎖️' },
  '수장의 일기':        { sell: null,   buy: null,    icon: '📔' },
  '선혈 사무라이의 일기': { sell: null, buy: null,    icon: '📕' }, // 위키: 선혈의 사무라이 0.1%
  '사무라이들의 성배':  { sell: null,   buy: null,    icon: '🏆' }, // 홍월단 제단 (일기 두 종류가 있으면)
  '해방의 부적':        { sell: null,   buy: null,    icon: '🧧' }, // 수장의 궁전 꼭대기에서 얻음, 청악관 봉인된 문(정적의 낙원) 열기
  '공헌도':             { sell: null,   buy: null,    icon: '📜' }, // 최초의 파라다이스 수장
  '털가죽':            { sell: 400,    buy: 4000,    icon: '🧶' },
  '늑대 이빨':          { sell: 2000,   buy: 20000,   icon: '🦷' },
  '프로스티 정수':      { sell: 8000,   buy: 80000,   icon: '❄️' },
  '빙하':              { sell: 15000,  buy: 150000,  icon: '🧊' },
  '부서진 빙활':        { sell: 20000,  buy: 200000,  icon: '🏹' },
  '한철':              { sell: 25000,  buy: 250000,  icon: '🔩' },
  // ---- 절벽 광산·아틀란티스·망각화·월드 보스 (위키 「엔티티」 드랍) : 상점에는 못 팜 ----
  '순수한 마나석':      { sell: null, buy: null, icon: '🔹' },
  '순수한 마력 정수':   { sell: null, buy: null, icon: '🧪' },
  '용력석':            { sell: null, buy: null, icon: '🐉' },
  '용정':              { sell: null, buy: null, icon: '🐲' },
  '파랑 껍질':          { sell: null, buy: null, icon: '🐚' },
  '분홍 껍질':          { sell: null, buy: null, icon: '🐚' },
  '찬란한 조개 껍질':   { sell: null, buy: null, icon: '🦪' },
  '1관문 열쇠':         { sell: null, buy: null, icon: '🗝️' },
  '2관문 열쇠':         { sell: null, buy: null, icon: '🗝️' },
  '3관문 열쇠':         { sell: null, buy: null, icon: '🗝️' },
  '심연 티끌':          { sell: null, buy: null, icon: '🌑' },
  '바닷물':            { sell: null, buy: null, icon: '🌊' },
  '마력 핵':           { sell: null, buy: null, icon: '🔮' },
  '심연의 정수':        { sell: null, buy: null, icon: '🫧' },
  '붉은 갑각':          { sell: null, buy: null, icon: '🦞' },
  '브라키온의 파손된 집게': { sell: null, buy: null, icon: '🦀' },
  '오웬의 집합체':      { sell: null, buy: null, icon: '🪼' },
  '공간 티끌':          { sell: null, buy: null, icon: '✴️' },
  '심연석':            { sell: null, buy: null, icon: '⚫' },
  '알 수 없는 지도':    { sell: null, buy: null, icon: '🗺️' },
  '회월핵':            { sell: null, buy: null, icon: '🌙' },
  '공허의 보물상자':    { sell: null, buy: null, icon: '🎁' },
  '역병':              { sell: null, buy: null, icon: '🦠' },
  '망각석':            { sell: null, buy: null, icon: '🪨' },
  '정련된 망각석':      { sell: null, buy: null, icon: '💜' },
  '칼드라크의 안구':    { sell: null, buy: null, icon: '👁️' },
  '칼드라크의 보물상자': { sell: null, buy: null, icon: '🧰' },
  '칼드라크의 손톱':    { sell: null, buy: null, icon: '🦴' },
  '천상의 신체 가루':   { sell: null, buy: null, icon: '✨' },
  '천상의 신체 조각':   { sell: null, buy: null, icon: '🌟' },
  '기억의 파편':        { sell: null, buy: null, icon: '🧩' },
  '망각손의 파편':      { sell: null, buy: null, icon: '🖐️' },
  '망각 정수':          { sell: null, buy: null, icon: '🌀' },
  '???정수':           { sell: null, buy: null, icon: '❓' },
  '모래':              { sell: 5,      buy: 50,      icon: '⏳' },
  '천':                { sell: 50,     buy: 500,     icon: '🧻' },
  '가죽':              { sell: 500,    buy: 5000,    icon: '🟫' },
  '사암':              { sell: 66,     buy: 660,     icon: '🧱' },
  '데저트 코어':       { sell: 7500,   buy: 75000,   icon: '🟡' },
  '옥':                { sell: 120,    buy: 1200,    icon: '🟩' },
  '부러진 칼날':       { sell: 1000,   buy: 10000,   icon: '🔪' },
  '부러진 선혈도 파편': { sell: 2500,  buy: 25000,   icon: '🩸' },
  '신비한 눈':         { sell: 100,    buy: 1000,    icon: '❄️' },
  '예티의 이빨':       { sell: 140,    buy: 1400,    icon: '🦴' },
  '딱딱한 피부':       { sell: 2000,   buy: 20000,   icon: '🛡️' },
  '눈부신 결정':       { sell: 3000,   buy: 30000,   icon: '💎' },
  '따스한 냉기':       { sell: 4000,   buy: 40000,   icon: '🧊' },
  '태초의 전기':       { sell: 50000,  buy: 500000,  icon: '⚡' },
  '태초의 빛':         { sell: 75000,  buy: 750000,  icon: '🌟' },
  '태초의 광물':       { sell: 100000, buy: 1000000, icon: '🔮' },
  // 조합으로 만드는 재료 (판매가는 기본값)
  '고블린 코어':       { sell: 50,     buy: null,    icon: '🟢', craft: true },
  '부러진 선혈도':     { sell: 2500,   buy: null,    icon: '🗡️', craft: true },
  '에테르':            { sell: 10000,  buy: null,    icon: '✨', craft: true },
  '태초의 암석':       { sell: 10000,  buy: null,    icon: '🌑', craft: true },
  // ---- 루나아크 조합소·유물 재료 (위키 조합소 아이템, 판매 가격은 위키에 없어 못 팖) ----
  '용암 레이드 티켓':    { sell: null, buy: null, icon: '🎟️' },
  '황혼의 파편':        { sell: null, buy: null, icon: '🌆' },   // 용암 레이드
  '잿빛 심장석':        { sell: null, buy: null, icon: '🖤' },   // 용암 레이드
  '심홍의 정수':        { sell: null, buy: null, icon: '🩸' },   // 용암 레이드
  '영원의 서리결정':    { sell: null, buy: null, icon: '❄️' },   // 겨울 여왕 레이드 (게임에 아직 없음)
  '혹한의 결정':        { sell: null, buy: null, icon: '🧊' },   // 겨울 여왕 레이드 (게임에 아직 없음)
  '여왕의 빙핵':        { sell: null, buy: null, icon: '👑' },   // 겨울 여왕 레이드 (게임에 아직 없음)
  '겨울 여왕 레이드 티켓': { sell: null, buy: null, icon: '🎫' },
  '기억의 수정[고블린]': { sell: null, buy: null, icon: '🔷' },
  '메모리 코어': { sell: null, buy: null, icon: '💠' }, // 영상: 바샤크 레이드 보상
  '기억의 수정[사막]': { sell: null, buy: null, icon: '🔶' }, // 영상: 조합소에서 데저트 코어 80 + 기억의 파편 6 + 2500만 G, 고대 사막에서 쓰면 사막 레이드
  '신비한 자루':        { sell: null, buy: null, icon: '👝' },
  // 골드 자루 (코인): 조합소에서 만들고, 가방 → 전리품에서 적힌 값에 팖
  '10k 골드 자루':      { sell: 10000,    buy: null, icon: '💰', coin: true },
  '100k 골드 자루':     { sell: 100000,   buy: null, icon: '💰', coin: true },
  '1m 골드 자루':       { sell: 1000000,  buy: null, icon: '💰', coin: true },
  '10m 골드 자루':      { sell: 10000000, buy: null, icon: '💰', coin: true },
  '심연 융합체':        { sell: null, buy: null, icon: '🌀' },
  '바다의 심장':        { sell: null, buy: null, icon: '💙' },
  '바다의 눈물':        { sell: null, buy: null, icon: '💧' },
  '미지의 영혼':        { sell: null, buy: null, icon: '👻' },
  '조개 진주':          { sell: null, buy: null, icon: '🦪' },
  '공백의 성운석':      { sell: null, buy: null, icon: '🌑' },
  '망각의 유해':        { sell: null, buy: null, icon: '💀' },
  '???정수':            { sell: null, buy: null, icon: '❔' },   // 마나코어 창에선 「망각 정수」
  '망각 응결체':        { sell: null, buy: null, icon: '🔘' },
};

// ---------------- 조합 (대장장이 "조합" 칸, 바로 만들어짐) ----------------
// item: 재료가 아니라 물약·재료 칸(items)에 들어가는 것
export const CRAFTS = [
  { out: '체력 포션(소)', item: 'hpS', gold: 25,  mats: { '슬라임 점액': 5, '고블린 피': 2 } },  // 체력 포션 골드는 위키 "?" → 마나 포션과 같게
  { out: '체력 포션(중)', item: 'hpM', gold: 180, mats: { '슬라임 점액': 30, '고블린 피': 10 } },
  { out: '체력 포션(대)', item: 'hpL', gold: 750, mats: { '슬라임 점액': 100, '고블린 피': 25 } },
  { out: '마나 포션(소)', item: 'mpS', gold: 25,  mats: { '모래': 3, '슬라임 점액': 10, '고블린 피': 2 } },
  { out: '마나 포션(중)', item: 'mpM', gold: 180, mats: { '모래': 12, '슬라임 점액': 30, '고블린 피': 10 } },
  { out: '마나 포션(대)', item: 'mpL', gold: 750, mats: { '모래': 35, '슬라임 점액': 100, '고블린 피': 25 } },
  { out: '가죽',            gold: 100,   mats: { '슬라임 점액': 2, '천': 4 } },
  { out: '고블린 코어',     gold: 500,   mats: { '고블린 피': 500, '철': 2 } },
  { out: '부러진 선혈도',   gold: 5000,  mats: { '철': 25, '부러진 선혈도 파편': 10 } },
  { out: '에테르',          gold: 10000, mats: { '철': 50, '고블린 코어': 1, '데저트 코어': 1, '마그마 코어': 1, '골렘 코어': 1, '마나석': 1 } },
  { out: '태초의 암석',     gold: 10000, mats: { '돌': 10000, '딱딱한 피부': 10, '눈부신 결정': 10, '따스한 냉기': 10 } },
  { out: '무언가 적혀진 양피지', gold: 0, mats: { '알 수 없는 종이': 1, '마나석': 1, '다이아몬드': 15, '천': 50 } }, // 위키: 2세계 이동 방법 (골드는 위키에 없음)
  { out: '강화 하락 방지권', item: 'protect', gold: 10000, mats: { '천': 50, '금': 25, '다이아몬드': 10 } },
  { out: '망각의 스프',     item: 'soup', gold: 50000, mats: { '모래': 33, '슬라임 점액': 111, '고블린 피': 82, '화염구': 54, '가죽': 7, '고블린 코어': 1, '데저트 코어': 1, '마그마 코어': 1, '골렘 코어': 1 } },
];

// ---------------- 루나아크 조합소 (위키 「조합소 아이템」 중 1세계 조합에 없던 것) ----------------
// items: 재료 대신 아이템 칸(p.items)에서 쓰는 것
export const CRAFTS2 = [
  { out: '텔레포트 기록서', item: 'tpBook', gold: 50000, mats: { '철': 500, '다이아몬드': 15, '마나석': 1 } },
  { out: '텔레포터', item: 'tp', gold: 7500, mats: { '금': 25, '고블린 코어': 3 } },
  { out: '텔레포트 기록서+', item: 'tpBookPlus', gold: 100000000, mats: { '공간 티끌': 30000, '용력석': 3 }, items: { tpBook: 1 } },
  { out: '용암 레이드 티켓', ticket: true, gold: 10000, mats: { '가죽': 3, '다이아몬드': 1, '마그마 코어': 1 } },
  { out: '겨울 여왕 레이드 티켓', ticket: true, gold: 100000, mats: { '털가죽': 15, '늑대 이빨': 22, '조화석': 1, '프로스티 정수': 10 } },
  { out: '기억의 수정[고블린]', ticket: true, gold: 25000000, mats: { '고블린 코어': 100, '기억의 파편': 5 } },
  { out: '기억의 수정[사막]', ticket: true, gold: 25000000, mats: { '데저트 코어': 80, '기억의 파편': 6 } }, // 영상 (사막 레이드 솔로 클리어)
  { out: '신비한 자루', gold: 500, mats: { '마나석': 1, '가죽': 5 } },
  { out: '10k 골드 자루', gold: 10100, mats: { '신비한 자루': 1 } },
  { out: '100k 골드 자루', gold: 100100, mats: { '신비한 자루': 1 } },
  { out: '1m 골드 자루', gold: 1000100, mats: { '신비한 자루': 1 } },
  { out: '10m 골드 자루', gold: 10000100, mats: { '신비한 자루': 1 } },
  { out: '심연 융합체', gold: 10000, mats: { '붉은 갑각': 65, '공간 티끌': 65, '심연 티끌': 65 } },
  { out: '바다의 심장', gold: 100000000, mats: { '심연 융합체': 30, '바다의 눈물': 3, '심홍의 정수': 3, '태초의 빛': 25, '저주 핵': 1, '용력석': 1, '마력 핵': 1 } },
  { out: '바다의 눈물', gold: 10000000, mats: { '심연 융합체': 15, '공간 티끌': 149, '심연 티끌': 1799, '마력 정수': 1299, '심연의 정수': 1, '마력 핵': 1 } },
  { out: '미지의 영혼', gold: 1, mats: { '심연 융합체': 10, '잿빛 심장석': 1, '태초의 암석': 49, '저주 핵': 1, '오래된 저주 껍데기': 3, '마력 핵': 1 } },
  { out: '조개 진주', gold: 1, mats: { '파랑 껍질': 249, '분홍 껍질': 249, '찬란한 조개 껍질': 29, '브라키온의 파손된 집게': 3 } },
  { out: '공백의 성운석', gold: 100000, mats: { '망각의 유해': 1 } },
  { out: '망각의 유해', gold: 100000, mats: { '공백의 성운석': 1 } },
  { out: '???정수', gold: 10000000, mats: { '공간 티끌': 2500, '마력 핵': 15 } },
  { out: '마력 정수', gold: 0, mats: { '화염구': 2, '마나석': 10 } },
  { out: '조화석', gold: 0, mats: { '맹독': 5, '저주': 5, '눈부신 결정': 3, '마나석': 5 } },
  { out: '마나 스토리지', item: 'mpStore', gold: 50000, mats: { '골렘 코어': 1, '마나석': 3 } },
  { out: '[+]마나 스토리지', item: 'mpStorePlus', gold: 500000, mats: { '조화석': 50, '마력 정수': 500, '마나석': 10 }, items: { mpStore: 1 } },
  { out: '간이 공간 텔레포터', item: 'spaceTp', gold: 1000000, mats: { '무언가 적혀진 양피지': 1, '다이아몬드': 100, '조화석': 75 } },
  { out: '알 수 없는 지도', gold: 50000, mats: { '털가죽': 30, '늑대 이빨': 5, '조화석': 10, '프로스티 정수': 15 } },
  { out: '황금 망각의 스프', item: 'goldSoup', gold: 0, mats: {}, items: { soup: 100 } }, // 사용자: 망각의 스프 100개로 만듦
  { out: '정련된 망각석', gold: 100000, mats: { '화염구': 10, '망각석': 2 } },
  { out: '천상의 신체 조각', gold: 1000000, mats: { '천상의 신체 가루': 2500 } },
];

// ---------------- 유물 (영상 「모든 유물 얻는 방법 총정리」 속 유물 제작 창 그대로) ----------------
// 유물 칸 3개 (위키). 골드는 영상에 안 보여 0
export const RELIC_SLOTS = 3;
export const RELICS = [
  { name: '나비 넥타이',   icon: '🎀', desc: '판매 골드량이 10% 증가합니다.', mats: { '천': 100, '황혼의 파편': 1 } },
  { name: '방탄복',        icon: '🦺', desc: '방어력 스탯 +25', mats: { '철': 100, '다이아몬드': 10, '잿빛 심장석': 1 } },
  { name: '강철 톱니바퀴', icon: '⚙️', desc: '모든 스탯 +10', mats: { '철': 500, '다이아몬드': 25, '잿빛 심장석': 1, '심홍의 정수': 1, '황혼의 파편': 1 } },
  { name: '생명 포식자',   icon: '🩸', desc: '최대체력의 3.5% 만큼의 추가 데미지를 얻습니다.', mats: { '딱딱한 피부': 50, '다이아몬드': 50, '마그마 코어': 25, '골렘 코어': 10, '에테르': 1 } },
  { name: '낚시대',        icon: '🎣', desc: '처치시 500 골드를 받습니다.', mats: { '금': 1500, '가죽': 200, '다이아몬드': 100, '잿빛 심장석': 2 } },
  { name: '마력의 눈',     icon: '👁️', desc: '마나 재생 속도가 2배 늘어납니다.', mats: { '화염구': 50, '조화석': 12, '에테르': 3 } },
  { name: '보조 코어',     icon: '🔋', desc: '마나 스탯 효율 5배', mats: { '심홍의 정수': 1, '마나석': 1500, '마력 정수': 250, '에테르': 15, '조화석': 50 } },
  { name: '프로스티 아머', icon: '🥶', desc: '높은 추위 저항력을 가졌습니다. 냉기·동상에 걸리지 않아요.', mats: { '털가죽': 250, '프로스티 정수': 3, '조화석': 30, '에테르': 1 } },
  { name: '프로스티아',    icon: '❄️', desc: '마나 스탯 +50', mats: { '신비한 눈': 333, '프로스티 정수': 50, '영원의 서리결정': 1, '혹한의 결정': 1, '한철': 1 } },
  { name: '빙관',          icon: '🏯', desc: '마나코어의 재능을 자극해 마나코어 레벨당 스탯 배율을 +0.05배 만큼 더해줍니다.', mats: { '마력 정수': 1000, '마력 핵': 1, '프로스티 정수': 100, '여왕의 빙핵': 1, '영원의 서리결정': 1, '혹한의 결정': 1 } },
];
export const hasRelic = (p, name) => !!(p.relicOn && p.relicOn.includes(name));

// ---------------- 품질 (1 ~ 100) ----------------
// 품질 1 = 기본 능력치의 절반, 50 = 그대로, 100 = 2배
export function qualityMul(q) {
  return q <= 50 ? 0.5 + (q / 50) * 0.5 : 1 + (q - 50) / 50;
}
// 품질은 1 ~ 100 사이에서 모든 숫자가 같은 확률로 나옴 (보스도 똑같음)
export function qualityColor(q) {
  if (q >= 90) return '#c77dff'; // 보라
  if (q >= 70) return '#4ea8ff'; // 파랑
  if (q >= 40) return '#5fd35f'; // 초록
  return '#e8e8e8';              // 흰색
}

// ---------------- 강화 (위키: 성공하면 공격력 1.07배, 확률은 단계마다 14%씩 줄어듦, 최고 단계 없음) ----------------
export const ENHANCE = {
  mul: 1.07,
  rate: (plus) => Math.pow(0.86, plus),                                        // 성공 확률 (+0→+1 100%)
  gold: (tier, plus) => Math.round(WEAPONS[tier].gold * 0.2 * (plus + 1)),   // 필요한 골드 (위키 값 없음 → 기본값)
};

// ---------------- 포션·아이템 (위키 조합소) ----------------
export const CONSUMABLES = {
  hpS:     { name: '체력 포션(소)', heal: 0.03, kind: 'hp', desc: '최대 체력 3% 회복' },
  hpM:     { name: '체력 포션(중)', heal: 0.08, kind: 'hp', desc: '최대 체력 8% 회복' },
  hpL:     { name: '체력 포션(대)', heal: 0.15, kind: 'hp', desc: '최대 체력 15% 회복' },
  mpS:     { name: '마나 포션(소)', heal: 0.03, kind: 'mp', desc: '최대 마나 3% 회복' },
  mpM:     { name: '마나 포션(중)', heal: 0.08, kind: 'mp', desc: '최대 마나 8% 회복' },
  mpL:     { name: '마나 포션(대)', heal: 0.15, kind: 'mp', desc: '최대 마나 15% 회복' },
  protect: { name: '강화 하락 방지권', desc: '강화에 실패해도 단계가 떨어지지 않음' },
  soup:    { name: '망각의 스프', desc: '쓰면 스탯 포인트를 모두 돌려받아요' },
  // 루나아크 조합소 (가지고만 있으면 계속 쓸 수 있음)
  tpBook:      { name: '텔레포트 기록서', use: true, hide: true, desc: '지금 자리를 텔레포트 위치로 기록 (망각화·아틀란티스 관문에선 못 함)' },
  tpBookPlus:  { name: '텔레포트 기록서+', use: true, hide: true, desc: '어느 곳에서나 기록할 수 있습니다' },
  tp:          { name: '텔레포터', use: true, hide: true, desc: '마나 50을 써서 기록한 자리로 이동 (대기 60초)' },
  mpStore:     { name: '마나 스토리지', hide: true, desc: '마나가 가득하면 넘치는 마나를 저장 (최대 50K), 모자라면 꺼내서 채움' },
  mpStorePlus: { name: '[+]마나 스토리지', hide: true, desc: '마나가 가득하면 넘치는 마나를 저장 (최대 50M), 모자라면 꺼내서 채움' },
  spaceTp:     { name: '간이 공간 텔레포터', use: true, hide: true, desc: '1차원이라면 2차원으로, 2차원이면 1차원으로 텔레포트' },
  goldSoup:    { name: '황금 망각의 스프', use: true, hide: true, desc: '쓰면 스탯 초기화 (없어지지 않고 계속 쓸 수 있음)' },
};
// 1·2 키: 가진 것 중 큰 포션부터 씀
// 장신구 (위키 「장신구」 1세계): 체력·방어력 최대값, 떨어뜨리는 몬스터와 확률(%)
// 실제 수치 = 최대값 × (100 + 품질) ÷ 200  (품질 1이면 위키의 작은 값, 100이면 큰 값)
export const ACC_SLOTS = 3;
export const ACCESSORIES = [
  { name: '고블린 발찌',   hp: 10,  def: 0,   icon: '⛓️', from: 'goblin',       rate: 3 },
  { name: '슬라임 귀걸이', hp: 30,  def: 0,   icon: '💧', from: 'slime',        rate: 3 },
  { name: '고블린 갑옷',   hp: 30,  def: 3,   icon: '🦺', from: 'goblinChief',  rate: 5 },
  { name: '돌 반지',       hp: 10,  def: 2,   icon: '💍', from: 'golem',        rate: 5 },
  { name: '금 반지',       hp: 50,  def: 3,   icon: '💍', from: 'golem',        rate: 1 },
  { name: '다이아 반지',   hp: 80,  def: 6,   icon: '💎', from: 'golem',        rate: 0.1 },
  { name: '샌드 귀걸이',   hp: 76,  def: 0,   icon: '🟡', from: 'scorpion',     rate: 3 },
  { name: '미라 목도리',   hp: 160, def: 0,   icon: '🧣', from: 'mummy',        rate: 1 },
  { name: '피라미드 구슬', hp: 0,   def: 16,  icon: '🔮', from: 'mummy',        rate: 1 },
  { name: '샌드 허리띠',   hp: 0,   def: 16,  icon: '🎗️', from: 'pyramidGuard', rate: 1 },
  { name: '마그마 브로치', hp: 100, def: 8.8, icon: '🔶', from: 'magmaBlaster', rate: 1 },
  { name: '마그마 펜던트', hp: 120, def: 10,  icon: '📿', from: 'lavaGolem',    rate: 1 },
  { name: '마그마 보주',   hp: 100, def: 20,  icon: '🔴', from: 'lavaGolem',    rate: 0.1 },
  { name: '무사 머리띠',   hp: 300, def: 2,   icon: '🎽', from: 'musa',         rate: 1 },
  { name: '무사 깃발',     hp: 200, def: 20,  icon: '🚩', from: 'musa',         rate: 0.7 },
  { name: '오니 가면',     hp: 600, def: 0,   icon: '👹', from: 'samurai',      rate: 1 },
  { name: '눈꽃 브로치',   hp: 140, def: 30,  icon: '❄️', from: 'snowman',      rate: 1 },
  { name: '이빨 목걸이',   hp: 200, def: 30,  icon: '🦷', from: 'yeti',         rate: 1 },
  { name: '타이탄 망토',   hp: 500, def: 20,  icon: '🧥', from: 'gate1',        rate: 1 },
  { name: '빛의 목걸이',   hp: 800, def: 0,   icon: '✨', from: 'gate2',        rate: 1 },
  { name: '태초의 눈',     hp: 600, def: 30,  icon: '👁️', from: 'gate3',        rate: 1 },
  // 2세계 (위키 「장신구」: 체력·방어력 최대값)
  { name: '다크 투구',     hp: 1000, def: 0,  icon: '🪖', from: 'darkLeader',   rate: 1, also: [['darkKnight', 0.1]] },
  { name: '다크 갑옷',     hp: 300, def: 100, icon: '🛡️', from: 'darkLeader',   rate: 1, also: [['darkKnight', 0.1]] },
  { name: '무사 삿갓',     hp: 1400, def: 0,  icon: '👒', from: 'paradiseMusa', rate: 1 },
  { name: '파라다이스 영혼체', hp: 2000, def: 0, icon: '🌸', from: 'paradiseChief', rate: 1 },
  { name: '아르카나 브로치', hp: 1200, def: 120, icon: '📿', from: 'arcana', rate: 1 },
  { name: '여왕의 반지',     hp: 1400, def: 140, icon: '💍', from: 'frozenBlood', rate: 1 },
  { name: '딱딱한 갑각',     hp: 1000, def: 200, icon: '🦀', from: 'brachion', rate: 1 },
  { name: '녹슨 심연의 갑옷', hp: 1200, def: 220, icon: '🥋', from: 'scala', rate: 1 },
  { name: '포세이돈의 축복', hp: 2500, def: 170, icon: '🔱', from: 'poseidon', rate: 1 },
];
export const ACC_INDEX = Object.fromEntries(ACCESSORIES.map((a, i) => [a.name, i]));

export const POTION_ORDER = { hp: ['hpL', 'hpM', 'hpS'], mp: ['mpL', 'mpM', 'mpS'] };

// ---------------- 몬스터 ----------------
// hp/atk/def는 레벨 기본값에 곱하는 값, speed는 1초에 몇 칸
// look: 그림 모양, size: 크기(칸), aggro: 나를 알아채는 거리(칸), range: 공격 거리(칸)
export const MONSTERS = {
  slime:        { hpFix: 80, xp: 30, name: '슬라임',     look: 'slime',    color: '#2cf02c', hp: 0.6, atk: 0.8, def: 0.5, speed: 2.0, size: 0.42,
                  drops: [['슬라임 점액', 100, 2, 4]] },
  goblin:       { hpFix: 40, xp: 20, name: '고블린',     look: 'goblin',   color: '#3cbf3c', hp: 0.8, atk: 1.0, def: 0.8, speed: 2.8, size: 0.42,
                  drops: [['고블린 피', 100, 1, 3], ['고블린 코어', 1, 1, 1]] },
  goblinChief:  { hpFix: 270, name: '갑옷 고블린', look: 'armorGoblin',   color: '#4f7f2c', hp: 9,   atk: 1.5, def: 1.2, speed: 2.4, size: 0.85, boss: true, exp: 10, crown: true, skills: ['throw', 'slamUp'], // 사용자: 돌 던지기 + 내려찍기, 위키: 돌을 평타로 치면 되튕김
                  drops: [['고블린 피', 100, 20, 60], ['고블린 코어', 30, 1, 1]] },
  golem:        { hpFix: 175, name: '동굴 골렘',       look: 'golem',    color: '#8d8d84', hp: 1.2, atk: 1.0, def: 1.5, speed: 1.8, size: 0.55,
                  drops: [['돌', 90, 1, 2], ['철', 30, 1, 2], ['금', 10, 1, 2], ['다이아몬드', 2, 1, 2], ['골렘 코어', 0.1, 1, 1], ['마나석', 0.001, 1, 1]] },
  mummy:        { hpFix: 550, name: '미라',       look: 'mummy',    color: '#d9cfab', hp: 0.9, atk: 1.0, def: 0.9, speed: 2.2, size: 0.45, onHit: { curse: true }, // 사용자: 저주 (1씩 10틱)
                  drops: [['천', 100, 2, 4], ['가죽', 15, 1, 2], ['데저트 코어', 0.05, 1, 1]] },
  scorpion:     { hpFix: 250, xp: 150, name: '샌드 슬라임',       look: 'sandSlime', color: '#c4d43a', hp: 0.85,atk: 1.1, def: 1.0, speed: 3.0, size: 0.48, onHit: { slow: 2 }, // 사용자: 슬로우
                  drops: [['모래', 100, 1, 12], ['데저트 코어', 0.05, 1, 1]] },
  pyramidGuard: { hpFix: 750, name: '피라미드 수호자', look: 'pyramidGuard', color: '#d4a640', glow: '#5ff0ff', hp: 1.1, atk: 1.2, def: 1.2, speed: 2.4, size: 0.5, skills: ['dash'], // 사용자: 대쉬
                  drops: [['사암', 100, 1, 4], ['데저트 코어', 3, 1, 1]] },
  lavaGolem:    { hpFix: 1600, name: '용암 골렘',   look: 'lavaGolem', color: '#7a4a3a', glow: '#ff7a2a', hp: 1.3, atk: 1.1, def: 1.6, speed: 1.9, size: 0.65, skills: ['slam'], // 사용자: 내려찍기
                  drops: [['돌', 100, 4, 8], ['철', 100, 2, 5], ['금', 40, 1, 2], ['다이아몬드', 9, 1, 2], ['마그마 코어', 3, 1, 1], ['골렘 코어', 1, 1, 1], ['마나석', 0.01, 1, 1]] },
  magmaBlaster: { hpFix: 1150, name: '마그마 블래스터', look: 'blaster', color: '#5e3c34', glow: '#ff7a2a', hp: 0.95, atk: 1.15, def: 1.1, speed: 2.2, size: 0.5, skills: ['magmaSpit'], // 사용자: 마그마를 뱉음 → 잠깐 그 자리에 서 있으면 화상
                  drops: [['화염구', 100, 1, 3]] },
  musa:         { hpFix: 2350, name: '무사',       look: 'warrior',  color: '#3f4f80', hp: 1.0, atk: 1.15,def: 1.0, speed: 3.0, size: 0.45, skills: ['multiSlash'], // 위키·사용자: 연속 베기 + 출혈
                  drops: [['옥', 70, 1, 3], ['부러진 칼날', 15, 1, 1]] },
  samurai:      { hpFix: 15550, name: '선혈의 사무라이',   look: 'samurai',  color: '#a52828', hp: 11,  atk: 1.6, def: 1.3, speed: 3.2, size: 0.85, boss: true, exp: 10, skills: ['ilseom', 'bloodSlash'], // 위브위키: 일섬 연달아(맞으면 빈사) + 가끔 선혈 슬래쉬 뒤 가만히 섬
                  drops: [['금', 100, 1, 12], ['옥', 100, 8, 34], ['부러진 칼날', 100, 2, 12], ['부러진 선혈도 파편', 15, 1, 2], ['부러진 선혈도', 2, 1, 1], ['선혈 사무라이의 일기', 0.1, 1, 1]] },
  snowman:      { hpFix: 4500, xp: 8000, name: '눈사람',     look: 'snowman',  color: '#f4f8ff', hp: 1.0, atk: 1.0, def: 1.0, speed: 2.0, size: 0.5, ranged: true, shot: { color: '#ffffff', cold: true }, // 사용자: 냉기 10틱 → 얼어붙음
                  drops: [['신비한 눈', 100, 2, 6]] },
  yeti:         { hpFix: 7500, name: '예티',       look: 'yeti',     color: '#e3ecf4', hp: 1.3, atk: 1.2, def: 1.1, speed: 2.6, size: 0.62,
                  drops: [['예티의 이빨', 100, 1, 4], ['가죽', 50, 1, 4]] },
  gate1:        { hpFix: 45000, xp: 200000, name: '타이탄 아머로드', look: 'iceKnight',   color: '#86b8dc', hp: 12,  atk: 1.6, def: 1.3, speed: 2.6, size: 0.9, boss: true, exp: 12, skills: ['teleport', 'lightning'], onHit: { burn: 100 }, // 사용자: 기본 공격 + 텔레포트 공격 + 번개, 셋 다 화상 100×5틱
                  drops: [['다이아몬드', 100, 1, 3], ['딱딱한 피부', 100, 1, 3], ['태초의 전기', 4, 1, 1]] },
  gate2:        { hpFix: 65000, name: '파괴의 광선, 인큐네이션', look: 'netherGiant',   color: '#5b8edb', hp: 13,  atk: 1.7, def: 1.35,speed: 2.8, size: 0.95, boss: true, exp: 13, skills: ['beam', 'light'], // 위키: 파괴 광선 + 광명
                  drops: [['철', 100, 50, 150], ['눈부신 결정', 100, 1, 3], ['태초의 빛', 4, 1, 1]] },
  gate3:        { hpFix: 100000, name: '겨울성의 수호신', look: 'titan',   color: '#3654b8', hp: 15,  atk: 1.85,def: 1.4, speed: 3.0, size: 1.0, boss: true, exp: 15, skills: ['slam', 'shoot', 'dash'], yellowCube: true, // 위키: 큐브가 노란색이면 때리기
                  drops: [['돌', 100, 100, 400], ['따스한 냉기', 100, 1, 3], ['태초의 광물', 2, 1, 1]] },
  bat:          { hpFix: 47500, name: '나락화 박쥐',       look: 'bat',      color: '#5d4a70', hp: 0.85,atk: 1.15,def: 0.9, speed: 3.6, size: 0.42, onHit: { poison: true, slow: 2 }, // 사용자: 독 + 슬로우
                  drops: [['독니', 100, 2, 2], ['맹독', 10, 1, 2], ['마나석', 0.3, 1, 1]] },
  guardian:     { hpFix: 150000, name: '나락화 수호자', look: 'eye', color: '#4a3a5c', glow: '#c04aff', hp: 15, atk: 1.85, def: 1.4, speed: 3.0, size: 1.0, boss: true, exp: 15, skills: ['slam', 'shoot', 'dash'],
                  drops: [['돌', 100, 200, 500], ['철', 100, 100, 200], ['금', 100, 20, 50], ['다이아몬드', 100, 2, 4], ['골렘 코어', 10, 1, 1], ['마나석', 5, 1, 1], ['알 수 없는 종이', 5, 1, 1]] },
  // 용암동굴 레이드 보스 (위키: 체력 1M = 겨울성의 수호신 100K의 10배, 방어력 없음 / 드랍: 돌·철·금·다이아 100%, 마나석 1%)
  // 공격은 영상(l3SUFkfqP7g)대로: 바닥에 큰 네모 불길(1페이즈 주황, 2페이즈 파랑) + 고블린 부르기 + 2페이즈 마나 재생 크게 감소 → raid.js
  // ---------------- 2세계 (위키 「엔티티」) ----------------
  // hpFix: 위키 체력 그대로. 위키에 공격 방법이 없는 몹은 기본 공격만 함
  // talk: 위키 「평상/전투 시 대사」, noExp: 위키 「경험치를 주지 않는다」, wdrops: 무기 드랍 (위키 「무기」)
  sporeling:    { skills: ['sporeBox'], name: '포자링',       look: 'sporeling',   color: '#c86a8a', hpFix: 100000,  atk: 1.0, def: 0,   speed: 2.2, size: 0.5,
                  drops: [['맹독', 100, 1, 2]] },
  citizenBrown: { name: '갈색 옷 주민', look: 'citizen', color: '#7a5434', hpFix: 250000,  atk: 0.9, def: 0,   speed: 2.6, size: 0.45, noExp: true, peaceful: true,
                  talk: ['그러니까 ㅋㅋ', '힘도 제대로 못쓰겠네ㅋㅋ', '하핳 1차원 하층민들이네?'], drops: [['마나석', 25, 1, 1]] },
  citizenBlue:  { name: '파란 옷 주민', look: 'citizen', color: '#2f5aa8', hpFix: 550000,  atk: 1.0, def: 0,   speed: 2.6, size: 0.45, noExp: true, peaceful: true,
                  talk: ['후 봐라 나도 이제 코어 레벨 3이다!', '나도 기사단장님 처럼 멋있는 사람이 될 수있으면 좋겠다', '하층민 따위가 우릴? 이길 수 있겠냐? ㅋㅋㅋ'], drops: [['마나석', 35, 1, 1]] },
  citizenKnight:{ name: '기사 주민',    look: 'citizen', color: '#9aa4b4', hpFix: 875000,  atk: 1.1, def: 0,   speed: 2.6, size: 0.47, noExp: true, peaceful: true, knight: true,
                  talk: ['꼴 보기 싫은.. 하층민들', '우리 성에 요즘 1차원 찌끄레기들이 들어왔어..', '나도 열심히 해서 꼭 단장이 될거라고!'], drops: [['마나석', 50, 1, 1]] },
  darkLeader:   { name: '다크 기사단장', look: 'darkKnight', color: '#1c1a26', glow: '#b02aff', hpFix: 1250000, atk: 1.9, def: 0, speed: 2.6, size: 1.0, boss: true, exp: 16, leader: true,
                  skills: ['iljeom', 'heavySwing'], // 위키 패턴: 일점 집중(앞으로 찌름, 대쉬로 피함) · 강하게 휘두르기(앞을 크게 벰, 뒤로 가거나 대쉬로 피함)
                  talk: ['1차원 하층민들.. 역겹군...', '1차원 하층민!.. 너가 날 이길수 있을거라 생각하나?', '감히 누가 내게 대적하는가'],
                  drops: [['마나석', 100, 1, 1], ['어둠', 5, 1, 1]], wdrops: [['다크파이어', 1.5]] },
  darkKnight:   { name: '다크 기사',    look: 'darkKnight', color: '#24222e', glow: '#7a2ad0', hpFix: 75000,   atk: 1.3, def: 1.2, speed: 2.6, size: 0.55,
                  drops: [['마나석', 100, 1, 1], ['어둠', 5, 1, 1]], wdrops: [['다크파이어', 0.5]] },
  fairy:        { name: '페어리',       look: 'fairy',       color: '#9ff0ff', hpFix: 250000,  atk: 1.2, def: 0,   speed: 3.2, size: 0.45,
                  drops: [['마나석', 50, 1, 1]] },
  krampus:      { name: '크람푸스',     look: 'krampus',     color: '#3a2a22', glow: '#ff3a3a', hpFix: 3500000, atk: 2.0, def: 0,   speed: 2.8, size: 1.0, boss: true, exp: 18, skills: ['krampusBox'],
                  drops: [['저주', 100, 2, 5], ['저주 받은 영혼', 5, 1, 1], ['저주 핵', 1, 1, 1], ['오래된 저주 껍데기', 0.5, 1, 1]] },
  undeadSoul:   { name: '언데드 영혼체', look: 'undeadSoul', color: '#a8b8ff', hpFix: 500000,  atk: 1.3, def: 0,   speed: 2.4, size: 0.5, ranged: true, shot: { color: '#ff2a3a' }, // 영상: 멀리서 빨간 구슬을 쏨
                  drops: [['저주', 100, 1, 2]] },
  hallucination:{ name: '더 할루시네이션', look: 'hallucination', color: '#4a2a6a', glow: '#ffd24a', hpFix: 5000000, atk: 2.2, def: 1.4, speed: 2.8, size: 1.05, boss: true, exp: 20,
                  skills: ['groundCrasher', 'pullSpin'], // 위키 「스킬」: 그라운드 크래셔(세 갈래로 갈라짐) · 끌어당기기 + 회전참수 콤보
                  talk: ['하층민녀석들이 용케 왕정에 발을 들이다니..', '보기만 해도 역겨움이 치솟는군...', '곧 있으면.. 나도 그 경지에 닿을수 있단 말이다!'],
                  drops: [['조화석', 100, 1, 3], ['마력 정수', 60, 1, 3], ['악령', 5, 1, 1]], wdrops: [['천멸추', 0.5]] },
  royalGuard:   { name: '왕의 호위무사', look: 'royalGuard', color: '#c8a040', hpFix: 500000,  atk: 1.5, def: 1.3, speed: 2.6, size: 0.55,
                  drops: [['조화석', 100, 1, 2], ['마력 정수', 60, 1, 2], ['악령', 5, 1, 1]], wdrops: [['천멸추', 0.05]] },
  paradiseMusa: { skills: ['musaBox'], xp: 1000000, name: '파라다이스 무사', look: 'paradiseMusa', color: '#f2c6d8', hpFix: 1500000, atk: 1.6, def: 0, speed: 3.0, size: 0.55,
                  talk: ['강함만이 살길!', '파라다이스에 들어왔으면 싸워라!', '나도 언젠가 수장이 되길.'],
                  drops: [['벚꽃', 100, 1, 3], ['청화', 1.25, 1, 1]] },
  // 청악관 (위키: 일명 파수, 체력 15M, 방어력 없음. 공격 방법은 위키에 없어서 기본 공격만)
  paradiseChief:{ skills: ['chiefSeq'], name: '파라다이스 수장', look: 'paradiseMusa', color: '#c8446a', hpFix: 15000000, atk: 2.3, def: 0, speed: 3.0, size: 1.0, boss: true, exp: 20, chief: true,
                  talk: ['내 상대는 될까 너가?', '내 인정을 받고싶다면 더 열심히 해야할거다!', '오랜만에 재밌는 상대군..'],
                  drops: [['조화석', 100, 1, 3], ['벚꽃', 100, 2, 5], ['청화', 5, 1, 1], ['파라다이스 수장의 인정', 1.25, 1, 1], ['수장의 일기', 0.1, 1, 1]] },
  // 정적의 낙원 (영상: 체력 49.99B, "표기만 50B지 약합니다", 잡으면 공헌도 1 + 파라다이스 수장의 인정 1)
  //   공격 (영상): 넓은 빨간 네모를 깔고 그 안을 칼로 휘저음 · 좁고 긴 빨간 줄을 깔고 그 줄 따라 돌진
  firstChief:   { name: '최초의 파라다이스 수장', look: 'paradiseMusa', color: '#f0e8ff', glow: '#ff5a8a', hpFix: 49990000000, atk: 2.3, def: 0, speed: 3.0, size: 1.05, boss: true, exp: 40, chief: true,
                  skills: ['chiefBox', 'chiefRush'],
                  drops: [['공헌도', 100, 1, 1], ['파라다이스 수장의 인정', 100, 1, 1]] },
  // 눈보라 계곡터 · 감시요새 · 무너진 폐허 (위키 체력·드랍·대사. 공격 방법은 위키에 없어서 기본 공격만)
  frostWolf:    { skills: ['wolfDash'], name: '서리 늑대', look: 'frostWolf', color: '#dfeaf4', hpFix: 3000000, atk: 1.7, def: 0, speed: 3.4, size: 0.6,
                  drops: [['털가죽', 100, 1, 3], ['늑대 이빨', 10, 1, 1], ['프로스티 정수', 1, 1, 1]] },
  arcana:       { skills: ['stripShot'], name: '아르카나', look: 'arcana', color: '#6ab8ff', hpFix: 30000000, atk: 2.4, def: 0, speed: 3.0, size: 1.0, boss: true, exp: 22,
                  talk: ['나 아르카나, 내 이름은 들어봤겠지?', '마나코어까지 통째로 꿰뚫어주지', '내 활을 맞고도 살아있는 자는 본적없어'],
                  drops: [['조화석', 100, 1, 3], ['마력 정수', 100, 1, 3], ['프로스티 정수', 10, 1, 1], ['빙하', 2.65, 1, 1], ['부서진 빙활', 1.25, 1, 1]] },
  frozenBlood:  { skills: ['stripShot', 'frontBox'], name: '얼어붙은 핏빛', look: 'frozenBlood', color: '#b01a2a', glow: '#8ae8ff', hpFix: 51000000, atk: 2.5, def: 1.4, speed: 2.8, size: 1.05, boss: true, exp: 24,
                  talk: ['여왕님은 현재 폐관 수련중 이시다. 어서 가라!', '이곳은 여왕이 있는곳이다!', '여왕님은 엄청난 재능을 소유중이지.. 하지만 너도 재능으론 만만치 않아보이는군'],
                  drops: [['조화석', 100, 1, 3], ['프로스티 정수', 20, 1, 1], ['빙하', 3.25, 1, 1], ['한철', 1, 1, 1]] },
  // ---------- 절벽 광산 (위키): 광석은 움직이지도 때리지도 않음. 곡괭이로 캠 ----------
  manaOre:      { name: '마나 광물', look: 'ore', color: '#4aa8ff', hpFix: 750000, atk: 0, def: 0, speed: 0, size: 0.7, still: true, ore: true, noExp: true,
                  drops: [['마나석', 100, 1, 3], ['순수한 마나석', 1, 1, 1]] },
  pureManaOre:  { name: '순수한 마나 광물', look: 'ore', color: '#9ae8ff', hpFix: 3500000, atk: 0, def: 0, speed: 0, size: 0.8, still: true, ore: true, noExp: true,
                  drops: [['마나석', 100, 1, 3], ['마력 정수', 50, 1, 1], ['순수한 마력 정수', 1, 1, 1]] },
  dragonOre:    { name: '용력석', look: 'ore', color: '#e04a3a', hpFix: 250000000, atk: 0, def: 0, speed: 0, size: 1.1, still: true, ore: true, noExp: true,
                  drops: [['마나석', 100, 1, 3], ['마력 정수', 100, 1, 3], ['용력석', 1, 1, 1], ['용정', 0.1, 1, 1]] },
  // ---------- 아틀란티스 (위키) ----------
  blueClam:     { name: '파랑 해저 조개', look: 'clam', color: '#3a7ae0', hpFix: 10000000, atk: 1.8, def: 1.4, speed: 0.8, size: 0.6,
                  drops: [['파랑 껍질', 100, 1, 3], ['조화석', 50, 1, 1], ['찬란한 조개 껍질', 0.9, 1, 1], ['1관문 열쇠', 0.75, 1, 1]] },
  pinkClam:     { name: '분홍 해저 조개', look: 'clam', color: '#f08ab8', hpFix: 10000000, atk: 1.8, def: 1.4, speed: 0.8, size: 0.6,
                  drops: [['분홍 껍질', 100, 1, 3], ['조화석', 50, 1, 1], ['찬란한 조개 껍질', 0.9, 1, 1], ['1관문 열쇠', 0.75, 1, 1]] },
  owen:         { skills: ['owenMarks', 'owenClaw'], name: '해저 감시자 - 오웬', look: 'owen', color: '#2ad0c8', hpFix: 75000000, atk: 2.6, def: 0, speed: 2.6, size: 1.1, boss: true, exp: 26,
                  drops: [['심연 티끌', 25, 1, 1], ['바닷물', 5, 1, 1], ['1관문 열쇠', 5, 1, 1], ['마력 핵', 0.3, 1, 1], ['심연의 정수', 0.04, 1, 1]] },
  brachion:     { skills: ['spikeLine', 'bigShock'], name: '브라키온', look: 'crab', color: '#c83a2a', hpFix: 125000000, atk: 2.7, def: 1.4, speed: 2.2, size: 1.4, boss: true, exp: 28,
                  drops: [['조화석', 100, 1, 3], ['붉은 갑각', 20, 1, 1], ['바닷물', 15, 1, 1], ['2관문 열쇠', 5, 1, 1], ['1관문 열쇠', 2.5, 1, 1], ['브라키온의 파손된 집게', 1.25, 1, 1], ['마력 핵', 0.4, 1, 1]] },
  scala:        { skills: ['scalaCross', 'scalaChain'], name: '해양의 수호신 - 스칼라', look: 'seaGod', color: '#1a6ab0', hpFix: 350000000, atk: 2.8, def: 1.4, speed: 2.6, size: 1.3, boss: true, exp: 30,
                  drops: [['조화석', 100, 1, 3], ['바닷물', 12.5, 1, 1], ['심연 티끌', 10, 1, 1], ['3관문 열쇠', 5, 1, 1], ['2관문 열쇠', 2.5, 1, 1], ['오웬의 집합체', 1.25, 1, 1], ['마력 핵', 0.5, 1, 1]] },
  poseidon:     { skills: ['waterPillars', 'tridentThrust'], name: '[심연의 주인] 포세이돈', look: 'seaGod', color: '#0e3a7a', glow: '#ffd24a', hpFix: 600000000, atk: 3.0, def: 1.4, speed: 2.6, size: 1.5, boss: true, exp: 32, king: true,
                  drops: [['조화석', 100, 1, 3], ['공간 티끌', 20, 1, 1], ['바닷물', 10, 1, 1], ['심연의 정수', 1.25, 1, 1], ['3관문 열쇠', 1, 1, 1], ['마력 핵', 0.75, 1, 1]] },
  abyssCrystal: { name: '심연 결정', look: 'ore', color: '#3a2a8a', hpFix: 230500000, atk: 0, def: 1.4, speed: 0, size: 0.9, still: true, ore: true, noExp: true,
                  drops: [['조화석', 100, 1, 3], ['심연 티끌', 20, 1, 1], ['심연석', 0.5, 1, 1]] },
  abyssCore:    { name: '어비스 코어', look: 'ore', color: '#1a1a5a', glow: '#6a4aff', hpFix: 600000000, atk: 0, def: 1.4, speed: 0, size: 1.1, still: true, ore: true, noExp: true,
                  drops: [['조화석', 100, 1, 3], ['심연 티끌', 25, 1, 1], ['심연석', 1, 1, 1]] },
  abyssHeart:   { name: '심연의 심장', look: 'ore', color: '#5a0a3a', glow: '#ff3a8a', hpFix: 1020000000, atk: 0, def: 1.4, speed: 0, size: 1.3, still: true, ore: true, noExp: true,
                  drops: [['조화석', 100, 1, 3], ['심연 티끌', 22.5, 1, 1], ['심연석', 1.25, 1, 1], ['심연의 정수', 0.065, 1, 1]] },
  // ---------- 월드 보스 (위키): 2시간마다 루나아크 회관. 방어력 「메탈」 = 한 번 때리면 1씩 ----------
  voidRover:    { name: '[공허의 방랑자] 보이드로버', look: 'voidWalker', color: '#2a1a4a', glow: '#9a5aff', hpFix: 333, atk: 2.6, def: 0, speed: 2.4, size: 1.3, boss: true, metal: true, exp: 20,
                  skills: ['voidBolt', 'voidSweep', 'voidRift'], // 낙뢰(내 자리와 둘레에 벼락) · 공허 휘두르기 · 공허 균열(둘레 고리 폭발)
                  drops: [['마나석', 100, 1, 3], ['알 수 없는 지도', 50, 1, 1], ['1관문 열쇠', 5, 1, 1], ['2관문 열쇠', 1, 1, 1], ['회월핵', 0.45, 1, 1], ['3관문 열쇠', 0.1, 1, 1], ['마력 핵', 0.1, 1, 1]] },
  voidRunner:   { name: '[공허의 추방자] 보이드러너', look: 'voidWalker', color: '#4a0a1a', glow: '#ff3a5a', hpFix: 999, atk: 2.8, def: 0, speed: 2.8, size: 1.4, boss: true, metal: true, exp: 24,
                  skills: ['voidBolt', 'voidSpear', 'voidBlink', 'voidSweep'], // 낙뢰 · 뇌창(낙뢰 + 거대한 창 + 회전 참격) · 순간이동 내려찍기 · 공허 휘두르기
                  drops: [['알 수 없는 지도', 100, 1, 1], ['화염구', 100, 1, 1], ['조화석', 100, 1, 3], ['공간 티끌', 100, 1, 1], ['마력 핵', 10, 1, 1], ['회월핵', 1.5, 1, 1], ['공허의 보물상자', 1, 1, 1]] },
  // ---------- 망각화 (위키) ----------
  hardWall: { name: '단단한 벽', look: 'redWall', color: '#c0141e', hpFix: 25000000, atk: 0, def: 0, speed: 0, size: 0.9, still: true, boss: true, noExp: true, heading: 0, drops: [] }, // 위키: 체력 25M, 떨구는 것 없음
  unknownFloor: { name: '알 수 없는 바닥', look: 'floorSlab', color: '#3a2a4a', glow: '#9a5aff', hpFix: 750000000, atk: 0, def: 0, speed: 0, size: 1.6, still: true, boss: true, noExp: true, drops: [] },
  memoryShard:  { name: '망각된 기억 조각', look: 'shard', color: '#c8b8ff', hpFix: 1, atk: 0, def: 0, speed: 0, size: 0.5, still: true, immortal: true, noExp: true, drops: [] },
  someoneBook:  { name: '누군가 적은 책', look: 'book', color: '#8a6a4a', hpFix: 1, atk: 0, def: 0, speed: 0, size: 0.5, still: true, immortal: true, noExp: true, drops: [] },
  manaTracker:  { name: '마나추적구', look: 'orb', color: '#4ad0ff', hpFix: 300000, atk: 2.9, def: 0, speed: 3.0, size: 0.5, drops: [['마나석', 20, 1, 1]] },
  sealChain:    { name: '마력봉인사슬', look: 'chain', color: '#8a8aa0', hpFix: 3000000, atk: 2.9, def: 0, speed: 1.6, size: 0.7, drops: [] },
  diamondShape: { name: '◇의 형상', look: 'diamond', color: '#e8e0ff', glow: '#b08aff', hpFix: 180000000, atk: 3.0, def: 0, speed: 2.2, size: 1.0, skillLock: 6, drops: [] },
  parasite:     { name: '기생충', look: 'bat', color: '#3a2a3a', glow: '#a0ff6a', hp: 1, atk: 1.0, def: 0, speed: 3.2, size: 0.4, noExp: true, playerHp: true }, // 위키: 메이헴의 감염 3스택이면 플레이어 자리에 나옴, 체력은 플레이어 체력 비례
  mayhem:       { skills: ['infect'], name: '[문지기] 메이헴', look: 'mayhem', color: '#4a6a2a', glow: '#9aff4a', hpFix: 505000000, atk: 3.1, def: 1.4, speed: 2.4, size: 1.4, boss: true, exp: 30,
                  drops: [['역병', 100, 1, 3], ['맹독', 100, 1, 3], ['공간 티끌', 100, 1, 3], ['돌', 100, 1, 3], ['망각석', 100, 1, 3]] },
  kaldrak:      { skills: ['kaldrakSlam', 'kaldrakClaw'], skills2: ['kaldrakSlam', 'kaldrakClaw', 'kaldrakDomain'], name: '[망각화 파수꾼] 칼드라크', look: 'kaldrak', color: '#2a2a3a', glow: '#ff4a6a', hpFix: 650000000, atk: 3.1, def: 1.4, speed: 3.0, size: 1.5, boss: true, exp: 32,
                  coreSuppress: true, dodge: [3, 5], phase2: 0.6,
                  drops: [['망각석', 100, 1, 3], ['공간 티끌', 100, 1, 3], ['칼드라크의 안구', 100, 1, 1], ['칼드라크의 보물상자', 100, 1, 1], ['마력 핵', 2, 1, 1], ['칼드라크의 손톱', 1, 1, 1]] },
  oblivionGuard:{ skills: ['floorTiles'], name: '망각화 수호자', look: 'oblivionGuard', color: '#1a1030', glow: '#c06aff', hpFix: 955000000, atk: 3.2, def: 1.4, speed: 2.4, size: 1.8, boss: true, exp: 36, coreSuppress: true,
                  drops: [['망각석', 100, 1, 3], ['정련된 망각석', 100, 1, 3], ['공간 티끌', 100, 1, 3], ['천상의 신체 가루', 100, 1, 3], ['마력 핵', 3, 1, 1], ['천상의 신체 조각', 1, 1, 1], ['기억의 파편', 1, 1, 1], ['망각손의 파편', 0.5, 1, 1]] },
  oblivionGolem:{ name: '망각화 골렘', look: 'golem', color: '#2a1a3a', hpFix: 125000000, atk: 3.0, def: 0, speed: 1.6, size: 1.0,
                  drops: [['망각석', 100, 1, 3], ['공간 티끌', 100, 1, 3], ['천상의 신체 가루', 100, 1, 3], ['골렘 코어', 25, 1, 1], ['천상의 신체 조각', 0.01, 1, 1]] },
  oblivionSpirit:{ name: '망각화 정령', look: 'spirit', color: '#b08aff', hpFix: 205000000, atk: 3.0, def: 0, speed: 2.0, size: 0.7, healAura: true,
                  drops: [['망각석', 50, 1, 1]] },
  ancientStatue:{ name: '잊혀진 고대 거석상', look: 'statue', color: '#6a6a7a', hpFix: 15000000000, atk: 0, def: 1.4, speed: 0, size: 2.2, still: true, ore: true, backMul: 15, noExp: true,
                  drops: [['망각석', 100, 1, 3], ['정련된 망각석', 100, 1, 3], ['돌', 100, 1, 3], ['다이아몬드', 100, 1, 3]] },
  oblivionBismuth:{ name: '망각의 마나비스무트', look: 'ore', color: '#8a4aff', glow: '#ff8aff', hpFix: 1500000000, atk: 0, def: 0, speed: 0, size: 1.1, still: true, ore: true, noExp: true,
                  drops: [['망각석', 100, 1, 3], ['정련된 망각석', 10, 1, 1], ['망각 정수', 0.1, 1, 1]] },
  pureBismuth:  { name: '순수한 마나비스무트', look: 'ore', color: '#ffffff', glow: '#8ae8ff', hpFix: 1500000000, atk: 0, def: 0, speed: 0, size: 1.1, still: true, ore: true, noExp: true,
                  drops: [['정련된 망각석', 100, 1, 3], ['망각 정수', 1, 1, 1]] },
  unknownQ:     { name: '???', look: 'ore', color: '#101010', glow: '#ffffff', hpFix: 10000000000, atk: 0, def: 0, speed: 0, size: 1.3, still: true, ore: true, noExp: true,
                  drops: [['???정수', 100, 1, 1]] },
  // 사막 레이드 (영상, 혼자 했을 때 체력): 잡몹 → 케티아 → 대문 → 잡몹 → 아누비스 둘 → 세네르, 10분 안에
  // 바샤크 레이드 (영상 「신규 기억 레이드 가이드」: 혼자 기준 체력 250B, 체력 약 25%에서 2페이즈)
  // 기억 레이드 보스 체력: 위키 값(바샤크 2500억 등)은 10분 안에 못 깸 → 가장 센 장비로 몇 분이면 깨게 줄임 (사용자)
  bashak:       { name: '[마더고블린] 바샤크', look: 'bashak', color: '#3a8a3a', glow: '#7affc8', hpFix: 7000000000, atk: 2.4, def: 0, speed: 2.4, size: 1.2, boss: true, exp: 80,
                  skills: ['bashakScatter', 'bashakCross', 'bashakSlam'], skills2: ['bashakScatter', 'bashakPillars', 'bashakRush'] },
  ketia:        { name: '[사막 제국 문지기] 케티아', look: 'pharaoh', color: '#e08a3a', glow: '#b07aff', hpFix: 1500000000, atk: 2.4, def: 0, speed: 2.6, size: 1.0, boss: true, exp: 40 }, // 영상: 공격이 화면에 잘 안 보여서 기본 공격만
  // 겨울성 레이드: 얼어붙은 핏빛이 지키던 겨울 여왕. 1페이즈 얼음 줄·앞 네모·얼음 번개, 2페이즈(체력 절반)엔 얼음 고리·순간이동 내려찍기
  winterQueen:  { name: '[겨울성의 주인] 겨울 여왕', look: 'winterQueen', color: '#cfe8ff', glow: '#6ad8ff', hpFix: 5000000000, atk: 2.4, def: 0, speed: 2.6, size: 1.15, boss: true, exp: 60,
                  skills: ['stripShot', 'frontBox', 'iceShards'], skills2: ['stripShot', 'iceRing', 'iceShards', 'teleport'] },
  desertGate:   { name: '사막 제국의 대문', look: 'desertGate', color: '#b01a1a', hpFix: 1000000000, atk: 0, def: 0, speed: 0, size: 1.6, boss: true, exp: 20 },
  anubisRed:    { name: '붉은 악의의 아누비스', look: 'anubis', color: '#ff3a3a', hpFix: 1500000000, atk: 2.4, def: 0, speed: 2.4, size: 1.05, boss: true, exp: 40, skills: ['anubisFan', 'anubisStrip'] },
  anubisBlue:   { name: '푸른 침묵의 아누비스', look: 'anubis', color: '#3a8aff', hpFix: 1500000000, atk: 2.4, def: 0, speed: 2.4, size: 1.05, boss: true, exp: 40, skills: ['anubisFan', 'anubisStrip'] },
  sener:        { name: '[사막 제국의 황제] 세네르', look: 'sener', color: '#e8c050', glow: '#ffd24a', hpFix: 5000000000, atk: 2.6, def: 0, speed: 2.2, size: 1.25, boss: true, exp: 80,
                  skills: ['senerPyramid', 'senerSun', 'senerFan', 'senerMark'] },
  lavaAvatar:   { name: '용암의 화신', look: 'lavaGolem', color: '#5a221a', glow: '#ff5a1a', hp: 177, atk: 1.8, def: 0, speed: 1.6, size: 2.2, boss: true, exp: 30,
                  drops: [['돌', 100, 200, 500], ['철', 100, 100, 200], ['금', 100, 20, 50], ['다이아몬드', 100, 2, 4], ['마나석', 1, 1, 1]] },
};

// 검 공격력이 위키 숫자로 커진 만큼 몬스터 체력도 올림
export const MONSTER_HP_MUL = 2;

// 레벨에 따른 몬스터 기본 능력치
export function monsterStats(def, lv) {
  const hp = def.hpFix || (20 + 8 * lv + 0.5 * lv * lv) * def.hp * MONSTER_HP_MUL; // hpFix: 위키 체력 그대로 (2세계)
  const atk = (5 + 3 * lv + 0.04 * lv * lv) * def.atk;
  const df = 0; // 사용자: 몬스터 방어력은 전부 없음 (예전엔 레벨에 따라 붙여서 어떤 몹은 피해가 20%만 들어갔음)
  // 경험치 (원작): 몹마다 정해진 값 xp (도감 「드롭 EXP」·영상·위키에서 찾은 것).
  //  모르는 몹: 찾은 값들이 몹 체력 언저리라서 (고블린 40→20, 샌드 슬라임 250→150, 파라다이스 무사 1.5M→1M) 경험치 = 체력,
  //  보스는 체력 × 4.4 (타이탄 아머로드 체력 45K → 200K)
  const exp = def.noExp ? 0 : def.xp != null ? def.xp : Math.round(hp * (def.boss ? 4.4 : 1));
  const gold = Math.round((3 + lv * 2.5) * (def.boss ? 8 : 1));
  return { hp: Math.round(hp), atk, def: df, exp: Math.round(exp), gold };
}

export const RESPAWN = { normal: 8, boss: 15 }; // 보스: 죽은 때부터 15초 (사용자) // 다시 생기는 시간(초)

// 보스 기술
export const BOSS_SKILLS = {
  slam:  { cd: 6,  delay: 1.0, radius: 3.2, dmg: 2.0 },  // 땅 찍기 (빨간 원)
  shoot: { cd: 4.5, count: 5, spread: 0.9, speed: 7, dmg: 0.8 }, // 탄 발사
  dash:  { cd: 7,  delay: 0.6, dist: 7, dmg: 1.5 },      // 돌진
  throw: { cd: 3.5, speed: 9, dmg: 1.0 },                 // 돌 던지기 (갑옷 고블린)
  slamUp:{ cd: 7,  delay: 0.9, radius: 2.8, dmg: 1.8 },   // 내려찍기: 맞으면 1초 공중에 뜸 (위키 내려찍기)
  beam:  { cd: 6,  delay: 1.0, radius: 1.3, dmg: 2.2 },   // 파괴 광선 (인큐네이션): 하늘에서 원통 빛이 내리꽂힘, 조금 움직이면 피함
  light: { cd: 18, delay: 2.5, back: 0.3 },               // 광명: 뒤를 돌아보면 조금 아프고, 안 돌아보면 즉사
  iljeom:     { cd: 7, delay: 0.8, len: 8, width: 1.3, dmg: 2.4 },        // 다크 기사단장 일점 집중: 앞으로 길게 찌름 (대쉬로 피함)
  heavySwing: { cd: 6, delay: 0.9, range: 3.6, arc: 2.4, dmg: 2.0 },     // 다크 기사단장 강하게 휘두르기: 앞을 크게 벰 (뒤로 가거나 대쉬)
  groundCrasher: { cd: 7, delay: 1.0, len: 11, width: 1.6, spread: 0.5, dmg: 2.2 }, // 더 할루시네이션 그라운드 크래셔: 세 갈래로 갈라지는 땅 가름
  pullSpin:   { cd: 10, delay: 1.0, pull: 9, radius: 3.4, dmg: 2.6 },    // 더 할루시네이션 끌어당기기 + 회전참수
  magmaSpit: { cd: 3.5, delay: 0.8, radius: 1.6, dmg: 0.8, pool: 3 }, // 마그마 뱉기: 떨어진 자리에 3초 동안 화상 웅덩이
  ilseom: { cd: 8, n: 3, delay: 0.55, dist: 7, width: 1.2 }, // 일섬 3번 연달아: 맞으면 빈사 (체력 5%만 남음)
  bashakScatter: { cd: 6, delay: 1.1, n: 16, h: 1.2, spread: 8, dmg: 1.2 },          // 바샤크: 돌 흩뿌리기 (빨간 네모 여러 개에 돌이 떨어짐)
  bashakCross:   { cd: 9, delay: 1.2, len: 34, width: 3, dmg: 2.0 },                   // 바샤크: 십자 돌 기둥 소환 (보스 중심 빨간 십자 → 돌 기둥이 솟음)
  bashakPillars: { cd: 9, delay: 1.2, len: 34, width: 3, dmg: 2.0 },                   // 바샤크 2페이즈: 여러 기둥 (십자 두 개를 엇갈려)
  bashakSlam:    { cd: 7, delay: 0.9, r: 3.5, dmg: 2.4 },                              // 바샤크: 내 자리로 뛰어 내려찍기
  bashakRush:    { cd: 6, delay: 0.8, len: 18, width: 2.4, dmg: 2.2 },                 // 바샤크 2페이즈: 돌진하며 베기 (파란 긴 띠)
  anubisFan:   { cd: 5, delay: 0.8, n: 4, spread: 0.32, len: 13, width: 1.2, dmg: 1.6 },  // 아누비스: 나를 향해 부채꼴 빨간 줄 여러 개
  anubisStrip: { cd: 8, delay: 1.0, len: 34, width: 2.6, dmg: 2.0 },                  // 아누비스: 나를 지나 방을 가로지르는 넓고 긴 빨간 띠
  senerPyramid:{ cd: 8, delay: 1.2, n: 5, h: 2.5, band: 2.2, dmg: 2.2 },               // 세네르: 빨간 띠 X자 + 흰 피라미드 네모 (내 자리와 둘레)
  senerSun:    { cd: 13, beams: 6, dur: 3, spin: 0.7, len: 17, width: 1.0, tick: 0.3, dmg: 0.5 }, // 세네르: 몸에서 금빛 햇살 줄기가 돌며 휩쓸음
  senerFan:    { cd: 5, delay: 0.7, n: 3, spread: 0.3, len: 14, width: 1.2, dmg: 1.8 },  // 세네르: 나를 향해 빨간 줄 3개
  senerMark:   { cd: 11, follow: 3, delay: 0.6, r: 1.8, dmg: 2.5 },                    // 세네르: 발밑 금빛 원이 3초 따라오다 멈춘 뒤 내리꽂힘
  owenMarks:     { cd: 5, n: 3, gap: 0.5, delay: 0.7, r: 1.3, dmg: 1.2 },      // 오웬 (영상 「1관문부터 벽」 66~68초): 내 자리에 작은 빨간 원이 연달아 → 터짐
  owenClaw:      { cd: 4, delay: 0.6, range: 4.5, arc: 2.0, dmg: 1.8 },        // 오웬 (79초): 집게로 앞쪽을 크게 휘두름
  spikeLine:     { cd: 5, delay: 0.9, len: 18, width: 1.6, dmg: 1.8 },         // 브라키온 (294·313초): 나를 향해 바닥에 검붉은 가시가 줄지어 솟음
  bigShock:      { cd: 9, delay: 1.3, r: 9, dmg: 2.2 },                        // 브라키온 (293·328초): 자기 둘레 커다란 빨간 영역 → 충격파 (위키: 충격파 스킬 드롭)
  scalaCross:    { cd: 6, delay: 1.0, len: 30, width: 4, dmg: 2.0 },           // 스칼라 (공략 쇼츠 6~8초): 자기를 지나는 넓은 빨간 X자 줄
  scalaChain:    { cd: 10, delay: 0.6, len: 14, bind: 1.5, dmg: 1.0 },         // 스칼라 (쇼츠 17초): 닻 사슬을 던져 묶음 (위키: 「결박을 풀어야」)
  waterPillars:  { cd: 6, n: 5, spread: 4, delay: 1.0, r: 1.6, dmg: 1.6 },     // 포세이돈 (보스 솔로격파 쇼츠 14~16초): 내 둘레에서 물기둥이 솟음
  tridentThrust: { cd: 5, delay: 0.8, len: 14, width: 2.2, dmg: 2.0 },         // 포세이돈 (20초): 앞쪽 빨간 줄 → 삼지창 찌르기
  floorTiles:    { cd: 11, delay: 1.5, time: 1.5, tile: 4, beams: 10, br: 1.4, dmg: 1.4 }, // 망각화 수호자 (노데스 솔로 영상 37~47초): 바닥 전체가 빨간 타일 → 하늘에서 흰 빛줄기가 쏟아짐
  infect:        { stacks: 3 },                                               // 메이헴 (위키): 때릴 때마다 감염, 3번 쌓이면 내 자리에 기생충이 나옴
  chiefSeq: { cd: 2.6,                                         // 파라다이스 수장 (영상 속 채팅·자막: 「일섬 - 낙화참 - 일섬 - 연벚참」 무한 반복)
    ilseom: { delay: 0.8, len: 16, width: 3, dmg: 2.0 },        //  일섬: 넓은 빨간 줄 → 그 줄 따라 베고 지나감
    nakhwa: { delay: 0.8, r: 3.5, time: 1.2, tick: 0.15, dmg: 0.35 }, //  낙화참: 내 자리에 빨간 원 → 분홍 직선이 마구 교차하며 벰
    yeon:   { delay: 0.6, r: 4.5, n: 11, gap: 0.09, dmg: 0.3, push: 3 } }, //  연벚참: 자기 둘레 빨간 원 → 사방으로 분홍 곡선 베기 몰아침 → 마지막에 밀어냄
  kaldrakSlam:   { cd: 7, delay: 1.2, r: 7, dmg: 2.2 },   // 칼드라크 (패턴 공략 영상): 커다란 빨간 원 → 안에 있는 사람을 손바닥으로 「쾅」
  kaldrakClaw:   { cd: 3, delay: 0.5, range: 3.2, arc: 1.6, dmg: 1.6 }, // 칼드라크: 가까이서 손톱으로 긁기 (「겁나 아픕니다」)
  kaldrakDomain: { cd: 22, delay: 1.5, time: 3, tick: 0.25, dmg: 0.9 },   // 칼드라크 2페이즈 (회복 끝난 뒤): 영역전개 — 방 전체가 빨개지고 칼자국이 쏟아짐 (거의 밖에 있어도 맞음)
  stripShot:  { cd: 4, delay: 0.8, len: 16, width: 1.6, speed: 18, r: 0.8, dmg: 1.6 }, // 아르카나·얼어붙은 핏빛 (영상): 나를 향해 넓은 빨간 줄 → 그 줄 따라 큰 빨간 화살/검기가 날아옴
  frontBox:   { cd: 7, delay: 0.9, len: 10, width: 6, dmg: 2.0 },  // 얼어붙은 핏빛 (영상): 앞쪽에 커다란 빨간 네모 → 내려침
  sporeBox:   { cd: 4, delay: 0.7, size: 5, dmg: 1.5 },              // 포자링 (쇼츠 「2세계 사냥터 총정리」 6초): 자기 둘레 빨간 네모가 진해짐 → 그 안을 때림
  musaBox:    { cd: 4, delay: 0.7, size: 6, dmg: 1.6, ring: '#ff4ad0' }, // 파라다이스 무사 (같은 쇼츠 60~62초): 자기 둘레 빨간 네모 → 분홍 원 베기
  wolfDash:   { cd: 4, delay: 0.6, len: 9, width: 2.4, dmg: 1.6 },    // 서리 늑대 (쇼츠 「확률 검증 - 서리 늑대 편」): 앞에 넓은 빨간 네모 → 그 위로 돌진, 빨간 자국
  krampusBox: { cd: 5, grow: 1.0, size: 9, slash: 0.6, tick: 0.2, dmg: 0.7 }, // 크람푸스 (영상): 자기 둘레에 빨간 네모가 1초 동안 커짐 → 그 안을 초승달 칼날이 휘저음
  chiefBox:  { cd: 6, delay: 1.0, w: 9, h: 6, slash: 1.5, tick: 0.3, dmg: 0.6 },   // 최초의 파라다이스 수장: 넓은 빨간 네모 → 그 안을 1.5초 동안 베기
  chiefRush: { cd: 5, delay: 0.7, len: 14, width: 1.6, dmg: 2.0 },                 // 최초의 파라다이스 수장: 좁고 긴 빨간 줄 → 그 줄 따라 돌진
  bloodSlash: { cd: 11, delay: 0.7, range: 3.2, arc: 2.2, dmg: 1.6, rest: 2.2 }, // 선혈 슬래쉬 뒤 2.2초 가만히 섬
  multiSlash: { cd: 5, hits: 3, gap: 0.25, delay: 0.45, dmg: 0.6 },   // 연속 베기 3번 + 출혈
  teleport: { cd: 7, delay: 0.9, radius: 2.2, dmg: 1.6 },  // 타이탄: 내 자리로 순간이동해 내려침
  lightning: { cd: 6, delay: 1.0, radius: 1.5, n: 3, dmg: 1.3 }, // 타이탄: 번개 3개
  // 겨울 여왕 (겨울성 레이드)
  iceShards: { cd: 6, delay: 1.0, radius: 1.6, n: 5, spread: 3.5, dmg: 1.5 },   // 얼음 가시: 내 자리 + 둘레에 하늘색 원 → 바닥에서 얼음 가시 (냉기)
  iceRing:   { cd: 9, delay: 1.4, r0: 2.5, r1: 7, dmg: 2.0 },                    // 얼음 고리: 여왕 바로 옆은 안전, 둘레 넓은 고리가 얼어 터짐 (냉기)
  // 월드 보스 보이드로버 · 보이드러너
  voidBolt:  { cd: 5,   delay: 1.0, radius: 1.6, n: 5, spread: 3.2, dmg: 1.4 },          // 낙뢰: 내 자리 + 둘레에 보라 원 → 하늘에서 벼락 (스킬 「뇌제」 얻는 데 씀)
  voidSweep: { cd: 4,   delay: 0.7, range: 4.2, arc: 2.6, dmg: 1.6 },                    // 공허 휘두르기: 앞쪽 넓은 부채꼴
  voidRift:  { cd: 9,   delay: 1.4, r0: 2.5, r1: 6.5, dmg: 2.0 },                        // 공허 균열: 가까이는 안전, 둘레 고리가 터짐 (보스 품으로 파고들기)
  voidSpear: { cd: 9,   delay: 1.1, len: 16, width: 2.2, dmg: 2.2, spin: 10, spinR: 3.4, spinDmg: 0.25 }, // 뇌창: 낙뢰 → 긴 줄 따라 거대한 창 → 둘레 회전 참격 10번
  voidBlink: { cd: 7,   delay: 0.8, radius: 2.4, dmg: 1.8 },                             // 보이드러너: 내 자리로 순간이동해 내려찍기
};

// ---------------- 기술 42개 (위키 1세계) ----------------
// type: active(E·R·T 칸) / passive(패시브 2칸)
// mp: 쓰는 마나 ('half' = 남은 마나의 절반), cd: 대기 시간(초)
// from: 어느 기술에서 각성하는지, locked: 위키 조건이 2세계라 아직 못 얻음
export const SKILLS = {
  '샌드 스톰':        { type: 'active', icon: '🌪️', mp: 25, cd: 8,  desc: '5초 동안 빨라지고 주변 적에게 0.1초마다 피해', get: '샌드 슬라임 10%, 미라 20%' },
  '모래바람난류':     { type: 'active', icon: '🌀', mp: 50, cd: 8,  from: '샌드 스톰', desc: '6초 동안 더 빨라지고 주변에 60번 피해', get: '움직이면서 샌드 스톰을 쓰면 5%' },
  '사막의 돌풍':      { type: 'active', icon: '💨', mp: 50, cd: 8,  from: '샌드 스톰', desc: '주변에 50번 피해, 대쉬하며 때리면 더 때림', get: '대쉬하고 바로 샌드 스톰을 쓰면 10%' },
  '기자의 대결계':    { type: 'active', icon: '🔺', mp: 70, cd: 22, desc: '발밑에 네모 결계, 5초 뒤 피라미드가 솟아 700% 피해 + 저주, 안의 적에게 100% 10번', get: '고대 사막 몬스터를 때릴 때 0.003%' },
  '신성파쇄진':       { type: 'active', icon: '☀️', mp: 120, cd: 22, from: '기자의 대결계', w2cond: true, desc: '누군가의 기억에 의하여 정교하게 다듬어진 스킬. 날아올라 땅에 내려찍으며 1500%씩 5틱 공격 후 100%로 15틱 공격 (총 9000%)', get: '기자의 대결계를 장착한 상태로 사막 레이드에서 세네르 처치' },
  '마그마 그라운드':  { type: 'active', icon: '🌋', mp: 30, cd: 11, desc: '5초 동안 용암 바닥을 만들어 불태우고 0.5초마다 피해', get: '마그마 블래스터 3%, 용암 골렘 1.5%' },
  '내려찍기':         { type: 'active', icon: '🔨', mp: 25, cd: 8,  desc: '최대 체력 25% + 공격력 10% 피해, 적을 1초 띄움', get: '갑옷 고블린 15%' },
  '그라운드 크래셔':  { type: 'active', icon: '⛰️', mp: 25, cd: 8,  from: '내려찍기', w2cond: true, desc: '세 갈래로 갈라짐: 최대 체력 35% + 공격력 25%', get: '내려찍기를 장착한 상태로 더 할루시네이션의 그라운드 크래셔에 사망 (2세계)' },
  '파괴 결정':        { type: 'active', icon: '💥', mp: 80, cd: 16, desc: '결정을 붙이고 5초 뒤 폭발 (그동안 때린 횟수만큼, 최대 1500%)', get: '지하 동굴·심층 용암 호수 몬스터를 때릴 때 0.002%' },
  '창세의 반작용':    { type: 'active', icon: '♻️', mp: 80, cd: 16, from: '파괴 결정', w2cond: true, desc: '누군가의 기억에 의하여 정교하게 다듬어진 스킬. 5초동안 데미지를 축적하고 5초 뒤 결정이 폭발하여 데미지를 입힙니다 (축적된 데미지의 80%)', get: '파괴 결정을 장착한 상태로 바샤크 레이드에서 바샤크 처치' },
  '고블린의 격노':    { type: 'active', icon: '👺', mp: 100, cd: 60, desc: '큰 고블린 한 마리를 불러냄, 잡은 고블린 수만큼 크고 강해짐 (고블린의 분노 검을 들면 2배)', get: '고블린의 분노를 장착한 상태에서 고블린 1000마리 잡기' },
  '일섬':             { type: 'active', icon: '⚡', mp: 50, cd: 12, desc: '빠르게 돌진하며 베기 500% (30% 출혈)', get: '선혈의 사무라이 8%' },
  '멸섬':             { type: 'active', icon: '🌠', mp: 50, cd: 12, from: '일섬', desc: '빛의 속도로 돌진하며 베기 900%', get: '일섬 200번 쓰기' },
  '벚화섬':           { type: 'active', icon: '🌸', mp: 50, cd: 12, from: '멸섬', w2cond: true, desc: '베기 1250% (100% 출혈) + 표식 폭발 500%', get: '멸섬을 보유한 상태로 파라다이스 스폰 앞 NPC에게 말을 건 뒤, 파라다이스 수장의 인정을 소모 (2세계)' },
  '극광결':           { type: 'active', icon: '🌌', mp: 20, cd: 6,  from: '일섬', w2cond: true, desc: '돌진하며 즉시 일섬을 날립니다. 데미지 800% (30% 확률로 출혈)', get: '일섬을 끼고 최초의 파라다이스 수장 처치 (정적의 낙원)' },
  '자하신성다연절단섬': { type: 'active', icon: '🗡️', mp: 40, cd: 10, from: '일섬', w2cond: true, desc: '2초 동안 숨어서 주변을 50번 베기 (한 번 40%, 10% 출혈), 쓰는 동안 이동 속도 -6', get: '일섬이나 극광결을 끼고 최초의 파라다이스 수장 처치 시 낮은 확률 (정적의 낙원)' },
  '연속 베기':        { type: 'active', icon: '⚔️', mp: 30, cd: 7,  desc: '내 둘레를 빠르게 7번 베기 (번당 40%, 1% 출혈)', get: '무사 5%' },
  '사생결단 - 베기':  { type: 'active', icon: '🩸', mp: 50, cd: 7,  from: '연속 베기', desc: '5번 베기 (번당 95%, 10% 출혈)', get: '체력 5% 밑에서 연속 베기로 적 잡기' },
  '난사':             { type: 'active', icon: '🔪', mp: 30, cd: 7,  from: '연속 베기', desc: '내 둘레를 12번 베기, 총 540% (번당 45%)', get: '연속 베기 100번 쓰기' },
  '선혈 슬래쉬':      { type: 'active', icon: '🔴', mp: 35, cd: 9,  desc: '넓게 7번 베기 (번당 50%, 3% 출혈)', get: '선혈의 사무라이 8%' },
  '선혈참멸':         { type: 'active', icon: '🟥', mp: 35, cd: 9,  from: '선혈 슬래쉬', desc: '13번 베기, 총 650% (번당 50%, 5% 출혈)', get: '선혈 슬래쉬 200번 쓰기' },
  '연벚참':           { type: 'active', icon: '🏮', mp: 35, cd: 9,  from: '선혈참멸', w2cond: true, desc: '총 880% (번당 80%, 10% 출혈), 마지막 폭발로 밀어냄', get: '선혈참멸을 보유한 상태로 파라다이스 스폰 앞 NPC에게 말을 건 뒤, 파라다이스 수장의 인정을 소모 (2세계)' },
  '겨울성의 처형':    { type: 'active', icon: '🌬️', mp: 100, cd: 14, desc: '칼바람이 주변을 6번 휩쓸어 200%씩 총 1200%', get: '겨울성 몬스터를 때릴 때 0.01%' },
  '광명':             { type: 'active', icon: '💡', mp: 'half', cd: 5, desc: '남은 마나 절반을 써서 쓴 마나 × 5 피해', get: '파괴의 광선, 인큐네이션 2%' },
  '광천':             { type: 'active', icon: '🌞', mp: 'half', cd: 5, from: '광명', desc: '남은 마나 절반을 써서 쓴 마나 × 10 피해, 범위 넓음', get: '광명으로 마나 10만 쓰기' },
  '강타':             { type: 'active', icon: '👊', mp: 8,  cd: 6,  starter: true, desc: '앞의 적에게 250% 피해', get: '처음에 고르는 기초 기술' },
  '일격':             { type: 'active', icon: '🥊', mp: 15, cd: 6,  from: '강타', desc: '앞의 적 하나에게 큰 한 방 600%', get: '강타 300번 쓰기 (위키에 내용 없음, 기본값)' },
  '연격':             { type: 'active', icon: '🤜', mp: 15, cd: 6,  from: '강타', desc: '앞을 3번 연속 치기 (번당 150%)', get: '강타로 적 500마리 잡기 (위키에 내용 없음, 기본값)' },
  '해수':             { type: 'active', icon: '🌊', mp: 825, cd: 9, token: 3800, desc: '파도를 일으켜 앞으로 밀어냄, 850% + 침수 5초 (느려짐)', get: '보스 러시 상점에서 3800 토큰에 사기' },
  '투석':             { type: 'active', icon: '🪨', mp: 100, cd: 10, token: 2100, desc: '돌덩이를 뭉쳐 가까운 적에게 던짐 500% (자동 조준)', get: '보스 러시 상점에서 2100 토큰에 사기' },
  '재생':             { type: 'active', icon: '💚', mp: 30, cd: 10, starter: true, desc: '마나 30을 써서 체력 30% 회복', get: '처음에 고르는 기초 기술' },
  '연생':             { type: 'active', icon: '💞', mp: 0,  cd: 10, from: '재생', desc: '2초 동안 0.2초마다 마나를 1.2배 체력으로 바꿈, 그동안 느려짐', get: '재생으로 마나 5000 쓰기' },
  '상처접합':         { type: 'passive', icon: '🩹', desc: '1초마다 체력 3 회복', get: '슬라임 1%' },
  '경질화':           { type: 'passive', icon: '🪨', desc: '몸이 단단해짐 (방어력 15% 증가)', get: '동굴 골렘 0.1%, 용암 골렘 1%' },
  '초경질':           { type: 'passive', icon: '🗿', from: '경질화', desc: '방어력 스탯 +60, 출혈 안 받음', get: '경질화를 끼고 피해 10만 받기' },
  '화염':             { type: 'passive', icon: '🔥', desc: '때릴 때 불 피해 (마나 스탯 + 5)', get: '마그마 블래스터 1.4%' },
  '염화':             { type: 'passive', icon: '☄️', from: '화염', desc: '때리면 5초 동안 불태움 (1초마다 5 + 마나 스탯 × 3)', get: '화염을 끼고 용암동굴 레이드 클리어' },
  '냉염':             { type: 'passive', icon: '🌡️', from: '화염', desc: '불·얼음 피해 15번 (5 + 마나 스탯 × 1)', get: '화염과 냉기를 끼고 용암동굴 레이드 클리어하면 5%' },
  '냉기':             { type: 'passive', icon: '❄️', desc: '때릴 때 0.5% 확률로 동상 (적이 1.5초 얼어붙음)', get: '눈사람 0.8%' },
  '고무 피부':        { type: 'passive', icon: '🧤', desc: '화상 안 받음', get: '타이탄 아머로드 2%' },
  '절대 피부':        { type: 'passive', icon: '🛡️', from: '고무 피부', desc: '화상·동상 안 받음', get: '고무 피부를 끼고 동상에 걸리면 2%' },
  '알 수 없음':       { type: 'passive', icon: '❔', desc: '효과 없음', get: '겨울성의 수호신 3%' },
  '신비한 눈':        { type: 'passive', icon: '👁️', from: '알 수 없음', desc: '피라미드 안의 차원문을 쓸 수 있음', get: '알 수 없음을 끼고 피라미드 안에 있으면 1초마다 확률로 각성' },
  '명상':             { type: 'passive', icon: '🧘', starter: true, desc: '1초마다 마나 최대치의 3.5% 회복', get: '처음에 고르는 기초 기술' },
  '정좌':             { type: 'passive', icon: '🪷', from: '명상', desc: '1초마다 마나 3% 회복, 가만히 있으면 6%', get: '명상을 끼고 가만히 서서 마나 3000 회복 (위키: 불명)' },
  '관조':             { type: 'passive', icon: '🔮', from: '명상', desc: '마나 30% 밑이면 6%, 아니면 3% 더 회복', get: '명상을 끼고 마나 30% 밑으로 60초 있기' },
  // ---------- 2세계 (도감에만, 잠김) ----------
  '일점 집중':   { world: 2, type: 'active', icon: '🎯', mp: 200, cd: 5, desc: '공격을 한 점에 압축시켜 찌름, 500%', get: '다크 기사단장 ?%' },
  '일점 폭발':   { world: 2, type: 'active', icon: '💢', mp: '200 + 남은 마나 10%', mpBase: 200, mpPct: 0.1, cd: 5, from: '일점 집중', desc: '평타 500% + 남은 마나 10% × 25', get: '일점 집중으로 마나 1만 쓰기 (마나 1만 이상 필요)' },
  '회전참수':    { world: 2, type: 'active', icon: '🌀', mp: 250, cd: 7, desc: '평타 700%', get: '더 할루시네이션 0.7%' },
  '흡풍월참':    { world: 2, type: 'active', icon: '🌪️', mp: 250, cd: 7, from: '회전참수', desc: '주위 적을 당긴 뒤 회전 공격 1000% (1초 띄움)', get: '회전참수를 가진 채 더 할루시네이션의 끌어당기기 + 회참 콤보에 맞으면 10% (옆에서 회전참수를 써도 10%)' },
  '회천월극':    { world: 2, type: 'active', icon: '🌙', mp: 250, cd: 7, from: '흡풍월참', desc: '평타 2750%', get: '흡풍월참이 있는 상태에서 회월핵 쓰기' },
  '낙화참':      { world: 2, type: 'active', icon: '🌸', mp: 550, cd: 12, desc: '40% × 40번, 총 1600%', get: '파라다이스 수장 0.4%' },
  '낙화참 · 만개': { world: 2, type: 'active', icon: '💮', mp: 550, cd: 12, from: '낙화참', desc: '50% × 60번 + 낙인 555%, 총 3555%', get: '선혈의 사무라이의 일기 · 파라다이스 수장의 일기 · 사무라이의 성배 얻기, 낙화참 5000번, 선혈의 사무라이 999번 · 파라다이스 수장 999번 잡기, 벚꽃의 낙인에서 옛 수장의 기억 보기' },
  '아이스 픽':   { world: 2, type: 'active', icon: '🧊', mp: '남은 마나 3%', mpPct: 0.03, cd: 3, desc: '마나로 얼음을 만들어 쏨, 쓴 마나 × 15 (영상)', get: '아르카나 0.5%' },
  '아이스 붐':   { world: 2, type: 'active', icon: '❄️', mp: '남은 마나 5%', mpPct: 0.05, cd: 3, from: '아이스 픽', desc: '쓴 마나 × 15 + 폭발 쓴 마나 × 5', get: '마나 150K 이상인 상태로 아이스 픽 쓰기' },
  '빙추':        { world: 2, type: 'active', icon: '🔷', mp: '남은 마나 5%', mpPct: 0.05, cd: 3, from: '아이스 붐', desc: '쓴 마나 × 15 + 폭발 쓴 마나 × 5', get: '마나 1.5M 이상인 상태로 아이스 붐 쓰기' },
  '검기':        { world: 2, type: 'active', icon: '🗡️', mp: 1000, cd: 7, desc: '검기를 형성해 날림, 100% (영상)', get: '얼어붙은 핏빛 0.2%' },
  '혈참':        { world: 2, type: 'active', icon: '🩸', mp: 1000, cd: 7, from: '검기', desc: '평타 750%', get: '검기를 1000번 쓰고 모든 스탯을 공격에 찍기' },
  '극혈참':      { world: 2, type: 'active', icon: '🟥', mp: 1000, cd: 7, from: '혈참', desc: '1350% 한 방, 사거리 넓음', get: '혈참으로 몹 2500마리 잡기' },
  '공간참':      { world: 2, type: 'active', icon: '🌌', mp: 1000, cd: 7, from: '극혈참', desc: '공간을 휘어 적을 쫓는 검기 2500% (3차 각성)', get: '평타 10M 이상으로 공간 찢기를 쓴 곳에 극혈참 쓰기 (확률)' },
  '충격파':      { world: 2, type: 'active', icon: '💥', mp: 750, cd: 8, desc: '앞으로 충격파 3000% (영상 측정)', get: '브라키온 (확률)' },
  '파동':        { world: 2, type: 'active', icon: '〰️', mp: 750, cd: 8, from: '충격파', desc: '앞으로 3번: 600%, 1200%, 1800%', get: '충격파 1000번 쓴 뒤 마나 250k 이상에서 충격파 쓰기' },
  '포쇄결박':    { world: 2, type: 'active', icon: '⛓️', mp: 500, cd: 8.5, desc: '사슬로 5번 끌어당기기 (번당 100%) 뒤 기절, 마지막 500% (보스에게는 못 씀)', get: '해양의 수호신 - 스칼라 0.5%' },
  '감천쇄묘':    { world: 2, type: 'active', icon: '⚓', mp: 500, cd: 8.5, from: '포쇄결박', desc: '닻 1600% + 번당 200% (보스 100%), 사슬이 안 끊김', get: '포쇄결박 1250번 쓴 뒤 스칼라 7% 딜 + 스칼라 사슬 5번 연속 풀기' },
  '급류':        { world: 2, type: 'active', icon: '🌊', mp: 1250, cd: 12, desc: '평타 350%', get: '[심연의 주인] 포세이돈 0.1%' },
  '천수창':      { world: 2, type: 'active', icon: '🔱', mp: 1250, cd: 12, from: '급류', desc: '창 700% + 번당 200%', get: '급류로 한 번에 10마리 이상 잡기' },
  '피어라이즈':  { world: 2, type: 'active', icon: '💦', mp: 1250, cd: 12, from: '천수창', desc: '창 999% + 번당 350%, 물기둥이 적을 쫓아감', get: '천수창 창 피해로 포세이돈 막타 치기' },
  '낙뢰':        { world: 2, type: 'active', icon: '⚡', mp: 999, cd: 9, desc: '1325%', get: '[공허의 방랑자] 보이드로버 / [공허의 추방자] 보이드러너 (확률)' },
  '뇌제':        { world: 2, type: 'active', icon: '🌩️', mp: 999, cd: 9, from: '낙뢰', desc: '평타 955%, 755%, 555% 차례로', get: '낙뢰 1500번 쓴 뒤 보이드로버에게 낙뢰를 맞히고, 보이드로버의 낙뢰에 맞기' },
  '스트라이크':  { world: 2, type: 'active', icon: '✴️', mp: 999, cd: 9, from: '뇌제', desc: '가운데 벼락 1625% + X자 벼락 500·600·700%, 스킬 저항 1/5 감소', get: '뇌제를 가진 채 보이드로버에게 맞다가 각성 문구가 뜨면, 그 보이드로버가 죽기 전 뇌제로 50마리 잡기' },
  '공간 찢기':   { world: 2, locked: true, type: 'active', icon: '🕳️', desc: '피해 10m 이상이면 공간 티끌을 줌', get: '위키에 내용 없음' },
  '할퀴기':      { world: 2, type: 'passive', icon: '🐾', mp: 300, cd: 0.6, desc: '기본 공격이 할퀴기로 바뀜, 벨수록 빨라짐 (40% × 2 ~ 60% × 2)', get: '칼드라크 0.3%' },
  '마나클로':    { world: 2, type: 'passive', icon: '💠', mp: '300 ~ 1500', cd: 0.6, from: '할퀴기', desc: '더 강한 손톱 (80% × 2 ~ 120% × 2)', get: '마력핵 10개, 공간 티끌 5000개를 가진 채 할퀴기로 때리면 (확률)' },
  '맹습':        { world: 2, type: 'active', icon: '🐺', mp: 1500, cd: 11, desc: '마나 손톱으로 돌진하며 긁기 3000% (방어력 관통)', get: '◇의 발걸음을 쓰면서 할퀴기 또는 마나클로로 때리면 (확률)' },
  '◇의 발걸음': { world: 2, type: 'active', icon: '◇', mp: 1000, cd: 9, desc: '속도 +120, 지나간 자리에 낙인 → 폭발 (낙인당 400%, 총 4000%)', get: '◇의 형상 25%' },
  '익스큐션':    { world: 2, locked: true, type: 'active', icon: '⚖️', mp: 5000, cd: 20, desc: '4500%', get: '망각의 집행자를 장착하면 4번째 스킬 칸(F)에 저절로 생김' },
  '사예':        { world: 2, type: 'active', icon: '🪶', mp: 1000, cd: 8, desc: '앞을 3번 베기 500%씩 (총 1500%), 점프 중에 쓰면 2000%', get: '메이햄 0.5%' },
  '마나 결합':   { world: 2, type: 'active', icon: '🔋', mp: 0, cd: 1, desc: '3초 뒤 모든 마나를 코어에 저장, 100M 모이면 마력 핵 1개', get: '망각화 수호자 1%' },
  '마나 정련':   { world: 2, type: 'active', icon: '⚗️', mp: 0, cd: 1, from: '마나 결합', desc: '70m당 마력핵 1~2개', get: '마나 결합으로 마력핵 50개 결합' },
  '뇌창':        { world: 2, type: 'active', icon: '🔱', mp: 3500, cd: 12, desc: '낙뢰 500% + 거대한 창 2000% + 회전 참격 200% × 10', get: '[공허의 추방자] 보이드러너 0.2%' },
  '채굴의 정석': { world: 2, type: 'passive', icon: '⛏️', desc: '광석에 가하는 피해량 +50% (영상)', get: '절벽 광산 채광의 고수에게 마나석 500개 + 마력 정수 100개로 사기 (영상) · 숨겨진 공간 (루나아크, 위키)' },
  // ---------- 이벤트 (도감에만, 잠김) ----------
  '선물 상자':   { world: 'event', locked: true, type: 'active', icon: '🎁', mp: '마나 25%', cd: 10, desc: '쓴 마나 × 25', get: '크리스마스 이벤트 상점' },
  '빙성낙하':    { world: 'event', locked: true, type: 'active', icon: '🌨️', mp: 1000, cd: 8, desc: '피해 1 + 3초 빙결', get: '크리스마스 이벤트 상점' },
  '설빙참':      { world: 'event', locked: true, type: 'active', icon: '🎄', mp: 100, cd: 6, desc: '800% + 1초 빙결', get: '크리스마스 이벤트 상점' },
  '수박베기':    { world: 'event', locked: true, type: 'active', icon: '🍉', mp: 150, cd: 8, desc: '수박 조각 6개가 적 6마리에게 200%씩 (침수 5초)', get: '여름 이벤트 상점 (아이스크림 3000)' },
  '하나비':      { world: 'event', locked: true, type: 'active', icon: '🎆', mp: 200, cd: 10, desc: '폭죽 불티 6개 300%씩 + 화염 (초당 30% × 10초)', get: '여름 이벤트 상점 (아이스크림 4999)' },
  '비치볼':      { world: 'event', locked: true, type: 'active', icon: '🏐', mp: 180, cd: 11, desc: '비치볼이 적 사이를 10번 튕기며 230%씩', get: '여름 이벤트 상점 (아이스크림 6767)' },
};
export const STARTER_SKILLS = ['강타', '재생', '명상'];

// 몬스터를 잡을 때 기술을 얻는 확률 (%)
export const SKILL_KILL_DROPS = {
  slime: [['상처접합', 1]],
  goblinChief: [['내려찍기', 15]],
  golem: [['경질화', 0.1]],
  mummy: [['샌드 스톰', 20]],
  scorpion: [['샌드 스톰', 10]],
  lavaGolem: [['마그마 그라운드', 1.5], ['경질화', 1]],
  magmaBlaster: [['마그마 그라운드', 3], ['화염', 1.4]],
  musa: [['연속 베기', 5]],
  samurai: [['일섬', 8], ['선혈 슬래쉬', 8]],
  // 2세계 (확률이 위키에 없는 것은 짐작: 일점 집중·충격파·낙뢰 1%)
  darkLeader: [['일점 집중', 1]],
  hallucination: [['회전참수', 0.7]],
  paradiseChief: [['낙화참', 0.4]],
  arcana: [['아이스 픽', 0.5]],
  frozenBlood: [['검기', 0.2]],
  brachion: [['충격파', 1]],
  scala: [['포쇄결박', 0.5]],
  poseidon: [['급류', 0.1]],
  voidRover: [['낙뢰', 1]],
  voidRunner: [['낙뢰', 1], ['뇌창', 0.2]],
  kaldrak: [['할퀴기', 0.3]],
  diamondShape: [['◇의 발걸음', 25]],
  mayhem: [['사예', 0.5]],
  oblivionGuard: [['마나 결합', 1]],
  snowman: [['냉기', 0.8]],
  gate1: [['고무 피부', 2]],
  gate2: [['광명', 2]],
  gate3: [['알 수 없음', 3]],
};
// 몬스터를 때릴 때 기술을 얻는 확률 (%)
export const SKILL_HIT_DROPS = [
  { skill: '기자의 대결계', chance: 0.003, mons: ['mummy', 'scorpion', 'pyramidGuard'] },
  { skill: '파괴 결정',     chance: 0.002, mons: ['golem', 'lavaGolem', 'magmaBlaster'] },
  { skill: '겨울성의 처형', chance: 0.01,  mons: ['snowman', 'yeti', 'gate1', 'gate2', 'gate3'] },
];
