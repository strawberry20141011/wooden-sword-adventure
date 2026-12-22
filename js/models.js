// 3D 모델: 주인공·몬스터·NPC를 상자(블록)로 만들기
// 모든 모델은 +x 쪽을 바라보게 만들고, 바닥은 y = 0
import * as THREE from 'three';
import { WEAPONS, WEAPON_TYPES } from './data.js';
import { buildSword, disposeSword } from './swords.js';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
// 모서리를 살짝 둥글게 깎은 상자 (빛이 모서리에 맺혀서 덜 밋밋함)
const BOX = new RoundedBoxGeometry(1, 1, 1, 2, 0.07);
const CONE4 = new THREE.ConeGeometry(0.5, 1, 4);

class Model {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group();   // 통통 튀거나 숙이는 부분
    this.root.add(this.body);
    this.mats = [];
    this.legs = [];
    this.wings = [];
    this.heading = 0;
  }
  box(parent, w, h, d, x, y, z, color, emissive) {
    const mat = new THREE.MeshLambertMaterial({ color });
    if (emissive) { mat.emissive = new THREE.Color(emissive); mat.emissiveIntensity = 1; }
    mat.userData.baseEmissive = mat.emissive.clone();
    const m = new THREE.Mesh(BOX, mat);
    m.scale.set(w, h, d); m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    this.mats.push(mat);
    return m;
  }
  // 다리: 엉덩이에서 흔들리도록 묶음
  leg(w, h, d, x, z, color) {
    const g = new THREE.Group();
    g.position.set(x, h, z);
    this.box(g, w, h, d, 0, -h / 2, 0, color);
    this.body.add(g);
    this.legs.push(g);
    return g;
  }
  // 맞았을 때 번쩍 / 얼었을 때 파랗게
  tint(kind) {
    if (this._tint === kind) return;
    this._tint = kind;
    for (const m of this.mats) {
      if (kind === 'hit') m.emissive.set('#ffffff'), m.emissiveIntensity = 0.8;
      else if (kind === 'ice') m.emissive.set('#5fb8ff'), m.emissiveIntensity = 0.5;
      else if (kind === 'yellow') m.emissive.set('#ffd800'), m.emissiveIntensity = 0.9;
      else m.emissive.copy(m.userData.baseEmissive), m.emissiveIntensity = 1;
    }
  }
  animate(t, moving, speed = 10) {
    const s = moving ? Math.sin(t * speed) * 0.6 : 0;
    this.legs.forEach((l, i) => { l.rotation.z = i % 2 ? s : -s; });
    for (const w of this.wings) w.g.rotation.x = Math.sin(t * 16) * 0.7 * w.side;
    if (this.cape) this.cape.rotation.z = moving ? -0.25 - Math.abs(Math.sin(t * speed)) * 0.12 : -0.06 - Math.sin(t * 2) * 0.03;
    if (this.armL && this.isPlayer) this.armL.rotation.z = moving ? Math.sin(t * speed) * 0.5 : 0;
  }
  dispose() {
    for (const m of this.mats) m.dispose();
  }
}

// ---------------- 주인공 (둥근 몸: 공·알약·원통 모양) ----------------
const SPH = new THREE.SphereGeometry(0.5, 24, 16);
const CAP = new THREE.CapsuleGeometry(0.5, 1, 6, 14);                          // 세로 알약 (높이 2)
const CAPX = new THREE.CapsuleGeometry(0.5, 1, 6, 14).rotateZ(Math.PI / 2);    // 가로 알약 (길이 2, x 방향)
const PCYL = (top, bot) => new THREE.CylinderGeometry(top, bot, 1, 20);
const TORSO = PCYL(0.46, 0.54), SKIRT = PCYL(0.5, 0.64), BAND = PCYL(0.5, 0.5);
const CAPE_G = new THREE.CylinderGeometry(0.17, 0.25, 0.46, 18, 1, true, Math.PI + 0.25, Math.PI - 0.5);
function part(M, parent, geo, sx, sy, sz, x, y, z, color, o = {}) {
  const mat = new THREE.MeshLambertMaterial({ color, side: o.side || THREE.FrontSide });
  if (o.emis) mat.emissive = new THREE.Color(o.emis);
  mat.userData.baseEmissive = mat.emissive.clone();
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m); M.mats.push(mat);
  return m;
}
const sph = (M, p, sx, sy, sz, x, y, z, c, o) => part(M, p, SPH, sx, sy, sz, x, y, z, c, o);
// 두 점을 잇는 알약 (팔)
function limb(M, parent, a, b, r, color) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
  const m = part(M, parent, CAPX, len / 2, r * 2, r * 2, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, color);
  m.rotation.order = 'YZX';
  m.rotation.y = -Math.atan2(dz, dx);
  m.rotation.z = Math.atan2(dy, Math.hypot(dx, dz));
  return m;
}
export function makePlayer() {
  const M = new Model();
  M.isPlayer = true;
  const SKIN = '#f8d6b6', TUNIC = '#3a74c4', TUNIC_D = '#2b5896', PANTS = '#3c3650', LEATHER = '#6e4829', LEATHER_D = '#4a2e1a', GOLD = '#f0cc60', HAIR = '#5c3a22', HAIR_L = '#74492a', CAPE = '#cc3440', CAPE_D = '#9a2430';
  // 다리: 바지(알약) + 둥근 부츠
  for (const z of [0.08, -0.08]) {
    const g = new THREE.Group(); g.position.set(0, 0.32, z); M.body.add(g); M.legs.push(g);
    part(M, g, CAP, 0.11, 0.095, 0.11, 0, -0.12, 0, PANTS);
    part(M, g, BAND, 0.13, 0.04, 0.13, 0, -0.19, 0, '#8a6038');          // 부츠 테두리
    sph(M, g, 0.13, 0.15, 0.12, 0.0, -0.24, 0, LEATHER);                   // 부츠 목
    sph(M, g, 0.19, 0.09, 0.13, 0.03, -0.29, 0, LEATHER_D);               // 부츠 앞코
  }
  M.boots = M.legs;
  // 몸통: 둥근 웃옷 · 아래 자락 · 허리띠 · 옷깃
  M.torso = part(M, M.body, TORSO, 0.27, 0.27, 0.34, 0, 0.5, 0, TUNIC);
  part(M, M.body, SKIRT, 0.29, 0.13, 0.36, 0, 0.32, 0, TUNIC_D);
  part(M, M.body, BAND, 0.3, 0.05, 0.375, 0, 0.39, 0, LEATHER);            // 허리띠
  sph(M, M.body, 0.035, 0.06, 0.07, 0.145, 0.39, 0, GOLD);                 // 버클
  part(M, M.body, BAND, 0.2, 0.05, 0.24, 0.01, 0.64, 0, '#f2ece0');        // 흰 옷깃
  for (const y of [0.5, 0.56]) sph(M, M.body, 0.02, 0.02, 0.02, 0.14, y, 0, GOLD); // 단추
  for (const z of [0.18, -0.18]) sph(M, M.body, 0.16, 0.1, 0.13, 0, 0.635, z, LEATHER); // 어깨 보호대
  // 망토: 어깨에서 등 뒤로 둥글게 감싸며 늘어짐 (걸을 때 펄럭임)
  M.cape = new THREE.Group(); M.cape.position.set(0, 0.66, 0); M.body.add(M.cape);
  const cp = new THREE.Mesh(CAPE_G, new THREE.MeshLambertMaterial({ color: CAPE, side: THREE.DoubleSide }));
  cp.material.userData.baseEmissive = cp.material.emissive.clone();
  cp.position.y = -0.23; cp.castShadow = true; M.cape.add(cp); M.mats.push(cp.material);
  part(M, M.body, BAND, 0.24, 0.04, 0.32, -0.02, 0.665, 0, CAPE_D);        // 망토 깃
  // 왼팔: 소매(알약) + 가죽 팔목 + 손
  M.armL = new THREE.Group(); M.armL.position.set(0, 0.6, -0.225); M.body.add(M.armL);
  part(M, M.armL, CAP, 0.1, 0.085, 0.1, 0.005, -0.08, 0, TUNIC);
  part(M, M.armL, BAND, 0.1, 0.045, 0.1, 0.008, -0.19, 0, LEATHER);
  sph(M, M.armL, 0.095, 0.1, 0.095, 0.012, -0.245, 0, SKIN);
  // 머리: 공 모양 + 귀
  sph(M, M.body, 0.36, 0.35, 0.36, 0, 0.83, 0, SKIN);
  for (const z of [0.175, -0.175]) sph(M, M.body, 0.05, 0.07, 0.04, -0.01, 0.82, z, SKIN);
  // 눈: 흰자 · 눈동자 · 반짝임 (얼굴에 붙은 납작한 공)
  for (const z of [0.068, -0.068]) {
    sph(M, M.body, 0.035, 0.085, 0.06, 0.152, 0.815, z, '#ffffff');
    sph(M, M.body, 0.03, 0.07, 0.044, 0.162, 0.808, z - Math.sign(z) * 0.004, '#2a2240');
    sph(M, M.body, 0.02, 0.022, 0.018, 0.177, 0.83, z + 0.01, '#ffffff', { emis: '#888888' });
    sph(M, M.body, 0.02, 0.028, 0.05, 0.132, 0.77, z * 1.55, '#ff9a90');   // 볼
  }
  sph(M, M.body, 0.014, 0.016, 0.04, 0.162, 0.752, 0, '#b0605a');           // 입
  // 머리카락: 뒤로 덮는 큰 공 + 앞머리 덩어리 + 삐친 머리
  M.hair = [sph(M, M.body, 0.39, 0.37, 0.4, -0.045, 0.88, 0, HAIR)];
  for (const [z, y, a] of [[0.115, 0.915, -0.5], [0.045, 0.93, -0.15], [-0.03, 0.93, 0.15], [-0.105, 0.915, 0.5]]) {
    const b = sph(M, M.body, 0.08, 0.12, 0.085, 0.125, y, z, HAIR_L); b.rotation.x = a; b.rotation.z = -0.35; M.hair.push(b); // 앞머리
  }
  for (const z of [0.155, -0.155]) M.hair.push(sph(M, M.body, 0.1, 0.17, 0.07, 0.035, 0.84, z, HAIR)); // 옆머리
  const tuft = part(M, M.body, new THREE.ConeGeometry(0.5, 1, 10), 0.05, 0.13, 0.05, 0.0, 1.08, 0, HAIR); tuft.rotation.z = -0.5; M.hair.push(tuft);
  M.helm = new THREE.Group();
  M.helmTop = M.box(M.helm, 0.35, 0.15, 0.35, 0, 0.99, 0, '#888');
  M.helmSide = M.box(M.helm, 0.3, 0.16, 0.36, -0.03, 0.88, 0, '#888');
  M.body.add(M.helm);

  // 검: 몸과 따로 돌아가게 (모양은 swords.js). 오른팔도 검과 같이 돌아감
  M.sword = new THREE.Group();
  M.sword.position.set(0, 0.48, 0);
  M.root.add(M.sword);
  limb(M, M.sword, [0, 0.12, 0.225], [0.1, 0.02, 0.06], 0.05, TUNIC);       // 오른팔 소매
  part(M, M.sword, BAND, 0.1, 0.045, 0.1, 0.105, 0.01, 0.045, LEATHER).rotation.set(0.3, 0, 1.2);
  sph(M, M.sword, 0.1, 0.1, 0.1, 0.14, 0, 0, SKIN);                         // 칼을 쥔 손
  M.equipKey = '';
  return M;
}

export function setPlayerEquip(M, equip) {
  const key = `${equip.weapon.tier}.${equip.weapon.plus}`;
  if (key === M.equipKey) return;
  M.equipKey = key;
  if (M.swordModel) { M.sword.remove(M.swordModel); disposeSword(M.swordModel); }
  M.swordModel = buildSword(equip.weapon.tier, equip.weapon.plus);
  M.swordModel.position.x = 0.13;   // 손잡이를 손에 쥠
  M.sword.add(M.swordModel);
  M.helm.visible = false;
}

