// 3D 화면: 장면, 카메라, 조명, 맵 블록, 캐릭터·효과 맞추기
import * as THREE from 'three';
import { G } from './state.js';
import { T, AREAS } from './maps.js';
import { COMBAT } from './data.js';
import { TH, themeAt } from './floortex.js';
import { buildTerrain, updateTerrain } from './terrain.js';
import { LIGHTS } from './props.js';
import { makePlayer, setPlayerEquip, makeViewModel, setViewEquip, makeNpc, makeMonster, poseMonster } from './models.js';
import { updateSword } from './swords.js';
import { BLOB, TRUNK, DECOR_PARTS, blockKind, wallTreeKind, buildDecor, updateDecor } from './decor.js';
import { GFX, buildSky, updateSky, setupPost, resizePost, updateGrass } from './gfx.js';
import { NET } from './net.js';

// 시점: false = 3인칭 자유 회전, true = 1인칭 (나중에 바꾸기 버튼용으로 남겨 둠)
export const FIRST_PERSON = false;

export const V = { renderer: null, scene: null, camera: null, camDist: 6.5, curDist: 6.5 };

let world, ents, fx, sun, hemi, plight, target, raycaster, groundPlane;
const BOX = new THREE.BoxGeometry(1, 1, 1);

// 사냥터마다 빛
const LIGHT = {
  village: { bg: '#9fd0f0', sky: '#ffffff', ground: '#6a8a4a', hemi: 1.5, sun: '#fff4d6', sunI: 2.2, lamp: 0 },
  grass:   { bg: '#7fa8c8', sky: '#e8f0ff', ground: '#3a5a2a', hemi: 1.3, sun: '#fff0d6', sunI: 1.9, lamp: 0 },  // 고블린 마을: 약간 흐림
  camp:    { bg: '#7fa8c8', sky: '#e8f0ff', ground: '#3a5a2a', hemi: 1.3, sun: '#fff0d6', sunI: 1.9, lamp: 0 },
  cave:    { bg: '#070b16', sky: '#7f9ad0', ground: '#151b2a', hemi: 0.9, sun: '#a8c0f0', sunI: 0.7, lamp: 5 },  // 지하 동굴: 남색
  desert:  { bg: '#e8f2fa', sky: '#ffffff', ground: '#d8c49a', hemi: 1.8, sun: '#fffaf0', sunI: 2.6, lamp: 0 },  // 고대 사막: 아주 밝음
  lava:    { bg: '#0b0d12', sky: '#8a96b0', ground: '#3a1a0a', hemi: 0.8, sun: '#ffb07a', sunI: 0.8, lamp: 4 },  // 심층 용암 호수
  dojo:    { bg: '#0e1424', sky: '#7d92c8', ground: '#2a2030', hemi: 0.9, sun: '#c8d4ff', sunI: 0.9, lamp: 4 },  // 무사관 (밤)
  maple:   { bg: '#101a30', sky: '#8aa4e0', ground: '#1e2a30', hemi: 1.0, sun: '#c8d8ff', sunI: 1.0, lamp: 3 },  // 메이플 월드 (밤)
  glacier: { bg: '#dcecf8', sky: '#ffffff', ground: '#b8d0e6', hemi: 1.8, sun: '#ffffff', sunI: 2.3, lamp: 0 },  // 파라밤 빙하: 아주 밝음
  castle:  { bg: '#aac4dc', sky: '#e8f2ff', ground: '#7d8ea4', hemi: 1.5, sun: '#e8f0ff', sunI: 1.6, lamp: 2 },  // 겨울성 안
  winter:  { bg: '#d8e6f2', sky: '#e8f4ff', ground: '#8aa0b8', hemi: 1.6, sun: '#e8f0ff', sunI: 2.0, lamp: 0 },
  thorn:   { bg: '#04113a', sky: '#5aa0ff', ground: '#06123a', hemi: 0.9, sun: '#6ab0ff', sunI: 0.8, lamp: 5 },  // 나락화: 파란 허공
  // ---- 2세계 ----
  lunahall: { bg: '#1e3050', sky: '#c0d4ff', ground: '#2e3e4e', hemi: 1.3, sun: '#d0dcff', sunI: 1.3, lamp: 3 }, // 달밤
  luna:     { bg: '#8ab4e0', sky: '#f4f8ff', ground: '#5a7a5a', hemi: 1.5, sun: '#fff8ec', sunI: 2.1, lamp: 0 },  // 맑은 낮
  darkland: { bg: '#2a2236', sky: '#b8a8e0', ground: '#2a2232', hemi: 1.25, sun: '#d8c8ff', sunI: 1.4, lamp: 4 }, // 흐린 보랏빛
  mushroom: { bg: '#0e1830', sky: '#8aa8f0', ground: '#1a2a3a', hemi: 1.15, sun: '#a8c4ff', sunI: 1.0, lamp: 6 }, // 깜깜한 밤 숲
  ruins:    { bg: '#34363c', sky: '#c0c8d0', ground: '#4a463e', hemi: 1.3, sun: '#e8e4d8', sunI: 1.35, lamp: 4 },
  royal:    { bg: '#2a2038', sky: '#f0e0ff', ground: '#4a3a5a', hemi: 1.3, sun: '#ffe8c8', sunI: 1.4, lamp: 4 },  // 성 안
  hongwol:  { bg: '#9a7ad0', sky: '#e8d8ff', ground: '#5a3a8a', hemi: 1.15, sun: '#f4e6ff', sunI: 0.8, lamp: 3 }, // 홍월단: 보랏빛 안개 폐허
  paradise: { bg: '#141a34', sky: '#c8b8ff', ground: '#1e2a2a', hemi: 1.05, sun: '#e8e0ff', sunI: 1.2, lamp: 4 }, // 달밤 벚꽃
  sea:      { bg: '#0a2a44', sky: '#8ad0ff', ground: '#0e3040', hemi: 1.1, sun: '#a8e0ff', sunI: 1.0, lamp: 5 },  // 바다 밑
  mine:     { bg: '#14161e', sky: '#9ab0d0', ground: '#2a2a30', hemi: 1.0, sun: '#c8d8ff', sunI: 0.9, lamp: 5 },
  oblivion: { bg: '#0c0814', sky: '#a08ad0', ground: '#1a1226', hemi: 0.9, sun: '#c8a8ff', sunI: 0.8, lamp: 6 },  // 망각화
};

