// 게임 시작, 화면 전환, 키보드·마우스 입력
import { PLAYER_BASE, COMBAT, MATERIALS, WEAPONS, MANA_CORE, expToNext } from './data.js';
import { G } from './state.js';
import { loadWorld, warpTo, goArea, moveEntity, updateMonsters, updateSpawns, STEP, auraState, KEY_OPEN_MS, keyOpenUntil } from './world.js';
import { joinWorldKeys, leaveWorldKeys, shareKey } from './worldkeys.js';
import { AREAS, recLevel } from './maps.js';
import { newPlayer, useConsumable, recalc, gainExp } from './player.js';
import { basicAttack, dash, updateProjectiles, updatePlayerCombat, revive } from './combat.js';
import { useSkill, learn, knows } from './skills.js';
import { makeWeapon, addMat } from './loot.js';
import { updateFx, notify, askConfirm } from './fx.js';
import { init3d, resize3d, buildArea, render3d, V, FIRST_PERSON } from './draw3d.js';
import { initOverlay, resizeOverlay, drawOverlay, clearPopups } from './overlay.js';
import { UI, GIFT_EVERY, buildHotbar, updateHud, openWin, closeWin, toggleWin, nearNpc, bindWindow } from './ui.js';
import { save, load, hasSave, clearSave, syncSave } from './save.js';
import { joinLobby, leaveLobby } from './market.js';
import { netTick, netLeave } from './net.js';
import { togglePvp, pvpButton } from './pvp.js';
import { joinChat, leaveChat, openChat } from './chat.js';
import { ON, initOnline, signIn, signUp, signOut, flushCloud, deleteAccount } from './online.js';
import { claimTradeBag } from './trade.js';
import { useSlotItem } from './luna.js';
import { updateRaid, raidMpMul, raidOnDeath, raidOnStart } from './raid.js';

G.hooks.usePotion = (k) => useConsumable(k); // 아이템 칸의 포션
const $ = (id) => document.getElementById(id);
const canvas = $('game');
let running = false;
init3d(canvas);
initOverlay($('overlay'));
function resize() { resize3d(); resizeOverlay(); }
addEventListener('resize', resize);
resize();

