// 1세계: 사냥터 11곳이 순간이동 없이 하나로 이어진 큰 세계
// 사냥터마다 따로 모양을 만든 뒤(옛 방식 그대로), 큰 세계의 정해진 자리에 찍고, 사이를 길·계단·경사 굴로 이어요.
// 칸마다 높이가 있어요: 땅 높이(hgt), 벽·절벽 꼭대기(top), 땅 밑 천장(roofB 아래면 ~ roofT 윗면)
//
// 배치 (사용자가 정해 줌, 위가 "앞")
//              ┌ 피라미드 ┐
//   겨울성 ─ 빙하의 일각지대 ─ 파라밤 빙하 ─ 고대 사막 ─ 메이플 월드 ─ 무사관
//                                          │
//                     지하 동굴 ◀─경사 굴─ 고블린 마을 (가운데 구멍)
//                         │                │
//                    심층 용암 호수        루나마을
//                         │
//                       나락화
import { MONSTERS } from './data.js';

// LIQUID: 물·용암처럼 못 들어가는 납작한 바닥
export const T = { FLOOR: 0, WALL: 1, BLOCK: 2, GATE: 3, EXIT: 4, LIQUID: 5 };
// 바닥 칠하기 (m.paint): 길·돌판·물·용암 등
export const P = { NONE: 0, DIRT: 1, STONE: 2, LAVA: 3, WATER: 4, LILY: 5, PLANK: 6, RED: 7, ICEWATER: 8, SNOWPATH: 9, ABYSS: 10, BRICK: 11, SAND: 12 };

// zones: 일반 몬스터 구역 (x·y는 사냥터 안 0~1 비율), axis: 레벨이 높아지는 쪽 (x+ 오른쪽, x- 왼쪽, y- 앞쪽)
// base: 땅 높이, under: 땅 밑 (천장이 있음)
export const AREAS = {
  village: { name: '루나마을', theme: 'village', base: 1.5, spawnPt: true },
  field: {
    name: '고블린 마을', theme: 'grass', w: 80, h: 70, base: 1,
    zones: [
      { m: 'goblin', lv: [1, 2], x: [0.04, 0.96], y: [0.56, 0.97], n: 15, axis: 'y-' },
      { m: 'slime',  lv: [3, 4], x: [0.04, 0.96], y: [0.04, 0.46], n: 15, axis: 'y-' },
    ],
    boss: { m: 'goblinChief', lv: [5, 5] },
  },
  cave: {
    name: '지하 동굴', theme: 'cave', w: 110, h: 44, base: -10, under: true,
    zones: [{ m: 'golem', lv: [5, 10], x: [0.06, 0.94], n: 28, axis: 'x-' }],
  },
  lava: {
    name: '심층 용암 호수', theme: 'lava', w: 110, h: 44, base: -20, under: true,
    zones: [
      { m: 'lavaGolem',    lv: [25, 28], x: [0.05, 0.5], n: 13 },
      { m: 'magmaBlaster', lv: [25, 28], x: [0.5, 0.9], n: 13 },
    ],
  },
  thorn: {
    name: '나락화', theme: 'thorn', spawnPt: true, w: 110, h: 44, base: -32, under: true,
    zones: [{ m: 'bat', lv: [55, 55], x: [0.05, 0.75], n: 26 }],
    boss: { m: 'guardian', lv: [55, 55] },
  },
  desert: {
    name: '고대 사막', theme: 'desert', spawnPt: true, w: 80, h: 120, base: 0,
    zones: [
      { m: 'scorpion',     lv: [10, 15], x: [0.04, 0.96], y: [0.74, 0.97], n: 13, axis: 'y-' },
      { m: 'mummy',        lv: [16, 20], x: [0.04, 0.96], y: [0.53, 0.72], n: 13, axis: 'y-' },
      { m: 'pyramidGuard', lv: [21, 25], x: [0.04, 0.96], y: [0.36, 0.52], n: 12, axis: 'y-' },
    ],
  },
  maple: {
    name: '메이플 월드', theme: 'maple', spawnPt: true, w: 110, h: 44, base: 1,
    zones: [{ m: 'musa', lv: [28, 35], x: [0.05, 0.95], n: 28 }],
  },
  dojo: {
    name: '무사관', theme: 'dojo', arena: true, base: 5,
    rooms: [
      { m: 'samurai',    lv: [36, 40], flag: 'boss_dojo', stage: true },
    ],
  },
  // 홍월단 (위키 「비릿한 피 냄새 뒤로 번지는 아찔한 벚꽃 향」 80 - 120 레벨, 영상 「낙화참 각성 방법 총정리」):
  //   무사관 숨겨진 길(푸른 불 복도) → 단단한 벽(25M)을 부숨 → 보랏빛 폐허. 선혈의 사무라이 3마리, 비석, 사무라이들의 성배
  hongwol: { name: '홍월단', theme: 'hongwol', w: 64, h: 62, base: 5 },
  glacier: {
    name: '파라밤 빙하', theme: 'glacier', w: 110, h: 44, spawnPt: true, base: 1.5,
    zones: [{ m: 'snowman', lv: [40, 45], x: [0.12, 0.97], n: 24 }],
  },
  winter: {
    name: '빙하의 일각지대', theme: 'winter', spawnPt: true, w: 110, h: 44, base: 3,
    zones: [{ m: 'yeti', lv: [45, 50], x: [0.05, 0.85], n: 24 }],
  },
  castle: {
    name: '겨울성', theme: 'castle', arena: true, base: 4.5,
    rooms: [
      { m: 'gate1', lv: [50, 52], flag: 'gate1', opens: true, label: '1관문' },
      { m: 'gate2', lv: [52, 55], flag: 'gate2', opens: true, label: '2관문' },
      { m: 'gate3', lv: [55, 55], flag: 'gate3', opens: true, label: '3관문' },
    ],
  },
  // 레이드 방: 큰 세계와 이어지지 않은 둥근 방 (NPC에게 말해서 순간이동)
  // ---------------- 2세계: 1세계와 길로 이어지지 않음. 차원문으로만 오감 (위가 앞) ----------------
  //   청악관        무너진 폐허 ─ 눈보라 계곡터 ─ 감시요새      폐허 미궁
  //     │                            │                          │ (사이에 단단한 바닥 → 망각화, 아직 막힘)
  //   파라다이스 ──────────────── 대악지 ──(벽 구멍, 긴 굴)── 머시룸 포레스트
  //                       │
  //   루나캐슬 ─(계단)─ 루나아크
  //                       │
  //   (안개) ✕ ─ 루나아크 회관 ◆차원문
  lunaHall: {
    name: '루나아크 회관', theme: 'lunahall', world: 2, spawnPt: true, w: 64, h: 40, base: 1,
    recOnly: [{ m: 'voidRover', lv: [50, 50] }, { m: 'voidRunner', lv: [50, 50] }], // 월드 보스 (2시간마다)
    zones: [{ m: 'sporeling', lv: [50, 50], x: [0.04, 0.96], y: [0.02, 0.5], n: 70 }],
  },
  luna: {
    name: '루나아크', theme: 'luna', world: 2, spawnPt: true, w: 100, h: 56, base: 1,
    zones: [
      { m: 'citizenBrown',  lv: [50, 52], x: [0.04, 0.96], y: [0.6, 0.98],  n: 10 },
      { m: 'citizenBlue',   lv: [52, 54], x: [0.04, 0.96], y: [0.3, 0.6],   n: 9 },
      { m: 'citizenKnight', lv: [54, 55], x: [0.04, 0.96], y: [0.02, 0.3],  n: 8 },
    ],
  },
  darkland: {
    name: '대악지', theme: 'darkland', world: 2, spawnPt: true, w: 120, h: 50, base: 2,
    zones: [{ m: 'darkKnight', lv: [55, 60], x: [0.04, 0.74], n: 26 }],
    boss: { m: 'darkLeader', lv: [60, 60] },
  },
  mushroom: {
    name: '머시룸 포레스트', theme: 'mushroom', world: 2, spawnPt: true, w: 110, h: 46, base: 2,
    zones: [{ m: 'fairy', lv: [60, 65], x: [0.04, 0.85], n: 24 }],
  },
  ruins: {
    name: '폐허 미궁', theme: 'ruins', world: 2, spawnPt: true, w: 92, h: 62, base: 0,
    zones: [{ m: 'undeadSoul', lv: [65, 70], x: [0.04, 0.7], n: 10 }], // 위키: 최대 10마리
    boss: { m: 'krampus', lv: [65, 65] },
  },
  royal: {
    name: '루나캐슬', theme: 'royal', world: 2, spawnPt: true, w: 110, h: 46, base: 4,
    zones: [{ m: 'royalGuard', lv: [70, 75], x: [0.04, 0.7], n: 20 }], // 만든 뒤 좌우를 뒤집음 → 오른쪽(폐허 미궁 쪽)
    boss: { m: 'hallucination', lv: [70, 70] },
  },
  paradise: {
    name: '파라다이스', theme: 'paradise', world: 2, spawnPt: true, w: 110, h: 46, base: 2,
    zones: [{ m: 'paradiseMusa', lv: [75, 80], x: [0.04, 0.85], y: [0.02, 0.95], n: 22 }],
  },
  blizzard: {
    name: '눈보라 계곡터', theme: 'glacier', world: 2, spawnPt: true, w: 110, h: 46, base: 2,
    zones: [{ m: 'frostWolf', lv: [80, 85], x: [0.04, 0.96], y: [0.02, 0.85], n: 22 }],
  },
  fallenRuins: {
    name: '무너진 폐허', theme: 'winter', world: 2, w: 64, h: 50, base: 2,
    boss: { m: 'frozenBlood', lv: [90, 90] },
  },
  watchFort: {
    name: '감시요새', theme: 'castle', world: 2, w: 70, h: 50, base: 2,
    boss: { m: 'arcana', lv: [85, 85] },
  },
  cheongak: {
    name: '청악관', theme: 'dojo', world: 2, spawnPt: true, w: 60, h: 44, base: 3,
    boss: { m: 'paradiseChief', lv: [80, 80] },
  },
  // 수장의 궁전 (영상): 용력석을 넣고 들어감 → 미로·궁전 안을 지나 꼭대기 층에서 해방의 부적. 패턴에 한 번 맞으면 입구로 돌아감
  palace: { name: '수장의 궁전', theme: 'dojo', world: 2, w: 40, h: 62, base: 3, key: '용력석', up: 'cheongak' },
  // 정적의 낙원 (위키: 해방의 부적을 소모하여 들어감, 80 - 120 레벨): 최초의 파라다이스 수장
  silentParadise: { name: '정적의 낙원', theme: 'dojo', world: 2, w: 56, h: 46, base: 3, key: '해방의 부적', up: 'cheongak',
    boss: { m: 'firstChief', lv: [120, 120] } },
  // 벚꽃의 낙인 (위키: 성배가 있어야 들어감, 80 - 120 레벨 / 영상: 파라다이스 무사들이 있는 곳 구석 → 사냥터는 없음, 옛 수장의 기억)
  sakuraMark: { name: '벚꽃의 낙인', theme: 'hongwol', world: 2, w: 56, h: 46, base: 2 },
  // ---- 절벽 광산 (파라다이스 왼쪽): 광석만 있음, 곡괭이로 캠 ----
  cliffMine: {
    name: '절벽 광산', theme: 'mine', world: 2, spawnPt: true, w: 84, h: 46, base: 2,
    zones: [
      { m: 'manaOre', lv: [55, 55], x: [0.04, 0.96], y: [0.4, 0.98], n: 16 },
      { m: 'pureManaOre', lv: [55, 55], x: [0.04, 0.96], y: [0.12, 0.42], n: 8 },
      { m: 'dragonOre', lv: [55, 55], x: [0.3, 0.7], y: [0.02, 0.14], n: 2 },
    ],
  },
  // ---- 알 수 없음 → 아틀란티스 (회관 왼쪽 안개, 알 수 없는 지도로 걷힘) ----
  unknownLake: { name: '알 수 없음', theme: 'lunahall', world: 2, w: 70, h: 40, base: 1 },
  atlantis: {
    name: '아틀란티스', theme: 'sea', world: 2, spawnPt: true, w: 104, h: 50, base: -14, under: true,
    zones: [
      { m: 'blueClam', lv: [95, 100], x: [0.04, 0.96], y: [0.02, 0.48], n: 14, axis: 'x-' },
      { m: 'pinkClam', lv: [95, 100], x: [0.04, 0.96], y: [0.52, 0.98], n: 14, axis: 'x-' },
    ],
  },
  atlDeep: { name: '해저', theme: 'sea', world: 2, w: 140, h: 44, base: -24, under: true, boss: { m: 'owen', lv: [95, 95] } },
  // 1·2·3관문은 해저에서 따로따로 들어감 (앞 관문을 안 깨도 됨). 열쇠를 누가 쓰면 모든 사람에게 20분 동안 열림
  atlGate1: { name: '아틀란티스 1관문', theme: 'sea', world: 2, w: 38, h: 40, base: -32, under: true, boss: { m: 'brachion', lv: [100, 100] }, key: '1관문 열쇠', up: 'atlDeep', timedKey: true },
  atlGate2: { name: '아틀란티스 2관문', theme: 'sea', world: 2, w: 38, h: 40, base: -32, under: true, boss: { m: 'scala', lv: [105, 105] }, key: '2관문 열쇠', up: 'atlDeep', timedKey: true },
  atlGate3: { name: '아틀란티스 3관문', theme: 'sea', world: 2, w: 38, h: 40, base: -32, under: true, boss: { m: 'poseidon', lv: [107, 107] }, key: '3관문 열쇠', up: 'atlDeep', timedKey: true },
  atlMine: {
    name: '아틀란티스 광산', theme: 'mine', world: 2, w: 80, h: 44, base: -24, under: true,
    zones: [
      { m: 'abyssCrystal', lv: [100, 100], x: [0.04, 0.96], y: [0.4, 0.98], n: 10 },
      { m: 'abyssCore', lv: [100, 100], x: [0.04, 0.96], y: [0.1, 0.4], n: 5 },
      { m: 'abyssHeart', lv: [100, 100], x: [0.3, 0.7], y: [0.02, 0.12], n: 2 },
    ],
  },
  // ---- 망각화 (머시룸 포레스트의 단단한 바닥 = 알 수 없는 바닥을 부수면 열림) ----
  forgottenCave: { name: '잊혀진 동굴', theme: 'oblivion', world: 2, w: 64, h: 28, base: -14, under: true },
  oblivion: {
    name: '망각화', theme: 'oblivion', world: 2, spawnPt: true, w: 110, h: 50, base: -26, under: true,
    zones: [
      { m: 'manaTracker', lv: [110, 112], x: [0.04, 0.5], y: [0.02, 0.5], n: 8 },
      { m: 'sealChain', lv: [110, 112], x: [0.5, 0.96], y: [0.02, 0.5], n: 8 },
      { m: 'oblivionGolem', lv: [110, 112], x: [0.04, 0.5], y: [0.5, 0.98], n: 6 },
      { m: 'oblivionSpirit', lv: [110, 112], x: [0.5, 0.96], y: [0.5, 0.98], n: 5 },
      { m: 'diamondShape', lv: [112, 112], x: [0.35, 0.65], y: [0.3, 0.7], n: 2 },
      { m: 'memoryShard', lv: [110, 110], x: [0.04, 0.96], y: [0.02, 0.98], n: 4 },
      { m: 'someoneBook', lv: [110, 110], x: [0.04, 0.96], y: [0.02, 0.98], n: 2 },
    ],
    rare: [{ m: 'mayhem', lv: [112, 112], chance: 0.0005 }], // 위키: 틱당 0.05%
  },
  silence: { name: '침묵이 깨어나는 곳', theme: 'oblivion', world: 2, w: 64, h: 44, base: -26, under: true, boss: { m: 'kaldrak', lv: [112, 112] } },
  throne: { name: '망각화 알현실', theme: 'oblivion', world: 2, w: 70, h: 50, base: -26, under: true, boss: { m: 'oblivionGuard', lv: [115, 115] } },
  abandonedMine: {
    name: '버려진 폐광', theme: 'mine', world: 2, w: 84, h: 44, base: -34, under: true,
    zones: [
      { m: 'ancientStatue', lv: [110, 110], x: [0.3, 0.7], y: [0.02, 0.3], n: 1 },
      { m: 'oblivionBismuth', lv: [110, 110], x: [0.04, 0.96], y: [0.35, 0.98], n: 6 },
      { m: 'pureBismuth', lv: [110, 110], x: [0.04, 0.96], y: [0.35, 0.98], n: 3 },
    ],
    rare: [{ m: 'unknownQ', lv: [117, 117], chance: 0.0005 }], // 위키: 틱당 확률 (숫자는 위키에 없어 메이헴과 같게)
  },
  bossRush: { name: '보스 러시', theme: 'castle', base: 6, instance: true },
  raidLava: { name: '용암동굴 레이드', theme: 'lava', base: -40, instance: true },
  raidGoblin: { name: '바샤크 레이드', theme: 'grass', base: 1, instance: true }, // 영상: [기억의 던전] - 고블린 둥지
  raidDesert: { name: '사막 레이드', theme: 'desert', base: 2, instance: true }, // 영상: 기억의 편린 - 고대 제국
  raidWinter: { name: '겨울성 레이드', theme: 'castle', base: 4.5, instance: true }, // 겨울성 깊은 곳 여왕의 방
};
export const AREA_IDS = Object.keys(AREAS);

// 권장 레벨: 그 몬스터가 나오는 구역의 가장 낮은 레벨
const REC = {};
for (const a of Object.values(AREAS)) {
  for (const z of [...(a.zones || []), ...(a.boss ? [a.boss] : []), ...(a.rooms || []), ...(a.recOnly || []), ...(a.rare || [])]) {
    REC[z.m] = Math.min(REC[z.m] ?? Infinity, z.lv[0]);
  }
}
export function recLevel(key) { return REC[key] ?? 1; }

// 모습(바닥·절벽 색) 이름. floortex.js의 TH와 같은 이름
export const THEMES = ['', 'grass', 'camp', 'cave', 'desert', 'lava', 'maple', 'dojo', 'glacier', 'winter', 'castle', 'thorn', 'village',
  'lunahall', 'luna', 'darkland', 'mushroom', 'ruins', 'royal', 'paradise', 'sea', 'mine', 'oblivion', 'hongwol'];
const THI = Object.fromEntries(THEMES.map((k, i) => [k, i]));
// 절벽 높이 (땅에서 몇 칸 위까지)
const CLIFF = { grass: 11, camp: 11, cave: 7, desert: 13, lava: 7, maple: 10, dojo: 7, glacier: 10, winter: 11, castle: 14, thorn: 6, village: 6,
  lunahall: 9, luna: 8, darkland: 16, mushroom: 12, ruins: 7, royal: 13, paradise: 10, sea: 8, mine: 10, oblivion: 8, hongwol: 9 };

function rngFrom(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================
//  사냥터 하나 (자기 칸 기준으로 만들기)
// ============================================================
function blank(id, w, h, theme, rng) {
  const n = w * h;
  const tiles = new Uint8Array(n);
  const vari = new Uint8Array(n);
  for (let i = 0; i < n; i++) vari[i] = (rng() * 256) | 0;
  const nan = () => new Float32Array(n).fill(NaN);
  const m = {
    id, w, h, theme, tiles, vari, zones: [], bossRooms: [], gates: [], doors: {}, holes: [], labels: [],
    npcs: [], houses: [], spawn: null, props: [], paint: new Uint8Array(n), spawnPt: null, hide: new Set(),
    dh: new Float32Array(n), topOv: nan(), roofB: nan(), roofT: nan(), entryTo: {},
  };
  // 장식이 대신 그려지는 막힌 칸 (나무·바위 모양을 안 세움)
  m.block = (x, y) => { m.set(x, y, T.BLOCK); m.hide.add(y * w + x); };
  m.paintAt = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) m.paint[y * w + x] = v; };
  m.get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? T.WALL : tiles[y * w + x];
  m.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) tiles[y * w + x] = v; };
  for (let x = 0; x < w; x++) { m.set(x, 0, T.WALL); m.set(x, h - 1, T.WALL); }
  for (let y = 0; y < h; y++) { m.set(0, y, T.WALL); m.set(w - 1, y, T.WALL); }
  return m;
}

