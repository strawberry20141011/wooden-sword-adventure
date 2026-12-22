// 저장·불러오기 (브라우저 안에 저장)
import { G } from './state.js';
import { initRuntime, recalc } from './player.js';
import { OLD_WEAPON_MAP, qualityMul, SKILLS } from './data.js';
import { ON, cloudLoad, cloudSave } from './online.js';

const BASE_KEY = 'rpg-save-v1';
// 로그인하면 계정마다 따로 저장 (이 컴퓨터 + 서버)
const keyOf = () => ON.user ? BASE_KEY + ':' + ON.user.id : BASE_KEY;
const VERSION = 5; // 5: 사냥터가 하나로 이어진 큰 세계, 2: 위키 검 20개·재료·기술 42개, 3: 보호구·강화석·물약·귀환서 삭제, 사냥터 나눔, 4: 장신구·스폰 자리, 사냥터 연결 새로
const KEEP = ['lv', 'exp', 'points', 'stats', 'equip', 'bag', 'items', 'mats', 'kills', 'skills', 'slots',
  'skillUse', 'books', 'tradeBag', 'tradeChange', 'tokens', 'world2Open', 'core', 'coreMp', 'giftT', 'sk', 'starter', 'craft', 'gold', 'area', 'x', 'y', 'hp', 'mp', 'acc', 'spawn', 'relics', 'relicOn', 'tpMark', 'mpStore', 'itemSlots', 'ownerGrant1', 'ownerGrant2'];

export function hasSave() {
  try { return !!localStorage.getItem(keyOf()); } catch { return false; }
}

export function save() {
  const p = G.player;
  if (!p || p.dead) return;
  const data = { v: VERSION, player: {}, flags: G.flags, bossTimers: G.bossTimers, at: Date.now() };
  for (const k of KEEP) data.player[k] = p[k];
  try { localStorage.setItem(keyOf(), JSON.stringify(data)); } catch { /* 저장 공간 문제는 무시 */ }
  cloudSave(data);
}

