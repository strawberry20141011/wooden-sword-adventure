// 사람끼리 거래 게시판: 내놓을 것을 올리면 (가방에서 빠져서 맡겨짐) 다른 사람이 원하는 것을 주고 가져감
// 올린 사람은 다음에 거래 창을 열 때 대가를 자동으로 받아요
import { G } from './state.js';
import { MATERIALS, CONSUMABLES, WEAPONS, ACCESSORIES } from './data.js';
import { itemName, itemIcon, CONS_ICON } from './loot.js';
import { notify } from './fx.js';
import { recalc } from './player.js';
import { ON } from './online.js';
import { save } from './save.js';

const M = { tab: 'board', list: [], mine: [], give: [], want: [], msg: '', loading: false, loaded: 0, q: '' };
let redraw = () => {};
export function setMarketRedraw(fn) { redraw = fn; }

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString();
const MAX_N = 1e12;
const okN = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_N;

// ---------- 물건 한 줄 ----------
// {k:'m', name, n} 재료 · {k:'i', id, n} 포션·강방 같은 소모품 · {k:'g', n} 골드 · {k:'b', item} 가방의 무기·장신구
function valid(e) {
  if (!e || typeof e !== 'object') return false;
  if (e.k === 'm') return typeof e.name === 'string' && !!MATERIALS[e.name] && okN(e.n);
  if (e.k === 'i') return typeof e.id === 'string' && !!CONSUMABLES[e.id] && okN(e.n);
  if (e.k === 'g') return okN(e.n);
  if (e.k === 'b') {
    const it = e.item;
    if (!it || typeof it !== 'object') return false;
    const T = it.kind === 'weapon' ? WEAPONS : it.kind === 'acc' ? ACCESSORIES : null;
    return !!T && Number.isInteger(it.tier) && !!T[it.tier] && Number.isInteger(it.plus || 0) && (it.plus || 0) >= 0 && (it.plus || 0) <= 50
      && typeof it.q === 'number' && it.q >= 0 && it.q <= 100;
  }
  return false;
}
const validList = (l) => Array.isArray(l) && l.length > 0 && l.length <= 10 && l.every(valid);

function label(e) {
  if (e.k === 'm') return `${MATERIALS[e.name].icon} ${esc(e.name)} ×${fmt(e.n)}`;
  if (e.k === 'i') return `${CONS_ICON[e.id] || '🧪'} ${esc(CONSUMABLES[e.id].name)} ×${fmt(e.n)}`;
  if (e.k === 'g') return `💰 ${fmt(e.n)} G`;
  return `${itemIcon(e.item)} ${esc(itemName(e.item))} <small class="dim">(품질 ${Math.round(e.item.q)})</small>`;
}
const labels = (l) => l.map(label).join(' · ');

function have(e) {
  const p = G.player;
  if (e.k === 'm') return (p.mats[e.name] || 0) >= e.n;
  if (e.k === 'i') return (p.items[e.id] || 0) >= e.n;
  if (e.k === 'g') return (p.gold || 0) >= e.n;
  return false; // 무기·장신구는 받고 싶은 것으로 못 고름
}
function take(e) {
  const p = G.player;
  if (e.k === 'm') { p.mats[e.name] -= e.n; if (p.mats[e.name] <= 0) delete p.mats[e.name]; }
  else if (e.k === 'i') p.items[e.id] -= e.n;
  else if (e.k === 'g') p.gold -= e.n;
  else if (e.k === 'b') { const i = p.bag.indexOf(e.ref); if (i >= 0) p.bag.splice(i, 1); }
}
function giveMe(e) {
  const p = G.player;
  if (e.k === 'm') p.mats[e.name] = (p.mats[e.name] || 0) + e.n;
  else if (e.k === 'i') p.items[e.id] = (p.items[e.id] || 0) + e.n;
  else if (e.k === 'g') p.gold = (p.gold || 0) + e.n;
  else if (e.k === 'b') p.bag.push({ ...e.item });
}
const clean = (e) => e.k === 'b' ? { k: 'b', item: e.item } : e.k === 'g' ? { k: 'g', n: e.n } : e.k === 'm' ? { k: 'm', name: e.name, n: e.n } : { k: 'i', id: e.id, n: e.n };

// ---------- 서버 ----------
async function rpc(fn, args) {
  const { data, error } = await ON.sb.rpc(fn, args);
  if (error) throw error;
  return data;
}
export async function loadMarket() {
  if (!ON.user || M.loading) return;
  M.loading = true; redraw();
  try {
    const [open, mine] = await Promise.all([
      ON.sb.from('offers').select('*').eq('status', 'open').order('created_at', { ascending: false }).limit(200),
      ON.sb.from('offers').select('*').eq('seller', ON.user.id).in('status', ['open', 'taken']).order('created_at', { ascending: false }),
    ]);
    if (open.error || mine.error) throw open.error || mine.error;
    M.list = open.data.filter(o => o.seller !== ON.user.id && validList(o.give) && validList(o.want));
    M.mine = mine.data;
    // 누가 가져간 내 거래: 대가 받기
    for (const o of M.mine.filter(o => o.status === 'taken')) {
      try {
        const r = await rpc('claim_offer', { p_id: o.id });
        if (validList(r.want)) r.want.forEach(giveMe);
        notify(`🤝 ${r.buyer || '누군가'}님이 거래했어요! 받은 것: ${r.want.map(e => label(e).replace(/<[^>]+>/g, '')).join(', ')}`, '#9fffb0');
      } catch (e) { console.warn(e); }
    }
    if (M.mine.some(o => o.status === 'taken')) { M.mine = M.mine.filter(o => o.status === 'open'); recalc(G.player); save(); }
    M.loaded = Date.now();
  } catch (e) {
    console.warn(e); M.msg = '거래 목록을 못 불러왔어요';
  }
  M.loading = false; redraw();
}