// 가장자리 길목 (4칸 폭): 옆 사냥터와 걸어서 이어지는 자리
function door(m, side, pos, to) {
  for (let k = pos - 2; k <= pos + 1; k++) {
    if (side === 'L') m.set(0, k, T.FLOOR);
    if (side === 'R') m.set(m.w - 1, k, T.FLOOR);
    if (side === 'T') m.set(k, 0, T.FLOOR);
    if (side === 'B') m.set(k, m.h - 1, T.FLOOR);
  }
  m.doors[to] = { side, a: pos };
  const at = side === 'L' ? { x: 1.8, y: pos } : side === 'R' ? { x: m.w - 2.2, y: pos } : side === 'T' ? { x: pos, y: 1.8 } : { x: pos, y: m.h - 2.2 };
  m.entryTo[to] = at;
  return at;
}

// 땅 가운데 구멍 → 가장자리까지 내려가는 경사 굴 (3칸 폭). 큰 세계에서 높이·천장을 붙임
function hole(m, x, y, to, dir, label) {
  if (dir === 'L') for (let xx = 0; xx <= x + 1; xx++) for (let yy = y - 1; yy <= y + 1; yy++) { m.set(xx, yy, T.EXIT); m.paintAt(xx, yy, 0); }
  if (dir === 'B') for (let yy = y; yy < m.h; yy++) for (let xx = x - 1; xx <= x + 1; xx++) { m.set(xx, yy, T.EXIT); m.paintAt(xx, yy, 0); }
  m.holes.push({ x, y, to, dir });
  m.labels.push({ x: x + 0.5, y: y + 0.5, text: label });
}

// 스폰 설정 자리 (텐트·둥근 판): F를 누르면 죽었을 때 여기서 다시 시작
function addSpawnPt(m, x, y, kind = 'tent') {
  m.spawnPt = { x, y };
  m.props.push({ type: kind === 'tent' ? 'spawnTent' : 'spawnDisc', x, y });
  for (let yy = Math.floor(y) - 2; yy <= Math.floor(y) + 1; yy++) for (let xx = Math.floor(x) - 1; xx <= Math.floor(x) + 1; xx++) if (m.get(xx, yy) === T.BLOCK) m.set(xx, yy, T.FLOOR);
  if (kind === 'tent') for (let xx = Math.floor(x) - 1; xx <= Math.floor(x) + 1; xx++) m.block(xx, Math.floor(y) - 2);
}

function fillRect(m, x0, y0, x1, y1, t, paint) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (t != null) m.set(x, y, t); if (paint != null) m.paintAt(x, y, paint); }
}
function fillCircle(m, cx, cy, r, t, paint) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) { if (t != null) m.set(x, y, t); if (paint != null) m.paintAt(x, y, paint); }
  }
}
// 큰 장식(오두막 등): 발 밑 칸을 막고 3D 장식을 세움
function prop(m, type, x, y, w, h, extra) {
  for (let yy = Math.round(y - h / 2); yy <= Math.round(y + h / 2) - 1; yy++) for (let xx = Math.round(x - w / 2); xx <= Math.round(x + w / 2) - 1; xx++) m.block(xx, yy);
  m.props.push({ type, x, y, w, h, ...extra });
}
// 바위 언덕(올라갈 수 없는 높은 덩어리): 3D로 솟은 절벽
function mesa(m, rng, cx, cy, rx, ry, hgt) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d > 0.8 + noise2(x * 0.3, y * 0.3, 21) * 0.35 || m.get(x, y) !== T.FLOOR || m.paint[y * m.w + x]) continue;
    m.set(x, y, T.WALL);
    m.topOv[y * m.w + x] = m.dh[y * m.w + x] + hgt * (0.7 + 0.3 * (1 - d));
  }
}
// 겹치지 않게 큰 장식 자리 고르기
function freeSpot(m, rng, w, h, x0, x1, y0, y1, avoid, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const x = x0 + rng() * (x1 - x0), y = y0 + rng() * (y1 - y0);
    let ok = true;
    for (let yy = Math.floor(y - h / 2) - 2; yy <= Math.ceil(y + h / 2) + 1 && ok; yy++)
      for (let xx = Math.floor(x - w / 2) - 2; xx <= Math.ceil(x + w / 2) + 1; xx++) {
        if (m.get(xx, yy) !== T.FLOOR || (avoid && avoid(xx, yy))) { ok = false; break; }
      }
    if (ok) return { x, y };
  }
  return null;
}
function inRect(r, x, y, pad = 0) {
  return x >= r.x0 - pad && x <= r.x1 + pad && y >= r.y0 - pad && y <= r.y1 + pad;
}

// ---------- 자연스러운 땅 만들기 도구 ----------
// 부드러운 잡음 (0~1)
function hash2(x, y, s) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise2(x, y, s = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, s), b = hash2(x0 + 1, y0, s), c = hash2(x0, y0 + 1, s), d = hash2(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// 사냥터 테두리를 구불구불한 절벽으로 (길목은 비움)
function roughen(m, depth, seed, keep) {
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    if (m.get(x, y) !== T.FLOOR || m.paint[y * m.w + x]) continue;
    const d = Math.min(x, y, m.w - 1 - x, m.h - 1 - y);
    if (d >= depth) continue;
    const th = 1 + (noise2(x * 0.11, y * 0.11, seed) * 0.7 + noise2(x * 0.4, y * 0.4, seed + 9) * 0.3) * (depth - 0.6);
    if (d < th && !nearDoor(m, x, y, 3) && !(keep && keep(x, y))) m.set(x, y, T.WALL);
  }
}
// 높은 층 (가장자리는 걸어서 못 오르는 턱 = 작은 절벽)
function plateau(m, cx, cy, rx, ry, h, s = 1) {
  for (let y = Math.floor(cy - ry * 1.3); y <= Math.ceil(cy + ry * 1.3); y++) for (let x = Math.floor(cx - rx * 1.3); x <= Math.ceil(cx + rx * 1.3); x++) {
    if (m.get(x, y) !== T.FLOOR) continue;
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d < 0.85 + noise2(x * 0.2, y * 0.2, s) * 0.3) { const i = y * m.w + x; m.dh[i] = Math.max(m.dh[i], h); }
  }
}
// 둥근 언덕: 가운데로 갈수록 0.25씩 높아져서 걸어서 올라감 (h는 r의 0.35배 이하)
function hill(m, cx, cy, r, h, base = 0, s = 3) {
  for (let y = Math.floor(cy - r * 1.2); y <= Math.ceil(cy + r * 1.2); y++) for (let x = Math.floor(cx - r * 1.2); x <= Math.ceil(cx + r * 1.2); x++) {
    const t = m.get(x, y);
    if (t !== T.FLOOR && t !== T.BLOCK) continue;
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / (r * (0.9 + noise2(x * 0.25, y * 0.25, s) * 0.2));
    if (d >= 1) continue;
    const i = y * m.w + x;
    m.dh[i] = Math.max(m.dh[i], base + Math.round(h * (1 - d) * 4) / 4);
  }
}
// 비탈길: 사각형 안에서 높이가 한쪽으로 천천히 바뀜
function ramp(m, x0, y0, x1, y1, h0, h1, axis) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x <= 0 || y <= 0 || x >= m.w - 1 || y >= m.h - 1 || m.get(x, y) === T.EXIT) continue;
    const f = axis === 'x' ? (x - x0) / Math.max(1, x1 - x0) : (y - y0) / Math.max(1, y1 - y0);
    m.set(x, y, T.FLOOR); m.dh[y * m.w + x] = Math.round((h0 + (h1 - h0) * f) * 4) / 4;
  }
}
// 굴·방 파기 (벽 → 바닥)
function carveAt(m, x, y, kind = T.FLOOR, dh = 0) {
  if (x <= 0 || y <= 0 || x >= m.w - 1 || y >= m.h - 1) return;
  const t = m.get(x, y);
  if (t === T.EXIT) return;
  m.set(x, y, kind); m.dh[y * m.w + x] = dh;
  if (kind === T.FLOOR) m.paintAt(x, y, 0);
}
function blob(m, cx, cy, rx, ry, s, kind, dh) {
  for (let y = Math.floor(cy - ry * 1.3); y <= Math.ceil(cy + ry * 1.3); y++) for (let x = Math.floor(cx - rx * 1.3); x <= Math.ceil(cx + rx * 1.3); x++) {
    const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
    if (d < 0.8 + noise2(x * 0.18, y * 0.18, s) * 0.4) carveAt(m, x, y, kind, dh);
  }
}
function line(m, x0, y0, x1, y1, r, s, kind, dh) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(len * 2));
  for (let k = 0; k <= n; k++) {
    const f = k / n, cx = x0 + (x1 - x0) * f, cy = y0 + (y1 - y0) * f;
    const rr = r * (0.8 + noise2(f * len * 0.15, 0.5, s) * 0.45);
    for (let y = Math.floor(cy - rr); y <= Math.ceil(cy + rr); y++) for (let x = Math.floor(cx - rr); x <= Math.ceil(cx + rr); x++)
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rr) carveAt(m, x, y, kind, dh);
  }
}
// 정해 둔 자리에 큰 장식 놓기 (발밑이 모두 같은 높이의 빈 땅일 때만)
function placeAll(m, type, list, w, h, extra = {}) {
  for (const it of list) {
    const [x, y, o] = it;
    const x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
    let ok = true, h0 = null;
    for (let yy = y0; yy < y0 + h && ok; yy++) for (let xx = x0; xx < x0 + w; xx++) {
      const i = yy * m.w + xx;
      if (m.get(xx, yy) !== T.FLOOR || (m.paint[i] && !extra.onPaint)) { ok = false; break; }
      if (h0 == null) h0 = m.dh[i]; else if (Math.abs(m.dh[i] - h0) > 0.3) { ok = false; break; }
    }
    if (ok) prop(m, type, x0 + w / 2, y0 + h / 2, w, h, { ...extra, ...(o || {}) });
  }
}
// 걸어서 갈 수 있는지 (높이 차이 0.55 이하만 오름)
function checkReach(m, sx, sy) {
  const W = m.w, seen = new Uint8Array(W * m.h);
  const pass = (i) => { const t = m.tiles[i]; return t === T.FLOOR || t === T.EXIT || t === T.GATE; };
  const s0 = sy * W + sx; seen[s0] = 1;
  const q = [s0];
  while (q.length) {
    const i = q.pop(), x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= m.h) continue;
      const j = ny * W + nx;
      if (seen[j] || !pass(j) || Math.abs(m.dh[j] - m.dh[i]) > 0.55) continue;
      seen[j] = 1; q.push(j);
    }
  }
  const bad = [];
  for (const [to, d] of Object.entries(m.doors)) {
    const [x, y] = d.side === 'L' ? [0, d.a] : d.side === 'R' ? [m.w - 1, d.a] : d.side === 'T' ? [d.a, 0] : [d.a, m.h - 1];
    if (!seen[y * W + x]) bad.push('door ' + to);
  }
  for (const hl of m.holes) if (!seen[hl.y * W + hl.x]) bad.push('hole ' + hl.to);
  for (const b of m.bossRooms) if (!seen[(b.cy | 0) * W + (b.cx | 0)]) bad.push('boss ' + b.flag);
  if (m.spawnPt && !seen[Math.floor(m.spawnPt.y) * W + Math.floor(m.spawnPt.x)]) bad.push('spawnPt');
  return bad;
}
function makeZones(m, A) {
  for (const z of A.zones || []) {
    const fx0 = 4, fx1 = m.w - 4, fy0 = 2, fy1 = m.h - 3, yr = z.y || [0, 1];
    m.zones.push({ ...z, axis: z.axis || 'x+', rect: { x0: fx0 + z.x[0] * (fx1 - fx0), x1: fx0 + z.x[1] * (fx1 - fx0), y0: fy0 + yr[0] * (fy1 - fy0), y1: fy0 + yr[1] * (fy1 - fy0) } });
  }
}
// 길목 가까이
function nearDoor(m, x, y, d = 4) {
  for (const dr of Object.values(m.doors)) {
    const [cx, cy] = dr.side === 'L' ? [0, dr.a] : dr.side === 'R' ? [m.w - 1, dr.a] : dr.side === 'T' ? [dr.a, 0] : [dr.a, m.h - 1];
    if (Math.abs(x - cx) <= d + 2 && Math.abs(y - cy) <= d + 2) return true;
  }
  return false;
}

// 사냥터 만들기: setup이 땅 모양·큰 장식·보스 자리를 놓고, 테두리를 구불구불한 절벽으로 두름
function buildHunt(id, A, setup) {
  const rng = rngFrom(id);
  const m = blank(id, A.w, A.h, A.theme, rng);
  const S = setup(m, rng);
  // 길목 칸 높이 = 바로 안쪽 땅 높이 (높은 층에 난 길목)
  for (const d of Object.values(m.doors)) for (let k = d.a - 2; k <= d.a + 1; k++) {
    const [x, y, ix, iy] = d.side === 'L' ? [0, k, 1, k] : d.side === 'R' ? [m.w - 1, k, m.w - 2, k] : d.side === 'T' ? [k, 0, k, 1] : [k, m.h - 1, k, m.h - 2];
    m.dh[y * m.w + x] = m.dh[iy * m.w + ix];
  }
  if (S.rough) roughen(m, S.rough, id.length * 7 + 3, (x, y) => m.bossRooms.some(b => inRect(b.rect, x, y, 1)) || (S.keep && S.keep(x, y)));
  const bad = checkReach(m, S.start.x, S.start.y);
  if (bad.length) throw new Error(`map ${id}: 못 가는 곳 ${bad.join(', ')}`);
  makeZones(m, A);
  m.start = S.start;
  return m;
}

// 벽으로 둘러싼 보스 방 (오른쪽 아래)
function bossRoomBR(m, A, id, opt = {}) {
  const W = m.w, H = m.h;
  const bx0 = W - (opt.w || 27), by0 = H - (opt.h || 19);
  for (let x = bx0 - 1; x < W; x++) m.set(x, by0 - 1, T.WALL);
  for (let y = by0 - 1; y < H; y++) m.set(bx0 - 1, y, T.WALL);
  for (let y = by0 + 7; y <= by0 + 10; y++) m.set(bx0 - 1, y, T.FLOOR);
  const room = { x0: bx0, y0: by0, x1: W - 2, y1: H - 2 };
  m.bossRooms.push({ ...A.boss, rect: room, cx: (bx0 + W - 2) / 2 + 1, cy: (by0 + H - 2) / 2, flag: 'boss_' + id, label: opt.label });
  return room;
}

// 아틀란티스 관문: 위에서 내려오는 길 → 열쇠 문(창살) → 보스 방 → (다음 관문으로 내려가는 길)
function seaGate(m, rng, id, prev, next, glow) {
  const W = m.w, H = m.h, cx = W >> 1, A = AREAS[id];
  door(m, 'T', cx, prev);
  if (next) door(m, 'B', cx, next);
  fillRect(m, cx - 2, 1, cx + 1, 8, null, P.BRICK);
  const R = { x0: 3, y0: 10, x1: W - 4, y1: next ? H - 9 : H - 3 };
  for (let x = 1; x < W - 1; x++) m.set(x, R.y0 - 1, T.WALL);
  const gt = [];
  for (let x = cx - 2; x <= cx + 1; x++) { m.set(x, R.y0 - 1, T.GATE); gt.push([x, R.y0 - 1]); }
  m.gates.push({ tiles: gt, flag: 'key_' + id, inPt: { x: cx + 0.5, y: R.y0 + 3 } }); // inPt: 안쪽. 문이 닫혀도 안쪽에서는 나갈 수 있음
  m.npcs.push({ id: 'key_' + id, name: A.name + ' 문', x: cx + 3.5, y: R.y0 - 2.5, color: '#4ae0c8', useItem: A.key, flag: 'key_' + id,
    openMsg: A.timedKey ? `${A.key}로 ${A.name} 문을 열었어요! 모든 사람에게 20분 동안 열려 있어요` : `${A.key}로 ${A.name} 문을 열었어요! (나갔다 오면 다시 닫혀요)` });
  m.labels.push({ x: cx + 0.5, y: R.y0 - 4, text: `${A.name} (${A.key} 필요)` });
  if (next) {
    for (let x = 1; x < W - 1; x++) m.set(x, R.y1 + 1, T.WALL);
    fillRect(m, cx - 2, R.y1 + 1, cx + 1, H - 2, T.FLOOR, P.BRICK);
  }
  fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.ABYSS);
  m.bossRooms.push({ ...A.boss, rect: R, cx: cx + 0.5, cy: (R.y0 + R.y1) / 2 + 0.5, flag: 'boss_' + id, keyFlag: 'key_' + id, timedKey: !!A.timedKey });
  for (const [x, y] of [[R.x0 + 2, R.y0 + 2], [R.x1 - 2, R.y0 + 2], [R.x0 + 2, R.y1 - 2], [R.x1 - 2, R.y1 - 2]]) { m.block(x, y); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: y + 0.5, blue: true }); }
  m.props.push({ type: 'stage', x: cx + 0.5, y: (R.y0 + R.y1) / 2 + 0.5, r: 6, glow });
  return { start: { x: cx, y: 2 }, rough: 0 };
}

