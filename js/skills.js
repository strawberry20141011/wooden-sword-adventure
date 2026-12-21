// 기술 (1세계는 쓸 수 있음, 2세계·이벤트는 도감에만): 쓰기, 패시브, 얻기, 각성
import { SKILLS, SKILL_KILL_DROPS, SKILL_HIT_DROPS, MONSTERS, WEAPONS } from './data.js';
import { G } from './state.js';
import { damageMonster, fireProjectile, isFrozen, statusSpeed } from './combat.js';
import { moveEntity } from './world.js';
import { recalc, useMp } from './player.js';
import { effect, addText, notify, burst } from './fx.js';
import { hasRelic } from './data.js';
import { updateLuna } from './luna.js';
import { updatePalace } from './palace.js';

const DEG = Math.PI / 180;
const has = (id) => G.player.slots.includes(id);
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}
function inCone(m, x, y, ang, range, arc) {
  const dx = m.x - x, dy = m.y - y, d = Math.hypot(dx, dy);
  if (d > range + m.r) return false;
  return d < 0.5 + m.r || angDiff(Math.atan2(dy, dx), ang) <= (arc * DEG) / 2;
}
const near = (x, y, r) => G.monsters.filter(m => !m.dead && Math.hypot(m.x - x, m.y - y) <= r + m.r);

// ---------- 기술 얻기 ----------
// 한 번 배운 기술은 다시 못 배움 (각성해서 바뀐 기술도 마찬가지)
// sk.learned: 지금까지 배운 기술 기록 (예전 저장은 지금 가진 기술과 그 각성 전 기술로 채움)
function learnedSet(p) {
  const sk = p.sk || (p.sk = {});
  if (!sk.learned) {
    sk.learned = {};
    for (const id in p.skills) for (let k = id, n = 0; k && SKILLS[k] && n < 10; k = SKILLS[k].from, n++) sk.learned[k] = 1;
  }
  return sk.learned;
}
export function knows(id, p = G.player) { return !!(p.skills[id] || learnedSet(p)[id]); }
export function learn(id, why = '') {
  const p = G.player;
  if (!SKILLS[id] || knows(id, p)) return false;
  p.skills[id] = 1;
  learnedSet(p)[id] = 1;
  const S = SKILLS[id];
  const list = p.slots;
  // 각성: 원래 기술은 없어지고 그 칸에 새 기술이 들어감
  let i = -1;
  if (S.from && p.skills[S.from]) {
    delete p.skills[S.from];
    i = list.indexOf(S.from);
    if (i >= 0) list[i] = id;
    for (let k = 0; k < list.length; k++) if (list[k] === S.from) list[k] = null; // 같은 기술이 다른 칸에도 끼워져 있으면 비움
  }
  if (i < 0) { i = list.indexOf(null); if (i >= 0) list[i] = id; }
  recalc(p);
  const where = i >= 0 ? ` (${'ERT'[i]} 칸에 끼움)` : ' (K 기술 창에서 끼우세요)';
  notify(`${S.from ? '각성! ' : '새 기술: '}${S.icon} ${id}${why ? ' — ' + why : ''}${where}`, '#7fe0ff');
  if (G.hooks.bigLoot) G.hooks.bigLoot(`${S.icon} ${id}`, '#7fe0ff');
  return true;
}
const tryLearn = (id, pct, why) => { if (!knows(id) && Math.random() * 100 < pct) learn(id, why); };
// 몬스터가 떨어뜨린 기술은 스킬북으로 들어옴 → K 기술 창에서 읽어서 배움
export function gainBook(id, why = '') {
  const p = G.player, S = SKILLS[id];
  if (!S) return;
  p.books[id] = (p.books[id] || 0) + 1;
  notify(`📘 ${S.icon} ${id} 스킬북을 얻었어요${why ? ' — ' + why : ''}${knows(id) ? ' (이미 배운 기술이라 거래용)' : ' (K 기술 창에서 읽기)'}`, '#7fe0ff');
  if (G.hooks.bigLoot) G.hooks.bigLoot(`📘 ${id} 스킬북`, '#7fe0ff');
}
// 스킬북은 이미 배운 기술이어도 떨어짐 (거래용). 읽어서 다시 배우지는 못함
const tryBook = (id, pct, why) => { if (Math.random() * 100 < pct) gainBook(id, why); };

// ---------- 기술 쓰기 ----------
export function useSkill(i) {
  const p = G.player;
  const id = p.slots[i];
  if (!id || p.dead) return;
  const S = SKILLS[id];
  if (S.type === 'passive') return; // 패시브는 끼워 두면 계속 효과
  if (!ACT[id]) return; // 아직 못 쓰는 기술 (잠긴 2세계·이벤트 기술)
  if (isFrozen()) return; // 얼어붙으면 못 씀
  if (p.skillLocked) { addText(p.x, p.y - 1.2, '스킬이 잠겼어요 (◇의 형상)', '#c8b8ff'); return; }
  if ((p.skillCd[id] || 0) > 0) return;
  if (p.combo || p.channel || p.chain || p.fuse || (p.dash && p.dash.skill)) return; // 다른 기술 쓰는 중
  const cost = S.mpPct != null ? Math.floor((S.mpBase || 0) + p.mp * S.mpPct) : S.mp === 'half' ? Math.floor(p.mp * 0.5) : S.mp;
  if (p.mp < cost || (S.mp === 'half' && cost < 1)) { addText(p.x, p.y - 1.2, '마나 부족', '#5fb0ff'); return; }
  useMp(p, cost);
  p.skillCd[id] = S.cd;
  p.skillUse[id] = (p.skillUse[id] || 0) + 1;
  ACT[id](p, cost, id);
  afterUse(id, p, cost);
}

// 여러 번 베기 (연속 베기 계열)
function combo(p, id, n, every, mul, range, arc, bleed, color = '#ff4a5a') {
  p.combo = { id, n, every, t: 0, ang: p.aim, dmg: p.atk * mul, range, arc, bleed, color };
}
// 주변에 0.1초마다 피해 (샌드 스톰 계열)
function aura(p, id, t, r, dmg, spd, color, dashBonus) {
  p.aura = { id, t, r, dmg, spd, color, dashBonus, tick: 0, ring: 0 };
}
// 돌진 베기 (일섬 계열)
function rushSlash(p, id, dist, speed, mul, bleed, delay, hit = new Set()) {
  const go = () => {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    p.dash = { vx: ca * speed, vy: sa * speed, t: dist / speed, hit, dmg: p.atk * mul, skill: id, bleed };
    p.invuln = dist / speed + 0.15;
    p.swing = { t: 0, dur: dist / speed + 0.1, ang: p.aim };
    effect({ type: 'line', x: p.x, y: p.y, dx: ca, dy: sa, len: dist, width: 0.6, dur: 0.25, color: '#ffffff' });
  };
  if (delay) { p.windup = { t: delay, go }; effect({ type: 'ring', x: p.x, y: p.y, radius: 0.9, color: '#ffffff', dur: delay }); }
  else go();
}
// 바닥 영역 (마그마 그라운드, 기자의 대결계)
function zone(z) { z.tick = 0; G.zonesFx.push(z); if (!z.chase) effect({ type: z.square ? 'squareZone' : 'zone', x: z.x, y: z.y, radius: z.r, color: z.color, dur: z.t }); }
// 네모 영역 안의 적 (기자의 대결계)
const inSquare = (x, y, h) => G.monsters.filter(m => !m.dead && Math.abs(m.x - x) <= h + m.r && Math.abs(m.y - y) <= h + m.r);