// ---------- 세계 · 사냥터 ----------
let bannerTimer = 0;
G.hooks.onWorld = (m) => { buildArea(m); clearPopups(); };
G.hooks.onWarp = () => { clearPopups(); G.look.pitch = -0.08; if (G.player) { G.player.gatePass = {}; G.player._gSide = {}; G.player._gIn = {}; } };
// 다른 사냥터로 걸어 들어가면 이름과 권장 레벨을 크게 띄움
// 아이템을 써서 여는 곳 (알 수 없는 안개 · 아틀란티스 관문 문) / 기술을 파는 사람 (채광의 고수)
function npcUse(n) {
  const p = G.player;
  if (n.sellSkill) {
    const { id, cost } = n.sellSkill;
    if (knows(id)) { notify(`💬 ${n.name}: 이미 ${id}을(를) 알고 있구나`, '#ffd8e8'); return; }
    const lack = Object.entries(cost).filter(([k, c]) => (p.mats[k] || 0) < c);
    if (lack.length) { notify(`💬 ${n.name}: ${id}은(는) ${Object.entries(cost).map(([k, c]) => `${k} ${c}개`).join(' + ')}에 팔지`, '#ffd8e8'); return; }
    for (const [k, c] of Object.entries(cost)) p.mats[k] -= c;
    learn(id, `${n.name}에게 샀어요`);
    return;
  }
  const area = n.flag && n.flag.startsWith('key_') ? n.flag.slice(4) : null;
  if (area && AREAS[area] && AREAS[area].timedKey) {
    // 아틀란티스 관문: 누가 열쇠를 쓰면 모든 사람에게 20분 동안 열림
    const left = keyOpenUntil(n.flag) - Date.now();
    if (left > 0) { notify(`${n.name}: 이미 열려 있어요 (${Math.ceil(left / 60000)}분 남음)`, '#c8d0e0'); return; }
    if (!(p.mats[n.useItem] > 0)) { notify(`${n.name}: ${n.useItem}이(가) 있어야 열려요`, '#ff9a9a'); return; }
    p.mats[n.useItem]--;
    G.flags[n.flag] = Date.now() + KEY_OPEN_MS;
    shareKey(n.flag);
    notify(n.openMsg, '#9fffb0');
    save();
    return;
  }
  if (G.flags[n.flag]) { notify(`${n.name}: 이미 열려 있어요`, '#c8d0e0'); return; }
  if (!(p.mats[n.useItem] > 0)) { notify(`${n.name}: ${n.useItem}이(가) 있어야 열려요`, '#ff9a9a'); return; }
  p.mats[n.useItem]--;
  G.flags[n.flag] = true;
  notify(n.openMsg, '#9fffb0');
  save();
}
G.hooks.onZone = (id, prev, quiet) => {
  const A = AREAS[id], b = $('area-banner');
  // 아틀란티스 관문에서 나오면 문이 다시 닫힘 (들어갈 때마다 열쇠 하나)
  if (prev && AREAS[prev] && AREAS[prev].key && !AREAS[prev].timedKey && id === AREAS[prev].up) G.flags['key_' + prev] = false;
  // 단단한 벽 · 알 수 없는 바닥: 부서진 뒤 1분 지나면 다시 생김 (world.js relockTick)
  if (prev === 'palace') G.flags.palaceCharm = false; // 수장의 궁전: 나가면 부적도 다시 받을 수 있음 (용력석을 또 넣어야 함)
  const lvs = [...(A.zones || []), ...(A.rooms || []), ...(A.boss ? [A.boss] : [])].map(z => recLevel(z.m));
  const rec = lvs.length ? Math.min(...lvs) : 0;
  b.innerHTML = A.name + (id === 'village' ? '<small>상점 · 대장간 · 안내인</small>' : id === 'luna' ? '<small>상점 · 대장간 · 조합소 · 유물 제작소</small>' : rec ? `<small>권장 레벨 ${rec}</small>` : '');
  b.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.remove('show'), 2200);
  if (!quiet) save();
};
// 크게 뜨는 획득 알림 (품질 90 이상 · 보스 전리품)
const bigQueue = [];
let bigBusy = false;
function showNextBig() {
  const el = $('big-loot');
  if (!bigQueue.length) { bigBusy = false; return; }
  bigBusy = true;
  const o = bigQueue.shift();
  el.innerHTML = `${o.text}<small>획득!</small>`;
  el.style.color = o.color;
  el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); setTimeout(showNextBig, 280); }, 1500);
}
G.hooks.bigLoot = (text, color) => { bigQueue.push({ text, color }); if (!bigBusy) showNextBig(); };

// 죽으면: 메시지 없이 바로 스폰 자리(없으면 루나마을)에서 다시 시작, 경험치는 그대로
G.hooks.onDeath = () => { if (raidOnDeath()) { save(); return; } revive(); save(); }; // 레이드: 죽으면 타이머 1분이 깎이고 바로 다시 일어남