const FOG = { cave: [10, 38], lava: [12, 42], thorn: [12, 44], mushroom: [12, 46], darkland: [16, 56], ruins: [12, 44], sea: [10, 40], mine: [12, 44], oblivion: [10, 38], hongwol: [16, 62] };
let pool = [];   // 가까운 불빛 몇 개만 진짜 빛으로 (빛 개수가 늘 같아야 화면이 안 멈춤)
export function init3d(canvas) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  V.renderer = r;
  V.scene = new THREE.Scene();
  V.camera = new THREE.PerspectiveCamera(FIRST_PERSON ? 70 : 55, 1, 0.05, 160);
  world = new THREE.Group(); ents = new THREE.Group(); fx = new THREE.Group();
  V.scene.add(world, ents, fx);

  hemi = new THREE.HemisphereLight('#ffffff', '#555555', 1.4);
  V.scene.add(hemi);
  sun = new THREE.DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 60;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  target = new THREE.Object3D();
  V.scene.add(sun, target);
  sun.target = target;
  plight = new THREE.PointLight('#ffd9a0', 0, 11, 1);
  V.scene.add(plight);
  for (let i = 0; i < 6; i++) { const l = new THREE.PointLight('#ffffff', 0, 8, 1.6); V.scene.add(l); pool.push(l); }
  V.scene.fog = new THREE.Fog('#9fd0f0', 20, 60);
  V.scene.background = new THREE.Color('#9fd0f0');
  V.sky = buildSky(V.scene);

  raycaster = new THREE.Raycaster();
  groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  resize3d();
  setupPost(r, V.scene, V.camera);
  resize3d();
}

export function resize3d() {
  if (!V.renderer) return;
  V.renderer.setSize(innerWidth, innerHeight, false);
  V.camera.aspect = innerWidth / innerHeight;
  V.camera.updateProjectionMatrix();
  resizePost(innerWidth, innerHeight, Math.min(2, window.devicePixelRatio || 1));
}

// 마우스가 가리키는 바닥 위치 (칸 단위)
export function screenToGround(sx, sy) {
  const ndc = new THREE.Vector2((sx / innerWidth) * 2 - 1, -(sy / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, V.camera);
  const hit = new THREE.Vector3();
  groundPlane.constant = -(G.player.hv || 0);
  if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
  return { x: hit.x, y: hit.z };
}

// 3D 위치 → 화면 위치
const _v = new THREE.Vector3();
export function toScreen(x, h, y) {
  const base = G.map && G.map.groundAt ? G.map.groundAt(x, y) : 0;
  _v.set(x, h + base, y).project(V.camera);
  if (_v.z > 1) return null;
  return { x: (_v.x + 1) / 2 * innerWidth, y: (1 - _v.y) / 2 * innerHeight };
}

// ============================================================
//  맵 만들기
// ============================================================
function clearGroup(g) {
  g.traverse(o => {
    if (o.isMesh || o.isInstancedMesh || o.isPoints) {
      if (o.geometry && o.geometry !== BOX && !o.geometry.userData.shared) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) { if (m.map) m.map.dispose(); m.dispose(); }
    }
  });
  g.clear();
}

const lam = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// 장애물 모양: 여러 조각 [모양, 색, 위치, 크기, 빛]
const CONE = new THREE.ConeGeometry(0.5, 1, 7); CONE.userData.shared = true;
const ROCK = new THREE.DodecahedronGeometry(0.5, 0); ROCK.userData.shared = true;
const PARTS = {
  tree: [
    [TRUNK, '#6b4a2a', [0, 0.42, 0], [0.24, 0.84, 0.24]],
    [BLOB, '#2c7330', [0, 1.15, 0], [1.15, 0.92, 1.15]],
    [BLOB, '#3a8a36', [0.24, 1.45, 0.12], [0.78, 0.7, 0.78]],
    [BLOB, '#4fa042', [-0.2, 1.68, -0.15], [0.6, 0.54, 0.6]],
  ],
  rock: [[ROCK, '#7a736d', [0, 0.3, 0], [0.95, 0.7, 0.9]]],
  cactus: [
    [BOX, '#3f8a3a', [0, 0.5, 0], [0.26, 1.0, 0.26]],
    [BOX, '#3f8a3a', [-0.22, 0.55, 0], [0.16, 0.4, 0.16]],
    [BOX, '#3f8a3a', [0.22, 0.72, 0], [0.16, 0.36, 0.16]],
  ],
  lavapool: [
    [BOX, '#e0501a', [0, 0.03, 0], [0.98, 0.06, 0.98], '#c03a0a'],
    [BOX, '#ffd84a', [0, 0.05, 0], [0.5, 0.06, 0.5], '#ff9a2a'],
  ],
  pillar: [
    [BOX, '#5a3a22', [0, 0.8, 0], [0.6, 1.6, 0.6]],
    [BOX, '#c9a43a', [0, 1.62, 0], [0.7, 0.08, 0.7]],
    [BOX, '#3a2414', [0, 0.05, 0], [0.72, 0.1, 0.72]],
  ],
  pine: [
    [BOX, '#5a3a22', [0, 0.2, 0], [0.16, 0.4, 0.16]],
    [CONE, '#2f5a3a', [0, 0.95, 0], [1.0, 1.2, 1.0]],
    [CONE, '#3a6a46', [0, 1.55, 0], [0.7, 0.9, 0.7]],
    [CONE, '#ffffff', [0, 1.95, 0], [0.32, 0.3, 0.32]],
  ],
  ice: [[BOX, '#aee0ff', [0, 0.5, 0], [0.85, 1.0, 0.85], '#1a3a5a']],
  spike: [
    [CONE, '#5a4a66', [-0.2, 0.35, 0.1], [0.24, 0.7, 0.24]],
    [CONE, '#6a5a78', [0.15, 0.5, -0.1], [0.26, 1.0, 0.26]],
    [CONE, '#5a4a66', [0.1, 0.3, 0.25], [0.2, 0.6, 0.2]],
    [BOX, '#a88ac0', [0.15, 0.95, -0.1], [0.05, 0.12, 0.05], '#6a3a9a'],
  ],
};