const ACT = {
  '강타'(p) {
    effect({ type: 'cone', x: p.x, y: p.y - 0.2, ang: p.aim, arc: 100 * DEG, range: 2.4, color: '#ffd27a', dur: 0.3 });
    p.swing = { t: 0, dur: 0.25, ang: p.aim };
    for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, p.aim, 2.4, 100)) damageMonster(m, p.atk * 2.5, { skill: '강타' });
  },
  '일격'(p) {
    let best = null, bd = 99;
    for (const m of G.monsters) { if (m.dead || !inCone(m, p.x, p.y, p.aim, 2.6, 80)) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
    p.swing = { t: 0, dur: 0.3, ang: p.aim };
    effect({ type: 'stab', x: p.x, y: p.y - 0.3, ang: p.aim, range: 2.6, dur: 0.2 });
    if (best) { effect({ type: 'shock', x: best.x, y: best.y, radius: 1, dur: 0.3 }); damageMonster(best, p.atk * 6, { skill: '일격' }); }
  },
  '연격'(p) { combo(p, '연격', 3, 0.15, 1.5, 2.4, 110, 0); },
  '해수'(p) {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    effect({ type: 'line', x: p.x, y: p.y, dx: ca, dy: sa, len: 7, width: 2.4, dur: 0.5, color: '#4ab0ff' });
    effect({ type: 'cone', x: p.x, y: p.y - 0.2, ang: p.aim, arc: 45 * DEG, range: 7, color: '#6ac8ff', dur: 0.5 });
    p.swing = { t: 0, dur: 0.3, ang: p.aim };
    for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, p.aim, 7, 45)) {
      m.slow = 5; // 침수: 5초 동안 느려짐
      damageMonster(m, p.atk * 8.5, { skill: '해수', color: '#6ac8ff' });
      if (!m.boss && !m.dead) moveEntity(m, ca * 1.5, sa * 1.5);
    }
  },
  '투석'(p) {
    let best = null, bd = 12;
    for (const m of G.monsters) { if (m.dead) continue; const d = Math.hypot(m.x - p.x, m.y - p.y); if (d < bd) { bd = d; best = m; } }
    const a = best ? Math.atan2(best.y - p.y, best.x - p.x) : p.aim, sp = 14;
    // 영상: 내 둘레 바닥에서 풀 덮인 흙덩이가 동그랗게 솟았다가 던져짐
    for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; burst(p.x + Math.cos(t) * 2.2, p.y + Math.sin(t) * 2.2, i % 2 ? '#4caf3a' : '#7a5a3a', 5); }
    fireProjectile({
      x: p.x + Math.cos(a) * 0.5, y: p.y + Math.sin(a) * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, owner: 'player',
      dmg: p.atk * 5, life: 13 / sp, r: 0.45, hit: new Set(), color: '#4caf3a', skill: '투석',
    });
    p.swing = { t: 0, dur: 0.25, ang: a };
  },
  '재생'(p) {
    const v = Math.round(p.maxHp * 0.3);
    p.hp = Math.min(p.maxHp, p.hp + v);
    addText(p.x, p.y - 1, '+' + v, '#5fe35f');
    effect({ type: 'ring', x: p.x, y: p.y, radius: 1.2, color: '#5fe35f', dur: 0.5, fill: true });
  },
  '연생'(p) { p.channel = { t: 2, tick: 0 }; },
  '샌드 스톰'(p) { aura(p, '샌드 스톰', 5, 2.6, () => p.atk * 0.06 + p.maxMp * 0.01, 1.4, '#e8c87a'); },
  '모래바람난류'(p) { aura(p, '모래바람난류', 6, 3.0, () => p.atk * 0.08 + p.maxMp * 0.02, 1.6, '#f0d890'); },
  '사막의 돌풍'(p) { aura(p, '사막의 돌풍', 5, 2.8, () => p.atk * 0.06 + p.maxMp * 0.035, 1.4, '#d8b060', true); },
  // 영상: 내 발밑에 네모난 무늬가 깔리고, 다 차면 그 위로 금빛 피라미드가 솟음
  '기자의 대결계'(p) {
    const x = p.x, y = p.y, r = 3.5;
    effect({
      type: 'squareTel', x, y, radius: r, dur: 5, color: '#ffd24a',
      onEnd: () => {
        effect({ type: 'pyramid', x, y, radius: r, dur: 5, color: '#ffe066' });
        for (const m of inSquare(x, y, r)) { m.curse = 8; damageMonster(m, p.atk * 7, { skill: '기자의 대결계' }); }
        zone({ id: '기자의 대결계', x, y, r, t: 5, every: 0.5, dmg: () => p.atk * 1.0, color: '#ffd24a', square: true });
      },
    });
  },
  // 신성파쇄진 (영상 「신성파쇄진 리뷰」): 금빛 날개를 펴고 날아올랐다가(약 1초) 내려찍음 → 금빛 폭발 속에 1500% 5번,
  //   이어서 바닥에 흰 피라미드 무늬 네모가 남아 100% 15번 (범위 좁음)
  '신성파쇄진'(p) {
    const r = 3;
    p.invuln = Math.max(p.invuln, 1.1);
    effect({ type: 'ring', x: p.x, y: p.y, radius: 1.4, color: '#ffd24a', dur: 1.0 });
    for (let k = 0; k < 4; k++) later(k * 220, () => burst(p.x, p.y - 0.8, '#ffd24a', 10, 5));
    later(1000, () => {
      const x = p.x, y = p.y;
      effect({ type: 'shock', x, y, radius: r + 0.5, dur: 0.5 });
      effect({ type: 'squareZone', x, y, radius: r, dur: 1.8, color: '#ffd24a' });
      for (let i = 0; i < 5; i++) later(i * 350, () => { burst(x, y, '#fff0a0', 14, 6); for (const m of inSquare(x, y, r)) damageMonster(m, p.atk * 15, { skill: '신성파쇄진', noKnock: true }); });
      later(1750, () => {
        effect({ type: 'pyramid', x, y, radius: r, dur: 2.4, color: '#ffffff' });
        for (let i = 0; i < 15; i++) later(i * 150, () => { for (const m of inSquare(x, y, r)) damageMonster(m, p.atk * 1, { skill: '신성파쇄진', noKnock: true }); });
      });
    });
  },
  '마그마 그라운드'(p) {
    zone({ id: '마그마 그라운드', x: p.x, y: p.y, r: 3, t: 5, every: 0.5, dmg: () => p.atk * 0.6, burn: true, color: '#ff6a2a' });
  },
  '내려찍기'(p) {
    effect({ type: 'shock', x: p.x, y: p.y, radius: 2.4, dur: 0.4 });
    // 영상: 내려찍으면 내 둘레에 흙덩이가 동그랗게 솟아오름
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; burst(p.x + Math.cos(a) * 2, p.y + Math.sin(a) * 2, '#8a6a44', 4); }
    p.swing = { t: 0, dur: 0.3, ang: p.aim };
    for (const m of near(p.x, p.y, 2.4)) {
      m.stun = m.boss ? 0.5 : 1;
      damageMonster(m, p.maxHp * 0.25 + p.atk * 0.1, { skill: '내려찍기' });
    }
  },
  '파괴 결정'(p) {
    let best = null, bd = 99;
    for (const m of G.monsters) {
      if (m.dead || !inCone(m, p.x, p.y, p.aim, 7, 70)) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) { notify('앞에 붙일 적이 없어요'); p.skillCd['파괴 결정'] = 1; p.mp += 80; return; }
    best.crystal = { t: 5, hits: 0, power: p.atk };
    burst(best.x, best.y - 0.4, '#c77dff', 14);
    notify('파괴 결정을 붙였어요! 5초 동안 많이 때리세요', '#c77dff');
  },
  // 창세의 반작용 (영상 「신규 기억 레이드 가이드」): 파란 결정 조각이 적 둘레를 감돌며 5초 동안 받은 피해를 모았다가, 파랗고 흰 빛줄기로 터지며 모은 피해의 80%
  '창세의 반작용'(p) {
    let best = null, bd = 99;
    for (const m of G.monsters) {
      if (m.dead || !inCone(m, p.x, p.y, p.aim, 7, 70)) continue;
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < bd) { bd = d; best = m; }
    }
    if (!best) { notify('앞에 붙일 적이 없어요'); p.skillCd['창세의 반작용'] = 1; p.mp += 80; return; }
    best.crystal = { t: 5, hits: 0, power: p.atk, store: 0 };
    for (let k = 0; k < 10; k++) later(k * 500, () => { if (best.crystal && best.crystal.store != null) burst(best.x, best.y - 0.4, '#3a6aff', 8, 3); });
    notify('창세의 반작용! 5초 동안 준 피해의 80%가 다시 터져요', '#5ab0ff');
  },
  '고블린의 격노'(p) {
    const angry = WEAPONS[p.equip.weapon.tier].name === '고블린의 분노';
    // 영상: 큰 고블린 「한 마리」가 나옴. 잡은 고블린이 많을수록 더 크고 강함 (1000마리 → 체력 1100)
    const k = p.kills.goblin || 0;
    const dmg = (p.atk * 1.5 + k * 0.06) * (angry ? 2 : 1);
    const size = 0.36 + Math.min(0.5, k / 2000);
    G.allies.push({ x: p.x + Math.cos(p.aim), y: p.y + Math.sin(p.aim), r: size * 0.6, size, t: 20, atkCd: 0, dmg, anim: 0, maxHp: 100 + k });
    effect({ type: 'ring', x: p.x + Math.cos(p.aim), y: p.y + Math.sin(p.aim), radius: 1.4, color: '#9fff7a', dur: 0.5, fill: true });
    notify(`큰 고블린이 함께 싸워요! (체력 ${100 + k})`, '#9fff7a');
  },
  '일섬'(p) { rushSlash(p, '일섬', 12, 30, 5, 0.3, 0.25); },
  // 극광결 (영상): 준비 없이 바로 돌진하며 일섬, 지나간 자리에 하늘색 빛줄기가 남음
  '극광결'(p) {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim), x0 = p.x, y0 = p.y;
    rushSlash(p, '극광결', 12, 30, 8, 0.3, 0);
    effect({ type: 'line', x: x0, y: y0, dx: ca, dy: sa, len: 12, width: 1.8, dur: 1.6, color: '#9af0ff' });
    effect({ type: 'line', x: x0, y: y0, dx: ca, dy: sa, len: 12, width: 0.7, dur: 1.2, color: '#ffffff' });
    later(400, () => effect({ type: 'cone', x: p.x, y: p.y, ang: p.aim, arc: 140 * DEG, range: 2.6, color: '#bff6ff', dur: 0.35 }));
  },
  // 자하신성다연절단섬 (영상): 몸이 사라지고 보라 별빛 → 2초 동안 주변을 보라·흰 칼줄이 50번 가르고 검은 연기 → 제자리에 다시 나타남
  '자하신성다연절단섬'(p) {
    const R = 5;
    p.hideT = 2; p.invuln = Math.max(p.invuln, 2.1);
    effect({ type: 'ring', x: p.x, y: p.y, radius: 1.2, color: '#c08aff', dur: 0.4 });
    for (let i = 0; i < 50; i++) later(i * 40, () => {
      if (p.dead) return;
      const a = Math.random() * Math.PI * 2, l = R * 1.6, ox = p.x + (Math.random() - 0.5) * R, oy = p.y + (Math.random() - 0.5) * R;
      effect({ type: 'line', x: ox - Math.cos(a) * l / 2, y: oy - Math.sin(a) * l / 2, dx: Math.cos(a), dy: Math.sin(a), len: l, width: 0.22, dur: 0.18, color: i % 3 ? '#b07aff' : '#ffffff' });
      if (i % 6 === 0) burst(ox, oy, '#1a1020', 4);
      for (const m of near(p.x, p.y, R)) damageMonster(m, p.atk * 0.4, { skill: '자하신성다연절단섬', bleed: 0.1, noKnock: true });
    });
  },
  '멸섬'(p) { rushSlash(p, '멸섬', 14, 48, 9, 0, 0.15); },
  '연속 베기'(p) { combo(p, '연속 베기', 7, 0.07, 0.4, 2.2, 360, 0.01, '#7fd8ff'); },
  '사생결단 - 베기'(p) { combo(p, '사생결단 - 베기', 5, 0.1, 0.95, 2.4, 110, 0.1); },
  '난사'(p) { combo(p, '난사', 12, 0.06, 0.45, 2.3, 360, 0, '#7fd8ff'); },
  '선혈 슬래쉬'(p) { combo(p, '선혈 슬래쉬', 7, 0.08, 0.5, 2.6, 200, 0.03); },
  '선혈참멸'(p) { combo(p, '선혈참멸', 13, 0.07, 0.5, 2.8, 220, 0.05); },
  // 영상: 파란 칼바람 조각이 여러 방향에서 내 주변을 휩쓸고 지나감 (6번)
  '겨울성의 처형'(p) {
    const R = 6;
    p.swing = { t: 0, dur: 0.25, ang: p.aim };
    for (let i = 0; i < 6; i++) setTimeout(() => {
      if (p.dead) return;
      const a = Math.random() * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      for (let j = -2; j <= 2; j++) { // 나란히 날아가는 칼바람 5줄
        const ox = p.x - ca * R - sa * j * 1.3, oy = p.y - sa * R + ca * j * 1.3;
        effect({ type: 'line', x: ox, y: oy, dx: ca, dy: sa, len: R * 2, width: 0.25, dur: 0.3, color: j % 2 ? '#2a6fd0' : '#bfefff' });
      }
      for (const m of near(p.x, p.y, R)) damageMonster(m, p.atk * 2, { skill: '겨울성의 처형', color: '#bfefff', noKnock: true });
    }, i * 150);
  },
  '광명'(p, cost) {
    effect({ type: 'cone', x: p.x, y: p.y - 0.2, ang: p.aim, arc: 60 * DEG, range: 5, color: '#fff4a0', dur: 0.4 });
    for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, p.aim, 5, 60)) damageMonster(m, cost * 5, { skill: '광명', noCrit: true });
  },
  '광천'(p, cost) {
    effect({ type: 'ring', x: p.x, y: p.y, radius: 5, color: '#fff4a0', dur: 0.5, fill: true });
    for (const m of near(p.x, p.y, 5)) damageMonster(m, cost * 10, { skill: '광천', noCrit: true });
  },
};

