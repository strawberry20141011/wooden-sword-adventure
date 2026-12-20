// 수장의 궁전 (영상): 용력석을 넣고 들어가 꼭대기 층에서 해방의 부적을 얻음.
// 복도를 가로지르는 빨간 베기 패턴에 한 번 맞으면 입구로 돌아가고 문이 다시 닫힘 (용력석을 또 넣어야 함).
// 돌진 기술을 쓰는 동안(무적)에는 안 맞음 → 영상처럼 돌진 기술로 뚫고 지나감.
import { G } from './state.js';
import { effect, addText, notify } from './fx.js';
import { save } from './save.js';
import { warpTo } from './world.js';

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

// 벚꽃의 낙인: 옛 수장의 기억 (영상: 「자세히 보기」 → 검은 화면에 기억 글 → 벚꽃 문양. 다시 볼 수 있음)
//   글은 원작을 그대로 옮기지 않고 줄여서 씀
const MEMORY = ['…옛 수장의 기억', '무사관과 파라다이스는 본래 서로를 채워 주던 사이였다.', '갈라진 뒤 잊혀진 기술의 본모습 — 벚화섬과 연벚참.', '낙화참…'];
G.hooks.oldMemory = () => {
  const p = G.player;
  if (document.getElementById('memory-scene')) return;
  const d = document.createElement('div');
  d.id = 'memory-scene';
  d.style.cssText = 'position:fixed;inset:0;background:#000;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;color:#f4e8ff;font-size:18px;letter-spacing:3px;opacity:0;transition:opacity .8s';
  d.innerHTML = '<div id="mem-flower" style="font-size:120px;opacity:0;transition:opacity 1s,transform 3s;filter:drop-shadow(0 0 18px #ff7ad8)">🌸</div><div id="mem-line" style="min-height:1.5em;transition:opacity .6s"></div>';
  document.body.appendChild(d);
  requestAnimationFrame(() => { d.style.opacity = '1'; });
  const line = d.querySelector('#mem-line'), fl = d.querySelector('#mem-flower');
  MEMORY.forEach((t, i) => setTimeout(() => {
    line.style.opacity = '0';
    setTimeout(() => { line.textContent = t; line.style.opacity = '1'; }, 300);
    if (i === MEMORY.length - 1) { fl.style.opacity = '1'; fl.style.transform = 'scale(1.4)'; }
  }, 600 + i * 2400));
  setTimeout(() => {
    d.style.opacity = '0';
    setTimeout(() => d.remove(), 900);
    p.sk.oldMemory = true;
    notify('🌸 옛 수장의 기억을 봤어요 (낙화참 · 만개 조건)', '#ffb6e8');
    save();
  }, 600 + MEMORY.length * 2400 + 800);
};

// 벚꽃의 낙인 드나들기 (위키: 성배가 있어야 들어갈 수 있음. 성배는 없어지지 않음)
G.hooks.sakuraGo = (enter) => {
  const p = G.player;
  if (enter && !(p.mats['사무라이들의 성배'] > 0)) { notify('💬 사무라이들의 성배가 있어야 들어갈 수 있어요', '#ff9a9a'); return; }
  const s = G.map.starts[enter ? 'sakuraMark' : 'sakuraBack'];
  if (s) warpTo(s.x, s.y);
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
