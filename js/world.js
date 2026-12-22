import { G } from './state.js';
// 세계: 지금 맵, 몬스터 움직임, 충돌, 다시 생기기
import { T, getWorld, recLevel, AREAS } from './maps.js';
import { MONSTERS, monsterStats, RESPAWN, BOSS_SKILLS } from './data.js';
import { hitPlayer, fireProjectile, applyStatus } from './combat.js';
import { effect, addText, notify, burst } from './fx.js';
import { NET, canSpawn, newMonId, myId, othersHere, handOff, peersNear, srcFrom, setNetHooks, netOn } from './net.js';

export { G };

export function inRect(r, x, y, pad = 0) {
  return x >= r.x0 - pad && x <= r.x1 + 1 + pad && y >= r.y0 - pad && y <= r.y1 + 1 + pad;
}

export function gateOpen(x, y) {
  for (const g of G.map.gates) for (const [gx, gy] of g.tiles) if (gx === x && gy === y) return g.need ? !!(G.player && G.player.mats[g.need] > 0) : g.dash ? !!(G.player && G.player.dash && G.player.dash.skill) : flagOn(g.flag) || hasPass(g); // 검은 벽: 돌진 기술(일섬 등)을 쓰는 중에만 지나감 (Q 대쉬는 안 됨)
  return true;
}

// ---------- 다시 닫히는 문 ----------
// 아틀란티스 관문 열쇠: G.flags['key_관문'] = 열린 끝 시각 (모든 사람에게 20분). 단단한 벽 · 알 수 없는 바닥: 부서진 뒤 1분 지나면 다시 생김
export const KEY_OPEN_MS = 20 * 60 * 1000;
export const keyOpenUntil = (flag) => (typeof G.flags[flag] === 'number' ? G.flags[flag] : 0);
export const keyOpen = (flag) => keyOpenUntil(flag) > Date.now();
// 시각이 들어 있는 문은 그 시각까지만 열림
export function flagOn(k) { const v = G.flags[k]; return typeof v === 'number' ? v > Date.now() : !!v; }
// 열려 있을 때 문을 지나 안쪽으로 들어간 사람은, 문이 다시 닫혀도 나올 때까지 그 문을 지나갈 수 있음 (갇히지 않게)
function hasPass(g) {
  const p = G.player;
  if (!p || !g.flag) return false;
  if (p.gatePass && p.gatePass[g.flag] != null) return true;
  // 안쪽(inPt 쪽)에 있거나 문 위에 서 있으면 닫혀 있어도 나갈 수 있음 (망각화·홍월단·관문 안에 갇히지 않게)
  // 안쪽에서 문에 닿으면 표시(_gIn)를 켜고, 문에서 떨어질 때까지 지나갈 수 있음. 바깥에서 밀면 안 열림
  if (g.inPt) {
    const st = gateSide(g, p), b = g.box, inSide = b.horiz ? Math.sign(g.inPt.y - b.cy) : Math.sign(g.inPt.x - b.cx);
    p._gIn = p._gIn || {};
    if (st.side === inSide) p._gIn[g.flag] = true;
    return !!p._gIn[g.flag];
  }
  return false;
}
function gateSide(g, p) {
  if (!g.box) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of g.tiles) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    g.box = { x0, x1: x1 + 1, y0, y1: y1 + 1, cx: (x0 + x1 + 1) / 2, cy: (y0 + y1 + 1) / 2, horiz: x1 - x0 >= y1 - y0 };
  }
  const b = g.box;
  const pad = (p.r || 0.4) + 0.15;
  const on = p.x >= b.x0 - pad && p.x <= b.x1 + pad && p.y >= b.y0 - pad && p.y <= b.y1 + pad;
  const near = Math.abs(p.x - b.cx) < 8 && Math.abs(p.y - b.cy) < 8;
  return { on, near, side: b.horiz ? Math.sign(p.y - b.cy) : Math.sign(p.x - b.cx) };
}
function gatePassTick() {
  const p = G.player;
  if (!p || !G.map) return;
  p.gatePass = p.gatePass || {};
  p._gSide = p._gSide || {};
  for (const g of G.map.gates) {
    if (!g.flag || g.need || g.dash) continue;
    const st = gateSide(g, p), k = g.flag;
    if (p._gIn && p._gIn[k] && !st.on) { const b = g.box, inSide = b.horiz ? Math.sign(g.inPt.y - b.cy) : Math.sign(g.inPt.x - b.cx); if (st.side !== inSide) delete p._gIn[k]; } // 바깥으로 다 나옴
    if (!st.near) { if (!G.flags[k]) delete p._gSide[k]; continue; }
    if (st.on) { if (p._gSide[k] != null) p._gSide[k + '@'] = p._gSide[k]; continue; }
    const from = p._gSide[k + '@'];
    if (from != null && st.side !== from && st.side !== 0) {   // 문을 건넘
      if (p.gatePass[k] == null) { if (flagOn(k)) p.gatePass[k] = from; } // 열려 있을 때 처음 들어감: 들어온 쪽을 기억
      else if (st.side === p.gatePass[k]) delete p.gatePass[k];  // 들어온 쪽으로 다시 나옴
    }
    delete p._gSide[k + '@'];
    if (st.side !== 0) p._gSide[k] = st.side;
  }
}
function relockTick() {
  const now = Date.now();
  for (const b of G.map.bossRooms) {
    const v = G.flags[b.flag];
    if (b.relock) {
      if (v === true) G.flags[b.flag] = now + b.relock * 1000;    // 예전 저장: 1분 뒤 다시 생기게
      else if (typeof v === 'number' && v <= now) { G.flags[b.flag] = false; notify(b.relockMsg || '부서졌던 길이 다시 막혔어요', '#c8d0e0'); }
    }
    if (b.timedKey && b.keyFlag) {
      const k = G.flags[b.keyFlag];
      if (k === true || k === 'used' || (typeof k === 'number' && k <= now)) { if (k) G.flags[b.keyFlag] = false; }
    }
  }
}

// 발 높이보다 이만큼 높은 곳까지는 그냥 걸어 오름 (더 높으면 점프)
export const STEP = 0.55;
// 장식(나무·바위·오두막·석등…)과 마을 집은 보이기만 하고 통과. 마을 호수만 물이라 막힘
function inLake(m, x, y) { const r = m.lake; return r && x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1; }
// low: 물·용암은 몸은 막지만 탄·카메라는 지나감
// baseH: 지금 서 있는 땅 높이 (주면 높이 차이도 봄)
// foot: 발 높이 (주인공). 주면 내려가기는 늘 되고, 오르기는 발 + STEP까지만
export function solidAt(x, y, low = false, baseH, foot) {
  const m = G.map, t = m.get(x, y);
  if (t === T.WALL) { if (!m.houseTile.has(y * m.w + x)) return true; }
  else if (t === T.BLOCK) { if (inLake(m, x, y)) return true; }
  else if (t === T.LIQUID) { if (!low) return true; }
  else if (t === T.GATE) { if (!gateOpen(x, y)) return true; }
  if (baseH != null) {
    const h = m.floorAt(x, y);
    if (low) return h > baseH + 1.0;
    if (foot != null) { if (h > foot + STEP) return true; }
    else if (Math.abs(h - baseH) > STEP) return true;
    const roof = m.roofAt(x, y);
    if (roof - h < 1.4) return true;
    if (foot != null && roof - foot < 1.4) return true;
  }
  return false;
}

export function collides(x, y, r, low = false, baseH, foot) {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidAt(tx, ty, low, baseH, foot)) return true;
  return false;
}

// 벽·절벽에 막히면 미끄러지며 이동. 실제로 움직였으면 true
// 일반 몬스터는 자기 구역 밖으로 못 나감
export function moveEntity(e, dx, dy) {
  const m = G.map;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.25));
  const sx = dx / steps, sy = dy / steps;
  const keep = e.src && e.src.rect && !e.boss ? e.src.rect : e.room || null;
  let moved = false;
  for (let i = 0; i < steps; i++) {
    const h = m.floorAt(e.x, e.y);
    if (!collides(e.x + sx, e.y, e.r, false, h, e.z) && (!keep || inRect(keep, e.x + sx, e.y, 1))) { e.x += sx; moved = true; }
    const h2 = m.floorAt(e.x, e.y);
    if (!collides(e.x, e.y + sy, e.r, false, h2, e.z) && (!keep || inRect(keep, e.x, e.y + sy, 1))) { e.y += sy; moved = true; }
  }
  return moved;
}

// ---------- 큰 세계 ----------
// 처음 한 번: 세계를 만들고 모든 목록을 비움
export function loadWorld() {
  const m = getWorld();
  G.map = m;
  G.monsters = []; G.drops = []; G.projs = []; G.effects = []; G.respawns = []; G.allies = []; G.zonesFx = [];
  for (const z of m.zones) { z.on = false; z.count = 0; z.kept = null; }
  for (const b of m.bossRooms) { b.on = false; b.kept = null; }
  if (G.hooks.onWorld) G.hooks.onWorld(m);
}

// 정한 자리로 옮기기 (죽은 뒤 다시 시작, 예전 저장, 시험용 이동)
export function warpTo(x, y) {
  const m = G.map, p = G.player;
  if (x == null || !(x > 0 && y > 0 && x < m.w && y < m.h) || collides(x, y, p.r, false, m.floorAt(x, y))) { x = m.starts.village.x; y = m.starts.village.y; }
  p.x = x; p.y = y; p.hv = m.floorAt(x, y); p.z = p.hv; p.vz = 0; p.air = false;
  p.dash = null; p.combo = null; p.recall = null; p.channel = null;
  G.projs = [];
  zoneCheck = 0; updateZones(true);
  if (G.hooks.onWarp) G.hooks.onWarp();
}
export function goArea(id) { const s = G.map.starts[id]; if (s) warpTo(s.x, s.y); }

// 지금 서 있는 사냥터가 바뀌면 이름 띄우기, 가까운 구역 몬스터 생기기·먼 구역 몬스터 치우기
const NEAR = 58;
let zoneCheck = 0;
function rectDist(r, x, y) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1), dy = Math.max(r.y0 - y, 0, y - r.y1);
  return Math.hypot(dx, dy);
}
export function updateZones(force) {
  const m = G.map, p = G.player;
  const id = m.zoneAt(p.x, p.y);
  if (id && id !== p.area) {
    const prev = p.area;
    p.area = id;
    if (G.hooks.onZone) G.hooks.onZone(id, prev, force);
  } else if (force && G.hooks.onZone) G.hooks.onZone(p.area, null, true);
  if (!force && (zoneCheck -= 1) > 0) return;
  zoneCheck = 30;
  if (!canSpawn()) return; // 같은 세계: 몹은 방장만 만듦
  // 나나 같은 사냥터 사람 둘레의 구역을 켬 (온라인이면 지금 사냥터 것만)
  const near = (r, area) => (netOn() && area && area !== p.area) ? false
    : rectDist(r, p.x, p.y) < NEAR || Object.values(NET.peers).some(pe => pe.x != null && rectDist(r, pe.x, pe.y) < NEAR);
  for (const z of m.zones) {
    const on = near(z.rect, z.area);
    if (on && !z.on) {
      z.on = true;
      G.respawns = G.respawns.filter(r => r.zone !== z);
      // 멀어질 때 치워 둔 몬스터를 그대로 다시 꺼냄 (체력도 그대로 → 다시 차지 않음)
      if (z.kept) { for (const mo of z.kept) { calm(mo); G.monsters.push(mo); } z.kept = null; }
      const have = G.monsters.filter(mo => mo.src === z).length;
      for (let i = have; i < z.n; i++) spawnInZone(z, true);
    } else if (!on && z.on) {
      z.on = false;
      z.kept = G.monsters.filter(mo => mo.src === z && !mo.dead);
      G.monsters = G.monsters.filter(mo => mo.src !== z);
      G.respawns = G.respawns.filter(r => r.zone !== z);
    }
  }
  const nearR = (b) => near(b.rect, b.area);
  for (const b of m.bossRooms) {
    const near = nearR(b);
    if (near && !b.on && b.kept) { if (!b.kept.dead) { calm(b.kept); G.monsters.push(b.kept); } b.kept = null; } // 치워 둔 보스를 그대로
    if (!near && b.on) { const bo = G.monsters.find(mo => mo.src === b && !mo.dead); if (bo) b.kept = bo; }
    b.on = near;
    if (near) trySpawnBoss(b);
    else G.monsters = G.monsters.filter(mo => mo.src !== b);
  }
}

