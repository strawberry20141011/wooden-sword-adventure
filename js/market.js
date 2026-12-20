// 사람끼리 거래 (원작처럼 1:1 실시간 거래 창)
// 접속한 사람에게 거래 요청 → 상대가 수락하면 거래 창이 열림 → 서로 물건을 올림
// 둘 다 「수락」을 누르면 칸이 초록색이 되고 10초를 센 뒤 바뀜. 그 사이 물건을 바꾸면 수락이 풀림
import { G } from './state.js';
import { MATERIALS, CONSUMABLES, WEAPONS, ACCESSORIES } from './data.js';
import { itemName, itemIcon, CONS_ICON } from './loot.js';
import { notify } from './fx.js';
import { recalc } from './player.js';
import { ON } from './online.js';
import { save } from './save.js';

export const TRADE_LV = 50; // 원작 메뉴의 「거래 50Lv」
const COUNT = 10;           // 둘 다 수락하면 세는 초
const SLOTS = 12;

const M = {
  ch: null, people: {},      // 접속한 사람들 {id: {name, lv}}
  out: null,                 // 내가 보낸 요청 {to, name}
  with: null, name: '',      // 거래 중인 상대
  mine: [], theirs: [], myOk: false, theirOk: false,
  count: null, timer: 0, pick: null, msg: '',
};
let redraw = () => {};
export function setMarketRedraw(fn) { redraw = fn; }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString();
const okN = (n) => Number.isInteger(n) && n >= 1 && n <= 1e12;

// ---------- 물건 ----------
// {k:'m', name, n} 재료 · {k:'i', id, n} 포션·강방 · {k:'g', n} 골드 · {k:'b', item} 가방의 무기·장신구
function valid(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.k === 'm') return typeof e.name === 'string' && !!MATERIALS[e.name] && okN(e.n);
  if (e.k === 'i') return typeof e.id === 'string' && !!CONSUMABLES[e.id] && okN(e.n);
  if (e.k === 'g') return okN(e.n);
  if (e.k === 'b') {
    const it = e.item;
    if (!it || typeof it !== 'object') return false;
    const T = it.kind === 'weapon' ? WEAPONS : it.kind === 'acc' ? ACCESSORIES : null;
    const plus = it.plus || 0;
    return !!T && Number.isInteger(it.tier) && !!T[it.tier] && Number.isInteger(plus) && plus >= 0 && plus <= 50
      && typeof it.q === 'number' && it.q >= 0 && it.q <= 100;
  }
  return false;
}
const validList = (l) => Array.isArray(l) && l.length <= SLOTS && l.every(valid);
const icon = (e) => e.k === 'm' ? MATERIALS[e.name].icon : e.k === 'i' ? (CONS_ICON[e.id] || '🧪') : e.k === 'g' ? '💰' : itemIcon(e.item);
const nameOf = (e) => e.k === 'm' ? e.name : e.k === 'i' ? CONSUMABLES[e.id].name : e.k === 'g' ? '골드' : itemName(e.item);
const textOf = (e) => `${nameOf(e)}${e.k === 'b' ? ` (품질 ${Math.round(e.item.q)})` : ` ×${fmt(e.n)}`}`;
const clean = (e) => e.k === 'b' ? { k: 'b', item: { ...e.item } } : e.k === 'g' ? { k: 'g', n: e.n } : e.k === 'm' ? { k: 'm', name: e.name, n: e.n } : { k: 'i', id: e.id, n: e.n };
const sameThing = (a, b) => a.k === b.k && a.name === b.name && a.id === b.id;

function owned(k, v) {
  const p = G.player;
  if (k === 'm') return p.mats[v] || 0;
  if (k === 'i') return p.items[v] || 0;
  if (k === 'g') return p.gold || 0;
  return 0;
}
const stillHave = (e) => e.k === 'b' ? G.player.bag.includes(e.ref) : owned(e.k, e.k === 'm' ? e.name : e.id) >= e.n;
function take(e) {
  const p = G.player;
  if (e.k === 'm') { p.mats[e.name] -= e.n; if (p.mats[e.name] <= 0) delete p.mats[e.name]; }
  else if (e.k === 'i') p.items[e.id] -= e.n;
  else if (e.k === 'g') p.gold -= e.n;
  else { const i = p.bag.indexOf(e.ref); if (i >= 0) p.bag.splice(i, 1); }
}
function giveMe(e) {
  const p = G.player;
  if (e.k === 'm') p.mats[e.name] = (p.mats[e.name] || 0) + e.n;
  else if (e.k === 'i') p.items[e.id] = (p.items[e.id] || 0) + e.n;
  else if (e.k === 'g') p.gold = (p.gold || 0) + e.n;
  else p.bag.push({ ...e.item });
}

