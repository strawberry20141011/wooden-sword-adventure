// 싸움: 기본 공격, 대쉬, 피해 계산, 탄 (기술은 skills.js)
import { COMBAT, WEAPONS, SWING_MUL, hasRelic } from './data.js';
import { weaponType } from './loot.js';
import { updateSkills, onHitMonster, onKillMonster, onPlayerHurt } from './skills.js';
import { G } from './state.js';
import { moveEntity, collides, onMonsterDead, warpTo } from './world.js';
import { gainExp, useMp, mineDmg } from './player.js';
import { rollLoot } from './loot.js';
import { AREAS } from './maps.js';
import { addText, notify, burst, effect } from './fx.js';
import { netOn, netHit, netKilled, myId, setNetHooks } from './net.js';
import { foes, pvpHit } from './pvp.js';

const DEG = Math.PI / 180;

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

// ---------- 몬스터에게 피해 ----------
export function damageMonster(m, raw, opt = {}) {
  if (m.pvp) { if (!opt.dot) pvpHit(m, raw, opt); return; } // PvP: 다른 사람 (pvp.js)
  if (m.dead) return;
  const p = G.player;
  const D = m.def;
  if (D.immortal) { if (!opt.dot) addText(m.x, m.y - m.r - 0.6, '처치할 수 없어요', '#c8b8ff'); return; }
  let dmg = raw;
  // 광석: 곡괭이 기본 공격으로만 캠 (마나 코어 채광 데미지·채굴의 정석이 더해짐)
  if (D.ore) {
    if (!opt.basic || WEAPONS[p.equip.weapon.tier].type !== 'pick') { if (!opt.dot) addText(m.x, m.y - m.r - 0.6, '곡괭이로 캐야 해요', '#9ad8ff'); return; }
    dmg *= 1 + mineDmg(p) + (p.slots.includes('채굴의 정석') ? 0.5 : 0);
  }
  // 잊혀진 고대 거석상: 뒤쪽을 때리면 15배 (위키)
  if (D.backMul && (p.x - m.x) * (m.face || 1) < 0) { dmg *= D.backMul; opt = { ...opt, color: '#ffd24a' }; }
  // 칼드라크: 1페이즈 3번, 2페이즈 5번 피함 (위키)
  if (D.dodge) {
    if (m.dodges == null) m.dodges = D.dodge[0];
    if (m.dodges > 0 && (m.dodgeAt || 0) <= G.time) { m.dodges--; m.dodgeAt = G.time + 2; addText(m.x, m.y - m.r - 0.6, '회피!', '#c8c8ff'); return; }
  }
  if (m.curse > 0) dmg *= 1.2; // 저주: 받는 피해 20% 증가
  if (!opt.dot && hasRelic(p, '생명 포식자')) dmg += p.maxHp * 0.035; // 유물: 최대체력의 3.5%만큼 추가 데미지
  const crit = false; // 치명타·무작위 피해 없음: 같은 공격이면 늘 같은 피해
  if (!opt.pierceDef) dmg *= COMBAT.defK / (COMBAT.defK + m.defn); // 맹습: 방어력 관통
  dmg = Math.max(1, Math.round(dmg));
  if (D.metal) dmg = 1;   // 방어력 「메탈」: 한 번에 1씩만 닳음
  // 같은 세계: 남이 맡은 몹은 피해를 주인에게 보냄 (화면에는 바로 보여 줌, 죽음은 주인이 알려 줌)
  if (m.mirror) {
    m.hp = Math.max(1, m.hp - dmg);
    m.hitFlash = 0.12;
    addText(m.x, m.y - m.r - 0.6, dmg, opt.color || '#ffffff');
    if (opt.bleed) { m.bleed = 3; m.bleedHit = Math.max(m.bleedHit && m.bleed > 0 ? m.bleedHit : 0, p.atk * opt.bleed); }
    netHit(m, dmg);
    if (!opt.dot) onHitMonster(m, opt);
    return;
  }
  m.contrib[myId()] = (m.contrib[myId()] || 0) + dmg; // 기여도: 내가 준 피해
  // 칼드라크 2페이즈 (위키: 체력이 일정 이하로 내려가면 60% 회복. 패턴 공략 영상: 「피가 50퍼가 깎인 칼드는 아무것도 안합니다」 → 회복 → 영역전개)
  if (D.phase2 && !m.phase2 && m.hp - dmg <= m.maxHp * 0.5) {
    m.phase2 = true; if (D.skills2) { m.skillsNow = D.skills2; m.cds = {}; m.stun = 2; } m.hp = Math.min(m.maxHp, Math.max(1, m.hp - dmg) + m.maxHp * D.phase2); m.dodges = D.dodge ? D.dodge[1] : 0;
    addText(m.x, m.y - m.r - 1, '2페이즈! 체력 60% 회복', '#ff4a6a', true);
    return;
  }
  m.hp -= dmg;
  m.hitFlash = 0.12;
  m.provoked = 6;
  if (!m.boss && !opt.noKnock) {
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy) || 1;
    moveEntity(m, (dx / d) * 0.18, (dy / d) * 0.18);
  }
  addText(m.x, m.y - m.r - 0.6, crit ? dmg + '!' : dmg, opt.color || (crit ? '#ffd24a' : '#ffffff'), crit);
  if (opt.bleed) { m.bleed = 3; m.bleedHit = Math.max(m.bleedHit && m.bleed > 0 ? m.bleedHit : 0, p.atk * opt.bleed); }
  if (m.crystal && !opt.dot) m.crystal.hits++;
  if (m.crystal && m.crystal.store != null && opt.skill !== '창세의 반작용') m.crystal.store += dmg; // 창세의 반작용: 5초 동안 받은 피해를 모아 둠
  if (!opt.dot) onHitMonster(m, opt);
  if (m.hp <= 0 && !m.dead && m.onZero && m.onZero(m)) { m.hp = 1; return; } // 사막 레이드 아누비스: 쓰러지면 기절 (짝을 8초 안에 잡아야 함)
  if (m.hp <= 0 && !m.dead) killMonster(m, opt);
}