Object.assign(PARTS, DECOR_PARTS);

function addInstanced(kind, spots) {
  if (!spots.length) return;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [geo, color, pos, scl, emis, tag] of PARTS[kind]) {
    const mat = lam(color, emis ? { emissive: new THREE.Color(emis) } : {});
    if (geo.userData.flat) mat.flatShading = true;
    const im = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach((s, i) => {
      e.set(0, s.rot, 0); q.setFromEuler(e);
      const p = new THREE.Vector3(...pos).multiplyScalar(s.scale).applyQuaternion(q).add(new THREE.Vector3(s.x, s.h || 0, s.y));
      m4.compose(p, q, new THREE.Vector3(scl[0] * s.scale, scl[1] * s.scale, scl[2] * s.scale));
      im.setMatrixAt(i, m4);
    });
    if (tag === 'flicker') mat.userData.flicker = true;
    im.castShadow = kind !== 'lavapool' && kind !== 'campfire';
    im.receiveShadow = true;
    world.add(im);
  }
}

let gateMeshes = [];
let playerModel = null;
const npcModels = [];
export function buildArea(m) {
  clearGroup(world); clearGroup(ents); clearGroup(fx);
  monModels.clear(); fxMeshes.clear(); projMeshes.clear(); npcModels.length = 0;
  gateMeshes = []; playerModel = null; curTheme = null; V.lastX = null;

  // 땅·절벽·천장·바다
  buildTerrain(m, world);

  // 절벽 꼭대기 장식과 장애물
  const walls = [], wallTrees = {}, blocks = {};
  const W = m.w;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, t = m.tiles[i], v = m.vari[i];
    if (t === T.WALL) {
      if (m.houseTile.has(i) || m.wd[i] > 2) continue;
      const th = themeAt(m, x, y);
      const top = m.top[i], h0 = m.hgt[i];
      if (m.wd[i] === 1) walls.push({ x, y, v, th, top, h0, roof: !isNaN(m.roofB[m.w * y + x]) || AREAS[m.zoneAt(x, y)]?.under });
      // 절벽 꼭대기 숲: 가장자리에서 한두 칸 들어간 곳에 띄엄띄엄 큰 나무
      const leafy = wallTreeKind(m, x, y, v);
      if (leafy && m.wd[i] >= 2 && v % 5 === 0) (wallTrees[leafy] ||= []).push({ x: x + 0.5, y: y + 0.5, h: m.groundAt(x + 0.5, y + 0.5) - 0.2, rot: v * 0.1, scale: 2.2 + (v % 7) * 0.15 });
    } else if (t === T.BLOCK) {
      if (m.hide.has(i)) continue;   // 큰 장식이 대신 그려짐
      if (m.fountain && x >= m.fountain.x0 && x <= m.fountain.x1 && y >= m.fountain.y0 && y <= m.fountain.y1) continue;
      if (m.lake && x >= m.lake.x0 && x <= m.lake.x1 && y >= m.lake.y0 && y <= m.lake.y1) continue;
      const kind = blockKind(m, x, y, v);
      (blocks[kind] ||= []).push({ x: x + 0.5, y: y + 0.5, h: m.hgt[i], rot: (v / 255) * Math.PI * 2, scale: 0.85 + (v % 5) * 0.07 });
    }
  }
  for (const k in wallTrees) addInstanced(k, wallTrees[k]);
  buildDecor(m, world, walls);
  for (const k in blocks) addInstanced(k, blocks[k]);

  for (const h of m.houses) { const g = makeHouse(h); g.position.y = m.floorAt(h.x0, h.y0); world.add(g); }
  if (m.fountain) { const g = makeFountain(m.fountain); g.position.y = m.floorAt(m.fountain.x0, m.fountain.y0); world.add(g); }

  // 관문 쇠창살
  for (const g of m.gates) {
    if (g.bars === false) continue; // 안개·봉인 바위는 장식이 대신 막음
    if (g.black) { // 수장의 궁전 검은 벽: 늘 서 있음 (돌진할 때만 지나감)
      const mat = lam(g.color || '#0a0a10');
      for (const [x, y] of g.tiles) { const b = new THREE.Mesh(BOX, mat); b.scale.set(1, 2.6, 0.5); b.position.set(x + 0.5, m.floorAt(x, y) + 1.3, y + 0.5); world.add(b); }
      continue;
    }
    const grp = new THREE.Group();
    const mat = lam('#8a95a8');
    for (const [x, y] of g.tiles) {
      const b0 = m.floorAt(x, y);
      for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(BOX, mat); b.scale.set(0.12, 2, 0.12); b.position.set(x + 0.5, b0 + 1, y + 0.15 + i * 0.23); b.castShadow = true; grp.add(b); }
      for (const hy of [0.5, 1.5]) { const b = new THREE.Mesh(BOX, mat); b.scale.set(0.1, 0.1, 1); b.position.set(x + 0.5, b0 + hy, y + 0.5); grp.add(b); }
    }
    grp.userData.flag = g.flag;
    world.add(grp);
    gateMeshes.push(grp);
  }

  for (const n of m.npcs) {
    const M = makeNpc(n);
    M.need = n.need;
    M.root.position.set(n.x, m.floorAt(n.x, n.y), n.y);
    M.root.rotation.y = -Math.PI / 2; // 아래(카메라) 쪽 보기
    ents.add(M.root);
    npcModels.push(M);
  }
}

// 사냥터마다 빛·안개·하늘색을 천천히 바꿈
let curTheme = null;
const LC = { bg: new THREE.Color(), sky: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color() };
function zoneLight(dt, snap) {
  const p = G.player, m = G.map;
  const key = AREAS[p.area]?.theme === 'grass' ? m.themeAt(p.x, p.y) : (AREAS[p.area]?.theme || 'village');
  const L = LIGHT[key] || LIGHT.village;
  curTheme = key;
  const k = snap ? 1 : Math.min(1, dt * 1.5);
  V.scene.background.lerp(LC.bg.set(L.bg), k);
  V.scene.fog.color.copy(V.scene.background);
  const F = FOG[key] || [20, 60];
  V.scene.fog.near += (F[0] - V.scene.fog.near) * k; V.scene.fog.far += (F[1] - V.scene.fog.far) * k;
  hemi.color.lerp(LC.sky.set(L.sky), k); hemi.groundColor.lerp(LC.ground.set(L.ground), k);
  // 색 보정(ACES)을 쓰면서 그늘이 너무 어두워지지 않게 하늘빛을 조금 더 줌
  hemi.intensity += (L.hemi * 1.45 - hemi.intensity) * k;
  sun.color.lerp(LC.sun.set(L.sun), k); sun.intensity += (L.sunI * 1.1 - sun.intensity) * k;
  plight.intensity += (L.lamp - plight.intensity) * k;
  updateSky(V.camera, key, V.scene.background, k);
  return key;
}