// ================= 2세계 기술 (영상을 보고 만든 모습·숫자, skills2 메모) =================
const later = (ms, f) => setTimeout(() => { if (!G.player.dead) f(); }, ms);
const stunN = (m, t) => { if (!m.boss && !m.dead) m.stun = Math.max(m.stun || 0, t); }; // 보스는 기절 안 함
function nearest(x, y, r, pred) {
  let b = null, bd = r;
  for (const m of G.monsters) { if (m.dead || (pred && !pred(m))) continue; const d = Math.hypot(m.x - x, m.y - y) - m.r; if (d < bd) { bd = d; b = m; } }
  return b;
}
// 앞쪽 부채꼴 안에서 가장 가까운 적
const front = (p, r, arc) => nearest(p.x, p.y, r, m => inCone(m, p.x, p.y, p.aim, r, arc));
// 끌어당기기 (보스는 안 끌려옴)
function pull(m, x, y, k) {
  if (m.boss || m.dead) return;
  const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy), s = Math.min(Math.max(0, d - 0.9), k);
  if (s > 0) moveEntity(m, (dx / d) * s, (dy / d) * s);
}
// 줄 모양 안의 적
function inLine(m, x, y, ca, sa, len, w) {
  const dx = m.x - x, dy = m.y - y, t = dx * ca + dy * sa;
  return t >= -m.r && t <= len + m.r && Math.abs(-dx * sa + dy * ca) <= w / 2 + m.r;
}
const lineMons = (x, y, ca, sa, len, w) => G.monsters.filter(m => !m.dead && inLine(m, x, y, ca, sa, len, w));
// 날아가는 초승달 검기 (검기·혈참·극혈참): 반달 모양이 앞으로 나아가며 지나간 적을 한 번씩 벰
function flyCrescent(p, id, mul, dist, size, color) {
  const ang = p.aim, ca = Math.cos(ang), sa = Math.sin(ang), x0 = p.x, y0 = p.y, got = new Set(), steps = Math.ceil(dist / 1.1);
  p.swing = { t: 0, dur: 0.25, ang };
  for (let i = 0; i <= steps; i++) later(i * 30, () => {
    const d = (i * dist) / steps, x = x0 + ca * (d - size * 0.5), y = y0 + sa * (d - size * 0.5);
    effect({ type: 'swing', x, y: y - 0.3, ang, arc: 150 * DEG, range: size, dur: 0.14, color });
    for (const m of near(x + ca * size * 0.5, y + sa * size * 0.5, size * 0.75)) if (!got.has(m)) { got.add(m); damageMonster(m, p.atk * mul, { skill: id, color, noKnock: true }); }
  });
}
// 벼락 (낙뢰 계열): 하늘에서 떨어져 바닥에서 불꽃이 위로 튐
function bolt(x, y, r, color = '#e8f4ff') {
  effect({ type: 'line', x: x - 0.15, y: y - 2.5, dx: 0, dy: 1, len: 2.6, width: 0.35, dur: 0.18, color: '#ffffff' });
  effect({ type: 'ring', x, y, radius: r, color, dur: 0.3, fill: true });
  effect({ type: 'shock', x, y, radius: r * 1.1, dur: 0.35 });
  burst(x, y - 0.4, '#bfe6ff', 18, 7);
}
// 파도·충격파: 앞으로 넓은 물결 한 줄
function waveHit(p, id, mul, len, w, color, ang = p.aim, onHit) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  effect({ type: 'line', x: p.x, y: p.y, dx: ca, dy: sa, len, width: w, dur: 0.45, color });
  effect({ type: 'cone', x: p.x, y: p.y - 0.2, ang, arc: 40 * DEG, range: len, color, dur: 0.35 });
  for (const m of lineMons(p.x, p.y, ca, sa, len, w)) { damageMonster(m, p.atk * mul, { skill: id, color, noKnock: true }); if (onHit) onHit(m); }
}
// 낙화참: 대상 둘레로 분홍 직선이 마구 교차하며 벰
function petals(p, id, n, mul, finalMul) {
  const t = front(p, 9, 120);
  const cx = t ? t.x : p.x + Math.cos(p.aim) * 3, cy = t ? t.y : p.y + Math.sin(p.aim) * 3;
  p.swing = { t: 0, dur: 0.3, ang: p.aim };
  for (let i = 0; i < n; i++) later(i * 25, () => {
    const a = Math.random() * Math.PI, ca = Math.cos(a), sa = Math.sin(a);
    effect({ type: 'line', x: cx - ca * 2.6, y: cy - sa * 2.6, dx: ca, dy: sa, len: 5.2, width: 0.12, dur: 0.18, color: i % 3 ? '#ff8ac8' : '#ffffff' });
    if (i % 4 === 0) burst(cx, cy - 0.4, '#ffb0d8', 3, 4);
    for (const m of near(cx, cy, 2.6)) damageMonster(m, p.atk * mul, { skill: id, color: '#ffb0d8', noKnock: true, dot: i % 2 === 1 });
  });
  if (finalMul) later(n * 25 + 100, () => { // 만개: 마지막에 벚꽃 낙인이 터짐
    effect({ type: 'ring', x: cx, y: cy, radius: 3, color: '#ff6ab0', dur: 0.5, fill: true });
    effect({ type: 'shock', x: cx, y: cy, radius: 3.2, dur: 0.5 });
    burst(cx, cy - 0.4, '#ffb0d8', 30, 7);
    for (const m of near(cx, cy, 3)) damageMonster(m, p.atk * finalMul, { skill: id, color: '#ff6ab0' });
  });
}
// 얼음 (아이스 픽 계열): 쓴 마나로 피해
function ice(p, id, cost, mul, boomMul, passes) {
  const t = front(p, 11, 70);
  const a = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.aim, tx = t ? t.x : p.x + Math.cos(a) * 9, ty = t ? t.y : p.y + Math.sin(a) * 9;
  const L = Math.hypot(tx - p.x, ty - p.y);
  p.swing = { t: 0, dur: 0.25, ang: a };
  effect({ type: 'line', x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), len: L, width: 0.25, dur: 0.2, color: '#bff4ff' });
  const hitT = (k) => { if (t && !t.dead) damageMonster(t, cost * k, { skill: id, color: '#a6ecff', noKnock: true, noCrit: true }); };
  const boom = () => {
    effect({ type: 'ring', x: tx, y: ty, radius: boomMul ? 2.6 : 1.3, color: '#7fe8ff', dur: 0.45, fill: true });
    burst(tx, ty - 0.4, '#dff8ff', boomMul ? 26 : 12, 6);
    if (boomMul) for (const m of near(tx, ty, 2.6)) damageMonster(m, cost * boomMul, { skill: id, color: '#7fe8ff', noKnock: true, noCrit: true });
  };
  if (!passes) { later(120, () => { hitT(mul); boom(); }); return; }
  // 빙추: 얼음 가시가 적을 2~3번 왔다갔다 하며 때린 뒤 크게 터짐
  for (let i = 0; i < passes; i++) later(150 + i * 320, () => {
    const b = Math.random() * Math.PI * 2, ca = Math.cos(b), sa = Math.sin(b);
    effect({ type: 'line', x: tx - ca * 3, y: ty - sa * 3, dx: ca, dy: sa, len: 6, width: 0.3, dur: 0.25, color: '#9ff0ff' });
    hitT(mul / passes);
  });
  later(150 + passes * 320, boom);
}
// 사슬 (포쇄결박·감천쇄묘)
function chains(p, id, list, tickMul, bossMul, finalMul, breakable) {
  if (!list.length) return false;
  p.chain = { id, list, n: 5, t: 0.3, tickMul, bossMul, finalMul, breakable };
  return true;
}

