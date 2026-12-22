// 레이드: 용암동굴 레이드 (위키·영상), 보스 러시 (위키), 사막 레이드 (영상), 겨울성 레이드
// 레이드 방은 큰 세계와 이어지지 않은 둥근 방 → NPC 창에서 들어가고, 끝나면 루나마을로
import { G } from './state.js';
import { recLevel } from './maps.js';
import { warpTo, spawnRaidBoss, inRect } from './world.js';
import { notify, effect, addText, burst } from './fx.js';
import { hitPlayer, damageMonster, applyStatus } from './combat.js';
import { learn } from './skills.js';

// 보스 러시: 위키 「고블린 마을 ~ 아틀란티스 3관문까지의 모든 보스」 (1세계 → 2세계, 레벨 순)
export const RUSH_ORDER = ['goblinChief', 'samurai', 'gate1', 'gate2', 'gate3', 'guardian',
  'darkLeader', 'krampus', 'hallucination', 'paradiseChief', 'arcana', 'frozenBlood', 'owen', 'brachion', 'scala', 'poseidon'];
export const RUSH_LV = 10;      // 위키: 들어가는 레벨 10
export const LAVA_LV = 50;      // 위키: 용암동굴 레이드 +50 레벨
export const LAVA_TICKET = '용암 레이드 티켓';
const LAVA_LOOT = ['잿빛 심장석', '심홍의 정수', '황혼의 파편']; // 위키: 각 3.3%, 가방 재료 칸으로
const LAVA_PHASE2 = 0.6;        // 영상: 체력 6할쯤에서 2페이즈
const LAVA_HP = 1000000;     // 위키: 용암의 화신 체력 1M

// 위키 대사
const LAVA_TALK1 = ['...뭐지? 인간이라...', '그놈을 마지막으로 본 뒤, 인간은 오랜만이군...', '이번에는 이겨주마! 덤벼라!!'];
const LAVA_TALK2 = ['...치 오랜만에 인간치곤 제법이군..', '하지만, 또... 나의 유물을 뺏길 순 없다!!', '느껴라... 이 몸의 열기를!!!'];

// 사막 레이드 (영상 「사막 레이드 솔로 클리어」): 고대 사막에서 기억의 수정[사막]을 쓰면 들어감, 레벨 125 이상, 10분 안에
export const DESERT_LV = 125;
export const DESERT_KEY = '기억의 수정[사막]';
const DESERT_STAGES = ['mobs', 'ketia', 'gate', 'mobs', 'anubis', 'sener'];
const DESERT_MOBS = ['mummy', 'scorpion', 'pyramidGuard'];
const ANUBIS_REVIVE = 8; // 영상: 「8초동안 ○○ 아누비스를 잡지 않으면 부활합니다」
// 영상 대사 (세네르 등장)
const SENER_TALK = ['이 끝없는 황금빛 모래 아래, 너와 같은 어리석은 자들의 뼈가…', '한 줌의 모래바람에 불과한 놈이, 감히 태양의 유적을 탐하느냐', '나의 영토에 발을 들인 죄, 영원한 갈증과 죽음으로 갚게 될 것이다'];

// 바샤크 레이드 (영상 「신규 기억 레이드 가이드」): 1세계에서 기억의 수정[고블린]을 쓰면 「[기억의 던전] - 고블린 둥지」가 열림
export const GOBLIN_LV = 125;
export const GOBLIN_KEY = '기억의 수정[고블린]';
// 레이드는 시간제 (사용자): 10분 안에 깨야 하고, 죽으면 타이머가 1분 깎이고 바로 레이드 방에서 다시 일어남
const RAID_TIME = 600;
const DEATH_COST = 60;
const RUSH_TIME = 1200; // 보스 러시: 20분 (사용자)
// 영상: 한 번 깼을 때 받은 것
const GOBLIN_LOOT = [['메모리 코어', 72], ['공간 티끌', 1590], ['마력 핵', 1], ['고블린 피', 37858], ['고블린 코어', 29], ['태초의 빛', 3], ['태초의 광물', 3], ['태초의 전기', 3]];

// 겨울성 레이드: 겨울성 입구에서 겨울 여왕 레이드 티켓을 쓰면 들어감. 레벨 100 이상, 10분 안에
// 얼음 몹들 → 여왕의 호위무사 얼어붙은 핏빛 → 겨울 여왕 (체력 절반에서 2페이즈: 눈보라가 몰아치고 서리 늑대를 부름)
export const WINTER_LV = 100;
export const WINTER_TICKET = '겨울 여왕 레이드 티켓';
const WINTER_STAGES = ['mobs', 'guard', 'queen'];
const WINTER_MOBS = ['snowman', 'yeti', 'frostWolf'];
const WINTER_LOOT = [['프로스티 정수', 25], ['털가죽', 40], ['늑대 이빨', 40], ['조화석', 15]];
const QUEEN_TALK1 = ['…수련을 방해한 게 너로구나.', '이 성의 겨울은 끝나지 않는다.', '얼어붙어라!'];
const QUEEN_TALK2 = ['제법이구나… 하지만 여기까지다.', '눈보라여, 이 자를 덮어라!'];

