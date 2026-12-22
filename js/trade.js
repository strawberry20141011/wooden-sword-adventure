// 거래소 (혼자용): Funsoft 제없알 가치표 12월 14일 값 그대로, 돈 = 강방(강화 하락 방지권)
// 범위 값은 가운데값, "N개당 1강방"은 N개 묶음, 소수 값은 정수 강방이 되도록 묶음
import { G } from './state.js';
import { SKILLS, MONSTERS, WEAPONS, CRAFTS, ACCESSORIES, MATERIALS } from './data.js';
import { makeWeapon, makeAcc, rollQuality } from './loot.js';
import { notify } from './fx.js';

// [이름, 묶음 값(강방), 묶음 개수, 특이사항, 게임 속 연결]
// 연결: 'm:재료' 재료 / 'w:번호' 무기(노강) / 's:기술' 스킬북 / 없으면 거래품 보관함
const CATS = [
  ['skin', '⭐ 스킨', '🎨', [
    ['칙칙박사 스킨', 3000], ['1주년 스킨', 3000, 1, '3000강방+'], ['골렘 스킨', 45000], ['청새치 스킨', 20000, 1, '20000강방+'],
  ]],
  ['weapon', '⚔️ 무기 (노강)', '🗡️', [
    ['프론', 120, 1, '프로스트론', 'w:27'], ['용화도', 150, 1, '', 'w:26'], ['벚꽃도', 40, 1, '', 'w:23'], ['급사의 파훼', 30, 1, '', 'w:25'], ['천멸추', 15, 1, '', 'w:22'], ['저주혈검', 7, 1, '', 'w:21'],
    ['겨울성의 재보', 7, 1, '게임 무기로 들어옴 (강화 0)', 'w:19'],
    ['얼음창', 750, 1, '', 'w:30'], ['부서진 빙하', 750, 1, '', 'w:29'], ['혹한의 대검', 750, 1, '', 'w:31'], ['망각의 집행자', 126000, 1, '키트·노강', 'w:28'],
  ]],
  ['skill', '📜 스킬', '📘', [
    ['낙화참', 125, 1, '', 's:낙화참'], ['회전참수', 30, 1, '흡풍월참 각성 전', 's:회전참수'], ['검기', 30, 1, '마나 1000', 's:검기'],
    ['알없스', 5, 1, '알 수 없음', 's:알 수 없음'], ['아이스픽', 3, 1, '법사 계열', 's:아이스 픽'], ['일점집중', 500000, 1, '', 's:일점 집중'],
    ['일섬', 1, 1, '', 's:일섬'], ['선혈슬래시', 100000, 1, '', 's:선혈 슬래쉬'], ['황금 망각의 스프', 1, 1, '무제한으로 쓸 수 있다'],
    ['멍멍이와 토리', 120, 1, '체력 100% 확정 회복'], ['마결', 150], ['발걸음', 250], ['공간찢기', 1150, 1, '', 's:공간 찢기'],
    ['사예', 1500, 1, '', 's:사예'], ['할퀴기', 2300, 1, '', 's:할퀴기'], ['뇌창', 135000, 1, '', 's:뇌창'],
    ['처형', 550, 1, '겨울성의 처형', 's:겨울성의 처형'], ['파결', 550, 1, '파괴 결정', 's:파괴 결정'], ['기자', 1500, 1, '기자의 대결계', 's:기자의 대결계'],
  ]],
  ['raid', '🐉 레이드 · 전리품', '🐉', [
    ['급류', 1500, 1, '스킬', 's:급류'], ['회월핵', 3850, 1, '흡풍월참을 진화시킬 수 있다'], ['포쇄결박', 150, 1, '스킬', 's:포쇄결박'],
    ['포세이돈의 축복 (악세)', 3150, 1, '99품 이상'], ['낙뢰', 400, 1, '월보를 잡으면 얻는 스킬', 's:낙뢰'], ['용력석', 70],
    ['오웬의 집합체', 375], ['심연의 정수', 550, 1, '아틀 드랍'], ['혹한의 결정', 900], ['충격파', 75, 1, '스킬', 's:충격파'],
    ['심홍의 정수', 75, 1, '화신 레이드'], ['여왕의 빙핵', 900, 1, '시아 드랍'], ['한철', 190, 1, '핏빛 드랍', 'm:한철'], ['브라키온 집게', 215, 1, '아틀 드랍'],
    ['마력 핵', 90, 1, '시아 드랍'], ['심연 융합체', 210, 1, '아틀 드랍'], ['영원의 서리결정', 900, 1, '시아 드랍'], ['황혼의 파편', 75, 1, '화신 레이드'],
    ['오래된 저주 껍데기', 210, 1, '', 'm:오래된 저주 껍데기'], ['저주핵', 30, 1, '크람푸스', 'm:저주 핵'], ['저주받은 껍질', 25, 1, '크람푸스'], ['1M 코인', 32, 1, '1m 골드 자루', 'm:1m 골드 자루'], ['잿빛 심장석', 40, 1, '화신 레이드'],
    ['여왕의 반지', 15, 1, '97품 이상', 'a:여왕의 반지:97'], ['마그마코어', 1, 1, '', 'm:마그마 코어'], ['골렘코어', 1, 2, '', 'm:골렘 코어'], ['데저트코어', 1, 4, '', 'm:데저트 코어'],
    ['붉은 갑각', 23, 20, '아틀란티스'], ['분홍 껍질', 2, 3], ['파랑 껍질', 2, 3], ['공간 티끌', 4, 15], ['심연 티끌', 2, 3],
    ['1관문 열쇠', 3], ['2관문 열쇠', 3], ['3관문 열쇠', 3], ['파라다이스 수장의 인정', 3, 1, '', 'm:파라다이스 수장의 인정'], ['바목', 100000, 1, '91품 이상'],
  ]],
  ['mat', '🧱 재료', '🧱', [
    ['에테르', 45, 1, '코어 재료', 'm:에테르'], ['태초의 암석', 35, 2, '', 'm:태초의 암석'],
    ['태전 (태초의 전기)', 4, 1, '', 'm:태초의 전기'], ['태광 (태초의 광물)', 4, 1, '', 'm:태초의 광물'], ['태빛 (태초의 빛)', 4, 1, '', 'm:태초의 빛'],
    ['빙활', 70], ['찬조껌', 7, 2], ['프로스티 정수', 4, 1, '', 'm:프로스티 정수'], ['청화', 5, 2, '', 'm:청화'], ['조화석', 1, 6, '', 'm:조화석'], ['저주', 1, 10, '', 'm:저주'], ['마력정수', 4, 7, '', 'm:마력 정수'],
    ['눈송이', 1, 4], ['바닷물', 49, 4], ['고블린코어', 1, 10, '', 'm:고블린 코어'], ['알없종', 1, 10, '알 수 없는 종이', 'm:알 수 없는 종이'],
    ['다이아', 1, 12, '', 'm:다이아몬드'], ['늑대이빨', 2, 7, '', 'm:늑대 이빨'], ['털가죽', 2, 19, '', 'm:털가죽'], ['벚꽃', 1, 25, '', 'm:벚꽃'], ['마나석', 1, 45, '', 'm:마나석'],
    ['가죽', 1, 100, '', 'm:가죽'], ['천', 1, 500, '', 'm:천'], ['금', 1, 1000, '', 'm:금'], ['철', 1, 6000, '', 'm:철'], ['돌', 1, 12000, '', 'm:돌'],
    ['망각석', 31, 20], ['천신조', 800], ['용린 파편', 1, 15], ['빙하', 37, 10, '', 'm:빙하'], ['정련된 망각석', 4], ['망손', 3150], ['망정', 375],
    ['기억의 파편', 5500], ['용정', 900, 1, '용력석 10개 값'], ['칼손', 525], ['메모리 코어', 21], ['공상', 1750], ['망기설', 2250],
    ['사심', 3250], ['어둠', 4, 1, '', 'm:어둠'], ['기억결정', 250], ['심해의 파편', 5, 4], ['정적의 조각', 1], ['심해결정', 20], ['망각의 핵', 4500],
    ['용석', 190], ['용파', 5, 2], ['고목', 2100], ['용린', 20], ['망각의 보석', 375], ['고목파', 200], ['빛나는 마나원석', 190],
    ['망핵', 4250], ['흑요석', 3750],
  ]],
  ['use', '🎟️ 소모품 · 티켓', '🎟️', [
    ['품질 리롤권', 5000], ['품질 상향권', 10000, 1, '10000강방+'], ['칼드라크 상자', 445, 2], ['파수일기', 100], ['선사일기', 75],
    ['겨울 레이드 티켓', 50], ['용암 레이드 티켓', 9, 2], ['심연의 파동 키트', 4250], ['수장일기', 75], ['심끝키트', 15000, 1, '15000강방+'],
    ['망집키트', 121000], ['빙관키트', 6000], ['고낚키트', 1100], ['맹습키트', 5500], ['바심', 27500], ['텔포클', 7000, 1, '7000강방+'], ['천신키트', 95000],
  ]],
  ['pass', '💎 게임패스 · 기타', '💎', [
    ['밤낫 세트', 59000], ['유물 추가 장착', 15000, 1, '15000강방+'], ['알플증', 10000, 1, '알파 플레이어 증표'], ['VIP 겜패스', 2750],
    ['2배 드롭 겜패스', 6500], ['황망', 900], ['제작시간 단축', 1750], ['월보소환', 650, 1, '한 판당'], ['스킨 프리 체인지', 1500],
  ]],
];
export const TRADE = CATS.flatMap(([cat, , icon, rows]) => rows.map(([name, g, n = 1, note = '', link = '']) => ({ name, g, n, note, link, cat, icon })));
// 게임에 생긴 2세계 아이템 (이름이 같은 것 + 거래소 줄임말)
const MORE_LINK = {
  '황망': 'i:goldSoup', '선사일기': 'm:선혈 사무라이의 일기', '회월핵': 'm:회월핵', '용력석': 'm:용력석', '오웬의 집합체': 'm:오웬의 집합체', '심연의 정수': 'm:심연의 정수', '마력 핵': 'm:마력 핵', '붉은 갑각': 'm:붉은 갑각',
  '분홍 껍질': 'm:분홍 껍질', '파랑 껍질': 'm:파랑 껍질', '공간 티끌': 'm:공간 티끌', '심연 티끌': 'm:심연 티끌', '1관문 열쇠': 'm:1관문 열쇠', '2관문 열쇠': 'm:2관문 열쇠',
  '3관문 열쇠': 'm:3관문 열쇠', '바닷물': 'm:바닷물', '망각석': 'm:망각석', '정련된 망각석': 'm:정련된 망각석', '기억의 파편': 'm:기억의 파편', '용정': 'm:용정',
  '포세이돈의 축복 (악세)': 'a:포세이돈의 축복', '브라키온 집게': 'm:브라키온의 파손된 집게', '빙활': 'm:부서진 빙활', '찬조껌': 'm:찬란한 조개 껍질',
  '천신조': 'm:천상의 신체 조각', '망손': 'm:망각손의 파편', '망정': 'm:망각 정수', '칼손': 'm:칼드라크의 손톱', '칼드라크 상자': 'm:칼드라크의 보물상자', '수장일기': 'm:수장의 일기',
};
for (const e of TRADE) if (!e.link && MORE_LINK[e.name]) e.link = MORE_LINK[e.name];
// 나머지(스킨·키트·티켓·게임패스 …)도 보관함 없이 가방 재료 칸으로 바로 옴
const CAT_ICON = { skin: '🎨', ticket: '🎫', pass: '🎟️' };
for (const e of TRADE) {
  if (e.link) continue;
  if (!MATERIALS[e.name]) MATERIALS[e.name] = { sell: null, buy: null, icon: e.icon || CAT_ICON[e.cat] || '📦' };
  e.link = 'm:' + e.name;
}
export const TRADE_CATS = CATS.map(([k, t]) => [k, t]);