// ---------------- 1인칭 손과 검 (카메라 앞, -z가 앞쪽) ----------------
export function makeViewModel() {
  const M = new Model();
  M.sleeve = M.box(M.root, 0.11, 0.11, 0.34, 0.02, -0.04, 0.16, '#3a6fb0');
  M.box(M.root, 0.1, 0.1, 0.1, 0, 0, -0.04, '#f1c9a0');
  // 검은 -z 쪽으로 뻗게 (검 모델의 +x를 -z로 돌림, 넓은 면이 옆을 보게)
  M.hold = new THREE.Group();
  M.hold.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'YXZ');
  M.hold.position.set(0, 0, 0.04);
  M.root.add(M.hold);
  for (const mat of M.mats) mat.fog = false;
  M.root.traverse(o => { o.castShadow = false; });
  M.key = '';
  return M;
}

export function setViewEquip(M, equip) {
  const w = equip.weapon;
  const key = `${w.tier}.${w.plus}`;
  if (key === M.key) return;
  M.key = key;
  if (M.swordModel) { M.hold.remove(M.swordModel); disposeSword(M.swordModel); }
  M.swordModel = buildSword(w.tier, w.plus, { fog: false });
  M.swordModel.scale.setScalar(0.75);
  M.swordModel.traverse(o => { o.castShadow = false; });
  M.hold.add(M.swordModel);
}

// ---------------- NPC ----------------
export function makeNpc(n) {
  const M = new Model();
  if (n.noBody) return M; // 비석·제단·불: 모습은 소품이 대신함
  if (n.portal) { // 차원문: 보라빛 고리
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      M.box(M.body, 0.12, 0.22, 0.22, 0, 1.1 + Math.sin(a) * 0.95, Math.cos(a) * 0.75, i % 2 ? '#c48aff' : '#7a3aff');
    }
    M.box(M.body, 0.04, 1.7, 1.3, 0, 1.1, 0, '#3a1a6a');
    return M;
  }
  M.leg(0.13, 0.3, 0.13, 0, 0.09, '#3a2a1a');
  M.leg(0.13, 0.3, 0.13, 0, -0.09, '#3a2a1a');
  M.box(M.body, 0.28, 0.38, 0.4, 0, 0.49, 0, n.color);
  M.box(M.body, 0.3, 0.3, 0.3, 0, 0.83, 0, '#f1c9a0');
  M.box(M.body, 0.02, 0.06, 0.05, 0.155, 0.86, 0.07, '#222');
  M.box(M.body, 0.02, 0.06, 0.05, 0.155, 0.86, -0.07, '#222');
  if (n.id === 'smith') {
    M.box(M.body, 0.32, 0.08, 0.32, 0, 1.0, 0, '#333');
    M.box(M.body, 0.06, 0.4, 0.06, 0.12, 0.45, 0.28, '#6b4a2a');
    M.box(M.body, 0.14, 0.12, 0.22, 0.12, 0.68, 0.28, '#888');
    M.box(M.body, 0.29, 0.3, 0.41, 0.01, 0.45, 0, '#4a3a2a');
  } else if (n.id === 'shop') {
    M.box(M.body, 0.36, 0.06, 0.36, 0, 1.0, 0, '#e8c060');
    M.box(M.body, 0.2, 0.12, 0.2, 0, 1.08, 0, '#e8c060');
    M.box(M.body, 0.29, 0.2, 0.41, 0.01, 0.4, 0, '#ffffff');
  } else {
    M.box(M.body, 0.44, 0.04, 0.44, 0, 0.99, 0, '#2a5a3a');
    M.box(M.body, 0.24, 0.14, 0.24, 0, 1.06, 0, '#2a5a3a');
    M.box(M.body, 0.05, 0.9, 0.05, 0.1, 0.45, 0.26, '#7a5a3a');
  }
  return M;
}

// ---------------- 몬스터 ----------------
// 몸 앞쪽이 +x. 높이 1 ≈ 주인공 키. 사용자가 딴 사진(plans/사진/몬스터) 그대로: 로블록스처럼 네모난 몸
function mat(M, color, emissive, opacity) {
  const m = new THREE.MeshLambertMaterial({ color });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1; }
  if (opacity != null) { m.transparent = true; m.opacity = opacity; m.depthWrite = false; }
  m.userData.baseEmissive = m.emissive.clone();
  M.mats.push(m);
  return m;
}
function mesh(M, parent, geo, color, pos, scl, opt = {}) {
  const o = new THREE.Mesh(geo, mat(M, color, opt.em, opt.op));
  o.position.set(pos[0], pos[1], pos[2]); o.scale.set(scl[0], scl[1], scl[2]);
  if (opt.rot) o.rotation.set(opt.rot[0] || 0, opt.rot[1] || 0, opt.rot[2] || 0);
  o.castShadow = opt.op == null; parent.add(o);
  return o;
}
const DOME = new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
const BALL = new THREE.SphereGeometry(0.5, 20, 14);
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);
const RING = new THREE.TorusGeometry(0.5, 0.03, 8, 40);
function cone(M, parent, r, h, x, y, z, color, sides = 4, emissive) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, sides), mat(M, color, emissive));
  m.position.set(x, y, z); m.castShadow = true;
  parent.add(m);
  return m;
}
// 팔: 어깨에서 흔들리도록 묶음
function arm(M, w, h, d, x, y, z, color) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const b = M.box(g, w, h, d, 0, -h / 2, 0, color);
  M.body.add(g); M.arms.push(g);
  return { g, b };
}
// 로블록스 몸: 다리 2·몸통·팔 2·머리. 반환값으로 장식 붙일 높이를 줌
// o: { head, torso, arms, legs, u(한 칸 크기), legH, torsoH, headS, wide }
function roblox(M, o) {
  const u = o.u || 0.16, legH = o.legH || 2 * u, torH = o.torsoH || 2 * u, wide = o.wide || 1;
  const tw = 2 * u * wide, hs = o.headS || 1.2 * u;
  M.leg(u * 0.95, legH, u, 0, u / 2 * wide, o.legs); M.leg(u * 0.95, legH, u, 0, -u / 2 * wide, o.legs);
  M.box(M.body, u, torH, tw, 0, legH + torH / 2, 0, o.torso);
  const sh = legH + torH;
  const A = [arm(M, u * 0.95, torH, u * 0.95, 0, sh, tw / 2 + u / 2, o.arms), arm(M, u * 0.95, torH, u * 0.95, 0, sh, -(tw / 2 + u / 2), o.arms)];
  const head = o.head ? M.box(M.body, hs, hs * 0.95, hs, 0, sh + hs * 0.475, 0, o.head) : null;
  return { u, legH, torH, sh, tw, hs, headY: sh + hs * 0.475, headTop: sh + hs * 0.95, front: u / 2, A, head };
}
// 로블록스 기본 얼굴 (점 눈 2개 + 웃는 입)
function face(M, x, y, s = 0.2, color = '#1a1a1a', mouth = true) {
  for (const z of [-s * 0.2, s * 0.2]) M.box(M.body, 0.01, s * 0.18, s * 0.08, x, y + s * 0.08, z, color);
  if (mouth) { M.box(M.body, 0.01, s * 0.05, s * 0.3, x, y - s * 0.2, 0, color); for (const z of [-s * 0.17, s * 0.17]) M.box(M.body, 0.01, s * 0.06, s * 0.05, x, y - s * 0.16, z, color); }
}

