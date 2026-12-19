// 주인공: 레벨업, 스탯, 장비 능력치 합치기, 물약·기술서 사용
import {
  PLAYER_BASE, STAT_PCT, STAT_BONUS_EVERY, STAT_BONUS_PCT, COMBAT, CONSUMABLES, POTION_ORDER, SKILLS, ACC_SLOTS, expToNext, hasRelic, RELIC_SLOTS,
} from './data.js';
import { makeWeapon, itemStats, itemName } from './loot.js';
import { G } from './state.js';
import { notify, addText, burst, askConfirm } from './fx.js';
import { MANA_CORE, coreNeed } from './data.js';
import { AREAS } from './maps.js';

// 마나 쓰기: 2세계에서 쓴 마나가 2,000이 되면 마나 코어가 생김
export function useMp(p, n) {
  p.mp -= n;
  if (p.core || n <= 0 || !G.map) return;
  const A = AREAS[G.map.zoneAt(p.x, p.y)];
  if (!A || A.world !== 2) return;
  p.coreMp = (p.coreMp || 0) + n;
  if (p.coreMp >= MANA_CORE.makeMp) {
    p.core = { lv: 0, exp: 0 };
    notify('💠 마나 코어가 생겼어요! 스탯 창(C)의 「마나 코어」에서 재료를 넣어 키울 수 있어요', '#6ad0ff');
    burst(p.x, p.y - 0.5, '#6ad0ff', 30);
  }
}
// 마나 코어 채광 효과 (영상 속 53레벨: 곡괭이 채광 데미지 765%, 채광 행운 265%)
//  행운은 레벨당 5%로 딱 맞음. 데미지는 레벨당 15%(2레벨부터)로 두면 53레벨에 765%가 됨 — 다른 레벨 숫자는 영상에 없음
export function mineDmg(p) { return p.core ? Math.max(0, p.core.lv - 2) * 0.15 : 0; }
export function mineLuck(p) { return p.core ? p.core.lv * 0.05 : 0; }
// 마나 코어에 재료 넣기
export function feedCore(p, mat, cnt) {
  const row = MANA_CORE.feed.find(f => f[0] === mat);
  if (!p.core || !row) return 0;
  cnt = Math.min(cnt, p.mats[mat] || 0);
  if (cnt <= 0) return 0;
  p.mats[mat] -= cnt; if (!p.mats[mat]) delete p.mats[mat];
  p.core.exp += row[1] * cnt;
  let up = 0;
  while (p.core.exp >= coreNeed(p.core.lv)) { p.core.exp -= coreNeed(p.core.lv); p.core.lv++; p.points += MANA_CORE.points; up++; }
  if (up) { recalc(p); notify(`💠 마나 코어 ${p.core.lv} 레벨! 스탯 포인트 +${up * MANA_CORE.points}`, '#6ad0ff'); }
  return cnt;
}

export function newPlayer() {
  const p = {
    lv: 1, exp: 0, points: 0,
    stats: { atk: 0, def: 0, mp: 0, hp: 0 },
    equip: { weapon: makeWeapon(0, 50) },
    acc: [null, null, null],   // 장신구 3칸
    spawn: null,               // 스폰 설정한 자리 {area, x, y}
    bag: [],
    items: { hpS: 5, hpM: 0, hpL: 0, mpS: 3, mpM: 0, mpL: 0, protect: 0, soup: 0 },
    relics: [],                // 만든 유물 이름
    relicOn: Array(RELIC_SLOTS).fill(null), // 끼운 유물 3칸
    tpMark: null,              // 텔레포트 기록서로 기록한 자리
    mpStore: 0,                // 마나 스토리지에 모인 마나
    mats: {},
    kills: {},
    skills: {},
    slots: [null, null, null],   // 기술 칸 3개 (액티브·패시브 합쳐서) E·R·T
    skillUse: {},
    books: {},
    tradeBag: {},
    core: null,                // 마나 코어 {lv, exp} (2세계에서 마나 2,000 쓰면 생김)
    coreMp: 0,                 // 마나 코어가 생기기 전까지 2세계에서 쓴 마나
    tokens: 0,                 // 보스 러시 토큰
    world2Open: false,         // 2세계 가는 길 열림
    tradeChange: 0,             // 팔 때 남은 강방 끝수
    giftT: 0,                  // 15분 보상까지 쌓인 시간(초)              // 거래소에서 산 2세계 물건 {이름: 개수}                 // 가진 스킬북 {기술 이름: 개수}
    sk: { regenMp: 0, hardDmg: 0, lightMp: 0, lowMpT: 0, smashKills: 0, lavaKills: 0, sitMp: 0, angryGob: 0 },
    starter: null,
    craft: null,
    gold: 50,
    area: 'village', x: 22.5, y: 19,
  };
  initRuntime(p);
  recalc(p);
  p.hp = p.maxHp; p.mp = p.maxMp;
  return p;
}