const SETUP = {
  // 고블린 마을: 아래 루나마을, 위 고대 사막. 가운데 넓은 흙마당과 구멍(→ 지하 동굴), 둘레에 둥근 오두막을 고리처럼.
  // 북쪽은 2칸 높은 풀밭 층(슬라임·갑옷 고블린 돌 원), 가운데·양옆 비탈로 올라감. 남쪽은 강과 다리, 풀 언덕
  field(m, rng) {
    const W = m.w, H = m.h, cx = 40, cy = 36;
    door(m, 'B', cx, 'village');
    door(m, 'T', cx, 'desert');
    for (let y = 1; y < 24; y++) for (let x = 1; x < W - 1; x++) if (y < 17 + noise2(x * 0.12, 3.3, 2) * 4) m.dh[y * W + x] = 2;
    fillRect(m, cx - 2, 1, cx + 1, H - 2, null, P.DIRT);
    ramp(m, cx - 3, 12, cx + 2, 24, 2, 0, 'y');
    ramp(m, 10, 12, 14, 24, 2, 0, 'y');
    ramp(m, 66, 12, 70, 24, 2, 0, 'y');
    // 강 + 판자 다리
    for (let y = 53; y <= 55; y++) for (let x = 1; x < W - 1; x++) {
      if (x >= cx - 2 && x <= cx + 1) m.paintAt(x, y, P.PLANK);
      else { m.set(x, y, T.LIQUID); m.paintAt(x, y, P.WATER); }
    }
    m.props.push({ type: 'bridge', x: cx, y: 54.5, w: 3, h: 4, ry: Math.PI / 2 });
    // 가운데 흙마당 + 동굴 구멍 (왼쪽으로 내려가는 굴)
    fillCircle(m, cx, cy, 10, null, P.DIRT);
    hole(m, cx - 1, cy, 'cave', 'L', '⬇ 지하 동굴');
    // 둥근 오두막: 마당 둘레에 고리처럼 (길·굴 쪽은 비움)
    const huts = [-50, -15, 20, 55, 125, 160, 200, 235].map(a => [cx + Math.cos(a * Math.PI / 180) * 16, cy + Math.sin(a * Math.PI / 180) * 16, { ry: Math.PI - a * Math.PI / 180 + 0.001 }]);
    placeAll(m, 'hut', huts, 5, 5);
    // 돌 원 (갑옷 고블린 대장) — 북쪽 높은 층
    const bx = 62, by = 9;
    for (let i = 0; i < 20; i++) {
      if (i % 5 === 2) continue;
      const a = i / 20 * Math.PI * 2;
      m.block(Math.floor(bx + Math.cos(a) * 6.5), Math.floor(by + Math.sin(a) * 6.5));
    }
    m.props.push({ type: 'stoneCircle', x: bx, y: by, r: 6.5 });
    fillRect(m, bx - 2, by - 2, bx + 1, by + 1, null, P.RED);
    m.bossRooms.push({ ...AREAS.field.boss, rect: { x0: bx - 6, y0: by - 6, x1: bx + 6, y1: by + 6 }, cx: bx, cy: by, flag: 'boss_field', open: true });
    // 걸어서 오르는 풀 언덕 · 못 오르는 높은 풀 둔덕
    hill(m, 18, 62, 7, 2); hill(m, 62, 63, 7, 2.25); hill(m, 22, 8, 6, 1.75, 2); hill(m, 66, 45, 5, 1.5);
    for (const [x, y, rx, ry, hh] of [[8, 47, 4, 5, 3.5], [73, 30, 4, 6, 3]]) mesa(m, rng, x, y, rx, ry, hh);
    // 큰 나무 · 큰 바위 (손으로 자리 정함)
    const R = () => 0.95 + rng() * 0.45;
    placeAll(m, 'bigTree', [[7, 30], [6, 20], [17, 4], [31, 7], [48, 5], [75, 20], [72, 50], [12, 52], [28, 64], [52, 66], [44, 61], [6, 63], [74, 65], [57, 40], [26, 46]].map(([x, y]) => [x, y, { s: R(), kind: 'oak', rot: rng() * 6 }]), 2, 2);
    placeAll(m, 'bigRock', [[22, 44], [57, 29], [15, 15], [50, 17], [67, 57], [33, 57], [5, 37]].map(([x, y]) => [x, y, { s: 0.9 + rng() * 0.6, rot: rng() * 6 }]), 2, 2);
    return { start: { x: cx, y: H - 3 }, rough: 5 };
  },
  // 지하 동굴: 넓은 어두운 남색 동굴방 다섯 개와 그 사이 굴, 큰 돌기둥, 파란 수정 빛
  cave(m, rng) {
    const W = m.w, H = m.h, mid = 22;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) m.set(x, y, T.WALL);
    const rooms = [[95, 22, 11, 12], [72, 13, 11, 9], [56, 29, 12, 10], [36, 17, 13, 12], [14, 26, 10, 13]];
    rooms.forEach(([x, y, rx, ry], i) => blob(m, x, y, rx, ry, 30 + i, T.FLOOR, 0));
    for (const [a, b] of [[0, 1], [0, 2], [1, 2], [1, 3], [2, 3], [3, 4]]) line(m, rooms[a][0], rooms[a][1], rooms[b][0], rooms[b][1], 2.8, 40 + a * 5 + b, T.FLOOR, 0);
    door(m, 'R', mid, 'field');
    line(m, W - 2, mid - 0.5, 95, 22, 2.4, 3, T.FLOOR, 0);
    hole(m, 55, 33, 'lava', 'B', '⬇ 더 깊은 곳: 심층 용암 호수');
    placeAll(m, 'rockPillar', [[96, 15], [88, 29], [72, 9], [60, 24], [50, 33], [36, 11], [28, 22], [43, 23], [14, 19], [17, 33], [101, 27]].map(([x, y]) => [x, y, { s: 0.9 + rng() * 0.5, rot: rng() * 6 }]), 2, 2);
    let n = 0;
    for (let k = 0; k < 400 && n < 16; k++) {
      const x = 3 + Math.floor(rng() * (W - 6)), y = 3 + Math.floor(rng() * (H - 6));
      let wall = false;
      for (let dy = -2; dy <= 3 && !wall; dy++) for (let dx = -2; dx <= 3; dx++) if (m.get(x + dx, y + dy) === T.WALL) { wall = true; break; }
      if (!wall) continue;
      const before = m.props.length;
      placeAll(m, 'crystal', [[x + 1, y + 1, { s: 0.9 + rng() * 0.9, rot: rng() * 6 }]], 2, 2);
      if (m.props.length > before) n++;
    }
    for (let i = 0; i < 3; i++) {
      const sp = freeSpot(m, rng, 4, 4, 8, W - 8, 4, H - 5);
      if (sp) { const r = 1.5 + rng() * 0.6; fillCircle(m, sp.x, sp.y, r, T.LIQUID, P.LAVA); m.props.push({ type: 'lavaGlow', x: sp.x, y: sp.y, r }); }
    }
    return { start: { x: W - 3, y: mid }, rough: 0 };
  },
  // 심층 용암 호수: 바닥 대부분이 용암, 그 위로 솟은 어두운 돌섬과 돌길로만 다님
  lava(m, rng) {
    const W = m.w, H = m.h;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { m.set(x, y, T.LIQUID); m.paintAt(x, y, P.LAVA); }
    const isl = [[55, 6, 6, 4], [40, 15, 7, 5], [22, 23, 8, 6], [11, 34, 6, 5], [35, 33, 7, 5], [60, 25, 8, 6], [78, 13, 7, 5], [90, 26, 7, 5], [97, 34, 5, 5], [74, 36, 6, 4]];
    isl.forEach(([x, y, rx, ry], i) => blob(m, x, y, rx, ry, 50 + i, T.FLOOR, 0.5));
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [2, 4], [1, 5], [4, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 7]]) line(m, isl[a][0], isl[a][1], isl[b][0], isl[b][1], 1.7, 60 + a * 3 + b, T.FLOOR, 0.5);
    door(m, 'T', 55, 'cave');
    line(m, 55, 0.5, 55, 6, 1.9, 7, T.FLOOR, 0.5);
    hole(m, 97, 32, 'thorn', 'B', '⬇ 맨 아래: 나락화');
    for (const [x, y] of [[30, 7], [48, 37], [68, 5], [86, 40], [104, 12], [14, 13], [66, 40], [28, 40]]) m.props.push({ type: 'lavaGlow', x, y, r: 1.6, pillar: true });
    placeAll(m, 'basaltSpire', [[24, 20], [58, 21], [80, 10], [36, 30], [93, 22], [12, 31]].map(([x, y]) => [x, y, { s: 0.8 + rng() * 0.6, rot: rng() * 6 }]), 2, 2);
    return { start: { x: 55, y: 2 }, rough: 0 };
  },
  // 나락화: 깊고 파란 허공
  thorn(m, rng) {
    door(m, 'T', 97, 'lava');
    bossRoomBR(m, AREAS.thorn, 'thorn');
    for (let i = 0; i < 40; i++) {
      const x = 4 + Math.floor(rng() * (m.w - 8)), y = 2 + Math.floor(rng() * (m.h - 4));
      const len = 3 + Math.floor(rng() * 6), hor = rng() < 0.5;
      for (let k = 0; k < len; k++) if (m.get(hor ? x + k : x, hor ? y : y + k) === T.FLOOR) m.paintAt(hor ? x + k : x, hor ? y : y + k, P.ABYSS);
    }
    return { start: { x: 97, y: 2 }, rough: 0 };
  },
  // 고대 사막: 하얗고 평평한 모래 들판, 양옆 아주 높은 베이지색 절벽, 돌기둥 줄과 무너진 벽, 끝에 매끈한 큰 피라미드 (안은 빈 방)
  desert(m, rng) {
    const W = m.w, H = m.h, row = 97;
    door(m, 'B', 40, 'field');
    door(m, 'L', row, 'glacier');
    door(m, 'R', row, 'maple');
    fillRect(m, 38, 44, 41, H - 2, null, P.SAND);
    fillRect(m, 1, row - 2, W - 2, row + 1, null, P.SAND);
    // 큰 피라미드: 매끈한 경사면
    const px0 = 12, px1 = 67, py0 = 3, py1 = 42;
    const ptop = (x, y) => Math.min(26, 1.5 + Math.min(x - px0, px1 - x, y - py0, py1 - y) * 0.9);
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) { m.set(x, y, T.WALL); m.topOv[y * W + x] = ptop(x, y); }
    const room = { x0: 28, y0: 15, x1: 51, y1: 34 };
    const inside = (x, y) => inRect(room, x, y) || (x >= 38 && x <= 41 && y > room.y1 && y <= py1);
    for (let y = py0; y <= py1; y++) for (let x = px0; x <= px1; x++) if (inside(x, y)) {
      const i = y * W + x, pt = ptop(x, y);
      m.set(x, y, T.FLOOR); m.paintAt(x, y, y > room.y1 ? P.SAND : P.BRICK);
      m.roofB[i] = Math.max(2.4, Math.min(6.5, pt - 0.6)); m.roofT[i] = Math.max(pt, m.roofB[i] + 0.6); m.topOv[i] = NaN;
    }
    m.labels.push({ x: 40, y: py1 + 2, text: '피라미드 입구' });
    // 위키: 알 수 없음이 신비한 눈으로 각성하면 피라미드 안에 포탈이 뜸 → 2세계
    m.npcs.push({ id: 'world2', name: '차원문', x: 40, y: 22, color: '#9b5aff', portal: true, need: '신비한 눈' });
    for (const x of [36, 43]) m.props.push({ type: 'torch', x: x + 0.5, y: py1 + 1.5 });
    // 모래 언덕 (걸어서 오름)
    hill(m, 17, 62, 9, 2.5); hill(m, 63, 66, 9, 2.75); hill(m, 18, 82, 7, 2); hill(m, 62, 86, 7, 2.25); hill(m, 16, 112, 6, 1.75); hill(m, 64, 112, 6, 1.75);
    // 큰 돌기둥 줄 (무너진 것도 있음) · 무너진 벽 · 높은 바위
    const cols = [];
    for (const y of [50, 59, 68, 77, 86, 106, 114]) for (const x of [34, 46]) cols.push([x, y, { tall: 5 + rng() * 4, broken: rng() < 0.35, rot: 0 }]);
    placeAll(m, 'ruinPillar', cols, 2, 2);
    for (const [x, y, w, h] of [[12, 72, 6, 2], [66, 76, 2, 6], [20, 104, 6, 2], [60, 104, 6, 2], [26, 92, 2, 5]]) placeAll(m, 'sandWall', [[x, y, { tall: 3 + rng() * 2.5 }]], w, h);
    for (const [x, y, rx, ry, hh] of [[6, 54, 4, 7, 8], [74, 70, 4, 8, 9], [6, 80, 3, 6, 7], [74, 113, 4, 5, 7]]) mesa(m, rng, x, y, rx, ry, hh);
    placeAll(m, 'bigRock', [[26, 52, { s: 1.4, theme: 'desert' }], [56, 56, { s: 1.2, theme: 'desert' }], [30, 116, { s: 1.3, theme: 'desert' }], [52, 92, { s: 1.1, theme: 'desert' }]], 2, 2);
    return { start: { x: 40, y: H - 3 }, rough: 6 };
  },
  // 메이플 월드: 밤, 금빛 풀밭, 줄기가 굵은 아주 큰 나무들, 돌판 길, 도리이·종각. 오른쪽 위 높은 단 → 무사관
  maple(m, rng) {
    const W = m.w, H = m.h, mid = 22;
    door(m, 'L', mid, 'desert');
    door(m, 'R', 8, 'dojo');
    for (let y = 1; y < 17; y++) for (let x = W - 24; x < W - 1; x++) if (x > W - 22 + noise2(y * 0.2, 1.7, 4) * 4 && y < 13 + noise2(x * 0.2, 2.1, 5) * 3) m.dh[y * W + x] = 2.5;
    fillRect(m, 1, mid - 2, W - 12, mid + 1, null, P.STONE);
    fillRect(m, W - 14, 6, W - 11, mid + 1, null, P.STONE);
    fillRect(m, W - 14, 6, W - 2, 9, null, P.STONE);
    for (let y = 6; y <= 11; y++) for (let x = W - 14; x <= W - 2; x++) m.dh[y * W + x] = 2.5;
    ramp(m, W - 14, 11, W - 11, 19, 2.5, 0, 'y');
    for (const x of [14, 34, 54, 74]) { m.block(x, mid - 3); m.block(x, mid + 2); m.props.push({ type: 'torii', x: x + 0.5, y: mid }); }
    for (let x = 8; x < W - 14; x += 10) for (const y of [mid - 4, mid + 3]) {
      if (m.get(x + 3, y) === T.FLOOR) { m.block(x + 3, y); m.props.push({ type: 'stoneLantern', x: x + 3.5, y: y + 0.5 }); }
    }
    placeAll(m, 'bellTower', [[25, 9], [62, 34], [45, 9]], 3, 3);
    hill(m, 30, 35, 6, 1.75); hill(m, 80, 34, 6, 1.5); hill(m, 10, 9, 6, 1.5);
    placeAll(m, 'bigTree', [[7, 34], [19, 34], [32, 6], [40, 36], [53, 8], [66, 5], [72, 34], [86, 37], [83, 12], [100, 33], [92, 27], [56, 35]].map(([x, y]) => [x, y, { s: 0.95 + rng() * 0.35, kind: 'giant', rot: rng() * 6 }]), 3, 3);
    return { start: { x: 2, y: mid }, rough: 5 };
  },
  // 파라밤 빙하: 넓은 흰 눈밭, 크고 어두운 소나무 숲, 스폰 텐트·모닥불·나무통, 얼음 호수와 선착장 (만든 뒤 좌우를 뒤집음)
  glacier(m, rng) {
    const W = m.w, H = m.h, mid = 22;
    door(m, 'L', mid, 'desert');
    door(m, 'R', mid, 'winter');
    addSpawnPt(m, 9.5, 16.5, 'tent');
    m.props.push({ type: 'camp', x: 13.5, y: 14.5 });
    fillRect(m, 40, 31, 74, H - 2, T.LIQUID, P.ICEWATER);
    fillRect(m, 54, 29, 57, 40, T.FLOOR, P.PLANK);
    m.props.push({ type: 'pier', x0: 54, x1: 57, y0: 31, y1: 40 });
    hill(m, 92, 19, 8, 2.25); hill(m, 62, 13, 6, 1.75); hill(m, 28, 30, 6, 1.75);
    const pines = [];
    for (let x = 22; x < 104; x += 5) pines.push([x + rng() * 2, 4 + rng() * 4]);
    for (let x = 4; x < 36; x += 5) pines.push([x + rng() * 2, 35 + rng() * 5]);
    for (let x = 80; x < 106; x += 5) pines.push([x + rng() * 2, 33 + rng() * 6]);
    for (const [x, y] of [[30, 16], [46, 22], [76, 26], [101, 16], [20, 26]]) pines.push([x, y]);
    placeAll(m, 'bigTree', pines.map(([x, y]) => [x, y, { s: 0.9 + rng() * 0.5, kind: 'snowPine', rot: rng() * 6 }]), 2, 2);
    placeAll(m, 'bigRock', [[36, 12, { s: 1.2, theme: 'snow' }], [86, 28, { s: 1.4, theme: 'snow' }], [70, 20, { s: 1, theme: 'snow' }]], 2, 2);
    return { start: { x: 2, y: mid }, rough: 5, keep: (x, y) => x < 15 && y < 22 };
  },
  // 빙하의 일각지대: 하늘색 얼음 절벽과 층진 얼음 언덕, 얼음 들판(예티), 끝에 겨울성 성벽과 입구 (만든 뒤 좌우를 뒤집음)
  winter(m, rng) {
    const W = m.w, H = m.h, mid = 22;
    door(m, 'L', mid, 'glacier');
    for (let y = 1; y < H - 1; y++) if (y < mid - 3 || y > mid + 2) for (let x = W - 8; x < W - 1; x++) { m.set(x, y, T.WALL); m.topOv[y * W + x] = 16; }
    door(m, 'R', mid, 'castle');
    m.props.push({ type: 'castleFront', x: W - 8, y: mid });
    // 층진 얼음 언덕: 북쪽 두 층, 남쪽 한 층
    for (let y = 1; y < 18; y++) for (let x = 1; x < W - 8; x++) {
      const i = y * W + x;
      if (y < 11 + noise2(x * 0.13, 0.5, 6) * 4) m.dh[i] = 1.5;
      if (y < 5 + noise2(x * 0.13, 4.5, 7) * 3) m.dh[i] = 3;
    }
    for (let y = 28; y < H - 1; y++) for (let x = 1; x < W - 8; x++) if (y > 33 - noise2(x * 0.13, 8.5, 8) * 4) m.dh[y * W + x] = 1.5;
    ramp(m, 28, 8, 31, 17, 1.5, 0, 'y');
    ramp(m, 70, 8, 73, 17, 1.5, 0, 'y');
    ramp(m, 48, 2, 51, 9, 3, 1.5, 'y');
    ramp(m, 50, 27, 53, 36, 0, 1.5, 'y');
    ramp(m, 86, 27, 89, 36, 0, 1.5, 'y');
    for (const [x, y, rx, ry, hh] of [[40, 27, 4, 3, 5], [84, 16, 4, 3, 6], [18, 24, 3, 3, 5]]) mesa(m, rng, x, y, rx, ry, hh);
    for (const [x0, y, len] of [[14, 15, 8], [60, 29, 7], [92, 25, 6]]) {
      for (let x = x0; x < x0 + len; x++) if (m.get(x, y) === T.FLOOR) m.block(x, y);
      m.props.push({ type: 'stakesH', x0, x1: x0 + len - 1, y });
    }
    placeAll(m, 'bigRock', [[24, 32, { s: 1.3, theme: 'ice' }], [62, 21, { s: 1.1, theme: 'ice' }], [96, 33, { s: 1.4, theme: 'ice' }], [36, 6, { s: 1.2, theme: 'ice' }], [78, 4, { s: 1.3, theme: 'ice' }]], 2, 2);
    placeAll(m, 'bigTree', [[10, 4], [22, 3], [62, 3], [94, 6], [8, 38], [34, 39], [72, 40]].map(([x, y]) => [x, y, { s: 1 + rng() * 0.4, kind: 'snowPine', rot: rng() * 6 }]), 2, 2);
    return { start: { x: 2, y: mid }, rough: 5, keep: (x) => x >= W - 9 };
  },

  // ======================= 2세계 =======================
  // 앞(위쪽) 방향으로 나아감. 사용자 설명:
  //  회관 왼쪽 = 알 수 없음(안개로 막힘) / 회관 앞 = 루나아크 / 루나아크 왼쪽 계단 위 = 루나캐슬 / 루나아크 앞 = 대악지
  //  대악지 뒤 두 갈래: 왼쪽 = 파라다이스 → 청악관, 오른쪽 벽 구멍 = 머시룸 포레스트 → 폐허 미궁 (사이에 단단한 바닥)
  // 루나아크 회관: 아래쪽에 큰 회관 건물과 1세계 차원문, 앞(위)으로 돌길 → 루나아크. 왼쪽 벽은 안개로 막힌 「알 수 없음」
  lunaHall(m, rng) {
    const W = m.w, H = m.h, cx = 32, mid = 22;
    door(m, 'T', cx, 'luna');
    prop(m, 'hallFront', cx, H - 5, 26, 6, { dw: 6, dh: 26, ry: Math.PI / 2 });
    fillRect(m, cx - 10, H - 18, cx + 9, H - 9, null, P.STONE);    // 회관 앞 대리석 마당
    fillRect(m, cx - 2, 1, cx + 1, H - 18, null, P.STONE);          // 앞(루나아크)으로 가는 돌길
    for (const x of [cx - 10, cx - 5, cx + 4, cx + 9]) for (const y of [H - 18]) { m.block(x, y); m.props.push({ type: 'lunaColumn', x: x + 0.5, y: y + 0.5 }); }
    for (let y = 6; y < H - 20; y += 8) for (const x of [cx - 4, cx + 3]) { m.block(x, y); m.props.push({ type: 'moonLamp', x: x + 0.5, y: y + 0.5 }); }
    m.npcs.push({ id: 'world1', name: '차원문 (1세계)', x: cx - 6.5, y: H - 11.5, color: '#5aa0ff', portal: true });
    addSpawnPt(m, cx + 6.5, H - 11.5, 'disc');
    // 왼쪽: 안개로 막힌 길 (알 수 없음). 알 수 없는 지도를 쓰면 안개가 걷힘 (위키)
    door(m, 'L', mid, 'unknownLake');
    fillRect(m, 1, mid - 2, 6, mid + 1, T.FLOOR, P.STONE);
    const fog = [];
    for (let y = mid - 2; y <= mid + 1; y++) for (const x of [1, 2]) { m.set(x, y, T.GATE); fog.push([x, y]); }
    m.gates.push({ tiles: fog, flag: 'fogMap', bars: false });
    m.props.push({ type: 'fogWall', x: 2, y: mid, h: 6, flag: 'fogMap' });
    m.npcs.push({ id: 'fogMap', name: '알 수 없는 안개', x: 5.5, y: mid + 3.5, color: '#c8d0e0', useItem: '알 수 없는 지도', flag: 'fogMap', keepFlag: true,
      openMsg: '알 수 없는 지도로 안개를 걷었어요! 아틀란티스로 가는 길이 열렸어요' });
    m.labels.push({ x: 4, y: mid - 3.5, text: '알 수 없음 (안개)' });
    // 월드 보스 자리 (2시간마다 보이드로버 70% / 보이드러너 30%)
    m.bossRooms.push({ m: 'voidRover', lv: [50, 50], rect: { x0: 8, y0: 2, x1: W - 9, y1: mid + 6 }, cx: cx + 0.5, cy: 12.5, flag: 'worldBoss', worldBoss: true });
    hill(m, 12, 10, 6, 1.5); hill(m, 52, 12, 7, 1.75); hill(m, 50, 30, 5, 1.25);
    placeAll(m, 'giantShroom', [[10, 30], [16, 6], [24, 14], [44, 6], [56, 22], [46, 18], [12, 18], [56, 34]].map(([x, y], k) => [x, y, { s: 0.55 + (k % 3) * 0.15, cap: k % 2 ? '#c86a8a' : '#e08aa8', rot: k * 1.3 }]), 2, 2);
    return { start: { x: cx - 1, y: H - 13 }, rough: 4, keep: (x, y) => y > H - 12 || (x < 7 && Math.abs(y - mid) < 5) };
  },
  // 루나아크: 가장 큰 무역 왕국. 흰 돌 집과 파란 지붕, 가운데 광장과 달 조각상
  //  아래 = 회관, 앞(위) = 대악지, 왼쪽 계단 = 루나캐슬
  luna(m, rng) {
    const W = m.w, H = m.h, mid = 28, cx = 50;
    door(m, 'B', cx, 'lunaHall');
    door(m, 'T', cx, 'darkland');
    door(m, 'L', mid, 'royal');
    fillRect(m, 1, mid - 2, cx, mid + 1, null, P.STONE);           // 왼쪽 큰길 (루나캐슬 계단 쪽)
    fillRect(m, cx - 2, 1, cx + 1, H - 2, null, P.STONE);          // 앞뒤 큰길
    fillCircle(m, cx, mid, 9, null, P.BRICK);                      // 광장
    prop(m, 'moonStatue', cx, mid, 4, 4);
    // 루나아크 NPC: 광장 둘레에 상인·대장장이·유물 제작소, 조합소 집 앞에 조합소 주인
    m.npcs.push({ id: 'shop', name: '루나아크 상인', x: cx - 6.5, y: mid + 5.5, color: '#d9783a' });
    m.npcs.push({ id: 'smith', name: '루나아크 대장장이', x: cx + 6.5, y: mid + 5.5, color: '#556270' });
    m.npcs.push({ id: 'relic', name: '유물 제작소', x: cx + 6.5, y: mid - 5.5, color: '#d4af37' });
    m.npcs.push({ id: 'craft2', name: '루나아크 조합소', x: 26.5, y: 15.5, color: '#6a8ad8' });
    const house = (x0, y0, x1, y1, roof, label) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.set(x, y, T.WALL);
      m.houses.push({ x0, y0, x1, y1, roof, label, wall: '#f4f2ee', wall2: '#e8e6e2', beam: '#8a9ab8', post: '#6a7a98', glow: true });
    };
    house(6, 8, 15, 14, '#3a5aa8', '');
    house(21, 6, 32, 13, '#2f4f9a', '조합소');
    house(36, 9, 43, 15, '#5a3a8a', '');
    house(57, 8, 66, 14, '#3a5aa8', '');
    house(71, 6, 82, 13, '#2f4f9a', '');
    house(86, 9, 94, 15, '#5a3a8a', '');
    house(6, 41, 15, 47, '#2f4f9a', '');
    house(21, 42, 32, 49, '#3a5aa8', '');
    house(36, 40, 43, 46, '#5a3a8a', '');
    house(57, 41, 66, 47, '#3a5aa8', '');
    house(71, 42, 82, 49, '#5a3a8a', '');
    house(86, 40, 94, 46, '#2f4f9a', '');
    house(64, 22, 74, 30, '#3a5aa8', '');
    house(80, 22, 92, 32, '#2f4f9a', '');
    for (let x = 5; x < cx - 6; x += 9) for (const y of [mid - 3, mid + 2]) if (m.get(x, y) === T.FLOOR && !m.paint[y * W + x]) { m.block(x, y); m.props.push({ type: 'moonLamp', x: x + 0.5, y: y + 0.5 }); }
    for (let y = 5; y < H - 4; y += 9) for (const x of [cx - 3, cx + 2]) if (m.get(x, y) === T.FLOOR && !m.paint[y * W + x]) { m.block(x, y); m.props.push({ type: 'moonLamp', x: x + 0.5, y: y + 0.5 }); }
    placeAll(m, 'bigTree', [[18, 20], [36, 20], [62, 18], [84, 18], [18, 36], [36, 36], [62, 36], [84, 36], [3, 4], [96, 4], [3, 52], [96, 52], [96, 28]].map(([x, y], k) => [x, y, { s: 0.7 + (k % 3) * 0.1, kind: 'moonTree', rot: k * 1.9 }]), 2, 2);
    return { start: { x: cx, y: H - 3 }, rough: 3, keep: (x, y) => Math.abs(y - mid) < 4 && x < 12 };
  },
  // 대악지: 검은 절벽과 높은 바위 층, 북쪽 절벽에서 쏟아지는 폭포와 강, 강을 건너는 돌다리. 오른쪽 아래 다크 기사단장 자리
  //  아래 = 루나아크, 뒤(위) 두 갈래: 왼쪽 위 = 파라다이스, 오른쪽 벽 구멍 = 머시룸 포레스트
  darkland(m, rng) {
    const W = m.w, H = m.h, gx = 30;
    door(m, 'B', gx, 'luna');
    door(m, 'T', gx, 'blizzard');
    door(m, 'L', 30, 'paradise');
    door(m, 'R', 12, 'mushroom');
    const rx0 = 54, rx1 = 60;
    for (let y = 1; y < H - 1; y++) { const o = Math.round((noise2(y * 0.12, 3.3, 31) - 0.5) * 4); fillRect(m, rx0 + o, y, rx1 + o, y, T.LIQUID, P.WATER); }
    for (const by of [10, 24]) {
      fillRect(m, rx0 - 3, by, rx1 + 3, by + 3, T.FLOOR, P.PLANK);
      m.props.push({ type: 'stoneBridge', x: (rx0 + rx1) / 2 + 0.5, y: by + 2, w: rx1 - rx0 + 7, h: 4 });
    }
    m.props.push({ type: 'waterfall', x: (rx0 + rx1) / 2 + 0.5, y: 1.2, w: rx1 - rx0 + 1 });
    // 갈림길 표지 (뒤쪽 두 갈래)
    fillRect(m, gx - 1, 1, gx, H - 2, null, P.DIRT);
    fillRect(m, gx, 11, rx0 - 3, 12, null, P.DIRT);
    fillRect(m, rx1 + 3, 11, W - 2, 12, null, P.DIRT);
    fillRect(m, 1, 29, gx, 30, null, P.DIRT);
    m.labels.push({ x: gx + 3, y: 6, text: '↑ 눈보라 계곡터 · 머시룸 포레스트 →' });
    m.labels.push({ x: 8, y: 27, text: '← 파라다이스' });
    // 높은 바위 층 (서쪽 가장자리·동쪽 남쪽) + 비탈
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (m.get(x, y) !== T.FLOOR || m.paint[i]) continue;
      if (x < 14 + noise2(y * 0.1, 1.1, 32) * 4) m.dh[i] = 2;
      if (x > rx1 + 6 && x < W - 31 && y > 30 + noise2(x * 0.1, 2.1, 33) * 4) m.dh[i] = 2;
    }
    ramp(m, 13, 20, 20, 23, 2, 0, 'x');
    ramp(m, 13, 43, 20, 46, 2, 0, 'x');
    ramp(m, 72, 27, 76, 35, 0, 2, 'y');
    for (const [x, y, rx, ry, hh] of [[20, 38, 3, 3, 7], [42, 40, 3, 3, 8], [80, 20, 4, 3, 7], [100, 6, 3, 2, 6], [42, 20, 3, 2, 6]]) mesa(m, rng, x, y, rx, ry, hh);
    placeAll(m, 'darkSpire', [[22, 28, { s: 1.1 }], [46, 32, { s: 0.9 }], [68, 18, { s: 1.2 }], [90, 26, { s: 1 }], [38, 6, { s: 0.9 }], [24, 46, { s: 1 }], [70, 6, { s: 0.8 }]], 2, 2);
    placeAll(m, 'bigTree', [[6, 30], [36, 26], [64, 4], [84, 4], [46, 46], [16, 46], [76, 22]].map(([x, y], k) => [x, y, { s: 0.8 + (k % 3) * 0.12, kind: 'deadTree', rot: k * 2.3 }]), 2, 2);
    bossRoomBR(m, AREAS.darkland, 'darkland', { w: 28, h: 20 });
    for (const [x, y] of [[W - 24, H - 17], [W - 5, H - 17], [W - 24, H - 4], [W - 5, H - 4]]) { m.block(x, y); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: y + 0.5 }); }
    m.props.push({ type: 'caveMouth', x: W - 1.5, y: 12, ry: Math.PI / 2 });   // 오른쪽 벽 구멍
    return { start: { x: gx, y: H - 3 }, rough: 5, keep: (x, y) => (y <= 3 && x >= rx0 - 4 && x <= rx1 + 4) || (x > W - 8 && Math.abs(y - 12) < 5) || (x < 8 && Math.abs(y - 30) < 5) };
  },
  // 머시룸 포레스트: 밤 숲. 빛나는 큰 버섯들, 떠다니는 빛 (요정과 별빛이 호화롭게 속삭입니다)
  //  왼쪽 구멍 = 대악지, 뒤(위) = 폐허 미궁. 위쪽 길목 앞에 「단단한 바닥」 (뚫으면 망각화, 아직 막힘)
  mushroom(m, rng) {
    const W = m.w, H = m.h, mid = 23;
    door(m, 'L', mid, 'darkland');
    door(m, 'T', 90, 'ruins');
    let y = mid;
    for (let x = 1; x <= 90; x++) { y += Math.round((noise2(x * 0.08, 5.5, 41) - 0.5) * 1.2); y = Math.max(12, Math.min(34, y)); fillRect(m, x, y - 1, x + 1, y + 1, null, P.DIRT); }
    for (let yy = 1; yy <= y; yy++) fillRect(m, 89, yy, 91, yy, null, P.DIRT);
    // 단단한 바닥 = 알 수 없는 바닥 (위키 체력 750M). 부수면 오른쪽 아래로 잊혀진 동굴 길이 열림
    fillRect(m, 94, 4, 101, 9, null, P.STONE);
    m.props.push({ type: 'hardFloor', x: 98, y: 7, w: 8, h: 6, flag: 'oblivionOpen' });
    m.props.push({ type: 'caveMouth', x: W - 1.5, y: 7 });
    m.labels.push({ x: 98, y: 3, text: '단단한 바닥' });
    door(m, 'R', 7, 'forgottenCave');
    fillRect(m, 102, 5, W - 2, 8, T.FLOOR, P.STONE);
    for (let x = 102; x < W; x++) { m.set(x, 4, T.WALL); m.set(x, 9, T.WALL); }
    const seal = [];
    for (let y = 5; y <= 8; y++) for (const x of [103, 104]) { m.set(x, y, T.GATE); seal.push([x, y]); }
    m.gates.push({ tiles: seal, flag: 'oblivionOpen', bars: false, inPt: { x: 107, y: 7 } }); // 다시 막혀도 잊혀진 동굴 쪽에서는 나올 수 있음
    m.props.push({ type: 'sealRock', x: 104, y: 7, flag: 'oblivionOpen' });
    m.bossRooms.push({ m: 'unknownFloor', lv: [110, 110], rect: { x0: 93, y0: 3, x1: 102, y1: 10 }, cx: 98, cy: 7, flag: 'oblivionOpen', opens: true, once: true, relock: 60,
      openMsg: '알 수 없는 바닥이 부서졌다! 아래로 잊혀진 동굴 길이 열렸어요 (1분 뒤 다시 생겨요)' });
    hill(m, 24, 9, 7, 2); hill(m, 60, 36, 8, 2.25); hill(m, 74, 8, 6, 1.75); hill(m, 40, 38, 6, 1.5);
    const caps = ['#4ad8ff', '#c06aff', '#ff6ac8', '#6aff9a'];
    const list = [];
    for (let k = 0; k < 26; k++) list.push([4 + rng() * (W - 8), 3 + rng() * (H - 6), { s: 0.7 + rng() * 0.9, cap: caps[k % 4], glow: true, rot: rng() * 6 }]);
    placeAll(m, 'giantShroom', list, 3, 3);
    placeAll(m, 'bigTree', [[10, 4], [34, 3], [58, 4], [104, 20], [8, 42], [30, 43], [72, 43], [104, 36]].map(([x, yy], k) => [x, yy, { s: 0.9 + (k % 3) * 0.2, kind: 'nightTree', rot: k * 1.4 }]), 3, 3);
    return { start: { x: 2, y: mid }, rough: 5, keep: (x, y) => x > 90 && y < 12 };
  },
  // 폐허 미궁: 무너진 돌벽 미로 (언데드 영혼체). 오른쪽 아래 무너진 마당(입구), 오른쪽 위 크람푸스 방
  ruins(m, rng) {
    const W = m.w, H = m.h;
    door(m, 'B', 80, 'mushroom');
    const CW = 11, CH = 10, X0 = 2, Y0 = 2, S = 6, XE = X0 + CW * S;
    fillRect(m, 1, 1, XE - 1, H - 2, T.WALL);
    const cell = (cx, cy) => fillRect(m, X0 + cx * S, Y0 + cy * S, X0 + cx * S + 3, Y0 + cy * S + 3, T.FLOOR);
    const seen = new Set(['10,8']), st = [[10, 8]];
    cell(10, 8);
    while (st.length) {
      const [cx, cy] = st[st.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [cx + dx, cy + dy]).filter(([x, y]) => x >= 0 && y >= 0 && x < CW && y < CH && !seen.has(x + ',' + y));
      if (!nb.length) { st.pop(); continue; }
      const [nx, ny] = nb[Math.floor(rng() * nb.length)];
      seen.add(nx + ',' + ny); cell(nx, ny);
      fillRect(m, X0 + Math.min(cx, nx) * S, Y0 + Math.min(cy, ny) * S, X0 + Math.max(cx, nx) * S + 3, Y0 + Math.max(cy, ny) * S + 3, T.FLOOR);
      st.push([nx, ny]);
    }
    for (let k = 0; k < 22; k++) {
      const cx = Math.floor(rng() * (CW - 1)), cy = Math.floor(rng() * (CH - 1));
      if (rng() < 0.5) fillRect(m, X0 + cx * S + 4, Y0 + cy * S, X0 + cx * S + 5, Y0 + cy * S + 3, T.FLOOR);
      else fillRect(m, X0 + cx * S, Y0 + cy * S + 4, X0 + cx * S + 3, Y0 + cy * S + 5, T.FLOOR);
    }
    // 크람푸스 방 (오른쪽 위): 미로에서 들어감
    const by1 = 21;
    for (let x = XE; x < W; x++) m.set(x, by1, T.WALL);
    m.bossRooms.push({ ...AREAS.ruins.boss, rect: { x0: XE + 1, y0: 1, x1: W - 2, y1: by1 - 1 }, cx: (XE + 1 + W - 2) / 2 + 0.5, cy: by1 / 2, flag: 'boss_ruins' });
    fillRect(m, XE - 2, Y0 + S, XE + 1, Y0 + S + 3, T.FLOOR);                    // 미로 → 크람푸스 방
    for (const r of [5, 7, 9]) fillRect(m, XE - 2, Y0 + r * S, XE + 1, Y0 + r * S + 3, T.FLOOR); // 미로 ↔ 마당
    for (let yy = 1; yy < H - 1; yy++) for (let x = 1; x < XE; x++) if (m.get(x, yy) === T.WALL) m.topOv[yy * W + x] = 2.2 + noise2(x * 0.4, yy * 0.4, 51) * 1.6;
    for (const [x, yy] of [[XE + 3, 3], [W - 4, 3], [XE + 3, by1 - 3], [W - 4, by1 - 3]]) { m.block(x, yy); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: yy + 0.5, blue: true }); }
    placeAll(m, 'ruinColumn', [[72, 28], [86, 30], [74, 42], [88, 44], [70, 52], [86, 54]].map(([x, yy], k) => [x, yy, { broken: k % 2 === 1, tall: 5 + k % 3 }]), 2, 2);
    return { start: { x: 80, y: H - 3 }, rough: 0 };
  },
  // 루나캐슬: 성 안 큰 홀. 붉은 융단과 금빛 기둥, 끝에 왕좌 방(더 할루시네이션). 만든 뒤 좌우를 뒤집음 → 오른쪽이 루나아크 계단
  royal(m, rng) {
    const W = m.w, H = m.h, mid = 23;
    door(m, 'L', mid, 'luna');
    fillRect(m, 1, mid - 2, W - 33, mid + 1, null, P.RED);         // 붉은 융단 → 왕좌 방 입구
    fillRect(m, W - 36, mid - 2, W - 33, 34, null, P.RED);
    fillRect(m, W - 36, 31, W - 29, 34, null, P.RED);
    for (let x = 6; x < W - 38; x += 7) for (const y of [mid - 5, mid + 4]) { m.block(x, y); m.props.push({ type: 'royalPillar', x: x + 0.5, y: y + 0.5 }); }
    for (let x = 10; x < W - 34; x += 14) for (const y of [6, H - 7]) { m.block(x, y); m.props.push({ type: 'moonLamp', x: x + 0.5, y: y + 0.5, gold: true }); }
    bossRoomBR(m, AREAS.royal, 'royal', { w: 28, h: 22 });
    prop(m, 'throne', W - 5, H - 12, 3, 4);
    for (const [x, y] of [[W - 25, H - 18], [W - 25, H - 5], [W - 10, H - 18], [W - 10, H - 5]]) { m.block(x, y); m.props.push({ type: 'royalPillar', x: x + 0.5, y: y + 0.5 }); }
    return { start: { x: 2, y: mid }, rough: 0 };
  },
  // 파라다이스: 옛 황혼의 「무」의 달빛 회관. 달밤의 벚꽃 정원. 아래 = 대악지, 뒤(위) = 청악관
  paradise(m, rng) {
    const W = m.w, H = m.h, cx = 20, ry = 34;
    door(m, 'R', ry, 'darkland');
    door(m, 'T', cx, 'cheongak');
    door(m, 'L', 38, 'cliffMine');
    // 무사들이 있는 곳 아래 구석: 어두운 벽 → 사무라이들의 성배가 있으면 지나감 (벚꽃의 낙인)
    //   (영상: 「여기 들어오면 공간이 있죠. 여기서 F를 눌러」) → 구석 공간에서 F로 들어감
    { const gt = []; for (let x = 94; x <= 97; x++) { m.set(x, H - 7, T.GATE); gt.push([x, H - 7]); } m.gates.push({ tiles: gt, need: '사무라이들의 성배', black: true, color: '#1a1030' });
      fillRect(m, 93, H - 6, 98, H - 2, T.FLOOR); for (let y = H - 7; y <= H - 2; y++) { m.set(92, y, T.WALL); m.set(99, y, T.WALL); } fillRect(m, 93, H - 7, 93, H - 7, T.WALL); fillRect(m, 98, H - 7, 98, H - 7, T.WALL);
      m.npcs.push({ id: 'smEnter', name: '벚꽃의 낙인', x: 96, y: H - 3.5, noBody: true, verb: '들어가기' }); m.sakuraBack = { x: 96, y: H - 4 }; }
    fillRect(m, 1, 36, cx, 39, null, P.STONE);
    m.labels.push({ x: 6, y: 34, text: '← 절벽 광산' });
    addSpawnPt(m, W - 8.5, ry - 6.5, 'disc');
    m.npcs.push({ id: 'paradiseNpc', name: '파라다이스 무사', x: W - 8.5, y: ry + 5.5, color: '#f2c6d8', talk: '어떻게 너가 우리 비전 기술을 익혔지?' });
    fillRect(m, cx - 2, ry - 2, W - 2, ry + 1, null, P.STONE);     // 대악지에서 들어오는 돌길
    fillRect(m, cx - 2, 1, cx + 1, ry + 1, null, P.STONE);          // 청악관 가는 돌길
    fillRect(m, 10, 13, cx, 16, null, P.STONE);                     // 누각 가는 길
    // 연못 + 판자 다리
    fillRect(m, 44, 10, 74, 24, T.LIQUID, P.WATER);
    for (let k = 0; k < 20; k++) m.paintAt(45 + Math.floor(rng() * 29), 11 + Math.floor(rng() * 13), P.LILY);
    fillRect(m, 57, 8, 60, 26, T.FLOOR, P.PLANK);
    fillRect(m, 57, 27, 60, ry - 3, null, P.STONE);
    prop(m, 'moonHall', 6, 15, 8, 14);
    for (const y of [6, 20]) { m.block(cx - 3, y); m.block(cx + 2, y); m.props.push({ type: 'torii', x: cx, y: y + 0.5, ry: Math.PI / 2 }); }
    for (const x of [40, 84]) { m.block(x, ry - 3); m.block(x, ry + 2); m.props.push({ type: 'torii', x: x + 0.5, y: ry }); }
    for (let x = 28; x < W - 4; x += 8) for (const y of [ry - 4, ry + 3]) if (m.get(x, y) === T.FLOOR && !m.paint[y * W + x]) { m.block(x, y); m.props.push({ type: 'stoneLantern', x: x + 0.5, y: y + 0.5 }); }
    for (let y = 4; y < ry - 4; y += 7) for (const x of [cx - 5, cx + 4]) if (m.get(x, y) === T.FLOOR && !m.paint[y * W + x]) { m.block(x, y); m.props.push({ type: 'stoneLantern', x: x + 0.5, y: y + 0.5 }); }
    hill(m, 34, 42, 6, 1.5); hill(m, 88, 12, 8, 2.25); hill(m, 70, 42, 6, 1.5);
    const trees = [];
    for (let k = 0; k < 30; k++) trees.push([4 + rng() * (W - 8), 3 + rng() * (H - 6), { s: 0.75 + rng() * 0.5, kind: 'sakura', rot: rng() * 6 }]);
    placeAll(m, 'bigTree', trees, 3, 3);
    return { start: { x: W - 3, y: ry }, rough: 5, keep: (x, y) => x < 11 || (x > W - 14 && Math.abs(y - ry) < 9) || (y > 33 && x < cx + 2) || (y > H - 10 && x > 88) };
  },
  // 눈보라 계곡터: 양쪽이 높은 눈 절벽인 골짜기. 눈길 세 갈래 (아래 대악지, 왼쪽 무너진 폐허, 오른쪽 감시요새)
  blizzard(m, rng) {
    const W = m.w, H = m.h, cx = 55, my = 23;
    door(m, 'B', cx, 'darkland');
    door(m, 'L', my, 'fallenRuins');
    door(m, 'R', my, 'watchFort');
    fillRect(m, cx - 2, my - 2, cx + 1, H - 2, null, P.SNOWPATH);
    fillRect(m, 1, my - 2, W - 2, my + 1, null, P.SNOWPATH);
    // 위쪽 높은 눈 절벽 + 아래 양쪽 언덕
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (m.get(x, y) !== T.FLOOR || m.paint[i]) continue;
      if (y < 12 + noise2(x * 0.09, 1.7, 61) * 5) m.dh[i] = 2.5;
    }
    ramp(m, 20, 9, 24, my - 3, 2.5, 0, 'y');
    ramp(m, 86, 9, 90, my - 3, 2.5, 0, 'y');
    hill(m, 22, 36, 9, 2); hill(m, 88, 36, 9, 2);
    // 얼어붙은 연못
    fillCircle(m, 30, 34, 5, T.LIQUID, P.ICEWATER);
    fillCircle(m, 80, 34, 4, T.LIQUID, P.ICEWATER);
    for (const [x, y, rx, ry, hh] of [[10, 40, 3, 2, 6], [100, 40, 3, 2, 6], [44, 36, 2, 2, 5], [68, 38, 2, 2, 5]]) mesa(m, rng, x, y, rx, ry, hh);
    const trees = [];
    for (let k = 0; k < 34; k++) trees.push([4 + rng() * (W - 8), 3 + rng() * (H - 6), { s: 0.8 + rng() * 0.5, kind: 'snowPine', rot: rng() * 6 }]);
    placeAll(m, 'bigTree', trees, 2, 2);
    m.labels.push({ x: 8, y: my - 4, text: '← 무너진 폐허' });
    m.labels.push({ x: W - 9, y: my - 4, text: '감시요새 →' });
    return { start: { x: cx, y: H - 3 }, rough: 4, keep: (x, y) => x < 6 || x > W - 7 };
  },
  // 무너진 폐허: 눈에 묻힌 옛 궁의 무너진 홀. 겨울여왕을 지키는 얼어붙은 핏빛
  fallenRuins(m, rng) {
    const W = m.w, H = m.h, my = 25, gx = W - 12;
    door(m, 'R', my, 'blizzard');
    fillRect(m, gx, my - 2, W - 2, my + 1, null, P.SNOWPATH);
    for (let y = 1; y < H - 1; y++) m.set(gx, y, T.WALL);
    fillRect(m, gx, my - 2, gx, my + 1, T.FLOOR);
    const R = { x0: 2, y0: 2, x1: gx - 2, y1: H - 3 };
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.BRICK);
    fillRect(m, R.x0 + 4, my - 2, R.x1, my + 1, null, P.SNOWPATH);
    m.bossRooms.push({ ...AREAS.fallenRuins.boss, rect: R, cx: (R.x0 + R.x1) / 2 + 0.5, cy: my, flag: 'boss_fallenRuins' });
    // 무너진 기둥 두 줄, 부서진 벽 조각
    for (let x = 8; x < gx - 4; x += 8) for (const y of [8, H - 9]) { m.block(x, y); m.props.push({ type: 'ruinColumn', x: x + 0.5, y: y + 0.5, broken: (x / 8) % 2 === 0, tall: 5 }); }
    for (const [x, y] of [[6, 16], [44, 34], [20, 38], [40, 12]]) fillRect(m, x, y, x + 2, y, T.WALL);
    for (const [x, y] of [[4, 4], [gx - 4, 4], [4, H - 5], [gx - 4, H - 5]]) { m.block(x, y); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: y + 0.5, blue: true }); }
    prop(m, 'throne', 5, my, 3, 4);
    return { start: { x: W - 3, y: my }, rough: 0 };
  },
  // 감시요새: 얼음 성벽과 망루로 둘러싼 요새. 마당 가운데 아르카나
  watchFort(m, rng) {
    const W = m.w, H = m.h, my = 25, gx = 12;
    door(m, 'L', my, 'blizzard');
    fillRect(m, 1, my - 2, gx, my + 1, null, P.SNOWPATH);
    for (let y = 1; y < H - 1; y++) m.set(gx, y, T.WALL);
    fillRect(m, gx, my - 2, gx, my + 1, T.FLOOR);
    for (let y = 1; y < H - 1; y++) for (let x = gx; x < W - 1; x++) if (m.get(x, y) === T.WALL) m.topOv[y * W + x] = 5;
    const R = { x0: gx + 2, y0: 2, x1: W - 3, y1: H - 3 };
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.STONE);
    m.bossRooms.push({ ...AREAS.watchFort.boss, rect: R, cx: (R.x0 + R.x1) / 2 + 0.5, cy: my, flag: 'boss_watchFort' });
    for (const [x, y] of [[gx + 3, 3], [W - 4, 3], [gx + 3, H - 4], [W - 4, H - 4]]) { m.block(x, y); m.block(x + 1, y); m.block(x, y + 1); m.block(x + 1, y + 1); m.props.push({ type: 'fortTower', x: x + 1, y: y + 1 }); }
    for (const y of [my - 4, my + 3]) { m.block(gx + 2, y); m.props.push({ type: 'darkBrazier', x: gx + 2.5, y: y + 0.5, blue: true }); }
    for (const [x, y] of [[30, 12], [50, 12], [30, 38], [50, 38]]) { m.block(x, y); m.props.push({ type: 'moonLamp', x: x + 0.5, y: y + 0.5 }); }
    placeAll(m, 'bigTree', [[4, 6], [6, 42], [4, 34], [8, 14]].map(([x, y], k) => [x, y, { s: 0.9, kind: 'snowPine', rot: k }]), 2, 2);
    return { start: { x: 2, y: my }, rough: 0 };
  },

  // ---------------- 절벽 광산: 푸른 수정이 박힌 절벽 아래 광산 ----------------
  cliffMine(m, rng) {
    const W = m.w, H = m.h, my = 38;
    door(m, 'R', my, 'paradise');
    fillRect(m, 6, my - 2, W - 2, my + 1, null, P.DIRT);
    fillRect(m, 40, 6, 43, my, null, P.DIRT);
    m.npcs.push({ id: 'miner', name: '채광의 고수', x: W - 8.5, y: my - 4.5, color: '#8a6a3a',
      sellSkill: { id: '채굴의 정석', cost: { '마나석': 500, '마력 정수': 100 } } });
    addSpawnPt(m, W - 8.5, my + 4.5, 'disc');
    // 뒤(위)는 높은 절벽 층 → 경사로로 올라감
    for (let y = 1; y < 15; y++) for (let x = 1; x < W - 1; x++) if (m.get(x, y) === T.FLOOR && !m.paint[y * W + x]) m.dh[y * W + x] = 2;
    fillRect(m, 40, 1, 43, 15, null, P.DIRT);
    ramp(m, 40, 13, 43, 20, 2, 0, 'y');
    for (let y = 1; y < 15; y++) for (let x = 40; x <= 43; x++) m.dh[y * W + x] = 2;
    for (const [x, y, rx, ry, hh] of [[14, 24, 3, 2, 6], [66, 26, 3, 2, 6], [26, 30, 2, 2, 5], [56, 22, 2, 2, 5]]) mesa(m, rng, x, y, rx, ry, hh);
    const cr = [];
    for (let k = 0; k < 22; k++) cr.push([3 + rng() * (W - 6), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.8, color: k % 3 ? '#4aa8ff' : '#9ae8ff', rot: rng() * 6 }]);
    placeAll(m, 'crystalCluster', cr, 2, 2);
    m.labels.push({ x: W - 8.5, y: my - 6.5, text: '채광의 고수' });
    return { start: { x: W - 3, y: my }, rough: 4, keep: (x, y) => x > W - 14 || (x >= 39 && x <= 44) };
  },
  // ---------------- 알 수 없음: 안개 뒤 조용한 호수. 호수 속으로 내려가면 아틀란티스 ----------------
  unknownLake(m, rng) {
    const W = m.w, H = m.h, my = 20;
    door(m, 'R', my, 'lunaHall');
    door(m, 'L', my, 'atlantis');
    fillCircle(m, 30, my, 15, T.LIQUID, P.WATER);
    fillRect(m, 1, my - 2, W - 2, my + 1, T.FLOOR, P.PLANK);         // 호수를 가로지르는 판자 다리
    fillRect(m, 1, my - 2, 6, my + 1, null, P.ABYSS);                // 물속으로 내려가는 소용돌이
    m.props.push({ type: 'whirlpool', x: 4, y: my });
    m.labels.push({ x: 8, y: my - 3.5, text: '↓ 호수 속 (아틀란티스)' });
    for (let k = 0; k < 18; k++) m.paintAt(18 + Math.floor(rng() * 24), 7 + Math.floor(rng() * 26), P.LILY);
    placeAll(m, 'giantShroom', [[56, 8], [60, 30], [50, 34], [12, 4], [10, 36], [52, 6]].map(([x, y], k) => [x, y, { s: 0.5 + (k % 3) * 0.15, cap: '#8aa8c8', rot: k }]), 2, 2);
    return { start: { x: W - 3, y: my }, rough: 3, keep: (x, y) => Math.abs(y - my) < 4 };
  },
  // ---------------- 아틀란티스: 바다 밑 무너진 도시. 조개들 ----------------
  atlantis(m, rng) {
    const W = m.w, H = m.h, my = 25, cx = 52;
    door(m, 'R', my, 'unknownLake');
    door(m, 'B', cx, 'atlDeep');
    addSpawnPt(m, W - 9.5, my - 5.5, 'disc');
    fillRect(m, 4, my - 2, W - 2, my + 1, null, P.BRICK);
    fillRect(m, cx - 2, my, cx + 1, H - 2, null, P.BRICK);
    fillCircle(m, cx, my, 7, null, P.BRICK);
    m.props.push({ type: 'stage', x: cx + 0.5, y: my + 0.5, r: 5 });
    for (let x = 10; x < W - 8; x += 9) for (const y of [my - 5, my + 4]) if (Math.abs(x - cx) > 8) { m.block(x, y); m.props.push({ type: 'ruinColumn', x: x + 0.5, y: y + 0.5, broken: (x / 9) % 2 < 1, tall: 6 }); }
    const co = [];
    for (let k = 0; k < 30; k++) co.push([3 + rng() * (W - 6), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.8, color: ['#ff6a8a', '#ffa04a', '#c06aff', '#4ae0c8'][k % 4], rot: rng() * 6 }]);
    placeAll(m, 'coral', co, 2, 2);
    hill(m, 20, 10, 7, 1.5); hill(m, 84, 40, 8, 1.75); hill(m, 18, 40, 6, 1.25);
    m.labels.push({ x: cx + 0.5, y: H - 4, text: '↓ 구멍 (관문)' });
    return { start: { x: W - 3, y: my }, rough: 5, keep: (x, y) => Math.abs(y - my) < 4 || Math.abs(x - cx) < 4 || x > W - 14 };
  },
  // ---------------- 해저: 구멍 아래 넓은 바닥. 왼쪽 방에 해저 감시자 오웬, 아래로 1·2·3관문이 따로따로, 오른쪽 광산 ----------------
  atlDeep(m, rng) {
    const W = m.w, H = m.h, cx = 50, my = 22, GX = [40, 82, 124];
    door(m, 'T', cx, 'atlantis');
    GX.forEach((x, i) => door(m, 'B', x, 'atlGate' + (i + 1)));
    door(m, 'R', my, 'atlMine');
    fillRect(m, cx - 2, 1, cx + 1, my + 1, null, P.BRICK);
    fillRect(m, 34, my - 2, W - 2, my + 1, null, P.BRICK);
    GX.forEach((x, i) => {
      fillRect(m, x - 2, my, x + 1, H - 2, null, P.BRICK);
      m.labels.push({ x: x + 0.5, y: H - 4, text: `↓ ${i + 1}관문` });
      for (const s of [-4, 3]) { m.block(x + s, H - 6); m.props.push({ type: 'darkBrazier', x: x + s + 0.5, y: H - 5.5, blue: true }); }
    });
    // 오웬의 방 (왼쪽, 벽 + 오른쪽 입구)
    const R = { x0: 2, y0: 4, x1: 30, y1: H - 5 };
    for (let y = R.y0 - 1; y <= R.y1 + 1; y++) m.set(R.x1 + 1, y, T.WALL);
    for (let x = 1; x <= R.x1 + 1; x++) { m.set(x, R.y0 - 1, T.WALL); m.set(x, R.y1 + 1, T.WALL); }
    fillRect(m, R.x1 + 1, my - 2, R.x1 + 1, my + 1, T.FLOOR);
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.ABYSS);
    fillRect(m, R.x1 + 1, my - 2, cx, my + 1, null, P.BRICK);
    m.bossRooms.push({ ...AREAS.atlDeep.boss, rect: R, cx: (R.x0 + R.x1) / 2 + 0.5, cy: my, flag: 'boss_atlDeep' });
    for (const [x, y] of [[R.x0 + 2, R.y0 + 2], [R.x1 - 2, R.y0 + 2], [R.x0 + 2, R.y1 - 2], [R.x1 - 2, R.y1 - 2]]) { m.block(x, y); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: y + 0.5, blue: true }); }
    const co = [];
    for (let k = 0; k < 16; k++) co.push([34 + rng() * (W - 38), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.7, color: ['#ff6a8a', '#c06aff', '#4ae0c8'][k % 3], rot: rng() * 6 }]);
    placeAll(m, 'coral', co, 2, 2);
    m.labels.push({ x: W - 8, y: my - 3.5, text: '광산 →' });
    return { start: { x: cx, y: 2 }, rough: 0 };
  },
  atlGate1(m, rng) { return seaGate(m, rng, 'atlGate1', 'atlDeep', null, '#c83a2a'); },
  atlGate2(m, rng) { return seaGate(m, rng, 'atlGate2', 'atlDeep', null, '#1a6ab0'); },
  atlGate3(m, rng) { return seaGate(m, rng, 'atlGate3', 'atlDeep', null, '#ffd24a'); },
  // ---------------- 아틀란티스 광산 ----------------
  atlMine(m, rng) {
    const W = m.w, H = m.h, my = 22;
    door(m, 'L', my, 'atlDeep');
    fillRect(m, 1, my - 2, W - 6, my + 1, null, P.DIRT);
    fillRect(m, 38, 2, 41, my, null, P.DIRT);
    const cr = [];
    for (let k = 0; k < 20; k++) cr.push([3 + rng() * (W - 6), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.8, color: k % 2 ? '#6a4aff' : '#3a2a8a', rot: rng() * 6 }]);
    placeAll(m, 'crystalCluster', cr, 2, 2);
    return { start: { x: 2, y: my }, rough: 4, keep: (x, y) => x < 6 };
  },
  // ---------------- 잊혀진 동굴: 망각화로 가는 어두운 통로 (몬스터 없음) ----------------
  forgottenCave(m, rng) {
    const W = m.w, H = m.h, my = 14, cx = 50;
    door(m, 'L', my, 'mushroom');
    door(m, 'B', cx, 'oblivion');
    let y = my;
    for (let x = 1; x <= cx; x++) { y += Math.round((noise2(x * 0.1, 3.3, 71) - 0.5) * 1.2); y = Math.max(8, Math.min(20, y)); fillRect(m, x, y - 1, x + 1, y + 1, null, P.DIRT); }
    fillRect(m, cx - 1, y - 1, cx + 1, H - 2, null, P.DIRT);
    for (let x = 8; x < W - 4; x += 10) { m.block(x, 4); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: 4.5, blue: false }); }
    m.labels.push({ x: 10, y: 5, text: '잊혀진 동굴' });
    return { start: { x: 2, y: my }, rough: 3, keep: (x, yy) => x < 5 || Math.abs(x - cx) < 4 };
  },
  // ---------------- 망각화: 기억이 지워진 보랏빛 공간 ----------------
  oblivion(m, rng) {
    const W = m.w, H = m.h, cx = 30, my = 25;
    door(m, 'T', cx, 'forgottenCave');
    door(m, 'R', my, 'silence');
    door(m, 'B', 70, 'abandonedMine');
    addSpawnPt(m, cx + 6.5, 6.5, 'disc');
    fillRect(m, cx - 2, 1, cx + 1, my, null, P.ABYSS);
    fillRect(m, cx - 2, my - 2, W - 2, my + 1, null, P.ABYSS);
    fillRect(m, 68, my, 71, H - 2, null, P.ABYSS);
    const cr = [];
    for (let k = 0; k < 26; k++) cr.push([3 + rng() * (W - 6), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.9, color: k % 2 ? '#8a4aff' : '#c8b8ff', rot: rng() * 6 }]);
    placeAll(m, 'crystalCluster', cr, 2, 2);
    for (const [x, y, rx, ry, hh] of [[14, 40, 3, 2, 5], [96, 10, 3, 2, 5], [50, 40, 2, 2, 4], [86, 40, 2, 2, 4]]) mesa(m, rng, x, y, rx, ry, hh);
    m.labels.push({ x: W - 9, y: my - 3.5, text: '침묵이 깨어나는 곳 →' }); m.labels.push({ x: 70.5, y: H - 4, text: '↓ 버려진 폐광' });
    return { start: { x: cx, y: 2 }, rough: 4, keep: (x, y) => Math.abs(x - cx) < 4 || Math.abs(y - my) < 4 };
  },
  // ---------------- 침묵이 깨어나는 곳: 망각화 파수꾼 칼드라크 ----------------
  silence(m, rng) {
    const W = m.w, H = m.h, my = 22;
    door(m, 'L', my, 'oblivion');
    door(m, 'R', my, 'throne');
    fillRect(m, 1, my - 2, W - 2, my + 1, null, P.ABYSS);
    const R = { x0: 8, y0: 3, x1: W - 9, y1: H - 4 };
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.BRICK);
    m.bossRooms.push({ ...AREAS.silence.boss, rect: R, cx: (R.x0 + R.x1) / 2 + 0.5, cy: my, flag: 'boss_silence' });
    for (const [x, y] of [[R.x0 + 2, R.y0 + 2], [R.x1 - 2, R.y0 + 2], [R.x0 + 2, R.y1 - 2], [R.x1 - 2, R.y1 - 2]]) { m.block(x, y); m.props.push({ type: 'darkBrazier', x: x + 0.5, y: y + 0.5, blue: true }); }
    return { start: { x: 2, y: my }, rough: 0 };
  },
  // ---------------- 망각화 알현실: 동굴 가장 깊은 곳, 망각화 수호자 ----------------
  throne(m, rng) {
    const W = m.w, H = m.h, my = 25;
    door(m, 'L', my, 'silence');
    const R = { x0: 8, y0: 3, x1: W - 3, y1: H - 4 };
    for (let y = 1; y < H - 1; y++) m.set(R.x0 - 2, y, T.WALL);
    fillRect(m, R.x0 - 2, my - 2, R.x0 - 2, my + 1, T.FLOOR);
    fillRect(m, 1, my - 2, R.x0, my + 1, null, P.ABYSS);
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.BRICK);
    m.bossRooms.push({ ...AREAS.throne.boss, rect: R, cx: (R.x0 + R.x1) / 2 + 0.5, cy: my, flag: 'boss_throne' });
    for (let x = R.x0 + 4; x < R.x1 - 4; x += 8) for (const y of [R.y0 + 3, R.y1 - 3]) { m.block(x, y); m.props.push({ type: 'ruinColumn', x: x + 0.5, y: y + 0.5, broken: false, tall: 7 }); }
    prop(m, 'throne', W - 5, my, 3, 4);
    return { start: { x: 2, y: my }, rough: 0 };
  },
  // ---------------- 버려진 폐광: 숨막히는 폐광. 거석상·마나비스무트 ----------------
  abandonedMine(m, rng) {
    const W = m.w, H = m.h, cx = 42;
    door(m, 'T', cx, 'oblivion');
    fillRect(m, cx - 2, 1, cx + 1, H - 2, null, P.DIRT);
    fillRect(m, 4, 24, W - 5, 27, null, P.DIRT);
    const cr = [];
    for (let k = 0; k < 18; k++) cr.push([3 + rng() * (W - 6), 3 + rng() * (H - 6), { s: 0.6 + rng() * 0.8, color: k % 2 ? '#8a4aff' : '#ffffff', rot: rng() * 6 }]);
    placeAll(m, 'crystalCluster', cr, 2, 2);
    return { start: { x: cx, y: 2 }, rough: 4, keep: (x, y) => Math.abs(x - cx) < 4 };
  },
  // 청악관: 파라다이스 뒤의 큰 누각 마당. 가운데 둥근 무대에 파라다이스 수장
  cheongak(m, rng) {
    const W = m.w, H = m.h, cx = 30;
    door(m, 'B', cx, 'paradise');
    door(m, 'L', 16, 'palace');
    // 파수 뒤 봉인된 문: 해방의 부적을 쓰면 열림 → 정적의 낙원 (나갔다 오면 다시 닫힘)
    door(m, 'T', cx, 'silentParadise');
    fillRect(m, cx - 2, 1, cx + 1, 1, T.FLOOR);
    const seal = [];
    for (let x = cx - 2; x <= cx + 1; x++) { m.set(x, 2, T.GATE); seal.push([x, 2]); }
    m.gates.push({ tiles: seal, flag: 'key_silentParadise' });
    m.npcs.push({ id: 'key_silentParadise', name: '봉인된 문', x: cx + 4.5, y: 4.5, color: '#ff8ac8', useItem: '해방의 부적', flag: 'key_silentParadise',
      openMsg: '해방의 부적으로 봉인된 문이 열렸어요! 정적의 낙원으로 가세요 (나갔다 오면 다시 닫혀요)' });
    m.labels.push({ x: cx + 0.5, y: 0.8, text: '정적의 낙원 (해방의 부적 필요)' });
    m.labels.push({ x: 2.5, y: 13, text: '← 수장의 궁전' });
    fillRect(m, cx - 2, H - 12, cx + 1, H - 2, null, P.STONE);
    // 보스 마당 담장 (아래 가운데만 열림)
    const x0 = 6, x1 = W - 7, y0 = 3, y1 = H - 13;
    for (let x = x0 - 1; x <= x1 + 1; x++) { m.set(x, y0 - 1, T.WALL); m.set(x, y1 + 1, T.WALL); }
    for (let y = y0 - 1; y <= y1 + 1; y++) { m.set(x0 - 1, y, T.WALL); m.set(x1 + 1, y, T.WALL); }
    fillRect(m, cx - 2, y1 + 1, cx + 1, y1 + 1, T.FLOOR);
    for (const [x, y] of seal) m.set(x, y, T.GATE); // 담장 위에 봉인된 문
    fillRect(m, x0, y0, x1, y1, null, P.BRICK);
    m.props.push({ type: 'stage', x: cx + 0.5, y: (y0 + y1) / 2 + 0.5, r: 8 });
    m.bossRooms.push({ ...AREAS.cheongak.boss, rect: { x0, y0, x1, y1 }, cx: cx + 0.5, cy: (y0 + y1) / 2 + 0.5, flag: 'boss_cheongak' });
    for (const [px, py] of [[x0 + 2, y0 + 2], [x1 - 2, y0 + 2], [x0 + 2, y1 - 2], [x1 - 2, y1 - 2]]) { m.block(px, py); m.props.push({ type: 'stoneLantern', x: px + 0.5, y: py + 0.5 }); }
    prop(m, 'pagoda', 3, H - 6, 4, 4);
    prop(m, 'pagoda', W - 4, H - 6, 4, 4);
    placeAll(m, 'bigTree', [[12, H - 6], [48, H - 6], [20, H - 4], [40, H - 4]].map(([x, y], k) => [x, y, { s: 0.8, kind: 'sakura', rot: k * 1.7 }]), 3, 3);
    return { start: { x: cx, y: H - 3 }, rough: 0 };
  },
  // 수장의 궁전: 아래 입구 마당(용력석 문) → 위로 긴 궁전 복도. 검은 벽은 돌진 기술로만 뚫림, 칸마다 빨간 베기 패턴
  //   꼭대기 층(빨간 카펫)의 제단에서 해방의 부적
  palace(m, rng) {
    const W = m.w, H = m.h, cx = 20;
    const c0 = cx - 4, c1 = cx + 3;                 // 복도 (8칸 폭)
    fillRect(m, 1, 1, W - 2, H - 2, T.WALL);
    // 입구 마당
    fillRect(m, 4, H - 13, W - 2, H - 2, T.FLOOR, P.STONE);
    door(m, 'R', H - 7, 'cheongak');
    // 입구 문 (용력석)
    const gy = H - 14, gt = [];
    for (let x = c0; x <= c1; x++) { m.set(x, gy, T.GATE); gt.push([x, gy]); }
    m.gates.push({ tiles: gt, flag: 'key_palace' });
    m.npcs.push({ id: 'key_palace', name: '수장의 궁전 입구', x: c1 + 3.5, y: gy + 2.5, color: '#b08aff', useItem: '용력석', flag: 'key_palace',
      openMsg: '용력석을 넣었어요! 궁전 문이 열렸어요. 패턴에 한 번 맞으면 입구로 돌아가요 (나갔다 오면 다시 닫혀요)' });
    m.labels.push({ x: cx + 0.5, y: gy + 4, text: '수장의 궁전 (용력석 필요)' });
    // 복도
    fillRect(m, c0, 2, c1, gy - 1, T.FLOOR, P.BRICK);
    // 꼭대기 층: 빨간 카펫
    fillRect(m, c0 - 6, 2, c1 + 6, 8, T.FLOOR, P.BRICK);
    fillRect(m, cx - 1, 2, cx, gy - 1, null, P.RED);
    m.npcs.push({ id: 'palaceAltar', name: '해방의 부적 제단', x: cx + 0.5, y: 3.5, color: '#ff4a6a' });
    // 검은 벽 (돌진 기술로만 지나감)
    for (const wy of [gy - 11, gy - 22, gy - 33]) {
      const bt = [];
      for (let x = c0; x <= c1; x++) { m.set(x, wy, T.GATE); bt.push([x, wy]); }
      m.gates.push({ tiles: bt, flag: 'palaceWall', dash: true, black: true });
    }
    // 빨간 베기 패턴: 복도를 가로지르는 띠 (경고 0.8초 → 벰)
    m.hazards = [];
    const band = (y, per, off) => m.hazards.push({ x0: c0, x1: c1 + 1, y0: y, y1: y + 2, per, off });
    for (let k = 0; k < 4; k++) {
      const top = gy - 11 * (k + 1) + 1;
      band(top + 2, 2.4, 0.0 + k * 0.3);
      band(top + 6, 2.4, 1.2 + k * 0.3);
    }
    for (const [px, py] of [[c0 - 4, 4], [c1 + 4, 4]]) { m.block(px, py); m.props.push({ type: 'stoneLantern', x: px + 0.5, y: py + 0.5 }); }
    m.palaceStart = { x: cx + 0.5, y: gy + 3 };
    return { start: { x: W - 3, y: H - 7 }, rough: 0 };
  },
  // 홍월단: 위 길목(무사관) → 푸른 불 석등이 선 돌 복도(숨겨진 공간) → 단단한 벽 → 보랏빛 폐허 마당
  hongwol(m, rng) {
    const W = m.w, H = m.h, cx = 32, wy = 20;
    fillRect(m, 1, 1, W - 2, H - 2, T.WALL);
    door(m, 'T', cx, 'dojo');
    fillRect(m, cx - 3, 1, cx + 2, wy, T.FLOOR, P.STONE);
    for (const y of [5, 11, 17]) for (const x of [cx - 3, cx + 2]) { m.block(x, y); m.props.push({ type: 'blueLantern', x: x + 0.5, y: y + 0.5 }); }
    m.npcs.push({ id: 'hwFire', name: '푸른 불', x: cx - 1.6, y: 11.5, noBody: true, talk: '고농도의 마나로 되있는 불인듯하다..' });
    // 단단한 벽 (위키: 체력 25M). 부수면 길이 열리고, 홍월단을 나가면 다시 막힘
    const gt = [];
    for (let x = cx - 3; x <= cx + 2; x++) { m.set(x, wy, T.GATE); gt.push([x, wy]); }
    m.gates.push({ tiles: gt, flag: 'hongwolWall', bars: false, inPt: { x: cx + 0.5, y: wy + 3 } }); // 다시 막혀도 홍월단 쪽에서는 나올 수 있음
    m.bossRooms.push({ m: 'hardWall', lv: [80, 80], rect: { x0: cx - 3, y0: wy, x1: cx + 2, y1: wy }, cx, cy: wy + 0.5, flag: 'hongwolWall', opens: true, once: true, relock: 60,
      openMsg: '단단한 벽이 부서졌다! 홍월단으로 가는 길이 열렸어요 (1분 뒤 다시 생겨요)' });
    // 마당
    fillRect(m, 3, wy + 1, W - 4, H - 3, T.FLOOR);
    fillRect(m, cx - 3, wy + 1, cx + 2, wy + 7, null, P.STONE);
    // 선혈의 사무라이 3마리 (위키: 5월 18일 업데이트 뒤 홍월단에 3마리)
    [[4, 21], [23, 40], [42, W - 5]].forEach(([a, b], k) => m.bossRooms.push({ m: 'samurai', lv: [36, 40], rect: { x0: a, y0: wy + 11, x1: b, y1: H - 4 },
      cx: (a + b) / 2 + 0.5, cy: (wy + 11 + H - 4) / 2 + 0.5, flag: 'hw_sam' + k }));
    placeAll(m, 'ruinPillar', [[5, wy + 3, { tall: 7 }], [17, wy + 3, { broken: true }], [W - 6, wy + 3, { tall: 8 }], [W - 18, wy + 3, { broken: true }],
      [cx - 8, wy + 6, { broken: true }], [cx + 8, wy + 6, { tall: 6 }], [14, H - 7, { broken: true }], [W - 15, H - 7, { tall: 7 }], [cx, H - 8, { broken: true }]], 2, 2);
    placeAll(m, 'bigTree', [[W - 25, wy + 7, { s: 1.0, kind: 'sakura' }], [6, H - 6, { s: 0.8, kind: 'sakura', rot: 1.3 }]], 3, 3);
    // 비석 (말을 걸면 이야기가 나옴) · 사무라이들의 성배 제단 (일기 두 종류가 있으면 가져가기)
    prop(m, 'tombstone', 10, wy + 6, 2, 1);
    m.npcs.push({ id: 'hwStone', name: '비석', x: 10, y: wy + 7.4, noBody: true, talk: '파라다이스는 본래…' });
    prop(m, 'grailAltar', W - 11, wy + 6, 2, 2);
    m.npcs.push({ id: 'hwGrail', name: '사무라이들의 성배', x: W - 11, y: wy + 7.6, noBody: true, verb: '가져가기' });
    return { start: { x: cx, y: 2 }, rough: 0 };
  },
  // 벚꽃의 낙인: 위 길목(파라다이스) → 어두운 보랏빛 폐허. 금 간 돌 원판 위에 옛 수장의 기억(빛 구슬), 옆에 검은 비석
  sakuraMark(m, rng) {
    const W = m.w, H = m.h, cx = 28;
    fillRect(m, 1, 1, W - 2, H - 2, T.WALL);
    fillRect(m, cx - 2, 2, cx + 1, 8, T.FLOOR, P.STONE);
    fillRect(m, 3, 9, W - 4, H - 3, T.FLOOR);
    m.npcs.push({ id: 'smExit', name: '파라다이스', x: cx, y: 2.6, noBody: true, verb: '나가기' });
    const oy = 28;
    fillCircle(m, cx, oy, 7, null, P.STONE);
    prop(m, 'memoryOrb', cx, oy, 2, 2);
    m.npcs.push({ id: 'smMemory', name: '옛 수장의 기억', x: cx, y: oy + 1.6, noBody: true, verb: '자세히 보기' });
    prop(m, 'tombstone', cx - 9, oy - 7, 2, 1);
    placeAll(m, 'ruinPillar', [[6, 12, { tall: 8 }], [W - 7, 12, { broken: true }], [6, H - 6, { broken: true }], [W - 7, H - 6, { tall: 7 }],
      [cx - 13, oy, { tall: 6 }], [cx + 13, oy, { broken: true }], [cx + 9, 12, { tall: 9 }]], 2, 2);
    placeAll(m, 'bigTree', [[cx + 15, H - 9, { s: 0.9, kind: 'sakura' }], [cx - 16, 15, { s: 0.8, kind: 'sakura', rot: 2 }]], 3, 3);
    return { start: { x: cx, y: 4 }, rough: 0 };
  },
  // 정적의 낙원: 아래 길(청악관 봉인된 문)에서 들어가는 넓은 마당. 최초의 파라다이스 수장
  silentParadise(m, rng) {
    const W = m.w, H = m.h, cx = W >> 1;
    door(m, 'B', cx, 'cheongak');
    fillRect(m, cx - 2, H - 8, cx + 1, H - 2, null, P.STONE);
    const R = { x0: 3, y0: 3, x1: W - 4, y1: H - 10 };
    for (let x = R.x0 - 1; x <= R.x1 + 1; x++) { m.set(x, R.y0 - 1, T.WALL); m.set(x, R.y1 + 1, T.WALL); }
    for (let y = R.y0 - 1; y <= R.y1 + 1; y++) { m.set(R.x0 - 1, y, T.WALL); m.set(R.x1 + 1, y, T.WALL); }
    fillRect(m, cx - 2, R.y1 + 1, cx + 1, R.y1 + 1, T.FLOOR);
    fillRect(m, R.x0, R.y0, R.x1, R.y1, null, P.BRICK);
    m.bossRooms.push({ ...AREAS.silentParadise.boss, rect: R, cx: cx + 0.5, cy: (R.y0 + R.y1) / 2 + 0.5, flag: 'boss_silentParadise', keyFlag: 'key_silentParadise' });
    for (const [px, py] of [[R.x0 + 2, R.y0 + 2], [R.x1 - 2, R.y0 + 2], [R.x0 + 2, R.y1 - 2], [R.x1 - 2, R.y1 - 2]]) { m.block(px, py); m.props.push({ type: 'stoneLantern', x: px + 0.5, y: py + 0.5 }); }
    m.props.push({ type: 'stage', x: cx + 0.5, y: (R.y0 + R.y1) / 2 + 0.5, r: 8, glow: '#ff5a8a' });
    return { start: { x: cx, y: H - 3 }, rough: 0 };
  },
};

