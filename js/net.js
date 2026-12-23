// 같은 세계: 같은 사냥터에 있는 사람끼리 캐릭터가 보이고 몹을 같이 잡아요 (Supabase 실시간 방송)
// - 사냥터마다 방(채널)이 하나. 그 방에 먼저 온 사람이 「방장」: 몹을 만들고(스폰), 아무도 노리지 않는 몹을 움직여요
// - 몹은 그 몹이 노리는 사람의 컴퓨터가 움직이고(주인), 나머지 사람은 받아서 보여 줘요
// - 남의 몹을 때리면 피해를 주인에게 보내고, 주인이 체력을 깎아요. 죽으면 각자 7% 이상 때렸는지 보고 보상을 받아요
import { G } from './state.js';
import { ON } from './online.js';

export const NET = { ch: null, area: null, joinAt: 0, ready: false, peers: {}, hostId: null, names: {} };
const SEND_P = 0.2;   // 내 캐릭터 위치: 1초에 5번
const SEND_M = 0.25;  // 내가 맡은 몹: 1초에 4번
const LOST = 3;       // 3초 동안 소식이 없는 몹은 주인이 없는 것

export const myId = () => (ON.user ? ON.user.id : 'me');
export const netOn = () => !!(ON.user && NET.ch);
export const othersHere = () => netOn() && Object.keys(NET.peers).length > 0;
// 몹을 새로 만들 수 있나 (혼자거나 방장일 때)
export const canSpawn = () => !ON.user || (!!NET.ch && NET.ready && NET.hostId === myId());
export const nameOf = (id) => id === myId() ? (ON.name || '나') : (NET.names[id] || NET.peers[id]?.name || '?');

let hooks = {};
export function setNetHooks(h) { hooks = { ...hooks, ...h }; } // world.js·combat.js가 넣어 줌 (서로 불러오는 고리를 피함)

// 몹 이름표 (컴퓨터마다 같은 몹을 같은 이름으로 부름)
let seq = 0;
export const newMonId = () => `${myId().slice(0, 6)}-${Date.now().toString(36)}-${(++seq).toString(36)}`;

// 몹이 어디서 나왔는지 → 짧은 글자 (지도는 모두 같은 모양이라 번호로 통함)
export function srcRef(m) {
  const s = m.src, map = G.map;
  if (!s) return '';
  if (s.rare) return 'r';
  let i = map.zones.indexOf(s); if (i >= 0) return 'z' + i;
  i = map.bossRooms.indexOf(s); if (i >= 0) return 'b' + i;
  return '';
}
export function srcFrom(ref, key, area) {
  const map = G.map;
  if (ref[0] === 'z') return map.zones[+ref.slice(1)];
  if (ref[0] === 'b') return map.bossRooms[+ref.slice(1)];
  if (ref === 'r') return { rare: true, flag: 'rare_' + key, rect: map.areaRect[area] };
  return null;
}

// ---------- 방 들어가기·나가기 ----------
export const netSend = (t, extra) => send(t, extra);
function send(t, extra) { if (NET.ch) NET.ch.send({ type: 'broadcast', event: 'n', payload: { t, f: myId(), ...extra } }); }

