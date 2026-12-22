// 루나아크: 조합소 물건 효과(텔레포트·마나 스토리지·간이 공간 텔레포터·황금 망각의 스프)와 유물
import { G } from './state.js';
import { CRAFTS2, CONSUMABLES, RELICS, RELIC_SLOTS, MATERIALS, hasRelic } from './data.js';
import { AREAS } from './maps.js';
import { warpTo, goArea } from './world.js';
import { recalc, useMp } from './player.js';
import { notify, burst, askConfirm } from './fx.js';
import { learn } from './skills.js';

export { hasRelic };

// 텔레포트 기록서로 기록할 수 없는 곳 (위키: 기록서+ 로만 됨)
const NO_RECORD = ['atlGate1', 'atlGate2', 'atlGate3', 'oblivion', 'silence', 'throne', 'palace', 'silentParadise']; // 수장의 궁전·정적의 낙원: 문을 건너뛰지 못하게
const zone = () => G.map.zoneAt(G.player.x, G.player.y);
const inWorld2 = () => AREAS[zone()]?.world === 2;

// 조합소 하나 만들 수 있는지 (골드·재료·아이템)
export function canCraft2(c) {
  const p = G.player;
  if (p.gold < c.gold) return false;
  for (const [k, n] of Object.entries(c.mats)) if ((p.mats[k] || 0) < n) return false;
  for (const [k, n] of Object.entries(c.items || {})) if ((p.items[k] || 0) < n) return false;
  return true;
}
export function craft2(i) {
  const p = G.player, c = CRAFTS2[i];
  if (!c || !canCraft2(c)) return false;
  p.gold -= c.gold;
  for (const [k, n] of Object.entries(c.mats)) { p.mats[k] -= n; if (!p.mats[k]) delete p.mats[k]; }
  for (const [k, n] of Object.entries(c.items || {})) p.items[k] -= n;
  if (c.item) p.items[c.item] = (p.items[c.item] || 0) + 1;
  else p.mats[c.out] = (p.mats[c.out] || 0) + 1;
  return true;
}

// 가방 아이템 칸의 「쓰기」
export function useLunaItem(key) {
  const p = G.player;
  if (!p.items[key] || p.dead) return;
  if (key === 'tpBook' || key === 'tpBookPlus') {
    if (AREAS[zone()]?.instance) { notify('레이드 방은 기록할 수 없어요', '#ff9a9a'); return; }
    if (key === 'tpBook' && !p.items.tpBookPlus && NO_RECORD.includes(zone())) { notify('여기는 텔레포트 기록서로 기록할 수 없어요 (텔레포트 기록서+ 필요)', '#ff9a9a'); return; }
    p.tpMark = { x: p.x, y: p.y, area: zone() };
    burst(p.x, p.y - 0.5, '#9fd0ff', 16);
    notify(`📒 텔레포트 위치를 기록했어요 — ${AREAS[zone()]?.name || ''}`, '#9fd0ff');
  } else if (key === 'tp') {
    if (!p.tpMark) { notify('먼저 텔레포트 기록서로 위치를 기록하세요', '#ff9a9a'); return; }
    const left = (p.tpReady || 0) - G.time;
    if (left > 0) { notify(`텔레포트 대기 ${Math.ceil(left)}초`, '#ff9a9a'); return; }
    if (p.mp < 50) { notify('마나가 50 있어야 해요', '#5fb0ff'); return; }
    useMp(p, 50);
    p.tpReady = G.time + 60;
    burst(p.x, p.y - 0.5, '#9fd0ff', 16);
    warpTo(p.tpMark.x, p.tpMark.y);
    notify(`🌀 기록한 자리로 텔레포트 — ${AREAS[p.tpMark.area]?.name || ''}`, '#9fd0ff');
  } else if (key === 'spaceTp') {
    if (!p.world2Open) { notify('아직 2세계 가는 길이 열리지 않았어요', '#ff9a9a'); return; }
    const to2 = !inWorld2();
    goArea(to2 ? 'lunaHall' : 'portal1');
    notify(to2 ? '🌌 2차원 루나아크 회관으로 텔레포트' : '🌌 1차원 고대 사막으로 텔레포트', '#c48aff');
  } else if (key === 'goldSoup') {
    const n = Object.values(p.stats).reduce((a, b) => a + b, 0);
    if (!n) { notify('돌려받을 스탯 포인트가 없어요'); return; }
    askConfirm(`황금 망각의 스프를 먹을까요? 찍은 스탯 포인트 ${n}개를 모두 돌려받아요. (스프는 없어지지 않아요)`).then(ok => {
      if (!ok) return;
      p.points += n;
      p.stats = { atk: 0, def: 0, mp: 0, hp: 0 };
      recalc(p);
      notify(`스탯 포인트 ${n}개를 돌려받았어요 (C)`, '#ffe14a');
    });
  }
}