Object.assign(ACT, {
  // (일점 집중은 영상이 없어 위키 글 「한 점에 압축시켜 찌름」대로 만듦)
  '일점 집중'(p) {
    const t = front(p, 3.4, 40);
    p.swing = { t: 0, dur: 0.25, ang: p.aim, stab: true };
    effect({ type: 'stab', x: p.x, y: p.y - 0.3, ang: p.aim, range: 3.4, dur: 0.2 });
    if (t) { effect({ type: 'shock', x: t.x, y: t.y, radius: 0.8, dur: 0.3 }); damageMonster(t, p.atk * 5, { skill: '일점 집중' }); }
  },
  '일점 폭발'(p, cost) {
    const extra = cost - 200, t = front(p, 3.4, 40);
    p.swing = { t: 0, dur: 0.25, ang: p.aim, stab: true };
    effect({ type: 'stab', x: p.x, y: p.y - 0.3, ang: p.aim, range: 3.4, dur: 0.2 });
    if (t) {
      effect({ type: 'ring', x: t.x, y: t.y, radius: 1.8, color: '#ff7a4a', dur: 0.4, fill: true });
      burst(t.x, t.y - 0.4, '#ffb07a', 22, 7);
      damageMonster(t, p.atk * 5 + extra * 25, { skill: '일점 폭발', color: '#ff9a6a' });
    }
  },
  '회전참수'(p) {
    effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim, arc: Math.PI * 2, range: 2.8, dur: 0.3, color: '#ffffff' });
    p.swing = { t: 0, dur: 0.3, ang: p.aim };
    for (const m of near(p.x, p.y, 2.8)) damageMonster(m, p.atk * 7, { skill: '회전참수' });
  },
  // 영상: 내 둘레에 붉은-분홍 고리 소용돌이가 적을 끌어당긴 뒤 빙글 돌며 벰
  '흡풍월참'(p) {
    for (let i = 0; i < 3; i++) later(i * 100, () => effect({ type: 'ring', x: p.x, y: p.y, radius: 5.5 - i * 1.6, color: i % 2 ? '#ff6a9a' : '#d8203a', dur: 0.3 }));
    for (const m of near(p.x, p.y, 6)) pull(m, p.x, p.y, 6);
    later(330, () => {
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim, arc: Math.PI * 2, range: 3, dur: 0.3, color: '#ff6a9a' });
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim + 1, arc: Math.PI * 2, range: 2.4, dur: 0.3, color: '#ffffff' });
      p.swing = { t: 0, dur: 0.3, ang: p.aim };
      for (const m of near(p.x, p.y, 3)) { stunN(m, 1); damageMonster(m, p.atk * 10, { skill: '흡풍월참', color: '#ff8ab0', noKnock: true }); }
    });
  },
  // 영상: 빙글 도는 베기(파랑·분홍 자국) → 하얗게 번쩍 → 커다란 금빛 초승달
  '회천월극'(p) {
    for (let i = 0; i < 3; i++) later(i * 110, () => {
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim + i * 2.1, arc: Math.PI * 1.5, range: 2.8, dur: 0.2, color: i % 2 ? '#ff8ac8' : '#7fe8ff' });
      p.swing = { t: 0, dur: 0.12, ang: p.aim + i * 2.1 };
    });
    later(340, () => effect({ type: 'ring', x: p.x, y: p.y, radius: 2.2, color: '#ffffff', dur: 0.2, fill: true }));
    later(450, () => {
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim, arc: 220 * DEG, range: 4.6, dur: 0.45, color: '#ffd24a' });
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim, arc: 200 * DEG, range: 3.6, dur: 0.45, color: '#fff0a0' });
      for (const m of near(p.x, p.y, 4.6)) damageMonster(m, p.atk * 27.5, { skill: '회천월극', color: '#ffd24a' });
    });
  },
  '낙화참'(p) { petals(p, '낙화참', 40, 0.4, 0); },
  '낙화참 · 만개'(p) { petals(p, '낙화참 · 만개', 60, 0.5, 5.55); },
  '아이스 픽'(p, cost) { ice(p, '아이스 픽', cost, 15, 0, 0); },
  '아이스 붐'(p, cost) { ice(p, '아이스 붐', cost, 15, 5, 0); },
  '빙추'(p, cost) { ice(p, '빙추', cost, 15, 5, 3); },
  '검기'(p) { flyCrescent(p, '검기', 1, 8, 1.4, '#cfefff'); },
  '혈참'(p) { flyCrescent(p, '혈참', 7.5, 9, 1.7, '#ff3a4a'); },
  '극혈참'(p) { flyCrescent(p, '극혈참', 13.5, 12, 2.8, '#e8f6ff'); },
  // 영상: 길게 가로지르는 파란 빛줄기 → 대상까지 파란 두 줄 → 작은 파란 구슬이 날아가 한 방
  '공간참'(p) {
    const t = nearest(p.x, p.y, 14), a = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.aim;
    const tx = t ? t.x : p.x + Math.cos(a) * 10, ty = t ? t.y : p.y + Math.sin(a) * 10, L = Math.hypot(tx - p.x, ty - p.y);
    const px = -Math.sin(a), py = Math.cos(a);
    effect({ type: 'line', x: p.x - px * 6, y: p.y - py * 6, dx: px, dy: py, len: 12, width: 0.2, dur: 0.35, color: '#4a8aff' });
    later(150, () => { for (const o of [-0.25, 0.25]) effect({ type: 'line', x: p.x + px * o, y: p.y + py * o, dx: Math.cos(a), dy: Math.sin(a), len: L, width: 0.14, dur: 0.35, color: '#6aa8ff' }); });
    for (let i = 1; i <= 6; i++) later(250 + i * 40, () => effect({ type: 'ring', x: p.x + (tx - p.x) * i / 6, y: p.y + (ty - p.y) * i / 6, radius: 0.35, color: '#9fc8ff', dur: 0.15, fill: true }));
    later(520, () => {
      effect({ type: 'shock', x: tx, y: ty, radius: 1.4, dur: 0.35 });
      for (const m of near(tx, ty, 1.2)) damageMonster(m, p.atk * 25, { skill: '공간참', color: '#9fc8ff' });
    });
  },
  // (충격파 영상은 못 봐서 파동 영상의 물결 한 번으로 만듦)
  '충격파'(p) { p.swing = { t: 0, dur: 0.3, ang: p.aim }; waveHit(p, '충격파', 30, 8, 3, '#bfeaff'); },
  // 영상: 큰 옅은 하늘색 물결 3번 (375·800·1200% 옛 글 → 위키 600·1200·1800%), 느려짐 + 10%로 1초 기절 (보스 빼고)
  '파동'(p) {
    [6, 12, 18].forEach((mul, i) => later(i * 1200, () => {
      p.swing = { t: 0, dur: 0.3, ang: p.aim };
      waveHit(p, '파동', mul, 9, 4, '#cdeeff', p.aim, m => { m.slow = 3; if (Math.random() < 0.1) stunN(m, 1); });
    }));
  },
  '포쇄결박'(p, cost, id) {
    const list = near(p.x, p.y, 8).filter(m => !m.boss);
    if (!chains(p, id, list, 1, 0, 5, true)) { addText(p.x, p.y - 1.2, '끌어올 적이 없어요 (보스는 안 돼요)', '#cfd8e0'); p.mp += cost; p.skillCd[id] = 1; }
  },
  // 영상: 내 둘레 파란 구, 가운데 파란 구슬에서 모든 적에게 하얀-파란 사슬 → 끌어옴 → 소용돌이
  '감천쇄묘'(p, cost, id) {
    effect({ type: 'ring', x: p.x, y: p.y, radius: 8, color: '#3a7aff', dur: 1.6, fill: true });
    if (!chains(p, id, near(p.x, p.y, 8), 2, 1, 16, false)) { addText(p.x, p.y - 1.2, '주변에 적이 없어요', '#cfd8e0'); p.mp += cost; p.skillCd[id] = 1; }
  },
  // 영상 글: 삼지창 잔상을 앞으로, 맞은 적은 느려지고 주변 적과 함께 피해
  '급류'(p) {
    p.sk.rapidKill = 0;
    p.swing = { t: 0, dur: 0.3, ang: p.aim, stab: true };
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim), got = new Set();
    effect({ type: 'line', x: p.x, y: p.y, dx: ca, dy: sa, len: 9, width: 1.2, dur: 0.45, color: '#3a9aff' });
    for (const m of lineMons(p.x, p.y, ca, sa, 9, 1.2)) {
      m.slow = 3;
      for (const o of near(m.x, m.y, 2)) if (!got.has(o)) { got.add(o); damageMonster(o, p.atk * 3.5, { skill: '급류', color: '#6ac8ff', noKnock: true }); }
      effect({ type: 'ring', x: m.x, y: m.y, radius: 2, color: '#6ac8ff', dur: 0.35 });
    }
  },
  '천수창'(p) { spearWater(p, '천수창', 7, 2, false); },
  // 영상: 땅을 따라 파란 삼지창 자국 → 적에게 커다란 옅은 파란 물기둥 (적을 쫓아감)
  '피어라이즈'(p) { spearWater(p, '피어라이즈', 9.99, 3.5, true); },
  '낙뢰'(p) {
    const t = front(p, 7, 60), x = t ? t.x : p.x + Math.cos(p.aim) * 3, y = t ? t.y : p.y + Math.sin(p.aim) * 3;
    bolt(x, y, 2);
    for (const m of near(x, y, 2)) {
      // 뇌제 각성 준비: 낙뢰 1500번 뒤 보이드로버에게 낙뢰를 맞힘 → 이제 보이드로버의 낙뢰에 맞으면 각성
      if (m.key === 'voidRover' && (p.skillUse['낙뢰'] || 0) >= 1500 && !knows('뇌제') && !p.sk.roverBolt) { p.sk.roverBolt = true; notify('⚡ 보이드로버에게 낙뢰를 맞혔어요! 이제 보이드로버의 낙뢰에 맞으면 뇌제로 각성해요', '#cfe8ff'); }
      stunN(m, 3); damageMonster(m, p.atk * 13.25, { skill: '낙뢰', color: '#cfe8ff' });
    }
  },
  '뇌제'(p) {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    [9.55, 7.55, 5.55].forEach((mul, i) => later(i * 180, () => {
      const x = p.x + ca * (2 + i * 2.2), y = p.y + sa * (2 + i * 2.2);
      bolt(x, y, 1.8);
      for (const m of near(x, y, 1.8)) { stunN(m, 3); damageMonster(m, p.atk * mul, { skill: '뇌제', color: '#cfe8ff' }); }
    }));
  },
  // (스트라이크 영상은 못 봐서 위키 글 「가운데 벼락 + X자 벼락」대로 만듦)
  '스트라이크'(p) {
    const t = front(p, 8, 60), x = t ? t.x : p.x + Math.cos(p.aim) * 4, y = t ? t.y : p.y + Math.sin(p.aim) * 4;
    bolt(x, y, 2.2);
    for (const m of near(x, y, 2.2)) { stunN(m, 3); damageMonster(m, p.atk * 16.25, { skill: '스트라이크', color: '#cfe8ff' }); }
    [5, 6, 7].forEach((mul, i) => later(200 + i * 180, () => {
      const got = new Set();
      for (const a of [Math.PI / 4, -Math.PI / 4]) {
        const ca = Math.cos(a), sa = Math.sin(a);
        effect({ type: 'line', x: x - ca * 3.5, y: y - sa * 3.5, dx: ca, dy: sa, len: 7, width: 0.5, dur: 0.25, color: '#e8f4ff' });
        for (const m of lineMons(x - ca * 3.5, y - sa * 3.5, ca, sa, 7, 0.9)) if (!got.has(m)) { got.add(m); damageMonster(m, p.atk * mul, { skill: '스트라이크', color: '#cfe8ff', noKnock: true }); }
      }
      burst(x, y - 0.4, '#bfe6ff', 10, 6);
    }));
  },
  // 영상: 굵은 하늘색 빛줄기가 앞으로 부채처럼 펼쳐지고 → 돌진 → 하양·하늘색 번쩍, 한 방 (방어력 관통)
  '맹습'(p) {
    const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
    for (let i = -2; i <= 2; i++) { const a = p.aim + i * 0.18; effect({ type: 'line', x: p.x, y: p.y, dx: Math.cos(a), dy: Math.sin(a), len: 7, width: 0.45, dur: 0.3, color: '#5fe8ff' }); }
    const dist = 7, sp = 40;
    p.dash = { vx: ca * sp, vy: sa * sp, t: dist / sp, hit: new Set(), dmg: p.atk * 30, skill: '맹습', pierceDef: true };
    p.invuln = dist / sp + 0.15;
    p.swing = { t: 0, dur: dist / sp + 0.1, ang: p.aim };
    later(220, () => effect({ type: 'ring', x: p.x, y: p.y, radius: 2, color: '#e0fbff', dur: 0.25, fill: true }));
  },
  // 위키·영상 글: 속도 +120, 지나간 자리에 낙인 → 폭발 (낙인당 400%, 최대 10개 4000%)
  '◇의 발걸음'(p) { p.diamond = { t: 3, mark: 0, marks: [] }; },
  // 영상: 앞을 3번 벰 (500%씩), 공중에서 쓰면 모두 2000%
  '사예'(p) {
    const mul = p.air ? 20 / 3 : 5;
    for (let i = 0; i < 3; i++) later(i * 120, () => {
      effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim + (i - 1) * 0.35, arc: 150 * DEG, range: 3, dur: 0.15, color: i === 1 ? '#ffffff' : '#bfe0ff' });
      p.swing = { t: 0, dur: 0.12, ang: p.aim };
      for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, p.aim, 3, 150)) damageMonster(m, p.atk * mul, { skill: '사예', noKnock: true });
    });
  },
  '마나 결합'(p) { p.fuse = { t: 3, id: '마나 결합' }; effect({ type: 'ring', x: p.x, y: p.y, radius: 1.4, color: '#7f9cff', dur: 3 }); },
  '마나 정련'(p) { p.fuse = { t: 3, id: '마나 정련' }; effect({ type: 'ring', x: p.x, y: p.y, radius: 1.4, color: '#c77dff', dur: 3 }); },
  // 영상: 하늘에서 벼락 → 커다란 하양-파랑 문양 원과 번개 → 옅은 파란 창이 내리꽂힘 → 파란 반짝이 (회전 참격 10번)
  '뇌창'(p) {
    const t = front(p, 8, 70), x = t ? t.x : p.x + Math.cos(p.aim) * 4, y = t ? t.y : p.y + Math.sin(p.aim) * 4;
    bolt(x, y, 2);
    for (const m of near(x, y, 2)) damageMonster(m, p.atk * 5, { skill: '뇌창', color: '#cfe8ff', noKnock: true });
    later(250, () => { effect({ type: 'ring', x, y, radius: 3.5, color: '#e8f4ff', dur: 0.8 }); effect({ type: 'ring', x, y, radius: 2.6, color: '#7fc0ff', dur: 0.8 }); });
    later(500, () => {
      effect({ type: 'stab', x: x - 0.1, y: y - 3, ang: Math.PI / 2, range: 3, dur: 0.3 });
      effect({ type: 'shock', x, y, radius: 2.8, dur: 0.4 });
      for (const m of near(x, y, 2.8)) damageMonster(m, p.atk * 20, { skill: '뇌창', color: '#9fd0ff' });
    });
    for (let i = 0; i < 10; i++) later(700 + i * 80, () => {
      effect({ type: 'swing', x, y: y - 0.3, ang: i * 1.3, arc: Math.PI * 1.2, range: 3, dur: 0.12, color: '#9fd0ff' });
      if (i % 3 === 0) burst(x, y - 0.4, '#cfe8ff', 6, 5);
      for (const m of near(x, y, 3)) damageMonster(m, p.atk * 2, { skill: '뇌창', color: '#9fd0ff', noKnock: true, dot: i % 2 === 1 });
    });
  },
});