function join(area) {
  NET.area = area; NET.ready = false; NET.settled = false; NET.peers = {}; NET.hostId = null;
  NET.joinAt = Date.now();
  const ch = ON.sb.channel('area:' + area, { config: { presence: { key: myId() }, broadcast: { self: false } } });
  NET.ch = ch;
  ch.on('presence', { event: 'sync' }, () => { if (NET.ch === ch) onPresence(ch.presenceState()); });
  ch.on('broadcast', { event: 'n' }, ({ payload }) => { if (NET.ch === ch && payload && payload.f !== myId()) onMsg(payload); });
  ch.subscribe((s) => {
    if (s !== 'SUBSCRIBED' || NET.ch !== ch) return;
    ch.track({ name: ON.name, joinAt: NET.joinAt });
    // 먼저 와 있던 사람 목록이 다 올 때까지 잠깐 기다린 뒤에 방장을 정함 (그 전에 몹을 만들면 보스가 둘이 됨)
    setTimeout(() => { if (NET.ch === ch) { NET.settled = true; onPresence(ch.presenceState()); } }, 1500);
  });
}
function leave() {
  if (!NET.ch) return;
  // 내가 맡던 몹을 남은 사람에게 넘김
  const next = Object.entries(NET.peers).sort((a, b) => (a[1].joinAt - b[1].joinAt) || (a[0] < b[0] ? -1 : 1))[0];
  if (next) for (const m of G.monsters) if (m.shared && !m.mirror && !m.dead) handOff(m, next[0]);
  ON.sb.removeChannel(NET.ch);
  NET.ch = null; NET.area = null; NET.peers = {}; NET.ready = false; NET.hostId = null;
  // 남이 맡던 몹은 내 화면에서 치움
  G.monsters = G.monsters.filter(m => !m.mirror);
}
export function netLeave() { leave(); }

function onPresence(st) {
  const peers = {};
  let host = myId(), hostAt = NET.joinAt;
  for (const [id, arr] of Object.entries(st)) {
    const o = arr && arr[0]; if (!o) continue;
    const at = +o.joinAt || 0;
    if (at < hostAt || (at === hostAt && id < host)) { host = id; hostAt = at; }
    if (id === myId()) continue;
    NET.names[id] = String(o.name || '?').slice(0, 12);
    peers[id] = Object.assign(NET.peers[id] || { x: null, y: null }, { name: NET.names[id], joinAt: at });
  }
  const gone = Object.keys(NET.peers).filter(id => !peers[id]);
  NET.peers = peers;
  const wasHost = NET.hostId === myId();
  NET.hostId = host;
  NET.ready = NET.settled;
  if (!NET.ready) return;
  // 방장이 됐거나, 나간 사람이 있으면: 주인 없는 몹을 내가 맡음
  if (host === myId() && (!wasHost || gone.length)) for (const m of G.monsters) if (m.mirror && (!peers[m.owner])) adopt(m);
}

// ---------- 메시지 ----------
function onMsg(m) {
  const f = m.f;
  if (m.t === 'p') {
    const pe = NET.peers[f]; if (!pe) return;
    if (pe.x == null) { pe.rx = m.x; pe.ry = m.y; }
    Object.assign(pe, { x: m.x, y: m.y, a: m.a, hp: m.h, mh: m.H, dead: !!m.d, w: m.w, lv: m.l, sw: m.s, pv: !!m.v, t: G.time });
  } else if (m.t === 'm') {
    for (const s of m.l || []) hooks.mirror && hooks.mirror(s, f);
  } else if (m.t === 'h') {
    const mo = G.monsters.find(x => x.id === m.i);
    if (mo && !mo.mirror && hooks.hitIn) hooks.hitIn(mo, +m.d || 0, f);
  } else if (m.t === 'k') {
    const mo = G.monsters.find(x => x.id === m.i);
    if (mo && hooks.killIn) { mo.contrib = m.c || {}; mo.maxHp = m.H || mo.maxHp; hooks.killIn(mo); }
  } else if (m.t === 'v') { if (m.to === myId() && hooks.pvpIn) hooks.pvpIn(f, m.m, m.l);
  } else if (m.t === 'vk') { if (m.to === myId() && hooks.pvpKill) hooks.pvpKill(f);
  } else if (m.t === 'o') {
    if (m.to !== myId()) { const mo = G.monsters.find(x => x.id === m.i); if (mo) { mo.owner = m.to; mo.seen = G.time; } return; }
    hooks.mirror && hooks.mirror(m.s, f, true);
  }
}