// 치워 뒀다 다시 꺼낸 몬스터: 하던 공격만 멈춤 (체력은 그대로)
function calm(mo) { mo.state = 'idle'; mo.windup = 0; mo.provoked = 0; }

// ---------- 몬스터 만들기 ----------
function makeMonster(key, lv, x, y, src) {
  const def = MONSTERS[key];
  const st = monsterStats(def, lv);
  return {
    key, def, lv, x, y, hx: x, hy: y, r: def.size * 0.55, src, rec: recLevel(key),
    stun: 0, bleed: 0, bleedHit: 0, bleedTick: 0, curse: 0, crystal: null,
    hp: st.hp, maxHp: st.hp, atk: st.atk, defn: st.def, exp: st.exp, gold: st.gold,
    speed: def.speed, boss: !!def.boss,
    state: 'idle', wanderT: Math.random() * 2, tx: x, ty: y,
    atkCd: Math.random(), windup: 0, slow: 0, frozen: 0, burn: 0, burnDps: 0, burnTick: 0,
    provoked: 0, hitFlash: 0, face: 1, anim: Math.random() * 10, cds: {}, enraged: false, dead: false,
    id: newMonId(), owner: myId(), shared: !(src && src.raid), contrib: {}, mirror: false,
  };
}

function freeSpot(rect, minPlayerDist, area) {
  const p = G.player, m = G.map;
  for (let i = 0; i < 60; i++) {
    const x = Math.floor(rect.x0 + Math.random() * (rect.x1 - rect.x0));
    const y = Math.floor(rect.y0 + Math.random() * (rect.y1 - rect.y0));
    if (m.get(x, y) !== T.FLOOR) continue;
    if (area && m.zoneAt(x, y) !== area) continue;
    const i = y * m.w + x;
    if (m.reach && (!m.reach[i] || m.noSpawn[i])) continue;      // 걸어서 못 가는 곳·길목 앞은 안 됨
    if (area && m.floorAt(x, y) < AREAS[area].base - 0.6) continue; // 굴 속은 안 됨
    if (m.bossRooms.some(b => inRect(b.rect, x, y, 1))) continue;
    if (Math.hypot(x - p.x, y - p.y) < minPlayerDist) continue;
    return { x: x + 0.5, y: y + 0.5 };
  }
  return null;
}

function spawnInZone(z, initial) {
  if (!z || !z.on || !canSpawn()) return;
  const s = freeSpot(z.rect, initial ? 9 : 13, z.area);
  if (!s) { G.respawns.push({ zone: z, t: G.time + 3 }); return; }
  // 안쪽으로 갈수록 레벨이 높음 (axis: x+ 오른쪽, x- 왼쪽, y- 앞쪽)
  const r = z.rect;
  const f = z.axis === 'x-' ? (r.x1 - s.x) / Math.max(1, r.x1 - r.x0)
    : z.axis === 'y-' ? (r.y1 - s.y) / Math.max(1, r.y1 - r.y0)
    : (s.x - r.x0) / Math.max(1, r.x1 - r.x0);
  let lv = Math.round(z.lv[0] + f * (z.lv[1] - z.lv[0]) + (Math.random() - 0.5));
  lv = Math.max(z.lv[0], Math.min(z.lv[1], lv));
  G.monsters.push(makeMonster(z.m, lv, s.x, s.y, z));
}

function trySpawnBoss(b) {
  if (!b.on || !canSpawn()) return;
  if (G.monsters.some(m => m.src === b && !m.dead)) return;
  if ((G.bossTimers[b.flag] || 0) > Date.now()) return;
  if (b.once && G.flags[b.flag]) return;                    // 부서져 있는 동안은 안 나옴 (단단한 벽 · 알 수 없는 바닥은 1분 뒤 다시)
  if (b.keyFlag && !(b.timedKey ? keyOpen(b.keyFlag) : G.flags[b.keyFlag] === true)) return; // 아틀란티스 관문: 열쇠로 문을 열어야 보스가 나옴
  let key = b.m;
  if (b.worldBoss) { if (!G.flags.worldBossPending) return; key = G.flags.worldBossPending; G.flags.worldBossPending = null; }
  const lv = b.lv[0] + Math.floor(Math.random() * (b.lv[1] - b.lv[0] + 1));
  const m = makeMonster(key, lv, b.cx, b.cy, b);
  m.room = b.rect;
  m.cds = { slam: 3, shoot: 2, dash: 4 };
  G.monsters.push(m);
}

// 레이드 보스 (레이드 방에 바로 냄)
export function spawnRaidBoss(key, lv, x, y, rect, extra = {}) {
  const m = makeMonster(key, lv, x, y, { raid: true, flag: 'raid' });
  m.room = rect;
  m.cds = { slam: 3, shoot: 2, dash: 4 };
  Object.assign(m, extra);
  G.monsters.push(m);
  return m;
}

export function onMonsterDead(m) {
  m.dead = true;
  const i = G.monsters.indexOf(m);
  if (i >= 0) G.monsters.splice(i, 1);
  if (m.src && m.src.raid) { if (G.hooks.onRaidKill) G.hooks.onRaidKill(m); return; }
  if (m.boss && m.src) {
    G.bossTimers[m.src.flag] = Date.now() + RESPAWN.boss * 1000;
    if (m.src.opens && !G.flags[m.src.flag]) {
      G.flags[m.src.flag] = m.src.relock ? Date.now() + m.src.relock * 1000 : true;
      if (m.src.relock) G.bossTimers[m.src.flag] = G.flags[m.src.flag];
      notify(m.src.openMsg || (m.src.flag === 'gate3' ? '1세계 최종 보스 겨울성의 수호신을 쓰러뜨렸다!' : '다음 문이 열렸다!'), '#ffd24a');
    }
    if (m.src.keyFlag && !m.src.timedKey) G.flags[m.src.keyFlag] = 'used';     // 한 번 잡으면 다시 열쇠가 필요 (문은 나갈 때까지 열려 있음)
  } else if (m.src && G.map.zones.includes(m.src)) {
    G.respawns.push({ zone: m.src, t: G.time + RESPAWN.normal });
  }
}

let bossCheck = 0;
export function updateSpawns(dt) {
  for (let i = G.respawns.length - 1; i >= 0; i--) {
    if (G.respawns[i].t <= G.time) { const r = G.respawns.splice(i, 1)[0]; spawnInZone(r.zone, false); }
  }
  updateZones(false);
  gatePassTick();
  bossCheck -= dt;
  if (bossCheck <= 0) {
    bossCheck = 1;
    relockTick();
    if (canSpawn()) { worldBossTick(); rareTick(); }
    for (const b of G.map.bossRooms) trySpawnBoss(b); // 플레이어가 방 안에 있어도 15초 지나면 생김
  }
}

// 월드 보스 (위키): 2시간마다 루나아크 회관에 보이드로버 70% / 보이드러너 30%
export const WORLD_BOSS_EVERY = 2 * 3600 * 1000;
function worldBossTick() {
  const now = Date.now();
  if (!G.flags.worldBossNext) G.flags.worldBossNext = now + WORLD_BOSS_EVERY;
  if (now < G.flags.worldBossNext) return;
  G.flags.worldBossNext = now + WORLD_BOSS_EVERY;
  if (G.monsters.some(m => m.src && m.src.worldBoss && !m.dead)) return;
  G.flags.worldBossPending = Math.random() < 0.7 ? 'voidRover' : 'voidRunner';
  notify(G.flags.worldBossPending === 'voidRover' ? '🌀 심연 속에서 누군가 돌아왔습니다 (루나아크 회관)' : '🌀 공허속에서 누군가 침략했습니다 (루나아크 회관)', '#c48aff');
}
// 드물게 나오는 몬스터 (위키 「틱당 확률」): 그 사냥터에 있을 때 1초마다 굴림
function rareTick() {
  const p = G.player, A = AREAS[p.area];
  if (!A || !A.rare) return;
  for (const r of A.rare) {
    if (G.monsters.some(m => m.key === r.m && !m.dead)) continue;
    if (Math.random() >= r.chance) continue;
    const s = freeSpot(G.map.areaRect[p.area], 9, p.area);
    if (!s) continue;
    const def = MONSTERS[r.m];
    const src = { rare: true, flag: 'rare_' + r.m, rect: G.map.areaRect[p.area] };
    const m = makeMonster(r.m, r.lv[0], s.x, s.y, src);
    if (def.boss) { m.room = src.rect; m.cds = { slam: 3, shoot: 2, dash: 4 }; }
    G.monsters.push(m);
    notify(`⚠️ ${def.name}이(가) 나타났어요!`, '#ff8a8a');
  }
}

// ---------- 몬스터 움직임 ----------
function moveToward(m, tx, ty, speed, dt) {
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
  if (d < 0.05) return;
  const s = Math.min(d, speed * dt);
  moveEntity(m, (dx / d) * s, (dy / d) * s);
  if (Math.abs(dx) > 0.05) m.face = dx > 0 ? 1 : -1;
}