// ---------- 접속·메시지 ----------
const send = (t, to, extra = {}) => M.ch && M.ch.send({ type: 'broadcast', event: 'm', payload: { t, to, from: ON.user.id, name: ON.name, ...extra } });

export function joinLobby() {
  if (!ON.user || M.ch) return;
  M.ch = ON.sb.channel('lobby', { config: { presence: { key: ON.user.id }, broadcast: { self: false } } });
  M.ch.on('presence', { event: 'sync' }, () => {
    const st = M.ch.presenceState(), people = {};
    for (const [id, arr] of Object.entries(st)) if (id !== ON.user.id && arr[0]) people[id] = { name: String(arr[0].name || '?').slice(0, 12), lv: +arr[0].lv || 1 };
    M.people = people;
    if (M.with && !people[M.with]) endTrade('상대가 나갔어요');
    redraw();
  });
  M.ch.on('broadcast', { event: 'm' }, ({ payload }) => { if (payload && payload.to === ON.user.id) onMsg(payload); });
  M.ch.subscribe((s) => { if (s === 'SUBSCRIBED') M.ch.track({ name: ON.name, lv: G.player ? G.player.lv : 1 }); });
}
export function leaveLobby() {
  if (M.with) { send('cancel', M.with); endTrade(); }
  if (M.ch) { ON.sb.removeChannel(M.ch); M.ch = null; }
  M.people = {}; M.out = null; hideReq();
}
export function updateLobbyLv() { if (M.ch) M.ch.track({ name: ON.name, lv: G.player ? G.player.lv : 1 }); }

function onMsg(m) {
  const from = m.from, name = String(m.name || '?').slice(0, 12);
  if (m.t === 'req') {
    if (M.with || reqFrom) { send('ans', from, { ok: false, why: 'busy' }); return; }
    if (!G.player || G.player.lv < TRADE_LV) { send('ans', from, { ok: false, why: 'lv' }); return; }
    showReq(from, name);
  } else if (m.t === 'reqCancel') {
    if (reqFrom === from) hideReq();
  } else if (m.t === 'ans') {
    if (!M.out || M.out.to !== from) return;
    M.out = null;
    if (m.ok) startTrade(from, name);
    else { M.msg = m.why === 'busy' ? `${esc(name)}님은 지금 다른 거래 중이에요` : m.why === 'lv' ? `${esc(name)}님은 아직 ${TRADE_LV}레벨이 안 됐어요` : `${esc(name)}님이 거래를 거절했어요`; redraw(); }
  } else if (from === M.with) {
    if (m.t === 'offer') {
      if (!validList(m.items)) return;
      M.theirs = m.items; unAccept();
    } else if (m.t === 'ok') {
      M.theirOk = !!m.on && m.sig === sig(M.theirs, M.mine);
      checkCount();
    } else if (m.t === 'cancel') endTrade(`${esc(M.name)}님이 거래를 취소했어요`);
  }
}

// 받은 요청 (게임 화면 위에 뜸)
let reqFrom = null;
function showReq(from, name) {
  reqFrom = from;
  let el = document.getElementById('trade-req');
  if (!el) {
    el = document.createElement('div'); el.id = 'trade-req'; document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || !reqFrom) return;
      const f = reqFrom, n = el.dataset.name; hideReq();
      if (b.dataset.v === 'yes') { send('ans', f, { ok: true }); startTrade(f, n); }
      else send('ans', f, { ok: false });
    });
  }
  el.dataset.name = name;
  el.innerHTML = `🤝 <b>${esc(name)}</b>님이 거래를 요청했어요 <button data-v="yes">수락</button><button data-v="no">거절</button>`;
  el.classList.remove('hidden');
}
function hideReq() { reqFrom = null; document.getElementById('trade-req')?.classList.add('hidden'); }