const T = { cat: 'all', qty: 1, q: '', msg: '' };
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => n.toLocaleString();

// 가진 개수 (재료·무기·스킬북·보관함)
function have(e) {
  const p = G.player, [k, v] = e.link.split(':');
  if (k === 'm') return p.mats[v] || 0;
  if (k === 'w') return p.bag.filter(it => it.kind === 'weapon' && it.tier === +v && !it.plus).length;
  if (k === 's') return p.books[v] || 0;
  if (k === 'i') return p.items[v] || 0;
  if (k === 'a') { const t = accTier(e); return p.bag.filter(it => it.kind === 'acc' && it.tier === t && !it.plus).length; }
  return p.tradeBag[e.name] || 0;
}
function give(e, cnt) {
  const p = G.player, [k, v] = e.link.split(':');
  if (k === 'm') p.mats[v] = (p.mats[v] || 0) + cnt;
  else if (k === 'w') for (let i = 0; i < cnt; i++) p.bag.push(makeWeapon(+v, rollQuality()));
  else if (k === 's') p.books[v] = (p.books[v] || 0) + cnt;
  else if (k === 'i') p.items[v] = (p.items[v] || 0) + cnt;
  else if (k === 'a') { const minQ = +e.link.split(':')[2] || 0; for (let i = 0; i < cnt; i++) p.bag.push(makeAcc(accTier(e), Math.max(minQ, rollQuality()))); }
  else p.tradeBag[e.name] = (p.tradeBag[e.name] || 0) + cnt;
}
function take(e, cnt) {
  const p = G.player, [k, v] = e.link.split(':');
  if (k === 'm') p.mats[v] -= cnt;
  else if (k === 'w') for (let i = 0; i < cnt; i++) { const j = p.bag.findIndex(it => it.kind === 'weapon' && it.tier === +v && !it.plus); p.bag.splice(j, 1); }
  else if (k === 's') p.books[v] -= cnt;
  else if (k === 'i') p.items[v] -= cnt;
  else if (k === 'a') for (let i = 0; i < cnt; i++) { const t = accTier(e), j = p.bag.findIndex(it => it.kind === 'acc' && it.tier === t && !it.plus); p.bag.splice(j, 1); }
  else { p.tradeBag[e.name] -= cnt; if (!p.tradeBag[e.name]) delete p.tradeBag[e.name]; }
}
const accTier = (e) => ACCESSORIES.findIndex(A => A.name === e.link.split(':')[1]);
// 2세계가 생기기 전에 보관함에 넣어 둔 물건은 이제 진짜 재료·무기·장신구로 바꿔 줌
export function claimTradeBag() {
  const p = G.player; if (!p.tradeBag) return 0;
  let n = 0;
  for (const e of TRADE) {
    const c = e.link && p.tradeBag[e.name];
    if (!c) continue;
    delete p.tradeBag[e.name]; give(e, c); n += c;
  }
  for (const k in p.tradeBag) { const c = p.tradeBag[k]; if (c > 0) { if (!MATERIALS[k]) MATERIALS[k] = { sell: null, buy: null, icon: '📦' }; p.mats[k] = (p.mats[k] || 0) + c; n += c; } }
  p.tradeBag = {};
  if (p.mats['황망'] > 0) { p.items.goldSoup = (p.items.goldSoup || 0) + p.mats['황망']; n += p.mats['황망']; delete p.mats['황망']; } // 예전에 재료로 받은 황망 → 진짜 황금 망각의 스프
  const OLD = { '프론': 27, '용화도': 26, '급사의 파훼': 25, '망각의 집행자': 28, '부서진 빙하': 29, '얼음창': 30, '혹한의 대검': 31 };
  for (const k in OLD) if (p.mats[k] > 0) { for (let i = 0; i < p.mats[k]; i++) p.bag.push(makeWeapon(OLD[k], rollQuality())); n += p.mats[k]; delete p.mats[k]; delete MATERIALS[k]; }
  if (n) notify(`📦 보관함에 있던 물건 ${n}개를 가방으로 옮겼어요`, '#ffe9a0');
  return n;
}
const where = (e) => e.link[0] === 'i' ? '가방 아이템' : e.link[0] === 'm' ? '재료' : e.link[0] === 'w' ? '가방 무기' : e.link[0] === 'a' ? '가방 장신구' : e.link[0] === 's' ? (SKILLS[e.link.slice(2)]?.locked ? '스킬북 (2세계)' : '스킬북') : '보관함';
const priceText = (e) => e.n === 1 ? `강방 ${fmt(e.g)}개` : `${fmt(e.n)}개 = 강방 ${fmt(e.g)}개`;
// 팔 때는 10% 싸게 (1강방이 안 되는 끝수는 「잔돈」으로 모아 둠)
export const SELL_RATE = 0.9;
const sellG = (e) => Math.round(e.g * SELL_RATE * 100) / 100;
const sellText = (e) => e.n === 1 ? `팔 때 강방 ${fmt(sellG(e))}` : `팔 때 ${fmt(e.n)}개 = 강방 ${fmt(sellG(e))}`;