// ---------- 입력 ----------
const keys = new Set();
addEventListener('keydown', (e) => {
  if (!running) return;
  if ((e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') && e.key !== 'Escape') return; // 글자 칠 때는 게임 키로 안 씀
  if (e.key === 'Enter' && !UI.open && openChat()) { e.preventDefault(); return; } // 채팅 쓰기
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat && !['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) return;
  keys.add(k);
  if (k === 'escape') {
    if (performance.now() - (G.pauseAt || 0) < 300) return; // 방금 Esc로 마우스가 풀리며 열린 창
    if (UI.open === 'starter') return; // 기초 기술은 꼭 골라야 해요
    if (UI.open) closeWin(); else openWin('pause');
    return;
  }
  if (k === ' ') { if (!UI.open) jump(); return; }
  if (k === 'shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (UI.open || G.player.dead) return;
    G.hooks.setShiftLock(!G.shiftLock);
    notify(G.shiftLock ? '🔒 쉬프트락 켜짐' : '🔓 쉬프트락 꺼짐 · 오른쪽 버튼을 누른 채 끌면 화면이 돌아가요', '#ffe9b0');
    return;
  }
  if (k === 'i') { toggleWin('bag'); return; }
  if (k === 'c') { toggleWin('stats'); return; }
  if (k === 'k') { toggleWin('skills'); return; }
  if (k === 'b') { toggleWin('dex'); return; }
  if (k === 'j') { toggleWin('trade'); return; }
  if (k === 'p') { togglePvp(); return; }
  if (UI.open || G.player.dead) return;
  if (k === 'q') dash();
  else if (k === 'e') useSkill(0);
  else if (k === 'r') useSkill(1);
  else if (k === 't') useSkill(2);
  else if (k === '1' || k === '2' || k === '3') useSlotItem(+k - 1); // 아이템 칸 (가방 → 아이템에서 고르기)
  else if (k === 'f') {
    const n = nearNpc(); if (n) { if (n.id === 'paradiseNpc' && G.hooks.paradiseTalk && G.hooks.paradiseTalk()) return; if (n.id === 'palaceAltar') { G.hooks.palaceAltar(); return; } if (n.id === 'hwGrail') { G.hooks.hwGrail(); return; } if (n.id === 'smMemory') { G.hooks.oldMemory(); return; } if (n.id === 'smEnter' || n.id === 'smExit') { G.hooks.sakuraGo(n.id === 'smEnter'); return; } if (n.talk) { notify(`💬 ${n.name}: 「${n.talk}」`, '#ffd8e8'); return; } if (n.useItem || n.sellSkill) { npcUse(n); return; } UI.npcName = n.name; openWin(n.id); return; }
    // 스폰 설정 자리
    const p = G.player, sp = G.map.spawnPts.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 2.6);
    if (sp) {
      p.spawn = { area: sp.area, x: sp.x, y: sp.y + 1.6 };
      notify(`${AREAS[sp.area].name}에 스폰을 설정했어요. 쓰러지면 여기서 다시 시작해요`, '#9fffb0');
      save();
    }
  }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); G.mouse.down = false; rotating = false; });

// ---------- 1인칭: 마우스 잡기 ----------
G.look = { pitch: -0.08, elev: 0.55 }; // pitch: 1인칭 고개, elev: 3인칭 카메라 높이 각도
const SENS = { slow: 0.0012, normal: 0.0022, fast: 0.0038 };
G.sens = localStorage.getItem('rpg-sens') || 'normal';
G.hooks.setSens = (k) => { G.sens = k; localStorage.setItem('rpg-sens', k); };
const locked = () => document.pointerLockElement === canvas;
// 쉬프트락: Shift로 켜기/끄기
//  켜짐 = 마우스만 움직여도 화면이 돌아감 (크롬은 마우스를 붙잡음)
//  꺼짐 = 포인터가 보이고, 오른쪽 버튼을 누른 채 끌어야 돌아감
// noLock: 마우스 붙잡기를 브라우저가 막음(앱 안 미리보기 등)
G.shiftLock = localStorage.getItem('rpg-shiftlock') !== 'off';
let noLock = false, rotating = false, skipPause = false, edgeTold = false;
const playing = () => running && !UI.open && !G.player.dead;
// 왼쪽 클릭이 공격이 되는 상태
const active = () => locked() || (playing() && (!G.shiftLock || noLock));
// retry: 클릭할 때마다 다시 붙잡아 봄 (한 번 실패했다고 영영 포기하지 않음)
function lock(retry = false) {
  if (!playing() || (noLock && !retry) || !G.shiftLock || locked()) return;
  try {
    const r = canvas.requestPointerLock?.();
    if (r && r.catch) r.catch(lockFailed);
    else if (!canvas.requestPointerLock) lockFailed();
  } catch { lockFailed(); }
}
function lockFailed() {
  if (noLock) return;
  noLock = true;
  tellEdge();
}
function tellEdge() {
  if (edgeTold || !noLock || !G.shiftLock) return;
  edgeTold = true;
  notify('쉬프트락: 마우스를 움직이면 화면이 돌아요. 포인터가 창 끝에 닿으면 그쪽으로 계속 돌아요', '#ffe14a');
}
document.addEventListener('pointerlockerror', lockFailed);
G.hooks.unlock = () => { if (locked()) { skipPause = true; document.exitPointerLock(); } };
G.hooks.setShiftLock = (on) => {
  G.shiftLock = on;
  localStorage.setItem('rpg-shiftlock', on ? 'on' : 'off');
  rotating = false;
  if (!on && locked()) { skipPause = true; document.exitPointerLock(); }
  if (on) { lock(); tellEdge(); }
};
document.addEventListener('pointerlockchange', () => {
  if (locked()) { skipPause = false; noLock = false; return; }
  if (skipPause) { skipPause = false; return; } // Shift로 끄거나 창을 열어서 풀린 것
  // Esc를 누르면 브라우저가 마우스를 풀어 줌 → 일시정지 창 열기
  if (running && !UI.open && !G.player.dead) { openWin('pause'); G.pauseAt = performance.now(); }
});
// 한 번에 이만큼(px)보다 크게 움직인 값은 버림: 창 밖에 나갔다 들어오거나 마우스를 붙잡는 순간
// 브라우저가 엉뚱하게 큰 값을 줘서 화면이 휙 돌아가던 버그
const MAX_MOVE = 150;
document.addEventListener('mousemove', (e) => {
  if (G.paused) return;
  const wasIn = steer.in;
  steer.x = e.clientX; steer.y = e.clientY; steer.in = true;
  steer.over = e.target === canvas;                       // 메뉴·단축칸 위가 아니라 게임 화면 위
  if (rotating && !(e.buttons & 2)) rotating = false;      // 창 밖에서 오른쪽 버튼을 뗀 경우
  const lk = locked();
  const turn = lk || (playing() && (rotating || (steering() && steer.over)));
  if (!turn) return;
  if (!lk && !wasIn) return;                               // 창 밖에서 막 들어온 첫 움직임은 버림
  const mx = e.movementX, my = e.movementY;
  if (Math.abs(mx) > MAX_MOVE || Math.abs(my) > MAX_MOVE) return;
  const k = SENS[G.sens] || SENS.normal;
  const p = G.player;
  if (!p.dead) p.aim += mx * k;
  if (FIRST_PERSON) G.look.pitch = Math.max(-0.7, Math.min(0.45, G.look.pitch - my * k));
  else G.look.elev = Math.max(0.08, Math.min(1.35, G.look.elev + my * k)); // 마우스 아래 = 위에서 내려다보기
});
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 2) { if (!locked()) rotating = true; return; }
  if (e.button !== 0) return;
  if (G.shiftLock && !locked()) lock(true); // 쉬프트락이면 클릭할 때마다 마우스 붙잡기
  if (!active()) return; // 첫 클릭은 마우스 잡기만
  G.mouse.down = true;
  G.mouse.queued = 0.3; // 짧은 클릭도 놓치지 않도록 잠깐 기억
});
addEventListener('mouseup', (e) => { if (e.button === 0) G.mouse.down = false; if (e.button === 2) rotating = false; });
$('lock-hint').addEventListener('click', lock);
// 마우스를 붙잡을 수 없는 창 + 쉬프트락: 마우스가 움직인 만큼 돌고,
// 포인터가 창 왼쪽·오른쪽 끝에 닿아 있을 때만 그쪽으로 천천히 계속 돌기
const steer = { x: 0, y: 0, in: false, over: false };
const STEER_EDGE = 40; // 창 끝 띠 너비(px)
const steering = () => noLock && G.shiftLock && playing() && !rotating;
document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) steer.in = false; }); // 창 밖으로 나감
addEventListener('blur', () => { steer.in = false; rotating = false; }); // 다른 창으로 감
function steerTurn(dt) {
  if (!steering() || !steer.in || !steer.over || G.player.dead) return; // 메뉴·단축칸 위에서는 안 돎
  const k = (SENS[G.sens] || SENS.normal) / SENS.normal;
  const ax = steer.x < STEER_EDGE ? -1 : steer.x > innerWidth - STEER_EDGE ? 1 : 0;
  G.player.aim += ax * 2.2 * k * dt;
}
// 휠: 카메라 가깝게·멀게
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (FIRST_PERSON) return;
  V.camDist = Math.max(2.5, Math.min(13, V.camDist * (e.deltaY > 0 ? 1.12 : 1 / 1.12)));
}, { passive: false });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

