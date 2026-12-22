// 화면 창: 위쪽 상태, 아래 단축 칸, 가방·장비, 스탯·기술, 상점, 대장간, 대화
import {
  CONSUMABLES, POTION_ORDER, ACCESSORIES, ACC_SLOTS, SKILLS, STAT_NAMES, STAT_PCT, STAT_BONUS_EVERY, STAT_BONUS_PCT, ENHANCE, PLAYER_BASE, WEAPONS, WEAPON_TYPES, SWING_MUL,
  MATERIALS, CRAFTS, MONSTERS, STARTER_SKILLS, monsterStats, qualityColor, expToNext, SKILL_KILL_DROPS, SKILL_HIT_DROPS, COMBAT,
} from './data.js';
import { G } from './state.js';
import { askConfirm } from './fx.js';
import {
  itemStats, itemName, baseName, sellPrice, weaponAtk, makeWeapon, rollQuality, addMat, KIND_ICON, CONS_ICON, itemIcon,
} from './loot.js';
import { mountSwordView } from './swordview.js';
import { addStat, equipFromBag, unequipAcc, setSlot, clearSlot, recalc, useConsumable, feedCore } from './player.js';
import { MANA_CORE, coreNeed } from './data.js';
import { learn, useMany, knows } from './skills.js';
import { tradeHtml, tradeAct, setTradeSearch } from './trade.js';
import { marketHtml, marketAct, setMarketRedraw, inTrade, cancelTrade, updateLobbyLv } from './market.js';
import { ON } from './online.js';
import { chatOff, setChatOff } from './chat.js';
import { NET, nameOf, myId } from './net.js';
import { RUSH_ORDER, RUSH_LV, LAVA_LV, LAVA_TICKET, canEnterRush, enterRush, canEnterLava, enterLava, DESERT_LV, DESERT_KEY, canEnterDesert, enterDesert, GOBLIN_LV, GOBLIN_KEY, canEnterGoblin, enterGoblin, WINTER_LV, WINTER_TICKET, canEnterWinter, enterWinter } from './raid.js';
import { statusList } from './combat.js';
import { recLevel, AREAS } from './maps.js';
import { save } from './save.js';
import { goArea } from './world.js';
import { CRAFTS2, RELICS, RELIC_SLOTS, hasRelic } from './data.js';
import { SLOT_ITEMS, hasSlotItem, itemSlots, setItemSlot } from './luna.js';
import { useHoewol, canCraft2, craft2, useLunaItem, canMakeRelic, makeRelic, setRelic, clearRelic, sellMul } from './luna.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const GIFT_EVERY = 15 * 60; // 15분 보상 (초)
export const UI = { open: null, smithSel: null, useProtect: false, smithMsg: '', bagFilter: 'all', bagTab: 'weapon', skTab: 'slots', smithTab: 'enhance', craftSel: 1, dexSel: null, viewTier: 0 };

// 가방 칸 목록 (거르기 적용, 원래 번호 유지)
function bagCells(attr) {
  const p = G.player;
  const f = UI.bagFilter;
  let h = '';
  const kind = UI.bagTab === 'acc' ? 'acc' : 'weapon';
  p.bag.forEach((it, i) => {
    if (it.kind === kind) h += cell(it, `${attr}="${i}"`);
  });
  return h || '<div class="dim">비어 있어요</div>';
}
// 가방 탭: 검 / 장신구 / 전리품 / 아이템 — 고른 것만 보임
function bagTabs() {
  const p = G.player;
  const n = { weapon: p.bag.filter(i => i.kind === 'weapon').length, acc: p.bag.filter(i => i.kind === 'acc').length,
    loot: Object.values(p.mats).filter(v => v > 0).length + (p.items.protect > 0 ? 1 : 0), item: Object.entries(p.items).reduce((a, [k, v]) => a + (k === 'protect' ? 0 : v || 0), 0) };
  const b = (t, name) => `<button class="sm${UI.bagTab === t ? ' on' : ''}" data-act="bagTab" data-t="${t}">${name} <small>${n[t]}</small></button>`;
  return `<div class="tabs">${b('weapon', '⚔️ 검')}${b('acc', '💍 장신구')}${b('loot', '🪨 전리품')}${b('item', '🧪 아이템')}</div>`;
}
function bagTools() {
  const b = (f, t) => `<button class="sm${UI.bagFilter === f ? ' on' : ''}" data-act="filter" data-f="${f}">${t}</button>`;
  return `<button class="sm" data-act="sort">품질 높은 순</button>`;
}

// ---------------- 알림 ----------------
G.hooks.notify = (msg, color) => {
  const box = $('notes');
  const el = document.createElement('div');
  el.className = 'note';
  el.style.color = color;
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 6) box.firstChild.remove();
  setTimeout(() => el.classList.add('fade'), 3200);
  setTimeout(() => el.remove(), 4000);
};

// ---------------- 아래 단축 칸 ----------------
const HOT = [
  { key: 'Q', kind: 'dash' },
  { key: 'E', kind: 'skill', i: 0 }, { key: 'R', kind: 'skill', i: 1 }, { key: 'T', kind: 'skill', i: 2 },
  { key: '1', kind: 'islot', i: 0 }, { key: '2', kind: 'islot', i: 1 }, { key: '3', kind: 'islot', i: 2 },
];
export function buildHotbar() {
  $('hotbar').innerHTML = HOT.map((h, i) =>
    `<div class="hk${h.kind === 'islot' ? ' item' : ''}" id="hk${i}"><span class="key">${h.key}</span><span class="ic"></span><span class="nm"></span><span class="cnt"></span><div class="cd"></div></div>`).join('');
}

let last = {};
function setText(el, v) { if (el.textContent !== v) el.textContent = v; }