export function updateMonsters(dt) {
  const p = G.player;
  for (const m of G.monsters.slice()) {
    if (m.dead) continue;
    m.anim += dt;
    if (m.hitFlash > 0) m.hitFlash -= dt;
    if (m.provoked > 0) m.provoked -= dt;
    if (m.burn > 0) {
      m.burn -= dt; m.burnTick -= dt;
      if (m.burnTick <= 0) { m.burnTick = 0.5; G.hooks.burnTick(m); if (m.dead) continue; }
    }
    if (m.bleed > 0) {
      m.bleed -= dt; m.bleedTick -= dt;
      if (m.bleedTick <= 0) { m.bleedTick = 0.5; G.hooks.bleedTick(m); if (m.dead) continue; }
    }
    if (m.curse > 0) m.curse -= dt;
    if (m.mirror) { // 남이 맡은 몹: 받은 자리로 부드럽게
      if (m.nx != null) { const k = Math.min(1, dt * 8); m.x += (m.nx - m.x) * k; m.y += (m.ny - m.y) * k; }
      continue;
    }
    if (m.def.healAura) healAura(m, dt);
    if (m.def.still) continue;
    if (m.shared && othersHere() && (m.hoT = (m.hoT ?? Math.random() * 0.5) - dt) <= 0) {
      m.hoT = 0.5;
      const reach = m.provoked > 0 ? 14 : 7;
      const meOk = !p.dead && (m.boss && m.room ? inRect(m.room, p.x, p.y, 0.3) : Math.hypot(p.x - m.x, p.y - m.y) < reach);
      if (!meOk) {
        const c = peersNear(m.x, m.y, !!(m.boss && m.room), m.room, reach);
        if (c.length) { handOff(m, c[0].id); continue; }
        if (NET.hostId && NET.hostId !== myId() && NET.peers[NET.hostId]) { handOff(m, NET.hostId); continue; }
      }
    }   // 광석·바닥·기억 조각: 움직이지도 때리지도 않음
    if (m.def.yellowCube && cubeTick(m, dt)) continue; // 노란 큐브: 잠깐 멈춤 (그때 때리기)
    if (m.crystal) { m.crystal.t -= dt; if (m.crystal.t <= 0) { G.hooks.crystalBoom(m); if (m.dead) continue; } }
    if (m.frozen > 0) { m.frozen -= dt; continue; }
    if (m.stun > 0) { m.stun -= dt; continue; }
    if (m.slow > 0) m.slow -= dt;
    const slowMul = m.slow > 0 ? 0.5 : 1;

    if (m.boss && !m.enraged && m.hp < m.maxHp * 0.5) {
      m.enraged = true;
      addText(m.x, m.y - m.r - 1, '분노!', '#ff4a4a', true);
    }
    const enr = m.enraged ? 1.25 : 1;

    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy);
    const alive = !p.dead;
    if (m.provoked > 0) m.angry = true;  // 주민(peaceful): 한 번 맞으면 그때부터 덤빔
    const calmNow = m.def.peaceful && !m.angry;
    const aggro = alive && !calmNow && (m.boss ? inRect(m.room, p.x, p.y, 0.3) : d < (m.provoked > 0 ? 14 : 7));
    const range = m.r + p.r + 0.45;
    // 대사 (위키 「평상/전투 시 대사」): 나를 알아챘을 때, 그 뒤로 가끔
    if (m.say) { m.say.t -= dt; if (m.say.t <= 0) m.say = null; }
    if (m.def.talk) {
      m.talkCd = (m.talkCd ?? 0) - dt;
      const near = aggro || (calmNow && alive && d < 7); // 주민은 안 덤벼도 옆에 가면 말함
      if (near && (!m.wasAggro || m.talkCd <= 0) && (m.boss || d < 9)) {
        m.say = { txt: m.def.talk[Math.floor(Math.random() * m.def.talk.length)], t: 3.2 };
        m.talkCd = 9 + Math.random() * 7;
      }
      m.wasAggro = near;
    }

    if (m.state === 'windup') {
      m.windup -= dt;
      if (m.windup <= 0) {
        m.state = 'chase';
        m.atkCd = (m.boss ? 1.0 : 1.3) / enr;
        // 경고했던 부채꼴 안에 있을 때만 맞음
        let da = Math.abs(Math.atan2(dy, dx) - m.wAng) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
        if (alive && d <= range + 0.4 && (da <= WARN_ARC / 2 || d < m.r + 0.3) && hitPlayer(m.atk, m)) inflict(m);
      }
      continue;
    }
    if (m.state === 'slamWait') {
      m.slamT -= dt;
      if (m.slamT <= 0) { m.state = 'chase'; m.atkCd = 0.6; }
      continue;
    }
    if (m.state === 'dashPrep') {
      m.prepT -= dt;
      if (m.prepT <= 0) { m.state = 'dashing'; m.dashT = BOSS_SKILLS.dash.dist / 16; m.dashHit = false; }
      continue;
    }
    if (m.state === 'dashing') {
      m.dashT -= dt;
      moveEntity(m, m.dvx * 16 * dt, m.dvy * 16 * dt);
      if (!m.dashHit && alive && Math.hypot(p.x - m.x, p.y - m.y) < m.r + p.r + 0.2) {
        m.dashHit = true; hitPlayer(m.atk * BOSS_SKILLS.dash.dmg, m);
      }
      if (m.dashT <= 0) m.state = 'chase';
      continue;
    }

    if (aggro) {
      m.state = 'chase';
      m.atkCd -= dt;
      if (m.def.skills && bossSkills(m, dt, d, enr)) continue;
      if (m.def.ranged) { rangedMove(m, dt, d, dx, dy, slowMul); continue; }
      if (d > range * 0.85) moveToward(m, p.x, p.y, m.speed * slowMul * enr, dt);
      else if (m.atkCd <= 0) {
        m.state = 'windup'; m.windup = m.boss ? 0.7 : 0.6;
        m.wAng = Math.atan2(dy, dx);
        effect({ type: 'warnCone', x: m.x, y: m.y, ang: m.wAng, arc: WARN_ARC, range: range + 0.4, dur: m.windup, follow: m, owner: m });
      }
      if (Math.abs(dx) > 0.05) m.face = dx > 0 ? 1 : -1;
    } else {
      m.state = 'idle';
      const home = Math.hypot(m.x - m.hx, m.y - m.hy);
      if (home > 10 || (m.boss && home > 2)) {
        moveToward(m, m.hx, m.hy, m.speed, dt);
      } else {
        m.wanderT -= dt;
        if (m.wanderT <= 0) {
          m.wanderT = 2 + Math.random() * 3;
          m.tx = m.hx + (Math.random() - 0.5) * 6; m.ty = m.hy + (Math.random() - 0.5) * 6;
        }
        if (Math.hypot(m.tx - m.x, m.ty - m.y) > 0.2) moveToward(m, m.tx, m.ty, m.speed * 0.35, dt);
      }
    }
  }
  // 몬스터끼리 겹치지 않게 살짝 밀기
  const ms = G.monsters;
  for (let i = 0; i < ms.length; i++) {
    const a = ms[i];
    for (let j = i + 1; j < ms.length; j++) {
      const b = ms[j];
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
      if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const d = Math.hypot(dx, dy) || 0.01;
      if (d < rr) {
        const push = (rr - d) * 0.5, nx = dx / d, ny = dy / d;
        if (!a.boss) moveEntity(a, -nx * push, -ny * push);
        if (!b.boss) moveEntity(b, nx * push, ny * push);
      }
    }
  }
}

const WARN_ARC = 1.75; // 기본 공격 부채꼴 (약 100도)

// 망각화 정령 (위키: 주변 몬스터의 체력을 회복). 얼마나 회복하는지는 위키에 없어 1초에 최대 체력의 1%, 6칸 안
function healAura(m, dt) {
  m.healT = (m.healT || 0) - dt;
  if (m.healT > 0) return;
  m.healT = 1;
  for (const o of G.monsters) {
    if (o === m || o.dead || o.def.immortal || o.hp >= o.maxHp) continue;
    if (Math.hypot(o.x - m.x, o.y - m.y) > 6) continue;
    o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.01);
  }
}
// ◇의 형상 가까이 (위키: 다가가면 스킬이 잠김) · 칼드라크·망각화 수호자 방 안 (위키: 마나코어를 억제)
export function auraState() {
  const p = G.player;
  let lock = false, sup = false;
  for (const m of G.monsters) {
    if (m.dead) continue;
    if (m.def.skillLock && Math.hypot(m.x - p.x, m.y - p.y) < m.def.skillLock) lock = true;
    if (m.def.coreSuppress && m.room && inRect(m.room, p.x, p.y)) sup = true;
  }
  return { lock, sup };
}

// 탄을 쏘기 전에 날아올 길을 줄로 보여 주고, 줄이 다 차면 쏨
function warnShot(m, a, len, delay, shot) {
  effect({ type: 'line', x: m.x, y: m.y, dx: Math.cos(a), dy: Math.sin(a), len, width: (shot.r || 0.25) * 2.4, dur: delay, owner: m,
    onEnd: () => fireProjectile({ ...shot, x: m.x, y: m.y }) });
}

// 멀리서 쏘는 몬스터 (눈사람)
function rangedMove(m, dt, d, dx, dy, slowMul) {
  const p = G.player;
  if (d > 6) moveToward(m, p.x, p.y, m.speed * slowMul, dt);
  else if (d < 3) moveToward(m, m.x - dx, m.y - dy, m.speed * 0.6 * slowMul, dt);
  if (Math.abs(dx) > 0.05) m.face = dx > 0 ? 1 : -1;
  if (m.atkCd <= 0 && d < 9) {
    m.atkCd = 2.2;
    const a = Math.atan2(dy, dx), sp = 7;
    const S = m.def.shot || {};
    warnShot(m, a, sp * 1.6, 0.5, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, owner: 'monster', dmg: m.atk, color: S.color || '#ff7a2a', life: 1.6, r: 0.24, pburn: !!S.burn, frost: !!S.frost, cold: !!S.cold });
    m.state = 'slamWait'; m.slamT = 0.5;
  }
}

// 겨울성의 수호신: 한동안 공격하다가 큐브가 노란색으로 바뀌면 잠깐 멈춤 (그때 때리기)
function cubeTick(m, dt) {
  if (m.state === 'idle') { m.yellow = false; m.cubeT = 10; return false; }
  m.cubeT = (m.cubeT ?? 10) - dt;
  if (m.cubeT <= 0) {
    m.yellow = !m.yellow;
    m.cubeT = m.yellow ? 5 : 10;
    if (m.yellow) { addText(m.x, m.y - m.r - 1, '큐브가 노랗게!', '#ffe14a', true); m.state = 'chase'; }
  }
  return !!m.yellow; // 노란색이면 공격도 움직임도 멈춤
}

// 몬스터에게 맞으면 걸리는 상태 (몬스터마다 다름)
function inflict(m) {
  if (m.def.skills && m.def.skills.includes('infect') && !G.player.dead) {   // 메이헴 (위키): 감염 3스택 → 내 자리에 기생충
    const p = G.player; p.infect = (p.infect || 0) + 1;
    addText(p.x, p.y - 1.4, `감염 ${p.infect}`, '#a0ff6a');
    if (p.infect >= BOSS_SKILLS.infect.stacks) {
      p.infect = 0;
      const pm = spawnRaidBoss('parasite', m.lv, p.x + 0.8, p.y, null, { rec: 1, aggroAll: true });
      pm.hp = pm.maxHp = p.maxHp; pm.atk = m.atk * 0.3; pm.provoked = 99;
    }
  }
  const h = m.def.onHit;
  if (!h || G.player.dead) return;
  if (h.curse) applyStatus('curse', { dmg: 1, ticks: 10 });
  if (h.burn) applyStatus('burn', { dmg: h.burn, ticks: 5 });
  if (h.poison) applyStatus('poison', { dmg: Math.max(1, Math.round(m.atk * 0.15)), ticks: 5 });
  if (h.slow) applyStatus('slow', { t: h.slow });
}

// 선분(광선)과 점 사이 거리
function segDist(px, py, x0, y0, dx, dy, len) {
  const t = Math.max(0, Math.min(len, (px - x0) * dx + (py - y0) * dy));
  return Math.hypot(px - (x0 + dx * t), py - (y0 + dy * t));
}