// ---------- 창 ----------
function giveOptions() {
  const p = G.player, o = [];
  for (const [n, c] of Object.entries(p.mats)) if (c > 0 && MATERIALS[n]) o.push([`m|${n}`, `${MATERIALS[n].icon} ${n} (${fmt(c)}개)`]);
  for (const [id, c] of Object.entries(p.items)) if (c > 0 && CONSUMABLES[id]) o.push([`i|${id}`, `${CONS_ICON[id] || '🧪'} ${CONSUMABLES[id].name} (${fmt(c)}개)`]);
  if (p.gold > 0) o.push(['g|', `💰 골드 (${fmt(p.gold)} G)`]);
  p.bag.forEach((it, i) => { if (!M.give.some(g => g.ref === it)) o.push([`b|${i}`, `${itemIcon(it)} ${itemName(it)} (품질 ${Math.round(it.q)})`]); });
  return o;
}
function wantOptions() {
  const o = [['g|', '💰 골드']];
  for (const id of Object.keys(CONSUMABLES)) o.push([`i|${id}`, `${CONS_ICON[id] || '🧪'} ${CONSUMABLES[id].name}`]);
  for (const n of Object.keys(MATERIALS)) o.push([`m|${n}`, `${MATERIALS[n].icon} ${n}`]);
  return o;
}
const sel = (id, opts) => `<select id="${id}" class="mkt-sel">${opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`;
const pick = (l, side) => l.map((e, i) => `<span class="mkt-chip">${label(e)} <button class="sm" data-act="mkDel" data-side="${side}" data-i="${i}">✕</button></span>`).join('') || '<span class="dim">아직 없음</span>';

export function marketHtml() {
  if (!ON.user) return '<div class="dim">로그인해야 사람끼리 거래를 할 수 있어요</div>';
  if (!M.loaded && !M.loading) setTimeout(loadMarket, 0);
  const tb = (k, t) => `<button class="sm${M.tab === k ? ' on' : ''}" data-act="mkTab" data-t="${k}">${t}</button>`;
  let body = '';
  if (M.tab === 'board') {
    const q = M.q.trim();
    const list = M.list.filter(o => !q || JSON.stringify(o.give).includes(q) || o.seller_name.includes(q));
    body = `<div class="trtop"><input id="mk-q" class="trq" placeholder="물건·사람 이름 검색" value="${esc(M.q)}"> <button class="sm" data-act="mkReload">🔄 새로 보기</button></div>
      <div class="trlist">${list.map(o => {
        const ok = o.want.every(have);
        return `<div class="trrow"><span class="tri">🤝</span>
          <div class="trt"><b>${esc(o.seller_name)}</b>님이 내놓음: ${labels(o.give)}<br><small class="trd">원하는 것: ${labels(o.want)}</small></div>
          <div class="skb"><button class="sm" data-act="mkAccept" data-id="${o.id}" ${ok ? '' : 'disabled title="원하는 것이 모자라요"'}>거래하기</button></div></div>`;
      }).join('') || `<div class="dim">${M.loading ? '불러오는 중…' : '올라온 거래가 없어요'}</div>`}</div>`;
  } else if (M.tab === 'mine') {
    body = `<div class="trlist">${M.mine.map(o => `<div class="trrow"><span class="tri">📦</span>
        <div class="trt">내놓음: ${labels(o.give)}<br><small class="trd">원하는 것: ${labels(o.want)}</small></div>
        <div class="skb"><button class="sm" data-act="mkCancel" data-id="${o.id}">내리기</button></div></div>`).join('')
      || `<div class="dim">${M.loading ? '불러오는 중…' : '올린 거래가 없어요'}</div>`}</div>
      <div class="sub">누가 거래하면 다음에 이 창을 열 때 대가가 자동으로 들어와요. 내리면 맡긴 물건이 돌아와요</div>`;
  } else {
    body = `<div class="mkt-post">
      <div><b>내놓을 것</b> (가방에서 빠져서 거래가 끝날 때까지 맡겨져요)<br>${sel('mk-gs', giveOptions())} <input id="mk-gn" class="mkt-n" type="number" min="1" value="1"> <button class="sm" data-act="mkAddG">넣기</button><div class="mkt-chips">${pick(M.give, 'g')}</div></div>
      <div><b>받고 싶은 것</b><br>${sel('mk-ws', wantOptions())} <input id="mk-wn" class="mkt-n" type="number" min="1" value="1"> <button class="sm" data-act="mkAddW">넣기</button><div class="mkt-chips">${pick(M.want, 'w')}</div></div>
      <button data-act="mkPost" ${M.give.length && M.want.length ? '' : 'disabled'}>📤 거래 올리기</button></div>`;
  }
  return `<div class="tabs">${tb('board', '🏪 올라온 거래')}${tb('mine', `📦 내가 올린 것 (${M.mine.length})`)}${tb('post', '📤 거래 올리기')}</div>
    ${M.msg ? `<div class="trmsg">${M.msg}</div>` : ''}${body}`;
}