// 기여도: 최대 체력 중 내가 준 피해 비율 (혼자 잡았으면 1)
export const KILL_SHARE = 0.07; // 7% 이상 때려야 처치로 침
export function myShare(m) {
  const c = m.contrib || {}, me = myId();
  const others = Object.keys(c).some(k => k !== me && c[k] > 0);
  if (!others) return 1;
  return (c[me] || 0) / m.maxHp;
}
function killMonster(m, opt = {}) {
  if (m.shared && netOn()) netKilled(m); // 같은 사냥터 사람들에게: 이 몹이 죽었어요 (+ 누가 얼마나 때렸는지)
  finishKill(m, opt);
}
function finishKill(m, opt = {}) {
  const p = G.player;
  burst(m.x, m.y - 0.3, m.def.color, m.boss ? 40 : 12, m.boss ? 6 : 4);
  const share = myShare(m);
  if (share < KILL_SHARE) { // 7% 미만: 처치로 안 침 (보상·처치 수 없음)
    if ((m.contrib || {})[myId()] > 0) addText(m.x, m.y - m.r - 1.2, `기여도 ${(share * 100).toFixed(1)}% — 7% 미만이라 보상 없음`, '#ff9a7a');
    onMonsterDead(m);
    return;
  }
  // 권장 레벨보다 낮으면 경험치·골드·아이템(재료·장신구·기술) 모두 없음
  const under = p.lv < m.rec;
  if (under) addText(m.x, m.y - m.r - 1.2, '권장 레벨 미달 — 보상 없음', '#ff7a7a');
  else {
    const fish = hasRelic(p, '낚시대') ? 500 : 0; // 유물: 처치시 500 골드
    p.gold += m.gold + fish;
    addText(m.x, m.y - m.r - 1.0, `+${m.gold + fish} G`, '#ffd24a');
    gainExp(m.exp);
    rollLoot(m);
  }
  onKillMonster(m, { ...opt, noReward: under });
  onMonsterDead(m);
  if (m.boss) notify(`${m.def.name}을(를) 쓰러뜨렸다!`, '#ffd24a');
}

G.hooks.burnTick = (m) => damageMonster(m, m.burnDps * 0.5, { dot: true, noKnock: true, color: '#ff9a4a' });
G.hooks.bleedTick = (m) => damageMonster(m, m.bleedHit, { dot: true, noKnock: true, color: '#ff4a6a' });

