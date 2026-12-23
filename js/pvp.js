// PvP: 나도 켜고 상대도 켰을 때만 서로 때릴 수 있어요 (기본은 꺼짐, P 키나 ⚔️ 버튼으로 켜고 끔)
// - 마을(루나마을·루나아크·루나아크 회관)과 레이드 중에는 안 싸워짐
// - 피해 = 맞는 사람 최대 체력의 5% × (공격 세기: 평타 1, 기술은 기술 배율, 최대 8) × (레벨 차이 0.5~2배)
//   → 평타는 약 20대, 센 기술은 3~4대에 쓰러짐. 장비 차이가 너무 커도 한 방에 끝나지 않게
// - 쓰러져도 잃는 건 없고 보통처럼 다시 일어나요
import { G } from './state.js';
import { NET, netOn, myId, setNetHooks, netSend } from './net.js';
import { ON } from './online.js';
import { hitPlayer } from './combat.js';
import { addText, notify } from './fx.js';

const SAFE = new Set(['village', 'luna', 'lunaHall']);
const BASE = 0.05, MAXMUL = 8, GAP = 0.2, OFF_WAIT = 10;
export const pvpSafe = () => SAFE.has(G.player.area) || !!G.raid;
export const pvpActive = () => !!G.pvp && netOn() && !G.player.dead && !pvpSafe();
const lvK = (a, b) => Math.max(0.5, Math.min(2, (a || 1) / (b || 1)));
const pct = (mul, aLv, tLv) => BASE * Math.max(0.2, Math.min(MAXMUL, mul)) * lvK(aLv, tLv);

// 기술·평타가 몹처럼 겨눌 수 있게 PvP를 켠 사람을 「과녁」으로 만듦 (몹 목록에는 안 넣음)
const prox = new Map();
export function pvpTargets() {
  if (!pvpActive()) return [];
  const out = [];
  for (const [id, pe] of Object.entries(NET.peers)) {
    if (!pe.pv || pe.dead || pe.rx == null) continue;
    let t = prox.get(id);
    if (!t) { t = { pvp: true, pid: id, id: 'pvp-' + id, key: 'pvp', boss: true, r: 0.45, defn: 0, contrib: {}, lv: 1, def: { name: '', color: '#ff5a5a', size: 0.45 } }; prox.set(id, t); }
    Object.assign(t, { x: pe.rx, y: pe.ry, hp: pe.hp || 1, maxHp: pe.mh || 1, lv: pe.lv || 1, dead: false });
    t.def.name = pe.name;
    out.push(t);
  }
  return out;
}
// 공격이 닿는 대상: 몹 + PvP 과녁
export function foes() { const t = pvpTargets(); return t.length ? G.monsters.concat(t) : G.monsters; }

let lastFight = -99;
export function pvpHit(t, raw, opt = {}) {
  const p = G.player;
  if (!pvpActive() || G.time - (t.hitAt || -9) < GAP) return;
  t.hitAt = G.time; lastFight = G.time;
  const mul = raw / Math.max(1, p.atk);
  netSend('v', { to: t.pid, m: +mul.toFixed(2), l: p.lv });
  addText(t.x, t.y - 1.2, Math.max(1, Math.round(t.maxHp * pct(mul, p.lv, t.lv))), '#ff7a7a');
}
export function pvpIn(from, mul, lv) {
  const p = G.player;
  if (!pvpActive() || p.invuln > 0) return;
  const pe = NET.peers[from]; if (!pe || !pe.pv) return;
  lastFight = G.time;
  const dmg = Math.max(1, Math.round(p.maxHp * pct(+mul || 1, lv, p.lv)));
  const lethal = p.hp <= dmg; // 쓰러지면 바로 다시 일어나서(부활) 맞기 전에 봐 둠
  if (hitPlayer(dmg, { x: pe.rx ?? p.x, y: pe.ry ?? p.y }, { fixed: true, pvp: true }) && lethal) { notify(`⚔️ ${pe.name}에게 쓰러졌어요`, '#ff9a9a'); netSend('vk', { to: from }); }
}
function pvpKill(from) { const n = NET.peers[from]?.name || '?'; notify(`⚔️ ${n}을(를) 쓰러뜨렸어요!`, '#ffd24a'); }
setNetHooks({ pvpIn, pvpKill, pvpFlag: () => (G.pvp && !pvpSafe() ? 1 : 0) });

export function togglePvp() {
  if (!ON.user) { notify('PvP는 로그인해서 같은 세계에 있을 때만 할 수 있어요', '#ffb0b0'); return; }
  if (G.pvp && G.time - lastFight < OFF_WAIT) { notify(`⚔️ 싸우는 중이라 ${Math.ceil(OFF_WAIT - (G.time - lastFight))}초 뒤에 끌 수 있어요`, '#ffb0b0'); return; }
  G.pvp = !G.pvp;
  notify(G.pvp ? '⚔️ PvP 켜짐 — PvP를 켠 사람끼리 서로 때릴 수 있어요 (마을·레이드는 안전)' : '🕊️ PvP 꺼짐 — 다른 사람에게 맞지 않아요', G.pvp ? '#ff9a9a' : '#b0ffb0');
  pvpButton();
}
export function pvpButton() {
  const b = document.getElementById('btn-pvp'); if (!b) return;
  const t = G.pvp ? (pvpSafe() ? '⚔️ PvP 켜짐·안전지대 (P)' : '⚔️ PvP 켜짐 (P)') : '🕊️ PvP 꺼짐 (P)';
  if (b.textContent !== t) b.textContent = t;
  b.classList.toggle('pvp-on', !!G.pvp);
}