function addPick(side) {
  const p = G.player;
  const [k, v] = (document.getElementById(side === 'g' ? 'mk-gs' : 'mk-ws')?.value || '').split('|');
  const n = Math.floor(+document.getElementById(side === 'g' ? 'mk-gn' : 'mk-wn')?.value || 0);
  const list = side === 'g' ? M.give : M.want;
  if (!k) return;
  if (list.length >= 10) { M.msg = '10가지까지만 넣을 수 있어요'; return; }
  let e;
  if (k === 'b') { const it = p.bag[+v]; if (!it) return; e = { k: 'b', item: { ...it }, ref: it }; }
  else {
    if (!okN(n)) { M.msg = '개수를 1 이상으로 넣어 주세요'; return; }
    e = k === 'g' ? { k: 'g', n } : k === 'm' ? { k: 'm', name: v, n } : { k: 'i', id: v, n };
    const same = list.find(x => x.k === e.k && x.name === e.name && x.id === e.id);
    if (same) { same.n += n; e = null; }
  }
  if (e) list.push(e);
  if (side === 'g') { // 가진 것보다 많이 못 내놓음
    const bad = M.give.find(x => x.k !== 'b' && !have(x));
    if (bad) { M.msg = '가진 것보다 많이 내놓을 수 없어요'; if (e) M.give.pop(); else bad.n -= n; return; }
  }
  M.msg = '';
}

export function marketAct(act, t) {
  if (!act || !act.startsWith('mk')) return false;
  if (act === 'mkTab') { M.tab = t.dataset.t; M.msg = ''; return true; }
  if (act === 'mkReload') { M.msg = ''; loadMarket(); return true; }
  if (act === 'mkAddG') { addPick('g'); return true; }
  if (act === 'mkAddW') { addPick('w'); return true; }
  if (act === 'mkDel') { (t.dataset.side === 'g' ? M.give : M.want).splice(+t.dataset.i, 1); return true; }
  if (act === 'mkPost') { post(); return true; }
  if (act === 'mkAccept') { accept(+t.dataset.id); return true; }
  if (act === 'mkCancel') { cancel(+t.dataset.id); return true; }
  return true;
}
export function setMarketSearch(v) { M.q = v; }

async function post() {
  const give = M.give, want = M.want.map(clean);
  if (!give.length || !want.length) return;
  if (give.some(e => e.k !== 'b' && !have(e)) || give.some(e => e.k === 'b' && !G.player.bag.includes(e.ref))) { M.msg = '내놓을 것이 모자라요'; redraw(); return; }
  give.forEach(take); recalc(G.player); save();
  M.msg = '올리는 중…'; redraw();
  try {
    await rpc('post_offer', { p_give: give.map(clean), p_want: want });
    M.give = []; M.want = []; M.msg = '거래를 올렸어요!'; M.tab = 'mine';
    save();
    await loadMarket();
  } catch (e) {
    console.warn(e);
    give.forEach(giveMe); recalc(G.player); save(); // 실패하면 돌려줌
    M.give = []; M.msg = /too many/.test(e.message) ? '거래는 20개까지만 올릴 수 있어요' : '거래를 올리지 못했어요';
  }
  redraw();
}

async function accept(id) {
  const o = M.list.find(x => x.id === id);
  if (!o || !o.want.every(have)) return;
  M.msg = '거래하는 중…'; redraw();
  try {
    const r = await rpc('accept_offer', { p_id: id });
    if (!validList(r.give) || !validList(r.want)) throw new Error('bad');
    r.want.forEach(take); r.give.forEach(giveMe); recalc(G.player); save();
    M.msg = `거래했어요! 받은 것: ${labels(r.give)}`;
    notify(`🤝 ${o.seller_name}님과 거래했어요`, '#9fffb0');
  } catch (e) {
    console.warn(e); M.msg = '이미 다른 사람이 가져갔거나 내려간 거래예요';
  }
  M.list = M.list.filter(x => x.id !== id);
  redraw();
}

async function cancel(id) {
  M.msg = '내리는 중…'; redraw();
  try {
    const give = await rpc('cancel_offer', { p_id: id });
    if (validList(give)) give.forEach(giveMe);
    recalc(G.player); save();
    M.msg = '거래를 내리고 맡긴 물건을 돌려받았어요';
  } catch (e) {
    console.warn(e); M.msg = '이미 누가 거래한 것 같아요. 새로 보기를 눌러 보세요';
  }
  await loadMarket();
}
