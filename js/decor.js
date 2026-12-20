// 사냥터 꾸미기: 구역별 장애물 모양, 벽 장식, 큰 배경 건물, 날리는 것(눈·꽃잎·불티)
// 장식은 벽이나 장애물 칸 위에만 놓아서, 다닐 수 있는 길은 그대로 둠
import * as THREE from 'three';
import { T } from './maps.js';
import { themeAt } from './floortex.js';
import { buildProps, updateProps } from './props.js';
import { G } from './state.js';

const BOX = new THREE.BoxGeometry(1, 1, 1); BOX.userData.shared = true;
const CONE4 = new THREE.ConeGeometry(0.5, 1, 4); CONE4.userData.shared = true;
const CONE7 = new THREE.ConeGeometry(0.5, 1, 7); CONE7.userData.shared = true;
const ROCK = new THREE.DodecahedronGeometry(0.5, 0); ROCK.userData.shared = true;
// 나무 잎 덩어리 (각진 공 모양, 면마다 빛이 달라 입체감) · 둥근 줄기
export const BLOB = new THREE.IcosahedronGeometry(0.5, 1); BLOB.userData.shared = true; BLOB.userData.flat = true;
export const TRUNK = new THREE.CylinderGeometry(0.36, 0.5, 1, 7); TRUNK.userData.shared = true;
const lam = (color, emissive) => {
  const m = new THREE.MeshLambertMaterial({ color });
  if (emissive) m.emissive = new THREE.Color(emissive);
  return m;
};