// ---------- 주인공이 맞음 ----------
export function hitPlayer(raw, src, opt = {}) {
  const p = G.player;
  if (p.dead || p.invuln > 0) return false;
  let dmg = opt.fixed ? raw : raw * COMBAT.defK / (COMBAT.defK + p.def); // fixed: 방어력 무시 (일섬 빈사)
  dmg = Math.max(1, Math.round(dmg));
  p.hp -= dmg;
  onPlayerHurt(dmg, opt, src);
  p.hurt = 0.2;
  if (src && G.hooks.onHurt) G.hooks.onHurt(src);
  addText(p.x, p.y - 1.1, dmg, '#ff5a5a');
  if (p.hp <= 0) {
    killPlayer();
  }
  return true;
}

function killPlayer() {
  const p = G.player;
  p.hp = 0; p.dead = true; p.dash = null; p.combo = null; p.aura = null; p.channel = null; p.chain = null; p.diamond = null; p.fuse = null;
  burst(p.x, p.y - 0.4, '#ff5a5a', 20);
  if (G.hooks.onDeath) G.hooks.onDeath();
}

// ---------- 내가 걸리는 상태 (몬스터 특징) ----------
// 지속 피해: 방어력과 상관없이 정해진 피해가 1초마다 들어감
const DOT = {
  curse:  { name: '저주', icon: '☠', color: '#c77dff' },  // 미라: 1씩 10번
  burn:   { name: '화상', icon: '🔥', color: '#ff8a2a' },  // 마그마 블래스터, 타이탄 아머로드
  bleed:  { name: '출혈', icon: '🩸', color: '#ff4a4a' },  // 무사
  poison: { name: '독', icon: '🟢', color: '#7ee05a' },    // 나락화 박쥐
};
export function applyStatus(kind, o = {}) {
  const p = G.player;
  if (p.dead) return;
  const st = p.st || (p.st = {});
  if (kind === 'cold' && hasRelic(p, '프로스티 아머')) return; // 유물: 추위 저항
  if (DOT[kind]) {
    if (kind === 'burn' && (p.slots.includes('고무 피부') || p.slots.includes('절대 피부'))) return;
    const cur = st[kind];
    if (!cur || o.dmg >= cur.dmg) st[kind] = { dmg: o.dmg, left: o.ticks, t: cur ? cur.t : 1 };
    else cur.left = Math.max(cur.left, o.ticks);
    if (!cur) addText(p.x, p.y - 1.4, DOT[kind].name + '!', DOT[kind].color);
  } else if (kind === 'slow') {
    if (!(st.slow > 0)) addText(p.x, p.y - 1.4, '느려짐!', '#e8d27a');
    st.slow = Math.max(st.slow || 0, o.t || 2);
  } else if (kind === 'cold') {
    // 냉기: 10틱 동안 느려지고, 다 지나면 얼어서 잠깐 못 움직이고 못 때림
    if (st.cold || st.freeze > 0) return;
    st.cold = { left: 10, t: 1 };
    addText(p.x, p.y - 1.4, '냉기!', '#a6ecff');
  }
}
export function isFrozen() { const st = G.player.st; return !!(st && st.freeze > 0); }