const BUILD = {
  // 1 고블린: 초록 머리·팔, 짙은 청회색 옷·바지
  goblin(M, c) {
    const b = roblox(M, { head: c, torso: '#3f5866', arms: c, legs: '#2f4452' });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs);
  },
  // 2 슬라임: 밝은 초록 반구 + 바깥 어두운 투명 막, 흰 동그라미 3개
  slime(M, c) {
    mesh(M, M.body, DOME, c, [0, 0, 0], [0.62, 0.68, 0.62], { em: '#1a8a1a' });
    mesh(M, M.body, DOME, '#0a1a10', [0, 0, 0], [0.82, 0.86, 0.82], { op: 0.22 });
    for (const [y, z, r] of [[0.19, 0.08, 0.17], [0.15, -0.11, 0.13], [0.06, 0.01, 0.09]]) {
      const ex = Math.sqrt(Math.max(0, 0.31 * 0.31 - (y / 1.1) ** 2 - z * z)) + 0.012;
      mesh(M, M.body, BALL, '#ffffff', [ex, y, z], [0.03, r, r], { em: '#aaaaaa' });
    }
    M.squash = true;
  },
  // 3 샌드 슬라임: 연두빛 노란 반구, 흰 동그라미 3개
  sandSlime(M, c) {
    mesh(M, M.body, DOME, c, [0, 0, 0], [0.68, 0.62, 0.68]);
    for (const [x, y, z, s] of [[0.1, 0.22, 0.12, 0.16], [-0.12, 0.18, -0.1, 0.14], [0.02, 0.26, -0.04, 0.12]]) mesh(M, M.body, BALL, '#a8b830', [x, y, z], [s, s * 0.5, s]);
    for (const [y, z, r] of [[0.17, 0.09, 0.16], [0.14, -0.12, 0.12], [0.05, 0.0, 0.08]]) {
      const ex = Math.sqrt(Math.max(0, 0.34 * 0.34 - (y / 0.91) ** 2 - z * z)) + 0.012;
      mesh(M, M.body, BALL, '#ffffff', [ex, y, z], [0.03, r, r], { em: '#aaaaaa' });
    }
    M.squash = true;
  },
  // 4 갑옷 고블린: 갈색 가슴 갑옷, 초록 팔에 회색 띠, 가시 달린 회색 어깨, 검은 바지에 흰 줄
  armorGoblin(M, c) {
    const b = roblox(M, { head: '#2f6a2a', torso: '#8a5a3a', arms: '#3cbf3c', legs: '#1c1c26' });
    M.box(M.body, b.u * 1.02, b.torH * 0.3, b.tw * 0.5, 0, b.sh - b.torH * 0.12, 0, '#2a5a26');   // 목 둘레 초록
    for (const l of M.legs) M.box(l, b.u * 1.05, 0.04, b.u * 1.05, 0, -b.legH + 0.07, 0, '#e8eef4');
    for (const { g } of b.A) {
      for (const y of [-0.12, -0.24]) M.box(g, b.u * 1.1, 0.04, b.u * 1.1, 0, y, 0, '#7a8494');
      M.box(g, b.u * 1.3, 0.08, b.u * 1.4, 0, 0.02, 0, '#7a8494');
      for (let i = 0; i < 4; i++) cone(M, g, 0.015, 0.06, -0.04 + i * 0.03, 0.09, (i % 2 ? 0.03 : -0.03), '#9aa4b2', 4);
    }
    M.box(M.body, 0.01, 0.03, 0.03, b.hs / 2 + 0.005, b.headY + 0.02, 0.05, '#111'); M.box(M.body, 0.01, 0.03, 0.03, b.hs / 2 + 0.005, b.headY + 0.02, -0.05, '#111');
  },
  // 11 동굴 골렘: 새까만 네모 몸, 머리에 빛나는 흰 십자, 긴 팔
  golem(M, c) {
    const k = '#10141c';
    M.leg(0.18, 0.2, 0.16, 0, 0.12, k); M.leg(0.18, 0.2, 0.16, 0, -0.12, k);
    M.box(M.body, 0.3, 0.42, 0.56, 0, 0.41, 0, k);
    M.box(M.body, 0.26, 0.22, 0.32, 0.02, 0.69, 0, '#141a24');
    M.box(M.body, 0.01, 0.1, 0.03, 0.155, 0.7, 0, '#ffffff', '#ffffff'); M.box(M.body, 0.01, 0.03, 0.08, 0.155, 0.72, 0, '#ffffff', '#ffffff');
    arm(M, 0.14, 0.58, 0.14, 0, 0.6, 0.36, k); arm(M, 0.14, 0.58, 0.14, 0, 0.6, -0.36, k);
  },
  // 13 용암 골렘: 큰 검은 몸, 주황으로 빛나는 눈·입·어깨, 팔에 붉은 금
  lavaGolem(M, c, def) {
    const k = '#16161c', g = def.glow;
    M.leg(0.2, 0.22, 0.2, 0, 0.14, k); M.leg(0.2, 0.22, 0.2, 0, -0.14, k);
    M.box(M.body, 0.34, 0.44, 0.62, 0, 0.44, 0, k);
    M.box(M.body, 0.3, 0.24, 0.36, 0.02, 0.75, 0, k);
    for (const z of [-0.08, 0.08]) M.box(M.body, 0.01, 0.05, 0.05, 0.175, 0.77, z, '#ffb030', '#ff8a00');
    M.box(M.body, 0.01, 0.06, 0.06, 0.175, 0.68, 0, '#ffb030', '#ff8a00');
    M.box(M.body, 0.06, 0.08, 0.1, 0, 0.72, 0.3, '#ffb030', '#ff7a00');
    const a1 = arm(M, 0.18, 0.56, 0.18, 0, 0.66, 0.42, k), a2 = arm(M, 0.18, 0.56, 0.18, 0, 0.66, -0.42, k);
    M.box(a2.g, 0.04, 0.26, 0.05, 0.02, 0.04, 0, '#ffc040', '#ff8000');
    for (let i = 0; i < 7; i++) M.box(a1.g, 0.19, 0.012, 0.012, 0, -0.08 - i * 0.06, (i % 3 - 1) * 0.05, '#c02010', '#a01000');
    M.embers = true;
  },
  // 15 미라: 짙은 남회색 붕대 몸, 갈색 붕대 머리에 흰 눈·입
  mummy(M, c) {
    const k = '#2c3a46';
    const b = roblox(M, { head: '#6a5a4e', torso: k, arms: k, legs: k });
    for (let i = 0; i < 6; i++) M.box(M.body, b.u * 1.02, 0.008, b.tw * 1.01, 0, b.legH + 0.03 + i * 0.055, 0, '#1e2a34');
    for (const g of [...M.legs, ...M.arms]) for (let i = 0; i < 5; i++) M.box(g, b.u, 0.008, b.u, 0, -0.04 - i * 0.06, 0, '#1e2a34');
    for (let i = 0; i < 4; i++) M.box(M.body, b.hs * 1.02, 0.01, b.hs * 1.02, 0, b.headY - 0.07 + i * 0.045, 0, '#4a3e34');
    for (const z of [-0.04, 0.04]) M.box(M.body, 0.01, 0.025, 0.035, b.hs / 2 + 0.006, b.headY + 0.02, z, '#f0f0f0');
    M.box(M.body, 0.01, 0.025, 0.03, b.hs / 2 + 0.006, b.headY - 0.04, 0, '#f0f0f0');
  },
  // 9 피라미드 수호자: 하늘색·흰색 고깔모자, 짙은 몸, 하늘색 팔, 파란 다리, 너덜한 치마, 파란 칼
  pyramidGuard(M, c) {
    const b = roblox(M, { head: '#2a3440', torso: '#26303a', arms: '#a8d8ec', legs: '#3a64b0', wide: 1.05 });
    M.box(M.body, b.u * 1.05, 0.05, b.tw * 1.02, 0, b.legH + 0.12, 0, '#111820');
    for (let i = 0; i < 7; i++) cone(M, M.body, 0.03, 0.09, b.u * 0.45, b.legH + 0.03, -b.tw / 2 + 0.03 + i * b.tw / 6.5, '#26303a', 4).rotation.x = Math.PI;
    const hat = cone(M, M.body, 0.3, 0.34, 0, b.headTop + 0.05, 0, '#e8f2f6', 4); hat.rotation.y = Math.PI / 4;
    const hat2 = cone(M, M.body, 0.305, 0.345, 0, b.headTop + 0.05, 0, '#9ccfe6', 4); hat2.rotation.y = Math.PI / 4 + 0.001; hat2.scale.set(1, 1, 0.5); hat2.position.z = -0.075;
    const s = M.box(b.A[0].g, 0.03, 0.26, 0.07, 0.1, -0.3, 0, '#4a8ae0', '#1a3a8a'); s.rotation.z = -1.2;
  },
  // 10 파라오: 붕대 감긴 큰 몸, 돌빛 머리쓰개, 금 팔찌, 보라 보석 목걸이·허리띠
  pharaoh(M, c) {
    const w = '#e6e0c8', st = '#6a6258';
    M.leg(0.16, 0.24, 0.16, 0, 0.12, w); M.leg(0.16, 0.24, 0.16, 0, -0.12, w);
    for (const l of M.legs) M.box(l, 0.2, 0.08, 0.2, 0.02, -0.21, 0, st);
    M.box(M.body, 0.34, 0.44, 0.5, 0, 0.46, 0, w);
    M.box(M.body, 0.35, 0.06, 0.52, 0, 0.3, 0, '#e2b830');
    M.box(M.body, 0.01, 0.12, 0.12, 0.176, 0.27, 0, '#5a3aa0');
    for (const z of [-0.1, 0, 0.1]) M.box(M.body, 0.01, 0.05, 0.05, 0.176, 0.6, z, '#7a4ad0', '#2a0a5a');
    M.box(M.body, 0.3, 0.24, 0.3, 0.02, 0.8, 0, st);
    M.box(M.body, 0.02, 0.16, 0.16, 0.17, 0.78, 0, '#1a3aa0');
    M.box(M.body, 0.32, 0.06, 0.34, 0.02, 0.93, 0, '#4a443c');
    for (const z of [-1, 1]) {
      const a = arm(M, 0.15, 0.44, 0.15, 0, 0.66, z * 0.33, w);
      M.box(a.g, 0.17, 0.08, 0.17, 0, -0.26, 0, '#e2b830');
      M.box(a.g, 0.18, 0.12, 0.18, 0, -0.42, 0, st);
    }
    for (const [y, z] of [[0.5, 0.15], [0.4, -0.1], [0.7, 0.2]]) M.box(M.body, 0.02, 0.18, 0.05, -0.17, y, z, '#cfc6a8').rotation.x = 0.3;
  },
  // 12 마그마 블래스터: 작은 검은 받침, 위에 노랗게 빛나는 투구, 노란 눈 2개
  blaster(M, c) {
    const k = '#121a24';
    M.leg(0.1, 0.16, 0.12, 0, 0.12, k); M.leg(0.1, 0.16, 0.12, 0, -0.12, k);
    M.box(M.body, 0.3, 0.06, 0.4, 0, 0.18, 0, '#1a2430');
    M.box(M.body, 0.22, 0.12, 0.3, 0, 0.27, 0, k);
    M.box(M.body, 0.2, 0.18, 0.24, 0, 0.42, 0, k);
    for (const z of [-0.06, 0.06]) M.box(M.body, 0.01, 0.07, 0.02, 0.105, 0.42, z, '#ffcc33', '#ffaa00');
    M.box(M.body, 0.26, 0.14, 0.32, -0.01, 0.58, 0, '#ffcc33', '#ffa000');
    M.box(M.body, 0.1, 0.08, 0.32, 0.12, 0.54, 0, '#ffcc33', '#ffa000');
  },
  // 16 무사: 살색 머리(기본 얼굴), 짙은 남색 옷, 검은 지팡이
  warrior(M, c) {
    const b = roblox(M, { head: '#e0a874', torso: '#1c2838', arms: '#1c2838', legs: '#162030' });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs);
    for (const y of [-0.04, 0.04]) M.box(M.body, 0.01, 0.015, 0.015, b.u / 2 + 0.004, b.legH + b.torH / 2 + y, 0.03, '#8a1a1a');
    const st = M.box(b.A[0].g, 0.025, 0.5, 0.025, 0.04, -0.3, 0, '#111111'); st.rotation.z = 0.15;
    mesh(M, b.A[0].g, BALL, '#111111', [0.08, -0.56, 0], [0.06, 0.08, 0.06]);
  },
  // 17 문지기 사무라이: 하얀 얼굴, 하늘색 저고리, 남색 넓은 바지, 금색 코등이 칼
  gatekeeper(M, c) {
    const b = roblox(M, { head: '#e6ecf2', torso: '#a6c2e6', arms: '#a6c2e6', legs: '#1e2c5e', wide: 1.05 });
    for (const l of M.legs) M.box(l, 0.17, b.legH * 0.85, 0.15, 0, -b.legH * 0.5, 0, '#1e2c5e');
    M.box(M.body, b.u * 1.04, 0.05, b.tw * 1.02, 0, b.legH + 0.03, 0, '#3a3e48');
    for (const s of [-1, 1]) M.box(M.body, 0.01, 0.2, 0.03, b.u / 2 + 0.005, b.sh - 0.1, s * 0.05, '#2a4a9a').rotation.x = s * 0.45;
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#2a2a2a', false);
    M.box(M.body, 0.01, 0.01, 0.06, b.hs / 2 + 0.005, b.headY - 0.04, 0, '#2a2a2a');
    const g = b.A[0].g;
    M.box(g, 0.05, 0.05, 0.02, 0.08, -0.3, 0, '#e8c040');
    const bl = M.box(g, 0.02, 0.06, 0.55, 0.1, -0.3, 0.3, '#b8d4f0', '#3a5a8a'); bl.rotation.x = 0.25;
  },
  // 8 선혈의 사무라이: 흰 긴 머리, 붉은 오니 가면, 검붉은 옷, 빛나는 붉은 칼
  samurai(M, c) {
    const b = roblox(M, { head: '#c02a2a', torso: '#6a1a1e', arms: '#6a1a1e', legs: '#e8dcd0', wide: 1.1 });
    M.box(M.body, b.u * 1.05, b.torH * 0.5, b.tw * 1.04, 0, b.legH + b.torH * 0.25, 0, '#f0e4da');
    for (const [y, z] of [[0.45, 0.05], [0.38, -0.08], [0.5, -0.03]]) M.box(M.body, 0.01, 0.03, 0.04, b.u / 2 + 0.01, y, z, '#c04050');
    M.box(M.body, b.u * 1.06, 0.04, b.tw * 1.05, 0, b.legH + b.torH * 0.5, 0, '#2a1a1a');
    for (const z of [-0.07, 0.07]) M.box(M.body, 0.01, 0.025, 0.04, b.hs / 2 + 0.005, b.headY + 0.02, z, '#ffd040', '#aa6000');
    M.box(M.body, 0.01, 0.03, 0.1, b.hs / 2 + 0.005, b.headY - 0.05, 0, '#ffffff');
    for (const z of [-0.08, 0.08]) cone(M, M.body, 0.025, 0.1, 0.02, b.headTop + 0.04, z, '#e8dcc0', 4);
    // 흰 긴 머리 (뒤와 양옆으로 크게 뻗음)
    M.hair = new THREE.Group(); M.hair.position.set(-0.04, b.headY, 0); M.body.add(M.hair);
    for (const [y, z, w, h, rz] of [[0.04, 0, 0.32, 0.2, 0], [0, 0.3, 0.28, 0.42, 0.5], [0, -0.3, 0.28, 0.42, -0.5], [-0.14, 0.42, 0.24, 0.4, 0.9], [-0.14, -0.42, 0.24, 0.4, -0.9], [-0.22, 0, 0.36, 0.42, 0], [0.1, 0.22, 0.2, 0.3, 0.2], [0.1, -0.22, 0.2, 0.3, -0.2]]) {
      const hb = M.box(M.hair, 0.12, h, w, -0.05, y, z, '#efe6d0'); hb.rotation.x = rz;
    }
    const g = b.A[0].g;
    const k = M.box(g, 0.02, 0.05, 0.9, 0.12, -0.3, 0.35, '#ff2a2a', '#ff0000'); k.rotation.y = 0.2;
    M.box(g, 0.025, 0.06, 0.3, 0.1, -0.3, -0.12, '#1a1a1a');
    M.petals = true;
  },
  // 18 눈사람: 파르스름한 네모 3단, 당근 코, 화난 눈썹, 나무 팔
  snowman(M, c) {
    const s = '#a8c8ee';
    M.box(M.body, 0.42, 0.34, 0.44, 0, 0.17, 0, s);
    M.box(M.body, 0.32, 0.26, 0.34, 0, 0.47, 0, s);
    M.box(M.body, 0.26, 0.24, 0.26, 0, 0.72, 0, s);
    M.box(M.body, 0.14, 0.05, 0.05, 0.19, 0.71, 0, '#c08040').rotation.z = -0.2;
    for (const z of [-0.06, 0.06]) { const e = M.box(M.body, 0.01, 0.02, 0.07, 0.131, 0.8, z, '#1a1e2a'); e.rotation.x = z > 0 ? -0.6 : 0.6; }
    for (const y of [0.44, 0.53]) M.box(M.body, 0.01, 0.05, 0.05, 0.161, y, 0, '#1a1e2a');
    for (const z of [-1, 1]) {
      const a = arm(M, 0.06, 0.34, 0.08, 0, 0.56, z * 0.21, '#8a6a42');
      M.box(a.g, 0.07, 0.04, 0.09, 0, -0.1, 0, '#6a4e30');
    }
    M.squash = true;
  },
  // 19 예티: 얼음빛 몸, 빛나는 파란 눈, 고드름, 큰 주먹, 뿔(검정·갈색)
  yeti(M, c) {
    const ice = '#bfe2f2';
    M.leg(0.18, 0.2, 0.18, 0, 0.15, '#9cc8e4'); M.leg(0.18, 0.2, 0.18, 0, -0.15, '#9cc8e4');
    M.box(M.body, 0.38, 0.4, 0.6, 0, 0.4, 0, ice);
    M.box(M.body, 0.4, 0.08, 0.62, -0.01, 0.62, 0, '#ffffff');
    const hd = M.box(M.body, 0.3, 0.26, 0.38, 0.08, 0.74, 0, '#d8eef8'); hd.rotation.z = -0.15;
    for (const z of [-0.1, 0.1]) M.box(M.body, 0.02, 0.05, 0.07, 0.235, 0.74, z, '#a0f0ff', '#40d0ff');
    for (let i = 0; i < 6; i++) cone(M, M.body, 0.025, 0.1, 0.22, 0.6, -0.15 + i * 0.06, '#9ad8f4', 4).rotation.x = Math.PI;
    for (const [z, col] of [[0.14, '#3a3a40'], [-0.14, '#8a7058']]) {
      const h1 = M.box(M.body, 0.05, 0.24, 0.05, -0.02, 0.98, z, col); h1.rotation.x = z > 0 ? -0.35 : 0.35;
      const h2 = M.box(M.body, 0.04, 0.12, 0.04, 0.04, 1.06, z * 1.5, col); h2.rotation.z = -0.5;
      const h3 = M.box(M.body, 0.04, 0.1, 0.04, -0.06, 1.08, z * 1.7, col); h3.rotation.z = 0.5;
    }
    for (const z of [-1, 1]) {
      const a = arm(M, 0.18, 0.4, 0.18, 0, 0.6, z * 0.4, ice);
      M.box(a.g, 0.26, 0.24, 0.26, 0.02, -0.48, 0, '#a8d8f0');
    }
  },
  // 6 겨울성의 수호신 (3관문): 청동 테두리 안의 빛나는 파란 상자 + 떠도는 빛 글자 + 바닥 마법진
  titan(M, c) {
    M.float = true; M.hover = 0.25;
    const S = 0.8, y = 0.6;
    mesh(M, M.body, new THREE.BoxGeometry(1, 1, 1), '#7fd4ff', [0, y, 0], [S * 0.94, S * 0.94, S * 0.94], { em: '#2a7ad0', op: 0.7 });
    M.box(M.body, S * 0.4, S * 0.4, S * 0.4, 0, y, 0, '#1a2a4a').rotation.set(0.7, 0.5, 0.3);
    const fr = '#8a6a4a', T = 0.08;
    for (const a of [-1, 1]) for (const b2 of [-1, 1]) {
      M.box(M.body, S + T, T, T, 0, y + a * S / 2, b2 * S / 2, fr);
      M.box(M.body, T, S + T, T, a * S / 2, y, b2 * S / 2, fr);
      M.box(M.body, T, T, S + T, a * S / 2, y + b2 * S / 2, 0, fr);
      for (const k of [-0.2, 0, 0.2]) M.box(M.body, 0.02, 0.03, 0.03, a * (S / 2 + T / 2 + 0.005), y + b2 * S / 2, k, '#d8e0e8');
    }
    M.orbit = new THREE.Group(); M.orbit.position.set(0, y + 0.2, 0); M.body.add(M.orbit);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, gl = new THREE.Group();
      gl.position.set(Math.cos(a) * 0.7, (i % 2) * 0.25, Math.sin(a) * 0.7); gl.rotation.y = -a + Math.PI / 2; M.orbit.add(gl);
      M.box(gl, 0.16, 0.03, 0.01, 0, 0.08, 0, '#bff8ff', '#6ae0ff'); M.box(gl, 0.03, 0.18, 0.01, -0.06, 0, 0, '#bff8ff', '#6ae0ff'); M.box(gl, 0.12, 0.03, 0.01, 0.0, -0.06, 0, '#bff8ff', '#6ae0ff');
    }
    M.spinSpeed = 0.8;
    const ring = mesh(M, M.root, RING, '#4ac0ff', [0, 0.03, 0], [1.6, 1.6, 1], { em: '#2a9aff', rot: [Math.PI / 2, 0, 0] });
    mesh(M, M.root, RING, '#4ac0ff', [0, 0.03, 0], [1.1, 1.1, 1], { em: '#2a9aff', rot: [Math.PI / 2, 0, 0] });
    ring.castShadow = false;
  },
  // 5 나락화 수호자: 붉은 기계 몸, 가운데 빛나는 주황 구슬, 거미 다리, 뒤 빛 고리
  eye(M, c) {
    M.float = true; M.hover = 0.3;
    const y = 0.75, red = '#7a1a22';
    mesh(M, M.body, BALL, '#ffb040', [0.08, y, 0], [0.3, 0.3, 0.3], { em: '#ff8a10' });
    mesh(M, M.body, RING, '#ff9a30', [0.1, y, 0], [0.36, 0.36, 1], { em: '#ff7000', rot: [0, Math.PI / 2, 0] });
    for (const [dy, dz, r] of [[0.24, 0, 0], [-0.24, 0, 0], [0, 0.24, 0], [0, -0.24, 0]]) M.box(M.body, 0.2, 0.14, 0.14, 0, y + dy, dz, red);
    for (const z of [-1, 1]) for (const y2 of [0.18, -0.12]) {
      const w = M.box(M.body, 0.08, 0.06, 0.34, -0.02, y + y2, z * 0.3, '#5a1218'); w.rotation.x = z * (y2 > 0 ? -0.5 : 0.4);
    }
    for (const z of [-1, 1]) for (const x of [-0.1, 0.1]) {
      const l = M.box(M.body, 0.035, 0.5, 0.035, x, y - 0.35, z * 0.22, '#3a0e12'); l.rotation.x = z * 0.5;
    }
    M.box(M.body, 0.06, 0.08, 0.1, 0.14, y + 0.33, 0, '#ff3a3a', '#ff0000');
    const halo = mesh(M, M.body, RING, '#ffffff', [-0.2, y + 0.05, 0], [1.1, 1.1, 1], { em: '#ffffff', rot: [0, Math.PI / 2, 0] });
    halo.castShadow = false;
    M.orbit = new THREE.Group(); M.orbit.position.set(-0.22, y + 0.05, 0); M.body.add(M.orbit);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const r = M.box(M.orbit, 0.01, 0.2, 0.02, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62, '#fff0d0', '#ffd080'); r.rotation.x = -a; }
    M.orbitAxis = 'x'; M.spinSpeed = 0.6;
  },
  // 20 타이탄 아머로드 (1관문): 하늘색 근육 몸, 검은 망토, 파란 바지, 빛나는 관, 긴 창
  iceKnight(M, c) {
    const b = roblox(M, { head: '#8ac0f0', torso: '#8ec4f2', arms: '#8ec4f2', legs: '#2a48b8', wide: 1.1 });
    for (const z of [-0.06, 0.06]) M.box(M.body, 0.01, 0.07, 0.08, b.u / 2 + 0.005, b.sh - 0.08, z, '#6aa0d8');
    for (const y of [0.42, 0.48]) for (const z of [-0.04, 0.04]) M.box(M.body, 0.01, 0.04, 0.05, b.u / 2 + 0.005, y, z, '#6aa0d8');
    M.box(M.body, 0.03, b.torH + b.legH * 0.8, b.tw * 1.5, -b.u / 2 - 0.02, b.legH * 0.2 + (b.torH + b.legH * 0.8) / 2, 0, '#141a26');
    for (const z of [-1, 1]) M.box(M.body, 0.14, 0.04, 0.12, -0.02, b.sh, z * b.tw * 0.55, '#1a2030');
    M.box(M.body, b.hs * 1.06, b.hs * 0.5, b.hs * 1.06, 0, b.headY + 0.04, 0, '#3a5aa8');
    cone(M, M.body, 0.04, 0.18, 0.02, b.headTop + 0.08, 0, '#bff8ff', 4, '#7ae8ff');
    for (const z of [-0.07, 0.07]) cone(M, M.body, 0.025, 0.1, 0.02, b.headTop + 0.03, z, '#bff8ff', 4, '#7ae8ff');
    const g = b.A[0].g;
    const sp = M.box(g, 0.025, 1.3, 0.025, 0.06, -0.3, 0, '#3a5aa8'); sp.rotation.z = -0.15;
    cone(M, g, 0.04, 0.26, 0.16, 0.45, 0, '#e6f6ff', 4, '#6ad0ff').rotation.z = -0.15;
    M.box(g, 0.02, 0.02, 0.16, 0.13, 0.25, 0, '#c8d8e8');
  },
  // 서리 늑대: 네 발 짐승. 흰 털, 푸른 눈, 꼬리 끝과 등에 얼음 가시
  frostWolf(M, c) {
    for (const [x, z] of [[0.2, 0.1], [0.2, -0.1], [-0.2, 0.1], [-0.2, -0.1]]) M.leg(0.08, 0.3, 0.08, x, z, '#c8d4e0');
    M.box(M.body, 0.6, 0.24, 0.26, 0, 0.42, 0, c);
    M.box(M.body, 0.2, 0.2, 0.22, 0.36, 0.56, 0, c);                                  // 머리
    M.box(M.body, 0.14, 0.08, 0.12, 0.5, 0.51, 0, '#e8f0f8');                           // 주둥이
    M.box(M.body, 0.03, 0.03, 0.03, 0.57, 0.53, 0, '#202a34');
    for (const z of [-0.06, 0.06]) {
      M.box(M.body, 0.01, 0.035, 0.04, 0.461, 0.6, z, '#6ad0ff', '#3aa8ff');            // 눈
      cone(M, M.body, 0.035, 0.1, 0.32, 0.7, z, c, 4);                                  // 귀
    }
    for (let k = 0; k < 4; k++) cone(M, M.body, 0.03, 0.12 - k * 0.015, 0.15 - k * 0.1, 0.58, 0, '#bff0ff', 4, '#6ad0ff');
    const t = M.box(M.body, 0.3, 0.08, 0.08, -0.4, 0.5, 0, c); t.rotation.z = 0.5;      // 꼬리
    cone(M, M.body, 0.04, 0.12, -0.54, 0.6, 0, '#bff0ff', 4, '#6ad0ff');
  },
  // 아르카나: 얼음 활을 든 여자 궁수. 푸른 망토와 두건, 긴 흰 머리
  arcana(M, c) {
    const b = roblox(M, { head: '#f2dccc', torso: '#2a4a8a', arms: '#f2dccc', legs: '#1a2a4a' });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#2a3a5a', false);
    M.box(M.body, b.hs * 1.1, b.hs * 0.35, b.hs * 1.1, -0.01, b.headTop - 0.02, 0, '#e8f0fa');         // 머리카락
    M.box(M.body, 0.05, b.hs * 1.3, b.hs * 1.05, -b.hs / 2 - 0.02, b.headY - 0.1, 0, '#e8f0fa');     // 긴 뒷머리
    M.box(M.body, 0.03, b.torH + b.legH * 0.9, b.tw * 1.5, -b.u / 2 - 0.03, b.legH * 0.1 + (b.torH + b.legH * 0.9) / 2, 0, c);  // 망토
    for (const z of [-1, 1]) M.box(M.body, 0.12, 0.05, 0.12, 0, b.sh, z * b.tw * 0.55, '#c8e8ff');
    const g = b.A[1].g;                                                                // 얼음 활
    for (const s of [-1, 1]) { const l = M.box(g, 0.03, 0.42, 0.03, 0.12, -0.3 + s * 0.18, 0, '#bff0ff', '#4ab0ff'); l.rotation.z = s * 0.45; }
    M.box(g, 0.01, 0.7, 0.01, 0.02, -0.3, 0, '#ffffff');
    cone(M, M.body, 0.06, 0.34, -0.12, b.sh - 0.02, 0.06, '#8a6a3a', 4);              // 화살통
  },
  // 얼어붙은 핏빛: 핏빛 붉은 갑옷에 얼음이 뒤덮인 여왕의 호위무사. 큰 얼음 대검
  frozenBlood(M, c) {
    const b = roblox(M, { head: '#3a1a22', torso: c, arms: c, legs: '#3a0e16', wide: 1.15 });
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.03, 0.05, b.hs / 2 + 0.005, b.headY + 0.02, z, '#8ae8ff', '#4ad0ff');
    M.box(M.body, b.hs * 1.08, b.hs * 0.4, b.hs * 1.08, 0, b.headTop - 0.05, 0, '#5a0e1a');            // 투구
    for (const z of [-0.08, 0, 0.08]) cone(M, M.body, 0.035, 0.16, 0, b.headTop + 0.06, z, '#bff8ff', 4, '#7ae8ff');
    for (const z of [-1, 1]) { M.box(M.body, 0.16, 0.06, 0.14, 0, b.sh, z * b.tw * 0.58, '#5a0e1a'); cone(M, M.body, 0.04, 0.14, 0, b.sh + 0.09, z * b.tw * 0.6, '#bff8ff', 4, '#7ae8ff'); }
    M.box(M.body, 0.03, b.torH + b.legH * 0.8, b.tw * 1.5, -b.u / 2 - 0.02, b.legH * 0.2 + (b.torH + b.legH * 0.8) / 2, 0, '#1a0a10');
    const g = b.A[0].g;
    M.box(g, 0.03, 0.2, 0.03, 0.05, -0.32, 0, '#2a1a1a');
    M.box(g, 0.03, 0.03, 0.2, 0.05, -0.22, 0, '#8ae8ff', '#3ab8ff');
    M.box(g, 0.02, 0.95, 0.11, 0.05, 0.3, 0, '#d8f4ff', '#5ac8ff');
  },
  // 겨울 여왕: 긴 하늘색 드레스, 흰 머리, 얼음 왕관, 얼음 지팡이
  winterQueen(M, c) {
    const b = roblox(M, { head: '#f4e4dc', torso: '#9ad0f0', arms: '#f4e4dc', legs: c });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#2a5a8a', false);
    cone(M, M.body, b.tw * 0.95, b.legH + 0.05, 0, (b.legH + 0.05) / 2, 0, c, 10);                          // 드레스 자락
    cone(M, M.body, b.tw * 1.05, 0.08, 0, 0.04, 0, '#ffffff', 10, '#8ae8ff');                              // 자락 끝 서리
    M.box(M.body, b.hs * 1.12, b.hs * 0.36, b.hs * 1.12, -0.01, b.headTop - 0.02, 0, '#f4fbff');            // 머리카락
    M.box(M.body, 0.05, b.hs * 1.5, b.hs * 1.1, -b.hs / 2 - 0.02, b.headY - 0.16, 0, '#f4fbff');            // 긴 뒷머리
    for (const [z, h] of [[-0.1, 0.12], [-0.05, 0.16], [0, 0.22], [0.05, 0.16], [0.1, 0.12]]) cone(M, M.body, 0.03, h, 0, b.headTop + h / 2 + 0.02, z, '#d8f8ff', 4, '#6ad8ff'); // 얼음 왕관
    M.box(M.body, 0.03, b.torH + b.legH * 0.9, b.tw * 1.7, -b.u / 2 - 0.04, b.legH * 0.1 + (b.torH + b.legH * 0.9) / 2, 0, '#e8f6ff', '#3a8ac8'); // 망토
    for (const z of [-1, 1]) cone(M, M.body, 0.05, 0.14, 0, b.sh + 0.06, z * b.tw * 0.58, '#d8f8ff', 4, '#6ad8ff');
    const g = b.A[0].g;                                                                                  // 얼음 지팡이
    M.box(g, 0.03, 0.9, 0.03, 0.05, -0.1, 0, '#bfe8ff', '#3aa8ff');
    cone(M, g, 0.07, 0.22, 0.05, 0.42, 0, '#ffffff', 6, '#6ad8ff');
  },
  // ---------- 광석 (절벽 광산·아틀란티스 광산·버려진 폐광): 바위에 박힌 빛나는 수정 ----------
  ore(M, c, def) {
    const g = def.glow || c;
    M.box(M.body, 0.7, 0.3, 0.7, 0, 0.15, 0, '#3a3e4a');
    for (const [x, z, h, r] of [[0, 0, 0.9, 0], [0.2, 0.18, 0.6, 0.4], [-0.2, 0.15, 0.55, -0.5], [0.15, -0.22, 0.5, 0.6], [-0.18, -0.18, 0.7, -0.3]]) {
      const k = cone(M, M.body, 0.14, h, x, 0.3 + h / 2, z, c, 5, g); k.rotation.set(r * 0.5, 0, r * 0.6);
    }
  },
  // 해저 조개: 두 껍데기 사이로 진주
  clam(M, c) {
    M.squash = true;
    mesh(M, M.body, DOME, c, [0, 0.12, 0], [0.8, 0.5, 0.8], {});
    const top = mesh(M, M.body, DOME, c, [-0.15, 0.2, 0], [0.8, 0.45, 0.8], { rot: [0, 0, 0.6] });
    for (let k = -2; k <= 2; k++) M.box(M.body, 0.02, 0.02, 0.6, 0.02 + Math.abs(k) * -0.04, 0.2, k * 0.12, '#ffffff');
    mesh(M, M.body, BALL, '#fff8f0', [0.12, 0.2, 0], [0.16, 0.16, 0.16], { em: '#c8c0ff' });
    for (const z of [-0.06, 0.06]) M.box(M.body, 0.01, 0.04, 0.03, 0.33, 0.2, z, '#1a1a1a');
    top.castShadow = true;
  },
  // 해저 감시자 오웬: 떠다니는 해파리 몸 + 큰 눈 + 촉수
  owen(M, c) {
    M.float = true; M.hover = 0.4;
    mesh(M, M.body, DOME, c, [0, 0.75, 0], [0.9, 0.7, 0.9], { em: '#0a6a68', op: 0.85 });
    mesh(M, M.body, BALL, '#ffffff', [0.3, 0.85, 0], [0.26, 0.26, 0.26], {});
    mesh(M, M.body, BALL, '#1a1a3a', [0.42, 0.86, 0], [0.12, 0.12, 0.12], { em: '#2a0a4a' });
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const t = M.box(M.body, 0.04, 0.6, 0.04, Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3, '#6af0e8', '#2aa8a0'); t.rotation.set(Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2); }
  },
  // 브라키온: 큰 붉은 게. 양쪽 큰 집게, 눈자루
  crab(M, c) {
    for (const z of [-1, 1]) for (const x of [-0.2, 0, 0.2]) { const l = M.leg(0.05, 0.3, 0.05, x, z * 0.34, '#8a2a1a'); l.rotation.x = z * 0.5; }
    M.box(M.body, 0.7, 0.26, 0.6, 0, 0.42, 0, c);
    M.box(M.body, 0.6, 0.08, 0.5, 0, 0.58, 0, '#e05a3a');
    for (const z of [-0.12, 0.12]) { M.box(M.body, 0.03, 0.16, 0.03, 0.28, 0.66, z, '#8a2a1a'); M.box(M.body, 0.06, 0.06, 0.06, 0.28, 0.76, z, '#1a1a1a'); }
    for (const z of [-1, 1]) {
      const g = arm(M, 0.1, 0.3, 0.1, 0.3, 0.5, z * 0.4, c).g;
      M.box(g, 0.34, 0.16, 0.18, 0.2, -0.3, 0, '#e05a3a');
      M.box(g, 0.24, 0.06, 0.14, 0.3, -0.2, 0, '#f07a5a');
    }
  },
  // 스칼라·포세이돈: 바다의 신. 비늘 몸, 지느러미 관, 삼지창 (포세이돈은 금관·큰 수염)
  seaGod(M, c, def) {
    const b = roblox(M, { head: '#6ac8c0', torso: c, arms: '#6ac8c0', legs: '#0a2a4a', wide: 1.15 });
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.03, 0.05, b.hs / 2 + 0.005, b.headY + 0.02, z, '#fff8a0', '#ffd24a');
    if (def.king) {
      M.box(M.body, b.hs * 1.1, 0.06, b.hs * 1.1, 0, b.headTop, 0, '#ffd24a', '#a07a10');
      for (const z of [-0.08, 0, 0.08]) cone(M, M.body, 0.03, 0.16, 0, b.headTop + 0.1, z, '#ffd24a', 4, '#a07a10');
      M.box(M.body, 0.06, 0.24, b.hs * 0.8, b.hs / 2 + 0.03, b.headY - 0.14, 0, '#e8f4ff');   // 수염
    } else for (const z of [-1, 1]) { const f = M.box(M.body, 0.16, 0.18, 0.02, 0, b.headTop, z * 0.12, '#4ae0c8', '#1a8a80'); f.rotation.x = z * 0.4; }
    M.box(M.body, 0.03, b.torH + b.legH * 0.8, b.tw * 1.5, -b.u / 2 - 0.02, b.legH * 0.2 + (b.torH + b.legH * 0.8) / 2, 0, '#0a3a5a');
    const g = b.A[0].g;
    M.box(g, 0.025, 1.4, 0.025, 0.06, -0.25, 0, def.king ? '#ffd24a' : '#c8e8f0');
    for (const z of [-0.07, 0, 0.07]) cone(M, g, 0.025, 0.18, 0.06, 0.55, z, def.king ? '#ffe88a' : '#bff8ff', 4, def.king ? '#c0901a' : '#4ad0ff');
  },
  // 보이드로버·보이드러너: 공허에서 온 떠도는 망토 사람
  voidWalker(M, c, def) {
    const b = roblox(M, { head: '#0a0a14', torso: c, arms: c, legs: '#0a0a14' });
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.04, 0.05, b.hs / 2 + 0.005, b.headY, z, def.glow, def.glow);
    M.box(M.body, b.hs * 1.15, b.hs * 0.6, b.hs * 1.15, -0.01, b.headTop - 0.05, 0, c);          // 두건
    M.box(M.body, 0.03, b.torH + b.legH, b.tw * 1.6, -b.u / 2 - 0.03, (b.torH + b.legH) / 2, 0, c); // 망토
    const halo = mesh(M, M.body, RING, def.glow, [-0.2, b.headY, 0], [0.9, 0.9, 1], { em: def.glow, rot: [0, Math.PI / 2, 0] }); halo.castShadow = false;
  },
  // 알 수 없는 바닥: 금 간 돌판 (땅에 박혀 있음)
  // 단단한 벽: 복도를 막은 빨간 벽 (6칸 폭)
  redWall(M, c) {
    M.box(M.body, 3.0, 1.6, 0.32, 0, 0.8, 0, c, '#4a0008');
    for (const x of [-1.2, -0.4, 0.4, 1.2]) M.box(M.body, 0.04, 1.4, 0.34, x, 0.8, 0, '#7a0a12');
  },
  floorSlab(M, c, def) {
    M.box(M.body, 1.2, 0.12, 1.0, 0, 0.06, 0, c);
    for (const [x, z, a] of [[0, 0, 0.4], [0.2, -0.2, -0.7], [-0.25, 0.2, 1.1]]) { const k = M.box(M.body, 0.5, 0.02, 0.03, x, 0.13, z, '#c8b0ff', def.glow); k.rotation.y = a; }
  },
  // 망각된 기억 조각: 떠다니는 빛 조각
  shard(M, c) {
    M.float = true; M.hover = 0.5;
    const o = mesh(M, M.body, new THREE.OctahedronGeometry(0.5, 0), c, [0, 0.6, 0], [0.3, 0.5, 0.3], { em: '#8a6aff', op: 0.8 });
    M.orbit = new THREE.Group(); M.orbit.position.set(0, 0.6, 0); M.body.add(M.orbit); M.orbit.add(o); o.position.set(0, 0, 0);
  },
  // 누군가 적은 책: 펼쳐진 채 떠 있는 책
  book(M, c) {
    M.float = true; M.hover = 0.5;
    for (const z of [-1, 1]) { const p = M.box(M.body, 0.3, 0.03, 0.22, 0, 0.6, z * 0.11, c); p.rotation.x = z * 0.25; M.box(M.body, 0.27, 0.02, 0.19, 0, 0.62, z * 0.11, '#f4ecd8').rotation.x = z * 0.25; }
  },
  // 마나추적구: 빛나는 구슬 + 고리
  orb(M, c) {
    M.float = true; M.hover = 0.5;
    mesh(M, M.body, BALL, c, [0, 0.6, 0], [0.4, 0.4, 0.4], { em: '#1a8ad8' });
    M.orbit = new THREE.Group(); M.orbit.position.set(0, 0.6, 0); M.body.add(M.orbit);
    mesh(M, M.orbit, RING, '#bff0ff', [0, 0, 0], [0.7, 0.7, 1], { em: '#4ad0ff' }); M.spinSpeed = 2;
  },
  // 마력봉인사슬: 떠 있는 쇠사슬 고리 묶음
  chain(M, c) {
    M.float = true; M.hover = 0.3;
    for (let k = 0; k < 6; k++) mesh(M, M.body, RING, c, [0, 0.2 + k * 0.16, 0], [0.22, 0.32, 1], { rot: [0, k % 2 ? Math.PI / 2 : 0, 0], em: k === 5 ? '#6a4aff' : undefined });
    M.box(M.body, 0.16, 0.16, 0.16, 0, 1.2, 0, '#8a6aff', '#5a3aff');
  },
  // ◇의 형상: 흰 마름모 몸을 가진 사람 모양
  diamond(M, c, def) {
    M.float = true; M.hover = 0.2;
    const D = new THREE.OctahedronGeometry(0.5, 0);
    mesh(M, M.body, D, c, [0, 0.9, 0], [0.5, 0.8, 0.5], { em: def.glow });
    mesh(M, M.body, D, c, [0, 1.45, 0], [0.26, 0.34, 0.26], { em: def.glow });
    for (const z of [-1, 1]) mesh(M, M.body, D, c, [0, 0.95, z * 0.42], [0.18, 0.5, 0.18], { em: def.glow, rot: [z * 0.3, 0, 0] });
    mesh(M, M.body, D, c, [0, 0.35, 0], [0.3, 0.5, 0.3], { em: def.glow });
  },
  // [문지기] 메이헴: 역병 덩어리를 두른 거대한 문지기
  mayhem(M, c, def) {
    const b = roblox(M, { head: '#2a3a1a', torso: c, arms: c, legs: '#1a2a10', wide: 1.3 });
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.04, 0.05, b.hs / 2 + 0.005, b.headY, z, def.glow, def.glow);
    for (const [x, y, z] of [[0.05, b.sh - 0.05, 0.18], [-0.05, b.legH + 0.1, -0.2], [0.06, b.sh - 0.2, -0.1]]) mesh(M, M.body, BALL, '#7aaa3a', [x, y, z], [0.18, 0.18, 0.18], { em: '#3a6a10' });
    M.box(M.body, b.hs * 1.1, b.hs * 0.45, b.hs * 1.1, 0, b.headTop - 0.04, 0, '#3a2a1a');
  },
  // [망각화 파수꾼] 칼드라크: 검은 네 발 짐승, 붉은 눈, 긴 손톱
  kaldrak(M, c, def) {
    for (const [x, z] of [[0.25, 0.14], [0.25, -0.14], [-0.25, 0.14], [-0.25, -0.14]]) M.leg(0.1, 0.36, 0.1, x, z, '#16161e');
    M.box(M.body, 0.78, 0.32, 0.36, 0, 0.52, 0, c);
    M.box(M.body, 0.28, 0.26, 0.3, 0.48, 0.66, 0, c);
    for (const z of [-0.08, 0.08]) { M.box(M.body, 0.01, 0.04, 0.06, 0.621, 0.7, z, def.glow, def.glow); cone(M, M.body, 0.04, 0.16, 0.42, 0.86, z, c, 4); }
    for (const z of [-1, 1]) for (const k of [-1, 0, 1]) { const cl = cone(M, M.body, 0.02, 0.14, 0.33, 0.06, z * 0.14 + k * 0.03, '#e8e0ff', 4, '#8a6aff'); cl.rotation.z = -1.4; }
    for (let k = 0; k < 5; k++) cone(M, M.body, 0.04, 0.14, 0.2 - k * 0.12, 0.74, 0, '#3a2a4a', 4, '#6a2a4a');
  },
  // 망각화 수호자: 보랏빛 거대한 갑옷 기사, 빛나는 핵
  oblivionGuard(M, c, def) {
    const b = roblox(M, { head: '#2a1a3a', torso: c, arms: c, legs: '#120a1c', wide: 1.25 });
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.03, 0.06, b.hs / 2 + 0.005, b.headY, z, def.glow, def.glow);
    M.box(M.body, b.hs * 1.1, b.hs * 0.5, b.hs * 1.1, 0, b.headTop - 0.06, 0, '#3a2a5a');
    for (const z of [-0.09, 0.09]) cone(M, M.body, 0.04, 0.22, -0.02, b.headTop + 0.08, z, '#c8a8ff', 4, def.glow);
    mesh(M, M.body, BALL, def.glow, [b.u / 2 + 0.02, b.legH + b.torH * 0.6, 0], [0.12, 0.12, 0.12], { em: def.glow });
    for (const z of [-1, 1]) M.box(M.body, 0.2, 0.08, 0.18, 0, b.sh, z * b.tw * 0.6, '#3a2a5a');
    M.box(M.body, 0.03, b.torH + b.legH * 0.9, b.tw * 1.6, -b.u / 2 - 0.02, b.legH * 0.1 + (b.torH + b.legH * 0.9) / 2, 0, '#0a0614');
    const g = b.A[0].g;
    M.box(g, 0.03, 1.1, 0.14, 0.05, 0.25, 0, '#c8a8ff', '#6a3aff');
  },
  // 망각화 정령: 떠다니는 보랏빛 불꽃
  spirit(M, c) {
    M.float = true; M.hover = 0.4;
    mesh(M, M.body, BALL, c, [0, 0.6, 0], [0.42, 0.5, 0.42], { em: '#6a3aff', op: 0.8 });
    cone(M, M.body, 0.16, 0.4, 0, 1.0, 0, c, 6, '#8a5aff');
    for (const z of [-0.07, 0.07]) M.box(M.body, 0.01, 0.06, 0.04, 0.21, 0.64, z, '#ffffff', '#ffffff');
  },
  // 잊혀진 고대 거석상: 앉아 있는 거대한 돌 조각상 (뒤쪽 = 약점)
  statue(M, c) {
    M.box(M.body, 0.6, 0.3, 0.7, 0, 0.15, 0, '#4a4a56');
    M.box(M.body, 0.4, 0.6, 0.5, 0, 0.6, 0, c);
    M.box(M.body, 0.3, 0.3, 0.3, 0.02, 1.05, 0, c);
    for (const z of [-0.06, 0.06]) M.box(M.body, 0.01, 0.03, 0.04, 0.171, 1.08, z, '#8ae8ff', '#4ad0ff');
    for (const z of [-1, 1]) M.box(M.body, 0.14, 0.5, 0.14, 0.1, 0.6, z * 0.33, c);
    M.box(M.body, 0.04, 0.3, 0.2, -0.22, 0.7, 0, '#ffd24a', '#a07a10');   // 등의 빛나는 금 (약점)
  },
  // 14 나락화 박쥐: 흰 점 박힌 검은 머리, 연보라 뼈대 날개, 빛나는 흰 몸
  bat(M, c) {
    M.float = true;
    M.box(M.body, 0.2, 0.2, 0.2, 0, 1.0, 0, '#0e0e18');
    for (const [y, z] of [[1.06, -0.05], [1.06, 0.05], [1.0, 0], [0.95, -0.06], [0.95, 0.06], [1.08, 0]]) M.box(M.body, 0.01, 0.03, 0.03, 0.101, y, z, '#ffffff', '#cccccc');
    mesh(M, M.body, BALL, '#ffffff', [0, 0.84, 0], [0.12, 0.16, 0.12], { em: '#ffffff' });
    for (const side of [1, -1]) {
      const g = new THREE.Group(); g.position.set(0, 0.98, 0.1 * side);
      for (let i = 0; i < 3; i++) { const r = M.box(g, 0.02, 0.02, 0.4, 0, 0.06 - i * 0.07, 0.2 * side, '#b8a8c8'); r.rotation.x = side * (0.5 - i * 0.45); }
      M.box(g, 0.012, 0.2, 0.36, 0, -0.02, 0.2 * side, '#2a2236');
      M.body.add(g); M.wings.push({ g, side });
    }
  },
  // 7 파괴의 광선, 인큐네이션 (2관문): 쇠사슬 감긴 검은 두건 몸, 하얗게 빛나는 머리, 큰 칼
  netherGiant(M, c) {
    const k = '#14161e';
    const b = roblox(M, { head: k, torso: k, arms: k, legs: '#101218', wide: 1.1 });
    M.box(M.body, b.hs * 1.3, b.hs * 1.1, b.hs * 1.3, -0.02, b.headY + 0.02, 0, '#1c1e28');
    mesh(M, M.body, BALL, '#ffffff', [0.05, b.headY, 0], [0.16, 0.16, 0.16], { em: '#ffffff' });
    mesh(M, M.body, BALL, '#ffffff', [0.05, b.headY - 0.05, 0], [0.55, 0.55, 0.55], { em: '#ffffff', op: 0.28 });
    mesh(M, M.body, BALL, '#dfe8ff', [0.05, b.headY - 0.08, 0], [0.9, 0.9, 0.9], { em: '#aabbff', op: 0.12 });
    for (const [y, rx] of [[0.55, 0.6], [0.45, -0.6], [0.35, 0.4]]) { const ch = M.box(M.body, b.u * 1.1, 0.025, b.tw * 1.3, 0, y, 0, '#9aa0aa'); ch.rotation.x = rx; }
    const g = b.A[0].g;
    const bl = M.box(g, 0.04, 0.6, 0.14, 0.08, -0.5, 0, '#2a2a34'); bl.rotation.z = 0.3;
    M.box(g, 0.045, 0.6, 0.02, 0.08, -0.5, 0.07, '#ff8ad0', '#ff4ab0').rotation.z = 0.3;
    M.floatBits = false;
  },
  // ======================= 2세계 (위키 「엔티티」) =======================
  // 포자링: 버섯처럼 생긴 몸 (분홍 점박이 갓 + 흰 기둥 몸 + 작은 다리)
  sporeling(M, c) {
    M.leg(0.1, 0.16, 0.1, 0, 0.08, '#e8dcc8'); M.leg(0.1, 0.16, 0.1, 0, -0.08, '#e8dcc8');
    mesh(M, M.body, CYL, '#f4ecdc', [0, 0.36, 0], [0.32, 0.4, 0.32]);
    face(M, 0.165, 0.38, 0.22, '#3a2a2a');
    mesh(M, M.body, DOME, c, [0, 0.52, 0], [0.78, 0.5, 0.78]);
    for (const [x, y, z, r] of [[0.2, 0.68, 0.12, 0.09], [-0.1, 0.72, -0.18, 0.08], [0.05, 0.75, 0.2, 0.07], [-0.22, 0.62, 0.14, 0.07], [0.16, 0.64, -0.2, 0.08]]) mesh(M, M.body, BALL, '#fff4f0', [x, y, z], [r, r * 0.5, r]);
    M.squash = true;
  },
  // 루나아크 주민 (갈색 옷·파란 옷·기사): 로블록스 몸 + 옷 색, 기사는 은빛 갑옷·투구·검
  citizen(M, c, def) {
    const kn = def.knight;
    const b = roblox(M, { head: kn ? '#b8c0cc' : '#f0c8a0', torso: c, arms: kn ? '#9aa4b4' : c, legs: kn ? '#5a6474' : '#3a3a48' });
    if (kn) {
      M.box(M.body, b.hs * 1.08, b.hs * 1.0, b.hs * 1.08, 0, b.headY + 0.01, 0, '#c8d0dc');       // 투구
      M.box(M.body, 0.01, 0.025, b.hs * 0.8, b.hs * 0.54 + 0.005, b.headY + 0.02, 0, '#1a1a24');  // 눈 틈
      cone(M, M.body, 0.03, 0.12, -0.02, b.headTop + 0.07, 0, '#2a4aa8', 4);
      M.box(M.body, b.u * 1.04, b.torH * 0.6, b.tw * 1.02, 0, b.sh - b.torH * 0.3, 0, '#c8d0dc');  // 가슴판
      M.box(M.body, 0.012, b.torH * 0.5, 0.05, b.u / 2 + 0.01, b.sh - b.torH * 0.35, 0, '#2a4aa8');
      const g = b.A[0].g;
      M.box(g, 0.02, 0.05, 0.6, 0.1, -0.3, 0.3, '#e8eef6', '#4a5a7a');
      M.box(g, 0.025, 0.025, 0.14, 0.1, -0.3, -0.02, '#c8a040');
    } else {
      face(M, b.hs / 2 + 0.005, b.headY, b.hs);
      M.box(M.body, b.hs * 1.04, b.hs * 0.3, b.hs * 1.04, -0.005, b.headTop - b.hs * 0.12, 0, c === '#2f5aa8' ? '#2a2420' : '#5a3a22'); // 머리카락
      M.box(M.body, b.u * 1.02, 0.03, b.tw * 1.02, 0, b.legH + 0.04, 0, '#2a2018');                // 허리띠
      if (c === '#2f5aa8') M.box(M.body, 0.01, 0.06, 0.06, b.u / 2 + 0.006, b.sh - 0.08, 0, '#8af0ff', '#2a8ab0'); // 코어 배지
    }
  },
  // 다크 기사 / 다크 기사단장: 검은 판금 갑옷, 보라 빛 눈, 뿔 투구, 검은 망토. 단장은 크고 다크파이어(검은 불꽃 검)
  darkKnight(M, c, def) {
    const ld = def.leader, glow = def.glow || '#b02aff';
    const b = roblox(M, { head: '#1a1822', torso: c, arms: c, legs: '#16141c', wide: ld ? 1.15 : 1.05 });
    M.box(M.body, b.hs * 1.1, b.hs * 1.04, b.hs * 1.1, 0, b.headY + 0.01, 0, '#24222e');
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.025, 0.05, b.hs * 0.55 + 0.006, b.headY + 0.02, z, glow, glow);
    for (const z of [-1, 1]) { const h = cone(M, M.body, 0.03, 0.2, 0, b.headTop + 0.06, z * 0.09, '#3a3446', 4); h.rotation.x = -z * 0.5; }
    for (const z of [-1, 1]) M.box(M.body, 0.16, 0.08, 0.14, 0, b.sh, z * (b.tw / 2 + 0.05), '#2e2a3a');      // 어깨 갑옷
    M.box(M.body, 0.012, b.torH * 0.7, 0.02, b.u / 2 + 0.01, b.sh - b.torH * 0.4, 0, glow, glow);           // 가슴 빛줄
    M.box(M.body, 0.03, b.torH + b.legH * 0.85, b.tw * 1.4, -b.u / 2 - 0.02, b.legH * 0.15 + (b.torH + b.legH * 0.85) / 2, 0, ld ? '#2a0a3a' : '#141218'); // 망토
    const g = b.A[0].g;
    if (ld) {
      M.box(g, 0.03, 0.06, 0.18, 0.1, -0.3, -0.04, '#2a2232');
      M.box(g, 0.04, 0.08, 0.8, 0.1, -0.3, 0.45, '#2a2232', '#1a0a2a');
      M.box(g, 0.045, 0.03, 0.8, 0.1, -0.26, 0.45, glow, glow);
      M.embers = true;
    } else {
      M.box(g, 0.02, 0.05, 0.55, 0.1, -0.3, 0.3, '#4a4458', '#140a20');
      M.box(g, 0.025, 0.025, 0.12, 0.1, -0.3, -0.01, '#6a5a7a');
    }
  },
  // 페어리: 작고 빛나는 요정. 하늘색 몸, 투명한 날개 4장, 머리 위 빛
  fairy(M, c) {
    M.float = true; M.hover = 0.35;
    M.box(M.body, 0.14, 0.18, 0.12, 0, 0.62, 0, '#ffe8f0');
    mesh(M, M.body, CYL, c, [0, 0.47, 0], [0.22, 0.2, 0.22], { em: '#3a8aa0' });
    M.box(M.body, 0.16, 0.16, 0.16, 0, 0.8, 0, '#ffe0d0');
    face(M, 0.081, 0.8, 0.16, '#2a2a4a', false);
    M.box(M.body, 0.17, 0.08, 0.17, -0.01, 0.89, 0, '#ffe07a');
    mesh(M, M.body, BALL, '#ffffff', [0, 1.02, 0], [0.07, 0.07, 0.07], { em: '#aaf8ff' });
    for (const side of [1, -1]) for (const [y, a] of [[0.7, 0.4], [0.58, -0.3]]) {
      const g = new THREE.Group(); g.position.set(-0.04, y, 0.05 * side);
      const w = mesh(M, g, BALL, c, [-0.04, 0.04, 0.14 * side], [0.08, 0.22, 0.26], { em: c, op: 0.45 }); w.rotation.x = side * a;
      M.body.add(g); M.wings.push({ g, side });
    }
  },
  // 크람푸스: 털북숭이 검은 몸, 큰 굽은 뿔, 붉은 눈, 긴 혀, 쇠사슬
  krampus(M, c, def) {
    const glow = def.glow || '#ff3a3a';
    const b = roblox(M, { head: '#2a1e18', torso: c, arms: c, legs: '#1e1612', wide: 1.2 });
    for (const [y, z] of [[0.3, 0.05], [0.45, -0.08], [0.55, 0.1], [0.38, -0.12], [0.62, -0.02]]) M.box(M.body, 0.02, 0.08, 0.05, b.u / 2 + 0.008, y, z, '#4a3a2e');
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.03, 0.04, b.hs / 2 + 0.006, b.headY + 0.03, z, glow, glow);
    M.box(M.body, 0.01, 0.12, 0.04, b.hs / 2 + 0.008, b.headY - 0.08, 0, '#c02a3a');                    // 혀
    for (const z of [-1, 1]) for (let k = 0; k < 4; k++) {                                              // 굽은 뿔
      const h = M.box(M.body, 0.05 - k * 0.008, 0.08, 0.05 - k * 0.008, -0.02 - k * 0.04, b.headTop + 0.03 + k * 0.06, z * (0.08 + k * 0.035), '#d8ccb0');
      h.rotation.x = z * (0.3 + k * 0.25);
    }
    for (const [y, rx] of [[0.5, 0.5], [0.4, -0.5]]) { const ch = M.box(M.body, b.u * 1.1, 0.02, b.tw * 1.3, 0, y, 0, '#8a8a92'); ch.rotation.x = rx; }
    const g = b.A[0].g;
    for (let k = 0; k < 5; k++) M.box(g, 0.03, 0.04, 0.03, 0.03, -0.32 - k * 0.05, 0.02, '#8a8a92');
    M.embers = true;
  },
  // 언데드 영혼체: 흐릿한 푸른 유령 (꼬리처럼 가늘어지는 몸, 빈 눈)
  undeadSoul(M, c) {
    M.float = true; M.hover = 0.25;
    mesh(M, M.body, BALL, c, [0, 0.78, 0], [0.34, 0.36, 0.34], { em: '#3a4a9a', op: 0.75 });
    for (let k = 0; k < 4; k++) mesh(M, M.body, BALL, c, [-0.03 * k, 0.56 - k * 0.11, 0], [0.3 - k * 0.06, 0.18, 0.3 - k * 0.06], { em: '#2a3a8a', op: 0.6 - k * 0.1 });
    for (const z of [-0.07, 0.07]) M.box(M.body, 0.02, 0.07, 0.05, 0.165, 0.8, z, '#0a0a1a');
    M.box(M.body, 0.02, 0.06, 0.08, 0.165, 0.7, 0, '#0a0a1a');
    for (const side of [1, -1]) { const a = M.box(M.body, 0.06, 0.22, 0.06, 0.04, 0.66, side * 0.2, c, '#3a4a9a'); a.rotation.x = side * 0.6; a.material.transparent = true; a.material.opacity = 0.6; }
  },
  // 더 할루시네이션: 보라 왕실 갑옷과 금장식, 금빛 왕관, 큰 망치 천멸추, 등 뒤 금빛 고리
  hallucination(M, c, def) {
    const gold = '#e8c050', glow = def.glow || '#ffd24a';
    const b = roblox(M, { head: '#2a1a3a', torso: c, arms: c, legs: '#2a1a3a', wide: 1.2 });
    M.box(M.body, b.hs * 1.08, b.hs * 1.02, b.hs * 1.08, 0, b.headY + 0.01, 0, '#3a2a4a');
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.01, 0.025, 0.05, b.hs * 0.54 + 0.006, b.headY + 0.02, z, glow, glow);
    for (let k = 0; k < 5; k++) cone(M, M.body, 0.025, 0.1, 0, b.headTop + 0.04, -0.1 + k * 0.05, gold, 4, '#a07a10');   // 왕관
    M.box(M.body, b.hs * 1.1, 0.03, b.hs * 1.1, 0, b.headTop, 0, gold, '#6a5010');
    for (const z of [-1, 1]) M.box(M.body, 0.18, 0.1, 0.16, 0, b.sh, z * (b.tw / 2 + 0.06), gold, '#4a3a08');
    M.box(M.body, b.u * 1.05, 0.04, b.tw * 1.05, 0, b.legH + 0.03, 0, gold, '#4a3a08');
    M.box(M.body, 0.012, 0.1, 0.1, b.u / 2 + 0.01, b.sh - 0.12, 0, glow, glow);
    M.box(M.body, 0.03, b.torH + b.legH * 0.85, b.tw * 1.5, -b.u / 2 - 0.02, b.legH * 0.15 + (b.torH + b.legH * 0.85) / 2, 0, '#6a1a2a');
    const g = b.A[0].g;
    M.box(g, 0.03, 0.03, 0.7, 0.08, -0.3, 0.3, '#5a4030');                       // 망치 자루
    M.box(g, 0.18, 0.2, 0.26, 0.08, -0.3, 0.68, gold, '#6a5010');                 // 망치 머리
    M.box(g, 0.2, 0.04, 0.28, 0.08, -0.3, 0.68, '#fff4c0', glow);
    M.orbit = new THREE.Group(); M.orbit.position.set(-0.2, b.sh, 0); M.body.add(M.orbit);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; M.box(M.orbit, 0.01, 0.06, 0.06, 0, Math.cos(a) * 0.4, Math.sin(a) * 0.4, '#fff0b0', glow); }
    M.orbitAxis = 'x'; M.spinSpeed = 0.8;
  },
  // 왕의 호위무사: 금빛 갑옷, 붉은 깃 투구, 긴 창
  royalGuard(M, c) {
    const b = roblox(M, { head: '#c8a040', torso: '#d8b860', arms: '#b89030', legs: '#5a2a3a', wide: 1.05 });
    M.box(M.body, b.hs * 1.06, b.hs * 1.0, b.hs * 1.06, 0, b.headY + 0.01, 0, '#d8b860');
    M.box(M.body, 0.01, 0.025, b.hs * 0.8, b.hs * 0.53 + 0.006, b.headY + 0.02, 0, '#1a1410');
    M.box(M.body, 0.2, 0.06, 0.04, -0.03, b.headTop + 0.04, 0, '#c02a3a');      // 붉은 깃
    M.box(M.body, 0.03, b.torH + b.legH * 0.7, b.tw * 1.3, -b.u / 2 - 0.02, b.legH * 0.3 + (b.torH + b.legH * 0.7) / 2, 0, '#7a1a2a');
    const g = b.A[0].g;
    const sp = M.box(g, 0.025, 1.2, 0.025, 0.06, -0.3, 0, '#5a4030'); sp.rotation.z = -0.15;
    cone(M, g, 0.04, 0.22, 0.15, 0.4, 0, '#f0e8d0', 4, '#6a5a3a').rotation.z = -0.15;
  },
  // 파라다이스 무사: 흰 도복에 벚꽃색 띠, 검은 머리 묶음, 벚꽃 칼
  // 바샤크 (영상): 초록 피부 고블린, 흰 머리털과 흰 뿔, 검은 옷, 얼음빛 큰 주먹, 초록 결정 장식
  bashak(M, c) {
    const k = '#1a1e22', sk = '#4aa04a';
    const b = roblox(M, { head: sk, torso: k, arms: k, legs: k, wide: 1.15 });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#0a2a0a', false);
    M.box(M.body, b.hs * 1.2, b.hs * 0.45, b.hs * 1.2, -0.02, b.headTop - b.hs * 0.05, 0, '#f0f0f0');
    for (const z of [-1, 1]) { const h = cone(M, M.body, 0.04, 0.2, 0, b.headTop + 0.08, z * b.hs * 0.55, '#f4f4f4', 4); h.rotation.x = -z * 0.6; }
    for (const z of [-0.05, 0.05]) M.box(M.body, 0.04, 0.04, 0.03, b.u / 2 + 0.02, b.sh - 0.08, z, '#7affc8', '#3aff9a');
    for (const a of b.A) M.box(a.g, 0.26, 0.22, 0.26, 0, -b.torH - 0.06, 0, '#bfe8ff', '#5ab0ff');
  },
  // 사막 레이드 (영상): 아누비스 = 짙은 남색 몸에 금장식, 긴 주둥이와 쫑긋한 귀. 붉은/푸른 빛 (c)
  anubis(M, c, def) {
    const k = '#1a2240', gd = '#e2b830';
    const b = roblox(M, { torso: k, arms: k, legs: k, wide: 1.1 });
    M.box(M.body, b.u * 1.06, 0.06, b.tw * 1.06, 0, b.legH + 0.04, 0, gd);
    M.box(M.body, 0.02, b.torH * 0.5, b.tw * 0.7, b.u / 2 + 0.01, b.sh - b.torH * 0.3, 0, gd);
    const hy = b.sh + 0.12;
    M.box(M.body, 0.2, 0.18, 0.18, 0, hy, 0, k);
    M.box(M.body, 0.18, 0.08, 0.09, 0.15, hy - 0.03, 0, k);                    // 주둥이
    for (const z of [-0.06, 0.06]) { M.box(M.body, 0.05, 0.16, 0.04, -0.02, hy + 0.16, z, k); M.box(M.body, 0.01, 0.03, 0.03, 0.101, hy + 0.03, z * 0.9, c, c); }
    M.box(M.body, 0.04, 0.03, 0.2, 0.02, hy - 0.08, 0, gd);
  },
  // 사막 제국의 황제 세네르 (영상): 금빛 옷과 큰 금 날개, 머리 위 관
  sener(M, c, def) {
    const gd = '#e8c050', w = '#f4ecd8';
    const b = roblox(M, { head: '#d8b48a', torso: gd, arms: w, legs: w, wide: 1.1 });
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#1a1a1a', false);
    M.box(M.body, b.hs * 1.08, 0.12, b.hs * 1.08, 0, b.headTop + 0.04, 0, gd, '#a07a10');
    for (const z of [-0.07, 0, 0.07]) cone(M, M.body, 0.025, 0.12, 0.02, b.headTop + 0.16, z, gd, 4, '#ffd24a');
    M.box(M.body, 0.03, b.torH + b.legH * 0.8, b.tw * 1.4, -b.u / 2 - 0.02, b.legH * 0.2 + (b.torH + b.legH * 0.8) / 2, 0, '#c83a2a');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const f = M.box(M.body, 0.03, 0.08, 0.34 - i * 0.05, -b.u / 2 - 0.05, b.sh - 0.02 - i * 0.09, s * (b.tw / 2 + 0.16 + i * 0.02), gd, '#ffcc33'); f.rotation.x = s * (0.5 + i * 0.12); }
  },
  // 사막 제국의 대문 (영상): 붉은 큰 문 (움직이지 않음)
  desertGate(M, c) {
    M.box(M.body, 0.4, 2.4, 3.2, 0, 1.2, 0, '#b01a1a');
    for (const z of [-1.7, 1.7]) M.box(M.body, 0.6, 2.8, 0.4, 0, 1.4, z, '#c8a060');
    M.box(M.body, 0.6, 0.3, 3.8, 0, 2.9, 0, '#c8a060');
    M.box(M.body, 0.42, 0.2, 0.2, 0, 1.2, 0, '#e2b830', '#ffcc33');
  },
  paradiseMusa(M, c, def) {
    const b = roblox(M, { head: '#f0d0b0', torso: def.chief ? '#2a1a2a' : '#f4f0f0', arms: def.chief ? '#2a1a2a' : '#f4f0f0', legs: '#2a2a3a', wide: def.chief ? 1.15 : 1 });
    if (def.chief) { // 수장: 검은 도복, 분홍 겉옷 자락, 금빛 머리 장식
      M.box(M.body, 0.03, b.torH + b.legH * 0.8, b.tw * 1.5, -b.u / 2 - 0.02, b.legH * 0.2 + (b.torH + b.legH * 0.8) / 2, 0, '#e88aac');
      for (const z of [-0.06, 0.06]) cone(M, M.body, 0.02, 0.1, -0.02, b.headTop + 0.06, z, '#e8c050', 4, '#8a6a10');
    }
    face(M, b.hs / 2 + 0.005, b.headY, b.hs, '#1a1a1a', false);
    M.box(M.body, 0.01, 0.01, 0.06, b.hs / 2 + 0.005, b.headY - 0.04, 0, '#1a1a1a');
    M.box(M.body, b.hs * 1.04, b.hs * 0.32, b.hs * 1.04, -0.005, b.headTop - b.hs * 0.12, 0, '#1a1a22');
    M.box(M.body, 0.08, 0.08, 0.08, -b.hs / 2 - 0.03, b.headTop - 0.02, 0, '#1a1a22');
    M.box(M.body, b.u * 1.04, 0.04, b.tw * 1.04, 0, b.legH + 0.05, 0, c);
    for (const s of [-1, 1]) M.box(M.body, 0.01, 0.2, 0.03, b.u / 2 + 0.005, b.sh - 0.1, s * 0.05, c).rotation.x = s * 0.45;
    const g = b.A[0].g;
    M.box(g, 0.02, 0.05, 0.6, 0.1, -0.3, 0.32, '#ffd8e8', '#a04a70');
    M.box(g, 0.025, 0.025, 0.14, 0.1, -0.3, -0.02, '#2a1a1a');
    M.petals = true;
  },
};
// 예전 이름으로 부를 때
BUILD.armorgoblin = BUILD.armorGoblin;