const RAID_NAME = { lava: '용암동굴 레이드', desert: '사막 레이드', goblin: '바샤크 레이드', winter: '겨울성 레이드' };
const raidCleared = (r) => (r.type === 'lava' ? r.phase === 3 : r.type === 'goblin' ? r.stage >= 2 : r.type === 'desert' ? r.stage >= DESERT_STAGES.length : r.type === 'winter' ? r.stage >= WINTER_STAGES.length : false);
const clock = (sec) => { const mm = Math.max(0, Math.ceil(sec)); return `${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}`; };

const room = (id) => G.map.areaRect[id];
const center = (id) => G.map.raidCenter[id];
const say = (lines, color) => { const r = G.raid; lines.forEach((t, i) => setTimeout(() => { if (G.raid === r) notify(`🔥 용암의 화신: ${t}`, color); }, i * 1600)); };

// ---------- 들어가기 ----------
export function canEnterRush() {
  const p = G.player;
  if (p.lv < RUSH_LV) return `레벨 ${RUSH_LV} 이상만 들어갈 수 있어요`;
  return '';
}
export function enterRush() {
  if (canEnterRush()) return false;
  start({ type: 'rush', area: 'bossRush', idx: 0, loop: 1, smoke: 0, double: 0, got: 0, wait: 2.5, alive: 0, time: RUSH_TIME });
  notify('⚔️ 보스 러시 시작! 보스를 잡을 때마다 토큰 1개', '#ffd24a');
  return true;
}
export function canEnterLava() {
  const p = G.player;
  if (p.lv < LAVA_LV) return `레벨 ${LAVA_LV} 이상만 들어갈 수 있어요`;
  if (!(p.mats[LAVA_TICKET] > 0)) return '용암 레이드 티켓이 없어요 (조합소에서 가죽 3 + 다이아몬드 1 + 마그마 코어 1 + 1만 G)';
  return '';
}
export function enterLava() {
  if (canEnterLava()) return false;
  const p = G.player;
  p.mats[LAVA_TICKET]--;
  start({ type: 'lava', area: 'raidLava', phase: 0, wait: 2, sqT: 4, gobT: 12, boss: null, time: RAID_TIME });
  notify('🔥 용암동굴 레이드 시작! 10분 안에 용암의 화신을 쓰러뜨리세요 (죽으면 타이머 1분이 깎이고 다시 일어나요)', '#ffb070');
  return true;
}

export function canEnterDesert() {
  const p = G.player;
  if (p.lv < DESERT_LV) return `레벨 ${DESERT_LV} 이상만 들어갈 수 있어요`;
  if (!(p.mats[DESERT_KEY] > 0)) return `${DESERT_KEY}이 없어요 (루나아크 조합소에서 데저트 코어 80 + 기억의 파편 6 + 2500만 G)`;
  return '';
}
export function canEnterGoblin() {
  const p = G.player;
  if (p.lv < GOBLIN_LV) return `레벨 ${GOBLIN_LV} 이상만 들어갈 수 있어요`;
  if (!(p.mats[GOBLIN_KEY] > 0)) return `${GOBLIN_KEY}이 없어요 (루나아크 조합소에서 고블린 코어 100 + 기억의 파편 5 + 2500만 G)`;
  return '';
}
export function enterGoblin() {
  if (canEnterGoblin()) return false;
  G.player.mats[GOBLIN_KEY]--;
  start({ type: 'goblin', area: 'raidGoblin', stage: 0, wait: 2, time: RAID_TIME, alive: [] });
  notify('🟢 바샤크 레이드 시작! 10분 안에 [마더고블린] 바샤크를 쓰러뜨리세요', '#7affc8');
  return true;
}

export function enterDesert() {
  if (canEnterDesert()) return false;
  G.player.mats[DESERT_KEY]--;
  start({ type: 'desert', area: 'raidDesert', stage: 0, wait: 2, time: RAID_TIME, alive: [] });
  notify('🏜️ 사막 레이드 시작! 10분 안에 사막 제국의 황제 세네르를 쓰러뜨리세요', '#ffd24a');
  return true;
}