// 저장하지 않는 값들 (쿨타임 등)
export function initRuntime(p) {
  Object.assign(p, {
    r: 0.3, atkCd: 0, dashCd: 0, potCd: 0, skillCd: {}, invuln: 0, guard: 0,
    dash: null, combo: null, aura: null, channel: null, burnT: 0, burnTick: 0, frostT: 0, spdMul: 1, lastDash: -9, passT: 1,
    dead: false, face: 1, aim: 0, swing: null,
    hurt: 0, walkT: 0, moving: false,
  });
}

export function recalc(p) {
  const s = p.stats;
  let atk = PLAYER_BASE.atk, def = PLAYER_BASE.def, hp = PLAYER_BASE.hp;
  const mp = PLAYER_BASE.mp;
  atk += itemStats(p.equip.weapon).atk;
  for (const a of p.acc || []) if (a) { const st = itemStats(a); hp += st.hp; def += st.def; }
  // 퍼센트 적용 전 값 (스탯 창에 보여 주기용)
  p.base = { atk: Math.round(atk), def: Math.round(def * 10) / 10, hp: Math.round(hp), mp };
  const has = (id) => p.slots && p.slots.includes(id);
  const extra = { atk: 0, def: has('초경질') ? 60 : 0, mp: 0, hp: 0 }; // 초경질: 방어력 스탯 +60
  // 유물 (영상): 방탄복 방어력 스탯 +25 · 강철 톱니바퀴 모든 스탯 +10 · 프로스티아 마나 스탯 +50
  if (hasRelic(p, '방탄복')) extra.def += 25;
  if (hasRelic(p, '강철 톱니바퀴')) for (const k in extra) extra[k] += 10;
  if (hasRelic(p, '프로스티아')) extra.mp += 50;
  const cm = 1 + (p.core && !p.coreSuppressed ? p.core.lv * (MANA_CORE.statMul + (hasRelic(p, '빙관') ? 0.05 : 0)) : 0); // 빙관: 레벨당 +0.05배 더 // 마나 코어: 레벨당 모든 스탯 +0.25배 (칼드라크·수호자 방에선 억제)
  p.coreMul = cm;
  const eff = { mp: hasRelic(p, '보조 코어') ? 5 : 1 }; // 보조 코어: 마나 스탯 효율 5배
  // 50포인트마다 최종 능력치에 +10% (사용자: 다 계산한 뒤 마지막에 덧붙음. 유물·기술로 붙는 스탯 포인트도 셈)
  p.statBonus = {};
  for (const key in extra) p.statBonus[key] = Math.pow(1 + STAT_BONUS_PCT, Math.floor((s[key] + extra[key]) / STAT_BONUS_EVERY)); // 사용자: 50마다 1.1을 계속 곱함 (1.1 → 1.21 → 1.331)
  const k = (key) => (1 + (s[key] + extra[key]) * STAT_PCT * cm * (eff[key] || 1)) * p.statBonus[key];
  p.atk = Math.round(atk * k('atk'));
  p.def = Math.round(def * k('def') * (has('경질화') ? 1.15 : 1) * 10) / 10;
  p.maxHp = Math.round(hp * k('hp'));
  p.maxMp = Math.round(mp * k('mp'));
  p.hpRegen = p.maxHp * PLAYER_BASE.hpRegen;
  p.mpRegen = p.maxMp * PLAYER_BASE.mpRegen * (hasRelic(p, '마력의 눈') ? 2 : 1); // 마력의 눈: 마나 재생 속도 2배
  p.crit = COMBAT.critChance;
  if (p.hp != null) p.hp = Math.min(p.hp, p.maxHp);
  if (p.mp != null) p.mp = Math.min(p.mp, p.maxMp);
}