// ---------- 새 장애물 모양: [모양, 색, 위치, 크기, 빛] ----------
export const DECOR_PARTS = {
  maple: [
    [TRUNK, '#5a3a22', [0, 0.45, 0], [0.24, 0.9, 0.24]],
    [BLOB, '#c8481a', [0, 1.2, 0], [1.15, 0.9, 1.15]],
    [BLOB, '#e0662a', [0.22, 1.5, 0.12], [0.78, 0.7, 0.78]],
    [BLOB, '#f59a36', [-0.18, 1.72, -0.14], [0.58, 0.52, 0.58]],
  ],
  cherry: [
    [TRUNK, '#4a3020', [0, 0.45, 0], [0.24, 0.9, 0.24]],
    [BLOB, '#e89ab8', [0, 1.2, 0], [1.2, 0.9, 1.2]],
    [BLOB, '#f4b2cc', [-0.22, 1.5, 0.14], [0.8, 0.7, 0.8]],
    [BLOB, '#ffd6e4', [0.16, 1.74, -0.12], [0.6, 0.52, 0.6]],
  ],
  tent: [
    [CONE4, '#9a7a4a', [0, 0.6, 0], [1.1, 1.2, 1.1]],
    [BOX, '#3a2410', [0.38, 0.3, 0], [0.06, 0.6, 0.34]],
    [BOX, '#6b4a2a', [0, 1.3, 0], [0.05, 0.4, 0.05]],
    [BOX, '#c04040', [0.08, 1.42, 0], [0.16, 0.1, 0.02]],
  ],
  fence: [
    [BOX, '#7a5530', [0, 0.4, -0.38], [0.12, 0.8, 0.12]],
    [BOX, '#7a5530', [0, 0.4, 0.38], [0.12, 0.8, 0.12]],
    [BOX, '#8a6238', [0, 0.55, 0], [0.08, 0.08, 1.0]],
    [BOX, '#8a6238', [0, 0.3, 0], [0.08, 0.08, 1.0]],
    [CONE4, '#7a5530', [0, 0.9, -0.38], [0.14, 0.2, 0.14]],
    [CONE4, '#7a5530', [0, 0.9, 0.38], [0.14, 0.2, 0.14]],
  ],
  campfire: [
    [ROCK, '#6a6460', [0.3, 0.08, 0], [0.24, 0.16, 0.24]],
    [ROCK, '#6a6460', [-0.3, 0.08, 0], [0.24, 0.16, 0.24]],
    [ROCK, '#6a6460', [0, 0.08, 0.3], [0.24, 0.16, 0.24]],
    [ROCK, '#6a6460', [0, 0.08, -0.3], [0.24, 0.16, 0.24]],
    [BOX, '#4a2a14', [0, 0.08, 0], [0.5, 0.08, 0.1]],
    [CONE4, '#ff7a1a', [0, 0.3, 0], [0.32, 0.5, 0.32], '#ff5a00', 'flicker'],
    [CONE4, '#ffe066', [0, 0.26, 0], [0.18, 0.34, 0.18], '#ffb000', 'flicker'],
  ],
  totem: [
    [BOX, '#6b4a2a', [0, 0.7, 0], [0.24, 1.4, 0.24]],
    [BOX, '#e8e0cc', [0, 1.5, 0], [0.3, 0.26, 0.3]],
    [BOX, '#222', [0.16, 1.52, 0.07], [0.02, 0.06, 0.06]],
    [BOX, '#222', [0.16, 1.52, -0.07], [0.02, 0.06, 0.06]],
    [CONE4, '#e8e0cc', [0, 1.72, 0.16], [0.08, 0.22, 0.08]],
    [CONE4, '#e8e0cc', [0, 1.72, -0.16], [0.08, 0.22, 0.08]],
    [BOX, '#c04040', [0, 1.1, 0], [0.26, 0.08, 0.26]],
  ],
  stalagmite: [
    [CONE7, '#5e5752', [0, 0.6, 0], [0.55, 1.2, 0.55]],
    [CONE7, '#6a625c', [0.25, 0.35, 0.15], [0.3, 0.7, 0.3]],
    [BOX, '#ffd24a', [0.12, 0.35, -0.12], [0.08, 0.08, 0.08], '#8a6a10'],
  ],
  ruin: [
    [BOX, '#d8b878', [0, 0.55, 0], [0.5, 1.1, 0.5]],
    [BOX, '#c9a868', [0, 1.13, 0], [0.62, 0.06, 0.62]],
    [BOX, '#cfae70', [0.35, 0.12, 0.2], [0.4, 0.24, 0.3]],
    [BOX, '#a88a50', [0.26, 0.55, 0], [0.02, 0.9, 0.08]],
  ],
  basalt: [
    [BOX, '#2a1e1c', [0, 0.45, 0], [0.5, 0.9, 0.5]],
    [BOX, '#33241f', [0.22, 0.3, 0.2], [0.4, 0.6, 0.4]],
    [BOX, '#ff6a1a', [0.26, 0.5, 0], [0.02, 0.3, 0.05], '#ff4a00', 'flicker'],
  ],
  lantern: [
    [BOX, '#8a8a84', [0, 0.1, 0], [0.5, 0.2, 0.5]],
    [BOX, '#9a9a94', [0, 0.45, 0], [0.18, 0.5, 0.18]],
    [BOX, '#ffd890', [0, 0.85, 0], [0.34, 0.3, 0.34], '#c08020', 'flicker'],
    [CONE4, '#6a6a64', [0, 1.15, 0], [0.7, 0.3, 0.7]],
  ],
  glacier: [
    [CONE4, '#aee0ff', [0, 0.7, 0], [0.8, 1.4, 0.8], '#1a4a6a'],
    [CONE4, '#d6f2ff', [0.28, 0.4, 0.2], [0.4, 0.8, 0.4], '#2a5a7a'],
    [CONE4, '#8fcff5', [-0.25, 0.35, -0.2], [0.36, 0.7, 0.36], '#1a3a5a'],
  ],
  snowrock: [
    [ROCK, '#8a96a4', [0, 0.3, 0], [0.9, 0.6, 0.85]],
    [ROCK, '#ffffff', [0, 0.52, 0], [0.7, 0.22, 0.66]],
  ],
  mushroom: [
    [BOX, '#d8cce6', [0, 0.5, 0], [0.2, 1.0, 0.2]],
    [CONE7, '#7a2aa8', [0, 1.15, 0], [1.0, 0.5, 1.0], '#3a0a5a'],
    [BOX, '#e0a0ff', [0.25, 1.12, 0.1], [0.08, 0.08, 0.08], '#c060ff'],
    [BOX, '#e0a0ff', [-0.15, 1.18, -0.2], [0.08, 0.08, 0.08], '#c060ff'],
    [BOX, '#d8cce6', [0.3, 0.2, 0.25], [0.1, 0.4, 0.1]],
    [CONE7, '#9a3ac8', [0.3, 0.45, 0.25], [0.38, 0.2, 0.38], '#4a1070'],
  ],
  crystal: [
    [CONE4, '#c070ff', [0, 0.8, 0], [0.4, 1.6, 0.4], '#7a20c0', 'flicker'],
    [CONE4, '#a050e0', [0.2, 0.45, 0.15], [0.24, 0.9, 0.24], '#5a10a0'],
    [ROCK, '#2a1e30', [0, 0.1, 0], [0.7, 0.2, 0.7]],
  ],
  lamp: [
    [BOX, '#3a3a3a', [0, 0.9, 0], [0.1, 1.8, 0.1]],
    [BOX, '#2a2a2a', [0, 0.05, 0], [0.3, 0.1, 0.3]],
    [BOX, '#fff0b0', [0, 1.9, 0], [0.24, 0.26, 0.24], '#d8b040'],
    [CONE4, '#2a2a2a', [0, 2.1, 0], [0.36, 0.18, 0.36]],
  ],
};

