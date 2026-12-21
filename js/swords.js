// 검 20개 모양 (블록으로 만듦)
// 손잡이 끝이 x = 0, 날 끝이 +x 쪽. 날의 넓은 면은 x–z 평면 (y가 두께)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WEAPONS } from './data.js';

// 손잡이·날밑 조각은 모서리를 살짝 깎은 상자 (빛이 모서리에 맺혀서 덜 밋밋함)
const BOX = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);

// 날: 평평한 판 모양(x = 길이, y = 폭)을 두께만큼 밀어내고 가장자리를 비스듬히 깎음 → 날이 선 것처럼 보임
// 결과 기하: x = 길이, z = 폭, y = 두께 (가운데가 y = 0)
function bladeGeo(shape, t, w) {
  const bev = Math.min(w * 0.3, 0.03);
  const core = Math.max(0.004, t * 0.35);
  const g = new THREE.ExtrudeGeometry(shape, { depth: core, bevelEnabled: true, bevelThickness: (t - core) / 2, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 10 });
  g.translate(0, 0, -core / 2);
  g.rotateX(Math.PI / 2);   // 판의 y → 세계 z(폭), 밀어낸 쪽 → 세계 y(두께)
  g.computeVertexNormals();
  return g;
}

class Kit {
  constructor(opt) { this.g = new THREE.Group(); this.mats = []; this.geos = []; this.parts = []; this.anim = []; this.fog = opt.fog !== false; }
  // 직접 만든 기하로 조각 하나
  mesh(geo, color, emis) {
    const mat = new THREE.MeshLambertMaterial({ color, fog: this.fog });
    if (emis) mat.emissive = new THREE.Color(emis);
    mat.userData.base = mat.emissive.clone();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    this.g.add(m); this.mats.push(mat); this.geos.push(geo);
    return m;
  }
  // 상자 하나: 길이(x) · 두께(y) · 폭(z)
  b(w, h, d, x, y, z, color, emis, rot) {
    const mat = new THREE.MeshLambertMaterial({ color, fog: this.fog });
    if (emis) mat.emissive = new THREE.Color(emis);
    mat.userData.base = mat.emissive.clone();
    const m = new THREE.Mesh(BOX, mat);
    m.scale.set(w, h, d); m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
    m.castShadow = true;
    this.g.add(m); this.mats.push(mat);
    return m;
  }
  // 손잡이 (+ 감은 끈)
  handle(len, color, wrap, thick = 0.05, bands = 3) {
    this.b(len, thick, thick, len / 2, 0, 0, color);
    if (wrap) for (let i = 0; i < bands; i++) this.b(0.025, thick + 0.012, thick + 0.012, len * (i + 0.7) / (bands + 0.4), 0, 0, wrap);
    return len;
  }
  pommel(size, color, emis) { return this.b(size, size, size, -size * 0.3, 0, 0, color, emis); }
  guard(x, width, color, thick = 0.05, len = 0.045) { return this.b(len, thick, width, x, 0, 0, color); }
  // 곧은 날: x0에서 len만큼, 끝은 매끈하게 좁아짐 (tip: point 뾰족 · round 둥긂 · chisel 비스듬히 잘림)
  blade(x0, len, w, color, o = {}) {
    const t = o.thick || 0.035, h = w / 2;
    const tipL = o.tip === 'chisel' ? w * 0.6 : o.tip === 'round' ? w * 0.9 : w * 1.6;
    const body = len - tipL;
    const sh = new THREE.Shape();
    sh.moveTo(0, -h); sh.lineTo(body, -h);
    if (o.tip === 'round') sh.quadraticCurveTo(len, -h, len, 0), sh.quadraticCurveTo(len, h, body, h);
    else if (o.tip === 'chisel') sh.lineTo(len, -h * 0.2), sh.lineTo(len - tipL * 0.15, h * 0.25), sh.lineTo(body, h);
    else sh.quadraticCurveTo(body + tipL * 0.55, -h * 0.9, len, 0), sh.quadraticCurveTo(body + tipL * 0.55, h * 0.9, body, h);
    sh.lineTo(0, h); sh.lineTo(0, -h);
    const m = this.mesh(bladeGeo(sh, t, w), color, o.emis);
    m.position.x = x0;
    this.parts.push(m);
    // 가운데 홈 · 날 가장자리 빛줄
    if (o.fuller) this.b(body * 0.85, t + 0.008, w * 0.2, x0 + body * 0.45, 0, 0, o.fuller, o.fullerEmis);
    if (o.edge) for (const sd of [-1, 1]) this.b(body * 0.97, t * 0.85, 0.014, x0 + body * 0.485, 0, sd * (h - 0.012), o.edge, o.edgeEmis);
    return x0 + len;
  }
  // 휜 날 (카타나·단검): 가운데 줄을 조금씩 꺾으며 매끈한 판으로 만듦, 끝은 날 쪽이 올라가며 뾰족
  curved(x0, len, w, color, curve, o = {}) {
    const n = 16, seg = len / n, t = o.thick || 0.03;
    const pts = [];
    let x = x0, z = 0, a = 0;
    for (let i = 0; i <= n; i++) {
      pts.push({ x, z, a });
      if (i < n) { x += Math.cos(a) * seg; z += Math.sin(a) * seg; a += curve / n; }
    }
    const width = (i) => { const f = i / n; return f < 0.8 ? w : w * Math.max(0, (1 - f) / 0.2); };
    // 등(+쪽)은 끝까지 곧게, 날(-쪽)이 끝에서 올라감
    const L = [], R = [];
    pts.forEach((p, i) => {
      const nx = -Math.sin(p.a), nz = Math.cos(p.a), ww = width(i);
      L.push([p.x + nx * w / 2, p.z + nz * w / 2]);
      R.push([p.x - nx * (ww - w / 2), p.z - nz * (ww - w / 2)]);
    });
    const sh = new THREE.Shape();
    sh.moveTo(R[0][0] - x0, R[0][1]);
    for (const [px, pz] of R) sh.lineTo(px - x0, pz);
    for (let i = L.length - 1; i >= 0; i--) sh.lineTo(L[i][0] - x0, L[i][1]);
    sh.closePath();
    const m = this.mesh(bladeGeo(sh, t, w), color, o.emis);
    m.position.x = x0;
    this.parts.push(m);
    if (o.edge) for (let i = 0; i < n * 0.8; i++) {
      const p = pts[i], q = pts[i + 1], cx = (p.x + q.x) / 2, cz = (p.z + q.z) / 2, nx = -Math.sin(p.a), nz = Math.cos(p.a);
      this.b(seg * 1.05, t * 0.85, 0.012, cx - nx * (w / 2 - 0.01), 0, cz - nz * (w / 2 - 0.01), o.edge, o.edgeEmis, [0, -p.a, 0]);
    }
    const e = pts[n];
    return { x: e.x, z: e.z, a: e.a };
  }
}