$('btn-pvp').addEventListener('click', () => togglePvp());
document.querySelectorAll('#menu-btns button[data-open]').forEach(b => b.addEventListener('click', () => toggleWin(b.dataset.open)));

// ---------- 점프·떨어지기 ----------
// p.z = 발 높이, p.vz = 위아래 빠르기, p.air = 공중에 있음
const GRAV = 30, JUMP_V = Math.sqrt(2 * GRAV * 2.1); // 약 2.1칸 높이
function jump() {
  const p = G.player;
  if (!running || p.dead || p.air || p.windup) return;
  p.vz = JUMP_V; p.air = true;
}
function updateFall(dt) {
  const p = G.player, m = G.map;
  const fl = m.floorAt(p.x, p.y);
  if (p.z == null || isNaN(p.z)) { p.z = fl; p.vz = 0; p.air = false; }
  if (!p.air) {
    if (fl < p.z - STEP) { p.air = true; p.vz = 0; } // 턱에서 걸어 나감 → 떨어짐
    else { p.z = fl; return; }                       // 비탈·낮은 턱은 그냥 붙어서 걸음
  }
  p.vz -= GRAV * dt;
  p.z += p.vz * dt;
  const roof = m.roofAt(p.x, p.y);
  if (p.z + 1.5 > roof) { p.z = roof - 1.5; if (p.vz > 0) p.vz = 0; } // 천장에 머리 닿음
  if (p.z <= fl) { p.z = fl; p.vz = 0; p.air = false; }              // 땅에 닿음
}