// 몬스터 모양 하나 만들기 (size 0.45가 보통 크기)
export function makeMonster(def) {
  const M = new Model();
  M.arms = [];
  BUILD[def.look](M, def.color, def);
  // 떨어지는 불티(용암 골렘) / 날리는 꽃잎(사무라이)
  if (M.embers || M.petals) {
    M.bits = [];
    for (let i = 0; i < 6; i++) {
      const b = M.embers ? M.box(M.body, 0.04, 0.04, 0.04, 0, 0, 0, '#ffb040', '#ff6a00')
                         : M.box(M.body, 0.05, 0.015, 0.04, 0, 0, 0, '#ff6a6a', '#6a1010');
      b.castShadow = false;
      M.bits.push(b);
    }
  }
  const s = def.size / 0.45;
  M.root.scale.setScalar(s);
  return M;
}

// 매 순간 몬스터 모양 움직이기
export function poseMonster(M, m, t, moving) {
  if (M.squash) {
    const k = Math.sin(t * 7) * 0.08;
    M.body.scale.set(1 + k, 1 - k, 1 + k);
  }
  if (M.float) M.body.position.y = (M.hover || 0) + Math.sin(t * 2.5) * 0.06;
  if (M.orbit) { if (M.orbitAxis === 'x') M.orbit.rotation.x = t * (M.spinSpeed || 1); else M.orbit.rotation.y = t * (M.spinSpeed || 1); }
  if (M.tail) M.tail.rotation.z = Math.sin(t * 3) * 0.12 + (m.state === 'windup' ? 0.35 : 0);
  if (M.hair) M.hair.rotation.z = moving ? Math.sin(t * 10) * 0.08 : Math.sin(t * 2) * 0.03;
  if (M.bits) M.bits.forEach((b, i) => {
    const k = (t * 0.5 + i / M.bits.length) % 1, a = i * 2.1 + t * (M.petals ? 0.8 : 0.2);
    const r = M.petals ? 0.45 : 0.25;
    b.position.set(Math.cos(a) * r, (M.petals ? 1.1 : 0.7) - k * (M.petals ? 1.1 : 0.7), Math.sin(a) * r);
    b.rotation.set(t * 3 + i, t * 2, 0);
  });
  // 팔 흔들기 (걸을 때) / 공격 준비 때 팔 들기
  const atk = m.state === 'windup' || m.state === 'slamWait';
  const s = moving ? Math.sin(t * 10) * 0.6 : 0;
  (M.arms || []).forEach((a, i) => { a.rotation.z = atk && i === 0 ? 1.6 + Math.sin(t * 30) * 0.1 : (i % 2 ? -s : s); });
  let lean = 0;
  if (m.state === 'windup' || m.state === 'slamWait' || m.state === 'dashPrep') lean = -0.15 + Math.sin(t * 40) * 0.04;
  M.body.rotation.z = lean;
  M.animate(t, moving, 10);
  M.tint(m.hitFlash > 0 ? 'hit' : m.frozen > 0 ? 'ice' : m.yellow ? 'yellow' : null);
}