// 이 칸 장애물은 어떤 모양?
export function blockKind(m, x, y, v) {
  const th = themeAt(m, x, y);
  const inBoss = m.bossRooms.some(b => x >= b.rect.x0 && x <= b.rect.x1 && y >= b.rect.y0 && y <= b.rect.y1);
  if (inBoss) {
    if (th.key === 'dojo') return 'lantern';
    if (th.key === 'castle') return 'ice';
    if (th.key === 'thorn') return 'crystal';
  }
  const r = v % 10;
  switch (th.key) {
    case 'camp': return r < 7 ? 'tree' : r < 8 ? 'campfire' : 'rock';
    case 'grass': return r < 8 ? 'tree' : 'rock';
    case 'cave': return r < 5 ? 'rock' : 'stalagmite';
    case 'desert': return r < 6 ? 'rock' : 'ruin';
    case 'lava': return r < 5 ? 'basalt' : 'rock';
    case 'maple': return (v & 1) ? 'maple' : 'cherry';
    case 'dojo': return r < 6 ? 'pillar' : 'lantern';
    case 'glacier': return r < 7 ? 'pine' : 'snowrock';
    case 'winter': return r < 7 ? 'pine' : 'snowrock';
    case 'thorn': return r < 5 ? 'spike' : 'mushroom';
    case 'lunahall': return r < 6 ? 'mushroom' : 'lamp';
    case 'luna': return r < 6 ? 'tree' : 'lamp';
    case 'darkland': return r < 6 ? 'rock' : 'basalt';
    case 'mushroom': return r < 7 ? 'mushroom' : 'crystal';
    case 'ruins': return r < 6 ? 'ruin' : 'rock';
    case 'royal': return r < 7 ? 'pillar' : 'lamp';
    case 'paradise': return r < 6 ? 'cherry' : 'lantern';
    case 'hongwol': return r < 6 ? 'ruin' : 'cherry';
    case 'sea': return r < 6 ? 'crystal' : 'rock';
    case 'mine': return r < 5 ? 'crystal' : 'rock';
    case 'oblivion': return r < 6 ? 'crystal' : 'spike';
    default: return th.block;
  }
}

// 벽 대신 나무를 세우는 구역
export function wallTreeKind(m, x, y, v) {
  const k = themeAt(m, x, y).key;
  if (k === 'grass' || k === 'village' || k === 'camp') return 'tree';
  if (k === 'winter') return 'pine';
  if (k === 'maple') return (v & 1) ? 'maple' : 'cherry';
  if (k === 'paradise') return 'cherry';
  if (k === 'luna') return 'tree';
  return null;
}

// ============================================================
//  벽 위 장식 + 큰 배경 건물
// ============================================================
let flickers = [];   // 불빛 깜빡임
let waterfalls = [];
let weather = null;

// 여러 조각을 한 번에 그리기 (같은 색 조각 = 한 덩어리)
function batch(world, list, geo, color, emissive, tag) {
  if (!list.length) return null;
  const mat = lam(color, emissive);
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, it.rz || 0); q.setFromEuler(e);
    m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.sx, it.sy, it.sz));
    im.setMatrixAt(i, m4);
  });
  im.castShadow = !emissive; im.receiveShadow = true;
  world.add(im);
  if (tag === 'flicker') flickers.push(mat);
  return im;
}

