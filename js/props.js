// 사냥터 큰 장식 (유튜브 영상에서 본 모습): 오두막, 돌 원, 수정, 용암 빛기둥, 피라미드, 도리이, 종각, 누각,
// 선착장, 말뚝 울타리, 겨울성 기둥·장미창, 스폰 텐트, 동굴 입구, 연못 폭포 …
// 맵의 m.props 목록을 보고 만들어요. 위치: 칸 x → 3D x, 칸 y → 3D z
import * as THREE from 'three';

const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.userData.shared = true;
const CONE4 = new THREE.ConeGeometry(0.5, 1, 4); CONE4.userData.shared = true;
const CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 16); CYL.userData.shared = true;
const CYL6 = new THREE.CylinderGeometry(0.5, 0.5, 1, 6); CYL6.userData.shared = true;
const SPH = new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); SPH.userData.shared = true; // 반구
const OCT = new THREE.OctahedronGeometry(0.5, 0); OCT.userData.shared = true;
const TORUS = new THREE.TorusGeometry(0.5, 0.06, 6, 24); TORUS.userData.shared = true;
const ICO = new THREE.IcosahedronGeometry(0.5, 0); ICO.userData.shared = true;     // 각진 큰 잎 덩어리
const DODE = new THREE.DodecahedronGeometry(0.5, 0); DODE.userData.shared = true;  // 큰 바위
const CONE7 = new THREE.ConeGeometry(0.5, 1, 7); CONE7.userData.shared = true;
const CYL8 = new THREE.CylinderGeometry(0.5, 0.56, 1, 8); CYL8.userData.shared = true;
// 큰 나무 색 (kind)
const TREE = {
  oak:   { trunk: '#5e4128', leaf: ['#4f8f36', '#5c9c3e', '#447f2e'] },
  giant: { trunk: '#2b2320', leaf: ['#25402a', '#2c4a30', '#1f3824'] },
  moonTree:  { trunk: '#6a6a78', leaf: ['#c8dcff', '#b4ccf4', '#dce8ff'] },   // 루나아크: 은빛 잎
  nightTree: { trunk: '#1e2030', leaf: ['#1a2e44', '#20364e', '#16283c'] },  // 머시룸 포레스트: 밤 나무
  sakura:    { trunk: '#3a2a2a', leaf: ['#ffb6d0', '#f8a0c0', '#ffd0e0'] },  // 파라다이스 벚나무
};
// 큰 바위 색 (theme)
const ROCKC = { grass: ['#7c8494', '#6e7686'], desert: ['#d8c69c', '#c9b58a'], snow: ['#8a96a4', '#9aa6b4'], ice: ['#a8d0ec', '#bfe0f4'], cave: ['#2a3246', '#232a3c'] };

let anim = [];   // 매 순간 움직이는 것 (빛기둥, 폭포, 스폰 표시)
// 불빛 목록: 진짜 빛은 화면(draw3d)이 가까운 몇 개만 켬
export const LIGHTS = [];
let pending = [];

const MATS = new Map();   // 같은 색 재질은 나눠 씀 (빛나거나 비치는 것은 따로)
function mat(color, emissive, opacity) {
  if (!emissive && opacity == null) {
    let c = MATS.get(color);
    if (!c) { c = new THREE.MeshLambertMaterial({ color }); MATS.set(color, c); }
    return c;
  }
  const m = new THREE.MeshLambertMaterial({ color });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 1; }
  if (opacity != null) { m.transparent = true; m.opacity = opacity; m.depthWrite = opacity > 0.6; }
  return m;
}
function put(g, geo, color, pos, scl, opt = {}) {
  const o = new THREE.Mesh(geo, mat(color, opt.em, opt.op));
  o.position.set(pos[0], pos[1], pos[2]); o.scale.set(scl[0], scl[1], scl[2]);
  if (opt.rot) o.rotation.set(opt.rot[0] || 0, opt.rot[1] || 0, opt.rot[2] || 0);
  o.castShadow = !opt.em && opt.op == null; o.receiveShadow = true;
  g.add(o);
  return o;
}
function glowLight(g, color, x, y, z, intensity = 4, dist = 7) {
  const l = { color, intensity, dist, x: 0, y: 0, z: 0, g, local: new THREE.Vector3(x, y, z) };
  pending.push(l);
  return l;
}