export function canEnterWinter() {
  const p = G.player;
  if (p.lv < WINTER_LV) return `레벨 ${WINTER_LV} 이상만 들어갈 수 있어요`;
  if (!(p.mats[WINTER_TICKET] > 0)) return `${WINTER_TICKET}이 없어요 (조합소에서 털가죽 15 + 늑대 이빨 22 + 조화석 1 + 프로스티 정수 10 + 10만 G)`;
  return '';
}
export function enterWinter() {
  if (canEnterWinter()) return false;
  G.player.mats[WINTER_TICKET]--;
  start({ type: 'winter', area: 'raidWinter', stage: 0, wait: 2, time: RAID_TIME, alive: [], phase: 0, sqT: 5, wolfT: 15, stormT: 12 });
  notify('❄️ 겨울성 레이드 시작! 10분 안에 겨울 여왕을 쓰러뜨리세요', '#9fe8ff');
  return true;
}

function start(r) {
  clearRaidMobs();
  G.raid = r;
  const s = G.map.starts[r.area];
  warpTo(s.x, s.y);
  showUi();
}

// ---------- 끝내기 ----------
function clearRaidMobs() { G.monsters = G.monsters.filter(m => !(m.src && m.src.raid)); G.raidSquares = []; }
export function leaveRaid(msg, color = '#ffe9a0') {
  const r = G.raid;
  if (!r) return;
  G.raid = null;
  clearRaidMobs();
  showUi();
  if (msg) notify(msg, color);
  const p = G.player;
  if (!p.dead) warpTo(G.map.starts.village.x, G.map.starts.village.y);
}
// 죽으면 레이드 실패 (티켓은 이미 썼음)
export function raidOnDeath() {
  const r = G.raid;
  if (!r) return false;
  if (r.time != null) {
    r.time -= DEATH_COST; r.deaths = (r.deaths || 0) + 1;
    const p = G.player;
    if (r.time <= 0) { p.dead = false; p.st = {}; p.hp = p.maxHp; p.mp = p.maxMp; leaveRaid(r.type === 'rush' ? `💀 쓰러졌어요… 남은 시간이 없어서 보스 러시 끝 — 토큰 ${r.got}개를 얻었어요` : `💀 쓰러졌어요… 남은 시간이 없어서 ${RAID_NAME[r.type]} 실패`, '#ff9a9a'); return true; }
    const c = center(r.area);
    p.dead = false; p.st = {}; p.hp = p.maxHp; p.mp = p.maxMp; warpTo(c.x, c.y + 6); p.invuln = 2;
    notify(`💀 쓰러졌어요! 타이머 1분이 깎이고 다시 일어났어요 (남은 시간 ${clock(r.time)})`, '#ff9a9a');
    return true;
  }
  leaveRaid(r.type === 'rush' ? `💀 보스 러시 끝 — 토큰 ${r.got}개를 얻었어요` : r.type === 'desert' || r.type === 'goblin' ? '💀 레이드 실패… (기억의 수정은 없어졌어요)' : r.type === 'winter' ? '💀 겨울성 레이드 실패… (티켓은 없어졌어요)' : '💀 용암동굴 레이드 실패… (티켓은 없어졌어요)', '#ff9a9a');
}
// 레이드 방에서 저장된 채로 다시 켜면 루나마을로
export function raidOnStart() {
  const id = G.map.zoneAt(G.player.x, G.player.y);
  if (id === 'bossRush' || id === 'raidLava' || id === 'raidDesert' || id === 'raidGoblin' || id === 'raidWinter') warpTo(G.map.starts.village.x, G.map.starts.village.y);
  G.raid = null; showUi();
}

// ---------- 매 순간 ----------
export function updateRaid(dt) {
  const r = G.raid;
  if (!r) return;
  if (r.time != null && !raidCleared(r)) {
    r.time -= dt;
    if (r.time <= 0) { if (r.type === 'rush') { leaveRaid(`⏰ 20분이 지났어요 — 보스 러시 끝, 토큰 ${r.got}개를 얻었어요`, '#ffd24a'); return; } leaveRaid(`⏰ 10분이 지났어요… ${RAID_NAME[r.type]} 실패 (${r.type === 'desert' || r.type === 'goblin' ? '기억의 수정' : '티켓'}은 없어졌어요)`, '#ff9a9a'); return; }
  }
  if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0) spawnNext(r); }
  if (r.type === 'lava') lavaTick(r, dt);
  if (r.type === 'desert') desertTick(r, dt);
  if (r.type === 'goblin') goblinTick(r, dt);
  if (r.type === 'winter') winterTick(r, dt);
  squaresTick(dt);
  updateUi();
}
// 마나 재생 배율 (용암의 화신 2페이즈: 크게 감소)
export function raidMpMul() { const r = G.raid; return r && r.type === 'lava' && r.phase === 2 ? 0.1 : 1; }