export function updateHud() {
  const p = G.player;
  $('b-hp').style.width = (100 * p.hp / p.maxHp) + '%';
  $('b-mp').style.width = (100 * p.mp / p.maxMp) + '%';
  const need = expToNext(p.lv);
  $('b-xp').style.width = (p.lv >= PLAYER_BASE.maxLevel ? 100 : 100 * p.exp / need) + '%';
  setText($('t-hp'), `HP ${Math.ceil(p.hp)} / ${p.maxHp}`);
  setText($('t-mp'), `MP ${Math.floor(p.mp)} / ${p.maxMp}`);
  // 원작처럼 소수 둘째 자리 + K·M·B·T (예: 63.62T / 78.24T)
  const fx = (n) => { const u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']].find(([v]) => n >= v); return u ? (n / u[0]).toFixed(2) + u[1] : (Math.floor(n * 100) / 100).toString(); };
  setText($('t-xp'), p.lv >= PLAYER_BASE.maxLevel ? '최고 레벨' : `EXP ${fx(p.exp)} / ${fx(need)}`);
  setText($('h-lv'), `Lv ${p.lv}`);
  setText($('h-area'), (AREAS[G.player.area] || {}).name || '');
  setText($('h-gold'), `💰 ${p.gold.toLocaleString()} G`);
  const left = Math.max(0, Math.ceil(GIFT_EVERY - (p.giftT || 0)));
  setText($('h-gift'), `🎁 ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  const st = [];
  st.push(...statusList());
  if (p.burnT > 0) st.push(`🔥 화상 ${Math.ceil(p.burnT)}초`);
  if (p.frostT > 0) st.push(`❄️ 동상 ${Math.ceil(p.frostT)}초`);
  $('h-status').classList.toggle('hidden', !st.length);
  setText($('h-status'), st.join('  '));
  const pts = $('h-points');
  pts.classList.toggle('hidden', p.points <= 0);
  setText(pts, `스탯 포인트 ${p.points} — C 눌러서 찍기`);

  HOT.forEach((h, i) => {
    const el = $('hk' + i);
    const ic = el.children[1], nm = el.children[2], cnt = el.children[3], cd = el.children[4];
    let icon = '', name = '', count = '', k = 0, off = false;
    if (h.kind === 'dash') { icon = '💨'; name = '대쉬'; k = Math.max(0, p.dashCd) / COMBAT.dashCooldown; }
    else if (h.kind === 'skill') {
      const id = p.slots[h.i];
      if (id) {
        icon = SKILLS[id].icon; name = id;
        if (SKILLS[id].type === 'passive') name = id + ' (패시브)';
        else {
          k = Math.max(0, p.skillCd[id] || 0) / SKILLS[id].cd;
          off = SKILLS[id].mp === 'half' ? p.mp < 2 : p.mp < SKILLS[id].mp;
        }
      } else { name = '빈 칸'; }
    } else {
      const id = itemSlots(p)[h.i];
      if (!id) { name = '빈 칸'; off = true; }
      else if (id === 'hp' || id === 'mp') {
        const ids = POTION_ORDER[id], n = ids.reduce((a, x) => a + (p.items[x] || 0), 0);
        const use = ids.find(x => p.items[x] > 0);
        icon = SLOT_ITEMS[id].icon; name = use ? CONSUMABLES[use].name : SLOT_ITEMS[id].name;
        count = String(n); off = !n;
        k = Math.max(0, p.potCd) / 0.8;
      } else {
        icon = SLOT_ITEMS[id].icon; name = id === 'tpBook' && p.items.tpBookPlus ? '텔레포트 기록서+' : SLOT_ITEMS[id].name;
        off = !hasSlotItem(id, p);
        if (id === 'tp') { k = Math.max(0, (p.tpReady || 0) - G.time) / 60; if (!p.tpMark || p.mp < 50) off = true; }
        if (id === 'mpStore') { count = Math.floor(p.mpStore || 0) >= 1000 ? Math.floor((p.mpStore || 0) / 1000) + 'K' : String(Math.floor(p.mpStore || 0)); }
      }
    }
    setText(ic, icon); setText(nm, name); setText(cnt, count);
    cd.style.height = (Math.min(1, k) * 100) + '%';
    el.classList.toggle('off', off);
  });

  // 검 제작 남은 시간
  if (UI.open === 'smith' && UI.smithTab === 'craft' && p.craft) {
    const el = $('craft-left');
    if (el) { const left = (p.craft.end - Date.now()) / 1000; if (left <= 0) refresh(); else setText(el, fmtTime(left)); }
  }


  // 보스 체력바
  const boss = G.monsters.find(m => m.boss && ((m.room && p.x >= m.room.x0 && p.x <= m.room.x1 + 1 && p.y >= m.room.y0 && p.y <= m.room.y1 + 1) || Math.hypot(m.x - p.x, m.y - p.y) < 12));
  const bb = $('bossbar');
  if (boss) {
    bb.classList.remove('hidden');
    setText($('boss-name'), `${boss.def.name}  ${Math.max(0, Math.ceil(boss.hp)).toLocaleString()} / ${boss.maxHp.toLocaleString()}${boss.enraged ? '  (분노)' : ''}`);
    $('boss-fill').style.width = (100 * Math.max(0, boss.hp) / boss.maxHp) + '%';
    // 기여도: 누가 보스 최대 체력의 몇 %를 깎았나 (많은 순)
    if ((UI.bcT = (UI.bcT || 0) - 1) <= 0) {
      UI.bcT = 10;
      const c = boss.contrib || {};
      const rows = Object.entries(c).filter(([, d]) => d > 0).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const el = $('boss-contrib');
      el.textContent = '';
      for (const [id, d] of rows) {
        const r = document.createElement('div');
        r.className = 'bc' + (id === myId() ? ' me' : '');
        r.textContent = nameOf(id);
        const i = document.createElement('i'); i.textContent = (100 * d / boss.maxHp).toFixed(2) + '%';
        r.appendChild(i); el.appendChild(r);
      }
    }
  } else bb.classList.add('hidden');

  // NPC 안내
  const npc = nearNpc();
  const nh = $('npc-hint');
  if (npc && !UI.open) { nh.classList.remove('hidden'); setText(nh, npc.verb ? `F: ${npc.name} ${npc.verb}` : `F: ${npc.name}와(과) 대화`); }
  else nh.classList.add('hidden');
}

export function nearNpc() {
  const p = G.player;
  return G.map.npcs.find(n => Math.hypot(n.x - p.x, n.y - p.y) < 1.9 && (!n.need || p.skills[n.need]));
}

// 재료 칸으로 들어온 황망(거래·예전 저장) → 가방 아이템 「황금 망각의 스프」로 옮겨서 쓸 수 있게
export function fixGoldSoup() {
  const p = G.player;
  if (!p || !(p.mats['황망'] > 0)) return;
  p.items.goldSoup = (p.items.goldSoup || 0) + p.mats['황망'];
  delete p.mats['황망'];
}
// ---------------- 창 열고 닫기 ----------------
export function openWin(name) {
  if (name === 'trade') updateLobbyLv();
  UI.open = name;
  if (G.hooks.unlock) G.hooks.unlock(); // 창을 누를 수 있게 마우스 풀기
  G.paused = !ON.user; // 온라인(같은 세계)에서는 창을 열어도 게임이 멈추지 않음
  $('win').classList.remove('hidden');
  refresh();
}
export function closeWin() {
  if (UI.open === 'trade' && inTrade()) cancelTrade(); // 거래 창을 닫으면 거래 취소
  UI.open = null; G.paused = false;
  $('win').classList.add('hidden');
  hideTip();
  save();
}
export function toggleWin(name) {
  if (UI.open === 'starter') return; // 기초 기술을 먼저 골라야 해요
  if (UI.open === name) closeWin(); else openWin(name);
}

export function refresh() {
  const box = $('win-box');
  fixGoldSoup();
  hideTip();
  if (UI.open === 'bag') box.innerHTML = bagHtml();
  else if (UI.open === 'stats') box.innerHTML = statsHtml();
  else if (UI.open === 'shop') box.innerHTML = shopHtml();
  else if (UI.open === 'smith') { box.innerHTML = smithHtml(); if (UI.smithTab === 'craft') mountSwordView(UI.viewTier); }
  else if (UI.open === 'guide') box.innerHTML = guideHtml();
  else if (UI.open === 'pause') box.innerHTML = pauseHtml();
  else if (UI.open === 'dex') box.innerHTML = dexHtml();
  else if (UI.open === 'skdex') { UI.open = 'skills'; UI.skTab = 'dex'; box.innerHTML = skillWinHtml(); }
  else if (UI.open === 'skills') box.innerHTML = skillWinHtml();
  else if (UI.open === 'starter') box.innerHTML = starterHtml();
  else if (UI.open === 'trade') box.innerHTML = tradeWin();
  else if (UI.open === 'bossRush') box.innerHTML = rushHtml();
  else if (UI.open === 'raidLava') box.innerHTML = lavaRaidHtml();
  else if (UI.open === 'raidDesert') box.innerHTML = desertRaidHtml();
  else if (UI.open === 'raidGoblin') box.innerHTML = goblinRaidHtml();
  else if (UI.open === 'raidWinter') box.innerHTML = winterRaidHtml();
  else if (UI.open === 'world2') box.innerHTML = world2Html();
  else if (UI.open === 'world1') box.innerHTML = world1Html();
  else if (UI.open === 'craft2') box.innerHTML = craft2Html();
  else if (UI.open === 'relic') box.innerHTML = relicHtml();
}

// 거래 창: 온라인이면 다른 사람은 사람끼리 거래만, 게임 주인은 거래소도
function tradeWin() {
  if (!ON.enabled) return tradeHtml(head);
  if (!ON.owner) return head('🤝 사람끼리 거래 (J)') + marketHtml();
  const tab = UI.trTab || 'people';
  const b = (k, t) => `<button class="sm${tab === k ? ' on' : ''}" data-act="trTab" data-t="${k}">${t}</button>`;
  const tabs = `<div class="tabs">${b('people', '🤝 사람끼리 거래')}${b('shop', '💱 거래소 (게임 주인만)')}</div>`;
  return tab === 'shop' ? tradeHtml((t) => head(t) + tabs) : head('🤝 사람끼리 거래 (J)') + tabs + marketHtml();
}

function head(title) {
  return `<div class="wh"><b>${title}</b><button class="x" data-act="close">✕</button></div>`;
}

// ---------------- 레이드 창 ----------------
function rushHtml() {
  const p = G.player, why = canEnterRush();
  const shop = Object.keys(SKILLS).filter(id => SKILLS[id].token).map(id => {
    const S = SKILLS[id];
    return `<div class="mat">${S.icon} ${esc(id)} <small>🪙 ${S.token.toLocaleString()} 토큰 · ${esc(S.desc)}</small>
      ${knows(id) ? '<small class="up">배웠어요</small>' : `<button class="sm" data-act="buyToken" data-k="${esc(id)}" ${p.tokens >= S.token ? '' : 'disabled'}>사기</button>`}</div>`;
  }).join('');
  return head('⚔️ 보스 러시') + `
    <p>1세계 보스가 차례로 나와요: ${RUSH_ORDER.map(k => esc(MONSTERS[k].name)).join(' → ')}</p>
    <p>보스를 잡을 때마다 <b>토큰 1개</b>. 다 잡으면 처음으로 돌아가며 <b>룰렛</b>으로 디버프를 받아요 (☁ 연막 · 👥 더블 보스, 바퀴마다 쌓임). ⏱ <b>20분</b> 시간제. 죽으면 <b>타이머가 1분 깎이고</b> 바로 다시 일어나요. 시간이 다 되거나 「나가기」를 누르면 끝나고, 얻은 토큰은 그대로예요.</p>
    <p class="dim">권장 레벨보다 낮은 보스는 경험치·아이템을 안 줘도 토큰은 줘요.</p>
    <div class="gold">가진 토큰 🪙 <b>${(p.tokens || 0).toLocaleString()}</b></div>
    ${why ? `<p class="down">${why}</p>` : ''}
    <p><button class="sm" data-act="enterRush" ${why ? 'disabled' : ''}>⚔️ 보스 러시 들어가기 (레벨 ${RUSH_LV} 이상)</button></p>
    <div class="sub">보스 러시 상점</div>${shop}`;
}
function lavaRaidHtml() {
  const p = G.player, why = canEnterLava();
  return head('🔥 용암동굴 레이드') + `
    <p>레이드 보스 <b>용암의 화신</b>이 기다리고 있어요. 체력이 줄면 2페이즈가 되고, 바닥에 불길이 솟고, 고블린을 불러요.</p>
    <p>들어가려면 <b>레벨 ${LAVA_LV} 이상</b> + <b>${LAVA_TICKET} 1장</b> (가진 것 ${(p.mats[LAVA_TICKET] || 0)}장 · 조합소에서 만들어요).</p>
    <p>잡으면: 돌·철·금·다이아몬드, 마나석 1%, 잿빛 심장석·심홍의 정수·황혼의 파편 각 3.3%. 화염을 끼고 깨면 <b>염화</b>, 화염·냉기를 끼고 깨면 확률로 <b>냉염</b>.</p>
    <p class="dim">⏱ 10분 시간제. 죽으면 <b>타이머가 1분 깎이고</b> 바로 다시 일어나요. 시간이 다 되거나 「나가기」를 누르면 실패하고 티켓은 없어져요.</p>
    ${why ? `<p class="down">${why}</p>` : ''}
    <p><button class="sm" data-act="enterLava" ${why ? 'disabled' : ''}>🔥 들어가기 (티켓 1장)</button></p>`;
}

function winterRaidHtml() {
  const p = G.player, why = canEnterWinter();
  return head('❄️ 겨울성 레이드') + `
    <p>2세계 무너진 폐허, 얼어붙은 핏빛 뒤의 왕좌. 폐관 수련 중인 <b>겨울 여왕</b>을 <b>10분</b> 안에 쓰러뜨리세요.</p>
    <p>순서: ① 얼음 몹 10마리 (눈사람·예티·서리 늑대) → ② 여왕의 호위무사 <b>얼어붙은 핏빛</b> → ③ <b>겨울 여왕</b></p>
    <p>여왕 1페이즈: 얼음 줄 · 앞쪽 큰 네모 · 얼음 가시 (맞으면 냉기), 바닥에 하늘색 서리 네모.<br>
       체력 절반부터 <b>2페이즈</b>: 얼음 고리 (여왕 바로 옆이 안전) · 순간이동 내려찍기, 서리 늑대 소환, 가끔 방 전체에 <b>눈보라</b> (냉기, 프로스티 아머 유물이 막아 줌).</p>
    <p>들어가려면 <b>레벨 ${WINTER_LV} 이상</b> + <b>${WINTER_TICKET} 1장</b> (가진 것 ${(p.mats[WINTER_TICKET] || 0)}장 · 조합소에서 만들어요).</p>
    <p>깨면: 프로스티 정수 25 · 털가죽 40 · 늑대 이빨 40 · 조화석 15, 한철 10%.</p>
    <p class="dim">⏱ 10분 시간제. 죽으면 <b>타이머가 1분 깎이고</b> 바로 다시 일어나요. 시간이 다 되거나 「나가기」를 누르면 실패하고 티켓은 없어져요.</p>
    ${why ? `<p class="down">${why}</p>` : ''}
    <p><button class="sm" data-act="enterWinter" ${why ? 'disabled' : ''}>❄️ 들어가기 (티켓 1장)</button></p>`;
}

function goblinRaidHtml() {
  const p = G.player, why = canEnterGoblin();
  return head('🟢 [기억의 던전] - 고블린 둥지 (바샤크 레이드)') + `
    <p><b>[마더고블린] 바샤크</b>를 <b>10분</b> 안에 쓰러뜨리세요. 패턴은 돌 흩뿌리기, 십자 돌 기둥 소환, 내려찍기.</p>
    <p>체력이 약 25%가 되면 <b>2페이즈</b>: 흩뿌리기와 여러 기둥, 그리고 돌진하며 베기가 생겨요.</p>
    <p>죽으면 <b>타이머가 1분 깎이고</b> 바로 다시 일어나요.</p>
    <p>들어가려면 <b>레벨 ${GOBLIN_LV} 이상</b> + <b>${GOBLIN_KEY} 1개</b> (가진 것 ${(p.mats[GOBLIN_KEY] || 0)}개 · 루나아크 조합소에서 만들어요).</p>
    <p>깨면: 메모리 코어 72 · 공간 티끌 1590 · 마력 핵 1 · 고블린 피 37858 · 고블린 코어 29 · 태초의 빛·광물·전기 각 3. 파괴 결정을 끼고 잡으면 <b>창세의 반작용</b>으로 각성.</p>
    ${why ? `<p class="down">${why}</p>` : ''}
    <p><button class="sm" data-act="enterGoblin" ${why ? 'disabled' : ''}>🟢 들어가기 (기억의 수정 1개)</button></p>`;
}

function desertRaidHtml() {
  const p = G.player, why = canEnterDesert();
  return head('🏜️ 기억의 편린 - 고대 제국 (사막 레이드)') + `
    <p>순서대로: 잡몹 → <b>[사막 제국 문지기] 케티아</b> → <b>사막 제국의 대문</b> → 잡몹 → <b>붉은 악의의 아누비스 · 푸른 침묵의 아누비스</b> → <b>[사막 제국의 황제] 세네르</b>. <b>10분</b> 안에 깨야 해요.</p>
    <p>아누비스는 하나를 쓰러뜨리면 기절하고, <b>8초 안에 다른 하나</b>도 잡지 않으면 부활해요.</p>
    <p>들어가려면 <b>레벨 ${DESERT_LV} 이상</b> + <b>${DESERT_KEY} 1개</b> (가진 것 ${(p.mats[DESERT_KEY] || 0)}개 · 루나아크 조합소에서 만들어요).</p>
    <p>기자의 대결계를 끼고 세네르를 잡으면 <b>신성파쇄진</b>으로 각성.</p>
    <p class="dim">⏱ 10분 시간제. 죽으면 <b>타이머가 1분 깎이고</b> 바로 다시 일어나요. 시간이 다 되거나 「나가기」를 누르면 실패하고 기억의 수정은 없어져요.</p>
    ${why ? `<p class="down">${why}</p>` : ''}
    <p><button class="sm" data-act="enterDesert" ${why ? 'disabled' : ''}>🏜️ 들어가기 (기억의 수정 1개)</button></p>`;
}

// ---------------- 2세계 차원문 (위키: 50레벨 + 무언가 적혀진 양피지 + 신비한 눈) ----------------
const W2_PAPER = '무언가 적혀진 양피지';
function world2Lack() {
  const p = G.player, l = [];
  if (p.lv < 50) l.push(`레벨 50 이상 (지금 ${p.lv})`);
  if (!(p.mats[W2_PAPER] > 0)) l.push(`${W2_PAPER} (대장장이 조합: 알 수 없는 종이 1 · 마나석 1 · 다이아몬드 15 · 천 50)`);
  return l;
}
function world2Html() {
  const p = G.player, lack = world2Lack();
  return head('🌀 차원문') + `
    <p>신비한 눈으로 보이는 차원문이에요. 2세계로 이어져 있어요.</p>
    ${p.world2Open ? '<p class="up">✅ 2세계로 가는 길이 열려 있어요. 언제든 차원문을 탈 수 있어요.</p>' : ''}
    ${!p.world2Open && lack.length ? `<p class="down">아직 모자라요:</p>${lack.map(t => `<div>• ${esc(t)}</div>`).join('')}` : ''}
    <p class="dim">2세계에 처음 가면 루나아크 회관에 도착해요. 회관의 차원문으로 다시 돌아올 수 있어요.</p>
    <p><button class="sm" data-act="world2" ${!p.world2Open && lack.length ? 'disabled' : ''}>🌀 차원문 타기</button></p>`;
}
function world1Html() {
  return head('🌀 차원문 (1세계)') + `
    <p>1세계 고대 사막의 피라미드 차원문으로 이어져 있어요.</p>
    <p><button class="sm" data-act="world1">🌀 1세계로 돌아가기</button></p>`;
}

// ---------------- 아이템 칸 / 설명 ----------------
function cell(it, attrs, cls = '') {
  if (!it) return `<div class="cell empty" ${attrs}></div>`;
  const c = qualityColor(it.q);
  return `<div class="cell ${cls}" style="border-color:${c}" ${attrs}>
    <span class="ci">${itemIcon(it)}</span>
    <span class="cn">${esc(baseName(it))}</span>
    <span class="cq" style="color:${c}">${it.q}</span>
    ${it.plus ? `<span class="cp">+${it.plus}</span>` : ''}
  </div>`;
}

function statLine(st) {
  const a = [];
  if (st.atk != null) a.push(`공격력 +${st.atk}`);
  if (st.def != null) a.push(`방어력 +${st.def}`);
  if (st.hp != null) a.push(`체력 +${st.hp}`);
  return a.join('<br>');
}

function cmp(n, o, unit) {
  const d = Math.round((n - o) * 10) / 10;
  if (!d) return `<span class="same">${unit} ±0</span>`;
  return d > 0 ? `<span class="up">▲ ${unit} +${d}</span>` : `<span class="down">▼ ${unit} ${d}</span>`;
}

function accTip(it, from) {
  const st = itemStats(it), A = ACCESSORIES[it.tier];
  let h = `<div class="tn" style="color:${qualityColor(it.q)}">${A.icon} ${esc(A.name)}</div>
    <div class="tq">품질 ${it.q} / 100 · 장신구</div>
    <div class="ts">${st.hp ? `체력 +${st.hp}` : ''}${st.hp && st.def ? ' · ' : ''}${st.def ? `방어력 +${st.def}` : ''}</div>
    <div class="tq">위키 범위: 체력 ${(A.hp * 0.505).toFixed(2)} ~ ${A.hp} · 방어력 ${(A.def * 0.505).toFixed(2)} ~ ${A.def}</div>`;
  if (from === 'bag') h += `<div class="th">클릭: 끼기 (최대 ${ACC_SLOTS}개) · 오른쪽 클릭: 버리기</div>`;
  if (from === 'acc') h += `<div class="th">클릭: 빼기</div>`;
  if (from === 'sell') h += `<div class="th">클릭: ${sellPrice(it)} G에 팔기</div>`;
  return h;
}
function tipHtml(it, from) {
  if (it.kind === 'acc') return accTip(it, from);
  const st = itemStats(it);
  const p = G.player;
  let h = `<div class="tn" style="color:${qualityColor(it.q)}">${esc(itemName(it))}</div>
    <div class="tq">품질 ${it.q} / 100 · ${WEAPON_TYPES[WEAPONS[it.tier].type].name}</div>
    <div class="ts">${statLine(st)}${true ? `<br>공격 속도 ${WEAPONS[it.tier].speed} (${speedWord(WEAPONS[it.tier].speed)})` : ''}</div>`;
  if (from === 'bag') {
    const cur = p.equip[it.kind];
    const cs = cur ? itemStats(cur) : { atk: 0, def: 0, hp: 0 };
    h += `<div class="tc">지금 낀 것과 비교: `;
    h += cmp(st.atk, cs.atk, '공격력');
    h += `</div>`;
  }
  if (from === 'bag') h += `<div class="th">클릭: 장착 · 오른쪽 클릭: 버리기</div>`;
  if (from === 'sell') h += `<div class="th">클릭: ${sellPrice(it)} G에 팔기</div>`;
  if (from === 'smith') h += `<div class="th">클릭: 강화할 장비로 고르기</div>`;
  return h;
}

function speedWord(v) { return v <= 0.4 ? '매우 빠름' : v <= 0.5 ? '빠름' : v <= 0.8 ? '보통' : '느림'; }

export function showTip(html, x, y) {
  const t = $('tip');
  t.innerHTML = html;
  t.classList.remove('hidden');
  const w = t.offsetWidth, h = t.offsetHeight;
  t.style.left = Math.min(window.innerWidth - w - 8, x + 16) + 'px';
  t.style.top = Math.min(window.innerHeight - h - 8, y + 12) + 'px';
}
export function hideTip() { $('tip').classList.add('hidden'); }

// ---------------- 가방·장비 창 ----------------
function matsHtml(withSell) {
  const p = G.player;
  const have = Object.keys(MATERIALS).filter(k => p.mats[k] > 0);
  const prot = p.items.protect > 0 ? `<div class="mat" title="${esc(CONSUMABLES.protect.desc)}">🔰 강화 하락 방지권(강방) <b>${p.items.protect.toLocaleString()}</b></div>` : '';
  if (!have.length && !prot) return '<div class="dim">재료가 없어요. 몬스터를 잡으면 떨어뜨려요.</div>';
  return '<div class="mats">' + prot + have.map(k => {
    const M = MATERIALS[k];
    const sell = withSell && M.sell != null
      ? `<button class="sm" data-act="sellMat" data-k="${esc(k)}" data-n="1">1개 ${M.sell.toLocaleString()} G</button><button class="sm" data-act="sellMat" data-k="${esc(k)}" data-n="all">모두</button>` : '';
    const use = k === '회월핵' ? ' <button class="sm" data-act="hoewol">쓰기</button>' : '';
    return `<div class="mat" title="${esc(k)}: 판매 ${M.sell == null ? '불가' : M.sell.toLocaleString() + ' G'}">${M.icon} ${esc(k)} <b>${p.mats[k].toLocaleString()}</b>${use}${sell}</div>`;
  }).join('') + '</div>';
}

function bagHtml() {
  const p = G.player;
  const eq = `<div class="eqrow"><span class="eql">검</span>${cell(p.equip.weapon, 'data-eq="weapon"')}</div>`
    + p.acc.map((a, k) => `<div class="eqrow"><span class="eql">장신구 ${k + 1}</span>${cell(a, `data-acc="${k}"`)}</div>`).join('');
  const grid = bagCells('data-bag');
  const sl = itemSlots(p);
  const slotRows = sl.map((cur, i) => `<div class="islot"><b>${i + 1}번 칸</b> ${Object.entries(SLOT_ITEMS).map(([k, S]) =>
    `<button class="sm${cur === k ? ' on' : ''}" data-act="islot" data-i="${i}" data-k="${k}" ${hasSlotItem(k, p) ? '' : 'disabled title="아직 없어요"'}>${S.icon} ${S.name}</button>`).join('')}<button class="sm" data-act="islot" data-i="${i}" data-k="">비우기</button></div>`).join('');
  const cons = Object.keys(CONSUMABLES).filter(k => k !== 'protect' && (!CONSUMABLES[k].hide || p.items[k])).map(k =>
    `<div class="cons" title="${esc(CONSUMABLES[k].desc)}">${CONS_ICON[k]} ${CONSUMABLES[k].name} <b>${p.items[k] || 0}</b>${k === 'soup' && p.items.soup ? ' <button class="sm" data-act="soup">먹기</button>' : ''}${CONSUMABLES[k].use && p.items[k] ? ` <button class="sm" data-act="useLuna" data-k="${k}">쓰기</button>` : ''}${k.startsWith('mpStore') ? ` <small>저장 ${Math.floor(p.mpStore || 0).toLocaleString()}</small>` : ''}${k === 'tp' && p.tpMark ? ` <small>→ ${esc(AREAS[p.tpMark.area]?.name || '')}</small>` : ''}</div>`).join('');
  return head('가방 · 장비 (I)') + `
  <div class="bagwrap">
    <div class="eqcol">
      <div class="sub">장착 중</div>${eq}
      <div class="sum">공격력 <b>${p.atk}</b> · 방어력 <b>${p.def}</b><br>최대 HP <b>${p.maxHp}</b> · 최대 마나 <b>${p.maxMp}</b></div>
    </div>
    <div class="bagcol">
      ${bagTabs()}
      ${UI.bagTab === 'weapon' || UI.bagTab === 'acc' ? `<div class="sub">${UI.bagTab === 'acc' ? '장신구' : '검'} ${bagTools()}</div><div class="grid bag">${grid}</div>` : ''}
      ${UI.bagTab === 'item' ? `<div class="sub">아이템 칸 — 1 · 2 · 3 키로 써요 (칸마다 하나씩, 마나 저장고는 끼워야 마나를 저장해요)</div>${slotRows}<div class="sub">포션 · 아이템 (포션은 대장장이 조합에서 만들어요)</div><div class="consrow">${cons}</div>` : ''}
      ${UI.bagTab === 'loot' ? `<div class="sub">전리품 — 대장장이에서 검을 만들 때 써요</div>${matsHtml(false)}` : ''}
    </div>
  </div>`;
}

// ---------------- 스탯·기술 창 ----------------
function statsHtml() {
  const p = G.player;
  const pct = Math.round(STAT_PCT * 100);
  const show = {
    atk: `공격력 ${p.base.atk} → <b>${p.atk}</b>`,
    def: `방어력 ${p.base.def} → <b>${p.def}</b>`,
    mp: `최대 마나 ${p.base.mp} → <b>${p.maxMp}</b>, 마나 회복도 같이 오름`,
    hp: `최대 HP ${p.base.hp} → <b>${p.maxHp}</b>, HP 회복도 같이 오름`,
  };
  const rows = Object.keys(STAT_NAMES).map(k => `
    <div class="strow"><span class="stn">${STAT_NAMES[k]}</span><b class="stv">+${+(p.stats[k] * pct * (p.coreMul || 1)).toFixed(1)}%</b>
      <button data-act="stat" data-k="${k}" ${p.points > 0 ? '' : 'disabled'}>+</button>
      <button data-act="stat5" data-k="${k}" ${p.points >= 5 ? '' : 'disabled'}>+5</button>
      <small>${p.stats[k]}포인트 · ${show[k]} · 50마다 최종 <b>×${+((p.statBonus || {})[k] || 1).toFixed(3)}</b> (다음까지 ${STAT_BONUS_EVERY - p.stats[k] % STAT_BONUS_EVERY})</small></div>`).join('');
  const C = p.core, cm = p.coreMul || 1;
  const fmtN = (n) => n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(2) + 'K' : String(Math.floor(n));
  const coreBox = !C ? `<div class="sum">💠 <b>마나 코어</b> · 아직 없어요. 2세계에서 대쉬나 기술로 마나를 모두 ${MANA_CORE.makeMp.toLocaleString()} 쓰면 생겨요
      <small class="dim">(지금 ${Math.floor(p.coreMp || 0).toLocaleString()} / ${MANA_CORE.makeMp.toLocaleString()})</small></div>`
    : `<div class="sum">💠 <b>마나 코어 ${C.lv} 레벨</b> · ${(C.exp / coreNeed(C.lv) * 100).toFixed(2)}% <small class="dim">(${fmtN(C.exp)} / ${fmtN(coreNeed(C.lv))})</small><br>
      코어 레벨 1당 모든 스탯 +${MANA_CORE.statMul}배 → 지금 스탯 효과 <b>×${cm.toFixed(2)}</b> (+${Math.round((cm - 1) * 100)}%) · 코어 레벨 1당 스탯 포인트 ${MANA_CORE.points}개 (받은 것 ${C.lv * MANA_CORE.points}개)<br>
      ${MANA_CORE.feed.filter(([m]) => MATERIALS[m]).map(([m, x]) => `<span class="corefeed">${MATERIALS[m].icon} ${m} <small class="dim">(경험치 ${x.toLocaleString()}, 가짐 ${(p.mats[m] || 0).toLocaleString()})</small>
        <button class="sm" data-act="coreFeed" data-k="${m}" data-n="1" ${p.mats[m] ? '' : 'disabled'}>1</button><button class="sm" data-act="coreFeed" data-k="${m}" data-n="10" ${p.mats[m] >= 10 ? '' : 'disabled'}>10</button><button class="sm" data-act="coreFeed" data-k="${m}" data-n="max" ${p.mats[m] ? '' : 'disabled'}>전부</button></span>`).join('<br>')}</div>`;
  return head('스탯 (C)') + `
    <div class="lvline">Lv <b>${p.lv}</b> · 남은 스탯 포인트 <b class="pts">${p.points}</b> <small class="dim">(1포인트 = +${+(STAT_PCT * 100 * (p.coreMul || 1)).toFixed(2)}%, 기본값 + 장비 합계에 곱함. 한 스탯에 ${STAT_BONUS_EVERY}포인트마다 다 계산한 최종 값에 ×${1 + STAT_BONUS_PCT}씩 계속 곱함)</small></div>
    ${rows}
    ${p.items.goldSoup || p.items.soup ? `<div class="sum">${p.items.goldSoup ? `🥘 황금 망각의 스프(황망) <b>${p.items.goldSoup}</b> <button class="sm" data-act="useLuna" data-k="goldSoup">먹고 스탯 되돌리기</button> <small class="dim">(없어지지 않아요)</small> ` : ''}${p.items.soup ? `🍲 망각의 스프 <b>${p.items.soup}</b> <button class="sm" data-act="soup">먹기</button>` : ''}</div>` : ''}
    ${coreBox}
    <div class="sum">공격력 <b>${p.atk}</b> · 방어력 <b>${p.def}</b> · 최대 HP <b>${p.maxHp}</b> · 최대 마나 <b>${p.maxMp}</b><br>
    HP 회복 ${p.hpRegen.toFixed(2)}/초 · 마나 회복 ${p.mpRegen.toFixed(2)}/초</div>
    <p class="dim">기술 칸·스킬북·기술 도감은 K 기술 창에 있어요</p>`;
}

// ---------------- 기술 창 (K): 칸 고르기 · 스킬북 · 도감 ----------------
function skillWinHtml() {
  const p = G.player;
  const nb = Object.values(p.books).reduce((a, v) => a + v, 0);
  const b = (t, name) => `<button class="sm${UI.skTab === t ? ' on' : ''}" data-act="skTab" data-t="${t}">${name}</button>`;
  const tabs = `<div class="tabs">${b('slots', '🎯 기술 칸 고르기')}${b('books', `📘 스킬북 ${nb}`)}${b('dex', '📖 기술 도감')}</div>`;
  let body;
  if (UI.skTab === 'books') body = booksHtml();
  else if (UI.skTab === 'dex') body = skillDexHtml().replace(head('기술 도감 (K)'), '');
  else body = skillsHtml();
  return head('기술 (K)') + tabs + body;
}
function booksHtml() {
  const p = G.player;
  const ids = Object.keys(p.books).filter(id => p.books[id] > 0 && SKILLS[id]);
  if (!ids.length) return '<div class="sub">스킬북</div><div class="dim">아직 스킬북이 없어요. 몬스터가 기술을 떨어뜨리면 스킬북으로 들어와요.</div>';
  return '<div class="sub">스킬북 — 읽으면 그 기술을 배워요</div>' + ids.map(id => {
    const S = SKILLS[id], got = knows(id);
    return `<div class="skrow"><span class="ski">📘</span>
      <div class="skt"><b>${S.icon} ${esc(id)}</b> <small>× ${p.books[id]}</small><br><small>${esc(S.desc)}</small>${got ? `<br><span class="up">이미 배운 기술${p.skills[id] ? '' : ' (각성해서 다시 못 배워요)'}</span>` : S.locked ? '<br><span class="dim">2세계 기술이라 아직 못 읽어요</span>' : ''}</div>
      <div class="skb">${got || S.locked ? '' : `<button class="sm" data-act="readBook" data-k="${esc(id)}">읽기</button>`}<button class="sm" data-act="dropBook" data-k="${esc(id)}">버리기</button></div></div>`;
  }).join('');
}

// 기술 칸과 1세계 기술 목록
function skillsHtml() {
  const p = G.player;
  const slotBox = (type, i, id, label) => `<div class="sslot">${label}<br>${id
    ? `<b>${SKILLS[id].icon} ${esc(id)}</b> <button class="sm" data-act="unslot" data-type="${type}" data-i="${i}">빼기</button>` : '<span class="dim">빈 칸</span>'}</div>`;
  const slots = `<div class="sslots">${p.slots.map((id, i) => slotBox('active', i, id, 'ERT'[i])).join('')}</div>`;
  const prog = (id) => {
    const u = p.skillUse, k = p.sk;
    const m = {
      '멸섬': `일섬 ${u['일섬'] || 0} / 200번`, '난사': `연속 베기 ${u['연속 베기'] || 0} / 100번`,
      '선혈참멸': `선혈 슬래쉬 ${u['선혈 슬래쉬'] || 0} / 200번`, '연생': `재생 마나 ${k.regenMp} / 5000`,
      '광천': `광명 마나 ${k.lightMp.toLocaleString()} / 100,000`, '초경질': `경질화로 받은 피해 ${Math.round(k.hardDmg).toLocaleString()} / 100,000`,
      '관조': `마나 낮은 채로 ${k.lowMpT} / 60초`, '고블린의 격노': `고블린의 분노로 고블린 ${k.angryGob || 0} / 1000마리`,
      '일격': `강타 ${u['강타'] || 0} / 300번`, '연격': `강타로 ${k.smashKills || 0} / 500마리`,
      '정좌': `가만히 서서 마나 ${Math.round(k.sitMp || 0)} / 3000`,
      '뇌제': `낙뢰 ${(u['낙뢰'] || 0).toLocaleString()} / 1500번${k.roverBolt ? ' · 보이드로버에게 낙뢰 ✔ → 보이드로버의 낙뢰에 맞기' : ''}`,
      '스트라이크': k.strikeOn ? `각성 문구 ✔ · 뇌제로 ${k.stormKills || 0} / 50마리` : '각성 문구를 기다리는 중',
    };
    return m[id] ? ` · <b>${m[id]}</b>` : '';
  };
  const row = (id) => {
    const S = SKILLS[id], got = !!p.skills[id];
    const btns = !got ? '' : [0, 1, 2].map(i => `<button class="slotb${p.slots[i] === id ? ' on' : ''}" data-act="slot" data-i="${i}" data-id="${esc(id)}">${'ERT'[i]}</button>`).join('');
    const cost = S.type === 'passive' ? '패시브' : `마나 ${S.mp === 'half' ? '남은 것의 절반' : S.mp} · 대기 ${S.cd}초`;
    const how = got ? '' : S.locked ? `<br><span class="down">잠김 — 조건 미정 (${esc(S.get)})</span>` : `<br><span class="dim">얻는 법: ${esc(S.get)}${prog(id)}</span>`;
    return `<div class="skrow${got ? '' : ' locked'}"><span class="ski">${got ? S.icon : '🔒'}</span>
      <div class="skt"><b>${esc(id)}</b>${S.from ? ` <small class="dim">(${esc(S.from)} 각성)</small>` : ''}<br><small>${esc(S.desc)} · ${cost}</small>${how}</div>
      <div class="skb">${btns}</div></div>`;
  };
  // 1세계 + 잠기지 않은 2세계 기술 (배운 기술은 어느 세계 것이든 모두 보여서 칸에 끼울 수 있음)
  const ids = Object.keys(SKILLS).filter(id => !SKILLS[id].world || (SKILLS[id].world === 2 && !SKILLS[id].locked) || p.skills[id]);
  const mine = ids.filter(id => p.skills[id]), rest = ids.filter(id => !p.skills[id]);
  return `<div class="sub">기술 칸 3개 — 액티브·패시브 아무거나 E·R·T에 (패시브는 끼워 두면 계속 효과, 각성하면 원래 기술이 바뀜)</div>${slots}
    <div class="sub">배운 기술 (${mine.length} / ${ids.length})</div>${mine.map(row).join('') || '<div class="dim">아직 없어요</div>'}
    <div class="sub">아직 못 얻은 기술</div><div class="sklist">${rest.map(row).join('')}</div>`;
}

// ---------------- 처음 기초 기술 고르기 ----------------
function starterHtml() {
  return `<div class="wh"><b>기초 기술 고르기</b></div><div class="talk">
    <p>모험을 시작하기 전에 기초 기술 하나를 골라 주세요. (나중에 바꿀 수 없어요)</p>
    ${STARTER_SKILLS.map(id => { const S = SKILLS[id]; return `<div class="skrow"><span class="ski">${S.icon}</span>
      <div class="skt"><b>${id}</b> <small class="dim">${S.type === 'passive' ? '패시브' : '액티브'}</small><br><small>${esc(S.desc)}${S.type === 'passive' ? '' : ` · 마나 ${S.mp} · 대기 ${S.cd}초`}</small></div>
      <div class="skb"><button class="go" data-act="starter" data-id="${id}">고르기</button></div></div>`; }).join('')}
  </div>`;
}

// ---------------- 도감 (B) ----------------
function dexHtml() {
  const p = G.player;
  const keys = Object.keys(MONSTERS);
  if (!UI.dexSel || !MONSTERS[UI.dexSel]) UI.dexSel = keys[0];
  const list = keys.map(k => {
    const seen = (p.kills[k] || 0) > 0;
    return `<div class="dexrow${UI.dexSel === k ? ' sel' : ''}" data-act="dex" data-k="${k}">${MONSTERS[k].boss ? '👑 ' : ''}${MONSTERS[k].name}<small>${seen ? p.kills[k].toLocaleString() + '마리' : '0마리'}</small></div>`;
  }).join('');
  // 잡은 적이 없어도 모든 정보를 다 보여 줌
  const k = UI.dexSel, D = MONSTERS[k], n = p.kills[k] || 0, rec = recLevel(k);
  const where = Object.values(AREAS).filter(A => [...(A.zones || []), ...(A.boss ? [A.boss] : []), ...(A.rooms || [])].some(z => z.m === k)).map(A => A.name).join(', ') || '-';
  const st = monsterStats(D, rec);
  const drops = (D.drops || []).map(([m, c, lo, hi]) => `<div>${MATERIALS[m].icon} ${m} <b>${c}%</b> ${lo === hi ? lo + '개' : lo + '~' + hi + '개'}</div>`).join('');
  const accs = ACCESSORIES.map(A => [A, A.from === k ? A.rate : (A.also || []).find(([x]) => x === k)?.[1]]).filter(([, r]) => r != null).map(([A, r]) => `<div>${A.icon} ${A.name} <b>${r}%</b> <small class="dim">체력 ~${A.hp} · 방어력 ~${A.def}</small></div>`).join('')
    + (D.wdrops || []).map(([w, c]) => `<div>⚔️ ${w} <b>${c}%</b> <small class="dim">무기</small></div>`).join('');
  const info = `<div class="big">${D.boss ? '👑 ' : ''}${D.name}</div>
      <p>잡은 수 <b>${n.toLocaleString()}</b>마리 · 나오는 곳 <b>${where}</b></p>
      <p>권장 레벨 <b class="${p.lv < rec ? 'down' : 'up'}">Lv ${rec}</b>${p.lv < rec ? ' — 지금 레벨로는 경험치·골드·아이템을 못 받아요' : ''}</p>
      <p>체력 <b>${st.hp.toLocaleString()}</b> · 공격력 <b>${Math.round(st.atk)}</b> · 방어력 <b>${Math.round(st.def)}</b> <small class="dim">(권장 레벨 기준)</small></p>
      ${D.talk ? `<p class="dim">대사: ${D.talk.map(t => '「' + t + '」').join(' ')}</p>` : ''}
      <p>경험치 <b>${D.noExp ? '없음 (주민)' : st.exp.toLocaleString()}</b> · 골드 <b>${st.gold.toLocaleString()} G</b></p>
      <div class="sub">떨어뜨리는 재료</div>${drops || '<div class="dim">없음</div>'}
      <div class="sub">떨어뜨리는 장신구·무기</div>${accs || '<div class="dim">없음</div>'}
      <p class="dim">이 몬스터에게서 얻는 기술은 기술 도감(K)에서 볼 수 있어요.</p>`;
  return head('몬스터 도감 (B)') + `<div class="dex"><div class="dexlist">${list}</div><div class="dexinfo">${info}</div></div>`;
}

// ---------------- 기술 도감 (K) ----------------
// 모든 기술: 종류, 마나·대기, 설명, 얻는 방법(몬스터 확률, 다른 기술에서 바뀌는 조건), 배웠는지
function skillWays(id) {
  const ways = [];
  for (const [mk, list] of Object.entries(SKILL_KILL_DROPS)) for (const [sid, c] of list) if (sid === id) ways.push(`<div>⚔️ <b>${MONSTERS[mk].name}</b> 잡을 때 <b>${c}%</b></div>`);
  for (const H of SKILL_HIT_DROPS) if (H.skill === id) ways.push(`<div>👊 <b>${H.mons.map(mk => MONSTERS[mk].name).join(', ')}</b> 때릴 때마다 <b>${H.chance}%</b></div>`);
  return ways.join('');
}
// 몇 번 써야 각성하는 기술
const USE_GOAL = { '멸섬': 200, '난사': 100, '선혈참멸': 200, '일격': 300 };
function skillDexHtml() {
  const p = G.player;
  const ids = Object.keys(SKILLS);
  const w1 = ids.filter(id => !SKILLS[id].world && !SKILLS[id].w2cond);
  // 각성해서 원래 기술이 덮어써진 경우
  const evolved = (id) => ids.some(n => SKILLS[n].from === id && (p.skills[n] || evolved(n)));
  const mark = (id) => p.skills[id] ? '✔ 배움' : evolved(id) ? '✔ 각성함' : '';
  const groups = [
    ['1세계', null],
    ['기초 기술', w1.filter(id => SKILLS[id].starter)],
    ['몬스터·상점에서 얻는 기술', w1.filter(id => !SKILLS[id].starter && !SKILLS[id].from)],
    ['다른 기술에서 각성하는 기술', w1.filter(id => !SKILLS[id].starter && SKILLS[id].from)],
    ['1세계 기술 · 조건이 2세계', ids.filter(id => SKILLS[id].w2cond)],
    ['2세계 (잠김)', null],
    ['2세계 기술', ids.filter(id => SKILLS[id].world === 2)],
    ['이벤트 (잠김)', null],
    ['이벤트 기술', ids.filter(id => SKILLS[id].world === 'event')],
  ];
  if (!UI.skSel || !SKILLS[UI.skSel]) UI.skSel = ids[0];
  const row = id => { const S = SKILLS[id]; return `<div class="dexrow${UI.skSel === id ? ' sel' : ''}${S.locked ? ' dim' : ''}" data-act="skdex" data-k="${esc(id)}">${S.locked ? '🔒' : S.icon} ${esc(id)}<small>${mark(id)}</small></div>`; };
  const list = groups.map(([t, g]) => g == null ? `<div class="big" style="font-size:15px;margin-top:8px">${t}</div>`
    : `<div class="sub">${t} (${g.filter(id => mark(id)).length} / ${g.length})</div>` + g.map(row).join('')).join('');
  const id = UI.skSel, S = SKILLS[id];
  const next = ids.filter(n => SKILLS[n].from === id);
  const where = S.world === 2 ? '2세계' : S.world === 'event' ? '이벤트' : S.w2cond ? '1세계 (조건은 2세계)' : '1세계';
  const mp = S.mp == null ? '' : ` · 마나 <b>${esc(String(S.mp === 'half' ? '남은 것의 절반' : S.mp))}</b>`;
  const info = `<div class="big">${S.icon} ${esc(id)}</div>
    <p><b>${where}</b> · ${S.type === 'passive' ? '패시브' : '액티브'}${mp}${S.cd != null ? ` · 대기 <b>${S.cd}초</b>` : ''} · ${p.skills[id] ? '<b class="up">배웠어요</b>' : evolved(id) ? '<b class="up">각성해서 바뀌었어요</b>' : '<span class="dim">아직 못 배움</span>'}</p>
    <p>${esc(S.desc)}</p>
    <div class="sub">사용한 횟수</div>
    <div>${S.type === 'passive' ? '<span class="dim">패시브라 쓰는 횟수가 없어요</span>' : `<b>${(p.skillUse[id] || 0).toLocaleString()}번</b>`}${S.type !== 'passive' && !S.locked && p.skills[id] ? ` <button class="sm" data-act="useMany" data-k="${esc(id)}">⚡ 100번 쓰기</button>` : ''}</div>
    <div class="sub">얻는 방법</div>
    <div>${esc(S.get || '-')}</div>${skillWays(id)}
    ${S.from ? `<div class="sub">이전 기술 (각성하면 덮어써짐)</div><div>${SKILLS[S.from]?.icon || ''} ${esc(S.from)}</div>` : ''}
    ${next.length ? `<div class="sub">이 기술에서 각성하는 기술</div>${next.map(n => `<div>${SKILLS[n].icon} ${esc(n)} <small class="dim">— ${esc(SKILLS[n].get)}</small>${USE_GOAL[n] && !SKILLS[n].world ? ` <b>(${(p.skillUse[id] || 0).toLocaleString()} / ${USE_GOAL[n]}번)</b>` : ''}</div>`).join('')}` : ''}
    ${S.locked ? `<p class="dim">${S.world === 'event' ? '이벤트 기술이라 지금은 얻을 수 없어요' : '2세계가 생기면 얻을 수 있어요'}</p>` : ''}`;
  return head('기술 도감 (K)') + `<div class="dex"><div class="dexlist">${list}</div><div class="dexinfo">${info}</div></div>`;
}

// ---------------- 상점 ----------------
function shopHtml() {
  const p = G.player;
  const grid = bagCells('data-sell');
  const mbuy = Object.keys(MATERIALS).filter(k => MATERIALS[k].buy != null).map(k => {
    const M = MATERIALS[k];
    return `<div class="mat">${M.icon} ${esc(k)} <small>${M.buy.toLocaleString()} G</small>
      <button class="sm" data-act="buyMat" data-k="${esc(k)}" data-n="1" ${p.gold >= M.buy ? '' : 'disabled'}>1개</button>
      <button class="sm" data-act="buyMat" data-k="${esc(k)}" data-n="10" ${p.gold >= M.buy * 10 ? '' : 'disabled'}>10개</button></div>`;
  }).join('');
  return head(`${UI.npcName || '상인 미나'}의 상점`) + `
    <div class="gold">가진 돈 💰 <b>${p.gold.toLocaleString()} G</b></div>
    ${bagTabs()}
    ${UI.bagTab === 'weapon' || UI.bagTab === 'acc' ? `<div class="sub">${UI.bagTab === 'acc' ? '장신구' : '검'} 팔기 — 누르면 팔아요
      <button class="sm" data-act="sellLow" data-q="40">품질 40 미만 모두 팔기</button> ${bagTools()}</div>
    <div class="grid bag">${grid}</div>` : ''}
    ${UI.bagTab === 'loot' ? `<div class="sub">전리품 팔기 <button class="sm" data-act="sellAllMats">팔 수 있는 전리품 모두 팔기 (골드 자루 빼고)</button></div>${matsHtml(true)}` : ''}
    ${UI.bagTab === 'item' ? '<div class="dim">아이템은 팔 수 없어요</div>' : ''}
    ${Object.keys(SKILLS).some(id => SKILLS[id].price) ? '<div class="sub">기술 사기</div>' : ''}${Object.keys(SKILLS).filter(id => SKILLS[id].price).map(id => { const S = SKILLS[id]; return `<div class="mat">${S.icon} ${esc(id)} <small>${S.price.toLocaleString()} G · ${esc(S.desc)}</small>
      ${knows(id) ? '<small class="up">배웠어요</small>' : `<button class="sm" data-act="buySkill" data-k="${esc(id)}" ${p.gold >= S.price ? '' : 'disabled'}>사기</button>`}</div>`; }).join('')}
    <div class="sub">재료 사기</div><div class="mats">${mbuy}</div>`;
}

// ---------------- 대장간 (강화) ----------------
function smithList() {
  const p = G.player;
  const list = [];
  list.push({ it: p.equip.weapon, where: '장착' });
  p.bag.forEach(it => { if (it.kind === 'weapon') list.push({ it, where: '가방' }); });
  return list;
}
function smithTabs() {
  const b = (t, n) => `<button class="sm${UI.smithTab === t ? ' on' : ''}" data-act="smithTab" data-t="${t}">${n}</button>`;
  return `<div class="tabs">${b('enhance', '🔨 강화')}${b('craft', '⚔️ 검 제작')}${b('combine', '🧪 조합')}</div>`;
}
// 재료 목록과 모자란 것
function needHtml(mats, gold) {
  const p = G.player;
  let ok = p.gold >= gold;
  const parts = Object.entries(mats).map(([k, n]) => {
    const have = p.mats[k] || 0;
    if (have < n) ok = false;
    return `<span class="${have >= n ? 'up' : 'down'}">${MATERIALS[k].icon} ${esc(k)} ${have.toLocaleString()}/${n.toLocaleString()}</span>`;
  });
  parts.push(`<span class="${p.gold >= gold ? 'up' : 'down'}">💰 ${gold.toLocaleString()} G</span>`);
  return { ok, html: parts.join(' · ') };
}
function pay(mats, gold) {
  const p = G.player;
  for (const [k, n] of Object.entries(mats)) p.mats[k] -= n;
  p.gold -= gold;
}
function fmtTime(sec) { sec = Math.max(0, Math.ceil(sec)); return sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`; }

function craftHtml() {
  const p = G.player;
  let top = '';
  if (p.craft) {
    const left = (p.craft.end - Date.now()) / 1000, W = WEAPONS[p.craft.tier];
    top = left > 0
      ? `<div class="crafting">🔨 <b>${W.name}</b> 만드는 중... 남은 시간 <b id="craft-left">${fmtTime(left)}</b> <small class="dim">(사냥하러 가도 돼요)</small></div>`
      : `<div class="crafting done">✨ <b>${W.name}</b> 완성! <button class="go" data-act="takeCraft">받기</button></div>`;
  }
  const rows = WEAPONS.map((W, i) => {
    if (W.drop) return ''; // 몬스터만 떨어뜨리는 무기 (다크파이어, 천멸추)
    const need = needHtml(W.mats, W.gold);
    const T = WEAPON_TYPES[W.type];
    return `<div class="crow${need.ok ? '' : ' off'}">
      <div class="cname${UI.viewTier === i ? ' sel' : ''}" data-act="viewSword" data-i="${i}" style="color:${W.color}">${W.name} <small>${T.name}</small></div>
      <div class="cstat">공격력 ${weaponAtk(i, 0)}~${W.max} · 속도 ${W.speed} (${speedWord(W.speed)}) · ${fmtTime(W.time)}</div>
      <div class="cneed">${W.needWeapon ? `<span class="${p.bag.some(it => it.kind === 'weapon' && WEAPONS[it.tier].name === W.needWeapon) ? 'up' : 'down'}">⚔️ ${W.needWeapon} 1 (가방)</span> · ` : ''}${Object.keys(W.mats).length ? '' : '<span class="dim">재료 없음</span> · '}${need.html}</div>
      <button class="go" data-act="craft" data-i="${i}" ${need.ok && !p.craft ? '' : 'disabled'}>만들기</button></div>`;
  }).join('');
  return head(`${UI.npcName || '대장장이 철수'}의 대장간`) + smithTabs() + `${top}
    <div class="dim">재료와 골드를 내면 검을 만들어요. 한 번에 한 자루씩, 품질은 1~100 중 무작위예요. 검 이름을 누르면 모양을 볼 수 있어요.</div>
    <div class="cwrap"><div class="clist">${rows}</div>
      <div class="cview"><div id="sword-view"></div><div class="cvname" style="color:${WEAPONS[UI.viewTier].color}">${WEAPONS[UI.viewTier].name}</div></div></div>
    <div class="msg">${UI.smithMsg}</div>`;
}

function combineHtml() {
  const p = G.player;
  const rows = CRAFTS.map((c, i) => {
    const need = needHtml(c.mats, c.gold);
    const have = c.item ? (p.items[c.item] || 0) : (p.mats[c.out] || 0);
    return `<div class="crow${need.ok ? '' : ' off'}">
      <div class="cname">${c.item ? CONS_ICON[c.item] : MATERIALS[c.out].icon} ${c.out} <small>가진 것 ${have}</small></div>
      <div class="cneed">${need.html}</div>
      <button class="go" data-act="combine" data-i="${i}" ${need.ok ? '' : 'disabled'}>만들기</button></div>`;
  }).join('');
  return head(`${UI.npcName || '대장장이 철수'}의 대장간`) + smithTabs() + `
    <div class="dim">검 재료로 쓰는 아이템을 만들어요. 바로 만들어져요.</div>
    ${goldSoupBar()}
    <div class="sub">🎫 레이드 티켓</div><div class="clist">${ticketRows()}</div>
    <div class="clist">${rows}</div><div class="msg">${UI.smithMsg}</div>`;
}

function smithHtml() {
  if (UI.smithTab === 'craft') return craftHtml();
  if (UI.smithTab === 'combine') return combineHtml();
  const p = G.player;
  const list = smithList();
  if (UI.smithSel && !list.some(l => l.it === UI.smithSel)) UI.smithSel = null;
  if (!UI.smithSel) UI.smithSel = p.equip.weapon;
  const it = UI.smithSel;
  const cells = list.map((l, i) => cell(l.it, `data-smith="${i}"`, l.it === it ? 'sel' : '')).join('');
  const rate = ENHANCE.rate(it.plus), gold = ENHANCE.gold(it.tier, it.plus);
  const now = itemStats(it), nxt = itemStats(it, it.plus + 1);
  const risk = rate < 1;
  const pct = rate >= 0.1 ? Math.round(rate * 1000) / 10 : Math.round(rate * 10000) / 100;
  const panel = `
      <div class="big" style="color:${qualityColor(it.q)}">${esc(itemName(it))} → +${it.plus + 1}</div>
      <div class="cmpbox"><div>${statLine(now)}</div><div class="arrow">➜</div><div>${statLine(nxt)}</div></div>
      <div>성공 확률 <b class="${risk ? 'down' : 'up'}">${pct}%</b>
        ${risk ? `· 실패하면 <b class="down">+${it.plus - 1}</b>로 1칸 떨어짐` : '· 무조건 성공'}</div>
      <div>필요: 💰 <b class="${p.gold >= gold ? '' : 'down'}">${gold.toLocaleString()}</b> G</div>
      ${risk ? `<label class="prot"><input type="checkbox" data-act="prot" ${UI.useProtect ? 'checked' : ''} ${p.items.protect ? '' : 'disabled'}>
        🔰 강화 하락 방지권 사용 (가진 것 ${p.items.protect}) — 실패해도 단계가 안 떨어짐, 성공·실패 상관없이 1장 씀</label>` : ''}
      <button class="go" data-act="enhance" ${p.gold >= gold ? '' : 'disabled'}>강화하기</button>`;
  return head(`${UI.npcName || '대장장이 철수'}의 대장간`) + smithTabs() + `
    <div class="smith">
      <div class="smleft"><div class="sub">강화할 검 고르기 (골드만 들어요, 최고 단계 없음)</div><div class="grid sm">${cells}</div></div>
      <div class="smright">${panel}<div class="msg">${UI.smithMsg}</div></div>
    </div>`;
}

function doEnhance() {
  const p = G.player, it = UI.smithSel;
  if (!it) return;
  const gold = ENHANCE.gold(it.tier, it.plus);
  if (p.gold < gold) return;
  const rate = ENHANCE.rate(it.plus);
  const prot = rate < 1 && UI.useProtect && p.items.protect > 0;
  p.gold -= gold;
  if (prot) p.items.protect--;
  if (Math.random() < rate) {
    it.plus++;
    UI.smithMsg = `<span class="up">성공! ${esc(itemName(it))}</span>`;
  } else if (prot) {
    UI.smithMsg = `<span class="down">실패...</span> 강화 하락 방지권 덕분에 +${it.plus} 그대로예요`;
  } else {
    it.plus = Math.max(0, it.plus - 1);
    UI.smithMsg = `<span class="down">실패... +${it.plus}로 떨어졌어요</span>`;
  }
  if (!p.items.protect) UI.useProtect = false;
  recalc(p);
  save();
}

function doCraft(i) {
  const p = G.player, W = WEAPONS[i];
  if (p.craft || W.drop) return;
  if (!needHtml(W.mats, W.gold).ok) return;
  let base = null;
  if (W.needWeapon) { // 용화도: 가방의 벚꽃도(품질 가장 높은 것)에 용력석을 넣어 만듦 — 품질·강화는 그대로
    const t = WEAPONS.findIndex(w => w.name === W.needWeapon);
    const js = p.bag.map((it, j) => [it, j]).filter(([it]) => it.kind === 'weapon' && it.tier === t).sort((a, b) => b[0].q - a[0].q);
    if (!js.length) { UI.smithMsg = `<span class="down">가방에 ${W.needWeapon}이(가) 있어야 해요 (끼운 검은 안 돼요)</span>`; return; }
    base = p.bag.splice(js[0][1], 1)[0];
  }
  pay(W.mats, W.gold);
  if (base) { const it = Object.assign(makeWeapon(i, base.q), { plus: base.plus || 0 }); p.bag.push(it); UI.smithMsg = `<span class="up">${W.needWeapon}에 용력석을 넣어 ${esc(baseName(it))} [품질 ${it.q}]을(를) 만들었어요!</span>`; save(); return; }
  p.craft = { tier: i, end: Date.now() + W.time * 1000 };
  UI.smithMsg = `<span class="up">${W.name} 제작 시작! ${fmtTime(W.time)} 뒤에 받을 수 있어요</span>`;
  save();
}
function takeCraft() {
  const p = G.player;
  if (!p.craft || Date.now() < p.craft.end) return;
  const it = makeWeapon(p.craft.tier, rollQuality());
  p.bag.push(it);
  p.craft = null;
  UI.smithMsg = `<span class="up">${esc(baseName(it))} [품질 ${it.q}]을(를) 받았어요! 가방(I)에서 끼우세요</span>`;
  if (G.hooks.bigLoot) G.hooks.bigLoot(`⚔️ ${baseName(it)} [품질 ${it.q}]`, qualityColor(it.q));
  save();
}
function doCombine(i) {
  const p = G.player, c = CRAFTS[i];
  if (!needHtml(c.mats, c.gold).ok) return;
  pay(c.mats, c.gold);
  if (c.item) p.items[c.item] = (p.items[c.item] || 0) + 1;
  else addMat(c.out, 1);
  UI.smithMsg = `<span class="up">${c.out}을(를) 만들었어요!</span>`;
  save();
}

// ---------------- 루나아크 조합소 ----------------
// 황금 망각의 스프: 조합소에서도 바로 먹기 (없어지지 않음)
function goldSoupBar() {
  const p = G.player, n = p.items.goldSoup || 0;
  return `<div class="sum">🥘 황금 망각의 스프 <b>${n}</b> ${n ? '<button class="sm" data-act="useLuna" data-k="goldSoup">먹고 스탯 되돌리기</button> <small class="dim">(없어지지 않아요)</small>' : '<small class="dim">망각의 스프 100개로 만들어요 (아래 목록)</small>'}</div>`;
}
// 레이드 티켓 (용암 · 겨울성 · 바샤크 · 사막): 조합소 · 대장간 조합 맨 위에
function ticketRows() {
  return CRAFTS2.map((c, i) => [c, i]).filter(([c]) => c.ticket).map(([c, i]) => craft2Row(c, i)).join('');
}
function craft2Row(c, i) {
  const p = G.player;
  const icon = c.item ? CONS_ICON[c.item] : MATERIALS[c.out].icon;
  const need = needHtml(c.mats, c.gold);
  const itemNeed = Object.entries(c.items || {}).map(([k, n]) => `<span class="${(p.items[k] || 0) >= n ? 'up' : 'down'}">${CONS_ICON[k]} ${CONSUMABLES[k].name} ${p.items[k] || 0}/${n}</span>`).join(' · ');
  const have = c.item ? (p.items[c.item] || 0) : (p.mats[c.out] || 0);
  const ok = canCraft2(c);
  return `<div class="crow${ok ? '' : ' off'}">
      <div class="cname" title="${esc(c.item ? CONSUMABLES[c.item].desc : '')}">${icon} ${esc(c.out)} <small>가진 것 ${have}</small>${c.item ? `<br><small class="dim">${esc(CONSUMABLES[c.item].desc)}</small>` : ''}</div>
      <div class="cneed">${itemNeed ? itemNeed + (need.html ? ' · ' : '') : ''}${need.html}</div>
      <button class="go" data-act="combine2" data-i="${i}" ${ok ? '' : 'disabled'}>만들기</button></div>`;
}
function craft2Html() {
  const p = G.player;
  const rows = CRAFTS2.map((c, i) => [c, i]).filter(([c]) => !c.ticket).map(([c, i]) => craft2Row(c, i)).join('');
  const rows1 = CRAFTS.map((c, i) => {
    const need = needHtml(c.mats, c.gold);
    const have = c.item ? (p.items[c.item] || 0) : (p.mats[c.out] || 0);
    return `<div class="crow${need.ok ? '' : ' off'}"><div class="cname">${c.item ? CONS_ICON[c.item] : MATERIALS[c.out].icon} ${c.out} <small>가진 것 ${have}</small></div>
      <div class="cneed">${need.html}</div><button class="go" data-act="combine1" data-i="${i}" ${need.ok ? '' : 'disabled'}>만들기</button></div>`;
  }).join('');
  return head(`${UI.npcName || '루나아크 조합소'}`) + `
    <div class="dim">재료와 골드를 내면 바로 만들어져요. 텔레포트·마나 스토리지 같은 물건은 가방(I) 아이템 칸에 들어가고, 없어지지 않아요.</div>
    ${goldSoupBar()}
    <div class="sub">🎫 레이드 티켓</div><div class="clist">${ticketRows()}</div>
    <div class="sub">2세계 조합</div><div class="clist">${rows}</div>
    <div class="sub">1세계 조합</div><div class="clist">${rows1}</div>
    <div class="msg">${UI.smithMsg || ''}</div>`;
}

// ---------------- 유물 제작소 ----------------
function relicHtml() {
  const p = G.player;
  const on = p.relicOn || [];
  const slots = Array.from({ length: RELIC_SLOTS }, (_, i) => {
    const R = RELICS.find(r => r.name === on[i]);
    return `<div class="sslot">유물 ${i + 1}<br>${R ? `${R.icon} <b>${esc(R.name)}</b> <button class="sm" data-act="relicOff" data-i="${i}">빼기</button>` : '<span class="dim">빈 칸</span>'}</div>`;
  }).join('');
  const rows = RELICS.map((r, i) => {
    const got = (p.relics || []).includes(r.name);
    const need = Object.entries(r.mats).map(([k, n]) => { const have = p.mats[k] || 0; return `<span class="${have >= n ? 'up' : 'down'}">${MATERIALS[k].icon} ${esc(k)} ${have.toLocaleString()}/${n.toLocaleString()}</span>`; }).join(' · ');
    const btn = got
      ? Array.from({ length: RELIC_SLOTS }, (_, k) => `<button class="slotb${on[k] === r.name ? ' on' : ''}" data-act="relicSlot" data-i="${k}" data-k="${esc(r.name)}">${k + 1}</button>`).join('')
      : `<button class="go" data-act="makeRelic" data-i="${i}" ${canMakeRelic(r) ? '' : 'disabled'}>만들기</button>`;
    return `<div class="crow${got || canMakeRelic(r) ? '' : ' off'}">
      <div class="cname">${r.icon} ${esc(r.name)} ${got ? '<small class="up">보유중</small>' : '<small class="dim">보유하지 않음</small>'}<br><small>${esc(r.desc)}</small></div>
      <div class="cneed">${got ? '' : need}</div><div class="skb">${btn}</div></div>`;
  }).join('');
  return head(`${UI.npcName || '유물 제작소'}`) + `
    <div class="dim">레이드 보스 전리품 등으로 유물을 만들어 최대 ${RELIC_SLOTS}개까지 끼울 수 있어요. 끼운 유물만 효과가 있어요.</div>
    <div class="sslots">${slots}</div>
    <div class="clist">${rows}</div>`;
}

// ---------------- 안내인 ----------------
function guideHtml() {
  return head('안내인 하루') + `<div class="talk">
    <p>어서 와요, 모험가님! 나무검 한 자루로 시작이네요.</p>
    <p>🗺️ 마을 바로 앞이 <b>고블린 마을(1~5)</b>이에요.<br>
      · 고블린 마을 <b>가운데 구멍</b>으로 들어가면 <b>지하 동굴(5~10)</b> → 더 깊이 <b>심층 용암 호수(25~28)</b> → 맨 아래 <b>나락화(55)</b><br>
      · 고블린 마을 <b>오른쪽</b>으로 나가면 <b>푸른 색의 물</b>(연못). 연못에서도 동굴로 들어갈 수 있어요<br>
      · 연못을 지나면 <b>고대 사막(10~25)</b> → 오른쪽 <b>메이플 월드(28~35)</b> → 돌계단 위 <b>무사관(35~40)</b><br>
      · 사막에서 <b>왼쪽</b> 길은 <b>파라밤 빙하(40~45)</b> → <b>빙하의 일각지대(45~50)</b> → <b>겨울성 1·2·3관문(50~55)</b></p>
    <p>⛺ 무사관·파라밤 빙하·겨울성에는 <b>스폰 설정</b> 자리가 있어요. 가까이 가서 <b>F</b>를 누르면 쓰러졌을 때 거기서 다시 시작해요.</p>
    <p>💍 몬스터가 가끔 <b>장신구</b>를 떨어뜨려요. 가방에서 눌러 끼우면 체력·방어력이 올라요. <b>최대 3개</b>까지 낄 수 있어요.</p>
    <p>⚔️ <b>마우스 왼쪽 클릭</b>으로 공격, <b>Q</b>로 대쉬해서 피하세요 (마나 2). <b>스페이스</b>로 점프해서 턱을 오를 수 있어요. <b>E·R·T</b>는 기술, <b>1·2·3</b>은 아이템 칸이에요 (가방 → 아이템에서 체력·마나 포션, 텔레포터, 텔레포트 기록서, 마나 저장고 중 골라 끼워요).</p>
    <p>🎁 몬스터는 <b>재료</b>를 떨어뜨려요. 검은 떨어지지 않고, 대장장이에게 <b>재료와 골드</b>를 내고 <b>만들어야</b> 해요. 검은 20가지가 있어요.</p>
    <p>🔨 대장장이에게 <b>골드</b>를 주면 검을 강화할 수 있어요. 단계가 오를수록 성공 확률이 줄고, 실패하면 1칸 떨어지니 <b>강화 하락 방지권</b>을 챙기세요. 최고 단계는 없어요.</p>
    <p>📖 <b>B</b>를 누르면 몬스터 도감, <b>K</b>를 누르면 기술 도감이 열려요. 사냥터에 들어가면 <b>권장 레벨</b>이 떠요. 내 레벨이 그보다 낮으면 잡아도 경험치·골드·아이템이 안 나오고, 몬스터 이름이 빨갛게 보여요.</p>
    <p>✨ 기술은 몬스터를 잡거나 때리다가 확률로 얻어요. 많이 쓰면 <b>각성</b>해서 더 강한 기술이 돼요.</p>
    <p>⭐ 레벨이 오르면 <b>C</b>를 눌러 스탯 포인트를 찍으세요.</p>
    <p>👑 사냥터 안쪽 붉은 방에는 보스가 있어요. 겨울성은 관문 보스를 쓰러뜨려야 다음 문이 열려요.</p>
  </div>`;
}

function pauseHtml() {
  return head('일시정지') + `<div class="talk">
    <p>게임은 자동으로 저장돼요. 창을 닫은 뒤 <b>게임 화면을 클릭</b>하면 다시 시작해요.</p>
    <p>마우스 감도:
      ${['slow', 'normal', 'fast'].map((k, i) => `<button class="sm${G.sens === k ? ' on' : ''}" data-act="sens" data-k="${k}">${['느리게', '보통', '빠르게'][i]}</button>`).join('')}</p>
      <p>쉬프트락 (Shift): <button class="sm${G.shiftLock ? ' on' : ''}" data-act="shiftlock" data-k="on">켜기</button><button class="sm${G.shiftLock ? '' : ' on'}" data-act="shiftlock" data-k="off">끄기</button></p>
      ${ON.user ? `<p>채팅 (Enter로 쓰기): <button class="sm${chatOff() ? '' : ' on'}" data-act="chatSet" data-k="on">켜기</button><button class="sm${chatOff() ? ' on' : ''}" data-act="chatSet" data-k="off">끄기</button></p>` : ''}
    <button class="go" data-act="close">계속하기</button>
    <button class="go" data-act="title">시작 화면으로</button>
  </div>`;
}

// ---------------- 창 안 클릭 ----------------
export function bindWindow(onTitle) {
  const box = $('win-box');
  // 거래소 검색 칸: 칠 때마다 목록 다시 그리고 칸에 계속 쓰게
  const trSearch = (e) => {
    if (e.target.id !== 'tr-q' || e.isComposing) return; // 한글 조합 중에는 기다림
    const id = e.target.id;
    setTradeSearch(e.target.value);
    refresh();
    const q = $(id); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  };
  setMarketRedraw(() => { if (UI.open === 'trade') refresh(); });
  addEventListener('open-trade', () => { if (UI.open !== 'trade') openWin('trade'); });
  box.addEventListener('input', trSearch);
  box.addEventListener('compositionend', trSearch);
  box.addEventListener('click', (e) => {
    const p = G.player;
    const t = e.target.closest('[data-act],[data-bag],[data-eq],[data-acc],[data-sell],[data-smith]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'close') { closeWin(); return; }
    if (act === 'title') { closeWin(); onTitle(); return; }
    if (act === 'trTab') { UI.trTab = t.dataset.t; refresh(); return; }
    if (act && marketAct(act, t)) { refresh(); return; }
    if (act && tradeAct(act, t)) { refresh(); return; }
    if (t.dataset.bag != null) equipFromBag(+t.dataset.bag);
    else if (t.dataset.eq) { /* 검은 뺄 수 없어요 */ }
    else if (t.dataset.acc != null) unequipAcc(+t.dataset.acc);
    else if (t.dataset.sell != null) {
      const it = p.bag[+t.dataset.sell];
      if (it) { p.gold += Math.round(sellPrice(it) * sellMul()); p.bag.splice(+t.dataset.sell, 1); }
    } else if (t.dataset.smith != null) { UI.smithSel = smithList()[+t.dataset.smith].it; UI.smithMsg = ''; }
    else if (act === 'smithTab') { UI.smithTab = t.dataset.t; UI.smithMsg = ''; }
    else if (act === 'craft') doCraft(+t.dataset.i);
    else if (act === 'takeCraft') takeCraft();
    else if (act === 'combine') doCombine(+t.dataset.i);
    else if (act === 'dex') UI.dexSel = t.dataset.k;
    else if (act === 'skdex') UI.skSel = t.dataset.k;
    else if (act === 'useMany') { const id = t.dataset.k; if (!G.player.skills[id]) return; const before = new Set(Object.keys(G.player.skills)); useMany(id, 100); const nx = Object.keys(G.player.skills).find(n => !before.has(n) && SKILLS[n].from === id); if (nx) UI.skSel = nx; }
    else if (act === 'skTab') UI.skTab = t.dataset.t;
    else if (act === 'bagTab') UI.bagTab = t.dataset.t;
    else if (act === 'readBook') { const id = t.dataset.k; if (p.books[id] > 0 && !knows(id)) { p.books[id]--; learn(id, '스킬북을 읽었어요'); } }
    else if (act === 'dropBook') { const id = t.dataset.k; if (p.books[id] > 0) p.books[id]--; }
    else if (act === 'starter') { const id = t.dataset.id; p.starter = id; learn(id, '기초 기술'); closeWin(); return; }
    else if (act === 'unslot') clearSlot(t.dataset.type, +t.dataset.i);
    else if (act === 'soup') { useConsumable('soup'); }
    else if (act === 'hoewol') { useHoewol(); }
    else if (act === 'islot') { setItemSlot(+t.dataset.i, t.dataset.k || null); save(); }
    else if (act === 'sellMat') {
      const k = t.dataset.k, M = MATERIALS[k];
      const n = t.dataset.n === 'all' ? (p.mats[k] || 0) : Math.min(1, p.mats[k] || 0);
      if (n > 0 && M.sell != null) { p.mats[k] -= n; p.gold += Math.round(M.sell * n * (M.coin ? 1 : sellMul())); } // 골드 자루는 나비 넥타이 효과 없음 (골드 복사 방지)
    } else if (act === 'sellAllMats') {
      let got = 0;
      for (const k in p.mats) { const M = MATERIALS[k]; if (M && M.sell != null && !M.coin && p.mats[k] > 0) { got += M.sell * p.mats[k]; p.mats[k] = 0; } }
      got = Math.round(got * sellMul());
      p.gold += got;
      G.hooks.notify(got ? `재료를 ${got.toLocaleString()} G에 팔았어요` : '팔 재료가 없어요', '#ffd24a');
    } else if (act === 'world2') {
      if (p.world2Open || !world2Lack().length) {
        const first = !p.world2Open;
        p.world2Open = true;
        closeWin();
        goArea('lunaHall');
        save();
        G.hooks.notify(first ? '🌀 2세계에 왔어요! 여기는 루나아크 회관이에요' : '🌀 2세계 루나아크 회관', '#c48aff');
        return;
      }
    } else if (act === 'world1') {
      closeWin();
      goArea('portal1');
      save();
      G.hooks.notify('🌀 1세계 고대 사막으로 돌아왔어요', '#c48aff');
      return;
    } else if (act === 'enterRush') { closeWin(); enterRush(); return; }
    else if (act === 'enterLava') { closeWin(); enterLava(); return; }
    else if (act === 'enterDesert') { closeWin(); enterDesert(); return; }
    else if (act === 'enterWinter') { closeWin(); enterWinter(); return; }
    else if (act === 'enterGoblin') { closeWin(); enterGoblin(); return; }
    else if (act === 'buyToken') {
      const id = t.dataset.k, S = SKILLS[id];
      if (S && S.token && !knows(id) && p.tokens >= S.token) { p.tokens -= S.token; learn(id, '보스 러시 상점에서 샀어요'); }
    } else if (act === 'buySkill') {
      const id = t.dataset.k, S = SKILLS[id];
      if (S && S.price && !knows(id) && p.gold >= S.price) { p.gold -= S.price; learn(id, '상점에서 샀어요'); }
    } else if (act === 'buyMat') {
      const k = t.dataset.k, n = +t.dataset.n, M = MATERIALS[k];
      if (M.buy != null && p.gold >= M.buy * n) { p.gold -= M.buy * n; addMat(k, n); }
    }
    else if (act === 'sort') p.bag.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'weapon' ? -1 : 1) || b.q - a.q || b.tier - a.tier);
    else if (act === 'filter') UI.bagFilter = t.dataset.f;
    else if (act === 'sens') G.hooks.setSens(t.dataset.k);
    else if (act === 'shiftlock') G.hooks.setShiftLock(t.dataset.k === 'on');
    else if (act === 'chatSet') setChatOff(t.dataset.k === 'off');
    else if (act === 'stat') addStat(t.dataset.k);
    else if (act === 'stat5') for (let i = 0; i < 5; i++) addStat(t.dataset.k);
    else if (act === 'coreFeed') { const m = t.dataset.k, n = t.dataset.n === 'max' ? (p.mats[m] || 0) : +t.dataset.n; feedCore(p, m, n); }
    else if (act === 'slot') setSlot(+t.dataset.i, t.dataset.id);
    else if (act === 'useLuna') { const k = t.dataset.k; if (k === 'goldSoup') closeWin(); useLunaItem(k); if (k === 'tp' || k === 'spaceTp') { closeWin(); return; } }
    else if (act === 'combine2') { const c = CRAFTS2[+t.dataset.i]; UI.smithMsg = craft2(+t.dataset.i) ? `<span class="up">${esc(c.out)}을(를) 만들었어요!</span>` : ''; save(); }
    else if (act === 'combine1') { doCombine(+t.dataset.i); }
    else if (act === 'makeRelic') { makeRelic(+t.dataset.i); save(); }
    else if (act === 'relicSlot') { setRelic(+t.dataset.i, t.dataset.k); save(); }
    else if (act === 'relicOff') { clearRelic(+t.dataset.i); save(); }
    else if (act === 'sellLow') {
      const q = +t.dataset.q;
      let got = 0, n = 0;
      p.bag = p.bag.filter(it => { if (it.q < q && it.plus === 0) { got += sellPrice(it); n++; return false; } return true; });
      got = Math.round(got * sellMul());
      p.gold += got;
      G.hooks.notify(n ? `${n}개를 ${got} G에 팔았어요 (강화한 장비는 빼고)` : '팔 장비가 없어요', '#ffd24a');
    } else if (act === 'viewSword') UI.viewTier = +t.dataset.i;
    else if (act === 'enhance') doEnhance();
    else if (act === 'prot') { UI.useProtect = t.checked; return; }
    refresh();
  });
  box.addEventListener('contextmenu', (e) => {
    const t = e.target.closest('[data-bag]');
    e.preventDefault();
    if (!t) return;
    const it = G.player.bag[+t.dataset.bag];
    if (it) askConfirm(`${itemName(it)} [품질 ${it.q}]을(를) 버릴까요? (되돌릴 수 없어요)`).then(ok => {
      const k = G.player.bag.indexOf(it);
      if (ok && k >= 0) { G.player.bag.splice(k, 1); refresh(); }
    });
  });
  box.addEventListener('mousemove', (e) => {
    const t = e.target.closest('[data-bag],[data-eq],[data-acc],[data-sell],[data-smith]');
    if (!t) { hideTip(); return; }
    const p = G.player;
    let it, from;
    if (t.dataset.bag != null) { it = p.bag[+t.dataset.bag]; from = 'bag'; }
    else if (t.dataset.eq) { it = p.equip[t.dataset.eq]; from = 'equip'; }
    else if (t.dataset.acc != null) { it = p.acc[+t.dataset.acc]; from = 'acc'; }
    else if (t.dataset.sell != null) { it = p.bag[+t.dataset.sell]; from = 'sell'; }
    else { it = smithList()[+t.dataset.smith]?.it; from = 'smith'; }
    if (!it) { hideTip(); return; }
    showTip(tipHtml(it, from), e.clientX, e.clientY);
  });
  box.addEventListener('mouseleave', hideTip);
}