// 가까운 불빛 6개만 켬
let poolT = 0;
function updateLightPool(p, dt) {
  if ((poolT -= dt) > 0) { for (const l of pool) if (l.userData.src) l.intensity = l.userData.src.intensity; return; }
  poolT = 0.25;
  const near = LIGHTS.map(L => ({ L, d: (L.x - p.x) ** 2 + (L.z - p.y) ** 2 + ((L.y - (p.hv || 0)) * 2) ** 2 })).filter(o => o.d < 26 * 26).sort((a, b) => a.d - b.d);
  pool.forEach((l, i) => {
    const o = near[i];
    if (!o) { l.intensity = 0; l.userData.src = null; return; }
    l.userData.src = o.L;
    l.color.set(o.L.color); l.distance = o.L.dist; l.intensity = o.L.intensity;
    l.position.set(o.L.x, o.L.y, o.L.z);
  });
}

// 루나마을 2층 목조 집: 흰 벽, 갈색 기둥·들보, 파란 창, 큰 세모 지붕
function makeHouse(h) {
  const g = new THREE.Group();
  const W = h.x1 - h.x0 + 1, D = h.y1 - h.y0 + 1;
  const cx = h.x0 + W / 2, cz = h.y0 + D / 2;
  const box = (c, sx, sy, sz, x, y, z, e) => { const o = new THREE.Mesh(BOX, lam(c, e ? { emissive: new THREE.Color(e) } : {})); o.scale.set(sx, sy, sz); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const beam = h.beam || '#5e3c22', post = h.post || '#6b4528';
  box(h.wall || '#f2eee2', W, 2.2, D, cx, 1.1, cz);
  box(h.wall2 || '#ece6d4', W - 0.3, 2.0, D - 0.3, cx, 3.2, cz);
  box(beam, W + 0.1, 0.25, D + 0.1, cx, 2.2, cz);
  box(beam, W + 0.1, 0.25, D + 0.1, cx, 4.2, cz);
  for (const [x, z] of [[h.x0, h.y0], [h.x1 + 1, h.y0], [h.x0, h.y1 + 1], [h.x1 + 1, h.y1 + 1]]) box(post, 0.35, 4.3, 0.35, x, 2.15, z);
  for (let k = 1; k < W; k += 2) box(post, 0.2, 4.2, 0.08, h.x0 + k + 0.5, 2.1, h.y1 + 1.02);
  for (let k = 1; k < W - 1; k += 2) for (const y of [1.3, 3.3]) box(h.glow ? '#ffe2a0' : '#4a7ab8', 0.8, 0.7, 0.06, h.x0 + k + 1, y, h.y1 + 1.04, h.glow ? '#a07a2a' : '#10243a');
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1, 4), lam(h.roof));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(W * 1.55, 2.6, D * 1.55); roof.position.set(cx, 5.6, cz);
  roof.castShadow = true; g.add(roof);
  box('#5a3a1e', 1.1, 1.6, 0.1, cx, 0.8, h.y1 + 1.05);
  return g;
}

function makeFountain(f) {
  const g = new THREE.Group();
  const W = f.x1 - f.x0 + 1, D = f.y1 - f.y0 + 1, cx = f.x0 + W / 2, cz = f.y0 + D / 2;
  const rim = new THREE.Mesh(BOX, lam('#9a9a96')); rim.scale.set(W, 0.4, D); rim.position.set(cx, 0.2, cz); rim.castShadow = rim.receiveShadow = true; g.add(rim);
  const water = new THREE.Mesh(BOX, lam('#4aa8e0', { emissive: new THREE.Color('#103a5a') })); water.scale.set(W - 0.4, 0.42, D - 0.4); water.position.set(cx, 0.22, cz); g.add(water);
  const pil = new THREE.Mesh(BOX, lam('#bdbdb8')); pil.scale.set(0.5, 1.3, 0.5); pil.position.set(cx, 0.65, cz); pil.castShadow = true; g.add(pil);
  const top = new THREE.Mesh(BOX, lam('#8fd4ff', { emissive: new THREE.Color('#2a6a9a') })); top.scale.set(0.8, 0.15, 0.8); top.position.set(cx, 1.3, cz); g.add(top);
  return g;
}

// ============================================================
//  매 화면
// ============================================================
const monModels = new Map();
const fxMeshes = new Map();
const projMeshes = new Map();

function swordAngle(p) {
  const s = p.swing;
  if (!s) return p.aim;
  const k = Math.min(1, s.t / s.dur);
  if (s.spin) return s.ang + k * Math.PI * 2;
  if (s.stab) return s.ang;
  const arc = COMBAT.attackArc * Math.PI / 180;
  return s.ang - arc / 2 + arc * (1 - Math.pow(1 - k, 2));
}

function turn(cur, want, k) {
  let d = want - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return cur + d * Math.min(1, k);
}

