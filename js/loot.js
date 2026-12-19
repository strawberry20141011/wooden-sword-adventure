// 전리품: 재료 떨어뜨리기, 장비 능력치, 이름
import {
  WEAPONS, WEAPON_TYPES, ENHANCE, CONSUMABLES, MATERIALS, ACCESSORIES, qualityColor,
} from './data.js';
import { G } from './state.js';
import { notify } from './fx.js';

export function makeWeapon(tier, q) { return { kind: 'weapon', tier, q, plus: 0 }; }
// 장신구: tier = ACCESSORIES 순서
export function makeAcc(tier, q = rollQuality()) { return { kind: 'acc', tier, q, plus: 0 }; }

// 장신구 수치 (위키 범위): 최대값 × (100 + 품질) ÷ 200
export function accStats(it) {
  const A = ACCESSORIES[it.tier], k = (100 + it.q) / 200;
  return { hp: Math.round(A.hp * k * 100) / 100, def: Math.round(A.def * k * 100) / 100 };
}

// 품질: 1 ~ 100 완전 랜덤
export function rollQuality() {
  return 1 + Math.floor(Math.random() * 100);
}

// 검 공격력 (위키 공식): 최대 공격력 × (200 + 품질) × 1.07^강화 ÷ 300
export function weaponAtk(tier, q, plus = 0) {
  return Math.round(WEAPONS[tier].max * (200 + q) * Math.pow(ENHANCE.mul, plus) / 300 * 10) / 10;
}

export function itemStats(it, plus = it.plus) {
  if (it.kind === 'acc') return accStats(it);
  return { atk: weaponAtk(it.tier, it.q, plus) };
}

export function weaponType(it) { return WEAPON_TYPES[WEAPONS[it.tier].type]; }

export function baseName(it) { return it.kind === 'acc' ? ACCESSORIES[it.tier].name : WEAPONS[it.tier].name; }
export function itemName(it) {
  return (it.plus ? `+${it.plus} ` : '') + baseName(it);
}
export function itemColor(it) { return it.kind === 'acc' ? '#ffd27a' : WEAPONS[it.tier].color; }
export const KIND_ICON = { weapon: '⚔️', acc: '💍' };
export function itemIcon(it) { return it.kind === 'acc' ? ACCESSORIES[it.tier].icon : KIND_ICON[it.kind]; }
export const CONS_ICON = { hpS: '❤️', hpM: '❤️', hpL: '❤️', mpS: '💧', mpM: '💧', mpL: '💧', protect: '🔰', soup: '🍲', tpBook: '📒', tpBookPlus: '📗', tp: '🌀', mpStore: '🔋', mpStorePlus: '🔋', spaceTp: '🌌', goldSoup: '🥘' };

export function sellPrice(it) {
  if (it.kind === 'acc') { const st = accStats(it); return Math.max(1, Math.round((ACCESSORIES[it.tier].hp + ACCESSORIES[it.tier].def * 10) * it.q / 100)); }
  return Math.max(1, Math.round(WEAPONS[it.tier].gold * 0.3 * (0.5 + it.q / 100) * (1 + 0.3 * it.plus)));
}

export function addMat(name, n) {
  const p = G.player;
  p.mats[name] = (p.mats[name] || 0) + n;
}

// 전리품을 바로 재료 칸에 넣고, 무엇이 나왔는지 띄움
function give(m, item, order) {
  addMat(item.key, item.n);
  const icon = MATERIALS[item.key].icon;
  const rare = MATERIALS[item.key].sell == null || MATERIALS[item.key].sell >= 2500;
  const color = rare ? '#c77dff' : '#ffe9b0';
  const label = dropLabel(item);
  const text = `${icon} ${label}`;
  if (G.hooks.lootPopup) G.hooks.lootPopup({ x: m.x, y: m.y, text, color, delay: order * 0.22 });
  if (rare) { notify(`${label} 획득`, color); if (G.hooks.bigLoot) G.hooks.bigLoot(text, color); }
}

// 몬스터가 죽을 때 전리품: 위키 전리품 표의 재료만
export function rollLoot(m) {
  const got = [];
  const luck = m.def.ore && G.player.core ? 1 + G.player.core.lv * 0.05 : 1; // 채광 행운: 광석의 드문 드랍만 늘어남
  for (const [key, chance, lo, hi] of m.def.drops || []) {
    if (Math.random() * 100 < (chance >= 100 ? chance : chance * luck)) got.push({ key, n: lo + Math.floor(Math.random() * (hi - lo + 1)) });
  }
  got.forEach((it, i) => give(m, it, i));
  // 장신구 (위키 「장신구」 획득처·확률)
  // 무기 (위키 「무기」 드랍 확률: 다크파이어, 천멸추)
  for (const [wname, chance] of m.def.wdrops || []) {
    if (Math.random() * 100 >= chance) continue;
    const tier = WEAPONS.findIndex(W => W.name === wname);
    if (tier < 0) continue;
    const it = makeWeapon(tier, rollQuality());
    G.player.bag.push(it);
    const text = `⚔️ ${wname} [품질 ${it.q}]`;
    if (G.hooks.lootPopup) G.hooks.lootPopup({ x: m.x, y: m.y, text, color: '#ff9aff', delay: got.length * 0.22 });
    notify(`무기 ${wname} [품질 ${it.q}] 획득! 가방(I)에서 끼세요`, '#ff9aff');
    if (G.hooks.bigLoot) G.hooks.bigLoot(text, '#ff9aff');
  }
  ACCESSORIES.forEach((A, tier) => {
    const rate = A.from === m.key ? A.rate : (A.also || []).find(([k]) => k === m.key)?.[1];
    if (rate == null || Math.random() * 100 >= rate) return;
    const it = makeAcc(tier, rollQuality());
    G.player.bag.push(it);
    const text = `${A.icon} ${A.name} [품질 ${it.q}]`;
    if (G.hooks.lootPopup) G.hooks.lootPopup({ x: m.x, y: m.y, text, color: qualityColor(it.q), delay: got.length * 0.22 });
    notify(`장신구 ${A.name} [품질 ${it.q}] 획득! 가방(I)에서 끼세요`, '#ffd27a');
    if (G.hooks.bigLoot) G.hooks.bigLoot(text, qualityColor(it.q));
  });
}

export function dropLabel(item) { return item.key + (item.n > 1 ? ` x${item.n}` : ''); }