function spawnNext(r) {
  const c = center(r.area), R = room(r.area);
  if (r.type === 'rush') {
    const key = RUSH_ORDER[r.idx], n = 1 + r.double;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      spawnRaidBoss(key, recLevel(key), c.x + (n > 1 ? Math.cos(a) * 4 : 0), c.y - 3 + (n > 1 ? Math.sin(a) * 4 : 0), R);
    }
    r.alive = n;
    notify(`👑 ${r.loop}바퀴 ${r.idx + 1}/${RUSH_ORDER.length}: ${G.monsters[G.monsters.length - 1].def.name}${n > 1 ? ` × ${n}` : ''}`, '#ffd24a');
  } else if (r.type === 'desert') {
    desertSpawn(r, c, R);
  } else if (r.type === 'winter') {
    winterSpawn(r, c, R);
  } else if (r.type === 'goblin') {
    if (r.stage > 0) return;
    const m = spawnRaidBoss('bashak', GOBLIN_LV, c.x, c.y - 5, R, { rec: GOBLIN_LV });
    r.alive = [m]; r.stage = 1; burst(m.x, m.y, '#7affc8', 30);
    notify('🟢 바샤크: 감히 우리 기지에 들어오다니…', '#7affc8');
  } else {
    r.boss = spawnRaidBoss('lavaAvatar', LAVA_LV, c.x, c.y - 3, R, { rec: LAVA_LV, hp: LAVA_HP, maxHp: LAVA_HP }); // 위키: 체력 1M
    r.phase = 1;
    say(LAVA_TALK1, '#ffb070');
  }
}

// 보스를 잡으면 (world.js onMonsterDead → 여기)
G.hooks.onRaidKill = (m) => {
  const r = G.raid, p = G.player;
  if (!r) return;
  if (r.type === 'rush') {
    if (!m.boss) return;
    p.tokens = (p.tokens || 0) + 1; r.got++;
    addText(m.x, m.y - m.r - 1.6, '+1 토큰', '#ffd24a', true);
    if (--r.alive > 0) return;
    r.idx++;
    if (r.idx >= RUSH_ORDER.length) {
      // 다 잡으면 처음으로, 룰렛 디버프 (위키: 연막, 더블 보스, 월드보스 등 → 월드보스는 아직 없음)
      r.idx = 0; r.loop++;
      const d = Math.random() < 0.5 ? 'smoke' : 'double';
      r[d]++;
      notify(`🎰 룰렛! ${d === 'smoke' ? '☁ 연막' : '👥 더블 보스'} (${r.loop}바퀴째)`, '#ff9aff');
    }
    r.wait = 2.5;
  } else if (r.type === 'goblin') {
    if (m.key !== 'bashak') return;
    for (const [k, n] of GOBLIN_LOOT) p.mats[k] = (p.mats[k] || 0) + n;
    // 파괴 결정을 끼고 바샤크 처치 → 창세의 반작용 (영상: 「보스가 사망할때 파괴 결정을 장착중이면 스킬각성이 가능」)
    if (p.slots.includes('파괴 결정') && !p.skills['창세의 반작용']) learn('창세의 반작용', '파괴 결정을 끼고 바샤크 처치');
    r.stage = 2; r.alive = [];
    notify('🏆 바샤크 레이드 클리어! ' + GOBLIN_LOOT.map(([k, n]) => `${k} ${n.toLocaleString()}`).join(' · ') + ' (5초 뒤 루나마을로)', '#7affc8');
    setTimeout(() => { if (G.raid === r) leaveRaid(); }, 5000);
    return;
  } else if (r.type === 'winter') {
    r.alive = r.alive.filter(o => o !== m && !o.dead);
    if (m.key === 'winterQueen') {
      const got = WINTER_LOOT.map(([k, n]) => { p.mats[k] = (p.mats[k] || 0) + n; return `${k} ${n}`; });
      if (Math.random() < 0.1) { p.mats['한철'] = (p.mats['한철'] || 0) + 1; got.push('한철 1'); if (G.hooks.bigLoot) G.hooks.bigLoot('🔩 한철', '#9fe8ff'); }
      r.stage = WINTER_STAGES.length; r.alive = []; G.raidSquares = [];
      G.monsters = G.monsters.filter(o => !(o.src && o.src.raid && o.minion));
      notify('🏆 겨울성 레이드 클리어! ' + got.join(' · ') + ' (5초 뒤 루나마을로)', '#9fe8ff');
      setTimeout(() => { if (G.raid === r) leaveRaid(); }, 5000);
      return;
    }
    if (m.minion && r.stage === 2) return;      // 여왕이 부른 늑대
    if (!r.alive.length && r.stage < 2) { r.stage++; r.wait = 2; }
  } else if (r.type === 'desert') {
    r.alive = r.alive.filter(o => o !== m && !o.dead);
    if (m.key === 'sener') {
      // 기자의 대결계를 끼고 세네르 처치 → 신성파쇄진 (영상 「신성파쇄진 리뷰」 설명)
      if (p.slots.includes('기자의 대결계') && !p.skills['신성파쇄진']) learn('신성파쇄진', '기자의 대결계를 끼고 세네르 처치');
      r.stage = DESERT_STAGES.length;
      notify('🏆 사막 레이드 클리어! (5초 뒤 루나마을로)', '#ffd24a');
      setTimeout(() => { if (G.raid === r) leaveRaid(); }, 5000);
      return;
    }
    if (!r.alive.length && r.stage < DESERT_STAGES.length) { r.stage++; r.wait = 2; }
  } else if (m === r.boss) {
    // 클리어: 위키 드랍 (돌·철·금·다이아·마나석은 보스 드랍표로 이미 받음)
    const got = [];
    for (const k of LAVA_LOOT) if (Math.random() * 100 < 3.3) { p.mats[k] = (p.mats[k] || 0) + 1; got.push(k); }
    for (const k of got) if (G.hooks.bigLoot) G.hooks.bigLoot(`🐉 ${k}`, '#ff9a4a');
    // 위키: 염화 = 화염 끼고 용암 레이드 클리어 / 냉염 = 냉기·화염 끼고 클리어 (확률)
    const has = (id) => p.slots.includes(id);
    if (has('화염') && !p.skills['염화']) learn('염화', '화염을 끼고 용암 레이드 클리어');
    if ((has('화염') || has('염화')) && has('냉기') && !p.skills['냉염'] && Math.random() < 0.05) learn('냉염', '냉기와 화염을 끼고 용암 레이드 클리어');
    r.phase = 3;
    G.raidSquares = [];
    notify(`🏆 용암동굴 레이드 클리어!${got.length ? ' — ' + got.join(', ') : ''} (5초 뒤 루나마을로)`, '#ffd24a');
    setTimeout(() => { if (G.raid === r) leaveRaid(); }, 5000);
  }
};