function bossSkills(m, dt, d, enr) {
  const p = G.player;
  const skills = m.skillsNow || m.def.skills || []; // skillsNow: 바샤크 2페이즈처럼 도중에 공격이 바뀌는 보스
  if (!m.cds) m.cds = {};
  for (const s of skills) m.cds[s] = (m.cds[s] ?? 0.8) - dt;
  // 광명 (인큐네이션): 경고 뒤, 보스 쪽을 보고 있으면 즉사
  if (skills.includes('light') && m.cds.light <= 0 && d < 16) {
    const S = BOSS_SKILLS.light;
    m.cds.light = S.cd;
    notify('☀️ 광명! 뒤를 돌아보세요!', '#fff4a0');
    effect({ type: 'telegraph', x: m.x, y: m.y, radius: 16, dur: S.delay, color: '#fff4a0', owner: m,
      onEnd: () => {
        if (p.dead || m.dead) return;
        const toBoss = Math.atan2(m.y - p.y, m.x - p.x);
        let a = Math.abs(p.aim - toBoss) % (Math.PI * 2); if (a > Math.PI) a = Math.PI * 2 - a;
        effect({ type: 'ring', x: m.x, y: m.y, radius: 16, color: '#ffffff', dur: 0.4, fill: true });
        if (a < Math.PI / 2) { p.invuln = 0; hitPlayer(1e12, m); notify('광명을 바라봐서 쓰러졌어요', '#ff7a7a'); }
        else { p.invuln = 0; hitPlayer(m.atk * S.back, m); } // 뒤돌아보면 조금만 아픔
      } });
    m.state = 'slamWait'; m.slamT = S.delay;
    return true;
  }
  // 파괴 광선 (인큐네이션)
  if (skills.includes('beam') && m.cds.beam <= 0 && d < 14) {
    const S = BOSS_SKILLS.beam;
    m.cds.beam = S.cd / enr;
    const cx = p.x, cy = p.y;
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, color: '#9fdcff', owner: m,
      onEnd: () => {
        effect({ type: 'ring', x: cx, y: cy, radius: S.radius, color: '#e8f8ff', dur: 0.35, fill: true });
        if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r * 0.5) hitPlayer(m.atk * S.dmg, m);
      } });
    m.atkCd = Math.max(m.atkCd, 0.5);
  }
  // ---- 바샤크 레이드 (영상 「신규 기억 레이드 가이드」 · 솔플 영상) ----
  // 돌 흩뿌리기: 내 둘레 여기저기 빨간 네모 → 파란 돌이 떨어짐
  if (skills.includes('bashakScatter') && m.cds.bashakScatter <= 0 && d < 18) {
    const S = BOSS_SKILLS.bashakScatter;
    m.cds.bashakScatter = S.cd / enr;
    const n = m.bashak2 ? Math.round(S.n * 1.5) : S.n, spots = [[p.x, p.y]];
    for (let i = 1; i < n; i++) spots.push([p.x + (Math.random() - 0.5) * 2 * S.spread, p.y + (Math.random() - 0.5) * 2 * S.spread]);
    for (const [x, y] of spots) effect({ type: 'squareTel', x, y, radius: S.h, dur: S.delay, color: '#ff3a3a' });
    setTimeout(() => {
      if (m.dead) return;
      let hit = false;
      for (const [x, y] of spots) { burst(x, y, '#3a5aff', 6, 4); if (Math.abs(p.x - x) <= S.h && Math.abs(p.y - y) <= S.h) hit = true; }
      if (hit && !p.dead) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 십자 돌 기둥 (1페이즈 십자 하나, 2페이즈 엇갈린 십자 둘): 빨간 띠 → 돌 기둥이 솟음
  for (const key of ['bashakCross', 'bashakPillars']) {
    if (!skills.includes(key) || m.cds[key] > 0 || d > 18) continue;
    const S = BOSS_SKILLS[key];
    m.cds[key] = S.cd / enr;
    const a0 = Math.atan2(p.y - m.y, p.x - m.x), cx = m.x, cy = m.y;
    const angs = key === 'bashakPillars' ? [a0, a0 + Math.PI / 2, a0 + Math.PI / 4, a0 + Math.PI * 3 / 4] : [a0, a0 + Math.PI / 2];
    const bands = angs.map(a => [Math.cos(a), Math.sin(a)]);
    for (const [dx, dy] of bands) effect({ type: 'line', x: cx - dx * S.len / 2, y: cy - dy * S.len / 2, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a3a' });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      let hit = false;
      for (const [dx, dy] of bands) {
        for (let t = -S.len / 2; t <= S.len / 2; t += 2.5) burst(cx + dx * t, cy + dy * t, '#8a8478', 3, 3);
        effect({ type: 'line', x: cx - dx * S.len / 2, y: cy - dy * S.len / 2, dx, dy, len: S.len, width: S.width * 0.6, dur: 0.5, color: '#b0a890' });
        if (segDist(p.x, p.y, cx - dx * S.len / 2, cy - dy * S.len / 2, dx, dy, S.len) < S.width / 2 + p.r) hit = true;
      }
      if (hit && !p.dead) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 내려찍기: 내 자리에 빨간 원 → 바샤크가 뛰어와 내려찍음 (흰 빛 + 파란 고리)
  if (skills.includes('bashakSlam') && m.cds.bashakSlam <= 0 && d < 16) {
    const S = BOSS_SKILLS.bashakSlam;
    m.cds.bashakSlam = S.cd / enr;
    const x = p.x, y = p.y;
    effect({ type: 'zone', x, y, radius: S.r, color: '#ff3a3a', dur: S.delay });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      m.x = x; m.y = y;
      effect({ type: 'shock', x, y, radius: S.r, dur: 0.5 }); effect({ type: 'ring', x, y, radius: S.r, color: '#5ab0ff', dur: 0.5 }); burst(x, y, '#ffffff', 20, 6);
      if (!p.dead && Math.hypot(p.x - x, p.y - y) < S.r + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 2페이즈 돌진하며 베기: 나를 향해 파란 긴 띠 → 그 줄을 따라 돌진
  if (skills.includes('bashakRush') && m.cds.bashakRush <= 0 && d < 16) {
    const S = BOSS_SKILLS.bashakRush;
    m.cds.bashakRush = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#3a6aff' });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.4, dur: 0.3, color: '#ffffff' });
      moveEntity(m, dx * S.len * 0.9, dy * S.len * 0.9);
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // ---- 사막 레이드 (영상) ----
  // 부채꼴 빨간 줄 (아누비스 4줄 · 세네르 3줄): 경고 뒤 그 줄 위에 있으면 맞음
  for (const key of ['anubisFan', 'senerFan']) {
    if (!skills.includes(key) || m.cds[key] > 0 || d > 14) continue;
    const S = BOSS_SKILLS[key];
    m.cds[key] = S.cd / enr;
    const a0 = Math.atan2(p.y - m.y, p.x - m.x), x0 = m.x, y0 = m.y, lines = [];
    for (let i = 0; i < S.n; i++) { const a = a0 + (i - (S.n - 1) / 2) * S.spread; lines.push([Math.cos(a), Math.sin(a)]); effect({ type: 'line', x: x0, y: y0, dx: lines[i][0], dy: lines[i][1], len: S.len, width: S.width, dur: S.delay, color: '#ff3a3a' }); }
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    setTimeout(() => {
      if (m.dead || m.stunned) return;
      let hit = false;
      for (const [dx, dy] of lines) { effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.45, dur: 0.25, color: '#ffffff' }); if (segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hit = true; }
      if (hit && !p.dead) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 아누비스: 나를 지나 방을 가로지르는 넓고 긴 빨간 띠
  if (skills.includes('anubisStrip') && m.cds.anubisStrip <= 0 && d < 16) {
    const S = BOSS_SKILLS.anubisStrip;
    m.cds.anubisStrip = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x) + Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a), x0 = p.x - dx * S.len / 2, y0 = p.y - dy * S.len / 2;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a3a' });
    setTimeout(() => {
      if (m.dead || m.stunned) return;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.5, dur: 0.3, color: '#ffffff' });
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 세네르: 빨간 띠 X자 + 흰 피라미드 네모 (내 자리 하나 + 둘레): 경고 뒤 터짐
  if (skills.includes('senerPyramid') && m.cds.senerPyramid <= 0 && d < 18) {
    const S = BOSS_SKILLS.senerPyramid;
    m.cds.senerPyramid = S.cd / enr;
    const spots = [[p.x, p.y]];
    for (let i = 1; i < S.n; i++) { const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 7; spots.push([m.x + Math.cos(a) * r, m.y + Math.sin(a) * r]); }
    for (const [x, y] of spots) effect({ type: 'squareTel', x, y, radius: S.h, dur: S.delay, color: '#ff3a3a' });
    const a0 = Math.random() * Math.PI, bands = [a0, a0 + Math.PI / 2].map(a => [Math.cos(a), Math.sin(a)]), cx = m.x, cy = m.y;
    for (const [dx, dy] of bands) effect({ type: 'line', x: cx - dx * 17, y: cy - dy * 17, dx, dy, len: 34, width: S.band, dur: S.delay, color: '#ff3a3a' });
    setTimeout(() => {
      if (m.dead) return;
      let hit = false;
      for (const [x, y] of spots) { effect({ type: 'squareZone', x, y, radius: S.h, dur: 0.6, color: '#ffffff' }); burst(x, y, '#ffffff', 8); if (Math.abs(p.x - x) <= S.h && Math.abs(p.y - y) <= S.h) hit = true; }
      for (const [dx, dy] of bands) { effect({ type: 'line', x: cx - dx * 17, y: cy - dy * 17, dx, dy, len: 34, width: S.band * 0.5, dur: 0.3, color: '#ffffff' }); if (segDist(p.x, p.y, cx - dx * 17, cy - dy * 17, dx, dy, 34) < S.band / 2 + p.r) hit = true; }
      if (hit && !p.dead) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    return true;
  }
  // 세네르: 몸에서 금빛 햇살 줄기 여러 개가 돌며 휩쓸음 (3초)
  if (skills.includes('senerSun') && m.cds.senerSun <= 0 && d < 18) {
    const S = BOSS_SKILLS.senerSun;
    m.cds.senerSun = S.cd / enr;
    const a0 = Math.random() * Math.PI * 2;
    m.state = 'slamWait'; m.slamT = S.dur;
    addText(m.x, m.y - m.r - 1, '태양', '#ffd24a', true);
    for (let t = 0; t < S.dur; t += S.tick) setTimeout(() => {
      if (m.dead) return;
      let hit = false;
      for (let i = 0; i < S.beams; i++) {
        const a = a0 + i / S.beams * Math.PI * 2 + t * S.spin, dx = Math.cos(a), dy = Math.sin(a);
        effect({ type: 'line', x: m.x, y: m.y, dx, dy, len: S.len, width: S.width, dur: S.tick + 0.05, color: '#ffc83a' });
        if (segDist(p.x, p.y, m.x, m.y, dx, dy, S.len) < S.width / 2 + p.r) hit = true;
      }
      if (hit && !p.dead) hitPlayer(m.atk * S.dmg, m);
    }, t * 1000);
    return true;
  }
  // 세네르: 발밑 금빛 원이 3초 동안 따라오다 멈추고 내리꽂힘
  if (skills.includes('senerMark') && m.cds.senerMark <= 0 && d < 20) {
    const S = BOSS_SKILLS.senerMark;
    m.cds.senerMark = S.cd / enr;
    for (let t = 0; t < S.follow; t += 0.2) setTimeout(() => { if (!m.dead) effect({ type: 'ring', x: p.x, y: p.y, radius: S.r, color: '#ffd24a', dur: 0.22 }); }, t * 1000);
    setTimeout(() => {
      if (m.dead) return;
      const x = p.x, y = p.y;
      effect({ type: 'zone', x, y, radius: S.r, color: '#ffd24a', dur: S.delay });
      setTimeout(() => {
        if (m.dead) return;
        effect({ type: 'shock', x, y, radius: S.r, dur: 0.4 }); burst(x, y, '#ffd24a', 14);
        if (!p.dead && Math.hypot(p.x - x, p.y - y) < S.r + p.r) hitPlayer(m.atk * S.dmg, m);
      }, S.delay * 1000);
    }, S.follow * 1000);
    return false; // 따라오는 동안 다른 공격도 함
  }
  // 오웬: 내 자리에 작은 빨간 원 연달아
  if (skills.includes('owenMarks') && m.cds.owenMarks <= 0 && d < 14) {
    const S = BOSS_SKILLS.owenMarks; m.cds.owenMarks = S.cd / enr;
    for (let k = 0; k < S.n; k++) setTimeout(() => {
      if (m.dead) return; const x = p.x, y = p.y;
      effect({ type: 'ring', x, y, radius: S.r, color: '#ff2a3a', dur: S.delay, fill: true });
      setTimeout(() => { if (!m.dead && !p.dead && Math.hypot(p.x - x, p.y - y) < S.r + p.r) hitPlayer(m.atk * S.dmg, m); }, S.delay * 1000);
    }, k * S.gap * 1000);
    return false; // 원을 떨구는 동안에도 움직임
  }
  // 앞쪽 부채꼴 휘두르기 (오웬 집게)
  if (skills.includes('owenClaw') && m.cds.owenClaw <= 0 && d < BOSS_SKILLS.owenClaw.range) {
    const S = BOSS_SKILLS.owenClaw; m.cds.owenClaw = S.cd / enr;
    const ang = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'warnCone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: S.delay, follow: m, owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    setTimeout(() => {
      if (m.dead) return;
      let da = Math.abs(Math.atan2(p.y - m.y, p.x - m.x) - ang) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
      if (!p.dead && Math.hypot(p.x - m.x, p.y - m.y) < S.range + p.r && da <= S.arc / 2) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 줄 경고 → 그 줄에 맞으면 피해 (브라키온 가시 줄, 포세이돈 삼지창)
  for (const key of ['spikeLine', 'tridentThrust']) {
    if (!skills.includes(key) || m.cds[key] > 0 || d > BOSS_SKILLS[key].len) continue;
    const S = BOSS_SKILLS[key]; m.cds[key] = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a4a', owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      if (key === 'spikeLine') for (let t = 1; t < S.len; t += 1.2) effect({ type: 'ring', x: x0 + dx * t, y: y0 + dy * t, radius: 0.5, color: '#4a0a10', dur: 0.5, fill: true });
      else effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: 0.4, dur: 0.25, color: '#ffffff' });
      const t = (p.x - x0) * dx + (p.y - y0) * dy;
      if (!p.dead && t > -p.r && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 브라키온: 자기 둘레 커다란 빨간 영역 → 충격파
  if (skills.includes('bigShock') && m.cds.bigShock <= 0 && d < BOSS_SKILLS.bigShock.r) {
    const S = BOSS_SKILLS.bigShock; m.cds.bigShock = S.cd / enr;
    const x = m.x, y = m.y;
    effect({ type: 'ring', x, y, radius: S.r, color: '#ff3a4a', dur: S.delay, fill: true });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'ring', x, y, radius: S.r, color: '#ffb0c0', dur: 0.4 });
      if (!p.dead && Math.hypot(p.x - x, p.y - y) < S.r + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 스칼라: 자기를 지나는 넓은 빨간 X자
  if (skills.includes('scalaCross') && m.cds.scalaCross <= 0 && d < 15) {
    const S = BOSS_SKILLS.scalaCross; m.cds.scalaCross = S.cd / enr;
    const a0 = Math.atan2(p.y - m.y, p.x - m.x) + Math.PI / 4, x = m.x, y = m.y;
    const lines = [a0, a0 + Math.PI / 2].map(a => ({ dx: Math.cos(a), dy: Math.sin(a) }));
    for (const L of lines) effect({ type: 'line', x: x - L.dx * S.len / 2, y: y - L.dy * S.len / 2, dx: L.dx, dy: L.dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a4a' });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead || p.dead) return;
      if (lines.some(L => segDist(p.x, p.y, x - L.dx * S.len / 2, y - L.dy * S.len / 2, L.dx, L.dy, S.len) < S.width / 2 + p.r)) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 스칼라: 닻 사슬을 던져 묶음
  if (skills.includes('scalaChain') && m.cds.scalaChain <= 0 && d < BOSS_SKILLS.scalaChain.len) {
    const S = BOSS_SKILLS.scalaChain; m.cds.scalaChain = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'line', x: m.x, y: m.y, dx: Math.cos(a), dy: Math.sin(a), len: S.len, width: 0.5, dur: S.delay, color: '#ff3a4a', owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    setTimeout(() => {
      if (m.dead || p.dead) return;
      const dd = Math.hypot(p.x - m.x, p.y - m.y);
      if (dd < S.len && segDist(p.x, p.y, m.x, m.y, Math.cos(a), Math.sin(a), S.len) < 0.6 + p.r && hitPlayer(m.atk * S.dmg, m)) {
        effect({ type: 'line', x: m.x, y: m.y, dx: (p.x - m.x) / dd, dy: (p.y - m.y) / dd, len: dd, width: 0.15, dur: S.bind, color: '#c8d0d8' });
        const st = p.st || (p.st = {}); st.freeze = Math.max(st.freeze || 0, S.bind);
        addText(p.x, p.y - 1.4, '결박!', '#c8d0d8');
      }
    }, S.delay * 1000);
    return true;
  }
  // 포세이돈: 내 둘레에서 물기둥이 솟음
  if (skills.includes('waterPillars') && m.cds.waterPillars <= 0 && d < 16) {
    const S = BOSS_SKILLS.waterPillars; m.cds.waterPillars = S.cd / enr;
    const spots = [{ x: p.x, y: p.y }];
    for (let k = 1; k < S.n; k++) spots.push({ x: p.x + (Math.random() - 0.5) * S.spread * 2, y: p.y + (Math.random() - 0.5) * S.spread * 2 });
    for (const s of spots) effect({ type: 'ring', x: s.x, y: s.y, radius: S.r, color: '#ff3a4a', dur: S.delay, fill: true });
    setTimeout(() => {
      if (m.dead) return;
      for (const s of spots) effect({ type: 'ring', x: s.x, y: s.y, radius: S.r, color: '#bfefff', dur: 0.5, fill: true });
      if (!p.dead && spots.some(s => Math.hypot(p.x - s.x, p.y - s.y) < S.r + p.r)) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return false;
  }
  // 망각화 수호자: 바닥 전체가 빨간 타일 → 흰 빛줄기가 쏟아짐 (빛줄기 떨어지는 자리에서 맞음)
  if (skills.includes('floorTiles') && m.cds.floorTiles <= 0) {
    const S = BOSS_SKILLS.floorTiles, R = m.room; m.cds.floorTiles = S.cd / enr;
    for (let x = R.x0; x < R.x1; x += S.tile) for (let y = R.y0; y < R.y1; y += S.tile)
      effect({ type: 'line', x: x + 0.15, y: y + S.tile / 2, dx: 1, dy: 0, len: S.tile - 0.3, width: S.tile - 0.3, dur: S.delay + S.time, color: '#ff2a3a' });
    m.state = 'slamWait'; m.slamT = S.delay + 0.5;
    const steps = 5;
    for (let k = 0; k < steps; k++) setTimeout(() => {
      if (m.dead) return;
      const hits = [{ x: p.x, y: p.y }];
      for (let i = 1; i < S.beams / steps; i++) hits.push({ x: R.x0 + Math.random() * (R.x1 - R.x0), y: R.y0 + Math.random() * (R.y1 - R.y0) });
      for (const h of hits) effect({ type: 'ring', x: h.x, y: h.y, radius: S.br, color: '#ffffff', dur: 0.3, fill: true });
      if (!p.dead && hits.some(h => Math.hypot(p.x - h.x, p.y - h.y) < S.br + p.r)) hitPlayer(m.atk * S.dmg, m);
    }, (S.delay + k * S.time / steps) * 1000);
    return true;
  }
  // 파라다이스 수장 (영상 「파라다이스 수장 잡아서 벚꽃도」 207초 채팅·자막): 일섬 → 낙화참 → 일섬 → 연벚참 무한 반복
  if (skills.includes('chiefSeq') && m.cds.chiefSeq <= 0 && d < 15) {
    const S = BOSS_SKILLS.chiefSeq, step = (m.seq = (m.seq ?? -1) + 1) % 4;
    m.cds.chiefSeq = S.cd / enr;
    if (step === 0 || step === 2) {           // 일섬
      const T = S.ilseom, a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: T.len, width: T.width, dur: T.delay, color: '#ff3a4a', owner: m });
      m.state = 'slamWait'; m.slamT = T.delay + 0.3;
      setTimeout(() => {
        if (m.dead) return;
        let t = 0; while (t < T.len && !collides(x0 + dx * (t + 0.3), y0 + dy * (t + 0.3), m.r * 0.6, false, null)) t += 0.3;
        m.x = x0 + dx * t; m.y = y0 + dy * t;
        effect({ type: 'line', x: x0, y: y0, dx, dy, len: t, width: 0.3, dur: 0.3, color: '#ffffff' });
        if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, T.len) < T.width / 2 + p.r) hitPlayer(m.atk * T.dmg, m);
      }, T.delay * 1000);
    } else if (step === 1) {                  // 낙화참
      const T = S.nakhwa, x = p.x, y = p.y;
      effect({ type: 'ring', x, y, radius: T.r, color: '#ff3a4a', dur: T.delay, fill: true });
      m.state = 'slamWait'; m.slamT = T.delay + T.time;
      for (let t = 0; t < T.time; t += T.tick) setTimeout(() => {
        if (m.dead) return;
        for (let k = 0; k < 2; k++) { const a = Math.random() * Math.PI, l = T.r * 2; effect({ type: 'line', x: x - Math.cos(a) * l / 2, y: y - Math.sin(a) * l / 2, dx: Math.cos(a), dy: Math.sin(a), len: l, width: 0.18, dur: 0.2, color: k ? '#ffffff' : '#ff9ac8' }); }
        if (!p.dead && Math.hypot(p.x - x, p.y - y) < T.r + p.r) hitPlayer(m.atk * T.dmg, m);
      }, (T.delay + t) * 1000);
    } else {                                  // 연벚참
      const T = S.yeon;
      effect({ type: 'ring', x: m.x, y: m.y, radius: T.r, color: '#ff3a4a', dur: T.delay, fill: true });
      m.state = 'slamWait'; m.slamT = T.delay + T.n * T.gap + 0.2;
      for (let k = 0; k < T.n; k++) setTimeout(() => {
        if (m.dead) return;
        effect({ type: 'ring', x: m.x, y: m.y, radius: T.r * (0.5 + Math.random() * 0.5), color: '#ff9ac8', dur: 0.2 });
        const dd = Math.hypot(p.x - m.x, p.y - m.y);
        if (!p.dead && dd < T.r + p.r) {
          hitPlayer(m.atk * T.dmg, m);
          if (k === T.n - 1 && dd > 0.01) moveEntity(p, (p.x - m.x) / dd * T.push, (p.y - m.y) / dd * T.push);
        }
      }, (T.delay + k * T.gap) * 1000);
    }
    return true;
  }
  // 칼드라크 (영상 「칼드라크 패턴 공략」 19초): 커다란 빨간 원 → 손바닥 쾅
  if (skills.includes('kaldrakSlam') && m.cds.kaldrakSlam <= 0 && d < BOSS_SKILLS.kaldrakSlam.r) {
    const S = BOSS_SKILLS.kaldrakSlam;
    m.cds.kaldrakSlam = S.cd / enr;
    const x = m.x, y = m.y;
    effect({ type: 'ring', x, y, radius: S.r, color: '#ff3a4a', dur: S.delay, fill: true });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'ring', x, y, radius: S.r, color: '#ffffff', dur: 0.3 });
      if (!p.dead && Math.hypot(p.x - x, p.y - y) < S.r + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 칼드라크 (영상 39초): 가까이서 손톱으로 긁기
  if (skills.includes('kaldrakClaw') && m.cds.kaldrakClaw <= 0 && d < BOSS_SKILLS.kaldrakClaw.range) {
    const S = BOSS_SKILLS.kaldrakClaw;
    m.cds.kaldrakClaw = S.cd / enr;
    const ang = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'warnCone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: S.delay, follow: m, owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    setTimeout(() => {
      if (m.dead) return;
      for (let k = -1; k <= 1; k++) { const a = ang + k * 0.35; effect({ type: 'line', x: m.x, y: m.y, dx: Math.cos(a), dy: Math.sin(a), len: S.range, width: 0.2, dur: 0.25, color: '#ffffff' }); }
      let da = Math.abs(Math.atan2(p.y - m.y, p.x - m.x) - ang) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
      if (!p.dead && Math.hypot(p.x - m.x, p.y - m.y) < S.range + p.r && da <= S.arc / 2) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 칼드라크 2페이즈 (영상 79~92초): 영역전개 — 방 전체가 빨개지고 칼자국이 쏟아짐 (방 안이면 어디든 맞음)
  if (skills.includes('kaldrakDomain') && m.cds.kaldrakDomain <= 0) {
    const S = BOSS_SKILLS.kaldrakDomain, R = m.room;
    m.cds.kaldrakDomain = S.cd / enr;
    const w = R.x1 - R.x0, h = R.y1 - R.y0, cy = (R.y0 + R.y1) / 2;
    effect({ type: 'line', x: R.x0, y: cy, dx: 1, dy: 0, len: w, width: h, dur: S.delay + S.time, color: '#c0101a' });
    addText(m.x, m.y - m.r - 1, '영역전개', '#ff3a4a', true);
    m.state = 'slamWait'; m.slamT = S.delay + S.time;
    for (let t = 0; t < S.time; t += S.tick) setTimeout(() => {
      if (m.dead) return;
      for (let k = 0; k < 4; k++) {
        const a = Math.random() * Math.PI, l = 3 + Math.random() * 3, cx = R.x0 + Math.random() * w, cyy = R.y0 + Math.random() * h;
        effect({ type: 'line', x: cx - Math.cos(a) * l / 2, y: cyy - Math.sin(a) * l / 2, dx: Math.cos(a), dy: Math.sin(a), len: l, width: 0.25, dur: 0.3, color: k % 2 ? '#ffffff' : '#ff2030' });
      }
      if (!p.dead && inRect(R, p.x, p.y, 0.3)) hitPlayer(m.atk * S.dmg, m);
    }, (S.delay + t) * 1000);
    return true;
  }
  // 아르카나·얼어붙은 핏빛 (영상 「아르카나와 핏빛 보스 잡기」 209~217초·357초): 넓은 빨간 줄 → 그 줄 따라 날아오는 큰 화살/검기
  if (skills.includes('stripShot') && m.cds.stripShot <= 0 && d < 15) {
    const S = BOSS_SKILLS.stripShot;
    m.cds.stripShot = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x);
    warnShot(m, a, S.len, S.delay, { vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, owner: 'monster', dmg: m.atk * S.dmg, color: '#ff2a3a', life: S.len / S.speed, r: S.r, pierce: true });
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    return true;
  }
  // 얼어붙은 핏빛 (영상 339초): 앞쪽 커다란 빨간 네모 → 내려침
  if (skills.includes('frontBox') && m.cds.frontBox <= 0 && d < 8) {
    const S = BOSS_SKILLS.frontBox;
    m.cds.frontBox = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a4a', owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: 0.25, color: '#ffffff' });
      const t = (p.x - x0) * dx + (p.y - y0) * dy;
      if (!p.dead && t > -p.r && t < S.len + p.r && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 포자링·파라다이스 무사 (쇼츠 「2세계 사냥터 총정리」): 자기 둘레 빨간 네모가 진해짐 → 안에 있으면 맞음
  for (const key of ['sporeBox', 'musaBox']) {
    if (!skills.includes(key) || m.cds[key] > 0 || d > 3.5) continue;
    const S = BOSS_SKILLS[key];
    m.cds[key] = S.cd / enr;
    const bx = m.x, by = m.y, hw = S.size / 2;
    effect({ type: 'line', x: bx - hw, y: by, dx: 1, dy: 0, len: S.size, width: S.size, dur: S.delay * 0.5, color: '#7a1a22' });
    setTimeout(() => { if (!m.dead) effect({ type: 'line', x: bx - hw, y: by, dx: 1, dy: 0, len: S.size, width: S.size, dur: S.delay * 0.5, color: '#ff3a4a' }); }, S.delay * 500);
    m.state = 'slamWait'; m.slamT = S.delay + 0.25;
    setTimeout(() => {
      if (m.dead) return;
      if (S.ring) effect({ type: 'ring', x: bx, y: by, radius: hw, color: S.ring, dur: 0.3 });
      else effect({ type: 'line', x: bx - hw, y: by, dx: 1, dy: 0, len: S.size, width: S.size, dur: 0.2, color: '#ffffff' });
      if (!p.dead && Math.abs(p.x - bx) < hw + p.r && Math.abs(p.y - by) < hw + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 서리 늑대 (쇼츠 「확률 검증 - 서리 늑대 편」): 앞에 넓은 빨간 네모 → 그 위로 돌진하며 빨간 자국
  if (skills.includes('wolfDash') && m.cds.wolfDash <= 0 && d < 8) {
    const S = BOSS_SKILLS.wolfDash, a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    m.cds.wolfDash = S.cd / enr;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a4a', owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      let t = 0; while (t < S.len && !collides(x0 + dx * (t + 0.3), y0 + dy * (t + 0.3), m.r * 0.6, false, null)) t += 0.3;
      m.x = x0 + dx * t; m.y = y0 + dy * t;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: t, width: 0.35, dur: 0.4, color: '#ff2a3a' });
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, t) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 크람푸스 (영상 「저주작 1시간」 143~145초·284초): 자기 둘레 빨간 네모가 커짐 → 초승달 칼날이 네모 안을 휘저음
  if (skills.includes('krampusBox') && m.cds.krampusBox <= 0 && d < 7) {
    const S = BOSS_SKILLS.krampusBox;
    m.cds.krampusBox = S.cd / enr;
    const bx = m.x, by = m.y, hw = S.size / 2;
    m.state = 'slamWait'; m.slamT = S.grow + S.slash + 0.2;
    for (let k = 1; k <= 4; k++) setTimeout(() => {   // 작게 시작해서 커짐
      if (m.dead) return; const w = S.size * k / 4;
      effect({ type: 'line', x: bx - w / 2, y: by, dx: 1, dy: 0, len: w, width: w, dur: k === 4 ? S.grow / 4 + S.slash : S.grow / 4, color: '#ff3a4a' });
    }, (k - 1) * S.grow / 4 * 1000);
    for (let t = 0; t < S.slash; t += S.tick) setTimeout(() => {
      if (m.dead) return;
      for (let k = 0; k < 3; k++) {
        const cx = bx + (Math.random() - 0.5) * S.size * 0.7, cy = by + (Math.random() - 0.5) * S.size * 0.7;
        effect({ type: 'ring', x: cx, y: cy, radius: 1.2 + Math.random(), dur: 0.25, color: k ? '#ffffff' : '#ff6a7a' });
      }
      if (!p.dead && Math.abs(p.x - bx) < hw + p.r && Math.abs(p.y - by) < hw + p.r) hitPlayer(m.atk * S.dmg, m);
    }, (S.grow + t) * 1000);
    return true;
  }
  // 최초의 파라다이스 수장 (영상): 내 자리에 넓은 빨간 네모 → 그 안을 칼로 휘저음 (안에 있으면 계속 맞음)
  if (skills.includes('chiefBox') && m.cds.chiefBox <= 0 && d < 12) {
    const S = BOSS_SKILLS.chiefBox;
    m.cds.chiefBox = S.cd / enr;
    const bx = p.x, by = p.y, hw = S.w / 2, hh = S.h / 2;
    effect({ type: 'line', x: bx - hw, y: by, dx: 1, dy: 0, len: S.w, width: S.h, dur: S.delay + S.slash, color: '#ff3a4a' });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    const inBox = () => Math.abs(p.x - bx) < hw + p.r && Math.abs(p.y - by) < hh + p.r;
    for (let t = 0; t < S.slash; t += S.tick) {
      setTimeout(() => {
        if (m.dead) return;
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI, l = 3 + Math.random() * 3, cx = bx + (Math.random() - 0.5) * S.w * 0.8, cy = by + (Math.random() - 0.5) * S.h * 0.8;
          effect({ type: 'line', x: cx - Math.cos(a) * l / 2, y: cy - Math.sin(a) * l / 2, dx: Math.cos(a), dy: Math.sin(a), len: l, width: 0.25, dur: 0.25, color: k ? '#ffffff' : '#ffb0d0' });
        }
        if (!p.dead && inBox()) hitPlayer(m.atk * S.dmg, m);
      }, (S.delay + t) * 1000);
    }
    return true;
  }
  // 최초의 파라다이스 수장 (영상): 나를 향해 좁고 긴 빨간 줄 → 그 줄 따라 돌진
  if (skills.includes('chiefRush') && m.cds.chiefRush <= 0 && d < 14) {
    const S = BOSS_SKILLS.chiefRush;
    m.cds.chiefRush = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a4a', owner: m });
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    setTimeout(() => {
      if (m.dead) return;
      let t = 0; while (t < S.len && !collides(x0 + dx * (t + 0.3), y0 + dy * (t + 0.3), m.r * 0.6, false, null)) t += 0.3;
      m.x = x0 + dx * t; m.y = y0 + dy * t;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: t, width: S.width * 0.5, dur: 0.3, color: '#ffffff' });
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, t) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    return true;
  }
  // 일섬 (선혈의 사무라이): 줄 경고 뒤 순식간에 베고 지나감, 3번 연달아. 맞으면 빈사
  if (skills.includes('ilseom') && m.cds.ilseom <= 0 && d < 9) {
    const S = BOSS_SKILLS.ilseom;
    m.cds.ilseom = S.cd / enr;
    m.slashN = S.n;
    m.state = 'slamWait'; m.slamT = S.n * (S.delay + 0.15) + 0.3;
    const one = (k) => {
      if (m.dead || k >= S.n) return;
      const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.dist, width: S.width, dur: S.delay });
      setTimeout(() => {
        if (m.dead) return;
        let t = 0; while (t < S.dist && !collides(x0 + dx * (t + 0.3), y0 + dy * (t + 0.3), m.r * 0.6, false, null)) t += 0.3;
        m.x = x0 + dx * t; m.y = y0 + dy * t;
        effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.dist, width: S.width * 0.5, dur: 0.25, color: '#ffffff' });
        if (!p.dead && p.invuln <= 0 && segDist(p.x, p.y, x0, y0, dx, dy, S.dist) < S.width / 2 + p.r) {
          const v = Math.max(1, p.hp - Math.max(1, Math.round(p.maxHp * 0.05))); // 빈사: 체력 5%만 남김
          hitPlayer(v, m, { fixed: true });
          addText(p.x, p.y - 1.4, '일섬!', '#ffffff');
        }
        one(k + 1);
      }, S.delay * 1000);
    };
    addText(m.x, m.y - m.r - 1, '일섬', '#ffffff', true);
    one(0);
    return true;
  }
  // 선혈 슬래쉬 (선혈의 사무라이): 앞을 크게 벤 뒤 잠깐 가만히 섬 (이때 때리기)
  if (skills.includes('bloodSlash') && m.cds.bloodSlash <= 0 && d < 4) {
    const S = BOSS_SKILLS.bloodSlash;
    m.cds.bloodSlash = S.cd / enr;
    const ang = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: S.delay, color: '#ff3a3a' });
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: 0.25, color: '#b00020' });
      const dx = p.x - m.x, dy = p.y - m.y, dd = Math.hypot(dx, dy);
      let da = Math.abs(Math.atan2(dy, dx) - ang) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
      if (!p.dead && dd < S.range + p.r && da < S.arc / 2) hitPlayer(m.atk * S.dmg, m);
      addText(m.x, m.y - m.r - 1, '빈틈!', '#ffe14a', true);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + S.rest;
    return true;
  }
  // 일점 집중 (다크 기사단장, 위키: 전방으로 일점 집중 스킬 사용 → 대쉬로 피하기): 앞으로 길고 좁은 찌르기
  if (skills.includes('iljeom') && m.cds.iljeom <= 0 && d < 8) {
    const S = BOSS_SKILLS.iljeom;
    m.cds.iljeom = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#b02aff', owner: m });
    addText(m.x, m.y - m.r - 1, '일점 집중', '#d08aff', true);
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.45, dur: 0.3, color: '#ffffff' });
      effect({ type: 'shock', x: x0 + dx * S.len, y: y0 + dy * S.len, radius: 1.2, dur: 0.3 });
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.35;
    return true;
  }
  // 강하게 휘두르기 (다크 기사단장, 위키: 다크파이어를 전방에서 강하게 휘두름 → 뒤로 가거나 대쉬로 피하기)
  if (skills.includes('heavySwing') && m.cds.heavySwing <= 0 && d < 3.4) {
    const S = BOSS_SKILLS.heavySwing;
    m.cds.heavySwing = S.cd / enr;
    const ang = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: S.delay, color: '#8a2aff' });
    addText(m.x, m.y - m.r - 1, '강하게 휘두르기', '#d08aff', true);
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: 0.25, color: '#3a0a5a' });
      const dx = p.x - m.x, dy = p.y - m.y, dd = Math.hypot(dx, dy);
      let da = Math.abs(Math.atan2(dy, dx) - ang) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
      if (!p.dead && dd < S.range + p.r && da < S.arc / 2) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.4;
    return true;
  }
  // 그라운드 크래셔 (더 할루시네이션, 위키 기술: 세 갈래로 갈라짐): 망치로 내려쳐 앞으로 세 갈래 땅 가름
  if (skills.includes('groundCrasher') && m.cds.groundCrasher <= 0 && d < 10) {
    const S = BOSS_SKILLS.groundCrasher;
    m.cds.groundCrasher = S.cd / enr;
    const a0 = Math.atan2(p.y - m.y, p.x - m.x), x0 = m.x, y0 = m.y;
    const dirs = [-S.spread, 0, S.spread].map(o => [Math.cos(a0 + o), Math.sin(a0 + o)]);
    for (const [dx, dy] of dirs) effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ffb030', owner: m });
    addText(m.x, m.y - m.r - 1, '그라운드 크래셔', '#ffd24a', true);
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'shock', x: x0, y: y0, radius: 2, dur: 0.35 });
      let hit = false;
      for (const [dx, dy] of dirs) {
        effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.6, dur: 0.35, color: '#8a5a20' });
        for (let k = 1; k <= 5; k++) burst(x0 + dx * S.len * k / 5, y0 + dy * S.len * k / 5, '#8a6a44', 4);
        if (!hit && !p.dead && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hit = true;
      }
      if (hit) hitPlayer(m.atk * S.dmg, m, { cause: 'groundCrasher' });
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.5;
    return true;
  }
  // 끌어당기기 + 회전참수 (더 할루시네이션, 위키 기술 「흡풍월참」 얻는 법에 나온 콤보): 나를 끌어당긴 뒤 둘레를 돌며 벰
  if (skills.includes('pullSpin') && m.cds.pullSpin <= 0 && d < BOSS_SKILLS.pullSpin.pull) {
    const S = BOSS_SKILLS.pullSpin;
    m.cds.pullSpin = S.cd / enr;
    effect({ type: 'ring', x: m.x, y: m.y, radius: S.pull, color: '#c08aff', dur: 0.5 });
    addText(m.x, m.y - m.r - 1, '끌어당기기', '#d08aff', true);
    // 끌어당김: 보스 바로 앞까지
    const a = Math.atan2(p.y - m.y, p.x - m.x), want = m.r + p.r + 0.6, cur = Math.hypot(p.x - m.x, p.y - m.y);
    if (!p.dead && cur > want) moveEntity(p, -Math.cos(a) * (cur - want), -Math.sin(a) * (cur - want));
    effect({ type: 'telegraph', x: m.x, y: m.y, radius: S.radius, dur: S.delay, color: '#ffd24a', owner: m,
      onEnd: () => {
        if (m.dead) return;
        effect({ type: 'ring', x: m.x, y: m.y, radius: S.radius, color: '#fff0b0', dur: 0.4, fill: true });
        addText(m.x, m.y - m.r - 1, '회전참수', '#ffd24a', true);
        if (!p.dead && Math.hypot(p.x - m.x, p.y - m.y) <= S.radius + p.r * 0.5) hitPlayer(m.atk * S.dmg, m, { cause: 'pullSpin' });
      } });
    m.state = 'slamWait'; m.slamT = S.delay + 0.4;
    return true;
  }
  // 마그마 뱉기 (마그마 블래스터): 떨어진 자리에 잠깐 화상 웅덩이
  if (skills.includes('magmaSpit') && m.cds.magmaSpit <= 0 && d < 9) {
    const S = BOSS_SKILLS.magmaSpit;
    m.cds.magmaSpit = S.cd;
    const cx = p.x, cy = p.y, burnDmg = Math.max(1, Math.round(m.atk * 0.25));
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, color: '#ff7a2a', owner: m,
      onEnd: () => {
        effect({ type: 'shock', x: cx, y: cy, radius: S.radius, dur: 0.3 });
        if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r) hitPlayer(m.atk * S.dmg, m);
        effect({ type: 'zone', x: cx, y: cy, radius: S.radius, dur: S.pool, color: '#ff5a1a', magma: burnDmg });
      } });
    m.state = 'slamWait'; m.slamT = 0.5;
    return true;
  }
  // 연속 베기 (무사): 3번 베고, 맞으면 출혈
  if (skills.includes('multiSlash') && m.cds.multiSlash <= 0 && d < m.r + p.r + 1.2) {
    const S = BOSS_SKILLS.multiSlash;
    m.cds.multiSlash = S.cd;
    addText(m.x, m.y - m.r - 0.8, '연속 베기!', '#ff9a9a');
    for (let i = 0; i < S.hits; i++) setTimeout(() => {
      if (m.dead || p.dead) return;
      const ang = Math.atan2(p.y - m.y, p.x - m.x);
      effect({ type: 'cone', x: m.x, y: m.y, ang, arc: 1.6, range: 1.9, dur: 0.2, color: '#ff7a7a' });
      if (Math.hypot(p.x - m.x, p.y - m.y) < m.r + p.r + 1.3 && hitPlayer(m.atk * S.dmg, m)) applyStatus('bleed', { dmg: Math.max(1, Math.round(m.atk * 0.15)), ticks: 5 });
    }, (S.delay + i * S.gap) * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + S.hits * S.gap;
    return true;
  }
  // 텔레포트 공격 (타이탄 아머로드): 내 자리에 경고 → 순간이동해서 내려침 (화상)
  if (skills.includes('teleport') && m.cds.teleport <= 0 && d > 3 && d < 14) {
    const S = BOSS_SKILLS.teleport;
    m.cds.teleport = S.cd / enr;
    const cx = p.x, cy = p.y;
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, color: '#b07aff', owner: m,
      onEnd: () => {
        if (!collides(cx, cy, m.r * 0.8, false, null)) { m.x = cx; m.y = cy; }
        effect({ type: 'shock', x: cx, y: cy, radius: S.radius, dur: 0.35 });
        if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r && hitPlayer(m.atk * S.dmg, m)) inflict(m);
      } });
    m.state = 'slamWait'; m.slamT = S.delay;
    return true;
  }
  // 번개 (타이탄 아머로드): 내 자리와 그 옆에 번개 3개 (화상)
  if (skills.includes('lightning') && m.cds.lightning <= 0 && d < 12) {
    const S = BOSS_SKILLS.lightning;
    m.cds.lightning = S.cd / enr;
    for (let i = 0; i < S.n; i++) {
      const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 2 + Math.random() * 1.5;
      const cx = p.x + Math.cos(a) * r, cy = p.y + Math.sin(a) * r;
      effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, color: '#ffe84a', owner: m,
        onEnd: () => {
          effect({ type: 'ring', x: cx, y: cy, radius: S.radius, color: '#fff7a0', dur: 0.3, fill: true });
          if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r && hitPlayer(m.atk * S.dmg, m)) inflict(m);
        } });
    }
    m.atkCd = Math.max(m.atkCd, 0.6);
  }
  // ---------- 겨울 여왕 (겨울성 레이드) ----------
  // 얼음 가시: 내 자리와 둘레에 하늘색 원 → 얼음 가시가 솟음, 맞으면 냉기
  if (skills.includes('iceShards') && m.cds.iceShards <= 0 && d < 16) {
    const S = BOSS_SKILLS.iceShards;
    m.cds.iceShards = S.cd / enr;
    addText(m.x, m.y - m.r - 1, '얼음 가시', '#bff0ff', true);
    for (let i = 0; i < S.n; i++) {
      const a = (i / Math.max(1, S.n - 1)) * Math.PI * 2 + Math.random(), r = i === 0 ? 0 : S.spread * (0.5 + Math.random() * 0.5);
      const cx = p.x + Math.cos(a) * r, cy = p.y + Math.sin(a) * r;
      effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay + i * 0.1, color: '#6ad8ff', owner: m,
        onEnd: () => {
          effect({ type: 'ring', x: cx, y: cy, radius: S.radius, color: '#e8fbff', dur: 0.35, fill: true });
          burst(cx, cy - 0.4, '#bff0ff', 14, 6);
          if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r && hitPlayer(m.atk * S.dmg, m)) applyStatus('cold');
        } });
    }
    m.state = 'slamWait'; m.slamT = 0.6;
    return true;
  }
  // 얼음 고리: 여왕 둘레 넓은 고리가 얼어 터짐, 바로 옆은 안전
  if (skills.includes('iceRing') && m.cds.iceRing <= 0 && d < 10) {
    const S = BOSS_SKILLS.iceRing;
    m.cds.iceRing = S.cd / enr;
    const cx = m.x, cy = m.y;
    addText(m.x, m.y - m.r - 1, '얼음 고리', '#bff0ff', true);
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.r1, dur: S.delay, color: '#3aa8ff', owner: m });
    effect({ type: 'ring', x: cx, y: cy, radius: S.r0, color: '#ffffff', dur: S.delay });
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'ring', x: cx, y: cy, radius: S.r1, color: '#bff0ff', dur: 0.45, fill: true });
      effect({ type: 'ring', x: cx, y: cy, radius: S.r0, color: '#1a3a5a', dur: 0.45, fill: true });
      const dd = Math.hypot(p.x - cx, p.y - cy);
      if (!p.dead && dd > S.r0 && dd <= S.r1 + p.r && hitPlayer(m.atk * S.dmg, m)) applyStatus('cold');
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    return true;
  }
  // ---------- 월드 보스: 보이드로버 · 보이드러너 ----------
  // 낙뢰: 내 자리와 둘레에 보라 원 → 벼락 (맞으면 cause 'voidBolt' → 낙뢰 각성 「뇌제」·「스트라이크」 조건)
  if (skills.includes('voidBolt') && m.cds.voidBolt <= 0 && d < 16) {
    const S = BOSS_SKILLS.voidBolt;
    m.cds.voidBolt = S.cd / enr;
    addText(m.x, m.y - m.r - 1, '낙뢰', '#d8b8ff', true);
    for (let i = 0; i < S.n; i++) {
      const a = (i / (S.n - 1)) * Math.PI * 2 + Math.random(), r = i === 0 ? 0 : S.spread * (0.5 + Math.random() * 0.5);
      const cx = p.x + Math.cos(a) * r, cy = p.y + Math.sin(a) * r;
      effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay + i * 0.12, color: '#b07aff', owner: m,
        onEnd: () => {
          effect({ type: 'line', x: cx - 0.15, y: cy - 2.5, dx: 0, dy: 1, len: 2.6, width: 0.4, dur: 0.18, color: '#ffffff' });
          effect({ type: 'ring', x: cx, y: cy, radius: S.radius, color: '#d8b8ff', dur: 0.3, fill: true });
          burst(cx, cy - 0.4, '#c8a8ff', 14, 6);
          if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r) hitPlayer(m.atk * S.dmg, m, { cause: 'voidBolt' });
        } });
    }
    m.state = 'slamWait'; m.slamT = 0.6;
    return true;
  }
  // 뇌창 (보이드러너): 나를 향해 넓은 줄 → 낙뢰와 거대한 창이 줄을 꿰뚫음 → 둘레를 회전 참격
  if (skills.includes('voidSpear') && m.cds.voidSpear <= 0 && d < 14) {
    const S = BOSS_SKILLS.voidSpear;
    m.cds.voidSpear = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x), dx = Math.cos(a), dy = Math.sin(a), x0 = m.x, y0 = m.y;
    effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width, dur: S.delay, color: '#ff3a5a', owner: m });
    addText(m.x, m.y - m.r - 1, '뇌창', '#ff8aa0', true);
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'line', x: x0, y: y0, dx, dy, len: S.len, width: S.width * 0.5, dur: 0.35, color: '#ffffff' });
      for (let k = 1; k <= 4; k++) burst(x0 + dx * S.len * k / 4, y0 + dy * S.len * k / 4, '#ff8aa0', 8, 6);
      if (!p.dead && segDist(p.x, p.y, x0, y0, dx, dy, S.len) < S.width / 2 + p.r) hitPlayer(m.atk * S.dmg, m, { cause: 'voidBolt' });
      effect({ type: 'telegraph', x: m.x, y: m.y, radius: S.spinR, dur: 0.5, color: '#ff3a5a', owner: m });
      for (let k = 0; k < S.spin; k++) setTimeout(() => {
        if (m.dead) return;
        effect({ type: 'swing', x: m.x, y: m.y - 0.3, ang: k * 1.3, arc: Math.PI * 1.2, range: S.spinR, dur: 0.15, color: '#ff6a8a' });
        if (!p.dead && Math.hypot(p.x - m.x, p.y - m.y) <= S.spinR + p.r * 0.5) hitPlayer(m.atk * S.spinDmg, m);
      }, 500 + k * 100);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 1.6;
    return true;
  }
  // 공허 균열 (보이드로버): 보스 둘레 넓은 고리가 터짐, 보스 바로 옆은 안전
  if (skills.includes('voidRift') && m.cds.voidRift <= 0 && d < 10) {
    const S = BOSS_SKILLS.voidRift;
    m.cds.voidRift = S.cd / enr;
    const cx = m.x, cy = m.y;
    addText(m.x, m.y - m.r - 1, '공허 균열', '#c48aff', true);
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.r1, dur: S.delay, color: '#7a3aff', owner: m });
    effect({ type: 'ring', x: cx, y: cy, radius: S.r0, color: '#ffffff', dur: S.delay });
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'ring', x: cx, y: cy, radius: S.r1, color: '#b07aff', dur: 0.4, fill: true });
      effect({ type: 'ring', x: cx, y: cy, radius: S.r0, color: '#2a1a4a', dur: 0.4, fill: true });
      const dd = Math.hypot(p.x - cx, p.y - cy);
      if (!p.dead && dd > S.r0 && dd <= S.r1 + p.r) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    return true;
  }
  // 순간이동 내려찍기 (보이드러너)
  if (skills.includes('voidBlink') && m.cds.voidBlink <= 0 && d > 3.5 && d < 16) {
    const S = BOSS_SKILLS.voidBlink;
    m.cds.voidBlink = S.cd / enr;
    const cx = p.x, cy = p.y;
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, color: '#ff3a5a', owner: m,
      onEnd: () => {
        if (m.dead) return;
        burst(m.x, m.y - 0.5, '#ff6a8a', 16);
        if (!collides(cx, cy, m.r * 0.8, false, null) && (!m.room || inRect(m.room, cx, cy))) { m.x = cx; m.y = cy; }
        effect({ type: 'shock', x: cx, y: cy, radius: S.radius, dur: 0.35 });
        if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r) hitPlayer(m.atk * S.dmg, m);
      } });
    m.state = 'slamWait'; m.slamT = S.delay + 0.2;
    return true;
  }
  // 공허 휘두르기: 앞쪽 넓은 부채꼴
  if (skills.includes('voidSweep') && m.cds.voidSweep <= 0 && d < 4) {
    const S = BOSS_SKILLS.voidSweep;
    m.cds.voidSweep = S.cd / enr;
    const ang = Math.atan2(p.y - m.y, p.x - m.x);
    effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: S.delay, color: m.def.glow || '#9a5aff' });
    setTimeout(() => {
      if (m.dead) return;
      effect({ type: 'cone', x: m.x, y: m.y, ang, arc: S.arc, range: S.range, dur: 0.25, color: '#1a0a2a' });
      const dx = p.x - m.x, dy = p.y - m.y, dd = Math.hypot(dx, dy);
      let da = Math.abs(Math.atan2(dy, dx) - ang) % (Math.PI * 2); if (da > Math.PI) da = Math.PI * 2 - da;
      if (!p.dead && dd < S.range + p.r && da < S.arc / 2) hitPlayer(m.atk * S.dmg, m);
    }, S.delay * 1000);
    m.state = 'slamWait'; m.slamT = S.delay + 0.3;
    return true;
  }
  // 내려찍기 (갑옷 고블린): 맞으면 1초 공중에 뜸
  if (skills.includes('slamUp') && m.cds.slamUp <= 0 && d < 4) {
    const S = BOSS_SKILLS.slamUp;
    m.cds.slamUp = S.cd / enr;
    const cx = m.x, cy = m.y;
    effect({ type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, owner: m,
      onEnd: () => {
        effect({ type: 'shock', x: cx, y: cy, radius: S.radius, dur: 0.35 });
        if (!p.dead && p.invuln <= 0 && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r) {
          hitPlayer(m.atk * S.dmg, m);
          p.vz = 15; p.air = true; // 1초 동안 공중에 뜸
          addText(p.x, p.y - 1.4, '띄움!', '#ffd27a');
        }
      } });
    m.state = 'slamWait'; m.slamT = S.delay;
    return true;
  }
  // 돌 던지기 (갑옷 고블린)
  if (skills.includes('throw') && m.cds.throw <= 0 && d > 2.5 && d < 11) {
    const S = BOSS_SKILLS.throw;
    m.cds.throw = S.cd / enr;
    const a = Math.atan2(p.y - m.y, p.x - m.x);
    warnShot(m, a, 11, 0.5, { vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, owner: 'monster', dmg: m.atk * S.dmg, color: '#8a8478', life: 11 / S.speed, r: 0.3, rock: true, src: m });
    m.state = 'slamWait'; m.slamT = 0.5;
    return true;
  }
  if (skills.includes('slam') && m.cds.slam <= 0 && d < 5) {
    const S = BOSS_SKILLS.slam;
    m.cds.slam = S.cd / enr;
    const cx = m.x, cy = m.y;
    effect({
      type: 'telegraph', x: cx, y: cy, radius: S.radius, dur: S.delay, owner: m,
      onEnd: () => {
        effect({ type: 'shock', x: cx, y: cy, radius: S.radius, dur: 0.35 });
        if (!p.dead && Math.hypot(p.x - cx, p.y - cy) <= S.radius + p.r) hitPlayer(m.atk * S.dmg, m);
      },
    });
    m.state = 'slamWait'; m.slamT = S.delay; // 찍는 동안 멈춤
    return true;
  }
  if (skills.includes('dash') && m.cds.dash <= 0 && d > 3 && d < 10) {
    const S = BOSS_SKILLS.dash;
    m.cds.dash = S.cd / enr;
    const dx = (p.x - m.x) / d, dy = (p.y - m.y) / d;
    m.dvx = dx; m.dvy = dy;
    m.state = 'dashPrep'; m.prepT = S.delay;
    effect({ type: 'line', x: m.x, y: m.y, dx, dy, len: S.dist, width: m.r * 2, dur: S.delay });
    return true;
  }
  if (skills.includes('shoot') && m.cds.shoot <= 0 && d < 12) {
    const S = BOSS_SKILLS.shoot;
    m.cds.shoot = S.cd / enr;
    const base = Math.atan2(p.y - m.y, p.x - m.x);
    for (let i = 0; i < S.count; i++) {
      const a = base + (i - (S.count - 1) / 2) * (S.spread / (S.count - 1));
      warnShot(m, a, S.speed * 2.2, 0.6, { vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, owner: 'monster', dmg: m.atk * S.dmg, color: m.def.glow || m.def.color, life: 2.2, r: 0.22, frost: G.map.themeAt(m.x, m.y) === 'castle' });
    }
    m.state = 'slamWait'; m.slamT = 0.6;
    return true;
  }
  return false;
}

