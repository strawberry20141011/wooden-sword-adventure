// 3D 화면 위에 겹쳐 그리는 글자: 이름·체력바·피해 숫자·출구 이름·획득 알림
import { G } from './state.js';
import { AREAS } from './maps.js';
import { toScreen } from './draw3d.js';
import { NET } from './net.js';
import { mySay } from './chat.js';
import { COMBAT, MONSTERS } from './data.js';

let cv, ctx, dpr = 1;
const popups = [];

export function initOverlay(canvas) {
  cv = canvas; ctx = cv.getContext('2d');
  resizeOverlay();
}
export function resizeOverlay() {
  if (!cv) return;
  dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
}
export function clearPopups() { popups.length = 0; }

// 맞은 방향 기억
const hits = [];
G.hooks.onHurt = (src) => {
  const p = G.player;
  hits.push({ ang: Math.atan2(src.y - p.y, src.x - p.x), t: 0 });
  if (hits.length > 6) hits.shift();
};

// 화면 기준 방향 (0 = 앞 = 화면 위, +π/2 = 오른쪽)
function relAng(a) {
  let d = a - G.player.aim;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
function edgePoint(rel, margin) {
  // 아래쪽은 단축 칸을 피해서 더 안쪽에
  const cx = innerWidth / 2, cy = innerHeight / 2;
  const dx = Math.sin(rel), dy = -Math.cos(rel);
  const ry = dy > 0 ? cy - margin - 95 : cy - margin;
  const k = Math.min((cx - margin) / Math.abs(dx || 1e-6), ry / Math.abs(dy || 1e-6));
  return { x: cx + dx * k, y: cy + dy * k, dx, dy };
}

// 몬스터 자리에서 떠오르는 획득 글자
G.hooks.lootPopup = (o) => popups.push({ ...o, t: -(o.delay || 0), dur: 2.2 });

function text(s, x, y, color, size = 12, align = 'center', alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.font = `bold ${size}px "Malgun Gothic", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
  ctx.globalAlpha = 1;
}

// 말풍선
function bubble(s, x, y, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
  const w = ctx.measureText(s).width + 16, h = 24;
  ctx.fillStyle = 'rgba(255,255,255,0.93)'; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w / 2, y - h, w, h, 8); else ctx.rect(x - w / 2, y - h, w, h);
  ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 5, y - 0.5); ctx.lineTo(x + 5, y - 0.5); ctx.lineTo(x, y + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a1a22'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y - h / 2);
  ctx.globalAlpha = 1;
}

function areaLv(id) {
  const A = AREAS[id];
  const all = [...(A.zones || []), ...(A.boss ? [A.boss] : []), ...(A.rooms || [])];
  if (!all.length) return '';
  let lo = 99, hi = 0;
  for (const z of all) { lo = Math.min(lo, z.lv[0]); hi = Math.max(hi, z.lv[1]); }
  return lo === hi ? ` Lv ${lo}` : ` Lv ${lo}~${hi}`;
}

export function drawOverlay(dt) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  const m = G.map, p = G.player;

  // 땅에 적힌 이름 (동굴 구멍, 피라미드 입구)
  for (const l of m.labels) {
    if (Math.hypot(l.x - p.x, l.y - p.y) > 26) continue;
    const s = toScreen(l.x, 2.6, l.y);
    if (s) text(l.text, s.x, s.y, '#fff3b0', 14);
  }
  // 스폰 설정 자리
  for (const sp of m.spawnPts) {
    if (Math.hypot(sp.x - p.x, sp.y - p.y) > 26) continue;
    const s = toScreen(sp.x, 2.2, sp.y);
    if (s) {
      const mine = p.spawn && Math.hypot(p.spawn.x - sp.x, p.spawn.y - 1.6 - sp.y) < 0.5;
      text(mine ? '⛺ 스폰 설정됨' : '⛺ 스폰 설정', s.x, s.y, mine ? '#9fffb0' : '#ffffff', 13);
      if (Math.hypot(p.x - sp.x, p.y - sp.y) < 2.6 && !mine) text('[F] 여기서 다시 시작하기', s.x, s.y - 16, '#ffe14a', 13);
    }
  }
  // 보스 방 이름 (피라미드 안, 1·2·3관문)
  for (const b of m.bossRooms) {
    const lab = b.label;
    if (!lab || Math.hypot(b.cx - p.x, b.cy - p.y) > 22) continue;
    const s = toScreen(b.rect.x0 + 1, 2.6, b.cy);
    if (s) text(lab, s.x, s.y, '#ffd0a0', 14);
  }
  // 보스 리스폰까지 남은 시간 (보스가 없는 방 가운데에 크게)
  const now = Date.now(), clock = (sec) => sec >= 3600 ? `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}` : sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : `${sec}초`;
  for (const b of m.bossRooms) {
    if (!b.on || Math.hypot(b.cx - p.x, b.cy - p.y) > 30) continue;
    if (G.monsters.some(x => x.src === b && !x.dead)) continue;
    if (b.once && G.flags[b.flag] && !b.relock) continue;
    let left = Math.ceil(((G.bossTimers[b.flag] || 0) - now) / 1000), name = MONSTERS[b.m]?.name || '보스';
    if (b.worldBoss) {
      if (G.flags.worldBossPending) left = 1;
      else { left = Math.ceil(((G.flags.worldBossNext || now) - now) / 1000); name = '월드 보스'; }
    }
    if (b.relock && typeof G.flags[b.flag] === 'number') { left = Math.ceil((G.flags[b.flag] - now) / 1000); }
    if (b.timedKey) {
      const until = typeof G.flags[b.keyFlag] === 'number' ? G.flags[b.keyFlag] : 0, s1 = toScreen(b.cx, 2.4, b.cy);
      if (until > now && s1) text(`🔓 문이 열려 있어요 — ${clock(Math.ceil((until - now) / 1000))} 남음`, s1.x, s1.y + 22, '#9fffb0', 14);
      if (until <= now) { if (s1) text(`🔒 ${name} — 열쇠로 문을 열면 나와요 (모두에게 20분)`, s1.x, s1.y, '#cfe6ff', 14); continue; }
    }
    if (left <= 0) continue;
    if (b.keyFlag && !b.timedKey && G.flags[b.keyFlag] !== true) { const s0 = toScreen(b.cx, 2.4, b.cy); if (s0) text(`🔒 ${name} — 열쇠로 문을 열면 나와요`, s0.x, s0.y, '#cfe6ff', 14); continue; }
    const s = toScreen(b.cx, 2.4, b.cy);
    if (s) {
      text(name, s.x, s.y - 18, '#ffd0a0', 14);
      text(b.relock ? `⏳ 다시 생기기까지 ${clock(left)}` : `⏳ 리스폰까지 ${clock(left)}`, s.x, s.y, '#ffe14a', 18);
    }
  }
  // 잠긴 관문
  for (const g of m.gates) {
    if (g.flag && G.flags[g.flag]) continue;
    if (g.need && p.mats[g.need] > 0) continue;
    const [gx, gy] = g.tiles[0];
    if (Math.abs(gx + 0.5 - p.x) > 12 || Math.abs(gy - p.y) > 16) continue; // 가까운 관문만
    const s = toScreen(gx + 0.5, 2.4, gy + 2);
    if (s) text(g.need ? `🔒 ${g.need}가 있어야 지나감` : g.dash ? '⚡ 돌진 기술(일섬 등)로 뚫고 지나가기' : (g.flag || '').startsWith('key_') ? '🔒 아이템을 써야 열림' : '🔒 보스를 쓰러뜨리면 열림', s.x, s.y, '#cfe6ff', 12);
  }
  // 집 간판
  for (const h of m.houses) {
    if (!h.label || Math.hypot(h.x0 - p.x, h.y0 - p.y) > 30) continue;
    const s = toScreen((h.x0 + h.x1 + 1) / 2, 2.3, h.y1 + 1);
    if (s) text(h.label, s.x, s.y, '#ffe9b0', 16);
  }
  // NPC
  for (const n of m.npcs) {
    if (Math.hypot(n.x - p.x, n.y - p.y) > 30) continue;
    const s = toScreen(n.x, 1.35, n.y);
    if (!s) continue;
    text(n.name, s.x, s.y, '#9fffb0', 12);
    if (n.talk && Math.hypot(p.x - n.x, p.y - n.y) < 7) bubble(n.talk, s.x, s.y - 34, 1);
    if (Math.hypot(p.x - n.x, p.y - n.y) < 1.9) text(n.verb ? `[F] ${n.verb}` : '[F] 대화', s.x, s.y - 16, '#ffe14a', 13);
  }
  if (mySay.until > performance.now() && !p.dead) { const s = toScreen(p.x, 1.35, p.y); if (s) bubble(mySay.txt, s.x, s.y - 30, 1); }
  // 같은 사냥터의 다른 사람: 이름·레벨, 채팅 말풍선
  for (const pe of Object.values(NET.peers)) {
    if (pe.rx == null || pe.dead || Math.hypot(pe.rx - p.x, pe.ry - p.y) > 40) continue;
    const s = toScreen(pe.rx, 1.35, pe.ry);
    if (!s) continue;
    text(`${pe.pv ? '⚔️ ' : ''}${pe.name}${pe.lv ? '  Lv ' + pe.lv : ''}`, s.x, s.y, pe.pv ? '#ff8a8a' : '#8fd8ff', 12);
    if (pe.pv && pe.mh) { ctx.fillStyle = '#000a'; ctx.fillRect(s.x - 25, s.y + 4, 50, 5); ctx.fillStyle = '#ff4a4a'; ctx.fillRect(s.x - 25, s.y + 4, 50 * Math.max(0, Math.min(1, pe.hp / pe.mh)), 5); }
    if (pe.say && pe.say.until > performance.now()) bubble(pe.say.txt, s.x, s.y - 30, 1);
  }
  // 몬스터 이름·체력바 (보스는 화면 위 큰 체력바)
  for (const mo of G.monsters) {
    if (mo.boss) continue;
    if (Math.hypot(mo.x - p.x, mo.y - p.y) > 16) continue; // 멀리 있는 몬스터 이름은 숨김
    const h = (mo.def.look === 'bat' ? 1.25 : 1.0) * (mo.def.size / 0.45) + 0.15;
    const s = toScreen(mo.x, h, mo.y);
    if (!s || s.x < -50 || s.y < -50 || s.x > innerWidth + 50 || s.y > innerHeight + 50) continue;
    // 이름만 (내 레벨이 권장 레벨보다 낮으면 빨간 글씨 = 보상 없음)
    const under = p.lv < mo.rec;
    text(mo.def.name, s.x, s.y - 9, under ? '#ff5a5a' : '#ffffff', 11);
    const w = 36, k = Math.max(0, mo.hp / mo.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(s.x - w / 2 - 1, s.y - 1, w + 2, 6);
    ctx.fillStyle = k > 0.5 ? '#5fd35f' : k > 0.25 ? '#ffd24a' : '#ff4a4a';
    ctx.fillRect(s.x - w / 2, s.y, w * k, 4);
    if (mo.state === 'windup') text('!', s.x + w / 2 + 7, s.y - 2, '#ff4a4a', 16);
  }
  // 몬스터 대사 말풍선 (위키 대사)
  for (const mo of G.monsters) {
    if (!mo.say || Math.hypot(mo.x - p.x, mo.y - p.y) > 18) continue;
    const h = (mo.def.size / 0.45) * 1.05 + 0.6;
    const s = toScreen(mo.x, h, mo.y);
    if (!s) continue;
    bubble(mo.say.txt, s.x, s.y - 14, Math.min(1, mo.say.t / 0.4));
  }
  // 피해 숫자
  for (const t of G.texts) {
    const k = t.t / t.dur;
    let s;
    if (Math.hypot(t.x - p.x, t.y - p.y) < 1.6) s = { x: innerWidth / 2 + (t.x - p.x) * 60, y: innerHeight * 0.62 };
    else s = toScreen(t.x, 1.3, t.y);
    if (!s) continue;
    const rise = t.t * (t.big ? 30 : 45);
    text(t.txt, s.x, s.y - rise, t.color, t.big ? 20 : 15, 'center', k > 0.7 ? (1 - k) / 0.3 : 1);
  }
  // 획득 글자
  for (let i = popups.length - 1; i >= 0; i--) {
    const o = popups[i];
    o.t += dt;
    if (o.t >= o.dur) { popups.splice(i, 1); continue; }
    if (o.t < 0) continue;
    const s = toScreen(o.x, 1.4, o.y);
    if (!s) continue;
    const k = o.t / o.dur;
    const a = k < 0.1 ? k / 0.1 : k > 0.75 ? (1 - k) / 0.25 : 1;
    text(o.text, s.x, s.y - 20 - o.t * 38, o.color, 15, 'center', a);
  }

  if (p.dead) return;
  // 화면 밖에서 쫓아오는 몬스터: 가장자리 빨간 점
  for (const mo of G.monsters) {
    if (!(mo.state === 'chase' || mo.state === 'windup' || mo.state === 'slamWait' || mo.state === 'dashPrep')) continue;
    const s = toScreen(mo.x, 0.5, mo.y);
    if (s && s.x > 20 && s.x < innerWidth - 20 && s.y > 20 && s.y < innerHeight - 20) continue;
    const e = edgePoint(relAng(Math.atan2(mo.y - p.y, mo.x - p.x)), 26);
    ctx.fillStyle = mo.boss ? '#ff3030' : 'rgba(255,70,70,0.85)';
    ctx.beginPath(); ctx.arc(e.x, e.y, mo.boss ? 9 : 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  // 맞은 방향 화살표 (앞쪽이 아닐 때)
  for (let i = hits.length - 1; i >= 0; i--) {
    const h = hits[i];
    h.t += dt;
    if (h.t > 1.2) { hits.splice(i, 1); continue; }
    const rel = relAng(h.ang);
    if (Math.abs(rel) < 0.5) continue;
    const e = edgePoint(rel, 60);
    ctx.save();
    ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(e.dy, e.dx));
    ctx.globalAlpha = 1 - h.t / 1.2;
    ctx.fillStyle = '#ff3a3a';
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-8, -18); ctx.lineTo(-2, 0); ctx.lineTo(-8, 18); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // 맞았을 때 화면 가장자리 빨갛게
  if (p.hurt > 0) {
    const g = ctx.createRadialGradient(innerWidth / 2, innerHeight / 2, Math.min(innerWidth, innerHeight) * 0.3, innerWidth / 2, innerHeight / 2, Math.max(innerWidth, innerHeight) * 0.7);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,0,0,${0.5 * p.hurt / 0.2})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, innerWidth, innerHeight);
  }
  // 조준점: 공격이 닿는 몬스터가 있으면 빨강
  const arc = COMBAT.attackArc * Math.PI / 360;
  const inReach = G.monsters.some(mo => {
    const d = Math.hypot(mo.x - p.x, mo.y - p.y);
    return d <= COMBAT.attackRange + mo.r && (d < 0.5 + mo.r || Math.abs(relAng(Math.atan2(mo.y - p.y, mo.x - p.x))) <= arc);
  });
  const cx = innerWidth / 2, cy = innerHeight / 2;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 4;
  const cross = () => { ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx - 3, cy); ctx.moveTo(cx + 3, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 3); ctx.moveTo(cx, cy + 3); ctx.lineTo(cx, cy + 10); ctx.stroke(); };
  cross();
  ctx.strokeStyle = inReach ? '#ff4040' : '#ffffff'; ctx.lineWidth = 2;
  cross();
}