// ---------- 용암의 화신 (영상대로) ----------
// 바닥에 큰 네모 불길: 경고 1.2초 → 3초 동안 0.5초마다 피해. 1페이즈 주황, 2페이즈 파랑
// 고블린을 주위에 부름. 2페이즈: 「주의! 마나 재생량이 크게 감소합니다」
function lavaTick(r, dt) {
  const b = r.boss;
  if (!b || b.dead || r.phase === 3) return;
  if (r.phase === 1 && b.hp <= b.maxHp * LAVA_PHASE2) {
    r.phase = 2;
    say(LAVA_TALK2, '#9fe8ff');
    setTimeout(() => { if (G.raid === r) notify('⚠️ 주의! 마나 재생량이 크게 감소합니다', '#7fdcff'); }, 5000);
  }
  r.sqT -= dt;
  if (r.sqT <= 0) {
    r.sqT = r.phase === 2 ? 5 : 6;
    const p = G.player, R = room(r.area), c = center(r.area);
    const color = r.phase === 2 ? '#3ee8ff' : '#ff8a1a';
    const spots = [[p.x, p.y]];
    for (let i = 0; i < 2; i++) { const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 7; spots.push([c.x + Math.cos(a) * d, c.y + Math.sin(a) * d]); }
    for (const [x, y] of spots) addSquare(x, y, 3, color, b, R);
  }
  r.gobT -= dt;
  if (r.gobT <= 0) {
    r.gobT = 20;
    const c = center(r.area), R = room(r.area);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.random();
      const g = spawnRaidBoss('goblin', LAVA_LV, c.x + Math.cos(a) * 9, c.y + Math.sin(a) * 9, R, { minion: true, provoked: 30 });
      burst(g.x, g.y, '#3cbf3c', 10);
    }
    notify('👺 용암의 화신이 고블린을 불렀다!', '#9fffb0');
  }
}

// ---------- 바샤크 레이드 ----------
function goblinTick(r, dt) {
  if (r.stage >= 2) return;
  const p = G.player, m = r.alive[0];
  // 영상: 체력이 약 25%가 되면 2페이즈 (흩뿌리기 + 여러 기둥 + 돌진하며 베기)
  if (m && !m.dead && !m.bashak2 && m.hp <= m.maxHp * 0.25) {
    m.bashak2 = true; m.skillsNow = m.def.skills2; m.cds = {};
    burst(m.x, m.y, '#7affc8', 40, 6);
    notify('🟢 바샤크: 하.. 내가 직접 나서서 네놈들을 부숴주지', '#7affc8');
  }
}