// ---------- 간단한 설명 (게임 데이터 + 가치표 특이사항으로만 만듦, 짐작해서 지어내지 않음) ----------
const CAT_DESC = {
  skin: '캐릭터 겉모습을 바꾸는 스킨',
  weapon: '2세계 무기 (노강 = 강화 안 한 것)',
  skill: '2세계 기술',
  raid: '2세계 레이드·보스 전리품',
  mat: '2세계 재료',
  use: '소모품 · 티켓',
  pass: '게임패스 (돈 주고 사는 혜택)',
};
const fixNote = (t) => t.replace(/아틀(?!란)/g, '아틀란티스').replace(/\s*(드랍탬|드랍템|드랍)/g, '에서 나옴');
function descOf(e) {
  const [k, v] = e.link.split(':');
  if (k === 's') {
    const S = SKILLS[v];
    return `${S.world === 2 ? '2세계 ' : ''}기술 「${v}」: ${S.desc} · 얻는 곳: ${S.get}`;
  }
  if (k === 'w') {
    const W = WEAPONS[+v];
    return `게임에 있는 무기 · 공격력 ${W.min}~${W.max}, 공격 속도 ${W.speed}초 · ${W.drop ? '나오는 곳: ' + W.drop : '대장장이에서 만들 수도 있음'}`;
  }
  if (k === 'a') {
    const A = ACCESSORIES[accTier(e)];
    return `게임에 있는 장신구 · 체력 +${A.hp}${A.def ? `, 방어력 +${A.def}` : ''} (품질 100 기준)${e.note ? ' · ' + e.note : ''} · 나오는 곳: ${MONSTERS[A.from].name}`;
  }
  const out = [];
  if (k === 'm') {
    const from = Object.values(MONSTERS).filter(M => (M.drops || []).some(d => d[0] === v)).map(M => M.name);
    const craft = CRAFTS.find(c => c.out === v);
    const useN = WEAPONS.filter(W => W.mats[v]).length;
    out.push('게임에 있는 재료');
    if (from.length) out.push(`나오는 곳: ${from.slice(0, 3).join(', ')}${from.length > 3 ? ' 등' : ''}`);
    if (craft) out.push('대장장이 조합으로 만듦');
    if (useN) out.push(`검 ${useN}개 만드는 데 씀`);
    return out.join(' · ');
  }
  out.push(CAT_DESC[e.cat]);
  if (e.note) out.push(fixNote(e.note));
  // 기술 얻는 조건에 이 물건 이름이 나오면 같이 보여 줌
  const base = e.name.replace(/ \(.*\)$/, '');
  const need = Object.keys(SKILLS).filter(id => (SKILLS[id].get || '').includes(base));
  if (need.length) out.push(`${need.slice(0, 2).map(id => `「${id}」`).join(', ')} 얻는 데 필요`);
  if (out.length === 1) out.push('지금 게임에는 아직 쓰는 곳이 없어 보관만 돼요');
  return out.join(' · ');
}