// 천수창·피어라이즈: 삼지창이 앞으로 나간 뒤 물기둥이 번당 피해 (8번)
function spearWater(p, id, mul, tick, chase) {
  const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
  p.swing = { t: 0, dur: 0.3, ang: p.aim, stab: true };
  effect({ type: 'line', x: p.x, y: p.y, dx: ca, dy: sa, len: 9, width: 1.2, dur: 0.45, color: '#3a9aff' });
  let first = null;
  for (const m of lineMons(p.x, p.y, ca, sa, 9, 1.2)) { if (!first) first = m; damageMonster(m, p.atk * mul, { skill: id, color: '#6ac8ff' }); }
  const x = first ? first.x : p.x + ca * 6, y = first ? first.y : p.y + sa * 6;
  zone({ id: id + ' 물기둥', x, y, r: 1.8, t: 4, every: 0.5, dmg: () => p.atk * tick, color: '#9fdcff', chase });
}

// 할퀴기·마나클로: 기본 공격이 손톱 2번 긁기로 바뀜. 벨수록 빨라지고 세짐 (마나클로는 마나도 더 씀)
G.hooks.claw = () => {
  const p = G.player;
  const mana = has('마나클로'), id = mana ? '마나클로' : has('할퀴기') ? '할퀴기' : null;
  if (!id) return false;
  const k = Math.min(1, (p.clawStack || 0) / 10); // 10번 이어 벨 때 최대 (짐작)
  const cost = mana ? Math.round(300 + 1200 * k) : 300;
  if (p.mp < cost) return false; // 마나가 모자라면 그냥 기본 공격
  useMp(p, cost);
  const mul = mana ? 0.8 + 0.4 * k : 0.4 + 0.2 * k;
  p.atkCd = 0.6 * (1 - 0.4 * k);
  const color = mana ? (k > 0.5 ? '#b47aff' : '#7fb8ff') : '#5fb8ff';
  let hitAny = false;
  for (let j = 0; j < 2; j++) later(j * 80, () => {
    // 영상: 파란 불꽃 손톱, 휘두를 때마다 하얀 곡선 베기 두 줄이 엇갈림
    effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: p.aim + (j ? 0.4 : -0.4), arc: 120 * DEG, range: 2.4, dur: 0.14, color: j ? '#ffffff' : color });
    p.swing = { t: 0, dur: 0.1, ang: p.aim };
    for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, p.aim, 2.4, 120)) {
      hitAny = true;
      damageMonster(m, p.atk * mul, { skill: id, color, noKnock: true });
      // 맹습: ◇의 발걸음을 쓰는 동안 손톱으로 때리면 (확률 짐작 1%)
      if (p.diamond) tryLearn('맹습', 1, '◇의 발걸음을 쓰며 손톱으로 때림');
      // 마나클로: 마력 핵 10개, 공간 티끌 5000개를 가진 채 할퀴기로 때리면 (확률 짐작 0.5%)
      if (id === '할퀴기' && (p.mats['마력 핵'] || 0) >= 10 && (p.mats['공간 티끌'] || 0) >= 5000) tryLearn('마나클로', 0.5, '마력 핵·공간 티끌을 가진 채 할퀴기');
    }
    if (j === 1) { p.clawStack = hitAny ? (p.clawStack || 0) + 1 : 0; p.clawAt = G.time; }
  });
  return true;
};