export function gainExp(n) {
  const p = G.player;
  if (p.lv >= PLAYER_BASE.maxLevel) return;
  p.exp += n;
  let up = false;
  while (p.lv < PLAYER_BASE.maxLevel && p.exp >= expToNext(p.lv)) {
    p.exp = Math.round((p.exp - expToNext(p.lv)) * 100) / 100;
    p.lv++;
    p.points += PLAYER_BASE.pointsPerLevel;
    up = true;
  }
  if (p.lv >= PLAYER_BASE.maxLevel) p.exp = 0;
  if (up) {
    recalc(p);
    p.hp = p.maxHp; p.mp = p.maxMp;
    addText(p.x, p.y - 1.2, 'LEVEL UP!', '#ffe14a', true);
    burst(p.x, p.y - 0.5, '#ffe14a', 24);
    notify(`레벨 업! Lv ${p.lv} — 스탯 포인트를 찍어 주세요 (C)`, '#ffe14a');
  }
}

export function addStat(key) {
  const p = G.player;
  if (p.points <= 0) return;
  p.stats[key]++; p.points--;
  const hpBefore = p.maxHp, mpBefore = p.maxMp;
  recalc(p);
  p.hp += Math.max(0, p.maxHp - hpBefore);
  p.mp += Math.max(0, p.maxMp - mpBefore);
}

export function equipFromBag(i) {
  const p = G.player;
  const it = p.bag[i];
  if (!it) return;
  if (it.kind === 'acc') {
    const k = p.acc.indexOf(null);
    if (k < 0) { notify(`장신구는 ${ACC_SLOTS}개까지만 낄 수 있어요 — 낀 것을 눌러 먼저 빼세요`, '#ff7a7a'); return; }
    p.acc[k] = it; p.bag.splice(i, 1);
    const hp0 = p.maxHp; recalc(p); p.hp += Math.max(0, p.maxHp - hp0);
    notify(`${itemName(it)} 착용`);
    return;
  }
  const old = p.equip[it.kind];
  p.equip[it.kind] = it;
  if (old) p.bag[i] = old; else p.bag.splice(i, 1);
  recalc(p);
  notify(`${itemName(it)} 장착`);
}

export function unequipAcc(k) {
  const p = G.player;
  const it = p.acc[k];
  if (!it) return;
  p.acc[k] = null; p.bag.push(it);
  recalc(p);
  notify(`${itemName(it)} 뺌`);
}

// 기술 끼우기: 액티브·패시브 합쳐서 E·R·T 3칸
export function setSlot(i, id) {
  const p = G.player;
  const list = p.slots;
  for (let k = 0; k < list.length; k++) if (list[k] === id) list[k] = null;
  list[i] = id;
  recalc(p);
}
export function clearSlot(type, i) {
  const p = G.player;
  p.slots[i] = null;
  recalc(p);
}

export function useConsumable(key) {
  const p = G.player;
  if (p.dead) return;
  if (key !== 'hp' && key !== 'mp' && !p.items[key]) { notify(`${CONSUMABLES[key].name}이(가) 없어요`, '#ff7a7a'); return; }
  if (key === 'hp' || key === 'mp') {
    if (p.potCd > 0) return;
    const id = POTION_ORDER[key].find(k => p.items[k] > 0);
    const nm = key === 'hp' ? '체력 포션' : '마나 포션';
    if (!id) { notify(`${nm}이 없어요 — 대장장이 조합에서 만들어요`, '#ff7a7a'); return; }
    if (key === 'hp' ? p.hp >= p.maxHp : p.mp >= p.maxMp) { notify(key === 'hp' ? '체력이 이미 가득해요' : '마나가 이미 가득해요'); return; }
    p.potCd = COMBAT.potionCooldown;
    p.items[id]--;
    if (key === 'hp') {
      const v = Math.max(1, Math.round(p.maxHp * CONSUMABLES[id].heal));
      p.hp = Math.min(p.maxHp, p.hp + v);
      addText(p.x, p.y - 1, '+' + v, '#5fe35f');
    } else {
      const v = Math.max(1, Math.round(p.maxMp * CONSUMABLES[id].heal));
      p.mp = Math.min(p.maxMp, p.mp + v);
      addText(p.x, p.y - 1, '+' + v, '#5fb0ff');
    }
  } else if (key === 'soup') {
    const n = Object.values(p.stats).reduce((a, b) => a + b, 0);
    if (!n) { notify('돌려받을 스탯 포인트가 없어요'); return; }
    askConfirm(`망각의 스프를 먹을까요? 찍은 스탯 포인트 ${n}개를 모두 돌려받아요.`).then(ok => {
      if (!ok || !p.items.soup) return;
      p.items.soup--;
      p.points += n;
      p.stats = { atk: 0, def: 0, mp: 0, hp: 0 };
      recalc(p);
      notify(`스탯 포인트 ${n}개를 돌려받았어요 (C)`, '#ffe14a');
    });

  }
}