// 몇 묶음 살 수 있나 / 팔 수 있나
const canBuy = (e) => Math.floor(G.player.items.protect / e.g);
const canSell = (e) => Math.floor(have(e) / e.n);
const lots = (max) => T.qty === 'max' ? max : Math.min(T.qty, max);

export function tradeHtml(head) {
  const p = G.player;
  claimTradeBag();
  const b = (k, t) => `<button class="sm${T.cat === k ? ' on' : ''}" data-act="trCat" data-t="${k}">${t}</button>`;
  const qb = (v, t) => `<button class="sm${T.qty === v ? ' on' : ''}" data-act="trQty" data-t="${v}">${t}</button>`;
  const q = T.q.trim();
  const list = TRADE.filter(e => (T.cat === 'all' || e.cat === T.cat) && (!q || e.name.includes(q) || e.note.includes(q)));
  const rows = list.map(e => {
    const h = have(e), cb = canBuy(e), cs = canSell(e), i = TRADE.indexOf(e);
    return `<div class="trrow"><span class="tri">${e.icon}</span>
      <div class="trt"><b>${esc(e.name)}</b> <small class="dim">→ ${where(e)}</small><br><small class="trd">${esc(descOf(e))}</small></div>
      <div class="trp">${priceText(e)}<br><small class="dim">${sellText(e)}</small></div>
      <div class="trh">가짐 <b>${fmt(h)}</b></div>
      <div class="skb"><button class="sm" data-act="trBuy" data-i="${i}" ${cb ? '' : 'disabled title="강방이 모자라요"'}>사기</button><button class="sm" data-act="trSell" data-i="${i}" ${cs ? '' : `disabled title="${e.n > 1 ? e.n + '개가 있어야 팔 수 있어요' : '가진 게 없어요'}"`}>팔기</button></div></div>`;
  }).join('') || '<div class="dim">찾는 물건이 없어요</div>';
  return head('💱 거래소 (J)') + `
    <div class="trtop">🔰 강방(강화 하락 방지권) <b>${fmt(p.items.protect)}</b>개${p.tradeChange ? ` <small class="dim">+ 잔돈 ${p.tradeChange.toFixed(2)}</small>` : ''}
      <input id="tr-q" class="trq" placeholder="아이템 검색" value="${esc(T.q)}">
      <span>한 번에 ${qb(1, '1')}${qb(10, '10')}${qb('max', '최대')} 묶음</span></div>
    ${T.msg ? `<div class="trmsg">${T.msg}</div>` : ''}
    <div class="tabs" style="flex-wrap:wrap">${b('all', '전체')}${TRADE_CATS.map(([k, t]) => b(k, t)).join('')}</div>
    <div class="sub">값은 Funsoft 제없알 가치표 12월 14일 기준 (범위는 가운데값) · 팔 때는 10% 싸게 (1강방 안 되는 끝수는 잔돈으로 모였다가 1이 되면 강방 1개)</div>
    <div class="trlist">${rows}</div>`;
}