// 매 순간: 사슬·◇ 낙인·마나 결합
function updateW2(dt) {
  const p = G.player;
  if (p.clawStack && G.time - (p.clawAt || 0) > 2) p.clawStack = 0; // 2초 안 베면 처음부터 (짐작)
  if (p.chain) {
    const c = p.chain;
    c.t -= dt;
    if (c.t <= 0) {
      c.t = 0.3; c.n--;
      c.list = c.list.filter(m => !m.dead);
      for (const m of c.list) {
        const d = Math.hypot(m.x - p.x, m.y - p.y);
        effect({ type: 'line', x: p.x, y: p.y, dx: (m.x - p.x) / (d || 1), dy: (m.y - p.y) / (d || 1), len: d, width: 0.12, dur: 0.3, color: c.breakable ? '#d8dee8' : '#cfe8ff' });
        pull(m, p.x, p.y, d / (c.n + 1));
        damageMonster(m, p.atk * (m.boss ? c.bossMul : c.tickMul), { skill: c.id, color: '#cfe8ff', noKnock: true });
      }
      if (c.n <= 0 || !c.list.length) {
        p.chain = null;
        effect({ type: 'ring', x: p.x, y: p.y, radius: 2.6, color: c.breakable ? '#ffffff' : '#7fc0ff', dur: 0.4, fill: true });
        effect({ type: 'shock', x: p.x, y: p.y, radius: 2.8, dur: 0.4 });
        for (const m of c.list) if (!m.dead) { stunN(m, 1.5); damageMonster(m, p.atk * c.finalMul, { skill: c.id, color: '#cfe8ff' }); }
      }
    }
  }
  if (p.diamond) {
    const d = p.diamond;
    d.t -= dt; d.mark -= dt;
    if (d.mark <= 0 && d.marks.length < 10) {
      d.mark = 0.3;
      d.marks.push({ x: p.x, y: p.y });
      effect({ type: 'ring', x: p.x, y: p.y, radius: 0.7, color: '#d8c8ff', dur: d.t + 0.1, fill: true });
    }
    if (d.t <= 0) {
      p.diamond = null;
      for (const mk of d.marks) {
        effect({ type: 'shock', x: mk.x, y: mk.y, radius: 1.6, dur: 0.35 });
        burst(mk.x, mk.y - 0.3, '#e8dcff', 6, 5);
        for (const m of near(mk.x, mk.y, 1.6)) damageMonster(m, p.atk * 4, { skill: '◇의 발걸음', color: '#d8c8ff', noKnock: true });
      }
    }
  }
  if (p.fuse) {
    p.fuse.t -= dt;
    if (p.fuse.t <= 0) {
      const id = p.fuse.id; p.fuse = null;
      const amt = Math.floor(p.mp);
      useMp(p, amt);
      const per = id === '마나 정련' ? 7e7 : 1e8;
      p.sk.coreStore = (p.sk.coreStore || 0) + amt;
      let n = 0;
      while (p.sk.coreStore >= per) { p.sk.coreStore -= per; n += id === '마나 정련' ? 1 + (Math.random() < 0.5 ? 1 : 0) : 1; }
      if (n) { p.mats['마력 핵'] = (p.mats['마력 핵'] || 0) + n; p.sk.fused = (p.sk.fused || 0) + n; }
      effect({ type: 'ring', x: p.x, y: p.y, radius: 1.8, color: '#9fb0ff', dur: 0.4, fill: true });
      notify(`🔋 마나 ${amt.toLocaleString()}을 코어에 넣었어요 (모인 마나 ${Math.floor(p.sk.coreStore).toLocaleString()} / ${(per / 1e6)}M)${n ? ` — 🔮 마력 핵 ${n}개!` : ''}`, '#9fb0ff');
      if (id === '마나 결합' && (p.sk.fused || 0) >= 50) learn('마나 정련', '마나 결합으로 마력 핵 50개');
    }
  }
}

// ---------- 1세계 기술 · 조건이 2세계 (위키 숫자 + 영상 모션) ----------
Object.assign(ACT, {
  // 영상(그라운드 크래셔 스킬 리뷰): 무기를 크게 휘둘러 내려찍음(약 0.5초) → 발밑에 파란 고리 + 앞쪽 땅이 네모 흙덩이로 갈라짐
  //  위키: 땅을 내리찍어 공격 후 세 방향으로 쪼개져 공격, 최대 체력 35% + 25%, 공중에 뜸 1초
  '그라운드 크래셔'(p) {
    const a0 = p.aim, x0 = p.x, y0 = p.y, len = 7, width = 1.6, spread = 0.5;
    const dirs = [-spread, 0, spread].map(o => [Math.cos(a0 + o), Math.sin(a0 + o)]);
    p.swing = { t: 0, dur: 0.5, ang: a0 };
    for (const [dx, dy] of dirs) effect({ type: 'line', x: x0, y: y0, dx, dy, len, width, dur: 0.5, color: '#6ac8ff' });
    later(500, () => {
      effect({ type: 'shock', x: x0, y: y0, radius: 1.6, dur: 0.4 });
      effect({ type: 'ring', x: x0, y: y0, radius: 1.2, color: '#4aa8ff', dur: 0.4 });
      const hit = new Set(near(x0, y0, 1.6));
      for (const [dx, dy] of dirs) {
        effect({ type: 'line', x: x0, y: y0, dx, dy, len, width: width * 0.6, dur: 0.4, color: '#8a6a44' });
        for (let k = 1; k <= 6; k++) burst(x0 + dx * len * k / 6, y0 + dy * len * k / 6, '#b8946a', 5);
        for (const m of lineMons(x0, y0, dx, dy, len, width)) hit.add(m);
      }
      for (const m of hit) { m.stun = Math.max(m.stun || 0, 1); damageMonster(m, p.maxHp * 0.35 + p.atk * 0.25, { skill: '그라운드 크래셔' }); }
    });
  },
  // 영상(연벚참 벚화섬 쇼츠): 내 둘레 사방으로 분홍 곡선 베기가 약 1초 동안 몰아침 + 벚꽃잎
  //  위키: 1회당 80% (10% 출혈), 총 880% → 11번, 마지막에 폭발시켜 넉백
  '연벚참'(p) {
    combo(p, '연벚참', 11, 0.09, 0.8, 2.8, 360, 0.1, '#ff9ac8');
    for (let i = 0; i < 10; i++) later(i * 100, () => burst(p.x + (Math.random() - 0.5) * 4, p.y + (Math.random() - 0.5) * 4, '#ffc0dc', 3));
    later(1050, () => {
      effect({ type: 'ring', x: p.x, y: p.y, radius: 2.8, color: '#ff9ac8', dur: 0.4, fill: true });
      burst(p.x, p.y - 0.3, '#ffb6d0', 24);
      for (const m of near(p.x, p.y, 2.8)) if (!m.boss) { const a = Math.atan2(m.y - p.y, m.x - p.x); moveEntity(m, Math.cos(a) * 2.5, Math.sin(a) * 2.5); }
    });
  },
  // 영상: 멸섬처럼 앞으로 번쩍 돌진하며 벰 → 맞은 적에 분홍 실선이 약 3초 동안 엇갈려 그어지다(표식) 분홍 폭발
  //  위키: 대미지 1250% (100% 출혈) + 표식을 남긴 후 터트림 500%
  '벚화섬'(p) {
    const hit = new Set();
    rushSlash(p, '벚화섬', 14, 48, 12.5, 1, 0.15, hit);
    const atk = p.atk;
    for (let k = 1; k <= 7; k++) later(300 + k * 400, () => { for (const m of hit) if (!m.dead) { const a = Math.random() * Math.PI; effect({ type: 'line', x: m.x - Math.cos(a) * 1.2, y: m.y - Math.sin(a) * 1.2, dx: Math.cos(a), dy: Math.sin(a), len: 2.4, width: 0.12, dur: 0.35, color: '#ff8ac0' }); } });
    later(3400, () => { for (const m of hit) if (!m.dead) { effect({ type: 'ring', x: m.x, y: m.y, radius: 1.4, color: '#ff6aa8', dur: 0.4, fill: true }); burst(m.x, m.y - 0.4, '#ff9ac8', 18); damageMonster(m, atk * 5, { skill: '벚화섬', color: '#ff8ac0' }); } });
  },
});
// 파라다이스 무사(스폰 앞 NPC): 멸섬 → 벚화섬, 선혈참멸 → 연벚참 (파라다이스 수장의 인정 1개씩)
G.hooks.paradiseTalk = () => {
  const p = G.player, seal = '파라다이스 수장의 인정';
  const pairs = [['멸섬', '벚화섬'], ['선혈참멸', '연벚참']].filter(([a, b]) => p.skills[a] && !knows(b));
  if (!pairs.length) return false;
  if (!(p.mats[seal] > 0)) { notify(`💬 파라다이스 무사: 「${pairs[0][0]}… 우리 비전 기술의 흔적이군. ${seal}을(를) 가져오면 원본을 알려 주지.」`, '#ffd8e8'); return true; }
  const [a, b] = pairs[0];
  p.mats[seal]--; if (!p.mats[seal]) delete p.mats[seal];
  learn(b, `${a}을(를) 보유한 채 ${seal} 소모`);
  return true;
};

// 기술 도감 「100번 쓰기」: 마나·효과 없이 쓴 횟수만 n번 늘리고 각성 확인 (각성되면 거기서 멈춤)
export function useMany(id, n = 100) {
  const p = G.player, S = SKILLS[id];
  if (!S || S.type === 'passive' || !p.skills[id]) return 0;
  const moving = p.moving;
  p.moving = true; // 샌드 스톰: 움직이며 쓴 것으로 침
  let i = 0;
  for (; i < n && p.skills[id]; i++) {
    const cost = S.mpPct != null ? Math.floor((S.mpBase || 0) + p.mp * S.mpPct) : S.mp === 'half' ? Math.floor(p.mp * 0.5) : (S.mp || 0);
    p.skillUse[id] = (p.skillUse[id] || 0) + 1;
    afterUse(id, p, cost);
  }
  p.moving = moving;
  if (p.skills[id]) notify(`${S.icon} ${id} ${i}번 쓴 것으로 쳤어요 (모두 ${p.skillUse[id].toLocaleString()}번)`, '#9fe0ff');
  return i;
}

