// 3D 땅: 칸 꼭짓점 높이(maps.js의 cH)를 이어 붙인 매끈한 땅 그물 + 층 무늬가 있는 큰 바위 절벽 + 땅 밑 천장
// 칸 줄이나 칸 무늬 없이, 넓은 면에 은은한 색 변화만 줌. 조각(24×24칸)마다 한 덩어리
import * as THREE from 'three';
import { T, AREAS, AREA_IDS, noise2 } from './maps.js';
import { TH, CHUNK } from './floortex.js';

const SEA = -0.6;          // 바다(섬 둘레) 높이
let chunks = [], m = null, group = null, mainMat, lavaMat;
let col = null;            // 칸마다 땅 색 (r,g,b)

// 바닥 칠하기(길·돌판·물·용암 …) 색. maps.js의 P 번호
const PAINT = { 1: '#8d6c45', 2: '#9c9ea4', 3: '#ff7a1a', 4: '#3a9ce8', 5: '#3a9ce8', 6: '#8f653a', 7: '#a82a2a', 8: '#6aa8d2', 9: '#e8eef4', 10: '#1a48b0', 11: '#686f7e', 12: '#ece2c6' };
const _c = new THREE.Color();
const hex = (c) => { _c.set(c); return [_c.r, _c.g, _c.b]; };
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const fr = (v) => v - Math.floor(v);
const rnd = (k) => fr(Math.sin(k * 12.9898 + 4.1) * 43758.5453);

function drawn(x, y) { return x >= 0 && y >= 0 && x < m.w && y < m.h && m.wd[y * m.w + x] <= 4; }

function tileColor(i, x, y) {
  const th = TH[m.themeAt(x, y)] || TH.grass;
  const t = m.tiles[i], pc = m.paint[i];
  const n1 = noise2(x * 0.07, y * 0.07, 1), n2 = noise2(x * 0.21, y * 0.21, 2);
  let c;
  if (t === T.WALL && !m.houseTile.has(i)) c = mix(hex(th.top || th.wall), hex(th.top2 || th.wall2), n1);
  else if (pc) c = hex(PAINT[pc] || '#888');
  else if (t === T.LIQUID) c = hex('#2a8fe0');
  else c = mix(mix(hex(th.floor[0]), hex(th.floor[1]), n1), hex(th.floor[2]), n2 * 0.7);
  const k = pc === 3 ? 1 : 0.95 + 0.1 * noise2(x * 0.33, y * 0.33, 3);
  return [c[0] * k, c[1] * k, c[2] * k];
}

export function buildTerrain(map, world) {
  m = map;
  for (const c of chunks) for (const o of c.meshes) { o.geometry.dispose(); o.parent && o.parent.remove(o); }
  chunks = [];
  group = new THREE.Group();
  world.add(group);
  mainMat ||= new THREE.MeshLambertMaterial({ vertexColors: true });
  lavaMat ||= new THREE.MeshBasicMaterial({ vertexColors: true });
  const N = m.w * m.h;
  col = new Float32Array(N * 3);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = y * m.w + x;
    if (m.wd[i] > 5) continue;
    const c = tileColor(i, x, y);
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  for (let Y0 = 0; Y0 < m.h; Y0 += CHUNK) for (let X0 = 0; X0 < m.w; X0 += CHUNK) {
    const c = buildChunk(X0, Y0, CHUNK);
    if (c) chunks.push(c);
  }
  buildSea();
}

// 꼭짓점 (cx,cy)의 실제 자리 (절벽 모서리는 살짝 비틀어짐)
function cp(cx, cy) { const c = (cy * (m.w + 1) + cx) * 2; return [cx + m.cJ[c], cy + m.cJ[c + 1]]; }
const CX = [0, 1, 1, 0], CY = [0, 0, 1, 1];          // 칸 꼭짓점 k의 자리 (왼위, 오른위, 오른아래, 왼아래)
const QX = [-1, 0, -1, 0], QY = [-1, -1, 0, 0], SLOT = [2, 3, 1, 0];

// 꼭짓점 색: 같은 높이로 이어진 칸들의 색 평균 (길 가장자리가 부드럽게 섞임)
function cornerColor(i, x, y, k) {
  const h = m.cH[i * 4 + k], cls = m.clsOf(i), cx = x + CX[k], cy = y + CY[k];
  let r = 0, g = 0, b = 0, n = 0;
  for (let q = 0; q < 4; q++) {
    const tx = cx + QX[q], ty = cy + QY[q];
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) continue;
    const j = ty * m.w + tx;
    if (m.wd[j] > 5 || m.clsOf(j) !== cls || Math.abs(m.cH[j * 4 + SLOT[q]] - h) > 0.01) continue;
    r += col[j * 3]; g += col[j * 3 + 1]; b += col[j * 3 + 2]; n++;
  }
  return n ? [r / n, g / n, b / n] : [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]];
}