const B = {
  // 큰 나무: 굵은 줄기 + 각진 큰 잎 덩어리 (oak), 아주 큰 어두운 나무 (giant, 메이플 월드), 눈 덮인 큰 소나무 (snowPine)
  bigTree(g, p) {
    const s = p.s || 1, r = p.rot || 0;
    if (p.kind === 'snowPine') {
      put(g, CYL6, '#4a3424', [0, 1.2 * s, 0], [0.7 * s, 2.4 * s, 0.7 * s]);
      for (let k = 0; k < 4; k++) {
        const w = (3.6 - k * 0.75) * s, y = (1.8 + k * 1.55) * s;
        put(g, CONE7, k % 2 ? '#20402e' : '#1b3828', [0, y + 1.1 * s, 0], [w, 2.4 * s, w], { rot: [0, r + k, 0] });
        put(g, CONE7, '#f2f6fa', [0, y + 1.75 * s, 0], [w * 0.62, 1.0 * s, w * 0.62], { rot: [0, r + k, 0] });
      }
      return;
    }
    if (p.kind === 'deadTree') {
      // 대악지: 잎 없는 검은 고목
      put(g, CYL6, '#2a2228', [0, 1.8 * s, 0], [0.8 * s, 3.6 * s, 0.8 * s], { rot: [0, r, 0] });
      for (const [a, y, l, t] of [[0, 2.8, 2.2, 0.7], [2.1, 3.2, 1.8, 0.9], [4.0, 2.4, 1.6, 0.6], [1.0, 3.8, 1.4, 1.1]])
        put(g, BOX, '#2a2228', [Math.cos(a + r) * l * 0.45 * s, y * s + 0.3, Math.sin(a + r) * l * 0.45 * s], [l * s, 0.22 * s, 0.22 * s], { rot: [0, -(a + r), t] });
      return;
    }
    const T = TREE[p.kind] || TREE.oak;
    if (p.kind === 'sakura') {
      // 벚나무: 굽은 줄기 + 분홍 꽃 덩어리, 떨어진 꽃잎 깔개
      put(g, CYL6, T.trunk, [0, 1.4 * s, 0], [0.7 * s, 2.8 * s, 0.7 * s], { rot: [0, r, 0.12] });
      put(g, BOX, T.trunk, [0.6 * s, 2.6 * s, 0], [1.4 * s, 0.3 * s, 0.3 * s], { rot: [0, r, 0.5] });
      for (const [dx, dy, dz, w, k] of [[0, 4.0, 0, 3.8, 0], [1.5, 3.5, 0.6, 2.6, 1], [-1.3, 3.6, -0.5, 2.8, 2], [0.2, 5.0, -0.2, 2.4, 1], [-0.5, 3.8, 1.4, 2.2, 2]])
        put(g, ICO, T.leaf[k], [dx * s, dy * s, dz * s], [w * s, w * 0.7 * s, w * s], { rot: [0.2, r + dx, 0] });
      put(g, CYL, '#f8b8d0', [0, 0.03, 0], [4.2 * s, 0.04, 4.2 * s]);
      return;
    }
    if (p.kind === 'giant') {
      put(g, CYL6, T.trunk, [0, 7 * s, 0], [2.2 * s, 14 * s, 2.2 * s], { rot: [0, r, 0] });
      for (const [a, l] of [[0, 3.5], [2.1, 3], [4.2, 3.2]]) put(g, BOX, T.trunk, [Math.cos(a + r) * 1.2 * s, 0.6 * s, Math.sin(a + r) * 1.2 * s], [l * s, 1.2 * s, 0.9 * s], { rot: [0, -(a + r), 0.25] });
      for (const [dx, dy, dz, w] of [[0, 15.5, 0, 9], [3, 14, 2, 6], [-3, 14.2, -1.5, 6.5], [1, 17.5, -2, 6], [-2, 16.8, 2.5, 5.5]])
        put(g, ICO, T.leaf[(dx + 3) % 3 | 0], [dx * s, dy * s, dz * s], [w * s, w * 0.7 * s, w * s], { rot: [0, r + dx, 0] });
      return;
    }
    put(g, CYL6, T.trunk, [0, 1.6 * s, 0], [0.9 * s, 3.2 * s, 0.9 * s], { rot: [0, r, 0] });
    put(g, BOX, T.trunk, [0.5 * s, 2.7 * s, 0], [1.2 * s, 0.35 * s, 0.35 * s], { rot: [0, r, 0.6] });
    for (const [dx, dy, dz, w, k] of [[0, 4.6, 0, 4.2, 0], [1.3, 3.9, 0.8, 2.8, 1], [-1.2, 4.0, -0.6, 3, 2], [0.3, 5.8, -0.3, 2.8, 1], [-0.5, 4.2, 1.3, 2.4, 2]])
      put(g, ICO, T.leaf[k], [dx * s, dy * s, dz * s], [w * s, w * 0.8 * s, w * s], { rot: [0.2, r + dx, 0] });
  },
  // 큰 바위 두세 덩어리
  bigRock(g, p) {
    const s = p.s || 1, r = p.rot || 0, C = ROCKC[p.theme] || ROCKC.grass;
    put(g, DODE, C[0], [0, 0.9 * s, 0], [2.6 * s, 2.0 * s, 2.2 * s], { rot: [0.3, r, 0.2] });
    put(g, DODE, C[1], [1.2 * s, 0.6 * s, 0.6 * s], [1.6 * s, 1.3 * s, 1.5 * s], { rot: [0.5, r + 1, 0] });
    put(g, DODE, C[0], [-0.9 * s, 0.4 * s, -0.8 * s], [1.2 * s, 0.9 * s, 1.1 * s], { rot: [0, r + 2, 0.4] });
    if (p.theme === 'snow') put(g, DODE, '#f4f8fc', [0, 1.75 * s, 0], [1.9 * s, 0.5 * s, 1.6 * s], { rot: [0.3, r, 0.2] });
  },
  // 사막 큰 돌기둥 (무너진 것은 짧고 옆에 조각이 굴러 있음)
  ruinPillar(g, p) {
    const t = p.broken ? (p.tall || 6) * 0.45 : (p.tall || 6);
    put(g, BOX, '#e2d6b8', [0, 0.25, 0], [2.0, 0.5, 2.0]);
    put(g, CYL8, '#ece2c8', [0, 0.5 + t / 2, 0], [1.3, t, 1.3]);
    if (p.broken) {
      put(g, CYL8, '#e6dabc', [1.6, 0.6, 1.2], [1.2, 2.4, 1.2], { rot: [Math.PI / 2, 0, 0.7] });
      put(g, DODE, '#e2d6b8', [-1.2, 0.3, 1.0], [0.8, 0.6, 0.8]);
    } else {
      put(g, BOX, '#e2d6b8', [0, 0.5 + t + 0.25, 0], [1.9, 0.5, 1.9]);
      put(g, BOX, '#d6c9a6', [0, 0.5 + t + 0.6, 0], [1.5, 0.2, 1.5]);
    }
  },
  // 지하 동굴 큰 돌기둥 (바닥에서 천장까지) + 박힌 파란 수정
  rockPillar(g, p) {
    const s = p.s || 1, r = p.rot || 0;
    put(g, CYL6, '#222a3c', [0, 3.8, 0], [1.9 * s, 7.6, 1.9 * s], { rot: [0, r, 0] });
    put(g, CYL6, '#1b2232', [0, 0.6, 0], [2.6 * s, 1.2, 2.6 * s], { rot: [0, r + 0.5, 0] });
    put(g, CYL6, '#1b2232', [0, 7.0, 0], [2.6 * s, 1.2, 2.6 * s], { rot: [0, r + 0.2, 0] });
    for (let k = 0; k < 3; k++) {
      const a = r + k * 2.1;
      put(g, OCT, '#9fe8ff', [Math.cos(a) * 0.95 * s, 1.6 + k * 1.7, Math.sin(a) * 0.95 * s], [0.35, 0.8, 0.35], { em: '#2a7aaa', rot: [0.4, a, 0.5] });
    }
  },
  // 용암 호수: 뾰족한 검은 현무암 바위 + 붉은 금
  basaltSpire(g, p) {
    const s = p.s || 1, r = p.rot || 0;
    put(g, CONE7, '#1e1a1c', [0, 2.5 * s, 0], [2.2 * s, 5 * s, 2.2 * s], { rot: [0, r, 0] });
    put(g, CONE7, '#262022', [0.9 * s, 1.4 * s, 0.4 * s], [1.3 * s, 2.8 * s, 1.3 * s], { rot: [0, r + 1, 0.15] });
    put(g, BOX, '#ff5a10', [0, 1.6 * s, 0.75 * s], [0.08, 2 * s, 0.08], { em: '#ff4400' });
  },
  // 고블린 마을 둥근 지붕 오두막 + 엄니 같은 휜 가시
  hut(g, p) {
    const r = Math.min(p.w, p.h) / 2;
    put(g, CYL, '#6a5038', [0, 0.5, 0], [r * 1.9, 1, r * 1.9]);
    put(g, SPH, '#7d6a4c', [0, 0.95, 0], [r * 2, r * 1.7, r * 2]);
    put(g, SPH, '#5c4a32', [0, 0.97, 0], [r * 2.04, r * 0.5, r * 2.04]);
    put(g, BOX, '#9a2a1e', [r * 0.95, 0.55, 0], [0.1, 1.1, 0.8]);       // 붉은 문
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2, cx = Math.cos(a) * r * 1.05, cz = Math.sin(a) * r * 1.05;
      const t = new THREE.Group(); t.position.set(cx, 0, cz); t.rotation.y = -a; g.add(t);
      for (let k = 0; k < 4; k++) put(t, BOX, '#e6dcc4', [k * 0.18, 0.5 + k * 0.45, 0], [0.22, 0.5, 0.22], { rot: [0, 0, -0.35 - k * 0.25] });
    }
  },
  // 갑옷 고블린 자리: 돌을 둥글게 세움
  stoneCircle(g, p) {
    for (let i = 0; i < 20; i++) {
      if (i % 5 === 2) continue;
      const a = i / 20 * Math.PI * 2;
      put(g, BOX, i % 2 ? '#6e7480' : '#7c828e', [Math.cos(a) * p.r, 0.35, Math.sin(a) * p.r], [0.9, 0.7, 0.7], { rot: [0, -a + 0.3, 0.1] });
    }
  },
  // 스폰 텐트 옆 모닥불·나무통
  camp(g) {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; put(g, BOX, '#6a6460', [Math.cos(a) * 0.45, 0.1, Math.sin(a) * 0.45], [0.25, 0.2, 0.25]); }
    put(g, BOX, '#ff8a2a', [0, 0.35, 0], [0.35, 0.5, 0.35], { em: '#ff5a00' });
    for (const [dx, dz] of [[1.6, -0.6], [1.9, 0.2], [-1.6, 0.8]]) {
      put(g, CYL, '#7a5530', [dx, 0.45, dz], [0.7, 0.9, 0.7]);
      put(g, CYL, '#4a3420', [dx, 0.7, dz], [0.74, 0.08, 0.74]);
    }
    const l = glowLight(g, '#ffa040', 0, 1, 0, 3, 8);
    anim.push(t => { l.intensity = 2.6 + Math.sin(t * 11) * 0.4 + Math.sin(t * 23) * 0.2; });
  },
  // 횃불 (피라미드 입구)
  torch(g) {
    put(g, BOX, '#5a3a1e', [0, 0.9, 0], [0.16, 1.8, 0.16]);
    put(g, BOX, '#ffb030', [0, 1.95, 0], [0.3, 0.35, 0.3], { em: '#ff7a00' });
    const l = glowLight(g, '#ffb050', 0, 2.2, 0, 2.5, 7);
    anim.push(t => { l.intensity = 2.2 + Math.sin(t * 13 + g.position.x) * 0.4; });
  },
  // 강 판자 다리 난간
  bridge(g, p) {
    for (const dz of [-p.h / 2 + 0.1, p.h / 2 - 0.1]) {
      put(g, BOX, '#6a4826', [0, 0.55, dz], [p.w + 0.6, 0.1, 0.1]);
      for (let k = -2; k <= 2; k++) put(g, BOX, '#5a3c20', [k * p.w / 4, 0.3, dz], [0.12, 0.6, 0.12]);
    }
  },
  // 뾰족한 나무 말뚝 울타리 (세로·가로)
  stakesV(g, p) { for (let y = p.y0; y <= p.y1; y++) stake(g, 0.5, y - p.y + 0.5); },
  stakesH(g, p) { for (let x = p.x0; x <= p.x1; x++) stake(g, x - p.x + 0.5, 0.5); },
  // 동굴 입구 (땅에 난 검은 구멍 + 바위 테두리)
  caveHole(g) { hole(g, '#0a0a10', '#6a6a70'); },
  deepHole(g) { hole(g, '#000000', '#2a3346', '#ff7a1a'); },
  abyssHole(g) { hole(g, '#020818', '#15171c', '#3a8aff'); },
  // 지하 동굴 수정 기둥
  crystal(g, p) {
    const s = p.s || 1;
    for (const [dx, dz, h, w] of [[0, 0, 2.6, 0.9], [0.5, 0.35, 1.6, 0.6], [-0.45, 0.3, 1.3, 0.5], [0.2, -0.5, 1.9, 0.6]]) {
      put(g, OCT, '#bff0ff', [dx * s, h * s / 2, dz * s], [w * s, h * s, w * s], { em: '#2a6a8a', rot: [0, p.rot + dx, (dx - dz) * 0.3] });
    }
    glowLight(g, '#8fe0ff', 0, 1.6 * s, 0, 2.5, 6);
  },
  // 용암 웅덩이 빛 (+ 위로 솟는 빛기둥)
  lavaGlow(g, p) {
    const l = glowLight(g, '#ff7a1a', 0, 0.8, 0, 3, p.r * 3 + 3);
    anim.push(t => { l.intensity = 2.6 + Math.sin(t * 3 + p.x) * 0.6; });
    if (p.pillar) {
      const c = put(g, CYL, '#ffb060', [0, 5, 0], [p.r * 1.2, 10, p.r * 1.2], { em: '#ff6a00', op: 0.22 });
      anim.push(t => { c.material.opacity = 0.16 + 0.08 * Math.sin(t * 2 + p.y); });
    }
  },
  // 검은 돌 아치
  arch(g) {
    for (const dx of [-2, 2]) put(g, BOX, '#1c1e24', [dx, 1.6, 0], [0.9, 3.2, 0.9]);
    put(g, BOX, '#22252c', [0, 3.4, 0], [5.4, 0.7, 1.0]);
    put(g, BOX, '#1c1e24', [0, 3.0, 0], [3.2, 0.3, 0.9]);
  },
  // 큰 모래색 돌 벽
  sandWall(g, p) {
    put(g, BOX, '#d4c094', [0, p.tall / 2, 0], [p.w, p.tall, p.h]);
    put(g, BOX, '#c6b182', [0, p.tall + 0.1, 0], [p.w + 0.2, 0.2, p.h + 0.2]);
  },
  // 메이플 월드: 붉은 문(도리이)
  torii(g) {
    for (const dz of [-2.5, 2.5]) put(g, CYL, '#c0281e', [0, 1.8, dz], [0.4, 3.6, 0.4]);
    put(g, BOX, '#c0281e', [0, 3.2, 0], [0.35, 0.3, 5.8]);
    put(g, BOX, '#1a1a1a', [0, 3.75, 0], [0.5, 0.25, 6.8]);
    put(g, BOX, '#c0281e', [0, 3.55, 0], [0.4, 0.2, 6.4]);
  },
  // 큰 종이 달린 종각
  bellTower(g) {
    for (const [dx, dz] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) put(g, BOX, '#5a3a22', [dx, 1.8, dz], [0.25, 3.6, 0.25]);
    put(g, CONE4, '#2a2e3a', [0, 4.3, 0], [4.4, 1.3, 4.4], { rot: [0, Math.PI / 4, 0] });
    put(g, BOX, '#5a3a22', [0, 3.55, 0], [2.8, 0.2, 2.8]);
    put(g, CYL, '#3a3f48', [0, 2.6, 0], [1.3, 1.4, 1.3]);
    put(g, CYL, '#2e3239', [0, 1.85, 0], [1.5, 0.15, 1.5]);
    put(g, BOX, '#3a3f48', [0, 3.35, 0], [0.2, 0.3, 0.2]);
  },
  // 석등 (불 켜짐)
  stoneLantern(g) {
    put(g, BOX, '#8a8c90', [0, 0.1, 0], [0.55, 0.2, 0.55]);
    put(g, BOX, '#9a9ca0', [0, 0.55, 0], [0.22, 0.7, 0.22]);
    put(g, BOX, '#8a8c90', [0, 0.95, 0], [0.5, 0.12, 0.5]);
    put(g, BOX, '#ffd87a', [0, 1.15, 0], [0.32, 0.3, 0.32], { em: '#c89020' });
    put(g, CONE4, '#7a7c80', [0, 1.5, 0], [0.75, 0.4, 0.75], { rot: [0, Math.PI / 4, 0] });
    glowLight(g, '#ffcf70', 0, 1.2, 0, 1.6, 5);
  },
  // 홍월단 숨겨진 공간: 푸른 불 석등
  blueLantern(g) {
    put(g, BOX, '#3a4a7a', [0, 0.1, 0], [0.55, 0.2, 0.55]);
    put(g, BOX, '#4a5a8a', [0, 0.55, 0], [0.22, 0.7, 0.22]);
    put(g, BOX, '#3a4a7a', [0, 0.95, 0], [0.5, 0.12, 0.5]);
    put(g, BOX, '#8ad0ff', [0, 1.15, 0], [0.32, 0.3, 0.32], { em: '#3a8aff' });
    put(g, CONE4, '#2a3a6a', [0, 1.5, 0], [0.75, 0.4, 0.75], { rot: [0, Math.PI / 4, 0] });
    glowLight(g, '#5aa8ff', 0, 1.2, 0, 2.2, 6);
  },
  // 홍월단 비석: 검은 돌판 + 보랏빛 반짝임
  tombstone(g) {
    put(g, BOX, '#2a2236', [0, 0.15, 0], [1.6, 0.3, 0.9]);
    put(g, BOX, '#1a1424', [0, 1.1, 0], [1.1, 1.7, 0.35]);
    put(g, BOX, '#c48aff', [0, 1.3, 0.19], [0.6, 0.05, 0.02], { em: '#9a5aff' });
    glowLight(g, '#b07aff', 0, 1.6, 0.6, 1.4, 5);
  },
  // 벚꽃의 낙인: 옛 수장의 기억 (분홍 빛 구슬)
  memoryOrb(g) {
    put(g, CYL, '#3a2a4a', [0, 0.1, 0], [1.4, 0.2, 1.4]);
    put(g, DODE, '#ff9ae0', [0, 1.2, 0], [0.6, 0.6, 0.6], { em: '#ff4ac0' });
    glowLight(g, '#ff6ad0', 0, 1.2, 0, 3, 8);
  },
  // 사무라이들의 성배 제단: 돌 받침 위 보랏빛 잔
  grailAltar(g) {
    put(g, BOX, '#cfc6e2', [0, 0.3, 0], [1.6, 0.6, 1.6]);
    put(g, BOX, '#e2daf2', [0, 0.75, 0], [1.1, 0.3, 1.1]);
    put(g, CYL, '#8a4ad8', [0, 1.0, 0], [0.18, 0.2, 0.18], { em: '#4a1a8a' });
    put(g, CYL, '#8a4ad8', [0, 1.2, 0], [0.06, 0.25, 0.06], { em: '#4a1a8a' });
    put(g, CYL, '#a85aff', [0, 1.5, 0], [0.5, 0.35, 0.5], { em: '#6a2ad8' });
    put(g, CYL, '#2a0a4a', [0, 1.68, 0], [0.42, 0.02, 0.42]);
    glowLight(g, '#c07aff', 0, 1.7, 0, 2, 6);
  },
  // 무사관: 여러 층 붉은 누각, 불 켜진 창
  pagoda(g, p) {
    const s = p.w;
    for (let i = 0; i < 4; i++) {
      const k = 1 - i * 0.18, y = i * 2.2;
      put(g, BOX, '#8a1e18', [0, y + 0.9, 0], [s * k * 0.8, 1.8, s * k * 0.8]);
      for (const dx of [-1, 1]) put(g, BOX, '#ffd070', [dx * s * k * 0.2, y + 1.0, s * k * 0.41], [0.5, 0.5, 0.05], { em: '#c08020' });
      put(g, CONE4, '#1e2230', [0, y + 2.0, 0], [s * k * 1.35, 0.7, s * k * 1.35], { rot: [0, Math.PI / 4, 0] });
    }
    put(g, CYL, '#c8a030', [0, 9.4, 0], [0.12, 1.4, 0.12]);
    glowLight(g, '#ffb050', 0, 2, s / 2 + 1, 2.5, 8);
  },
  // 선혈의 사무라이: 가운데 둥근 무대
  stage(g, p) {
    put(g, CYL, '#5a4030', [0, 0.06, 0], [p.r * 2, 0.12, p.r * 2]);
    put(g, CYL, '#3a2a20', [0, 0.07, 0], [p.r * 2 - 0.6, 0.13, p.r * 2 - 0.6]);
    put(g, TORUS, '#c0281e', [0, 0.16, 0], [p.r * 2 - 0.3, p.r * 2 - 0.3, 1], { rot: [Math.PI / 2, 0, 0] });
  },
  // 파라밤 빙하 나무 선착장
  pier(g, p) {
    const w = p.x1 - p.x0 + 1, d = p.y1 - p.y0 + 1;
    for (let y = 0; y <= d; y += 3) for (const x of [-w / 2, w / 2]) put(g, CYL, '#5a3c22', [x, 0.4, y - d / 2], [0.3, 1.2, 0.3]);
  },
  // 빙하의 일각지대 끝: 겨울성 성벽과 탑
  castleFront(g, p) {
    for (const dz of [-14, -5, 5, 14]) {
      put(g, BOX, '#5d6f86', [3.5, 3, dz], [3, 6, 3]);
      put(g, CONE4, '#2a4a7a', [3.5, 7, dz], [4, 2.4, 4], { rot: [0, Math.PI / 4, 0] });
    }
    put(g, BOX, '#4a5a70', [3.5, 4.6, 0], [2, 1.2, 6.5]);
  },
  // 겨울성 안 기둥
  pillar(g) {
    put(g, BOX, '#9aa4b2', [0, 0.15, 0], [1.1, 0.3, 1.1]);
    put(g, CYL6, '#aab4c2', [0, 2.6, 0], [0.75, 5.2, 0.75]);
    put(g, BOX, '#9aa4b2', [0, 5.2, 0], [1.1, 0.3, 1.1]);
  },
  // 겨울성 안쪽 벽의 둥근 장미창
  roseWindow(g) {
    const w = new THREE.Group(); w.position.set(-0.45, 4.2, 0); w.rotation.y = Math.PI / 2; g.add(w);
    put(w, CYL, '#bfe6ff', [0, 0, 0], [3.4, 0.1, 3.4], { em: '#4a8ac0', rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 8; i++) put(w, BOX, '#5a6676', [0, 0, 0.06], [0.12, 3.4, 0.05], { rot: [0, 0, i * Math.PI / 8] });
    put(w, TORUS, '#5a6676', [0, 0, 0.06], [3.4, 3.4, 1]);
    put(w, TORUS, '#5a6676', [0, 0, 0.06], [1.6, 1.6, 1]);
  },
  // ======================= 2세계 장식 =======================
  // 루나아크 회관: 흰 대리석 큰 건물 (기둥 줄 + 푸른 지붕 + 빛나는 창)
  hallFront(g, p) {
    p = { ...p, w: p.dw ?? p.w, h: p.dh ?? p.h };
    const D = p.h;
    put(g, BOX, '#e8e8f0', [-0.6, 3.5, 0], [p.w - 1.2, 7, D]);
    put(g, BOX, '#c8ccd8', [-0.6, 7.2, 0], [p.w - 0.8, 0.5, D + 0.6]);
    put(g, CONE4, '#3a5aa8', [-0.6, 8.8, 0], [p.w * 1.2, 2.8, D * 1.15], { rot: [0, Math.PI / 4, 0] });
    for (let z = -D / 2 + 1.5; z <= D / 2 - 1.5; z += 2.5) {
      put(g, CYL8, '#f4f4f8', [p.w / 2 - 0.4, 3.3, z], [0.7, 6.6, 0.7]);
      put(g, BOX, '#ffe2a0', [p.w / 2 - 1.15, 4.6, z + 1.25], [0.06, 1.4, 0.8], { em: '#a07a2a' });
    }
    put(g, BOX, '#d0d4e0', [p.w / 2 + 0.3, 0.15, 0], [1.4, 0.3, D * 0.5]);  // 계단
    put(g, BOX, '#2a3450', [p.w / 2 - 1.18, 1.6, 0], [0.08, 3.2, 2.4]);      // 큰 문
    glowLight(g, '#ffd890', p.w / 2 + 0.5, 3, 0, 3, 10);
  },
  // 안개로 막힌 길 (알 수 없음): 흰 안개 덩어리가 천천히 일렁임
  fogWall(g, p) {
    const n = p.h || 6, puffs = [];
    for (let k = 0; k < n * 3; k++) {
      const z = -n / 2 + (k % n) + 0.5, y = 0.6 + Math.floor(k / n) * 1.3;
      puffs.push(put(g, SPH, '#e8eef8', [0.3 + (k % 3) * 0.4, y, z], [2.2, 1.8, 2.2], { em: '#8a9ab0', op: 0.55 }));
    }
    anim.push(t => puffs.forEach((o, i) => { o.position.x = 0.3 + Math.sin(t * 0.6 + i) * 0.4; o.material.opacity = 0.45 + 0.15 * Math.sin(t * 0.8 + i * 1.7); }));
  },
  // 단단한 바닥 옆 봉인 바위 (알 수 없는 바닥을 부수면 사라짐)
  sealRock(g) {
    for (let k = 0; k < 5; k++) put(g, DODE, '#2a2236', [0, 0.8 + (k % 2) * 0.9, -1.6 + k * 0.8], [1.4, 1.8, 1.2]);
    put(g, BOX, '#b08aff', [0.5, 1.2, 0], [0.05, 1.6, 3.2], { em: '#7a4aff' });
  },
  // 호수 속 소용돌이 (아틀란티스로 내려가는 곳)
  whirlpool(g) {
    const rings = [];
    for (let k = 0; k < 4; k++) rings.push(put(g, TORUS, '#bfe8ff', [0, 0.12 + k * 0.02, 0], [3.6 - k * 0.8, 3.6 - k * 0.8, 1], { em: '#4a9ad8', rot: [Math.PI / 2, 0, 0] }));
    anim.push(t => rings.forEach((r, i) => { r.rotation.z = t * (1 + i * 0.6); }));
    glowLight(g, '#6ac8ff', 0, 0.8, 0, 1.5, 6);
  },
  // 산호 (아틀란티스)
  coral(g, p) {
    const s = p.s || 1, c = p.color || '#ff6a8a';
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + (p.rot || 0), h = (1 + (k % 3) * 0.5) * s;
      put(g, CYL6, c, [Math.cos(a) * 0.3 * s, h / 2, Math.sin(a) * 0.3 * s], [0.18 * s, h, 0.18 * s], { rot: [Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4], em: k === 0 ? c : undefined });
    }
    put(g, ICO, c, [0, 0.3 * s, 0], [0.8 * s, 0.5 * s, 0.8 * s]);
  },
  // 수정 덩어리 (광산·망각화)
  crystalCluster(g, p) {
    const s = p.s || 1, c = p.color || '#4aa8ff';
    for (let k = 0; k < 5; k++) {
      const a = k * 1.25 + (p.rot || 0), h = (1.2 + (k % 3) * 0.7) * s;
      put(g, OCT, c, [Math.cos(a) * 0.4 * s, h * 0.45, Math.sin(a) * 0.4 * s], [0.45 * s, h, 0.45 * s], { em: c, rot: [Math.sin(a) * 0.3, a, Math.cos(a) * 0.3] });
    }
    put(g, DODE, '#2a2e3a', [0, 0.25, 0], [1.2 * s, 0.5, 1.2 * s]);
    glowLight(g, c, 0, 1.2 * s, 0, 1.2, 5);
  },
  // 벽에 난 굴 입구 (검은 바위 테)
  caveMouth(g) {
    put(g, BOX, '#0a080c', [0.3, 1.6, 0], [0.4, 3.2, 4.2]);
    for (const dz of [-2.6, 2.6]) put(g, DODE, '#24202a', [0, 1.8, dz], [1.6, 3.6, 1.4]);
    put(g, DODE, '#2a2430', [0, 3.6, 0], [1.6, 1.2, 6.4]);
  },
  // 단단한 바닥 (망각화로 가는 곳): 금 간 두꺼운 돌판, 틈에서 희미한 빛
  hardFloor(g, p) {
    put(g, BOX, '#5a5a66', [0, 0.06, 0], [p.w - 0.4, 0.14, p.h - 0.4]);
    for (const [x, z, a, l] of [[-1, 0, 0.4, 3], [1.2, -0.8, -0.7, 2.4], [0.2, 1.2, 1.2, 2], [-2, -1.4, -0.2, 1.6]])
      put(g, BOX, '#c8b0ff', [x, 0.14, z], [l, 0.02, 0.06], { em: '#7a5aff', rot: [0, a, 0] });
    const l = glowLight(g, '#a08aff', 0, 0.5, 0, 1.2, 4);
    anim.push(t => { l.intensity = 1 + 0.4 * Math.sin(t * 1.3); });
  },
  // 감시요새 망루: 얼음 낀 돌 탑, 꼭대기 톱니 담과 푸른 불빛
  fortTower(g) {
    put(g, CYL8, '#8a96a8', [0, 3.5, 0], [2.2, 7, 2.2]);
    put(g, CYL8, '#9aa6b8', [0, 7.2, 0], [2.7, 0.5, 2.7]);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; put(g, BOX, '#9aa6b8', [Math.cos(a) * 1.15, 7.75, Math.sin(a) * 1.15], [0.45, 0.6, 0.45]); }
    put(g, CYL8, '#d8f0ff', [0, 1.2, 0], [2.3, 0.3, 2.3], { em: '#4a7a9a' });
    put(g, BOX, '#bff0ff', [0, 7.9, 0], [0.4, 0.6, 0.4], { em: '#4ab8ff' });
    glowLight(g, '#8ad0ff', 0, 8.2, 0, 3, 12);
  },
  // 흰 대리석 기둥
  lunaColumn(g) {
    put(g, BOX, '#d8dae4', [0, 0.2, 0], [1.0, 0.4, 1.0]);
    put(g, CYL8, '#f0f0f6', [0, 2.4, 0], [0.62, 4.2, 0.62]);
    put(g, BOX, '#d8dae4', [0, 4.6, 0], [1.0, 0.3, 1.0]);
    put(g, OCT, '#bfe0ff', [0, 5.2, 0], [0.4, 0.6, 0.4], { em: '#3a7ac0' });
  },
  // 달빛 가로등 (gold: 성 안 금빛 등)
  moonLamp(g, p) {
    const c = p.gold ? '#c8a040' : '#5a6a8a';
    put(g, BOX, c, [0, 0.12, 0], [0.5, 0.24, 0.5]);
    put(g, CYL8, c, [0, 1.5, 0], [0.16, 2.8, 0.16]);
    put(g, BOX, c, [0, 2.95, 0], [0.7, 0.1, 0.1]);
    put(g, SPH, p.gold ? '#ffe2a0' : '#d8e8ff', [0, 3.0, 0], [0.55, 0.5, 0.55], { em: p.gold ? '#c08a20' : '#6a8ad0' });
    glowLight(g, p.gold ? '#ffd890' : '#c0d4ff', 0, 3, 0, 1.8, 6);
  },
  // 루나아크 광장 달 조각상 (받침 + 초승달 + 빛)
  moonStatue(g) {
    put(g, CYL8, '#c8ccd8', [0, 0.4, 0], [4, 0.8, 4]);
    put(g, CYL8, '#dadde6', [0, 1.3, 0], [2.4, 1.0, 2.4]);
    const m = new THREE.Group(); m.position.set(0, 4.2, 0); g.add(m);
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + i * 0.3;
      put(m, BOX, '#fff6d0', [Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0], [0.5, 0.5, 0.4], { em: '#c8a040', rot: [0, 0, a] });
    }
    put(g, CYL8, '#dadde6', [0, 2.6, 0], [0.4, 1.8, 0.4]);
    glowLight(g, '#fff0c0', 0, 4.2, 0, 3, 10);
    anim.push(t => { m.rotation.y = Math.sin(t * 0.5) * 0.6; });
  },
  // 큰 버섯 (glow: 빛나는 갓)
  giantShroom(g, p) {
    const s = p.s || 1, cap = p.cap || '#c86a8a';
    put(g, CYL8, '#e8e0d0', [0, 1.4 * s, 0], [0.9 * s, 2.8 * s, 0.9 * s], { rot: [0, p.rot || 0, 0.06] });
    put(g, SPH, cap, [0, 2.7 * s, 0], [4 * s, 2.2 * s, 4 * s], p.glow ? { em: cap } : {});
    put(g, CYL, '#f4ead8', [0, 2.72 * s, 0], [3.6 * s, 0.1, 3.6 * s]);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + (p.rot || 0); put(g, SPH, '#fff6ee', [Math.cos(a) * 1.1 * s, 3.3 * s + (k % 2) * 0.3 * s, Math.sin(a) * 1.1 * s], [0.5 * s, 0.3 * s, 0.5 * s]); }
    if (p.glow) {
      const l = glowLight(g, cap, 0, 2.2 * s, 0, 2.2, 7 * s);
      const ph = Math.random() * 6;
      anim.push(t => { l.intensity = 1.8 + Math.sin(t * 1.5 + ph) * 0.6; });
    }
  },
  // 대악지 돌다리 (난간 + 기둥)
  stoneBridge(g, p) {
    for (const dz of [-p.h / 2 + 0.15, p.h / 2 - 0.15]) {
      put(g, BOX, '#4a4652', [0, 0.5, dz], [p.w, 0.5, 0.3]);
      for (let k = 0; k <= 4; k++) put(g, BOX, '#3a3642', [-p.w / 2 + k * p.w / 4, 0.75, dz], [0.5, 1.0, 0.5]);
    }
    put(g, BOX, '#38343e', [0, -0.6, 0], [p.w - 4, 1.0, p.h]);
  },
  // 북쪽 절벽에서 떨어지는 폭포 + 물안개
  waterfall(g, p) {
    const w = p.w, H = 14;
    const fall = put(g, BOX, '#a8dcff', [0, H / 2, -0.3], [w, H, 0.4], { em: '#2a6a9a', op: 0.85 });
    const lines = [];
    for (let i = 0; i < w * 2; i++) lines.push(put(g, BOX, '#ffffff', [-w / 2 + 0.25 + i * 0.5, H / 2, -0.05], [0.06, H, 0.02], { em: '#8ab0d0', op: 0.7 }));
    const foam = put(g, BOX, '#ffffff', [0, 0.25, 0.6], [w + 1, 0.3, 1.6], { em: '#6a8aa0', op: 0.8 });
    anim.push(t => {
      fall.material.emissiveIntensity = 0.8 + 0.2 * Math.sin(t * 6);
      lines.forEach((l, i) => { l.position.y = H / 2 - ((t * 4 + i * 1.7) % 3); });
      foam.scale.y = 0.3 + 0.1 * Math.sin(t * 8);
    });
  },
  // 검보라 뾰족 바위 + 보라 금
  darkSpire(g, p) {
    const s = p.s || 1;
    put(g, CONE7, '#1c1820', [0, 3 * s, 0], [2.4 * s, 6 * s, 2.4 * s]);
    put(g, CONE7, '#26202c', [1.0 * s, 1.6 * s, 0.5 * s], [1.4 * s, 3.2 * s, 1.4 * s], { rot: [0, 1, 0.15] });
    put(g, BOX, '#a04aff', [0, 2 * s, 0.85 * s], [0.08, 2.4 * s, 0.08], { em: '#7a20ff' });
  },
  // 검은 화로 (blue: 푸른 불)
  darkBrazier(g, p) {
    const c = p.blue ? '#6ab0ff' : '#b05aff';
    put(g, BOX, '#1a1820', [0, 0.5, 0], [0.5, 1.0, 0.5]);
    put(g, CYL8, '#24222a', [0, 1.1, 0], [1.0, 0.35, 1.0]);
    const fire = put(g, CONE7, c, [0, 1.6, 0], [0.6, 0.9, 0.6], { em: c });
    const l = glowLight(g, c, 0, 1.8, 0, 2.5, 8);
    const ph = Math.random() * 6;
    anim.push(t => { fire.scale.y = 0.8 + 0.2 * Math.sin(t * 11 + ph); l.intensity = 2.2 + 0.5 * Math.sin(t * 13 + ph); });
  },
  // 폐허 기둥 (이끼 낀 회색 돌)
  ruinColumn(g, p) {
    const t = p.broken ? (p.tall || 6) * 0.45 : (p.tall || 6);
    put(g, BOX, '#5a5650', [0, 0.25, 0], [1.9, 0.5, 1.9]);
    put(g, CYL8, '#6a6660', [0, 0.5 + t / 2, 0], [1.2, t, 1.2]);
    put(g, BOX, '#3e5a36', [0.3, 0.8, 0.5], [0.5, 1.2, 0.4]);
    if (p.broken) put(g, CYL8, '#625e58', [1.5, 0.6, 1.1], [1.1, 2.2, 1.1], { rot: [Math.PI / 2, 0, 0.7] });
    else put(g, BOX, '#5a5650', [0, 0.5 + t + 0.25, 0], [1.8, 0.5, 1.8]);
  },
  // 루나캐슬 금빛 기둥
  royalPillar(g) {
    put(g, BOX, '#c8a040', [0, 0.2, 0], [1.2, 0.4, 1.2]);
    put(g, CYL8, '#ece4d4', [0, 3.2, 0], [0.8, 5.8, 0.8]);
    put(g, CYL8, '#c8a040', [0, 1.0, 0], [0.86, 0.15, 0.86]);
    put(g, CYL8, '#c8a040', [0, 5.4, 0], [0.86, 0.15, 0.86]);
    put(g, BOX, '#c8a040', [0, 6.2, 0], [1.2, 0.4, 1.2]);
  },
  // 왕좌
  throne(g) {
    put(g, BOX, '#5a2a6a', [0, 0.2, 0], [3, 0.4, 4]);
    put(g, BOX, '#c8a040', [0, 0.9, 0], [1.6, 1.0, 1.8]);
    put(g, BOX, '#7a2a3a', [0, 1.45, 0], [1.4, 0.15, 1.6]);
    put(g, BOX, '#c8a040', [0.75, 2.6, 0], [0.3, 3.4, 1.8]);
    put(g, CONE4, '#ffd24a', [0.75, 4.6, 0], [0.5, 0.7, 0.5], { em: '#a07a10' });
    for (const dz of [-0.85, 0.85]) put(g, BOX, '#c8a040', [0, 1.7, dz], [1.6, 0.5, 0.2]);
    glowLight(g, '#ffd890', -1, 3, 0, 2.5, 8);
  },
  // 파라다이스 「무」의 달빛 회관: 붉은 기둥과 여러 겹 지붕, 등불
  moonHall(g, p) {
    const W = p.w, D = p.h;
    put(g, BOX, '#5a4a40', [0, 0.3, 0], [W, 0.6, D]);
    for (let z = -D / 2 + 1; z <= D / 2 - 1; z += 3) for (const x of [-W / 2 + 0.8, W / 2 - 0.8]) put(g, CYL8, '#a02a24', [x, 2.6, z], [0.45, 4.2, 0.45]);
    put(g, BOX, '#2a1a1a', [-0.5, 2.6, 0], [W - 2.4, 4.0, D - 1.6]);
    for (let z = -D / 2 + 2; z <= D / 2 - 2; z += 3) put(g, BOX, '#ffd890', [W / 2 - 1.7, 2.6, z], [0.06, 1.2, 1.0], { em: '#c08a30' });
    put(g, CONE4, '#1e2236', [0, 5.6, 0], [W * 1.5, 1.8, D * 1.15], { rot: [0, Math.PI / 4, 0] });
    put(g, CONE4, '#1e2236', [0, 7.4, 0], [W * 1.0, 1.4, D * 0.75], { rot: [0, Math.PI / 4, 0] });
    put(g, CYL8, '#ffe8b0', [0, 9.2, 0], [1.2, 1.2, 1.2], { em: '#d0b060' });   // 지붕 위 달
    glowLight(g, '#ffd890', W / 2 + 1, 2.5, 0, 3, 10);
  },
  // 스폰 설정 텐트 / 둥근 판
  spawnTent(g) {
    put(g, CONE4, '#4a6a4a', [0, 1.0, -1.0], [2.6, 2.0, 2.0], { rot: [0, Math.PI / 4, 0] });
    put(g, BOX, '#2a2a2a', [0, 0.45, -0.25], [0.7, 0.9, 0.05]);
    spawnDisc(g);
  },
  spawnDisc(g) { spawnDisc(g); },
};