// ---------- 15분 보상: 강방 1개 + 레벨×1000 G (창을 열어 멈춰도 셈) ----------
function giftTick(dt) {
  const p = G.player;
  if (!p || p.dead) return;
  p.giftT = (p.giftT || 0) + dt;
  if (p.giftT < GIFT_EVERY) return;
  p.giftT -= GIFT_EVERY;
  const gold = p.lv * 1000;
  p.items.protect += 1; p.gold += gold;
  notify(`🎁 15분 보상: 🔰 강방 1개 + 💰 ${gold.toLocaleString()} G`, '#ffe9a0');
  save();
}

// ---------- 매 순간 ----------
let saveT = 0;
function update(dt) {
  const p = G.player;
  G.time += dt;
  updateRaid(dt);

  if (!active()) G.mouse.down = false;
  if (!running) return;
  if (!p.dead) {
    // 바라보는 방향 기준: W 앞, S 뒤, A 왼쪽, D 오른쪽
    let fwd = 0, str = 0;
    if (keys.has('w') || keys.has('arrowup')) fwd += 1;
    if (keys.has('s') || keys.has('arrowdown')) fwd -= 1;
    if (keys.has('a') || keys.has('arrowleft')) str -= 1;
    if (keys.has('d') || keys.has('arrowright')) str += 1;
    p.moving = (fwd || str) && !p.dash;
    if (p.moving) {
      const c = Math.cos(p.aim), s = Math.sin(p.aim);
      let mx = c * fwd - s * str, my = s * fwd + c * str;
      const l = Math.hypot(mx, my);
      const sp = PLAYER_BASE.speed * (p.spdMul || 1);
      moveEntity(p, (mx / l) * sp * dt, (my / l) * sp * dt);
      p.walkT += dt;
    }
    const mul = p.area === 'village' ? COMBAT.villageRegenMul : 1;
    p.hp = Math.min(p.maxHp, p.hp + p.hpRegen * mul * dt);
    p.mp = Math.min(p.maxMp, p.mp + p.mpRegen * mul * raidMpMul() * dt);
    if (G.mouse.queued > 0) G.mouse.queued -= dt;
    if ((G.mouse.down || G.mouse.queued > 0) && p.atkCd <= 0 && !p.dash && !p.combo && !p.windup) { basicAttack(); G.mouse.queued = 0; }
    updatePlayerCombat(dt);
    updateFall(dt);
  }
  updateMonsters(dt);
  updateSpawns(dt);
  { const a = auraState(), p = G.player; p.skillLocked = a.lock; if (!!p.coreSuppressed !== a.sup) { p.coreSuppressed = a.sup; recalc(p); if (a.sup && p.core) notify('마나 코어가 억제됐어요!', '#ff8a8a'); } }
  updateProjectiles(dt);
  updateFx(dt);

  // 대장간 검 제작이 끝나면 알림
  if (p.craft && !p.craft.told && Date.now() >= p.craft.end) {
    p.craft.told = true;
    notify(`🔨 ${WEAPONS[p.craft.tier].name} 제작 완료! 대장장이 철수에게 받으러 가세요`, '#ffd24a');
  }

  saveT += dt;
  if (saveT > 15) { saveT = 0; save(); }
}