// 보스 방만 있는 곳 (무사관, 겨울성): 입구 홀(스폰 자리) → 보스 방 → (보스를 잡으면 열리는 문) → 다음 보스 방
function buildArena(id, A) {
  const rng = rngFrom(id);
  const HALL = 16, RW = 24, H = 30, midY = H >> 1, n = A.rooms.length;
  const W = HALL + n * (RW + 1) + 1;
  const m = blank(id, W, H, A.theme, rng);
  m.arena = true; m.gateCols = [];
  door(m, 'L', midY, id === 'dojo' ? 'maple' : 'winter');
  if (id === 'dojo') door(m, 'B', 9, 'hongwol'); // 숨겨진 공간 → 홍월단
  if (A.spawnPt) addSpawnPt(m, 8, midY + 5.5, 'disc');
  const col = (x, kind, flag) => {
    for (let y = 0; y < H; y++) m.set(x, y, T.WALL);
    const gt = [];
    for (let y = midY - 2; y <= midY + 1; y++) { m.set(x, y, kind); if (kind === T.GATE) gt.push([x, y]); }
    if (flag) m.gates.push({ tiles: gt, flag });
    m.gateCols.push(x);
  };
  let x = HALL;
  A.rooms.forEach((R, i) => {
    col(x, i === 0 ? T.FLOOR : T.GATE, i === 0 ? null : A.rooms[i - 1].flag);
    const x0 = x + 1, x1 = x + RW;
    if (A.theme === 'castle') {
      for (let px = x0 + 3; px <= x1 - 3; px += 6) for (const py of [5, H - 6]) { m.block(px, py); m.props.push({ type: 'pillar', x: px + 0.5, y: py + 0.5 }); }
    } else {
      fillRect(m, x0, 1, x1, H - 2, null, i === 0 ? P.BRICK : null);
      for (const [px, py] of [[x0 + 3, 5], [x1 - 3, 5], [x0 + 3, H - 6], [x1 - 3, H - 6]]) { m.block(px, py); m.props.push({ type: 'stoneLantern', x: px + 0.5, y: py + 0.5 }); }
    }
    const cx = (x0 + x1) / 2 + 0.5;
    if (R.stage) m.props.push({ type: 'stage', x: cx, y: midY, r: 7 });
    m.bossRooms.push({ ...R, rect: { x0, y0: 1, x1, y1: H - 2 }, cx, cy: midY });
    x = x1 + 1;
  });
  if (id === 'dojo') for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    m.dh[i] = Math.min(3, Math.max(0, (x - 1) * 0.5));
    if (x >= 2 && x <= 7 && m.get(x, y) === T.FLOOR) m.paintAt(x, y, P.STONE);
  }
  if (A.theme === 'castle') {
    m.props.push({ type: 'roseWindow', x: W - 1, y: midY });
    for (const py of [4, H - 5]) for (const px of [4, 11]) { m.block(px, py); m.props.push({ type: 'pillar', x: px + 0.5, y: py + 0.5 }); }
  } else {
    for (const [px, py] of [[6, 4], [12, 4]]) prop(m, 'pagoda', px, py, 4, 4);
    for (const [px, py] of [[3, H - 5], [13, H - 5]]) { m.block(px, py); m.props.push({ type: 'stoneLantern', x: px + 0.5, y: py + 0.5 }); }
  }
  return m;
}