// ---------- 거래 진행 ----------
const sig = (a, b) => JSON.stringify([a.map(clean), b.map(clean)]);
function startTrade(id, name) {
  M.with = id; M.name = name; M.mine = []; M.theirs = []; M.myOk = M.theirOk = false; M.count = null; M.pick = null; M.msg = '';
  window.dispatchEvent(new CustomEvent('open-trade'));
  redraw();
}
function endTrade(msg) {
  clearInterval(M.timer); M.timer = 0;
  M.with = null; M.mine = []; M.theirs = []; M.myOk = M.theirOk = false; M.count = null; M.pick = null;
  if (msg) { M.msg = msg; notify('🤝 ' + msg.replace(/<[^>]+>/g, ''), '#ffe9a0'); }
  redraw();
}
function unAccept() { M.myOk = false; M.theirOk = false; checkCount(); }
function sendOffer() { send('offer', M.with, { items: M.mine.map(clean) }); unAccept(); }
function checkCount() {
  if (M.myOk && M.theirOk) {
    if (M.count == null) {
      M.count = COUNT;
      M.timer = setInterval(() => {
        M.count--;
        const el = document.querySelector('.tw-count');
        if (el) el.textContent = M.count;
        if (M.count <= 0) finish();
      }, 1000);
    }
  } else { clearInterval(M.timer); M.timer = 0; M.count = null; }
  redraw();
}
function finish() {
  clearInterval(M.timer); M.timer = 0;
  if (!M.mine.every(stillHave)) { send('cancel', M.with); endTrade('올린 물건이 모자라서 거래가 취소됐어요'); return; }
  const got = M.theirs, gave = M.mine, who = M.name;
  gave.forEach(take); got.forEach(giveMe);
  recalc(G.player); save();
  endTrade();
  M.msg = `${esc(who)}님과 거래했어요! 받은 것: ${got.map(e => esc(textOf(e))).join(', ') || '없음'}`;
  notify(`🤝 ${who}님과 거래 완료`, '#9fffb0');
  redraw();
}

// ---------- 창 ----------
function invCells() {
  const p = G.player, out = [];
  const used = (k, v) => M.mine.filter(e => e.k === k && (e.name === v || e.id === v)).reduce((s, e) => s + e.n, 0);
  const cell = (k, v, ic, nm, n) => `<div class="tw-cell" data-act="twPick" data-k="${k}" data-v="${esc(v)}" title="${esc(nm)}"><span class="ic">${ic}</span><small>${esc(nm)}</small>${n != null ? `<b>×${fmt(n)}</b>` : ''}</div>`;
  if (p.gold - used('g') > 0) out.push(cell('g', '', '💰', '골드', p.gold - used('g')));
  for (const [id, c] of Object.entries(p.items)) { const n = c - used('i', id); if (n > 0 && CONSUMABLES[id]) out.push(cell('i', id, CONS_ICON[id] || '🧪', CONSUMABLES[id].name, n)); }
  for (const [nm, c] of Object.entries(p.mats)) { const n = c - used('m', nm); if (n > 0 && MATERIALS[nm]) out.push(cell('m', nm, MATERIALS[nm].icon, nm, n)); }
  p.bag.forEach((it, i) => { if (!M.mine.some(e => e.ref === it)) out.push(cell('b', String(i), itemIcon(it), itemName(it), null)); });
  return out.join('') || '<div class="dim">가진 게 없어요</div>';
}
const offerCells = (l, mine) => l.map((e, i) => `<div class="tw-cell"${mine ? ` data-act="twDel" data-i="${i}" title="눌러서 빼기"` : ` title="${esc(textOf(e))}"`}><span class="ic">${icon(e)}</span><small>${esc(nameOf(e))}</small>${e.k !== 'b' ? `<b>×${fmt(e.n)}</b>` : `<b>품질 ${Math.round(e.item.q)}</b>`}</div>`).join('');