// ---------- 아이템 칸 1·2·3 (칸마다 하나씩 골라 끼움) ----------
export const SLOT_ITEMS = {
  hp:      { name: '체력 포션', icon: '❤️' },
  mp:      { name: '마나 포션', icon: '💧' },
  tp:      { name: '텔레포터', icon: '🌀', need: ['tp'] },
  tpBook:  { name: '텔레포트 기록서', icon: '📒', need: ['tpBook', 'tpBookPlus'] },
  mpStore: { name: '마나 저장고', icon: '🔋', need: ['mpStore', 'mpStorePlus'] },
};
export const hasSlotItem = (k, p = G.player) => !SLOT_ITEMS[k]?.need || SLOT_ITEMS[k].need.some(n => p.items[n] > 0);
export function itemSlots(p = G.player) {
  if (!Array.isArray(p.itemSlots)) p.itemSlots = ['hp', 'mp', p.items.tp ? 'tp' : null];
  while (p.itemSlots.length < 3) p.itemSlots.push(null);
  return p.itemSlots;
}
// 칸 i에 k를 끼움 (다른 칸에 같은 것이 있으면 거기서 뺌) · k = null 이면 비움
export function setItemSlot(i, k) {
  const s = itemSlots();
  if (k && (!SLOT_ITEMS[k] || !hasSlotItem(k))) return;
  for (let j = 0; j < s.length; j++) if (k && s[j] === k) s[j] = null;
  s[i] = k || null;
}
const slotOn = (k) => itemSlots().includes(k);
export function useSlotItem(i) {
  const p = G.player, k = itemSlots()[i];
  if (!k || p.dead) return;
  if (k === 'hp' || k === 'mp') { G.hooks.usePotion(k); return; }
  if (!hasSlotItem(k)) { notify(`${SLOT_ITEMS[k].name}이(가) 없어요`, '#ff9a9a'); return; }
  if (k === 'tp') useLunaItem('tp');
  else if (k === 'tpBook') useLunaItem(p.items.tpBookPlus ? 'tpBookPlus' : 'tpBook');
  else if (k === 'mpStore') { // 저장한 마나를 바로 꺼내 채움
    const v = Math.min(p.mpStore || 0, p.maxMp - p.mp);
    if (v <= 0) { notify(p.mp >= p.maxMp ? '마나가 이미 가득해요' : '마나 저장고가 비어 있어요', '#9fd0ff'); return; }
    p.mp += v; p.mpStore -= v;
    notify(`🔋 저장한 마나 ${Math.floor(v).toLocaleString()} 을(를) 꺼냈어요`, '#9fd0ff');
  }
}

// 회월핵 쓰기 (위키: 흡풍월참이 있는 상태에서 회월핵 → 회천월극)
export function useHoewol() {
  const p = G.player;
  if (!(p.mats['회월핵'] > 0)) return;
  if (!p.skills['흡풍월참']) { notify('흡풍월참이 있어야 회월핵을 쓸 수 있어요', '#ff9a9a'); return; }
  p.mats['회월핵']--; if (!p.mats['회월핵']) delete p.mats['회월핵'];
  burst(p.x, p.y - 0.5, '#bfe0ff', 20);
  learn('회천월극', '흡풍월참을 끼고 회월핵 사용');
}

// 마나 스토리지: 마나가 가득하면 넘치는 재생량을 저장, 모자라면 꺼내서 채움 (1초마다)
let storeT = 1;
export function updateLuna(dt) {
  const p = G.player;
  const cap = p.items.mpStorePlus ? 5e7 : p.items.mpStore ? 5e4 : 0;
  if (!cap || p.dead || !slotOn('mpStore')) return; // 마나 저장고는 아이템 칸에 끼워야 저장·꺼냄
  storeT -= dt;
  if (storeT > 0) return;
  storeT = 1;
  p.mpStore = Math.min(cap, p.mpStore || 0);
  if (p.mp >= p.maxMp) p.mpStore = Math.min(cap, p.mpStore + p.mpRegen);
  else if (p.mpStore > 0) { const v = Math.min(p.mpStore, p.maxMp - p.mp); p.mp += v; p.mpStore -= v; }
}

// ---------- 유물 ----------
export function canMakeRelic(r) {
  const p = G.player;
  return Object.entries(r.mats).every(([k, n]) => (p.mats[k] || 0) >= n);
}
export function makeRelic(i) {
  const p = G.player, r = RELICS[i];
  if (!r || (p.relics || []).includes(r.name) || !canMakeRelic(r)) return false;
  for (const [k, n] of Object.entries(r.mats)) { p.mats[k] -= n; if (!p.mats[k]) delete p.mats[k]; }
  (p.relics = p.relics || []).push(r.name);
  const free = (p.relicOn = p.relicOn || Array(RELIC_SLOTS).fill(null)).indexOf(null);
  if (free >= 0) p.relicOn[free] = r.name;
  recalc(p);
  notify(`${r.icon} 유물 「${r.name}」을(를) 만들었어요!${free >= 0 ? ` (${free + 1}번 칸에 끼움)` : ''}`, '#ffd24a');
  if (G.hooks.bigLoot) G.hooks.bigLoot(`${r.icon} ${r.name}`, '#ffd24a');
  return true;
}
export function setRelic(slot, name) {
  const p = G.player;
  p.relicOn = p.relicOn || Array(RELIC_SLOTS).fill(null);
  for (let k = 0; k < p.relicOn.length; k++) if (p.relicOn[k] === name) p.relicOn[k] = null;
  p.relicOn[slot] = name;
  recalc(p);
}
export function clearRelic(slot) { const p = G.player; if (p.relicOn) p.relicOn[slot] = null; recalc(p); }

// 판매 골드 배율 (나비 넥타이)
export const sellMul = () => (hasRelic(G.player, '나비 넥타이') ? 1.1 : 1);
export { CRAFTS2, RELICS, CONSUMABLES, MATERIALS };