// 루나마을: 위쪽 길목 → 고블린 마을. 광장·분수·석등, 상점·대장간, 왼쪽 아래 높은 풀 언덕 (계단으로 올라감)
function buildVillage(id, A) {
  const rng = rngFrom(id);
  const W = 44, H = 30;
  const m = blank(id, W, H, 'village', rng);
  door(m, 'T', 22, 'field');
  const house = (x0, y0, x1, y1, roof, label) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.set(x, y, T.WALL);
    m.houses.push({ x0, y0, x1, y1, roof, label });
  };
  house(5, 3, 13, 8, '#b5482f', '상점');
  house(28, 3, 36, 8, '#4a5a6a', '대장간');
  house(2, 19, 8, 22, '#7a5a9a', '');
  // 흙길: 위 길목 → 광장, 상점·대장간 앞
  fillRect(m, 20, 1, 23, 11, null, P.DIRT);
  fillRect(m, 3, 10, 40, 11, null, P.DIRT);
  // 광장: 회색 돌판 + 분수 + 석등 (영상의 시작 지점)
  fillRect(m, 16, 11, 25, 18, null, P.STONE);
  for (let y = 13; y <= 15; y++) for (let x = 19; x <= 22; x++) m.set(x, y, T.BLOCK);
  m.fountain = { x0: 19, y0: 13, x1: 22, y1: 15 };
  for (const [x, y] of [[16, 11], [25, 11], [16, 18], [25, 18]]) { m.block(x, y); m.props.push({ type: 'stoneLantern', x: x + 0.5, y: y + 0.5 }); }
  // 계단식 풀 언덕 3층 (영상 시작 화면처럼): 왼쪽 아래 1.5칸 위 → 맨 구석 3칸 위, 비탈로 오름
  for (let y = 19; y <= 28; y++) for (let x = 1; x <= 12; x++) m.dh[y * W + x] = 1.5;
  for (let y = 25; y <= 28; y++) for (let x = 1; x <= 6; x++) m.dh[y * W + x] = 3;
  ramp(m, 12, 24, 16, 26, 1.5, 0, 'x');
  ramp(m, 6, 26, 9, 27, 3, 1.5, 'x');
  // 호수
  m.lake = { x0: 30, y0: 20, x1: 38, y1: 26 };
  for (let y = 20; y <= 27; y++) for (let x = 30; x <= 38; x++) m.set(x, y, T.BLOCK);
  // 둘레: 구불구불한 숲 절벽 + 큰 나무
  roughen(m, 3, 77, (x, y) => (x >= 18 && x <= 26 && y < 4));
  placeAll(m, 'bigTree', [[3, 4], [40, 4], [41, 15], [2.5, 14], [41, 27], [24, 27.5], [3, 26.5], [17, 3], [27, 3]].map(([x, y], k) => [x, y, { s: 0.9 + (k % 3) * 0.15, kind: 'oak', rot: k * 1.7 }]), 2, 2);
  m.npcs.push({ id: 'shop', name: '상인 미나', x: 9.5, y: 10, color: '#d9783a' });
  m.npcs.push({ id: 'smith', name: '대장장이 철수', x: 32.5, y: 10, color: '#556270' });
  m.npcs.push({ id: 'guide', name: '안내인 하루', x: 15, y: 20, color: '#3a8f6a' });
  m.npcs.push({ id: 'bossRush', name: '보스 러시 안내인', x: 27.5, y: 15, color: '#8a2a2a' });
  m.spawn = { x: 22.5, y: 19.5 };
  return m;
}