// ---------- 겨울성 레이드 ----------
function winterSpawn(r, c, R) {
  const kind = WINTER_STAGES[r.stage], L = WINTER_LV, list = [];
  const boss = (key, x, y, extra = {}) => { const m = spawnRaidBoss(key, L, x, y, R, { rec: L, ...extra }); list.push(m); return m; };
  if (kind === 'mobs') {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, d = 6 + (i % 3) * 2; const m = boss(WINTER_MOBS[i % 3], c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, { minion: true, provoked: 30 }); burst(m.x, m.y, '#bff0ff', 8); }
    notify('❄️ 성을 지키는 얼음 몹들이다! 다 잡으세요', '#bff0ff');
  } else if (kind === 'guard') {
    const m = boss('frozenBlood', c.x, c.y - 4); burst(m.x, m.y, '#8ae8ff', 30);
    notify('🩸 얼어붙은 핏빛: 여왕님은 현재 폐관 수련중 이시다. 어서 가라!', '#ff9aa8');
  } else if (kind === 'queen') {
    const m = boss('winterQueen', c.x, c.y - 5); burst(m.x, m.y, '#bff0ff', 40, 6);
    r.phase = 1;
    QUEEN_TALK1.forEach((t, i) => setTimeout(() => { if (G.raid === r) notify(`❄️ 겨울 여왕: ${t}`, '#bff0ff'); }, i * 1600));
  }
  r.alive = list;
}
function winterTick(r, dt) {
  if (r.stage >= WINTER_STAGES.length) return;
  const q = r.alive.find(m => m.key === 'winterQueen' && !m.dead);
  if (!q) return;
  const c = center(r.area), R = room(r.area), p = G.player;
  if (r.phase === 1 && q.hp <= q.maxHp * 0.5) {
    r.phase = 2; q.skillsNow = q.def.skills2; q.cds = {};
    burst(q.x, q.y, '#bff0ff', 50, 7);
    QUEEN_TALK2.forEach((t, i) => setTimeout(() => { if (G.raid === r) notify(`❄️ 겨울 여왕: ${t}`, '#bff0ff'); }, i * 1600));
    setTimeout(() => { if (G.raid === r) notify('⚠️ 눈보라! 하늘색 네모가 더 자주 떨어지고 서리 늑대가 몰려와요', '#7fdcff'); }, 3400);
  }
  // 바닥에 서리 네모 (2페이즈엔 더 자주, 더 많이)
  r.sqT -= dt;
  if (r.sqT <= 0) {
    r.sqT = r.phase === 2 ? 4 : 6.5;
    const spots = [[p.x, p.y]];
    for (let i = 0; i < (r.phase === 2 ? 3 : 1); i++) { const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 8; spots.push([c.x + Math.cos(a) * d, c.y + Math.sin(a) * d]); }
    for (const [x, y] of spots) addSquare(x, y, 2.5, '#8ae8ff', q, R);
  }
  if (r.phase !== 2) return;
  // 2페이즈: 서리 늑대를 부름
  r.wolfT -= dt;
  if (r.wolfT <= 0) {
    r.wolfT = 22;
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2 + Math.random();
      const w = spawnRaidBoss('frostWolf', WINTER_LV, c.x + Math.cos(a) * 9, c.y + Math.sin(a) * 9, R, { minion: true, provoked: 30 });
      burst(w.x, w.y, '#dfeaf4', 10);
    }
    notify('🐺 겨울 여왕이 서리 늑대를 불렀다!', '#dfeaf4');
  }
  // 2페이즈: 눈보라 — 가끔 방 전체에 냉기 (프로스티 아머 유물이 있으면 막아 줌)
  r.stormT -= dt;
  if (r.stormT <= 0) {
    r.stormT = 15;
    notify('🌨️ 눈보라가 몰아친다! (냉기)', '#bff0ff');
    effect({ type: 'ring', x: c.x, y: c.y, radius: 15, color: '#e8fbff', dur: 0.8, fill: true });
    if (!p.dead && inRect(R, p.x, p.y)) applyStatus('cold');
  }
}