// 벽에서 열린 쪽(다닐 수 있는 쪽) 방향
function openSide(m, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (m.get(x + dx, y + dy) !== T.WALL) return [dx, dy];
  return null;
}
// 벽 옆 땅 높이 (장식을 붙이는 높이)
function sideFloor(m, x, y, side) { return side ? m.floorAt(x + side[0], y + side[1]) : m.floorAt(x, y); }

function mesh(world, geo, color, pos, scl, emissive, rotY = 0) {
  const o = new THREE.Mesh(geo, lam(color, emissive));
  o.position.set(...pos); o.scale.set(...scl); o.rotation.y = rotY;
  o.castShadow = !emissive; o.receiveShadow = true;
  world.add(o);
  return o;
}

export function buildDecor(m, world, walls) {
  flickers = []; waterfalls = [];
  const L = {}; // 장식 묶음 이름 -> 목록
  const add = (k, it) => (L[k] ||= []).push(it);

  for (const w of walls) {
    const k = w.th.key, h = w.top, cx = w.x + 0.5, cz = w.y + 0.5;
    const side = openSide(m, w.x, w.y), f0 = sideFloor(m, w.x, w.y, side);
    if (k === 'cave') {
      // 벽에 박힌 광석 + 벽 위 뾰족 바위 + 횃불
      if (side && w.v % 5 === 0) {
        const col = ['ironOre', 'ironOre', 'goldOre', 'diaOre'][w.v % 4];
        add(col, { x: cx + side[0] * 0.51, y: f0 + 0.4 + (w.v % 7) * 0.12, z: cz + side[1] * 0.51, sx: side[0] ? 0.04 : 0.16, sy: 0.12, sz: side[1] ? 0.04 : 0.16 });
      }
      if (w.v % 3 === 0 && side) add('caveSpike', { x: cx + side[0] * 0.75, y: f0 + 0.35, z: cz + side[1] * 0.75, sx: 0.4, sy: 0.6 + (w.v % 4) * 0.15, sz: 0.4 });
      if (side && (w.x * 7 + w.y * 13) % 23 === 0) torch(add, cx + side[0] * 0.55, cz + side[1] * 0.55, f0);
    } else if (k === 'lava') {
      if (w.v % 4 === 0 && side) add('caveSpikeDark', { x: cx + side[0] * 0.75, y: f0 + 0.35, z: cz + side[1] * 0.75, sx: 0.4, sy: 0.7, sz: 0.4 });
      if (side && w.v % 6 === 0) add('lavaCrack', { x: cx + side[0] * 0.51, y: f0 + 1.6, z: cz + side[1] * 0.51, sx: side[0] ? 0.03 : 0.08, sy: 3, sz: side[1] ? 0.03 : 0.08 });
    } else if (k === 'thorn') {
      // 가시 덩굴 + 보라 빛 돌
      if (side) add('thornVine', { x: cx + side[0] * 0.7, y: f0 + 0.25, z: cz + ((w.v % 5) - 2) * 0.12, sx: 0.18, sy: 0.5 + (w.v % 3) * 0.15, sz: 0.18, rz: ((w.v % 5) - 2) * 0.2 });
      if (side && w.v % 7 === 0) add('thornGem', { x: cx + side[0] * 0.52, y: f0 + 0.6 + (w.v % 4) * 0.25, z: cz + side[1] * 0.52, sx: 0.1, sy: 0.14, sz: 0.1 });
    } else if (k === 'dojo') {
      // 기와 지붕 모양 덮개
      add('roofTile', { x: cx, y: h + 0.08, z: cz, sx: 1.12, sy: 0.16, sz: 1.12 });
    } else if (k === 'castle') {
      // 성가퀴(톱니 모양 성벽 위)
      if ((w.x + w.y) % 2 === 0) add('merlon', { x: cx, y: h + 0.25, z: cz, sx: 0.8, sy: 0.5, sz: 0.8 });
      if (side && w.v % 9 === 0) add('banner', { x: cx + side[0] * 0.52, y: h - 0.9, z: cz + side[1] * 0.52, sx: side[0] ? 0.03 : 0.5, sy: 1.2, sz: side[1] ? 0.03 : 0.5 });
    } else if (k === 'royal') {
      // 성가퀴 + 보라 깃발
      if ((w.x + w.y) % 2 === 0) add('royalMerlon', { x: cx, y: h + 0.25, z: cz, sx: 0.8, sy: 0.5, sz: 0.8 });
      if (side && w.v % 8 === 0) add('royalBanner', { x: cx + side[0] * 0.52, y: h - 1.4, z: cz + side[1] * 0.52, sx: side[0] ? 0.03 : 0.6, sy: 2.2, sz: side[1] ? 0.03 : 0.6 });
    } else if (k === 'darkland') {
      if (w.v % 4 === 0 && side) add('darkSpike', { x: cx + side[0] * 0.75, y: f0 + 0.4, z: cz + side[1] * 0.75, sx: 0.45, sy: 0.8 + (w.v % 3) * 0.2, sz: 0.45 });
      if (side && w.v % 9 === 0) add('darkCrack', { x: cx + side[0] * 0.51, y: f0 + 1.4, z: cz + side[1] * 0.51, sx: side[0] ? 0.03 : 0.07, sy: 2.4, sz: side[1] ? 0.03 : 0.07 });
    } else if (k === 'mushroom' || k === 'lunahall') {
      if (side && w.v % 5 === 0) add(w.v % 2 ? 'glowCapA' : 'glowCapB', { x: cx + side[0] * 0.62, y: f0 + 0.35 + (w.v % 4) * 0.2, z: cz + side[1] * 0.62, sx: 0.32, sy: 0.12, sz: 0.32 });
    } else if (k === 'ruins') {
      if (side && w.v % 4 === 0) add('moss', { x: cx + side[0] * 0.51, y: f0 + 0.3 + (w.v % 5) * 0.2, z: cz + side[1] * 0.51, sx: side[0] ? 0.04 : 0.6, sy: 0.4, sz: side[1] ? 0.04 : 0.6 });
    } else if (k === 'glacier') {
      if (w.v % 3 === 0) add('iceSpike', { x: cx, y: m.groundAt(cx, cz) + 0.4, z: cz, sx: 0.5, sy: 0.8 + (w.v % 4) * 0.2, sz: 0.5, ry: w.v });
    } else if (k === 'desert') {
    }
  }

  const S = {
    ironOre: [BOX, '#c8ccd4', '#333840'], goldOre: [BOX, '#ffd24a', '#6a4a00'], diaOre: [BOX, '#7fe8ff', '#1a7aa0'],
    caveSpike: [CONE7, '#4a4440'], caveSpikeDark: [CONE7, '#24181a'], lavaCrack: [BOX, '#ff6a1a', '#ff4400', 'flicker'],
    thornVine: [CONE4, '#3a1a4a'], thornGem: [BOX, '#c070ff', '#8030d0', 'flicker'],
    roofTile: [BOX, '#2e3a4a'], wallBand: [BOX, '#f0e6d4'],
    merlon: [BOX, '#6b7d93'], banner: [BOX, '#2a5aa0'],
    royalMerlon: [BOX, '#7a6a8a'], royalBanner: [BOX, '#5a2a8a'], darkSpike: [CONE7, '#1a1620'], darkCrack: [BOX, '#a04aff', '#7a20ff', 'flicker'],
    glowCapA: [BOX, '#4ad8ff', '#1a7aa0', 'flicker'], glowCapB: [BOX, '#ff6ac8', '#a02a80', 'flicker'], moss: [BOX, '#3e5a36'],
    iceCap: [BOX, '#e8f6ff'], iceSpike: [CONE4, '#bfe8ff', '#1a4a6a'],
    sandCap: [BOX, '#d8b670'],
    torchStick: [BOX, '#5a3a1e'], torchFire: [BOX, '#ffb030', '#ff7a00', 'flicker'],
  };
  for (const k in L) { const [g, c, e, tag] = S[k]; batch(world, L[k], g, c, e, tag); }

  // 루나마을 호수
  if (m.lake) { const g = new THREE.Group(); g.position.y = m.floorAt(m.lake.x0, m.lake.y0); world.add(g); buildLake(m, g); }
  buildProps(m, world);

  weather = null; weatherWorld = world;
}
let weatherWorld = null;