function tickStatus(dt) {
  const p = G.player;
  if (p.dead) return;
  // 마그마 웅덩이 위에 서 있으면 화상
  for (const e of G.effects) if (e.magma && Math.hypot(p.x - e.x, p.y - e.y) < e.radius + p.r * 0.5) applyStatus('burn', { dmg: e.magma, ticks: 3 });
  const st = p.st;
  if (!st) return;
  for (const k in DOT) {
    const d = st[k];
    if (!d) continue;
    d.t -= dt;
    if (d.t <= 0) {
      d.t += 1; d.left--;
      p.hp -= d.dmg;
      addText(p.x, p.y - 1.1, d.dmg, DOT[k].color);
      if (p.hp <= 0) { killPlayer(); return; }
      if (d.left <= 0) delete st[k];
    }
  }
  if (st.slow > 0) st.slow -= dt;
  if (st.cold) {
    st.cold.t -= dt;
    if (st.cold.t <= 0) { st.cold.t += 1; st.cold.left--; }
    if (st.cold.left <= 0) { delete st.cold; st.freeze = 1.5; addText(p.x, p.y - 1.4, '얼어붙음!', '#d8f6ff'); }
  }
  if (st.freeze > 0) { st.freeze -= dt; p.dash = null; }
}
export function statusList() {
  const st = G.player.st || {}, out = [];
  for (const k in DOT) if (st[k]) out.push(`${DOT[k].icon} ${DOT[k].name} ${st[k].left}틱`);
  if (st.slow > 0) out.push(`🐌 느려짐 ${Math.ceil(st.slow)}초`);
  if (st.cold) out.push(`❄️ 냉기 ${st.cold.left}틱`);
  if (st.freeze > 0) out.push(`🧊 얼어붙음 ${st.freeze.toFixed(1)}초`);
  return out;
}
export function statusSpeed() {
  const st = G.player.st;
  if (!st) return 1;
  if (st.freeze > 0) return 0;
  let k = 1;
  if (st.slow > 0) k *= 0.6;
  if (st.cold) k *= 0.75;
  return k;
}

export function revive() {
  const p = G.player;
  // 죽어도 경험치는 그대로
  p.dead = false; p.st = {};
  p.hp = p.maxHp; p.mp = p.maxMp;
  // 스폰 설정한 자리가 있으면 거기서, 없으면 루나마을 광장
  // 2세계에서 죽었는데 스폰 자리가 1세계면 루나아크 회관에서 (세계를 넘어가지 않게)
  const w2 = AREAS[p.area]?.world === 2, sw2 = p.spawn && AREAS[G.map.zoneAt(p.spawn.x, p.spawn.y)]?.world === 2;
  const s = (p.spawn && w2 === !!sw2) ? p.spawn : (w2 ? G.map.starts.lunaHall : (p.spawn && !sw2 ? p.spawn : G.map.starts.village));
  warpTo(s.x, s.y);
}

// ---------- 기본 공격 ----------
// 검 분류마다 닿는 거리·폭, 검마다 휘두르는 간격이 다름
export function basicAttack() {
  const p = G.player;
  if (isFrozen()) return;
  if (G.hooks.claw && G.hooks.claw()) return; // 할퀴기·마나클로: 기본 공격이 손톱으로 바뀜
  const W = WEAPONS[p.equip.weapon.tier], WT = weaponType(p.equip.weapon);
  p.atkCd = W.speed * SWING_MUL;
  p.swingN = (p.swingN || 0) + 1; // 같은 세계: 다른 사람 화면에서 칼을 휘두름
  const a = p.aim;
  p.swing = { t: 0, dur: Math.min(0.2, p.atkCd * 0.8), ang: a, stab: W.type === 'spear' };
  effect({ type: 'swing', x: p.x, y: p.y - 0.3, ang: a, arc: WT.arc * DEG, range: WT.range, dur: 0.18, follow: null });
  for (const m of foes().slice()) {
    const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy);
    if (d > WT.range + m.r) continue;
    if (d > 0.5 + m.r && angDiff(Math.atan2(dy, dx), a) > (WT.arc * DEG) / 2) continue;
    damageMonster(m, p.atk, { basic: true });
  }
  // 갑옷 고블린의 돌을 평타로 치면 되튕겨 갑옷 고블린이 맞음 (위키)
  for (const pr of G.projs) {
    if (!pr.rock || pr.owner !== 'monster') continue;
    const dx = pr.x - p.x, dy = pr.y - p.y, d = Math.hypot(dx, dy);
    if (d > WT.range + 0.5 || (d > 0.6 && angDiff(Math.atan2(dy, dx), a) > (WT.arc * DEG) / 2 + 0.3)) continue;
    const src = pr.src && !pr.src.dead ? pr.src : null;
    const ang = src ? Math.atan2(src.y - pr.y, src.x - pr.x) : a;
    const sp = Math.hypot(pr.vx, pr.vy) * 1.3;
    Object.assign(pr, { owner: 'player', vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, hit: new Set(), dmg: p.atk * 3, life: 2, skill: '돌 되받아치기', rock: false, color: '#ffd27a' });
    addText(pr.x, pr.y - 1, '되받아치기!', '#ffd27a');
  }
}