// 옆면 방향 d: [내 꼭짓점 a, b], [옆 칸의 같은 꼭짓점 a, b]
const SIDE = [
  { dx: 1, dy: 0, a: 2, b: 1, na: 3, nb: 0 },   // 오른쪽
  { dx: -1, dy: 0, a: 0, b: 3, na: 1, nb: 2 },  // 왼쪽
  { dx: 0, dy: 1, a: 3, b: 2, na: 0, nb: 1 },   // 아래(+y)
  { dx: 0, dy: -1, a: 1, b: 0, na: 2, nb: 3 },  // 위(-y)
];

function buildChunk(X0, Y0, CS) {
  const W = m.w;
  const L = { p: [], c: [] }, LV = { p: [], c: [] };
  let any = false;
  const tri = (A, p1, p2, p3, c1, c2, c3) => { A.p.push(...p1, ...p2, ...p3); A.c.push(...c1, ...c2, ...c3); };
  // 세로 면: 점 a·b(바닥 높이 a0·b0, 위 높이 a1·b1). 바위면 층 무늬, 위쪽 가장자리에 풀·눈 테두리
  const face = (pa, pb, a0, b0, a1, b1, rock, th, lip, seed) => {
    const hTop = Math.max(a1, b1), hBot = Math.min(a0, b0), tall = hTop - hBot;
    if (tall < 0.01) return;
    const base = rock ? [hex(th.wall), hex(th.wall2)] : null;
    const lipC = lip ? hex(th.top || th.floor[0]).map(v => v * 0.82) : null;
    const lipF = lip && tall > 0.6 ? Math.min(0.45, 0.32 / Math.max(a1 - a0, b1 - b0, 0.01)) : 0;
    const n = rock ? Math.max(1, Math.min(12, Math.ceil(tall / 1.5))) : 1;
    const seg = (f0, f1, c) => {
      const A0 = a0 + (a1 - a0) * f0, B0 = b0 + (b1 - b0) * f0, A1 = a0 + (a1 - a0) * f1, B1 = b0 + (b1 - b0) * f1;
      tri(L, [pa[0], A0, pa[1]], [pb[0], B0, pb[1]], [pb[0], B1, pb[1]], c, c, c);
      tri(L, [pa[0], A0, pa[1]], [pb[0], B1, pb[1]], [pa[0], A1, pa[1]], c, c, c);
    };
    const top = 1 - lipF;
    for (let s = 0; s < n; s++) {
      const f0 = top * s / n, f1 = top * (s + 1) / n;
      const mid = (a0 + b0 + (a1 - a0 + b1 - b0) * (f0 + f1) / 2) / 2;
      let c;
      if (rock) {
        const band = Math.floor(mid / 1.5);
        c = mix(base[0], base[1], rnd(band * 3 + seed));
        const k = (0.82 + 0.22 * rnd(band + 17)) * (0.72 + 0.28 * Math.min(1, (mid - hBot) / 3));
        c = c.map(v => v * k);
      } else c = hex(th.floor[0]).map(v => v * 0.62);
      seg(f0, f1, c);
    }
    if (lipF) seg(top, 1, lipC);
  };
  for (let y = Y0; y < Math.min(m.h, Y0 + CS); y++) for (let x = X0; x < Math.min(W, X0 + CS); x++) {
    if (!drawn(x, y)) continue;
    const i = y * W + x, t = m.tiles[i];
    const h = [m.cH[i * 4], m.cH[i * 4 + 1], m.cH[i * 4 + 2], m.cH[i * 4 + 3]];
    if (isNaN(h[0] + h[1] + h[2] + h[3])) continue;
    any = true;
    const th = TH[m.themeAt(x, y)] || TH.grass;
    const P4 = [cp(x, y), cp(x + 1, y), cp(x + 1, y + 1), cp(x, y + 1)];
    const C4 = [0, 1, 2, 3].map(k => cornerColor(i, x, y, k));
    const V = (k) => [P4[k][0], h[k], P4[k][1]];
    const A = t === T.LIQUID && m.paint[i] === 3 ? LV : L;
    tri(A, V(0), V(3), V(2), C4[0], C4[3], C4[2]);
    tri(A, V(0), V(2), V(1), C4[0], C4[2], C4[1]);
    // 옆면: 옆 칸이 더 낮으면 그 사이를 세로 면으로 막음
    const cls = m.clsOf(i);
    const rockTile = cls === 1;
    for (const S of SIDE) {
      const nx = x + S.dx, ny = y + S.dy;
      let na, nb;
      if (drawn(nx, ny)) { const j = ny * W + nx; na = m.cH[j * 4 + S.na]; nb = m.cH[j * 4 + S.nb]; if (isNaN(na)) na = SEA - 0.5; if (isNaN(nb)) nb = SEA - 0.5; }
      else na = nb = Math.min(SEA - 0.5, h[S.a], h[S.b]);
      const a1 = h[S.a], b1 = h[S.b], a0 = Math.min(a1, na), b0 = Math.min(b1, nb);
      if (a1 - a0 + b1 - b0 < 0.02) continue;
      const drop = Math.max(a1 - a0, b1 - b0);
      const rock = rockTile || drop > 0.8;
      face(P4[S.a], P4[S.b], a0, b0, a1, b1, rock, th, !!th.top && t !== T.LIQUID, (x * 7 + y * 13) % 5);
    }
    // 천장 (땅 밑·굴·피라미드 안): 아래를 보는 면 + 위 뚜껑 + 뚜껑 옆면
    if (!isNaN(m.roofB[i])) {
      const rb = m.roofB[i], rt = m.roofT[i];
      const cr = hex(th.wall).map(c => c * 0.55), cap = hex(th.top || th.wall2);
      const U = (k, hh) => [P4[k][0], hh, P4[k][1]];
      tri(L, U(0, rb), U(2, rb), U(3, rb), cr, cr, cr);
      tri(L, U(0, rb), U(1, rb), U(2, rb), cr, cr, cr);
      tri(L, U(0, rt), U(3, rt), U(2, rt), cap, cap, cap);
      tri(L, U(0, rt), U(2, rt), U(1, rt), cap, cap, cap);
      for (const S of SIDE) {
        const nx = x + S.dx, ny = y + S.dy;
        const j = ny * W + nx, ok = drawn(nx, ny);
        const nT = ok ? (isNaN(m.roofT[j]) ? Math.max(m.cH[j * 4 + S.na], m.cH[j * 4 + S.nb]) : m.roofT[j]) : SEA - 0.5;
        if (nT < rt - 0.01) face(P4[S.a], P4[S.b], Math.max(nT, rb), Math.max(nT, rb), rt, rt, true, th, false, 2);
        if (ok) { const nbR = m.roofB[j]; if (!isNaN(nbR) && nbR > rb + 0.01) face(P4[S.a], P4[S.b], rb, rb, nbR, nbR, true, th, false, 3); }
      }
    }
  }
  if (!any) return null;
  const c = { X0, Y0, meshes: [] };
  const mk = (A, mat, shadow) => {
    if (!A.p.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(A.c, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mat);
    o.receiveShadow = true; o.castShadow = shadow;
    group.add(o); c.meshes.push(o);
  };
  mk(L, mainMat, true);
  mk(LV, lavaMat, false);
  return c;
}

// 바다: 땅 위 사냥터가 아닌 곳 (땅 밑 사냥터 위도 바다로 덮음)
function buildSea() {
  const W = m.w, H = m.h;
  const land = new Uint8Array(W * H);
  for (const id of AREA_IDS) {
    if (AREAS[id].under) continue;
    const r = m.areaRect[id];
    for (let y = Math.max(0, r.y0 - 2); y <= Math.min(H - 1, r.y1 + 2); y++) for (let x = Math.max(0, r.x0 - 2); x <= Math.min(W - 1, r.x1 + 2); x++) land[y * W + x] = 1;
  }
  for (let i = 0; i < W * H; i++) if (m.tiles[i] !== T.WALL && m.hgt[i] > SEA) land[i] = 1;
  const p = [];
  const quad = (x0, y0, x1, y1) => p.push(x0, SEA, y0, x0, SEA, y1, x1, SEA, y1, x0, SEA, y0, x1, SEA, y1, x1, SEA, y0);
  for (let y = 0; y < H; y++) {
    let x = 0;
    while (x < W) {
      if (land[y * W + x]) { x++; continue; }
      const s = x; while (x < W && !land[y * W + x]) x++;
      quad(s, y, x, y + 1);
    }
  }
  const F = 500;
  quad(-F, -F, W + F, 0); quad(-F, H, W + F, H + F); quad(-F, 0, 0, H); quad(W, 0, W + F, H);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const n = new Float32Array(p.length); for (let k = 1; k < n.length; k += 3) n[k] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const seaMat = new THREE.MeshLambertMaterial({ color: '#2f7fc8', emissive: new THREE.Color('#0a2a4a') }); seaMat.userData.water = true;
  const sea = new THREE.Mesh(g, seaMat);
  group.add(sea);
}

// (예전에는 가까운 조각에 바닥 그림을 붙였음. 이제 색이 꼭짓점에 들어 있어서 할 일 없음)
export function updateTerrain() {}