function torch(add, x, z, f0 = 0) {
  add('torchStick', { x, y: f0 + 1.0, z, sx: 0.07, sy: 0.4, sz: 0.07 });
  add('torchFire', { x, y: f0 + 1.26, z, sx: 0.14, sy: 0.18, sz: 0.14 });
}

// 마을: 파란 호수 + 작은 폭포
function buildLake(m, world) {
  const r = m.lake; if (!r) return;
  const W = r.x1 - r.x0 + 1, D = r.y1 - r.y0 + 1, cx = r.x0 + W / 2, cz = r.y0 + D / 2;
  mesh(world, BOX, '#7a8a6a', [cx, 0.06, cz], [W, 0.12, D]);
  const water = mesh(world, BOX, '#3a9ad8', [cx, 0.1, cz], [W - 0.5, 0.12, D - 0.5], '#0a3050');
  water.material.transparent = true; water.material.opacity = 0.9;
  // 둘레 돌
  for (let x = r.x0; x <= r.x1; x++) for (const y of [r.y0, r.y1]) mesh(world, ROCK, '#8a8a84', [x + 0.5, 0.12, y + 0.5 + (y === r.y0 ? -0.1 : 0.1)], [0.6, 0.3, 0.5]);
  // 뒤쪽 절벽과 폭포
  const fx = cx, fz = r.y1 + 0.2;
  mesh(world, BOX, '#6a6a62', [fx, 1.2, fz + 0.2], [4.2, 2.4, 1.0]);
  mesh(world, BOX, '#4c9a3e', [fx, 2.45, fz + 0.2], [4.4, 0.15, 1.1]);
  const fall = mesh(world, BOX, '#a8dcff', [fx, 1.2, fz - 0.32], [1.4, 2.3, 0.06], '#2a6a9a');
  fall.material.transparent = true; fall.material.opacity = 0.85;
  const foam = mesh(world, BOX, '#ffffff', [fx, 0.2, fz - 0.6], [1.8, 0.1, 0.6], '#6a8aa0');
  waterfalls.push(fall, foam);
  for (let i = 0; i < 6; i++) mesh(world, BOX, '#ffffff', [fx - 0.6 + i * 0.24, 1.2, fz - 0.36], [0.05, 2.2, 0.01], '#8ab0d0').userData.fallLine = i;
}