export function load() {
  try {
    const raw = localStorage.getItem(keyOf());
    if (!raw) return null;
    const data = JSON.parse(raw);
    const p = {};
    for (const k of KEEP) p[k] = data.player[k];
    if ((data.v || 1) < 2) {
      // 예전 검 7개 → 가까운 새 검 (품질·강화는 그대로)
      const fix = (it) => { if (it && it.kind === 'weapon') it.tier = OLD_WEAPON_MAP[it.tier] ?? 0; };
      fix(p.equip.weapon);
      (p.bag || []).forEach(fix);
      // 예전 기술·기술서는 없어지고, 기초 기술을 새로 골라요
      p.skills = {}; p.slots = [null, null, null];
    }
    if ((data.v || 1) < 3) {
      // 보호구 → 판매가만큼 골드, 강화석 → 개당 15G, 물약 → 포션(소), 귀환서 삭제
      let gold = 0;
      const armorGold = (it) => Math.max(1, Math.round((it.tier + 1) * (it.tier + 1) * 8 * qualityMul(it.q) * (1 + 0.3 * it.plus)));
      for (const s of ['helm', 'armor', 'boots']) if (p.equip[s]) gold += armorGold(p.equip[s]);
      p.equip = { weapon: p.equip.weapon };
      p.bag = (p.bag || []).filter(it => { if (it.kind === 'weapon') return true; gold += armorGold(it); return false; });
      const it = p.items || {};
      gold += (it.stone || 0) * 15;
      p.items = { hpS: it.hpPot || 0, mpS: it.mpPot || 0, protect: it.protect || 0, soup: it.soup || 0 };
      p.gold = (p.gold || 0) + gold;
      p.convertGold = gold;
    }
    if ((data.v || 1) < 4) {
      // 사냥터 연결이 바뀌어서, 마을이 아니면 그 사냥터 입구에서 시작
      if (p.area && p.area !== 'village') { p.x = null; p.y = null; }
      if (/^gate\d$/.test(p.area)) p.area = 'castle';
    }
    if ((data.v || 1) < 5) {
      // 큰 세계로 바뀌어서 자리를 새로: 그 사냥터 시작 자리에서, 스폰 자리는 같은 사냥터의 새 자리로
      p.x = null; p.y = null;
      if (p.area === 'pond' || !p.area) p.area = 'village';
      p.spawn = null;
      p.fixSpawn = data.player.spawn && data.player.spawn.area;
    }
    p.acc = Array.isArray(p.acc) ? p.acc : [null, null, null];
    while (p.acc.length < 3) p.acc.push(null);
    p.spawn = p.spawn || null;
    p.items = Object.assign({ hpS: 0, hpM: 0, hpL: 0, mpS: 0, mpM: 0, mpL: 0, protect: 0, soup: 0 }, p.items);
    p.mats = p.mats || {}; p.kills = p.kills || {}; p.skills = p.skills || {};
    p.slots = p.slots || [null, null, null];
    // 예전 패시브 2칸 → 3칸에 합치기 (자리가 없으면 빼 둠, 배운 건 그대로)
    for (const id of p.pslots || []) if (id && !p.slots.includes(id)) { const i = p.slots.indexOf(null); if (i >= 0) p.slots[i] = id; }
    delete p.pslots;
    // 각성하면 원래 기술은 덮어써짐
    for (const id of Object.keys(p.skills)) { const b = SKILLS[id]?.from; if (b && p.skills[b]) { delete p.skills[b]; const at = p.slots.indexOf(b), has = p.slots.includes(id); p.slots = p.slots.map(s => s === b ? null : s); if (!has && at >= 0) p.slots[at] = id; } } // 예: 뇌제 → 스트라이크 (예전엔 뇌제가 안 없어졌음)
    p.slots = p.slots.map(s => (s && p.skills[s] && SKILLS[s]) ? s : null);
    p.skillUse = p.skillUse || {};
    p.tradeBag = p.tradeBag || {};
    p.giftT = p.giftT || 0;
    p.tradeChange = p.tradeChange || 0;
    p.tokens = p.tokens || 0;
    p.books = p.books || {};
    p.sk = Object.assign({ regenMp: 0, hardDmg: 0, lightMp: 0, lowMpT: 0, smashKills: 0, lavaKills: 0, sitMp: 0, angryGob: 0 }, p.sk);
    p.starter = p.starter || null; p.craft = p.craft || null;
    p.relics = p.relics || []; p.relicOn = p.relicOn || [null, null, null]; p.tpMark = p.tpMark || null; p.mpStore = p.mpStore || 0;
    initRuntime(p);
    recalc(p);
    return { player: p, flags: data.flags || {}, bossTimers: data.bossTimers || {} };
  } catch (e) {
    console.warn('저장 파일을 읽지 못했어요', e);
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(keyOf()); } catch { /* 무시 */ }
  if (ON.user) ON.sb.from('saves').delete().eq('user_id', ON.user.id).then(() => {});
}

// 로그인한 뒤: 서버 저장과 이 컴퓨터 저장 중 더 최근 것을 씀
// 게임 주인은 처음 로그인할 때 로그인 없이 하던 저장을 계정으로 옮겨 줌
export async function syncSave() {
  if (!ON.user) return;
  const k = keyOf();
  let local = null;
  try { local = JSON.parse(localStorage.getItem(k) || 'null'); } catch { local = null; }
  const cloud = await cloudLoad();
  if (!cloud && !local && ON.owner) {
    try {
      const old = localStorage.getItem(BASE_KEY);
      if (old) { localStorage.setItem(k, old); cloudSave(JSON.parse(old)); }
    } catch { /* 무시 */ }
    return;
  }
  if (cloud && (!local || (cloud.at || 0) > (local.at || 0))) localStorage.setItem(k, JSON.stringify(cloud));
  else if (local && (!cloud || (local.at || 0) > (cloud.at || 0))) cloudSave(local);
}
