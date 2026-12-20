// 채팅: 접속한 모든 사람과 이야기 (Enter로 쓰기). 일시정지(Esc) 창에서 끌 수 있어요
import { ON } from './online.js';
import { NET } from './net.js';

const C = { ch: null, off: localStorage.getItem('rpg-chat') === 'off', last: 0, lines: [] };
export const mySay = { txt: '', until: 0 };   // 내 머리 위 말풍선
export const chatOff = () => C.off;
const $ = (id) => document.getElementById(id);

export function setChatOff(v) {
  C.off = v;
  try { localStorage.setItem('rpg-chat', v ? 'off' : 'on'); } catch { /* 무시 */ }
  closeInput();
  render();
}

export function joinChat() {
  if (!ON.user || C.ch) return;
  C.ch = ON.sb.channel('chat', { config: { broadcast: { self: false } } });
  C.ch.on('broadcast', { event: 'c' }, ({ payload }) => recv(payload));
  C.ch.subscribe();
  render();
}
export function leaveChat() {
  if (C.ch) { ON.sb.removeChannel(C.ch); C.ch = null; }
  closeInput();
  render();
}

function recv(m) {
  if (C.off || !m) return;
  const name = String(m.n || '?').slice(0, 12), txt = String(m.x || '').slice(0, 100);
  if (!txt.trim()) return;
  add(name, txt, false);
  const pe = NET.peers[m.f];
  if (pe) pe.say = { txt, until: performance.now() + 5000 };
}
function add(name, txt, mine) {
  C.lines.push({ name, txt, mine, t: performance.now() });
  if (C.lines.length > 60) C.lines.shift();
  render();
}

// 채팅 칸 그리기 (글자는 textContent로 넣어서 남이 쓴 글이 화면을 망가뜨리지 못하게)
function render() {
  const box = $('chat');
  if (!box) return;
  box.classList.toggle('hidden', C.off || !C.ch);
  const log = $('chat-log');
  log.textContent = '';
  for (const l of C.lines.slice(-12)) {
    const d = document.createElement('div');
    d.className = 'cl' + (l.mine ? ' me' : '');
    d.dataset.t = l.t;
    const b = document.createElement('b'); b.textContent = l.name + ': ';
    d.appendChild(b); d.appendChild(document.createTextNode(l.txt));
    log.appendChild(d);
  }
  log.scrollTop = log.scrollHeight;
}
// 오래된 줄은 흐리게 (쓰는 중에는 다 보임)
setInterval(() => {
  const box = $('chat'); if (!box || box.classList.contains('hidden')) return;
  const typing = !$('chat-in').classList.contains('hidden');
  for (const d of document.querySelectorAll('#chat-log .cl')) d.style.opacity = typing || performance.now() - d.dataset.t < 15000 ? 1 : 0.25;
}, 1000);

// Enter: 채팅 쓰기 시작
export function openChat() {
  if (C.off || !C.ch) return false;
  const inp = $('chat-in');
  inp.classList.remove('hidden');
  inp.value = '';
  inp.focus();
  return true;
}
function closeInput() { const inp = $('chat-in'); if (inp) { inp.classList.add('hidden'); inp.blur(); } }

function sendNow(txt) {
  txt = txt.trim().slice(0, 100);
  if (!txt || !C.ch) return;
  const now = performance.now();
  if (now - C.last < 1000) { add('알림', '너무 빨라요. 1초에 한 번만 보낼 수 있어요', true); return; }
  C.last = now;
  C.ch.send({ type: 'broadcast', event: 'c', payload: { f: ON.user.id, n: ON.name, x: txt } });
  add(ON.name, txt, true);
  mySay.txt = txt; mySay.until = now + 5000;
}

addEventListener('DOMContentLoaded', bind);
if (document.readyState !== 'loading') bind();
function bind() {
  const inp = $('chat-in');
  if (!inp || inp.dataset.bound) return;
  inp.dataset.bound = 1;
  inp.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 채팅 칠 때는 게임 키로 안 씀
    if (e.isComposing) return;
    if (e.key === 'Enter') { sendNow(inp.value); closeInput(); }
    else if (e.key === 'Escape') closeInput();
  });
  inp.addEventListener('blur', () => setTimeout(closeInput, 0));
}