const G_ = '#e8c45a'; // 금색

const BUILD = {
  // 곡괭이: 긴 나무 자루 끝에 양쪽으로 휜 푸른 마나 날
  '마나 곡괭이 I'(k) {
    const h = k.handle(0.72, '#6b4a2a', '#3a2a1a', 0.05, 2);
    k.b(0.1, 0.08, 0.1, h, 0, 0, '#2a3a5a');
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.parts.push(k.b(0.07, 0.05, 0.1, h - i * 0.035, 0, s * (0.08 + i * 0.08), '#6ad0ff', i === 3 ? '#2a8ae0' : null));
  },
  '나무 검'(k) {
    k.pommel(0.05, '#5a3a1e');
    const h = k.handle(0.17, '#5a3a1e', '#c8b07a');
    k.guard(h, 0.17, '#7a5030', 0.05);
    k.blade(h + 0.02, 0.74, 0.09, '#b07a43', { tip: 'round', thick: 0.045 });
    for (const z of [-0.018, 0.02]) k.b(0.55, 0.05, 0.008, h + 0.32, 0, z, '#8a5a30'); // 나뭇결
  },
  '돌 검'(k) {
    k.pommel(0.07, '#6a6a64');
    const h = k.handle(0.17, '#4a3a2a', '#6a6a6a');
    k.b(0.08, 0.09, 0.22, h, 0, 0, '#7a7a74');
    k.blade(h + 0.03, 0.74, 0.13, '#9a9a96', { tip: 'chisel', thick: 0.065 });
    // 울퉁불퉁한 돌 조각과 이 빠진 자국
    for (const [x, z, s] of [[0.32, 0.06, 0.05], [0.5, -0.06, 0.06], [0.66, 0.055, 0.045], [0.78, -0.05, 0.04], [0.42, 0, 0.04]])
      k.b(s, 0.075, s, h + x, 0, z, '#80807a');
    k.b(0.05, 0.07, 0.03, h + 0.6, 0, 0.07, '#5a5a56');
  },
  '철 검'(k) {
    k.pommel(0.055, '#aab0b8');
    const h = k.handle(0.17, '#3a2a1a', '#888');
    k.guard(h, 0.22, '#aab0b8', 0.05);
    k.blade(h + 0.02, 0.84, 0.085, '#cfd6dd', { fuller: '#9aa4ae' });
  },
  '왕의 검'(k) {
    k.pommel(0.07, G_); k.b(0.035, 0.08, 0.035, -0.06, 0, 0, '#c02030', '#500010');
    const h = k.handle(0.18, '#8a1a1a', G_);
    k.guard(h, 0.3, G_, 0.06, 0.05);
    for (const s of [-1, 1]) k.b(0.06, 0.06, 0.04, h + 0.04, 0, s * 0.15, G_); // 끝이 말린 날밑
    k.b(0.05, 0.08, 0.06, h, 0, 0, '#c02030', '#500010');                    // 붉은 보석
    k.blade(h + 0.03, 0.88, 0.11, '#e8eef4', { fuller: G_, edge: '#ffffff' });
  },
  '고블린의 분노'(k) {
    const L = 1.25;
    k.b(L, 0.045, 0.045, L / 2, 0, 0, '#6b4a2a');
    for (const x of [0.15, 0.45, 0.8]) k.b(0.06, 0.055, 0.055, x, 0, 0, '#3a5a2a');
    k.b(0.05, 0.07, 0.07, L - 0.02, 0, 0, '#e8e0cc'); // 뼈 고리
    k.blade(L + 0.02, 0.32, 0.12, '#7cae4a', { tip: 'point', thick: 0.04 });
    for (const [x, s] of [[0.06, 1], [0.12, -1], [0.18, 1]]) k.b(0.05, 0.035, 0.06, L + x, 0, s * 0.08, '#5a8a32', null, [0, s * 0.6, 0]); // 들쭉날쭉한 날
    for (const s of [-1, 1]) k.b(0.12, 0.02, 0.04, L - 0.08, -0.05, s * 0.05, '#c03030', null, [0, s * 0.5, -0.5]); // 깃털
  },
  '샌드 단검'(k) {
    k.pommel(0.045, '#b08850');
    const h = k.handle(0.13, '#e6dcc0', '#c8a870', 0.045, 4);
    k.guard(h, 0.13, '#b08850', 0.04);
    k.curved(h + 0.02, 0.44, 0.08, '#e6c98a', 0.5, { edge: '#fff2cc' });
  },
  '강철 대검'(k) {
    k.pommel(0.08, '#5a6a80');
    const h = k.handle(0.3, '#2a2a3a', '#5a6a8a', 0.06, 5);
    k.guard(h, 0.42, '#5a6a80', 0.07, 0.06);
    for (const s of [-1, 1]) k.b(0.08, 0.08, 0.06, h, 0, s * 0.21, '#46546a');
    k.blade(h + 0.04, 1.15, 0.2, '#86a9cc', { thick: 0.055, fuller: '#5a7a9a', edge: '#b8d0e6' });
  },
  '맹세의 검'(k) {
    k.pommel(0.06, G_);
    const h = k.handle(0.18, '#f0f0ff', G_);
    k.guard(h, 0.14, '#ffffff', 0.05);
    for (const s of [-1, 1]) {                               // 날개 모양 날밑
      k.b(0.04, 0.04, 0.16, h - 0.04, 0, s * 0.13, '#ffffff', null, [0, s * 0.5, 0]);
      k.b(0.035, 0.045, 0.1, h - 0.09, 0, s * 0.2, G_, null, [0, s * 0.9, 0]);
    }
    k.blade(h + 0.03, 0.9, 0.1, '#f6f6ff', { edge: G_, emis: '#202030' });
  },
  '미라 학살자'(k) {
    const L = 0.8;
    k.b(L, 0.05, 0.05, L / 2, 0, 0, '#6b5a3a');
    for (let i = 0; i < 6; i++) k.b(0.04, 0.06, 0.06, 0.08 + i * 0.1, 0, 0, '#e8e0c8', null, [0.3 * (i % 2 ? 1 : -1), 0, 0]);
    k.b(0.25, 0.012, 0.03, 0.35, -0.04, 0.05, '#e8e0c8', null, [0, 0.4, 0.4]);   // 풀린 붕대
    // 반달 도끼날
    const cx = L - 0.08;
    k.b(0.14, 0.05, 0.08, cx, 0, 0.05, '#8a8270');
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.28;
      k.parts.push(k.b(0.07, 0.035, 0.07, cx + Math.sin(a) * 0.16, 0, 0.1 + Math.cos(a) * 0.16, '#d9cfab', null, [0, a, 0]));
    }
    k.b(0.3, 0.036, 0.13, cx, 0, 0.17, '#c8c0a8');
    k.b(0.08, 0.04, 0.08, cx, 0, -0.06, '#8a8270', null, [0, 0.78, 0]); // 뒤쪽 가시
  },
  '데저트의 전설'(k) {
    k.b(0.06, 0.06, 0.06, -0.02, 0, 0, '#5ff0ff', '#0a5a6a');
    const h = k.handle(0.18, '#3a2a10', G_);
    k.guard(h, 0.18, G_, 0.06);
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.12, h + 0.03, 0, s * 0.13, G_, null, [0, -s * 0.5, 0]); // 앞으로 휜 날밑
    k.b(0.05, 0.08, 0.06, h, 0, 0, '#5ff0ff', '#0a5a6a');
    k.blade(h + 0.03, 0.96, 0.12, '#e6bd52', { fuller: '#5ff0ff', fullerEmis: '#0a6a7a', edge: '#fff0b0' });
  },
  '골렘 파괴자'(k) {
    const L = 0.75;
    k.b(L, 0.06, 0.06, L / 2, 0, 0, '#6a6a64');
    for (const x of [0.12, 0.3]) k.b(0.05, 0.07, 0.07, x, 0, 0, '#4a4a44');
    const cx = L - 0.06;
    for (const s of [-1, 1]) {                                     // 양날 돌도끼
      k.parts.push(k.b(0.22, 0.09, 0.2, cx, 0, s * 0.13, '#8d8d84'));
      k.b(0.26, 0.07, 0.05, cx, 0, s * 0.24, '#a0a098');
    }
    k.b(0.12, 0.1, 0.12, cx, 0, 0, '#6a6a64');
    for (const [x, z, c] of [[-0.05, 0.1, '#ffd24a'], [0.05, -0.15, '#7ad8ff'], [0.06, 0.18, '#cfd6dd'], [-0.06, -0.09, '#ffd24a']])
      k.b(0.035, 0.1, 0.035, cx + x, 0, z, c, c === '#7ad8ff' ? '#1a4a6a' : null);
  },
  '마그마 대검'(k) {
    k.pommel(0.08, '#2a1a14');
    const h = k.handle(0.28, '#1a1010', '#3a2018', 0.06, 4);
    k.b(0.08, 0.09, 0.36, h, 0, 0, '#2a1a14');
    k.b(0.04, 0.1, 0.06, h, 0, 0, '#ff7a2a', '#ff5a00');
    k.blade(h + 0.04, 1.12, 0.2, '#3a2420', { thick: 0.06, fuller: '#ff7a2a', fullerEmis: '#ff5a00' });
    for (const [x, z, l] of [[0.3, 0.06, 0.12], [0.55, -0.06, 0.15], [0.8, 0.05, 0.1]]) k.b(l, 0.065, 0.015, h + x, 0, z, '#ffb040', '#ff6a00', [0, 0.6, 0]);
    k.embers = { from: h + 0.1, to: h + 1.1, color: '#ffb040', emis: '#ff6a00' };
  },
  '카타나'(k) {
    k.b(0.04, 0.055, 0.055, -0.01, 0, 0, '#c9a43a');
    k.b(0.26, 0.05, 0.05, 0.13, 0, 0, '#222');
    for (let i = 0; i < 6; i++) k.b(0.03, 0.058, 0.058, 0.03 + i * 0.04, 0, 0, '#f2f2fa', null, [0.78, 0, 0]); // 마름모 끈
    for (const r of [0, 0.78]) k.b(0.02, 0.13, 0.13, 0.27, 0, 0, '#3a3a3a', null, [r, 0, 0]); // 동그란 날밑
    k.b(0.022, 0.14, 0.14, 0.27, 0, 0, G_, null, [0.39, 0, 0]);
    k.curved(0.29, 1.0, 0.065, '#f2f2fa', 0.28, { edge: '#ffffff', thick: 0.025 });
  },
  '일렉트릭 아이서'(k) {
    k.pommel(0.06, '#7ad8ff', '#1a5a7a');
    const h = k.handle(0.2, '#1a3a5a', '#7ad8ff');
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.16, h, 0, s * 0.08, '#bfefff', '#1a4a6a', [0, s * 0.5, 0]); // 얼음 날밑
    k.blade(h + 0.03, 0.95, 0.11, '#7ad8ff', { emis: '#1a5a7a', edge: '#e0f8ff' });
    let z = 0; // 번개 무늬
    for (let i = 0; i < 7; i++) { const nz = i % 2 ? 0.025 : -0.025; k.b(0.12, 0.04, 0.012, h + 0.12 + i * 0.1, 0, (z + nz) / 2, '#ffffaa', '#aaaa30', [0, (nz - z) * 6, 0]); z = nz; }
    k.sparks = { from: h + 0.1, to: h + 0.95, color: '#e0f8ff', emis: '#5ab8ff' };
  },
  '선혈도'(k) {
    k.b(0.04, 0.055, 0.055, -0.01, 0, 0, '#5a0a0a');
    k.b(0.24, 0.05, 0.05, 0.12, 0, 0, '#111');
    for (let i = 0; i < 5; i++) k.b(0.03, 0.058, 0.058, 0.03 + i * 0.045, 0, 0, '#7a0a0a', null, [0.78, 0, 0]);
    for (const r of [0, 0.78]) k.b(0.02, 0.13, 0.13, 0.25, 0, 0, '#111', null, [r, 0, 0]);
    const end = k.curved(0.27, 0.98, 0.075, '#c42a2a', 0.3, { emis: '#5a0a0a', edge: '#ff6a6a', edgeEmis: '#6a1010' });
    k.drip = { x: end.x - 0.05, z: end.z };
  },
  '냉기의 검'(k) {
    k.pommel(0.06, '#bfefff');
    const h = k.handle(0.18, '#8ab0d0', '#ffffff');
    for (const s of [-1, 1]) for (const a of [0.3, 0.9]) k.b(0.03, 0.03, 0.12, h, 0, s * 0.06, '#dff6ff', '#2a5a7a', [0, s * a, 0]);
    k.blade(h + 0.02, 0.88, 0.1, '#a6ecff', { emis: '#1a4a6a', edge: '#ffffff' });
    for (const m of k.parts) { m.material.transparent = true; m.material.opacity = 0.82; }
    for (const [a, s] of [[0, 0.07], [0.8, 0.05], [-0.8, 0.05], [1.6, 0.04]]) k.b(s, s, s, h + 0.9 + Math.cos(a) * 0.03, 0, Math.sin(a) * 0.04, '#ffffff', '#4a8aaa', [a, a, 0]); // 끝 얼음 결정
  },
  '툰드라의 기회'(k) {
    k.pommel(0.06, '#6a4a2a');
    k.b(0.2, 0.075, 0.075, 0.1, 0, 0, '#f4f4f0');                   // 흰 털 손잡이
    for (const x of [0.04, 0.1, 0.16]) k.b(0.02, 0.085, 0.085, x, 0, 0, '#d8d8d0');
    const h = 0.2;
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.12, h, 0, s * 0.07, '#e8e0cc', null, [0, -s * 0.4, 0]); // 이빨 날밑
    k.blade(h + 0.03, 0.9, 0.12, '#bfefff', { edge: '#ffffff' });
    for (let i = 0; i < 7; i++) k.b(0.04, 0.032, 0.04, h + 0.15 + i * 0.1, 0, 0.065, '#bfefff', null, [0, 0.78, 0]); // 톱니
  },
  '여명의 손길'(k) {
    k.pommel(0.06, '#ffd24a', '#6a4a00');
    const h = k.handle(0.18, '#c8a040', '#ffffff');
    k.b(0.03, 0.16, 0.16, h, 0, 0, '#ffd24a', '#6a4a00');           // 해 모양 날밑
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.b(0.02, 0.03, 0.12, h, Math.sin(a) * 0.11, Math.cos(a) * 0.11, '#ffe9a0', '#6a5010', [a, 0, 0]); }
    k.blade(h + 0.03, 0.95, 0.1, '#ffe9a0', { emis: '#6a5010', fuller: '#ffffff', fullerEmis: '#aa9050' });
    k.dust = { from: h + 0.1, to: h + 0.95, color: '#fff4c0', emis: '#ffd24a' };
  },
  '저주받은 눈'(k) {
    k.pommel(0.06, '#2a1040');
    const h = k.handle(0.2, '#2a1040', '#9b5aff');
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.14, h - 0.01, 0, s * 0.1, '#3a1060', null, [0, s * 0.7, 0]); // 뾰족 날밑
    k.b(0.11, 0.11, 0.11, h, 0, 0, '#f0eef0');                        // 눈알
    k.b(0.02, 0.07, 0.07, h + 0.055, 0, 0, '#9b5aff', '#3a1070');
    k.pupil = k.b(0.02, 0.035, 0.035, h + 0.066, 0, 0, '#000000');
    k.blade(h + 0.06, 0.92, 0.11, '#9b5aff', { emis: '#3a1070', edge: '#d0a0ff' });
    for (const [x, z, a] of [[0.25, 0.02, 0.4], [0.45, -0.02, -0.5], [0.65, 0.015, 0.3]]) k.b(0.12, 0.04, 0.01, h + x, 0, z, '#2a0040', null, [0, a, 0]); // 핏줄
  },
  '겨울성의 재보'(k) {
    const L = 1.35;
    k.b(L, 0.045, 0.045, L / 2, 0, 0, '#2a4a7a');
    for (const x of [0.1, 0.5, 0.9, L - 0.03]) k.b(0.04, 0.06, 0.06, x, 0, 0, '#cfd6dd');
    k.blade(L + 0.02, 0.46, 0.14, '#5fd0ff', { emis: '#104a7a', edge: '#e0f8ff' });
    for (const s of [-1, 1]) k.b(0.16, 0.03, 0.04, L + 0.06, 0, s * 0.1, '#5fd0ff', '#104a7a', [0, s * 0.6, 0]); // 양옆 갈래
    k.orbit = { x: L + 0.22, r: 0.16, color: '#e0f8ff', emis: '#3a8aba' };
  },
  // ---- 2세계 ----
  // 다크파이어: 검은 날에 보라 불꽃
  '다크파이어'(k) {
    k.pommel(0.07, '#2a2232', '#1a0a2a');
    const h = k.handle(0.2, '#1a1620', '#8a2aff');
    for (const s of [-1, 1]) k.b(0.06, 0.05, 0.13, h, 0, s * 0.08, '#2a2232', null, [0, s * 0.5, 0]);
    k.blade(h + 0.03, 0.98, 0.13, '#2a2232', { emis: '#140a20', edge: '#b04aff', edgeEmis: '#7a20ff', fuller: '#8a2aff', fullerEmis: '#5a10c0' });
    k.embers = { from: h + 0.1, to: h + 1.0, color: '#d08aff', emis: '#8a2aff' };
  },
  // 저주혈검: 검붉은 날, 핏방울
  '저주혈검'(k) {
    k.pommel(0.07, '#3a0a14', '#2a0008');
    const h = k.handle(0.2, '#2a0a10', '#7a0a1a');
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.15, h - 0.01, 0, s * 0.1, '#4a0a1a', null, [0, s * 0.8, 0]);
    k.b(0.07, 0.07, 0.07, h, 0, 0, '#ff2a3a', '#a00010');
    k.blade(h + 0.04, 1.0, 0.12, '#7a0a1a', { emis: '#2a0008', edge: '#ff4a5a', edgeEmis: '#a00010' });
    k.drip = { x: h + 0.5, z: 0.05 };
  },
  // 천멸추: 금빛 큰 망치
  '천멸추'(k) {
    const L = 1.0;
    k.b(L, 0.06, 0.06, L / 2, 0, 0, '#5a4030');
    for (const x of [0.1, 0.3]) k.b(0.03, 0.075, 0.075, x, 0, 0, '#c8a040');
    k.parts.push(k.b(0.32, 0.3, 0.46, L + 0.12, 0, 0, '#e8d080', '#5a4010'));
    k.b(0.34, 0.06, 0.48, L + 0.12, 0, 0, '#fff4c0', '#a08020');
    for (const s of [-1, 1]) k.b(0.12, 0.12, 0.06, L + 0.12, 0, s * 0.26, '#c8a040', '#4a3008');
    k.dust = { from: L - 0.05, to: L + 0.3, color: '#fff4c0', emis: '#ffd24a' };
  },
  // 급사의 파훼: 은빛 날에 푸른 금이 간 무늬, 날 끝이 두 갈래
  '급사의 파훼'(k) {
    k.pommel(0.07, '#c0c8e0', '#2a3050');
    const h = k.handle(0.2, '#2a3048', '#8a9aff');
    for (const s of [-1, 1]) k.b(0.05, 0.05, 0.17, h, 0, s * 0.1, '#c0c8e0', null, [0, s * 0.6, 0]);
    k.b(0.07, 0.08, 0.07, h, 0, 0, '#8a9aff', '#3a4aff');
    k.blade(h + 0.04, 1.02, 0.13, '#d8deee', { emis: '#202638', edge: '#8a9aff', edgeEmis: '#3a4aff' });
    for (const [x, z, a] of [[0.2, 0.02, 0.6], [0.32, -0.02, -0.7], [0.46, 0.015, 0.5], [0.6, -0.015, -0.6], [0.74, 0.01, 0.6]]) k.b(0.1, 0.044, 0.01, h + x, 0, z, '#9aaaff', '#4a5aff', [0, a, 0]);
  },
  // 용화도: 붉게 타오르는 휜 칼, 용 비늘 날밑
  '용화도'(k) {
    k.b(0.05, 0.06, 0.06, -0.01, 0, 0, '#ffb040', '#a03000');
    k.b(0.24, 0.05, 0.05, 0.12, 0, 0, '#2a0a0a');
    for (let i = 0; i < 5; i++) k.b(0.03, 0.058, 0.058, 0.03 + i * 0.045, 0, 0, '#ff7a4a', null, [0.78, 0, 0]);
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; k.b(0.025, 0.05, 0.05, 0.25, Math.sin(a) * 0.06, Math.cos(a) * 0.06, '#ffb040', '#802000', [a, 0, 0.78]); }
    k.curved(0.27, 1.02, 0.08, '#ff7a4a', 0.32, { emis: '#a02a10', edge: '#ffe08a', edgeEmis: '#ff8a20' });
  },
  // 프로스트론: 얼음 도끼 (큰 초승달 날)
  '프로스트론'(k) {
    const L = 0.95;
    k.b(L, 0.055, 0.055, L / 2, 0, 0, '#2a4a6a');
    for (const x of [0.1, 0.4, 0.7]) k.b(0.04, 0.07, 0.07, x, 0, 0, '#bfefff');
    const sh = new THREE.Shape();
    sh.moveTo(-0.14, 0.03); sh.quadraticCurveTo(-0.22, 0.24, -0.08, 0.42); sh.quadraticCurveTo(0.06, 0.32, 0.2, 0.38);
    sh.quadraticCurveTo(0.12, 0.2, 0.16, 0.03); sh.lineTo(-0.14, 0.03);
    const m = k.mesh(bladeGeo(sh, 0.05, 0.3), '#9ae8ff', '#1a6a9a'); m.position.x = L - 0.05; k.parts.push(m);
    k.b(0.1, 0.06, 0.12, L - 0.03, 0, -0.05, '#bfefff', '#2a6a9a', [0, 0.78, 0]);
    for (const [x, z] of [[-0.05, 0.25], [0.08, 0.3]]) k.b(0.05, 0.065, 0.05, L + x, 0, z, '#ffffff', '#5ab8ff', [0.6, 0.6, 0]);
  },
  // 망각의 집행자: 크고 검은 대검, 보라 룬
  '망각의 집행자'(k) {
    k.pommel(0.09, '#2a1a6a', '#1a0a4a');
    const h = k.handle(0.32, '#140a2a', '#8a7aff', 0.065, 5);
    k.b(0.09, 0.1, 0.46, h, 0, 0, '#2a1a4a');
    for (const s of [-1, 1]) k.b(0.12, 0.08, 0.08, h + 0.03, 0, s * 0.24, '#8a7aff', '#4a3aff', [0, s * 0.5, 0]);
    k.b(0.08, 0.11, 0.08, h, 0, 0, '#c0b0ff', '#6a5aff');
    k.blade(h + 0.05, 1.3, 0.26, '#2a2440', { thick: 0.07, emis: '#100a20', edge: '#8a7aff', edgeEmis: '#5a4aff', fuller: '#5a4aaa', fullerEmis: '#2a1a8a' });
    for (let i = 0; i < 5; i++) k.b(0.05, 0.08, 0.05, h + 0.2 + i * 0.2, 0, 0, '#c0b0ff', '#7a6aff', [0, 0.78, 0]);
  },
  // 부서진 빙하: 조각조각 떠 있는 얼음 날
  '부서진 빙하'(k) {
    k.pommel(0.06, '#bfe8ff', '#2a5a7a');
    const h = k.handle(0.19, '#3a5a7a', '#ffffff');
    k.guard(h, 0.2, '#dff6ff', 0.06);
    k.blade(h + 0.03, 0.4, 0.12, '#bfe8ff', { tip: 'chisel', emis: '#1a4a6a', edge: '#ffffff' });
    k.shards = [];
    for (let i = 0; i < 4; i++) { const m = k.b(0.15, 0.04, 0.11 - i * 0.015, h + 0.55 + i * 0.17, 0, 0, '#d8f4ff', '#3a7aaa', [0, (i % 2 ? 1 : -1) * 0.25, 0]); k.parts.push(m); k.shards.push(m); }
  },
  // 얼음창: 긴 얼음 창
  '얼음창'(k) {
    const L = 1.3;
    k.b(L, 0.045, 0.045, L / 2, 0, 0, '#8ab8d8');
    for (const x of [0.2, 0.6, 1.0]) k.b(0.035, 0.06, 0.06, x, 0, 0, '#ffffff');
    k.blade(L + 0.02, 0.42, 0.11, '#d8f4ff', { emis: '#2a6a9a', edge: '#ffffff' });
    for (const s of [-1, 1]) k.b(0.14, 0.03, 0.04, L + 0.03, 0, s * 0.08, '#bfe8ff', '#2a6a9a', [0, s * 0.7, 0]);
  },
  // 혹한의 대검: 서리 낀 커다란 날
  '혹한의 대검'(k) {
    k.pommel(0.08, '#a6d8ff', '#2a5a8a');
    const h = k.handle(0.3, '#2a3a5a', '#d8f0ff', 0.06, 5);
    k.b(0.08, 0.09, 0.42, h, 0, 0, '#a6d8ff', '#1a4a7a');
    k.blade(h + 0.04, 1.2, 0.22, '#a6d8ff', { thick: 0.06, emis: '#1a3a6a', edge: '#ffffff', fuller: '#ffffff', fullerEmis: '#5a9acc' });
    for (let i = 0; i < 6; i++) k.b(0.045, 0.07, 0.045, h + 0.2 + i * 0.17, 0, (i % 2 ? 1 : -1) * 0.1, '#ffffff', '#6ab8ff', [0.7, 0.7, 0]);
  },
  // 벚꽃도: 분홍 날, 벚꽃 꽃잎
  '벚꽃도'(k) {
    k.pommel(0.06, '#2a1a1a');
    const h = k.handle(0.2, '#2a1a1a', '#ffb6d0');
    k.b(0.03, 0.12, 0.12, h, 0, 0, '#c8a040');
    k.curved(h + 0.03, 1.0, 0.09, '#ffd8e8', 0.18, { emis: '#a04a70', edge: '#ffffff' });
    k.dust = { from: h + 0.1, to: h + 0.95, color: '#ffb6d0', emis: '#ff6aa0' };
  },
};