let terrT = 0;
export function render3d(dt) {
  const p = G.player, t = G.time, map = G.map;
  // 주인공 높이 (계단·경사에서 부드럽게, 점프·떨어질 땐 발 높이 그대로)
  const fh = map.groundAt(p.x, p.y);
  if (p.air && p.z != null) p.hv = p.z;
  else if (p.hv == null || Math.abs(p.hv - fh) > 3) p.hv = fh; else p.hv += (fh - p.hv) * Math.min(1, dt * 14);
  // 멀리 옮겨지면(다시 시작·시험 이동) 가까운 바닥 그림을 한 번에 그림
  const jump = V.lastX == null || Math.hypot(p.x - V.lastX, p.y - V.lastY) > 20;
  V.lastX = p.x; V.lastY = p.y;
  const theme = zoneLight(dt, curTheme == null || jump);
  if (jump) { terrT = 0.15; updateTerrain(p.x, p.y, true); }
  else if ((terrT -= dt) <= 0) { terrT = 0.15; updateTerrain(p.x, p.y, false); }
  updateLightPool(p, dt);

  if (FIRST_PERSON) updateViewModel(p, dt); // 1인칭: 손과 검만
  else drawPlayerBody(p);
  drawPeers(dt); // 같은 사냥터의 다른 사람들

  // NPC
  for (const M of npcModels) {
    M.body.position.y = Math.abs(Math.sin(t * 2 + M.root.position.x)) * 0.03;
    if (M.need) M.root.visible = !!p.skills[M.need]; // 차원문: 신비한 눈이 있어야 보임
  }
  const hOf = (o, x, y) => { const f = map.groundAt(x, y); if (o.hv == null || Math.abs(o.hv - f) > 3) o.hv = f; else o.hv += (f - o.hv) * Math.min(1, dt * 12); return o.hv; };

  // 몬스터
  const seen = new Set();
  for (const m of G.monsters) {
    seen.add(m);
    let M = monModels.get(m);
    if (!M) {
      M = makeMonster(m.def);
      M.last = { x: m.x, y: m.y };
      M.heading = m.def.heading ?? Math.random() * 6;
      ents.add(M.root);
      monModels.set(m, M);
    }
    const dx = m.x - M.last.x, dy = m.y - M.last.y;
    const moving = Math.hypot(dx, dy) > 0.002;
    let want = M.heading;
    if (m.state === 'chase' || m.state === 'windup' || m.state === 'slamWait') want = Math.atan2(p.y - m.y, p.x - m.x);
    else if (m.state === 'dashPrep' || m.state === 'dashing') want = Math.atan2(m.dvy, m.dvx);
    else if (moving) want = Math.atan2(dy, dx);
    if (m.frozen <= 0 && m.def.heading == null) M.heading = turn(M.heading, want, dt * 10);
    M.last.x = m.x; M.last.y = m.y;
    M.root.position.set(m.x, hOf(M, m.x, m.y), m.y);
    M.root.rotation.y = -M.heading;
    poseMonster(M, m, m.frozen > 0 ? M._t || 0 : (M._t = m.anim), moving && m.frozen <= 0);
    if (m.burn > 0 && Math.random() < 0.4) {
      G.effects.push({ type: 'spark', x: m.x + (Math.random() - 0.5) * m.r * 2, y: m.y + (Math.random() - 0.5) * m.r, h: (M.hv || 0) + 0.3 + Math.random() * 0.6, hb: 0, vx: 0, vy: 0, vh: 1.6, color: '#ff8a2a', t: 0, dur: 0.45 });
    }
  }

  // 고블린의 격노: 함께 싸우는 고블린
  for (const a of G.allies) {
    seen.add(a);
    let M = monModels.get(a);
    if (!M) {
      M = makeMonster({ look: 'goblin', color: '#9fff7a', size: a.size || 0.36 });
      ents.add(M.root); monModels.set(a, M);
    }
    M.root.position.set(a.x, hOf(M, a.x, a.y), a.y);
    M.root.rotation.y = -(a.face || 0);
    poseMonster(M, { state: a.moving ? 'chase' : 'idle', hitFlash: 0, frozen: 0 }, a.anim, a.moving);
  }
  for (const [m, M] of monModels) if (!seen.has(m)) { ents.remove(M.root); M.dispose(); monModels.delete(m); }

  // 관문
  for (const g of gateMeshes) g.visible = !G.flags[g.userData.flag];
  world.children.forEach(o => {
    if (o.isInstancedMesh && o.material.userData.flicker) o.material.emissiveIntensity = 0.8 + 0.3 * Math.sin(t * 9 + o.id);
  });
  updateDecor(t, dt, p.x, p.y, p.hv, theme);

  syncProjectiles();
  syncEffects(p);

  if (FIRST_PERSON) firstPersonCamera(p);
  else orbitCamera(p, dt);
  target.position.set(p.x, p.hv, p.y);
  sun.position.set(p.x - 7, p.hv + 16, p.y + 5);
  plight.position.set(p.x, p.hv + 1.6, p.y);

  GFX.uTime.value = t;
  // 느린 컴퓨터: 5초 넘게 초당 24장 아래면 빛 번짐을 끔
  GFX.slow = (GFX.slow || 0) + (dt > 1 / 24 ? dt : -dt);
  if (GFX.slow < 0) GFX.slow = 0;
  if (GFX.slow > 5 && GFX.bloom && GFX.bloom.enabled) GFX.bloom.enabled = false;
  updateGrass(world, map, p.x, p.y);
  V.renderer.autoClear = true;
  if (GFX.composer && !FIRST_PERSON) GFX.composer.render(dt); else V.renderer.render(V.scene, V.camera);
  if (FIRST_PERSON && !p.dead) {
    V.renderer.autoClear = false;
    V.renderer.clearDepth();
    V.renderer.render(fpScene, fpCam);
  }
}

// ---------------- 3인칭: 주인공 몸 ----------------
function drawPlayerBody(p) {
  if (!playerModel) {
    playerModel = makePlayer();
    ents.add(playerModel.root);
    playerModel.marker = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 32), new THREE.MeshBasicMaterial({ color: '#7fe0ff', transparent: true, opacity: 0.85, depthTest: false }));
    playerModel.marker.rotation.x = -Math.PI / 2; playerModel.marker.renderOrder = 10;
    ents.add(playerModel.marker);
  }
  const PM = playerModel;
  PM.root.visible = PM.marker.visible = !p.dead && !(p.hideT > 0); // 자하신성다연절단섬: 숨는 동안 안 보임
  PM.marker.position.set(p.x, p.hv + 0.03, p.y);
  setPlayerEquip(PM, p.equip);
  updateSword(PM.swordModel, G.time);
  PM.root.position.set(p.x, p.hv, p.y);
  PM.root.rotation.y = -p.aim;
  PM.sword.rotation.y = -(swordAngle(p) - p.aim);
  PM.sword.position.x = p.swing && p.swing.stab ? 0.25 : 0;
  PM.animate(p.walkT, p.moving, 12);
  PM.body.position.y = p.moving ? Math.abs(Math.sin(p.walkT * 12)) * 0.04 : 0;
  PM.tint(p.hurt > 0 ? 'hit' : null);
  const ghost = (p.invuln > 0 || p.dash) ? 0.55 : 1;
  for (const m of PM.mats) { m.transparent = true; m.opacity = ghost; }
}