let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  if (running) {
    if (!G.paused) { update(dt); steerTurn(dt); }
    netTick(dt); pvpButton(); // 같은 세계: 내 위치·몹 보내기
    giftTick(dt);
    render3d(dt);
    $('lock-hint').classList.toggle('hidden', active() || !!UI.open || G.player.dead);
    $('shift-ind').classList.toggle('hidden', !G.shiftLock);
    document.body.classList.toggle('nocursor', steering()); // 붙잡을 수 없는 창: 포인터를 숨김
    drawOverlay(G.paused ? 0 : dt);
    updateHud();
  }
  requestAnimationFrame(frame);
}
// 창을 내리거나 다른 탭으로 가면 브라우저가 화면 그리기를 멈춤 → 온라인이면 그림 없이 게임만 계속 돌림
// (내가 맡은 몹·보스가 다른 사람 화면에서 멈추거나 사라지지 않게)
try {
  const tick = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' })));
  tick.onmessage = () => {
    const now = performance.now();
    if (!running || !ON.user || now - lastT < 150) return; // 화면이 그려지고 있으면 그쪽이 함
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    if (!G.paused) update(dt);
    netTick(dt);
  };
} catch { /* 무시 */ }

// ---------- 시작 화면 ----------
function showTitle() {
  running = false;
  leaveLobby();
  netLeave();
  leaveChat();
  leaveWorldKeys();
  save();
  $('hud').classList.add('hidden');
  $('lock-hint').classList.add('hidden');
  $('shift-ind').classList.add('hidden');
  $('steer-ring').classList.add('hidden');
  $('title').classList.remove('hidden');
  updateTitle();
}