// 좌우 뒤집기 (파라밤 빙하·일각지대·겨울성은 사막 왼쪽에 있어서 들어오는 쪽이 오른쪽)
function mirrorX(m) {
  const W = m.w, H = m.h;
  for (const k of ['tiles', 'vari', 'paint', 'dh', 'topOv', 'roofB', 'roofT']) {
    const a = m[k];
    for (let y = 0; y < H; y++) for (let x = 0; x < W >> 1; x++) {
      const i = y * W + x, j = y * W + (W - 1 - x);
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
  }
  m.hide = new Set([...m.hide].map(i => { const y = (i / W) | 0, x = i % W; return y * W + (W - 1 - x); }));
  const fx = (x) => W - x, fi = (x) => W - 1 - x;
  for (const p of m.props) {
    if (p.x != null) p.x = fx(p.x);
    if (p.x0 != null) { const a = fi(p.x1), b = fi(p.x0); p.x0 = a; p.x1 = b; }
    p.flip = !p.flip;
  }
  for (const b of m.bossRooms) { const r = b.rect; b.rect = { x0: fi(r.x1), x1: fi(r.x0), y0: r.y0, y1: r.y1 }; b.cx = fx(b.cx); }
  for (const g of m.gates) { g.tiles = g.tiles.map(([x, y]) => [fi(x), y]); if (g.inPt) g.inPt = { x: fx(g.inPt.x), y: g.inPt.y }; }
  if (m.gateCols) m.gateCols = m.gateCols.map(fi);
  if (m.spawnPt) m.spawnPt.x = fx(m.spawnPt.x);
  for (const l of m.labels) l.x = fx(l.x);
  for (const h of m.holes) h.x = fi(h.x);
  for (const d of Object.values(m.doors)) d.side = d.side === 'L' ? 'R' : d.side === 'R' ? 'L' : d.side;
  for (const k in m.entryTo) m.entryTo[k].x = fx(m.entryTo[k].x);
  for (const z of m.zones) {
    const r = z.rect; z.rect = { ...r, x0: fx(r.x1), x1: fx(r.x0) };
    z.axis = z.axis === 'x+' ? 'x-' : z.axis === 'x-' ? 'x+' : z.axis;
  }
  return m;
}

// 스폰 자리가 없는 곳: 입구(또는 마을 시작 자리) 가까이 평평한 빈 땅을 찾아 둥근 판을 놓음
function autoSpawnPt(m) {
  let tx, ty;
  if (m.spawn) { tx = m.spawn.x + 4; ty = m.spawn.y; }
  else {
    const d = Object.values(m.doors)[0] || { side: 'L', a: m.h >> 1 };
    if (d.side === 'L') { tx = 7; ty = d.a; } else if (d.side === 'R') { tx = m.w - 8; ty = d.a; }
    else if (d.side === 'T') { tx = d.a; ty = 7; } else { tx = d.a; ty = m.h - 8; }
    ty += 4;
  }
  const ok = (x, y) => {
    const h = m.dh[y * m.w + x];
    for (let yy = y - 2; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
      if (m.get(xx, yy) !== T.FLOOR || m.dh[yy * m.w + xx] !== h) return false;
    }
    return true;
  };
  let best = null, bd = 1e9;
  for (let y = 3; y < m.h - 3; y++) for (let x = 3; x < m.w - 3; x++) {
    const dd = Math.hypot(x - tx, y - ty);
    if (dd < bd && ok(x, y)) { bd = dd; best = [x, y]; }
  }
  if (best) addSpawnPt(m, best[0] + 0.5, best[1] + 0.5, 'disc');
}

// 레이드 방: 지름 30칸쯤 둥근 바닥, 둘레는 벽, 기둥 몇 개
function buildInstance(id, A) {
  const rng = rngFrom(id);
  const W = 36, H = 36, c = 18;
  const m = blank(id, W, H, A.theme, rng);
  fillRect(m, 0, 0, W - 1, H - 1, T.WALL);
  fillCircle(m, c, c, 15, T.FLOOR, id === 'bossRush' ? P.BRICK : id === 'raidDesert' ? P.SAND : id === 'raidGoblin' ? P.DIRT : id === 'raidWinter' ? P.SNOWPATH : P.STONE);
  if (id === 'raidLava') for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const x = c + Math.cos(a) * 13, y = c + Math.sin(a) * 13; fillCircle(m, x, y, 1.5, T.LIQUID, P.LAVA); m.props.push({ type: 'lavaGlow', x, y, r: 1.5 }); }
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.5, x = Math.floor(c + Math.cos(a) * 11), y = Math.floor(c + Math.sin(a) * 11);
    m.block(x, y); m.props.push({ type: id === 'raidLava' ? 'basaltSpire' : 'pillar', x: x + 0.5, y: y + 0.5, s: 1 });
  }
  m.center = { x: c, y: c };
  return m;
}