// ---------------- 3인칭: 주인공 둘레를 도는 카메라 ----------------
// 카메라 방향(좌우) = p.aim, 높이 각도 = G.look.elev, 거리 = V.camDist (휠)
function orbitCamera(p, dt) {
  const m = G.map;
  const yaw = p.aim, elev = G.look.elev;
  const fx = Math.cos(yaw), fz = Math.sin(yaw);
  // 쉬프트락: 오른쪽 어깨 뒤로 살짝 옮김 (부드럽게)
  V.shoulder = (V.shoulder || 0) + ((G.shiftLock ? 0.65 : 0) - (V.shoulder || 0)) * Math.min(1, dt * 8);
  const rx = -fz, rz = fx; // 오른쪽 방향
  const base = p.hv;
  const hx = p.x + rx * V.shoulder, hy = base + 1.0, hz = p.y + rz * V.shoulder; // 주인공 머리 쪽을 중심으로 돎
  const bx = -fx * Math.cos(elev), by = Math.sin(elev), bz = -fz * Math.cos(elev);
  // 이 점이 땅·절벽·나무 속이거나 천장 위면 막힘
  const inside = (x, y, z) => {
    const tx = Math.floor(x), tz = Math.floor(z);
    if (y < m.hAt(tx, tz) + 0.12) return true;
    const rb = m.roofAt(tx, tz);
    if (rb !== Infinity && y > rb - 0.15) return true;
    return false;
  };
  // 카메라에서 주인공 발·머리까지 사이에 벽·절벽·천장이 있으면 카메라를 앞으로 당김
  const blocked = (d) => {
    const cx = hx + bx * d, cy = hy + by * d, cz = hz + bz * d;
    for (const ty of [base + 0.25, base + 1.1]) {
      for (let i = 0; i < 24; i++) {
        const k = i / 24;
        const x = cx + (p.x - cx) * k, y = cy + (ty - cy) * k, z = cz + (p.y - cz) * k;
        if (Math.hypot(x - p.x, z - p.y) < 0.45) break; // 주인공 바로 옆은 검사 안 함
        if (inside(x, y, z)) return true;
      }
    }
    return false;
  };
  let allow = V.camDist;
  while (allow > 1.0 && blocked(allow)) allow -= 0.25;
  if (allow < V.curDist) V.curDist = allow;
  else V.curDist += (allow - V.curDist) * Math.min(1, dt * 5);
  const d = V.curDist;
  let cx = hx + bx * d, cy = hy + by * d, cz = hz + bz * d;
  cy = Math.max(cy, m.hAt(cx, cz) + 0.25, base + 0.25);
  const rb = Math.min(m.roofAt(cx, cz), m.roofAt(p.x, p.y));
  if (rb !== Infinity) cy = Math.min(cy, rb - 0.2);
  V.camera.position.set(cx, cy, cz);
  // 주인공보다 조금 앞을 바라봄 → 주인공은 화면 가운데 아래, 조준점은 앞쪽
  V.camera.lookAt(hx + fx * 1.6, base + 1.15, hz + fz * 1.6);
}

// ---------------- 1인칭 카메라 ----------------
function firstPersonCamera(p) {
  const bob = p.moving ? Math.sin(p.walkT * 12) * 0.025 : 0;
  const side = p.moving ? Math.cos(p.walkT * 6) * 0.015 : 0;
  const yaw = p.aim, pitch = G.look.pitch;
  const eye = 0.78 + bob;
  const rx = -Math.sin(yaw), rz = Math.cos(yaw);
  V.camera.position.set(p.x + rx * side, (p.hv || 0) + (p.dead ? 0.25 : eye), p.y + rz * side);
  V.camera.lookAt(
    V.camera.position.x + Math.cos(yaw) * Math.cos(pitch),
    V.camera.position.y + Math.sin(pitch),
    V.camera.position.z + Math.sin(yaw) * Math.cos(pitch));
}

// ---------------- 1인칭 손과 검 ----------------
let fpScene, fpCam, VM;
function updateViewModel(p, dt) {
  if (!fpScene) {
    fpScene = new THREE.Scene();
    fpCam = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    fpScene.add(new THREE.HemisphereLight('#ffffff', '#666666', 1.6));
    const d = new THREE.DirectionalLight('#ffffff', 1.6); d.position.set(1, 2, 1); fpScene.add(d);
    VM = makeViewModel();
    VM.root.scale.setScalar(0.7);
    fpScene.add(VM.root);
  }
  fpCam.aspect = V.camera.aspect; fpCam.updateProjectionMatrix();
  setViewEquip(VM, p.equip);
  updateSword(VM.swordModel, G.time);
  // 기본 자세: 오른쪽 아래에서 검을 앞으로 들고 있음
  let ry = 0.3, rz = -0.1, rx = 0.55, px = 0.34, py = -0.3, pz = -0.62;
  const s = p.swing;
  if (s) {
    const k = Math.min(1, s.t / s.dur);
    if (s.spin) { ry = 0.3 - k * Math.PI * 2; rx = 0.1; rz = 0.6; }
    else if (s.stab) { pz = -0.62 - Math.sin(k * Math.PI) * 0.35; ry = 0.05; rx = 0.05; rz = 0; px = 0.2; py = -0.22; }
    else {
      const e = 1 - Math.pow(1 - k, 2);
      ry = -1.1 + e * 2.3;         // 오른쪽에서 왼쪽으로 크게 휘두르기
      rx = 0.15; rz = 0.9 - e * 0.5; px = 0.34 - e * 0.3; py = -0.22;
    }
  }
  if (p.dash) { pz -= 0.05; rx = -0.3; }
  const bob = p.moving ? Math.sin(p.walkT * 12) : 0;
  VM.root.position.set(px + Math.cos(p.walkT * 6) * 0.01 * (p.moving ? 1 : 0), py + bob * 0.012 + Math.sin(G.time * 2) * 0.004, pz);
  VM.root.rotation.set(rx, ry, rz);
}