function stake(g, x, z) {
  put(g, BOX, '#6a4a2a', [x, 0.7, z], [0.28, 1.4, 0.28]);
  put(g, CONE4, '#7a5530', [x, 1.65, z], [0.36, 0.5, 0.36]);
}
function hole(g, inside, rim, glow) {
  put(g, CYL, inside, [0, 0.02, 0], [2.0, 0.05, 2.0]);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    put(g, BOX, rim, [Math.cos(a) * 1.25, 0.2, Math.sin(a) * 1.25], [0.6, 0.4 + (i % 3) * 0.15, 0.5], { rot: [0, -a, 0] });
  }
  if (glow) {
    const l = glowLight(g, glow, 0, 0.3, 0, 3, 5);
    anim.push(t => { l.intensity = 2.5 + Math.sin(t * 2.5) * 0.8; });
  }
}
function spawnDisc(g) {
  put(g, CYL, '#2a2e3a', [0, 0.05, 0.6], [1.8, 0.1, 1.8]);
  const ring = put(g, TORUS, '#9fffb0', [0, 0.12, 0.6], [1.6, 1.6, 1], { em: '#3a9a5a', rot: [Math.PI / 2, 0, 0] });
  anim.push(t => { ring.material.emissiveIntensity = 0.6 + 0.4 * Math.sin(t * 3); });
}