function buildArea(id) {
  const A = AREAS[id];
  let m;
  if (A.instance) m = buildInstance(id, A);
  else if (id === 'village') m = buildVillage(id, A);
  else if (A.arena) m = buildArena(id, A);
  else m = buildHunt(id, A, SETUP[id]);
  if (A.spawnPt && !m.spawnPt) autoSpawnPt(m);
  if (id === 'glacier' || id === 'winter' || id === 'castle' || id === 'royal') mirrorX(m);
  return m;
}

// ============================================================
//  큰 세계 하나로 합치기
// ============================================================
// 길목끼리 맞닿도록 자리 정하기: B를 A의 side 쪽에 gap 칸 띄워서 놓음
function place(pos, L, a, b, gap) {
  const A = L[a], B = L[b], da = A.doors[b], db = B.doors[a], pa = pos[a];
  if (da.side === 'L') return { x: pa.x - gap - B.w, y: pa.y + da.a - db.a };
  if (da.side === 'R') return { x: pa.x + A.w + gap, y: pa.y + da.a - db.a };
  if (da.side === 'T') return { x: pa.x + da.a - db.a, y: pa.y - gap - B.h };
  return { x: pa.x + da.a - db.a, y: pa.y + A.h + gap };
}

function buildWorld() {
  const L = {};
  for (const id of AREA_IDS) L[id] = buildArea(id);
  // 자리 (고대 사막 기준)
  const pos = { desert: { x: 0, y: 0 } };
  pos.glacier = place(pos, L, 'desert', 'glacier', 5);
  pos.winter = place(pos, L, 'glacier', 'winter', 5);
  pos.castle = place(pos, L, 'winter', 'castle', 5);
  pos.maple = place(pos, L, 'desert', 'maple', 5);
  pos.dojo = place(pos, L, 'maple', 'dojo', 10);
  pos.hongwol = place(pos, L, 'dojo', 'hongwol', 26); // 메이플 월드와 겹치지 않게 긴 숨은 길
  pos.field = place(pos, L, 'desert', 'field', 5);
  pos.village = place(pos, L, 'field', 'village', 5);
  // 땅 밑: 고블린 마을 구멍에서 왼쪽으로 굴 → 지하 동굴, 그 아래로 굴 → 용암 호수 → 나락화
  const fh = L.field.holes[0];
  pos.cave = { x: pos.field.x - 40 - L.cave.w, y: pos.field.y + fh.y - L.cave.doors.field.a };
  const ch = L.cave.holes[0];
  pos.lava = { x: pos.cave.x + ch.x - L.lava.doors.cave.a, y: pos.cave.y + L.cave.h + 30 };
  const lh = L.lava.holes[0];
  pos.thorn = { x: pos.lava.x + lh.x - L.thorn.doors.lava.a, y: pos.lava.y + L.lava.h + 30 };
  // 레이드 방: 다른 사냥터 아래쪽 빈 곳에 따로 (길로 잇지 않음)
  {
    let bx = 1e9, by = -1e9;
    for (const id of AREA_IDS) if (pos[id] && !AREAS[id].instance) { bx = Math.min(bx, pos[id].x); by = Math.max(by, pos[id].y + L[id].h); }
    let x = bx;
    for (const id of AREA_IDS) if (AREAS[id].instance) { pos[id] = { x, y: by + 30 }; x += L[id].w + 30; }
    // 2세계: 레이드 방보다 더 아래, 1세계와 멀리 떨어진 곳에 따로 (차원문으로만 오감)
    let iy = by;
    for (const id of AREA_IDS) if (AREAS[id].instance) iy = Math.max(iy, pos[id].y + L[id].h);
    // 회관 기준으로 자리를 정한 뒤 통째로 옮김
    const w2 = { lunaHall: { x: 0, y: 0 } };
    w2.luna = place(w2, L, 'lunaHall', 'luna', 6);
    w2.royal = place(w2, L, 'luna', 'royal', 12);
    w2.darkland = place(w2, L, 'luna', 'darkland', 6);
    w2.paradise = place(w2, L, 'darkland', 'paradise', 40);
    w2.cheongak = place(w2, L, 'paradise', 'cheongak', 6);
    w2.palace = place(w2, L, 'cheongak', 'palace', 6);
    w2.silentParadise = place(w2, L, 'cheongak', 'silentParadise', 6);
    w2.blizzard = place(w2, L, 'darkland', 'blizzard', 12);
    w2.fallenRuins = place(w2, L, 'blizzard', 'fallenRuins', 8);
    w2.watchFort = place(w2, L, 'blizzard', 'watchFort', 8);
    w2.mushroom = place(w2, L, 'darkland', 'mushroom', 48);
    w2.ruins = place(w2, L, 'mushroom', 'ruins', 8);
    w2.cliffMine = place(w2, L, 'paradise', 'cliffMine', 10);
    w2.unknownLake = place(w2, L, 'lunaHall', 'unknownLake', 6);
    w2.atlantis = place(w2, L, 'unknownLake', 'atlantis', 40);
    w2.atlDeep = place(w2, L, 'atlantis', 'atlDeep', 24);
    w2.atlMine = place(w2, L, 'atlDeep', 'atlMine', 8);
    w2.atlGate1 = place(w2, L, 'atlDeep', 'atlGate1', 20);
    w2.atlGate2 = place(w2, L, 'atlDeep', 'atlGate2', 20);
    w2.atlGate3 = place(w2, L, 'atlDeep', 'atlGate3', 20);
    w2.sakuraMark = { x: w2.atlGate3.x + 120, y: w2.atlGate3.y }; // 길로 잇지 않음: 파라다이스 구석에서 F로 들어감
    w2.forgottenCave = place(w2, L, 'mushroom', 'forgottenCave', 36);
    w2.oblivion = place(w2, L, 'forgottenCave', 'oblivion', 28);
    w2.silence = place(w2, L, 'oblivion', 'silence', 8);
    w2.throne = place(w2, L, 'silence', 'throne', 8);
    w2.abandonedMine = place(w2, L, 'oblivion', 'abandonedMine', 20);
    let wx = 1e9, wy = 1e9;
    for (const id in w2) { wx = Math.min(wx, w2[id].x); wy = Math.min(wy, w2[id].y); }
    for (const id in w2) pos[id] = { x: w2[id].x - wx + bx, y: w2[id].y - wy + iy + 50 };
  }
  // 전체 크기
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (const id of AREA_IDS) { const p = pos[id]; minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x + L[id].w); maxY = Math.max(maxY, p.y + L[id].h); }
  const PAD = 14;
  for (const id of AREA_IDS) { pos[id].x += PAD - minX; pos[id].y += PAD - minY; }
  const W = maxX - minX + PAD * 2, H = maxY - minY + PAD * 2, N = W * H;

  const nan = () => new Float32Array(N).fill(NaN);
  const m = {
    id: 'world', name: '1세계', w: W, h: H,
    tiles: new Uint8Array(N).fill(T.WALL), vari: new Uint8Array(N), paint: new Uint8Array(N),
    hgt: nan(), top: nan(), roofB: nan(), roofT: nan(), thm: new Uint8Array(N), zone: new Uint8Array(N), wd: new Uint8Array(N).fill(255),
    hide: new Set(), props: [], bossRooms: [], gates: [], npcs: [], houses: [], zones: [], spawnPts: [], labels: [],
    exits: [], starts: {}, areaRect: {}, gateCols: [],
  };
  const rngV = rngFrom('world');
  for (let i = 0; i < N; i++) m.vari[i] = (rngV() * 256) | 0;
  m.get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? T.WALL : m.tiles[y * W + x];
  m.set = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) m.tiles[y * W + x] = v; };

  // 찍기
  for (const id of AREA_IDS) {
    const a = L[id], A = AREAS[id], { x: ox, y: oy } = pos[id];
    const zi = AREA_IDS.indexOf(id) + 1;
    m.areaRect[id] = { x0: ox, y0: oy, x1: ox + a.w - 1, y1: oy + a.h - 1 };
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const i = y * a.w + x, j = (oy + y) * W + (ox + x);
      let t = a.tiles[i];
      m.tiles[j] = t; m.vari[j] = a.vari[i]; m.paint[j] = a.paint[i];
      m.hgt[j] = A.base + a.dh[i];
      if (!isNaN(a.topOv[i])) m.top[j] = A.base + a.topOv[i];
      if (!isNaN(a.roofB[i])) { m.roofB[j] = A.base + a.roofB[i]; m.roofT[j] = A.base + a.roofT[i]; }
      if (A.under) { m.roofB[j] = A.base + 7.5; m.roofT[j] = A.base + 9; }
      m.zone[j] = zi;
      m.thm[j] = THI[id === 'field' ? (y < 46 ? 'camp' : 'grass') : A.theme];
    }
    for (const i of a.hide) { const y = (i / a.w) | 0, x = i % a.w; m.hide.add((oy + y) * W + ox + x); }
    const offP = (p) => {
      const q = { ...p, area: id };
      if (q.x != null) q.x += ox; if (q.y != null) q.y += oy;
      for (const k of ['x0', 'x1']) if (q[k] != null) q[k] += ox;
      for (const k of ['y0', 'y1']) if (q[k] != null) q[k] += oy;
      return q;
    };
    for (const p of a.props) m.props.push(offP(p));
    for (const l of a.labels) m.labels.push(offP(l));
    for (const b of a.bossRooms) m.bossRooms.push({ ...b, area: id, rect: { x0: b.rect.x0 + ox, x1: b.rect.x1 + ox, y0: b.rect.y0 + oy, y1: b.rect.y1 + oy }, cx: b.cx + ox, cy: b.cy + oy });
    for (const g of a.gates) m.gates.push({ ...g, tiles: g.tiles.map(([x, y]) => [x + ox, y + oy]), inPt: g.inPt && { x: g.inPt.x + ox, y: g.inPt.y + oy } });
    for (const z of a.zones) m.zones.push({ ...z, area: id, def: MONSTERS[z.m], rect: { x0: z.rect.x0 + ox, x1: z.rect.x1 + ox, y0: z.rect.y0 + oy, y1: z.rect.y1 + oy } });
    for (const n of a.npcs) m.npcs.push({ ...n, x: n.x + ox, y: n.y + oy });
    for (const h of a.houses) m.houses.push({ ...h, x0: h.x0 + ox, x1: h.x1 + ox, y0: h.y0 + oy, y1: h.y1 + oy });
    if (a.gateCols) m.gateCols.push(...a.gateCols.map(x => x + ox));
    if (a.hazards) m.hazards = (m.hazards || []).concat(a.hazards.map(h => ({ ...h, area: id, x0: h.x0 + ox, x1: h.x1 + ox, y0: h.y0 + oy, y1: h.y1 + oy })));
    if (a.palaceStart) m.palaceStart = { x: a.palaceStart.x + ox, y: a.palaceStart.y + oy };
    if (a.fountain) m.fountain = { x0: a.fountain.x0 + ox, x1: a.fountain.x1 + ox, y0: a.fountain.y0 + oy, y1: a.fountain.y1 + oy };
    if (a.lake) m.lake = { x0: a.lake.x0 + ox, x1: a.lake.x1 + ox, y0: a.lake.y0 + oy, y1: a.lake.y1 + oy };
    if (a.spawnPt) m.spawnPts.push({ area: id, x: a.spawnPt.x + ox, y: a.spawnPt.y + oy });
    if (a.spawn) m.spawn = { x: a.spawn.x + ox, y: a.spawn.y + oy };
  }
  const idx = (x, y) => y * W + x;
  const zi = (id) => AREA_IDS.indexOf(id) + 1;

  // 길목 잇기: 두 길목 사이 빈 칸을 길로 파고, 높이는 천천히 바뀜 (계단·오르막)
  const PAIRS = [['village', 'field'], ['field', 'desert'], ['desert', 'glacier'], ['glacier', 'winter'], ['winter', 'castle'], ['desert', 'maple'], ['maple', 'dojo'], ['dojo', 'hongwol'],
    ['lunaHall', 'luna'], ['luna', 'royal'], ['luna', 'darkland'], ['darkland', 'paradise'], ['paradise', 'cheongak'], ['darkland', 'blizzard'], ['blizzard', 'fallenRuins'], ['blizzard', 'watchFort'], ['darkland', 'mushroom'], ['mushroom', 'ruins'],
    ['paradise', 'cliffMine'], ['lunaHall', 'unknownLake'], ['unknownLake', 'atlantis'], ['atlantis', 'atlDeep'], ['atlDeep', 'atlMine'], ['atlDeep', 'atlGate1'], ['atlDeep', 'atlGate2'], ['atlDeep', 'atlGate3'], ['mushroom', 'forgottenCave'], ['forgottenCave', 'oblivion'], ['oblivion', 'silence'], ['silence', 'throne'], ['oblivion', 'abandonedMine'], ['cheongak', 'palace'], ['cheongak', 'silentParadise']];
  const edgeOf = (id, d) => {
    const p = pos[id], a = L[id];
    if (d.side === 'L') return { x: p.x, y: p.y + d.a };
    if (d.side === 'R') return { x: p.x + a.w - 1, y: p.y + d.a };
    if (d.side === 'T') return { x: p.x + d.a, y: p.y };
    return { x: p.x + d.a, y: p.y + a.h - 1 };
  };
  for (const [a, b] of PAIRS) {
    const da = L[a].doors[b], db = L[b].doors[a];
    const ea = edgeOf(a, da), eb = edgeOf(b, db);
    const ha = m.hgt[idx(ea.x, ea.y)], hb = m.hgt[idx(eb.x, eb.y)];
    const hor = da.side === 'L' || da.side === 'R';
    const s0 = hor ? ea.x : ea.y, s1 = hor ? eb.x : eb.y, dir = Math.sign(s1 - s0), len = Math.abs(s1 - s0);
    const stone = b === 'dojo' || b === 'royal' || b === 'cheongak' || b === 'hongwol'; // 루나캐슬 가는 길은 돌계단
    for (let k = 1; k < len; k++) {
      const s = s0 + dir * k, f = k / len, h = ha + (hb - ha) * f;
      for (let o = -2; o <= 1; o++) {
        const x = hor ? s : (ea.x + o), y = hor ? (ea.y + o) : s, j = idx(x, y);
        m.tiles[j] = T.FLOOR; m.hgt[j] = Math.round(h * 4) / 4;
        m.zone[j] = zi(f < 0.5 ? a : b);
        m.thm[j] = m.thm[idx(f < 0.5 ? ea.x : eb.x, f < 0.5 ? ea.y : eb.y)];
        m.paint[j] = stone ? P.STONE : 0;
        // 대악지 오른쪽 벽 구멍 → 머시룸 포레스트: 위를 바위로 덮은 굴
        if (a === 'darkland' && b === 'mushroom') { m.roofB[j] = m.hgt[j] + 3.2; m.roofT[j] = m.hgt[j] + 12; m.thm[j] = THI.darkland; }
        // 땅 밑 사냥터로 가는 길: 바위 천장을 덮은 굴 (호수 속·잊혀진 동굴·관문)
        else if (AREAS[a].under || AREAS[b].under) { m.roofB[j] = m.hgt[j] + 3.2; m.roofT[j] = m.hgt[j] + 12; m.thm[j] = THI[AREAS[AREAS[b].under ? b : a].theme]; }
      }
    }
  }

  // 경사 굴: 구멍에서 다음 사냥터 길목까지 걸어 내려감. 땅 밑에서는 천장을 덮음
  const tunnel = (from, to) => {
    const hl = L[from].holes[0], p = pos[from];
    const hx = p.x + hl.x, hy = p.y + hl.y;
    const end = edgeOf(to, L[to].doors[from]);
    const surf = AREAS[from].base, h1 = AREAS[to].base;
    const hor = hl.dir === 'L';
    const s0 = hor ? hx + 1 : hy, s1 = hor ? end.x : end.y, dir = Math.sign(s1 - s0), len = Math.abs(s1 - s0);
    for (let k = 0; k <= len; k++) {
      const s = s0 + dir * k, f = k / len, h = Math.round((surf + (h1 - surf) * Math.min(1, f * 1.08)) * 4) / 4;
      for (let o = -1; o <= 1; o++) {
        const x = hor ? s : hx + o, y = hor ? hy + o : s, j = idx(x, y);
        const inFrom = inRect(m.areaRect[from], x, y), inTo = inRect(m.areaRect[to], x, y);
        m.tiles[j] = T.FLOOR; m.paint[j] = inFrom && !AREAS[from].under ? P.DIRT : 0; m.hgt[j] = h;
        m.zone[j] = zi(inFrom ? from : to);
        if (!(inFrom && !AREAS[from].under)) m.thm[j] = THI[AREAS[to].theme];
        if (AREAS[from].under) {
          if (!inFrom && !inTo) { m.roofB[j] = h + 3.2; m.roofT[j] = h + 4.7; }
        } else if (h < surf - 3.2 && !inTo) {
          // 땅 높이보다 깊어지면 위를 바위로 덮음 (고블린 마을 안에서는 낮은 바위 둔덕)
          m.roofB[j] = h + 3.2;
          m.roofT[j] = inFrom ? surf + 0.6 : m.roofB[j] + 1.5;
        }
      }
    }
    // 구멍 앞에 돌아오는 자리
    m.starts[to] = { x: end.x + (hor ? -1.5 : 0.5), y: end.y + (hor ? 0.5 : 1.8) };
  };
  tunnel('field', 'cave');
  tunnel('cave', 'lava');
  tunnel('lava', 'thorn');
  // 남은 예약 칸(EXIT)은 길로
  for (let i = 0; i < N; i++) if (m.tiles[i] === T.EXIT) m.tiles[i] = T.FLOOR;

  // 벽·절벽: 가까운 땅에서 높이·모습을 물려받고, 꼭대기 = 땅 + 절벽 높이 (땅 밑은 천장까지)
  const q = [];
  for (let i = 0; i < N; i++) if (m.tiles[i] !== T.WALL) { m.wd[i] = 0; q.push(i); }
  const src = new Int32Array(N).fill(-1);
  for (const i of q) src[i] = i;
  for (let qi = 0; qi < q.length; qi++) {
    const i = q[qi], d = m.wd[i];
    if (d >= 4) continue;
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (m.wd[j] !== 255) continue;
      m.wd[j] = d + 1; src[j] = src[i]; q.push(j);
    }
  }
  for (let i = 0; i < N; i++) {
    if (m.tiles[i] !== T.WALL || src[i] < 0) continue;
    const s = src[i];
    if (isNaN(m.hgt[i]) || !m.zone[i]) m.hgt[i] = m.hgt[s];
    if (!m.thm[i]) m.thm[i] = m.thm[s];
    if (!m.zone[i]) m.zone[i] = m.zone[s];
    if (isNaN(m.top[i])) {
      const k = THEMES[m.thm[i]];
      const cl = CLIFF[k] || 5, x = i % W, y = (i / W) | 0;
      const flatWall = k === 'castle' || k === 'dojo';
      // 절벽은 잡음으로 높낮이가 생기고, 다니는 곳에서 멀수록 더 높아짐 (뒤로 솟은 산)
      m.top[i] = !isNaN(m.roofT[s]) ? m.roofT[s]
        : m.hgt[i] + (flatWall ? cl : cl * (0.7 + 0.6 * noise2(x * 0.06, y * 0.06, 11)) + (m.wd[i] - 1) * cl * 0.12);
    }
    if (!isNaN(m.roofT[s]) && isNaN(m.roofT[i]) && AREAS[AREA_IDS[m.zone[i] - 1]]?.under) m.top[i] = Math.max(m.top[i], m.roofT[s]);
  }
  // 집 칸은 벽이지만 땅 높이 (집 모양이 대신 그려짐)
  m.houseTile = new Set();
  for (const h of m.houses) for (let y = h.y0; y <= h.y1; y++) for (let x = h.x0; x <= h.x1; x++) { const i = idx(x, y); m.houseTile.add(i); m.top[i] = m.hgt[i]; }

  // 사냥터마다 시작 자리 (예전 저장, 시험용 이동)
  const inside = (id, d) => { const e = edgeOf(id, d); return { x: e.x + (d.side === 'L' ? 1.8 : d.side === 'R' ? -0.8 : 0.5), y: e.y + (d.side === 'T' ? 1.8 : d.side === 'B' ? -0.8 : 0.5) }; };
  m.starts.village = m.spawn;
  for (const id of AREA_IDS) if (AREAS[id].instance) m.starts[id] = { x: pos[id].x + L[id].center.x + 0.5, y: pos[id].y + L[id].center.y + 8.5 };
  m.raidCenter = Object.fromEntries(AREA_IDS.filter(id => AREAS[id].instance).map(id => [id, { x: pos[id].x + L[id].center.x + 0.5, y: pos[id].y + L[id].center.y + 0.5 }]));
  for (const [id, from] of [['field', 'village'], ['desert', 'field'], ['glacier', 'desert'], ['winter', 'glacier'], ['castle', 'winter'], ['maple', 'desert'], ['dojo', 'maple'], ['hongwol', 'dojo'],
    ['luna', 'lunaHall'], ['royal', 'luna'], ['darkland', 'luna'], ['paradise', 'darkland'], ['cheongak', 'paradise'], ['blizzard', 'darkland'], ['fallenRuins', 'blizzard'], ['watchFort', 'blizzard'], ['mushroom', 'darkland'], ['ruins', 'mushroom'],
    ['cliffMine', 'paradise'], ['unknownLake', 'lunaHall'], ['atlantis', 'unknownLake'], ['atlDeep', 'atlantis'], ['atlMine', 'atlDeep'], ['atlGate1', 'atlDeep'], ['atlGate2', 'atlDeep'], ['atlGate3', 'atlDeep'],
    ['forgottenCave', 'mushroom'], ['oblivion', 'forgottenCave'], ['silence', 'oblivion'], ['throne', 'silence'], ['abandonedMine', 'oblivion'], ['palace', 'cheongak'], ['silentParadise', 'cheongak']]) m.starts[id] = inside(id, L[id].doors[from]);
  // 2세계 도착 자리: 루나아크 회관 차원문 앞
  m.starts.lunaHall = { x: pos.lunaHall.x + L.lunaHall.start.x + 0.5, y: pos.lunaHall.y + L.lunaHall.start.y + 0.5 };
  m.starts.sakuraMark = { x: pos.sakuraMark.x + L.sakuraMark.start.x + 0.5, y: pos.sakuraMark.y + L.sakuraMark.start.y + 0.5 };
  m.starts.sakuraBack = { x: pos.paradise.x + L.paradise.sakuraBack.x, y: pos.paradise.y + L.paradise.sakuraBack.y };
  // 1세계로 돌아오는 자리: 피라미드 차원문 앞
  { const n = m.npcs.find(k => k.id === 'world2'); if (n) m.starts.portal1 = { x: n.x, y: n.y + 1.5 }; }

  // 묻기
  m.zoneAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return null; const z = m.zone[y * W + x]; return z ? AREA_IDS[z - 1] : null; };
  m.themeAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return 'grass'; return THEMES[m.thm[y * W + x]] || 'grass'; };
  m.floorAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return 0; const h = m.hgt[y * W + x]; return isNaN(h) ? 0 : h; };
  m.hAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return 0; const i = y * W + x; return m.tiles[i] === T.WALL && !isNaN(m.top[i]) ? m.top[i] : (isNaN(m.hgt[i]) ? 0 : m.hgt[i]); };
  m.roofAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return Infinity; const r = m.roofB[y * W + x]; return isNaN(r) ? Infinity : r; };
  m.pos = pos;

  // ---------- 매끈한 땅: 칸 꼭짓점 높이 ----------
  // 꼭짓점을 같이 쓰는 칸들 중 높이 차이가 작은 것(걸어서 오르는 비탈·언덕, 이어진 바위 꼭대기)끼리 평균을 냄.
  // 높이 차이가 큰 곳(절벽·턱)은 따로 두어 세로 면이 생김. cH: 칸마다 [왼위, 오른위, 오른아래, 왼아래]
  const LIQ_DROP = 0.3;
  const surfH = (i) => { const t = m.tiles[i]; if (t === T.WALL) return m.houseTile.has(i) ? m.hgt[i] : m.top[i]; if (t === T.LIQUID) return m.hgt[i] - LIQ_DROP; return m.hgt[i]; };
  const clsOf = (i) => m.tiles[i] === T.WALL && !m.houseTile.has(i) ? 1 : m.tiles[i] === T.LIQUID ? 2 : 0;
  m.surfH = surfH; m.clsOf = clsOf;
  const THR = [0.56, 2.6, 0.05];
  m.cH = new Float32Array(N * 4).fill(NaN);
  m.cJ = new Float32Array((W + 1) * (H + 1) * 2);
  const qx = [-1, 0, -1, 0], qy = [-1, -1, 0, 0], slot = [2, 3, 1, 0], E4 = [[0, 1], [0, 2], [1, 3], [2, 3]];
  const ix = [0, 0, 0, 0], hs = [0, 0, 0, 0], cl = [0, 0, 0, 0], par = [0, 1, 2, 3];
  const find = (k) => { while (par[k] !== k) k = par[k]; return k; };
  for (let cy = 0; cy <= H; cy++) for (let cx = 0; cx <= W; cx++) {
    let lo = 1e9, hi = -1e9;
    for (let k = 0; k < 4; k++) {
      const x = cx + qx[k], y = cy + qy[k];
      ix[k] = -1; par[k] = k;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const i = y * W + x;
      if (m.wd[i] > 5) continue;
      const h = surfH(i);
      if (isNaN(h)) continue;
      ix[k] = i; hs[k] = h; cl[k] = clsOf(i);
      if (h < lo) lo = h; if (h > hi) hi = h;
    }
    for (const [a, b] of E4) if (ix[a] >= 0 && ix[b] >= 0 && cl[a] === cl[b] && Math.abs(hs[a] - hs[b]) <= THR[cl[a]]) { const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; }
    for (let k = 0; k < 4; k++) {
      if (ix[k] < 0) continue;
      const r = find(k); let sum = 0, n = 0;
      for (let j = 0; j < 4; j++) if (ix[j] >= 0 && find(j) === r) { sum += hs[j]; n++; }
      m.cH[ix[k] * 4 + slot[k]] = sum / n;
    }
    // 절벽 모서리 꼭짓점은 살짝 비틀어 네모 블록처럼 안 보이게
    if (hi - lo > 1.2) { const c = (cy * (W + 1) + cx) * 2; m.cJ[c] = (hash2(cx, cy, 5) - 0.5) * 0.7; m.cJ[c + 1] = (hash2(cx, cy, 6) - 0.5) * 0.7; }
  }
  // 보이는 땅 높이 (꼭짓점 사이를 이어서): 주인공·몬스터를 그릴 때 씀
  m.groundAt = (x, y) => {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 0;
    const c = (ty * W + tx) * 4, a = m.cH[c], b = m.cH[c + 1], d = m.cH[c + 2], e = m.cH[c + 3];
    if (isNaN(a) || isNaN(b) || isNaN(d) || isNaN(e)) return m.floorAt(x, y);
    const fx = x - tx, fy = y - ty;
    return a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + d * fx * fy + e * (1 - fx) * fy;
  };

  // ---------- 걸어서 갈 수 있는 칸 (몬스터는 여기에만 생김) ----------
  m.reach = new Uint8Array(N);
  {
    const pass = (i) => { const t = m.tiles[i]; return t === T.FLOOR || t === T.GATE; };
    const q = [];
    for (const id of ['village', 'lunaHall', ...AREA_IDS.filter(k => AREAS[k].instance)]) {
      const s0 = Math.floor(m.starts[id].y) * W + Math.floor(m.starts[id].x);
      q.push(s0); m.reach[s0] = 1;
    }
    while (q.length) {
      const i = q.pop(), x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * W + x + dx;
        if (m.reach[j] || !pass(j) || Math.abs(m.hgt[j] - m.hgt[i]) > 0.55) continue;
        if (!isNaN(m.roofB[j]) && m.roofB[j] - m.hgt[j] < 1.4) continue;
        m.reach[j] = 1; q.push(j);
      }
    }
    m.unreached = Object.entries(m.starts).filter(([, s]) => !m.reach[Math.floor(s.y) * W + Math.floor(s.x)]).map(([k]) => k);
  }
  // 용암동굴 레이드 입구: 심층 용암 호수로 내려온 자리 가까운 걸을 수 있는 칸
  {
    const s = m.starts.lava, R = m.areaRect.lava;
    let best = null, bd = 1e9;
    for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) {
      const i = y * W + x;
      if (!m.reach[i] || m.tiles[i] !== T.FLOOR) continue;
      const d = Math.abs(Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) - 4);
      if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
    }
    if (best) m.npcs.push({ id: 'raidLava', name: '용암동굴 레이드 입구', x: best[0], y: best[1], color: '#ff5a1a' });
  }
  // 바샤크 레이드 입구 (영상: 1세계 분수 물가에서 기억의 수정[고블린]을 쓰면 「[기억의 던전] - 고블린 둥지」가 열림)
  {
    const f = m.fountain, R = m.areaRect.village;
    let best = null, bd = 1e9;
    const fx = (f.x0 + f.x1) / 2, fy = (f.y0 + f.y1) / 2;
    for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) {
      const i = y * W + x;
      if (!m.reach[i] || m.tiles[i] !== T.FLOOR || m.npcs.some(n => Math.hypot(n.x - x - 0.5, n.y - y - 0.5) < 2)) continue;
      const d = Math.abs(Math.hypot(x + 0.5 - fx, y + 0.5 - fy) - 4) + (x < fx ? 0 : 0.5);
      if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
    }
    if (best) m.npcs.push({ id: 'raidGoblin', name: '[기억의 던전] - 고블린 둥지', x: best[0], y: best[1], color: '#1a3a1a' });
  }
  // 사막 레이드 입구 (영상: 고대 사막에서 기억의 수정[사막]을 쓰면 「기억의 편린 - 고대 제국」 검은 구멍이 열림)
  {
    const s = m.starts.desert, R = m.areaRect.desert;
    let best = null, bd = 1e9;
    for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) {
      const i = y * W + x;
      if (!m.reach[i] || m.tiles[i] !== T.FLOOR) continue;
      const d = Math.abs(Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) - 5);
      if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
    }
    if (best) m.npcs.push({ id: 'raidDesert', name: '기억의 편린 - 고대 제국', x: best[0], y: best[1], color: '#2a1a3a' });
  }
  // 겨울성 레이드 입구: 겨울성에 들어온 자리 가까이
  {
    const s = m.starts.castle, R = m.areaRect.castle;
    let best = null, bd = 1e9;
    for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) {
      const i = y * W + x;
      if (!m.reach[i] || m.tiles[i] !== T.FLOOR || m.npcs.some(n => Math.hypot(n.x - x - 0.5, n.y - y - 0.5) < 2)) continue;
      const d = Math.abs(Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) - 4);
      if (d < bd) { bd = d; best = [x + 0.5, y + 0.5]; }
    }
    if (best) m.npcs.push({ id: 'raidWinter', name: '겨울성 레이드 입구', x: best[0], y: best[1], color: '#6ad8ff' });
  }
  // 길목·시작 자리·스폰 자리 둘레에는 몬스터가 안 생김
  m.noSpawn = new Uint8Array(N);
  {
    const mark = (cx, cy, r) => { for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, Math.ceil(cx + r)); x++) m.noSpawn[y * W + x] = 1; };
    for (const s of Object.values(m.starts)) mark(s.x, s.y, 7);
    for (const s of m.spawnPts) mark(s.x, s.y, 6);
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
      const i = y * W + x;
      if (m.tiles[i] !== T.FLOOR) continue;
      const id = AREA_IDS[m.zone[i] - 1];
      if (id && !inRect(m.areaRect[id], x, y)) mark(x, y, 5);
    }
  }
  return m;
}

let worldCache = null;
export function getWorld() { return worldCache || (worldCache = buildWorld()); }