// 시작 화면: 온라인이면 로그인해야 게임 버튼이 보임
function updateTitle() {
  const need = ON.enabled && !ON.user;
  $('auth').classList.toggle('hidden', !ON.enabled);
  $('auth-form').classList.toggle('hidden', !need);
  $('auth-me').classList.toggle('hidden', !ON.user);
  if (!ON.user) $('del-box').classList.add('hidden');
  $('au-name').textContent = ON.name + (ON.owner ? ' (게임 주인)' : '');
  $('play-btns').classList.toggle('hidden', need);
  $('btn-continue').classList.toggle('hidden', !hasSave());
}
async function doAuth(kind) {
  const id = $('au-id').value.trim(), pw = $('au-pw').value;
  const msg = $('auth-msg');
  msg.style.color = '#cfe6ff'; msg.textContent = kind === 'up' ? '가입하는 중…' : '로그인하는 중…';
  $('btn-login').disabled = $('btn-signup').disabled = true;
  try {
    const err = kind === 'up' ? await signUp(id, pw) : await signIn(id, pw);
    if (err) { msg.style.color = '#ffb0a0'; msg.textContent = err; return; }
    await syncSave();
    $('au-pw').value = '';
    msg.style.color = '#9fffb0'; msg.textContent = kind === 'up' ? '가입했어요! 새 게임을 눌러 시작하세요' : '어서 오세요!';
    updateTitle();
  } catch (e) {
    msg.style.color = '#ffb0a0'; msg.textContent = '서버에 연결하지 못했어요';
    console.warn(e);
  } finally {
    $('btn-login').disabled = $('btn-signup').disabled = false;
  }
}
$('btn-login').addEventListener('click', () => doAuth('in'));
$('btn-signup').addEventListener('click', () => doAuth('up'));
$('au-pw').addEventListener('keydown', (e) => { if (e.key === 'Enter') doAuth('in'); });
$('btn-logout').addEventListener('click', async () => { await signOut(); $('auth-msg').textContent = ''; updateTitle(); });
$('btn-delacc').addEventListener('click', () => { $('del-box').classList.remove('hidden'); $('del-pw').value = ''; $('del-pw').focus(); });
$('btn-delno').addEventListener('click', () => $('del-box').classList.add('hidden'));
$('btn-delok').addEventListener('click', async () => {
  const msg = $('auth-msg');
  $('btn-delok').disabled = true;
  msg.style.color = '#cfe6ff'; msg.textContent = '지우는 중…';
  const err = await deleteAccount($('del-pw').value);
  $('btn-delok').disabled = false;
  if (err) { msg.style.color = '#ffb0a0'; msg.textContent = err; return; }
  $('del-box').classList.add('hidden');
  msg.style.color = '#9fffb0'; msg.textContent = '계정을 지웠어요';
  updateTitle();
});
addEventListener('pagehide', () => { save(); flushCloud(); });
if (ON.enabled) {
  $('auth-msg').textContent = '서버에 연결하는 중…';
  initOnline().then(syncSave).then(() => { $('auth-msg').textContent = ''; updateTitle(); })
    .catch((e) => { console.warn(e); $('auth-msg').textContent = '서버에 연결하지 못했어요'; });
}

// 주인 계정 한 번만: Lv 130 · 마나 코어 Lv 50 · 가장 좋은 검 (망각의 집행자 품질 100 +35)
function ownerGrant(p) {
  // 두 번째 선물 (한 번만): 강방 5,000,000개
  if (!p.ownerGrant2) {
    p.ownerGrant2 = true;
    p.items.protect = (p.items.protect || 0) + 5000000;
    setTimeout(() => notify('👑 주인 계정 선물: 강방 5,000,000개 (가방 → 전리품)', '#ffd24a'), 2200);
    save();
  }
  if (p.ownerGrant1) return;
  p.ownerGrant1 = true;
  const w = p.equip.weapon;
  if (p.lv >= 130 && p.core && p.core.lv >= 50 && w && WEAPONS[w.tier] && WEAPONS[w.tier].max >= 1100 && w.q >= 100 && w.plus >= 35) { save(); return; } // 이미 받은 계정 (예전엔 받은 표시가 저장 안 됐음)
  while (p.lv < 130) { p.lv++; p.points += PLAYER_BASE.pointsPerLevel; }
  p.exp = 0;
  const coreLv = (p.core && p.core.lv) || 0;
  if (coreLv < 50) { p.points += (50 - coreLv) * MANA_CORE.points; p.core = { lv: 50, exp: 0 }; }
  const best = WEAPONS.reduce((bi, w, i) => (w.type !== 'pick' && w.max > WEAPONS[bi].max ? i : bi), 0);
  if (p.equip.weapon) p.bag.push(p.equip.weapon);
  p.equip.weapon = Object.assign(makeWeapon(best, 100), { plus: 35 });
  recalc(p);
  p.hp = p.maxHp; p.mp = p.maxMp;
  setTimeout(() => notify(`👑 주인 계정 선물: Lv 130 · 마나 코어 Lv 50 · ${WEAPONS[best].name} [품질 100] +35 (원래 검은 가방에) — 스탯 포인트를 찍어 주세요 (C)`, '#ffd24a'), 1000);
  save();
}

