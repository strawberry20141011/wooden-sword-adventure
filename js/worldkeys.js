// 모두에게 함께 열리는 문: 누가 아틀란티스 관문 열쇠를 쓰면 접속한 모든 사람에게 20분 동안 열림
// (새로 들어온 사람도 접속해 있는 사람들이 알려 줘서 같이 열려 있음)
import { G } from './state.js';
import { ON } from './online.js';
import { notify } from './fx.js';
import { KEY_OPEN_MS } from './world.js';

export const SHARED_KEYS = ['key_atlGate1', 'key_atlGate2', 'key_atlGate3'];
const NAMES = { key_atlGate1: '아틀란티스 1관문', key_atlGate2: '아틀란티스 2관문', key_atlGate3: '아틀란티스 3관문' };
let ch = null;

function openKeys() {
  const now = Date.now(), o = {};
  for (const k of SHARED_KEYS) if (typeof G.flags[k] === 'number' && G.flags[k] > now) o[k] = G.flags[k];
  return o;
}
// 받은 열린 시각을 내 것과 합침 (더 늦게 닫히는 쪽). 이상한 값은 무시
function merge(k, u, who) {
  if (!SHARED_KEYS.includes(k) || typeof u !== 'number' || !isFinite(u)) return false;
  const now = Date.now();
  if (u <= now || u > now + KEY_OPEN_MS + 60000) return false;
  const cur = typeof G.flags[k] === 'number' ? G.flags[k] : 0;
  if (u <= cur + 1000) return false;
  G.flags[k] = u;
  if (who) notify(`🔓 ${who}님이 ${NAMES[k]} 문을 열었어요! 20분 동안 모두에게 열려 있어요`, '#9fffb0');
  return true;
}
function track() { if (ch) ch.track({ keys: openKeys() }).catch(() => {}); }

export function joinWorldKeys() {
  if (!ON.user || ch) return;
  ch = ON.sb.channel('worldkeys', { config: { broadcast: { self: false }, presence: { key: ON.user.id } } });
  ch.on('broadcast', { event: 'k' }, ({ payload }) => {
    if (payload && merge(payload.k, payload.u, String(payload.n || '누군가').slice(0, 12))) track();
  });
  ch.on('presence', { event: 'sync' }, () => {
    let got = false;
    for (const list of Object.values(ch.presenceState())) for (const pr of list) for (const [k, u] of Object.entries((pr && pr.keys) || {})) got = merge(k, u) || got;
    if (got) track();
  });
  ch.subscribe((st) => { if (st === 'SUBSCRIBED') track(); });
}
export function leaveWorldKeys() {
  if (ch) { ON.sb.removeChannel(ch); ch = null; }
}
// 내가 열쇠를 씀: 모두에게 알림
export function shareKey(k) {
  if (!ch) return;
  ch.send({ type: 'broadcast', event: 'k', payload: { k, u: G.flags[k], n: (G.player && G.player.name) || '' } }).catch(() => {});
  track();
}
