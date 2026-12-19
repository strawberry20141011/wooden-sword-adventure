// 화면 효과: 떠오르는 숫자, 알림, 파편, 바닥 효과
import { G } from './state.js';

export function addText(x, y, txt, color = '#fff', big = false) {
  G.texts.push({ x: x + (Math.random() - 0.5) * 0.3, y, txt: String(txt), color, big, t: 0, dur: big ? 1.4 : 0.9 });
}

export function notify(msg, color = '#fff') {
  if (G.hooks.notify) G.hooks.notify(msg, color);
}

export function burst(x, y, color, n = 10, speed = 4) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
    G.effects.push({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, t: 0, dur: 0.4 + Math.random() * 0.4 });
  }
}

// 효과 하나 추가 (dur 초 동안 보이고, 끝나면 onEnd 실행)
export function effect(e) {
  e.t = 0;
  G.effects.push(e);
  return e;
}

export function updateFx(dt) {
  for (let i = G.effects.length - 1; i >= 0; i--) {
    const e = G.effects[i];
    e.t += dt;
    if (e.type === 'spark') { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= 0.9; e.vy *= 0.9; }
    if (e.follow) { e.x = e.follow.x; e.y = e.follow.y; }
    if (e.t >= e.dur) {
      G.effects.splice(i, 1);
      if (e.onEnd && !(e.owner && e.owner.dead)) e.onEnd(e);
    }
  }
  for (let i = G.texts.length - 1; i >= 0; i--) {
    const t = G.texts[i];
    t.t += dt;
    if (t.t >= t.dur) G.texts.splice(i, 1);
  }
}

// 게임 안 확인 창 (브라우저 confirm 대신: 내장 브라우저는 confirm에 저절로 "취소"를 누름)
export function askConfirm(msg) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:9999;pointer-events:auto';
    bg.innerHTML = `<div style="background:#2a2218;border:2px solid #c8a060;border-radius:10px;padding:20px 24px;max-width:420px;color:#f4ead8;font-size:16px;line-height:1.5;text-align:center;font-family:inherit">
      <div data-msg style="margin-bottom:16px"></div>
      <button data-a="1" style="margin:0 6px;padding:8px 22px;font-size:15px;cursor:pointer">예</button>
      <button data-a="0" style="margin:0 6px;padding:8px 22px;font-size:15px;cursor:pointer">아니요</button></div>`;
    bg.querySelector('[data-msg]').textContent = msg;
    const done = (ok) => { bg.remove(); removeEventListener('keydown', key, true); resolve(ok); };
    const key = (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); done(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(false); } };
    bg.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === '1'); e.stopPropagation(); });
    bg.addEventListener('mousedown', (e) => e.stopPropagation());
    addEventListener('keydown', key, true);
    document.body.appendChild(bg);
    if (document.pointerLockElement) document.exitPointerLock();
  });
}