// ---------- 사막 레이드 (영상대로) ----------
function desertSpawn(r, c, R) {
  const kind = DESERT_STAGES[r.stage], L = DESERT_LV, list = [];
  const boss = (key, x, y, extra = {}) => { const m = spawnRaidBoss(key, L, x, y, R, { rec: L, ...extra }); list.push(m); return m; };
  if (kind === 'mobs') {
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, d = 6 + (i % 3) * 2; const m = boss(DESERT_MOBS[i % 3], c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, { minion: true, provoked: 30 }); burst(m.x, m.y, '#b07aff', 8); }
    notify(r.stage === 0 ? '🏜️ 잡몹이 나왔다! 다 잡으세요' : '🏜️ 대문 너머에 또 잡몹이다!', '#ffe9a0');
  } else if (kind === 'ketia') {
    const m = boss('ketia', c.x, c.y - 4); burst(m.x, m.y, '#b07aff', 30);
    notify('👑 [사막 제국 문지기] 케티아가 나타났다!', '#ffb070');
  } else if (kind === 'gate') {
    boss('desertGate', c.x, c.y - 10, { atkCd: 1e9 });
    notify('🚪 사막 제국의 대문을 부수세요!', '#ff9a9a');
  } else if (kind === 'anubis') {
    const a = boss('anubisRed', c.x - 4, c.y - 4), b = boss('anubisBlue', c.x + 4, c.y - 4);
    a.partner = b; b.partner = a;
    a.onZero = b.onZero = anubisZero;
    notify('⚠️ 아누비스가 둘! 하나를 쓰러뜨리면 8초 안에 다른 하나도 잡아야 해요', '#ffd24a');
  } else if (kind === 'sener') {
    const m = boss('sener', c.x, c.y - 5); burst(m.x, m.y, '#ffd24a', 40);
    SENER_TALK.forEach((t, i) => setTimeout(() => { if (G.raid === r) notify(`☀️ 세네르: ${t}`, '#ffe08a'); }, i * 1800));
  }
  r.alive = list;
}
// 아누비스가 쓰러질 때: 짝이 살아 있으면 기절 (8초 안에 짝을 못 잡으면 부활), 짝이 기절해 있으면 둘 다 쓰러짐
function anubisZero(m) {
  const o = m.partner;
  if (m.stunned) return true;
  if (o && !o.dead && o.stunned) { o.onZero = null; setTimeout(() => { if (!o.dead) damageMonster(o, 10, { noKnock: true }); }, 0); return false; }
  m.stunned = ANUBIS_REVIVE; m.stun = ANUBIS_REVIVE + 0.1;
  addText(m.x, m.y - m.r - 1.2, '기절!', '#ffd24a', true);
  notify(`${m.def.name}가 기절하였습니다. ${ANUBIS_REVIVE}초동안 ${o.def.name}를 잡지 않으면 부활합니다.`, '#ffd24a');
  return true;
}
function desertTick(r, dt) {
  if (r.stage >= DESERT_STAGES.length) return;
  for (const m of r.alive) {
    if (m.key === 'desertGate') { m.atkCd = 1e9; m.x = m.src0x ?? (m.src0x = m.x); m.y = m.src0y ?? (m.src0y = m.y); }
    if (m.stunned > 0 && !m.dead) {
      m.stunned -= dt;
      if (m.stunned <= 0) { m.stunned = 0; m.stun = 0; m.hp = m.maxHp; burst(m.x, m.y, m.def.color, 20); notify(`${m.def.name}가 부활했어요!`, '#ff9a9a'); }
    }
  }
}

function addSquare(x, y, h, color, src, R) {
  x = Math.max(R.x0 + h, Math.min(R.x1 - h + 1, x)); y = Math.max(R.y0 + h, Math.min(R.y1 - h + 1, y));
  G.raidSquares = G.raidSquares || [];
  G.raidSquares.push({ x, y, h, color, src, warn: 1.2, live: 3, tick: 0 });
  effect({ type: 'squareTel', x, y, radius: h, dur: 1.2, color });
}
function squaresTick(dt) {
  const list = G.raidSquares || [], p = G.player;
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    if (s.warn > 0) { s.warn -= dt; if (s.warn <= 0) effect({ type: 'squareZone', x: s.x, y: s.y, radius: s.h, dur: s.live, color: s.color }); continue; }
    s.live -= dt; s.tick -= dt;
    if (s.tick <= 0) {
      s.tick = 0.5;
      if (!p.dead && Math.abs(p.x - s.x) <= s.h && Math.abs(p.y - s.y) <= s.h) hitPlayer(s.src.atk * 0.35, s.src);
    }
    if (s.live <= 0) list.splice(i, 1);
  }
}