// 쓴 뒤 각성 조건 확인
function afterUse(id, p, cost) {
  const use = p.skillUse[id];
  if (id === '샌드 스톰') {
    if (p.moving) tryLearn('모래바람난류', 5, '움직이며 샌드 스톰');
    if (G.time - p.lastDash < 0.6) tryLearn('사막의 돌풍', 10, '대쉬하며 샌드 스톰');
  }
  if (id === '일섬' && use >= 200) learn('멸섬', '일섬 200번');
  if (id === '강타' && use >= 300) learn('일격', '강타 300번');
  if (id === '연속 베기' && use >= 100) learn('난사', '연속 베기 100번');
  if (id === '선혈 슬래쉬' && use >= 200) learn('선혈참멸', '선혈 슬래쉬 200번');
  if (id === '재생') { p.sk.regenMp += cost; if (p.sk.regenMp >= 5000) learn('연생', '재생으로 마나 5000'); }
  // ---- 2세계 각성 (위키 조건, 줄인 곳은 알림에 적음) ----
  if (id === '일점 집중') { p.sk.pointMp = (p.sk.pointMp || 0) + cost; if (p.maxMp >= 10000 && p.sk.pointMp >= 10000) learn('일점 폭발', '일점 집중으로 마나 1만'); }
  if (id === '회전참수' && G.monsters.some(m => !m.dead && m.key === 'hallucination' && Math.hypot(m.x - p.x, m.y - p.y) < 8)) tryLearn('흡풍월참', 10, '더 할루시네이션 옆에서 회전참수');
  if (id === '흡풍월참' && (p.mats['회월핵'] || 0) > 0) { p.mats['회월핵']--; learn('회천월극', '흡풍월참을 끼고 회월핵 사용'); }
  if (id === '낙화참' && use >= 5000 && (p.kills.samurai || 0) >= 999 && (p.kills.paradiseChief || 0) >= 999 && p.mats['사무라이들의 성배'] > 0 && p.mats['선혈 사무라이의 일기'] > 0 && p.mats['수장의 일기'] > 0 && p.sk.oldMemory)
    learn('낙화참 · 만개', '일기 두 종류 + 사무라이들의 성배 + 낙화참 5000번 + 선혈의 사무라이·파라다이스 수장 999번 + 옛 수장의 기억');
  if (id === '아이스 픽' && p.mp + cost >= 150000) learn('아이스 붐', '마나 150K 이상에서 아이스 픽');
  if (id === '아이스 붐' && p.mp + cost >= 1500000) learn('빙추', '마나 1.5M 이상에서 아이스 붐');
  if (id === '검기' && use >= 1000 && p.stats.atk > 0 && !p.stats.def && !p.stats.mp && !p.stats.hp) learn('혈참', '검기 1000번 + 스탯을 모두 공격에');
  if (id === '충격파' && use >= 1000 && p.mp + cost >= 250000) learn('파동', '충격파 1000번 + 마나 250K 이상');
  if (id === '포쇄결박' && use >= 1250 && G.monsters.some(m => !m.dead && m.key === 'scala' && Math.hypot(m.x - p.x, m.y - p.y) < 8)) learn('감천쇄묘', '포쇄결박 1250번 + 스칼라 앞에서 쓰기');
  if (id === '광명') { p.sk.lightMp += cost; if (p.sk.lightMp >= 100000) learn('광천', '광명으로 마나 10만'); }
}

// ---------- 때릴 때 / 잡을 때 / 맞을 때 ----------
export function onHitMonster(m, opt) {
  const p = G.player;
  if (m.dead) return;
  // 패시브
  if (has('화염')) damageMonster(m, 5 + p.stats.mp, { dot: true, noKnock: true, color: '#ff9a4a' });
  if (has('냉기') && Math.random() < 0.005) { m.frozen = m.boss ? 0.75 : 1.5; addText(m.x, m.y - m.r - 1, '동상!', '#a6ecff'); }
  if (has('염화')) { m.burn = 5; m.burnDps = 5 + p.stats.mp * 3; }
  if (has('냉염')) { m.burn = 3; m.burnDps = (15 * (5 + p.stats.mp)) / 3; }
  // 때릴 때 얻는 기술
  for (const h of SKILL_HIT_DROPS) if (h.mons.includes(m.key)) tryBook(h.skill, h.chance, `${m.def.name}을(를) 때리다가`);
}

const JAHA_PCT = 10; // 자하신성다연절단섬 확률 (영상·위키 모두 숫자 없음, "매우 낮을 것"이라고만 함)
export function onKillMonster(m, opt) {
  const p = G.player;
  p.kills[m.key] = (p.kills[m.key] || 0) + 1;
  if (!opt.noReward) for (const [id, pct] of SKILL_KILL_DROPS[m.key] || []) tryBook(id, pct, `${m.def.name}에게서`);
  // 고블린의 격노: 고블린의 분노를 들고 고블린 1000마리
  if (m.key === 'goblin' && WEAPONS[p.equip.weapon.tier].name === '고블린의 분노') { p.sk.angryGob++; if (p.sk.angryGob >= 1000) learn('고블린의 격노', '고블린의 분노로 고블린 1000마리'); }
  if (opt.skill === '강타' && p.skills['강타']) { p.sk.smashKills++; if (p.sk.smashKills >= 500) learn('연격', '강타로 500마리'); }
  if (opt.skill === '혈참') { p.sk.bloodKills = (p.sk.bloodKills || 0) + 1; if (p.sk.bloodKills >= 2500) learn('극혈참', '혈참으로 2500마리'); }
  if (opt.skill === '급류') { p.sk.rapidKill = (p.sk.rapidKill || 0) + 1; if (p.sk.rapidKill >= 10) learn('천수창', '급류 한 번에 10마리'); }
  if (opt.skill === '천수창' && m.key === 'poseidon') learn('피어라이즈', '천수창 창으로 포세이돈 막타');
  // 스트라이크: 각성 문구가 뜬 뒤 그 보이드로버가 죽기 전에 뇌제로 50마리
  if (p.sk.strikeOn && m.key === 'voidRover' && m.id === p.sk.strikeOn) {
    p.sk.strikeOn = null;
    if (!knows('스트라이크')) notify(`보이드로버가 쓰러져서 스트라이크 각성 기회가 사라졌어요 (뇌제 ${p.sk.stormKills || 0}/50마리)`, '#ff9a9a');
  }
  if (opt.skill === '뇌제' && p.sk.strikeOn && !knows('스트라이크')) {
    if (!G.monsters.some(o => !o.dead && o.id === p.sk.strikeOn)) p.sk.strikeOn = null;
    else {
      p.sk.stormKills = (p.sk.stormKills || 0) + 1;
      if (p.sk.stormKills % 10 === 0 && p.sk.stormKills < 50) notify(`⚡ 스트라이크 각성: 뇌제로 ${p.sk.stormKills}/50마리`, '#cfe8ff');
      if (p.sk.stormKills >= 50) { p.sk.strikeOn = null; learn('스트라이크', '보이드로버가 쓰러지기 전에 뇌제로 50마리'); }
    }
  }
  // 최초의 파라다이스 수장 (영상): 일섬을 끼고 잡으면 극광결, 그 뒤로 일섬·극광결을 끼고 잡으면 낮은 확률로 자하신성다연절단섬
  if (m.key === 'firstChief') {
    if (!knows('극광결') && has('일섬')) learn('극광결', '일섬을 끼고 최초의 파라다이스 수장 처치');
    else if (!knows('자하신성다연절단섬') && (has('일섬') || has('극광결')) && Math.random() * 100 < JAHA_PCT) learn('자하신성다연절단섬', '최초의 파라다이스 수장 처치 (낮은 확률)');
  }
  if (opt.skill === '연속 베기' && p.hp < p.maxHp * 0.05) learn('사생결단 - 베기', '체력 5% 밑에서 연속 베기로 잡음');
}

export function onPlayerHurt(dmg, opt, src) {
  const p = G.player;
  // 흡풍월참 (위키): 회전참수를 가진 채 더 할루시네이션의 끌어당기기 + 회전참수 콤보에 맞으면 10%
  if (opt.cause === 'pullSpin' && p.skills['회전참수']) tryLearn('흡풍월참', 10, '더 할루시네이션의 끌어당기기 + 회전참수에 맞음');
  // 뇌제 (위키): 낙뢰 1500번 → 보이드로버에게 낙뢰 → 보이드로버의 낙뢰에 맞기
  if (opt.cause === 'voidBolt' && p.skills['낙뢰'] && p.sk.roverBolt && (p.skillUse['낙뢰'] || 0) >= 1500) { p.sk.roverBolt = false; learn('뇌제', '낙뢰 1500번 + 보이드로버에게 낙뢰 + 보이드로버의 낙뢰에 맞음'); }
  // 스트라이크 (위키): 뇌제를 가진 채 보이드로버에게 맞다 보면 각성 문구 → 그 보이드로버가 죽기 전 뇌제로 50마리
  if (src && src.key === 'voidRover' && !src.dead && p.skills['뇌제'] && !knows('스트라이크') && !p.sk.strikeOn && Math.random() < 0.15) {
    p.sk.strikeOn = src.id; p.sk.stormKills = 0;
    notify('⚡ 몸속에서 벼락이 꿈틀거린다… 보이드로버가 쓰러지기 전에 뇌제로 50마리를 잡으세요!', '#ffe14a');
    if (G.hooks.bigLoot) G.hooks.bigLoot('⚡ 각성의 기운', '#ffe14a');
  }
  if (opt.cause === 'groundCrasher' && p.hp <= 0 && has('내려찍기')) learn('그라운드 크래셔', '내려찍기를 끼고 더 할루시네이션의 그라운드 크래셔에 사망'); // 위키 얻는 법
  if (p.chain && p.chain.breakable) { p.chain = null; addText(p.x, p.y - 1.4, '사슬이 끊겼어요!', '#d8dee8'); } // 포쇄결박: 맞으면 끊김
  if (has('경질화')) { p.sk.hardDmg += dmg; if (p.sk.hardDmg >= 100000) learn('초경질', '경질화로 피해 10만'); }
  if (opt.burn && !has('고무 피부') && !has('절대 피부')) { p.burnT = 3; addText(p.x, p.y - 1.4, '화상!', '#ff8a2a'); }
  if (opt.frost) {
    if (has('고무 피부')) tryLearn('절대 피부', 2, '고무 피부로 동상');
    if (!has('절대 피부') && !hasRelic(p, '프로스티 아머')) { p.frostT = 2; addText(p.x, p.y - 1.4, '동상!', '#a6ecff'); }
  }
}