// ---------------- 탄 ----------------
const SPH = new THREE.SphereGeometry(1, 10, 8);
function syncProjectiles() {
  const seen = new Set();
  for (const pr of G.projs) {
    seen.add(pr);
    let o = projMeshes.get(pr);
    if (!o) {
      if (pr.wave) {
        o = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.75, 16, 1, -1.1, 2.2), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        o.rotation.x = -Math.PI / 2;
        const inner = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.62, 16, 1, -0.9, 1.8), new THREE.MeshBasicMaterial({ color: '#ffe066', side: THREE.DoubleSide, transparent: true, depthWrite: false }));
        inner.position.z = 0.01; o.add(inner);
      } else {
        o = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: pr.color }));
        o.scale.setScalar(pr.r);
        const halo = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: pr.color, transparent: true, opacity: 0.35, depthWrite: false }));
        halo.scale.setScalar(1.7); o.add(halo);
      }
      fx.add(o); projMeshes.set(pr, o);
    }
    o.position.set(pr.x, (pr.h || 0) + (pr.wave ? 0.45 : 0.55), pr.y);
    if (pr.wave) o.rotation.z = -pr.ang;
  }
  for (const [pr, o] of projMeshes) if (!seen.has(pr)) { fx.remove(o); o.traverse(c => c.material && c.material.dispose()); projMeshes.delete(pr); }
}

// ---------------- 효과 ----------------
const basic = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false });
function flat(geo, color, opacity) {
  const m = new THREE.Mesh(geo, basic(color, opacity));
  m.rotation.x = -Math.PI / 2;
  return m;
}

const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
function makeFx(e) {
  switch (e.type) {
    case 'telegraph': {
      const g = new THREE.Group();
      const c = e.color || '#ff3a3a';
      g.add(flat(new THREE.CircleGeometry(1, 40), c, 0.2));
      const inner = flat(new THREE.CircleGeometry(1, 40), c, 0.35); inner.position.y = 0.01; g.add(inner);
      const edge = flat(new THREE.RingGeometry(0.95, 1, 48), c, 0.9); edge.position.y = 0.02; g.add(edge);
      g.userData.inner = inner;
      return g;
    }
    case 'shock': return flat(new THREE.RingGeometry(0.85, 1, 48), '#ffc878', 0.9);
    case 'line': { const m = flat(new THREE.PlaneGeometry(1, 1), e.color || '#ff2a2a', 0.3); return m; }
    case 'swing': return flat(new THREE.RingGeometry(0.5, 1, 24, 1, 0, e.arc), e.color || '#ffffff', 0.4);
    case 'cone': return flat(new THREE.CircleGeometry(1, 24, 0, e.arc), e.color || '#e8c87a', 0.5);
    case 'zone': {
      const g = new THREE.Group();
      g.add(flat(new THREE.CircleGeometry(1, 40), e.color, 0.28));
      const edge = flat(new THREE.RingGeometry(0.92, 1, 48), e.color, 0.9); edge.position.y = 0.01; g.add(edge);
      return g;
    }
    case 'ring': {
      const g = new THREE.Group();
      g.add(flat(new THREE.RingGeometry(0.88, 1, 48), e.color, 0.9));
      if (e.fill) g.add(flat(new THREE.CircleGeometry(1, 40), e.color, 0.25));
      return g;
    }
    case 'stab': { const m = new THREE.Mesh(BOX, basic('#ffffff', 0.8)); return m; }
    case 'warnCone': { // 적 기본 공격 경고: 부채꼴이 안쪽부터 차오름
      const g = new THREE.Group(), c = e.color || '#ff3a3a';
      g.add(flat(new THREE.CircleGeometry(1, 24, 0, e.arc), c, 0.2));
      const inner = flat(new THREE.CircleGeometry(1, 24, 0, e.arc), c, 0.4); inner.position.y = 0.01; g.add(inner);
      g.userData.inner = inner;
      return g;
    }
    case 'squareTel': { // 네모 경고: 안쪽부터 차오름 (기자의 대결계)
      const g = new THREE.Group(), c = e.color;
      g.add(flat(new THREE.PlaneGeometry(2, 2), c, 0.15));
      const inner = flat(new THREE.PlaneGeometry(2, 2), c, 0.3); inner.position.y = 0.01; g.add(inner);
      for (const k of [1, 0.66, 0.33]) { // 미로 같은 겹 네모 무늬
        const sq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2 * k, 2 * k)), new THREE.LineBasicMaterial({ color: c, transparent: true }));
        sq.rotation.x = -Math.PI / 2; sq.position.y = 0.02; g.add(sq);
      }
      g.userData.inner = inner;
      return g;
    }
    case 'squareZone': {
      const g = new THREE.Group();
      g.add(flat(new THREE.PlaneGeometry(2, 2), e.color, 0.22));
      const sq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(2, 2)), new THREE.LineBasicMaterial({ color: e.color, transparent: true }));
      sq.rotation.x = -Math.PI / 2; sq.position.y = 0.01; g.add(sq);
      return g;
    }
    case 'pyramid': { // 금빛 선으로 된 피라미드
      const geo = new THREE.ConeGeometry(Math.SQRT2, 1.4, 4, 1, true); geo.rotateY(Math.PI / 4); geo.translate(0, 0.7, 0);
      return new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: e.color, transparent: true }));
    }
    case 'ghost': case 'trail': return null;
    case 'spark': { const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: e.color, transparent: true })); return m; }
  }
  return null;
}