// ---------- 화면: 레이드 상태 칸 + 연막 ----------
let ui = null;
function showUi() {
  if (!ui) {
    const hud = document.getElementById('hud');
    const fog = document.createElement('div'); fog.id = 'raid-fog';
    const box = document.createElement('div'); box.id = 'raid-box';
    box.innerHTML = '<span id="raid-txt"></span> <button id="raid-leave" class="sm">나가기</button>';
    hud.prepend(fog); hud.appendChild(box);
    box.querySelector('#raid-leave').addEventListener('click', () => {
      const r = G.raid; if (!r) return;
      leaveRaid(r.type === 'rush' ? `보스 러시를 나왔어요 — 토큰 ${r.got}개를 얻었어요` : r.type === 'desert' || r.type === 'goblin' ? '레이드를 나왔어요 (기억의 수정은 없어졌어요)' : r.type === 'winter' ? '겨울성 레이드를 나왔어요 (티켓은 없어졌어요)' : '용암동굴 레이드를 나왔어요 (티켓은 없어졌어요)');
    });
    ui = { fog, box, txt: box.querySelector('#raid-txt') };
  }
  ui.box.classList.toggle('hidden', !G.raid);
  ui.fog.style.opacity = 0;
}
function updateUi() {
  const r = G.raid; if (!r || !ui) return;
  let t;
  if (r.type === 'rush') {
    const deb = [r.smoke ? `☁ 연막 ×${r.smoke}` : '', r.double ? `👥 더블 보스 ×${r.double}` : ''].filter(Boolean).join(' ');
    t = `⚔️ 보스 러시 ${clock(r.time)} · ${r.loop}바퀴 · ${Math.min(r.idx + 1, RUSH_ORDER.length)}/${RUSH_ORDER.length} · 이번에 얻은 토큰 ${r.got} (가진 것 ${G.player.tokens || 0})${deb ? ' · ' + deb : ''}`;
    ui.fog.style.opacity = Math.min(0.85, r.smoke * 0.32);
  } else if (r.type === 'goblin') {
    const m = r.alive[0], mm = Math.max(0, Math.ceil(r.time));
    t = `🟢 바샤크 레이드 ${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')}${m && !m.dead ? ` · ${m.bashak2 ? '2페이즈' : '1페이즈'} · 바샤크 ${Math.max(0, Math.ceil(m.hp)).toLocaleString()}` : r.stage >= 2 ? ' · 클리어!' : ''}${r.deaths ? ` · 💀 ${r.deaths}번 (−${r.deaths}분)` : ''}`;
  } else if (r.type === 'winter') {
    const names = { mobs: '얼음 몹', guard: '호위무사 얼어붙은 핏빛', queen: '겨울 여왕' };
    const k = WINTER_STAGES[r.stage], mm = Math.max(0, Math.ceil(r.time));
    const hp = r.alive.filter(m => m.boss && !m.dead && !m.minion).map(m => `${m.def.name.replace(/^\[.*?\] /, '')} ${Math.max(0, Math.ceil(m.hp)).toLocaleString()}`).join(' · ');
    t = `❄️ 겨울성 레이드 ${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')} · ${k ? `${Math.min(r.stage + 1, WINTER_STAGES.length)}/${WINTER_STAGES.length} ${names[k]}${k === 'queen' ? (r.phase === 2 ? ' (2페이즈 눈보라)' : ' (1페이즈)') : ''}` : '클리어!'}${k === 'mobs' ? ` (남은 ${r.alive.length})` : hp ? ' · ' + hp : ''}`;
  } else if (r.type === 'desert') {
    const names = { mobs: '잡몹', ketia: '문지기 케티아', gate: '사막 제국의 대문', anubis: '아누비스 둘', sener: '황제 세네르' };
    const k = DESERT_STAGES[r.stage], mm = Math.max(0, Math.ceil(r.time));
    const hp = r.alive.filter(m => m.boss && !m.dead).map(m => `${m.def.name.replace(/^\[.*?\] /, '')} ${Math.max(0, Math.ceil(m.hp)).toLocaleString()}${m.stunned > 0 ? ` (기절 ${Math.ceil(m.stunned)}초)` : ''}`).join(' · ');
    t = `🏜️ 사막 레이드 ${Math.floor(mm / 60)}:${String(mm % 60).padStart(2, '0')} · ${k ? `${Math.min(r.stage + 1, DESERT_STAGES.length)}/${DESERT_STAGES.length} ${names[k]}` : '클리어!'}${k === 'mobs' ? ` (남은 ${r.alive.length})` : hp ? ' · ' + hp : ''}`;
  } else {
    const b = r.boss;
    t = `🔥 용암동굴 레이드 ${clock(r.time)} · ${r.phase === 2 ? '2페이즈 (마나 재생 크게 감소)' : r.phase === 3 ? '클리어!' : '1페이즈'}${b && !b.dead ? ` · 용암의 화신 ${Math.max(0, Math.ceil(b.hp)).toLocaleString()} / ${b.maxHp.toLocaleString()}` : ''}`;
  }
  if (r.type !== 'goblin' && r.deaths) t += ` · 💀 ${r.deaths}번 (−${r.deaths}분)`;
  if (ui.txt.textContent !== t) ui.txt.textContent = t;
}
export function inRaidRoom() { const r = G.raid; return !!r && inRect(room(r.area), G.player.x, G.player.y); }
