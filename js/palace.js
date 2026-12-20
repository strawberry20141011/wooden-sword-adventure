// 수장의 궁전 (영상): 용력석을 넣고 들어가 꼭대기 층에서 해방의 부적을 얻음.
// 복도를 가로지르는 빨간 베기 패턴에 한 번 맞으면 입구로 돌아가고 문이 다시 닫힘 (용력석을 또 넣어야 함).
// 돌진 기술을 쓰는 동안(무적)에는 안 맞음 → 영상처럼 돌진 기술로 뚫고 지나감.
import { G } from './state.js';
import { effect, addText, notify } from './fx.js';
import { save } from './save.js';

const WARN = 0.8; // 빨간 띠가 보이고 나서 베기까지

export function updatePalace() {
  const m = G.map, p = G.player;
  if (!m || !p || p.area !== 'palace' || !m.hazards) return;
  const t = G.time;
  for (const h of m.hazards) {
    const cyc = Math.floor((t + h.off) / h.per), ph = t + h.off - cyc * h.per;
    if (cyc !== h.cyc) { h.cyc = cyc; h.warned = false; h.struck = false; }
    const w = h.x1 - h.x0, cy = (h.y0 + h.y1) / 2, hh = (h.y1 - h.y0) / 2;
    if (!h.warned && ph < WARN) {
      h.warned = true;
      effect({ type: 'line', x: h.x0, y: cy, dx: 1, dy: 0, len: w, width: hh * 2, dur: WARN - ph, color: '#ff3a4a' });
    }
    if (!h.struck && ph >= WARN) {
      h.struck = true;
      for (let k = 0; k < 3; k++) {
        const a = (Math.random() - 0.5) * 0.6;
        effect({ type: 'line', x: h.x0, y: cy + (k - 1) * hh * 0.6, dx: Math.cos(a), dy: Math.sin(a), len: w, width: 0.25, dur: 0.25, color: k === 1 ? '#ffffff' : '#ffb0c0' });
      }
      if (!p.dead && p.invuln <= 0 && p.x > h.x0 - p.r && p.x < h.x1 + p.r && p.y > h.y0 - p.r && p.y < h.y1 + p.r) sendBack(m, p);
    }
  }
}

function sendBack(m, p) {
  const s = m.palaceStart;
  p.x = s.x; p.y = s.y; p.dash = null; p.combo = null; p.windup = null;
  G.flags.key_palace = false;
  addText(p.x, p.y - 1.4, '패턴에 맞음!', '#ff6a7a', true);
  notify('패턴에 맞아서 궁전 입구로 돌아왔어요. 문이 닫혔어요 (용력석을 다시 넣어야 해요)', '#ff9a9a');
}

// 홍월단 제단 (영상: 「일기 2종류가 다 있으면」 가져가기 → 사무라이들의 성배. 일기는 그대로 남음)
G.hooks.hwGrail = () => {
  const p = G.player;
  const a = p.mats['선혈 사무라이의 일기'] || 0, b = p.mats['수장의 일기'] || 0;
  if (p.mats['사무라이들의 성배'] > 0) { notify('💬 사무라이들의 성배: 이미 가지고 있어요', '#ffd8e8'); return; }
  if (!a || !b) { notify(`💬 사무라이들의 성배: 일기 두 종류가 다 있어야 가져갈 수 있어요 (선혈 사무라이의 일기 ${a ? '✔' : '✘'} · 수장의 일기 ${b ? '✔' : '✘'})`, '#ff9a9a'); return; }
  p.mats['사무라이들의 성배'] = 1;
  notify('🏆 사무라이들의 성배를 얻었어요!', '#9fffb0');
  save();
};

// 꼭대기 층 제단: 들어올 때마다(용력석 1개) 해방의 부적 1개
G.hooks.palaceAltar = () => {
  const p = G.player;
  if (G.flags.palaceCharm) { notify('💬 해방의 부적 제단: 이번에는 이미 받았어요. 궁전을 나갔다가 다시 용력석을 넣고 올라오세요', '#ffd8e8'); return; }
  G.flags.palaceCharm = true;
  p.mats['해방의 부적'] = (p.mats['해방의 부적'] || 0) + 1;
  notify('🧧 해방의 부적을 얻었어요! 청악관 파수 뒤의 봉인된 문에서 쓰세요', '#9fffb0');
  save();
};