// 처리했으면 true
export function tradeAct(act, t) {
  const p = G.player;
  if (act === 'trCat') { T.cat = t.dataset.t; return true; }
  if (act === 'trQty') { const v = t.dataset.t; T.qty = v === 'max' ? 'max' : +v; return true; }
  if (act === 'trBuy' || act === 'trSell') {
    const e = TRADE[+t.dataset.i]; if (!e) return true;
    const buy = act === 'trBuy', k = lots(buy ? canBuy(e) : canSell(e));
    if (k <= 0) return true;
    if (buy) { p.items.protect -= k * e.g; give(e, k * e.n); }
    let got = k * e.g;
    if (!buy) {
      // 10% 싸게: 끝수는 잔돈으로 모았다가 1이 되면 강방 1개
      take(e, k * e.n);
      const total = k * sellG(e) + (p.tradeChange || 0);
      got = Math.floor(total + 1e-9);
      p.tradeChange = Math.round((total - got) * 100) / 100;
      p.items.protect += got;
    }
    T.msg = buy ? `샀어요: ${e.icon} ${esc(e.name)} ${fmt(k * e.n)}개 ← 강방 ${fmt(got)}개`
      : `팔았어요: ${e.icon} ${esc(e.name)} ${fmt(k * e.n)}개 → 강방 ${fmt(got)}개${p.tradeChange ? ` (잔돈 ${p.tradeChange.toFixed(2)})` : ''}`;
    notify(`💱 ${T.msg}`, '#ffe9a0');
    return true;
  }
  return false;
}
export function setTradeSearch(v) { T.q = v; }