export function marketHtml() {
  if (!ON.user) return '<div class="dim">로그인해야 사람끼리 거래를 할 수 있어요</div>';
  const p = G.player;
  const msg = M.msg ? `<div class="trmsg">${M.msg}</div>` : '';
  if (!M.with) {
    const list = Object.entries(M.people).sort((a, b) => b[1].lv - a[1].lv).map(([id, o]) => {
      const can = p.lv >= TRADE_LV && o.lv >= TRADE_LV && !M.out;
      return `<div class="trrow"><span class="tri">👤</span><div class="trt"><b>${esc(o.name)}</b> <small class="dim">Lv ${o.lv}</small></div>
        <div class="skb"><button class="sm" data-act="twReq" data-id="${esc(id)}" ${can ? '' : 'disabled'}>${M.out && M.out.to === id ? '요청 보냄…' : '거래 요청'}</button></div></div>`;
    }).join('') || `<div class="dim">${M.ch ? '지금 접속한 사람이 없어요' : '연결하는 중…'}</div>`;
    return `${msg}<div class="sub">거래는 ${TRADE_LV}레벨부터 할 수 있어요${p.lv < TRADE_LV ? ` (지금 Lv ${p.lv})` : ''} · 접속한 사람에게 거래를 요청하세요</div>
      ${M.out ? `<div class="trtop">${esc(M.out.name)}님의 대답을 기다리는 중… <button class="sm" data-act="twReqCancel">요청 취소</button></div>` : ''}
      <div class="trlist">${list}</div>`;
  }
  let pick = '';
  if (M.pick) {
    const { k, v, max } = M.pick;
    const nm = k === 'g' ? '골드' : k === 'm' ? v : CONSUMABLES[v].name;
    pick = `<div class="tw-pick"><b>${esc(nm)}</b><div class="dim">${fmt(max)}개 보유</div>
      <input id="tw-n" type="number" min="1" max="${max}" value="1"><div><button class="sm ok" data-act="twPut">넣기</button> <button class="sm no" data-act="twPickNo">취소</button></div></div>`;
  }
  return `${msg}<div class="tw">
    <div class="tw-inv"><div class="tw-h">내 인벤토리</div><div class="tw-grid">${invCells()}</div></div>
    <div class="tw-mid">
      <div class="tw-h">${esc(M.name)}</div>
      <div class="tw-box${M.theirOk ? ' ok' : ''}">${offerCells(M.theirs, false)}</div>
      <div class="tw-row"><b>${esc(ON.name)}</b><span class="tw-count">${M.count ?? ''}</span>
        <button class="tw-yes${M.myOk ? ' on' : ''}" data-act="twOk">수락</button><button class="tw-no" data-act="twCancel">취소</button></div>
      <div class="tw-box${M.myOk ? ' ok' : ''}">${offerCells(M.mine, true)}</div>
      <div class="sub">물건을 누르면 올라가고, 올린 것을 누르면 빠져요 · 둘 다 수락하면 ${COUNT}초 뒤에 바뀌어요</div>
    </div>${pick}</div>`;
}

export function marketAct(act, t) {
  if (!act || !act.startsWith('tw')) return false;
  const p = G.player;
  if (act === 'twReq') {
    const id = t.dataset.id, o = M.people[id];
    if (!o || M.out || M.with) return true;
    M.out = { to: id, name: o.name }; M.msg = '';
    send('req', id);
    setTimeout(() => { if (M.out && M.out.to === id) { send('reqCancel', id); M.out = null; M.msg = `${esc(o.name)}님이 대답하지 않았어요`; redraw(); } }, 20000);
    return true;
  }
  if (act === 'twReqCancel') { if (M.out) send('reqCancel', M.out.to); M.out = null; return true; }
  if (!M.with) return true;
  if (act === 'twPick') {
    if (M.mine.length >= SLOTS) { M.msg = `${SLOTS}칸까지만 올릴 수 있어요`; return true; }
    const k = t.dataset.k, v = t.dataset.v;
    if (k === 'b') { const it = p.bag[+v]; if (it) { M.mine.push({ k: 'b', item: { ...it }, ref: it }); sendOffer(); } return true; }
    const max = owned(k, v) - M.mine.filter(e => e.k === k && (e.name === v || e.id === v)).reduce((s, e) => s + e.n, 0);
    if (max > 0) M.pick = { k, v, max };
    return true;
  }
  if (act === 'twPickNo') { M.pick = null; return true; }
  if (act === 'twPut') {
    const n = Math.floor(+document.getElementById('tw-n')?.value || 0);
    const { k, v, max } = M.pick || {};
    M.pick = null;
    if (!k || !okN(n) || n > max) { M.msg = '개수를 1부터 가진 만큼까지 넣어 주세요'; return true; }
    const e = k === 'g' ? { k: 'g', n } : k === 'm' ? { k: 'm', name: v, n } : { k: 'i', id: v, n };
    const same = M.mine.find(x => sameThing(x, e));
    if (same) same.n += n; else M.mine.push(e);
    M.msg = ''; sendOffer();
    return true;
  }
  if (act === 'twDel') { M.mine.splice(+t.dataset.i, 1); sendOffer(); return true; }
  if (act === 'twOk') {
    if (!M.mine.every(stillHave)) { M.msg = '올린 물건이 모자라요'; return true; }
    M.myOk = !M.myOk;
    send('ok', M.with, { on: M.myOk, sig: sig(M.mine, M.theirs) });
    checkCount();
    return true;
  }
  if (act === 'twCancel') { send('cancel', M.with); endTrade('거래를 취소했어요'); return true; }
  return true;
}
export const inTrade = () => !!M.with;
export function cancelTrade() { if (M.with) { send('cancel', M.with); endTrade('거래를 취소했어요'); } }