// 검 하나 만들기. 돌려받은 객체를 updateSword로 매 순간 움직임
export function buildSword(tier, plus = 0, opt = {}) {
  const k = new Kit(opt);
  const W = WEAPONS[tier];
  (BUILD[W.name] || BUILD['철 검'])(k);
  // 강화 +7부터 날이 은은하게 빛남
  if (plus >= 7) for (const m of k.parts) { const c = m.material.emissive; c.r = Math.max(c.r, 0.35); c.g = Math.max(c.g, 0.27); c.b = Math.max(c.b, 0.06); m.material.userData.base = c.clone(); }
  // 움직이는 장식
  const fx = (n, sx) => Array.from({ length: n }, () => k.b(sx, sx, sx, 0, 0, 0, '#fff', '#fff'));
  if (k.embers || k.sparks || k.dust) {
    const d = k.embers || k.sparks || k.dust;
    const parts = fx(k.sparks ? 5 : 6, k.dust ? 0.025 : 0.03);
    for (const p of parts) { p.material.color.set(d.color); p.material.emissive.set(d.emis); p.castShadow = false; }
    k.anim.push((t) => parts.forEach((p, i) => {
      if (k.sparks) {
        const on = Math.sin(t * 23 + i * 7.1) > 0.2;
        p.visible = on;
        p.position.set(d.from + ((Math.sin(t * 9 + i * 3.3) + 1) / 2) * (d.to - d.from), (Math.sin(t * 31 + i) * 0.04), Math.sin(t * 17 + i * 5) * 0.09);
      } else {
        const f = (t * (k.dust ? 0.4 : 0.7) + i / parts.length) % 1;
        p.position.set(d.from + (i / parts.length) * (d.to - d.from), f * 0.3, Math.sin(t * 2 + i) * 0.06);
        p.scale.setScalar((k.dust ? 0.025 : 0.03) * (1 - f));
      }
    }));
  }
  if (k.orbit) {
    const o = k.orbit, shards = fx(4, 0.045);
    for (const p of shards) { p.material.color.set(o.color); p.material.emissive.set(o.emis); p.castShadow = false; }
    k.anim.push((t) => shards.forEach((p, i) => {
      const a = t * 2.2 + i * Math.PI / 2;
      p.position.set(o.x + Math.sin(t * 1.3 + i) * 0.05, Math.sin(a) * o.r, Math.cos(a) * o.r);
      p.rotation.set(t * 3, t * 2 + i, 0);
    }));
  }
  if (k.pupil) { const p = k.pupil, y0 = p.position.y; k.anim.push((t) => { p.position.y = y0 + Math.sin(t * 1.7) * 0.02; p.position.z = Math.sin(t * 1.1 + 1) * 0.025; }); }
  if (k.drip) {
    const d = k.drip, drop = k.b(0.025, 0.035, 0.025, d.x, -0.03, d.z, '#8a0a0a', '#3a0000');
    k.anim.push((t) => { const f = (t * 0.8) % 1; drop.position.y = -0.03 - f * 0.25; drop.visible = f < 0.85; });
  }
  // ---- 2세계 검: 날을 감싸는 빛 · 숨 쉬듯 밝아지는 날 · 날을 휘감는 빛 알갱이 · 끝을 도는 룬 ----
  if (tier >= 20 && W.type !== 'pick') {
    const glow = W.glow || W.color, hot = new THREE.Color(glow).lerp(new THREE.Color('#ffffff'), 0.35);
    const add = (c, op) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: k.fog }); k.mats.push(m); return m; };
    // 빛 껍질 (날 모양 그대로 조금 크게, 더해지는 빛)
    const shells = [];
    for (const p of k.parts.slice()) {
      const bent = Math.abs(new THREE.Box3().setFromBufferAttribute(p.geometry.attributes.position).getCenter(new THREE.Vector3()).z) > 0.02; // 휜 날: 폭으로 키우면 부채처럼 퍼짐
      for (const [sc, op] of [[1.3, 0.34], [1.7, 0.14]]) {
        const sh = new THREE.Mesh(p.geometry, add(glow, op));
        sh.position.copy(p.position); sh.rotation.copy(p.rotation);
        const sz = bent ? 1 + (sc - 1) * 0.15 : sc;
        sh.scale.copy(p.scale).multiply(new THREE.Vector3(1.02, sc * 1.8, sz));
        sh.renderOrder = 2; sh.castShadow = false; k.g.add(sh); shells.push({ m: sh, op });
      }
    }
    // 날이 숨 쉬듯 밝아짐 (빛 번짐이 생길 만큼 밝게)
    const base = k.parts.map(p => p.material.emissive.clone());
    const box = new THREE.Box3().setFromObject(k.g), x0 = Math.max(0.15, box.min.x + (box.max.x - box.min.x) * 0.3), x1 = box.max.x;
    // 날을 휘감고 올라가는 빛 알갱이
    const motes = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(BOX, add(i % 3 ? glow : '#ffffff', 0.9)); m.castShadow = false; m.scale.setScalar(0.01); k.g.add(m); return m; });
    // 끝을 도는 룬 (마름모 세 개)
    const runes = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(BOX, add(hot, 0.85)); m.castShadow = false; m.scale.setScalar(0.05); k.g.add(m); return m; });
    if (k.shards) k.shards.forEach((m, i) => { m.userData.y0 = m.position.y; m.userData.i = i; });
    k.anim.push((t) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
      k.parts.forEach((p, i) => p.material.emissive.copy(base[i]).lerp(hot, 0.25 + pulse * 0.45));
      for (const s of shells) s.m.material.opacity = s.op * (0.6 + pulse * 0.7);
      motes.forEach((m, i) => {
        const f = (t * 0.45 + i / motes.length) % 1, a = t * 5 + i * 2.4, r = 0.05 + 0.06 * Math.sin(f * Math.PI);
        m.position.set(x0 + f * (x1 - x0), Math.sin(a) * r + f * 0.06, Math.cos(a) * r);
        const sz = 0.03 * Math.sin(f * Math.PI) + 0.006; m.scale.setScalar(sz); m.rotation.set(t * 4 + i, t * 3, 0);
      });
      runes.forEach((m, i) => {
        const a = t * 2.6 + i * Math.PI * 2 / 3;
        m.position.set(x1 - 0.12, Math.sin(a) * 0.17, Math.cos(a) * 0.17);
        m.rotation.set(0.78, t * 4, 0.78); m.material.opacity = 0.5 + 0.4 * Math.sin(t * 6 + i);
      });
      if (k.shards) for (const m of k.shards) m.position.y = m.userData.y0 + Math.sin(t * 2.5 + m.userData.i * 1.3) * 0.025;
    });
  }
  k.g.userData.update = (t) => { for (const f of k.anim) f(t); };
  k.g.userData.mats = k.mats;
  k.g.userData.geos = k.geos;
  return k.g;
}

export function updateSword(g, t) { if (g && g.userData.update) g.userData.update(t); }

export function disposeSword(g) { if (!g) return; for (const m of g.userData.mats || []) m.dispose(); for (const x of g.userData.geos || []) x.dispose(); }