function syncEffects(p) {
  const seen = new Set();
  for (const e of G.effects) {
    seen.add(e);
    let o = fxMeshes.get(e);
    if (o === undefined) { o = makeFx(e); fxMeshes.set(e, o); if (o) fx.add(o); }
    if (!o) continue;
    const k = Math.min(1, e.t / e.dur);
    if (e.hb == null) e.hb = G.map.floorAt(e.x, e.y);
    const hb = e.hb;
    const setOp = (obj, f) => obj.traverse(c => { if (c.material) { c.material.userData.op ??= c.material.opacity; c.material.opacity = c.material.userData.op * f; } });
    switch (e.type) {
      case 'warnCone':
        if (e.follow) { e.x = e.follow.x; e.y = e.follow.y; e.hb = G.map.floorAt(e.x, e.y); }
        o.position.set(e.x, e.hb + 0.04, e.y); o.scale.setScalar(e.range);
        o.rotation.y = -(e.ang + e.arc / 2); // 묶음이라 세로축으로 돌림
        o.userData.inner.scale.setScalar(Math.max(0.01, k));
        break;
      case 'telegraph':
        o.position.set(e.x, hb + 0.03, e.y); o.scale.setScalar(e.radius);
        o.userData.inner.scale.setScalar(Math.max(0.01, k));
        break;
      case 'squareTel':
        o.position.set(e.x, hb + 0.03, e.y); o.scale.setScalar(e.radius);
        o.userData.inner.scale.setScalar(Math.max(0.01, k));
        break;
      case 'squareZone':
        o.position.set(e.x, hb + 0.04, e.y); o.scale.setScalar(e.radius);
        setOp(o, (0.7 + 0.3 * Math.sin(G.time * 8)) * (k > 0.85 ? (1 - k) / 0.15 : 1)); break;
      case 'pyramid':
        o.position.set(e.x, hb + 0.05, e.y); o.scale.set(e.radius, e.radius * Math.min(1, k * 6), e.radius);
        setOp(o, k > 0.85 ? (1 - k) / 0.15 : 1); break;
      case 'shock':
        o.position.set(e.x, hb + 0.05, e.y); o.scale.setScalar(e.radius * (0.6 + 0.4 * k)); setOp(o, 1 - k); break;
      case 'line':
        o.position.set(e.x + e.dx * e.len / 2, hb + 0.04, e.y + e.dy * e.len / 2);
        o.rotation.z = -Math.atan2(e.dy, e.dx);
        o.scale.set(e.len, e.width, 1); setOp(o, 0.6 + k); break;
      case 'swing':
        o.position.set(p.x, p.hv + 0.45, p.y); o.scale.setScalar(e.range);
        o.rotation.z = -(e.ang + e.arc / 2);
        setOp(o, 1 - k); break;
      case 'cone':
        o.position.set(e.x, hb + 0.3, e.y); o.scale.setScalar(e.range * (0.5 + 0.5 * k));
        o.rotation.z = -(e.ang + e.arc / 2); setOp(o, 1 - k); break;
      case 'zone':
        o.position.set(e.x, hb + 0.04, e.y); o.scale.setScalar(e.radius);
        setOp(o, (0.7 + 0.3 * Math.sin(G.time * 8)) * (k > 0.85 ? (1 - k) / 0.15 : 1)); break;
      case 'ring':
        o.position.set(e.x, hb + 0.3, e.y); o.scale.setScalar(e.radius * (0.4 + 0.6 * k)); setOp(o, 1 - k); break;
      case 'stab': {
        o.position.set(e.x + Math.cos(e.ang) * (e.range / 2 + 0.3), hb + 0.5, e.y + Math.sin(e.ang) * (e.range / 2 + 0.3));
        o.rotation.set(0, -e.ang, 0); o.scale.set(e.range, 0.05, 0.08); setOp(o, 1 - k); break;
      }
      case 'ghost': case 'trail':
        o.position.set(e.x, hb + 0.45, e.y); setOp(o, 1 - k); break;
      case 'spark':
        o.position.set(e.x, hb + (e.h ?? 0.5), e.y);
        if (e.vh) e.h = (e.h ?? 0.5) + e.vh * 0.016;
        o.material.opacity = 1 - k; break;
    }
  }
  for (const [e, o] of fxMeshes) if (!seen.has(e)) {
    if (o) { fx.remove(o); o.traverse(c => { if (c.material) c.material.dispose(); if (c.geometry && c.geometry !== BOX && c.geometry !== sparkGeo) c.geometry.dispose(); }); }
    fxMeshes.delete(e);
  }

  // 철벽 / 귀환 표시
  guardRing.visible = p.guard > 0 && !p.dead;
  guardRing.position.set(p.x, p.hv + 0.5, p.y);
  guardRing.material.opacity = 0.5 + 0.3 * Math.sin(G.time * 10);
  if (!guardRing.parent) V.scene.add(guardRing);
}

const guardRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true }));
guardRing.rotation.x = Math.PI / 2;


// ---------------- 같은 세계: 다른 사람 캐릭터 ----------------
const peerModels = new Map();
function drawPeers(dt) {
  const map = G.map, seen = new Set();
  for (const [id, pe] of Object.entries(NET.peers)) {
    if (pe.x == null || pe.rx == null) continue;
    seen.add(id);
    let M = peerModels.get(id);
    if (!M) { M = makePlayer(); ents.add(M.root); peerModels.set(id, M); M.walk = 0; M.lx = pe.rx; M.ly = pe.ry; M.swing = 0; M.lastSw = pe.sw; }
    const moving = Math.hypot(pe.rx - M.lx, pe.ry - M.ly) > 0.004;
    M.lx = pe.rx; M.ly = pe.ry;
    if (moving) M.walk += dt;
    if (pe.sw !== M.lastSw) { M.lastSw = pe.sw; M.swing = 0.25; } // 칼을 휘두름
    if (M.swing > 0) M.swing -= dt;
    const w = pe.w || [0, 0];
    setPlayerEquip(M, { weapon: { tier: w[0] | 0, plus: w[1] | 0 } });
    updateSword(M.swordModel, G.time);
    const h = map.groundAt(pe.rx, pe.ry);
    M.hv = (M.hv == null || Math.abs(M.hv - h) > 3) ? h : M.hv + (h - M.hv) * Math.min(1, dt * 12);
    M.root.position.set(pe.rx, M.hv, pe.ry);
    M.root.rotation.y = -(pe.a || 0);
    M.sword.rotation.y = M.swing > 0 ? (M.swing / 0.25 - 0.5) * 2.2 : 0;
    M.animate(M.walk, moving, 12);
    M.root.visible = !pe.dead;
  }
  for (const [id, M] of peerModels) if (!seen.has(id)) { ents.remove(M.root); M.dispose(); peerModels.delete(id); }
}