function startGame(fromSave) {
  const data = fromSave ? load() : null;
  if (data) {
    G.player = data.player; G.flags = data.flags; G.bossTimers = data.bossTimers;
  } else {
    G.player = newPlayer(); G.flags = {}; G.bossTimers = {};
  }
  G.time = 0; G.paused = false;
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
  running = true;
  const p = G.player;
  loadWorld();
  const st = G.map.starts[p.area] || G.map.starts.village;
  if (p.spawn && (p.spawn.area === 'dojo' || p.spawn.area === 'castle')) p.spawn = null; // 무사관·겨울성 스폰 자리는 없어짐 → 루나마을
  if (p.fixSpawn) { const sp = G.map.spawnPts.find(s => s.area === p.fixSpawn); if (sp) p.spawn = { area: sp.area, x: sp.x, y: sp.y + 1.6 }; delete p.fixSpawn; }
  if (data && p.x != null) warpTo(p.x, p.y); else warpTo(st.x, st.y);
  raidOnStart();
  if (ON.user) { joinLobby(); joinChat(); joinWorldKeys(); } // 접속한 사람 목록 (사람끼리 거래), 채팅, 함께 열리는 관문
  if (ON.user && ON.owner) ownerGrant(p);
  if (data) setTimeout(claimTradeBag, 1200); // 예전 보관함 물건 → 가방
  if (p.area === 'village' && !data) p.aim = -Math.PI / 2;
  if (!data) setTimeout(() => notify('안내인 하루에게 가서 F를 눌러 보세요!', '#9fffb0'), 1500);
  if (p.convertGold) { const g = p.convertGold; delete p.convertGold; setTimeout(() => notify(`보호구·강화석이 없어져서 ${g.toLocaleString()} G로 바꿔 드렸어요. 물약은 포션(소)이 됐어요`, '#ffd24a'), 800); }
  if (!p.starter) setTimeout(() => openWin('starter'), 300); // 처음 기초 기술 고르기
}

$('btn-new').addEventListener('click', async () => {
  if (hasSave() && !(await askConfirm('새 게임을 시작하면 저장된 게임이 지워져요. 계속할까요?'))) return;
  clearSave();
  startGame(false);
});
$('btn-continue').addEventListener('click', () => startGame(true));

buildHotbar();
bindWindow(showTitle);
showTitle();
requestAnimationFrame(frame);

// 시험용 (브라우저 콘솔에서 사용): rpg.lv(30), rpg.gold(10000), rpg.go('winter')
window.rpg = {
  G,
  lv(n) { const p = G.player; while (p.lv < n && p.lv < PLAYER_BASE.maxLevel) gainExp(expToNext(p.lv) - p.exp); },
  gold(n) { G.player.gold += n; },
  mats(n = 100) { for (const k in MATERIALS) addMat(k, n); },
  skill(id) { learn(id, '시험'); },
  go(id) { goArea(id); },
  gear(tier, q = 80) {
    const p = G.player;
    p.equip.weapon = makeWeapon(tier, q);
    recalc(p); p.hp = p.maxHp;
  },
};