// ---------- 같은 세계: 남이 보낸 몹 받기 ----------
function mirrorIn(s, from, owned) {
  const p = G.player;
  if (!s || !p || s.a !== p.area || !MONSTERS[s.k]) return;
  let m = G.monsters.find(x => x.id === s.i);
  // 같은 보스 방에 보스가 둘이면 하나만 남김 (이름표가 앞선 쪽)
  if (!m && s.s && s.s[0] === 'b') {
    const room = srcFrom(s.s, s.k, s.a);
    const dup = G.monsters.find(x => x.src === room && x.id !== s.i && !x.dead);
    if (dup) {
      if (!dup.mirror && dup.id < s.i) return;          // 내 보스가 앞섬: 남의 것은 무시
      G.monsters.splice(G.monsters.indexOf(dup), 1);    // 남의 보스가 앞섬: 내 것을 치움
    }
  }
  if (!m) {
    const src = srcFrom(s.s || '', s.k, s.a);
    m = makeMonster(s.k, s.l, s.x, s.y, src);
    m.id = s.i;
    m.room = s.rm || (src && src.rect && m.boss ? src.rect : null);
    if (m.boss) m.cds = { slam: 3, shoot: 2, dash: 4 };
    m.x = s.x; m.y = s.y;
    G.monsters.push(m);
  } else if (!owned && !m.mirror && from > myId()) return; // 둘 다 주인이라고 하면 이름표가 앞선 쪽이 맡음
  if (owned) { m.mirror = false; m.owner = myId(); calm(m); m.x = s.x; m.y = s.y; m.nx = null; }
  else { m.mirror = true; m.owner = from; m.nx = s.x; m.ny = s.y; m.state = s.st || 'idle'; }
  m.hp = s.h; m.maxHp = s.H; m.seen = G.time;
  if (s.c) m.contrib = s.c;
  m.enraged = !!s.e; m.phase2 = !!s.p2;
}
setNetHooks({ mirror: mirrorIn, calm });