// ============================================================
//  날리는 것: 눈, 꽃잎, 불티, 보라 빛
// ============================================================
const WEATHER = {
  winter: { n: 700, color: '#ffffff', size: 0.09, vy: -1.1, sway: 0.5, rise: false },
  maple:  { n: 200, color: '#ffb6d0', size: 0.08, vy: -0.5, sway: 0.9, rise: false },
  dojo:   { n: 160, color: '#ffb6d0', size: 0.08, vy: -0.4, sway: 0.9, rise: false },
  glacier: { n: 500, color: '#ffffff', size: 0.08, vy: -0.9, sway: 0.6, rise: false },
  castle: { n: 600, color: '#ffffff', size: 0.09, vy: -1.2, sway: 0.5, rise: false },
  lava:   { n: 260, color: '#ff8a2a', size: 0.08, vy: 0.9, sway: 0.3, rise: true },
  thorn:  { n: 320, color: '#7fd0ff', size: 0.07, vy: 0.3, sway: 0.6, rise: true },
  desert: { n: 120, color: '#fff6dc', size: 0.06, vy: -0.1, sway: 2.2, rise: false },
  cave:   { n: 90,  color: '#9fd8ff', size: 0.05, vy: -0.1, sway: 0.3, rise: false },
  // ---- 2세계 ----
  lunahall: { n: 160, color: '#ffc0e0', size: 0.06, vy: 0.15, sway: 0.7, rise: true },   // 떠다니는 포자
  mushroom: { n: 380, color: '#8af0ff', size: 0.07, vy: 0.2, sway: 1.0, rise: true },    // 요정 빛·별빛
  darkland: { n: 140, color: '#b08aff', size: 0.05, vy: -0.2, sway: 0.8, rise: false },  // 보라 재
  ruins:    { n: 100, color: '#c8d0ff', size: 0.05, vy: 0.1, sway: 0.5, rise: true },    // 영혼 빛
  royal:    { n: 90,  color: '#ffe8a0', size: 0.05, vy: -0.1, sway: 0.4, rise: true },   // 금빛 먼지
  hongwol:  { n: 220, color: '#ffb6e8', size: 0.08, vy: -0.35, sway: 0.9, rise: false }, // 벚꽃잎
  paradise: { n: 260, color: '#ffb6d0', size: 0.08, vy: -0.45, sway: 0.9, rise: false }, // 벚꽃잎
  sea:      { n: 300, color: '#bfe8ff', size: 0.07, vy: 0.5, sway: 0.6, rise: true },     // 물방울
  mine:     { n: 90,  color: '#9ad8ff', size: 0.05, vy: -0.1, sway: 0.4, rise: false },   // 수정 가루
  oblivion: { n: 260, color: '#c8a8ff', size: 0.06, vy: 0.2, sway: 0.8, rise: true },    // 흩어지는 기억
};
const R = 16, HMAX = 7;
function makeWeather(theme) {
  const W = WEATHER[theme]; if (!W) return null;
  const pos = new Float32Array(W.n * 3), seed = new Float32Array(W.n);
  for (let i = 0; i < W.n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 2 * R; pos[i * 3 + 1] = Math.random() * HMAX; pos[i * 3 + 2] = (Math.random() - 0.5) * 2 * R;
    seed[i] = Math.random() * 6.28;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: W.color, size: W.size, transparent: true, opacity: 0.9, depthWrite: false });
  if (W.rise) mat.blending = THREE.AdditiveBlending;
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return { pts, W, seed, theme };
}