G.hooks.crystalBoom = (m) => {
  const c = m.crystal;
  m.crystal = null;
  if (c.store != null) { // 창세의 반작용: 모은 피해의 80% (이미 방어력이 계산된 피해라 방어력은 다시 안 셈)
    effect({ type: 'shock', x: m.x, y: m.y, radius: 2.2, dur: 0.5 }); effect({ type: 'ring', x: m.x, y: m.y, radius: 2.4, color: '#9ad4ff', dur: 0.5 });
    burst(m.x, m.y - 0.4, '#bfe8ff', 36, 7);
    if (c.store > 0) damageMonster(m, c.store * 0.8, { skill: '창세의 반작용', noKnock: true, pierceDef: true, color: '#9ad4ff' });
    return;
  }
  const mul = Math.min(15, Math.max(1, c.hits));
  effect({ type: 'shock', x: m.x, y: m.y, radius: 1.6, dur: 0.4 });
  burst(m.x, m.y - 0.4, '#ffffff', 30, 6); // 영상: 하얀 조각이 사방으로 터짐
  damageMonster(m, c.power * mul, { skill: '파괴 결정', noKnock: true, color: '#e0a0ff' });
};

// ---------- 매 순간 ----------
export function updateSkills(dt) {
  const p = G.player;
  let spd = 1;

  // 준비 동작 (일섬)
  if (p.windup) { p.windup.t -= dt; if (p.windup.t <= 0) { const go = p.windup.go; p.windup = null; go(); } }

  // 여러 번 베기
  if (p.combo) {
    const c = p.combo;
    c.t -= dt;
    if (c.t <= 0) {
      c.t = c.every; c.n--;
      const wide = c.arc > 150;
      effect(wide
        ? { type: 'swing', x: p.x, y: p.y - 0.3, ang: c.ang + (Math.random() - 0.5) * 0.6, arc: c.arc * DEG, range: c.range, dur: 0.12, color: c.color }
        : { type: 'stab', x: p.x, y: p.y - 0.3, ang: c.ang + (Math.random() - 0.5) * 0.4, range: c.range, dur: 0.12 });
      p.swing = { t: 0, dur: c.every, ang: c.ang, stab: !wide };
      for (const m of G.monsters.slice()) if (inCone(m, p.x, p.y, c.ang, c.range, c.arc)) damageMonster(m, c.dmg, { skill: c.id, bleed: c.bleed, noKnock: true });
      if (c.n <= 0) p.combo = null;
    }
  }

  // 샌드 스톰 계열
  if (p.aura) {
    const a = p.aura;
    a.t -= dt; a.tick -= dt; a.ring -= dt;
    spd *= a.spd;
    if (a.ring <= 0) { a.ring = 0.35; effect({ type: 'ring', x: p.x, y: p.y, radius: a.r, color: a.color, dur: 0.35 }); }
    if (a.tick <= 0) {
      a.tick = 0.1;
      const n = a.dashBonus && p.dash ? 2 : 1;
      for (let k = 0; k < n; k++) for (const m of near(p.x, p.y, a.r)) damageMonster(m, a.dmg(), { skill: a.id, noKnock: true, noCrit: true, color: '#f0d890' });
    }
    if (a.t <= 0) p.aura = null;
  }

  // 연생: 마나를 체력으로
  if (p.channel) {
    const c = p.channel;
    c.t -= dt; c.tick -= dt;
    spd *= 0.5;
    if (c.tick <= 0) {
      c.tick = 0.2;
      const use = Math.min(p.mp, p.maxMp * 0.05);
      useMp(p, use);
      const v = use * 1.2;
      p.hp = Math.min(p.maxHp, p.hp + v);
      if (v >= 1) addText(p.x, p.y - 1, '+' + Math.round(v), '#5fe35f');
    }
    if (c.t <= 0) p.channel = null;
  }

  // 바닥 영역
  for (let i = G.zonesFx.length - 1; i >= 0; i--) {
    const z = G.zonesFx[i];
    z.t -= dt; z.tick -= dt;
    if (z.chase) { // 피어라이즈 물기둥: 가까운 적을 쫓아감
      const m = nearest(z.x, z.y, 10);
      if (m) { const dx = m.x - z.x, dy = m.y - z.y, d = Math.hypot(dx, dy), s = Math.min(d, 5 * dt); if (d > 0.01) { z.x += dx / d * s; z.y += dy / d * s; } }
    }
    if (z.chase && z.tick <= 0) { effect({ type: 'ring', x: z.x, y: z.y, radius: z.r, color: z.color, dur: 0.5, fill: true }); burst(z.x, z.y - 0.6, '#dff4ff', 6, 5); }
    if (z.tick <= 0) {
      z.tick = z.every;
      for (const m of (z.square ? inSquare(z.x, z.y, z.r) : near(z.x, z.y, z.r))) {
        if (z.burn) { m.burn = 2; m.burnDps = p.atk * 0.3; }
        damageMonster(m, z.dmg(), { skill: z.id, noKnock: true, noCrit: true, dot: true, color: z.color });
      }
    }
    if (z.t <= 0) G.zonesFx.splice(i, 1);
  }

  // 화상·동상 (내가 걸린 것)
  if (p.burnT > 0) {
    p.burnT -= dt; p.burnTick -= dt;
    if (p.burnTick <= 0) {
      p.burnTick = 0.5;
      const v = Math.max(1, Math.round(p.maxHp * 0.015));
      p.hp = Math.max(1, p.hp - v);
      addText(p.x, p.y - 1.1, v, '#ff8a2a');
    }
  }
  if (p.frostT > 0) { p.frostT -= dt; spd *= 0.6; }
  if (p.diamond) spd *= 2; // ◇의 발걸음: 속도 +120
  if (p.hideT > 0) { p.hideT -= dt; spd *= 10 / 16; } // 자하신성다연절단섬: 이동 속도 -6 (기본 16 기준)
  p.spdMul = spd * statusSpeed(); // 느려짐·냉기·얼어붙음

  // 패시브 (1초마다)
  p.passT -= dt;
  if (p.passT <= 0) {
    p.passT = 1;
    if (has('상처접합')) p.hp = Math.min(p.maxHp, p.hp + 3);
    if (has('명상')) p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.035);
    if (has('정좌')) p.mp = Math.min(p.maxMp, p.mp + p.maxMp * (p.moving ? 0.03 : 0.06));
    if (has('명상') && !p.moving) { p.sk.sitMp += p.maxMp * 0.035; if (p.sk.sitMp >= 3000) learn('정좌', '명상을 끼고 가만히 서서 마나 3000'); }
    if (has('알 수 없음') && G.map.zoneAt(p.x, p.y) === 'desert' && G.map.roofAt(p.x, p.y) !== Infinity) tryLearn('신비한 눈', 1, '피라미드 안에서');
    if (has('관조')) p.mp = Math.min(p.maxMp, p.mp + p.maxMp * (p.mp < p.maxMp * 0.3 ? 0.06 : 0.03));
    if (has('명상') && p.mp < p.maxMp * 0.3) { p.sk.lowMpT++; if (p.sk.lowMpT >= 60) learn('관조', '명상을 끼고 마나가 낮은 채로 60초'); }
  }

  updateW2(dt);
  updateLuna(dt);
  updatePalace();
  updateAllies(dt);
}

// 고블린의 격노로 불러낸 고블린
function updateAllies(dt) {
  for (let i = G.allies.length - 1; i >= 0; i--) {
    const a = G.allies[i];
    a.t -= dt; a.atkCd -= dt; a.anim += dt;
    if (a.t <= 0) { burst(a.x, a.y - 0.3, '#9fff7a', 8); G.allies.splice(i, 1); continue; }
    let best = null, bd = 9;
    for (const m of G.monsters) { const d = Math.hypot(m.x - a.x, m.y - a.y); if (!m.dead && d < bd) { bd = d; best = m; } }
    const p = G.player;
    const tx = best ? best.x : p.x + 0.8, ty = best ? best.y : p.y + 0.8;
    const d = Math.hypot(tx - a.x, ty - a.y);
    a.moving = d > (best ? best.r + 0.5 : 1.2);
    if (a.moving) { const s = Math.min(d, 4 * dt); moveEntity(a, ((tx - a.x) / d) * s, ((ty - a.y) / d) * s); }
    a.face = Math.atan2(ty - a.y, tx - a.x);
    if (best && !a.moving && a.atkCd <= 0) {
      a.atkCd = 1;
      damageMonster(best, a.dmg, { dot: true, color: '#9fff7a' });
    }
  }
}

// 위키 몬스터 이름으로 도감·안내에 쓰기
export function skillSourceName(key) { return MONSTERS[key]?.name || key; }