const flagProps = [];
export function buildProps(m, world) {
  anim = []; LIGHTS.length = 0; flagProps.length = 0;
  for (const p of m.props) {
    const f = B[p.type]; if (!f) continue;
    pending = [];
    const g = new THREE.Group();
    let x = p.x ?? 0, y = p.y ?? 0;
    if (p.type === 'stakesV') { x = p.x; y = p.y0; p.y = p.y0; }
    if (p.type === 'stakesH') { x = p.x0; y = p.y; p.x = p.x0; }
    if (p.type === 'pier') { x = (p.x0 + p.x1 + 1) / 2; y = (p.y0 + p.y1 + 1) / 2; }
    // 땅 높이: 장식 가운데 둘레에서 가장 낮은 땅 (절벽 위로 뜨지 않게)
    let h = m.floorAt(x, y);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const t = m.get(Math.floor(x + dx), Math.floor(y + dy)); if (t !== 1) h = Math.min(h, m.floorAt(x + dx, y + dy)); }
    g.position.set(x, h, y);
    if (p.flip && (p.type === 'castleFront' || p.type === 'roseWindow')) g.rotation.y = Math.PI;
    if (p.ry) g.rotation.y = p.ry;
    if (p.flag) { g.userData.flag = p.flag; flagProps.push(g); }   // 열리면 사라지는 것 (안개·봉인)
    f(g, p);
    world.add(g);
    g.updateMatrixWorld(true);
    for (const l of pending) { const v = l.local.clone(); l.g.localToWorld(v); l.x = v.x; l.y = v.y; l.z = v.z; l.g = null; LIGHTS.push(l); }
  }
}
export function updateProps(t, flags) {
  for (const f of anim) f(t);
  if (flags) for (const g of flagProps) g.visible = !flags[g.userData.flag];
}