// 매 화면: 날리는 것 움직이기 + 불빛 깜빡임 + 폭포
let weatherTheme = undefined;
export function updateDecor(t, dt, px, pz, ph = 0, theme) {
  updateProps(t, G.flags);
  for (let i = 0; i < flickers.length; i++) flickers[i].emissiveIntensity = 0.8 + 0.35 * Math.sin(t * 9 + i * 1.7) + 0.15 * Math.sin(t * 23 + i);
  for (const f of waterfalls) if (f.material.emissive) f.material.emissiveIntensity = 0.8 + 0.2 * Math.sin(t * 6);
  // 사냥터가 바뀌면 날리는 것도 바꿈
  if (theme !== weatherTheme && weatherWorld) {
    weatherTheme = theme;
    if (weather) { weather.pts.parent && weather.pts.parent.remove(weather.pts); weather.pts.geometry.dispose(); weather.pts.material.dispose(); }
    weather = makeWeather(theme);
    if (weather) weatherWorld.add(weather.pts);
  }
  if (!weather) return;
  const { pts, W, seed } = weather;
  if (!pts.parent) { weatherTheme = undefined; weather = null; return; }
  const a = pts.geometry.attributes.position, p = a.array;
  for (let i = 0; i < seed.length; i++) {
    const j = i * 3;
    p[j] += Math.sin(t * 1.3 + seed[i]) * W.sway * dt;
    p[j + 1] += W.vy * dt * (0.7 + (seed[i] % 1) * 0.6);
    p[j + 2] += Math.cos(t * 1.1 + seed[i]) * W.sway * 0.6 * dt;
    if (p[j + 1] < 0) p[j + 1] += HMAX;
    if (p[j + 1] > HMAX) p[j + 1] -= HMAX;
  }
  a.needsUpdate = true;
  // 주인공 둘레에 계속 있도록: 너무 멀어진 알갱이는 반대편으로
  pts.position.set(0, ph, 0);
  for (let i = 0; i < seed.length; i++) {
    const j = i * 3;
    let dx = p[j] - px, dz = p[j + 2] - pz;
    if (dx > R) p[j] -= 2 * R; else if (dx < -R) p[j] += 2 * R;
    if (dz > R) p[j + 2] -= 2 * R; else if (dz < -R) p[j + 2] += 2 * R;
  }
}