// ---------- 대쉬 ----------
export function dash() {
  const p = G.player;
  if (p.dashCd > 0 || p.dead || p.dash || isFrozen()) return;
  if (p.mp < COMBAT.dashMp) { addText(p.x, p.y - 1.1, '마나 부족', '#7fb0ff'); p.dashCd = 0.3; return; }
  useMp(p, COMBAT.dashMp);
  p.dashCd = COMBAT.dashCooldown;
  const sp = COMBAT.dashDist / COMBAT.dashTime;
  p.dash = { vx: Math.cos(p.aim) * sp, vy: Math.sin(p.aim) * sp, t: COMBAT.dashTime };
  p.invuln = COMBAT.dashTime + 0.05;
  p.lastDash = G.time;
  effect({ type: 'trail', x: p.x, y: p.y, dur: 0.3 });
}

// ---------- 탄 ----------
export function fireProjectile(pr) { if (pr.h == null) pr.h = G.map.floorAt(pr.x, pr.y); G.projs.push(pr); }

export function updateProjectiles(dt) {
  const p = G.player;
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const pr = G.projs[i];
    if (!pr) continue; // 죽어서 다시 시작하면 탄 목록이 비워짐
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    pr.life -= dt;
    let gone = pr.life <= 0 || collides(pr.x, pr.y + 0.2, 0.05, true, pr.h);
    if (!gone && pr.owner === 'player') {
      for (const m of foes().slice()) {
        if (pr.hit.has(m)) continue;
        if (Math.hypot(m.x - pr.x, m.y - pr.y) > m.r + pr.r) continue;
        pr.hit.add(m);
        if (pr.burn) { m.burn = pr.burnTime; m.burnDps = pr.burn; }
        damageMonster(m, pr.dmg, { skill: pr.skill });
        if (!pr.pierce) { gone = true; break; }
      }
    } else if (!gone && pr.owner === 'monster' && !p.dead) {
      if (Math.hypot(p.x - pr.x, p.y - pr.y) < p.r + pr.r) {
        if (hitPlayer(pr.dmg, { x: pr.x - pr.vx, y: pr.y - pr.vy }, { burn: pr.pburn, frost: pr.frost }) && pr.cold) applyStatus('cold');
        gone = true;
      }
    }
    if (gone) G.projs.splice(i, 1);
  }
}

// ---------- 주인공 매 순간 처리 (대쉬·찌르기·쿨타임) ----------
export function updatePlayerCombat(dt) {
  const p = G.player;
  if (p.atkCd > 0) p.atkCd -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.potCd > 0) p.potCd -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  tickStatus(dt);
  if (p.hurt > 0) p.hurt -= dt;
  for (const k in p.skillCd) if (p.skillCd[k] > 0) p.skillCd[k] -= dt;
  if (p.swing) { p.swing.t += dt; if (p.swing.t > p.swing.dur) p.swing = null; }

  if (p.dash) {
    const d = p.dash;
    moveEntity(p, d.vx * dt, d.vy * dt);
    if (d.hit) {
      for (const m of foes().slice()) {
        if (d.hit.has(m) || Math.hypot(m.x - p.x, m.y - p.y) > m.r + 1.0) continue;
        d.hit.add(m); damageMonster(m, d.dmg, { skill: d.skill, bleed: d.bleed, pierceDef: d.pierceDef });
      }
    }
    if (Math.random() < 0.6) effect({ type: 'ghost', x: p.x, y: p.y, dur: 0.2 });
    d.t -= dt;
    if (d.t <= 0) p.dash = null;
  }

  updateSkills(dt);

}

// 같은 세계: 남이 내 몹을 때림 / 남이 맡은 몹이 죽음
setNetHooks({
  hitIn(m, d, from) {
    if (m.dead || d <= 0) return;
    m.contrib[from] = (m.contrib[from] || 0) + d;
    m.hp -= d; m.hitFlash = 0.12; m.provoked = 6;
    if (m.hp <= 0) killMonster(m, {});
  },
  killIn(m) { if (!m.dead) finishKill(m, {}); },
});