// 몹 한 마리를 짧게 적기
export function snap(m) {
  const o = { i: m.id, k: m.key, l: m.lv, x: +m.x.toFixed(2), y: +m.y.toFixed(2), h: Math.ceil(m.hp), H: m.maxHp, s: srcRef(m), st: m.state, a: G.player.area };
  if (m.boss || m.contribAll) o.c = m.contrib;
  if (m.enraged) o.e = 1;
  if (m.phase2) o.p2 = 1;
  if (m.room && !m.src?.raid) o.rm = m.room;
  return o;
}
export function handOff(m, to) {
  send('o', { i: m.id, to, s: { ...snap(m), c: m.contrib } });
  m.mirror = true; m.owner = to; m.seen = G.time;
}
function adopt(m) { m.mirror = false; m.owner = myId(); if (hooks.calm) hooks.calm(m); }

export function netHit(m, dmg) { send('h', { i: m.id, d: Math.round(dmg) }); }
export function netKilled(m) { send('k', { i: m.id, c: m.contrib, H: m.maxHp }); }

// ---------- 매 순간 ----------
let tP = 0, tM = 0, tO = 0;
export function netTick(dt) {
  const p = G.player;
  if (!ON.user || !p) { if (NET.ch) leave(); return; }
  if (NET.area !== p.area) { leave(); join(p.area); }
  if (!othersHere()) return; // 혼자면 아무것도 안 보냄
  if ((tP -= dt) <= 0) {
    tP = SEND_P;
    const w = p.equip.weapon;
    send('p', { x: +p.x.toFixed(2), y: +p.y.toFixed(2), a: +p.aim.toFixed(2), h: Math.ceil(p.hp), H: p.maxHp, d: p.dead ? 1 : 0, w: [w.tier, w.plus || 0], l: p.lv, s: p.swingN || 0, v: hooks.pvpFlag ? hooks.pvpFlag() : 0 });
  }
  if ((tM -= dt) <= 0) {
    tM = SEND_M;
    const here = (m) => G.map.zoneAt(m.x, m.y) === p.area || (m.room && p.x >= m.room.x0 && p.x <= m.room.x1 + 1 && p.y >= m.room.y0 && p.y <= m.room.y1 + 1);
    const l = G.monsters.filter(m => m.shared && !m.mirror && !m.dead && here(m)).map(snap);
    if (l.length) send('m', { l });
  }
  if ((tO -= dt) <= 0) {
    tO = 0.5;
    // 소식이 끊긴 몹: 방장이거나 내 가까이 있으면 내가 맡고(안 사라지게), 멀면 치움
    for (const m of G.monsters.slice()) {
      if (!m.mirror || G.time - (m.seen || 0) < LOST) continue;
      const nearMe = Math.hypot(m.x - p.x, m.y - p.y) < 25 || (m.room && p.x >= m.room.x0 - 1 && p.x <= m.room.x1 + 2 && p.y >= m.room.y0 - 1 && p.y <= m.room.y1 + 2);
      if (NET.hostId === myId() || nearMe) adopt(m); else G.monsters.splice(G.monsters.indexOf(m), 1);
    }
  }
  // 다른 사람 위치를 부드럽게
  for (const pe of Object.values(NET.peers)) if (pe.x != null) {
    const k = Math.min(1, dt * 10);
    if (Math.hypot(pe.x - pe.rx, pe.y - pe.ry) > 6) { pe.rx = pe.x; pe.ry = pe.y; }
    pe.rx += (pe.x - pe.rx) * k; pe.ry += (pe.y - pe.ry) * k;
  }
}

// 몹이 노릴 사람 고르기: 지금 노리는 사람이 계속 가능하면 그대로, 아니면 가까운 사람
export function peersNear(x, y, inRoom, room, reach) {
  const out = [];
  for (const [id, pe] of Object.entries(NET.peers)) {
    if (pe.x == null || pe.dead) continue;
    const d = Math.hypot(pe.x - x, pe.y - y);
    const ok = inRoom ? (pe.x >= room.x0 - 0.3 && pe.x <= room.x1 + 1.3 && pe.y >= room.y0 - 0.3 && pe.y <= room.y1 + 1.3) : d < reach;
    if (ok) out.push({ id, d });
  }
  return out.sort((a, b) => a.d - b.d);
}
