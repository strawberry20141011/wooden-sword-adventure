// 그래픽 다듬기: 색 보정·빛 번짐(후처리), 하늘(구름·별·해), 모든 면의 잔무늬·테두리 빛, 흔들리는 풀, 반짝이는 물
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { T } from './maps.js';
import { TH } from './floortex.js';

export const GFX = { uTime: { value: 0 }, composer: null, bloom: null };

// ---------------- 1. 모든 램버트 재질: 세상 자리 기준 잔무늬 + 테두리 빛 (+ 물결) ----------------
const NOISE = `
float gHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float gNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y); }
float gTri(vec3 p, vec3 w, float s){ return gNoise(p.yz * s) * w.x + gNoise(p.xz * s) * w.y + gNoise(p.xy * s) * w.z; }
`;
function patchLambert(shader, mat) {
  const ud = mat.userData || {};
  const terrain = !!mat.vertexColors;
  const amp = ud.detail != null ? ud.detail : terrain ? 0.16 : 0.07;
  const rim = ud.rim != null ? ud.rim : terrain ? 0.05 : 0.22;
  shader.uniforms.uTime = GFX.uTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;\nvarying vec3 vGNormal;\nvarying float vGH;' + (ud.grass ? '\nuniform float uTime;' : ''))
    .replace('#include <begin_vertex>', '#include <begin_vertex>' + (ud.grass ? `
      { vec4 ip = vec4(0.0, 0.0, 0.0, 1.0);
        #ifdef USE_INSTANCING
        ip = instanceMatrix * ip;
        #endif
        float sw = sin(uTime * 1.8 + ip.x * 0.7 + ip.z * 0.5) * 0.5 + sin(uTime * 3.1 + ip.x * 1.3) * 0.2;
        transformed.x += sw * position.y * 0.35; transformed.z += sw * position.y * 0.2; }` : '') + '\n vGH = position.y;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gWP = vec4(transformed, 1.0); vec3 gN = objectNormal;
        #ifdef USE_INSTANCING
        gWP = instanceMatrix * gWP; gN = mat3(instanceMatrix) * gN;
        #endif
        vGWorld = (modelMatrix * gWP).xyz; vGNormal = normalize(mat3(modelMatrix) * gN); }`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vGWorld;\nvarying vec3 vGNormal;\nvarying float vGH;\nuniform float uTime;\n' + NOISE)
    .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 w = abs(normalize(vGNormal)); w /= (w.x + w.y + w.z + 1e-4);
        float d = gTri(vGWorld, w, 1.3) * 0.5 + gTri(vGWorld, w, 4.7) * 0.32 + gTri(vGWorld, w, 13.0) * 0.18;
        diffuseColor.rgb *= 1.0 + ${amp.toFixed(3)} * (d - 0.5) * 2.0;
        ${terrain ? `// 땅: 물(파란 칸)은 물결, 가파른 면은 조금 어둡게
        float wet = step(diffuseColor.r * 2.2, diffuseColor.b) * step(diffuseColor.g * 1.4, diffuseColor.b) * step(0.3, diffuseColor.b) * step(0.85, w.y);
        float wv = gNoise(vGWorld.xz * 1.6 + vec2(uTime * 0.6, uTime * 0.35)) * gNoise(vGWorld.xz * 2.3 - vec2(uTime * 0.4, -uTime * 0.5));
        diffuseColor.rgb += wet * vec3(0.35, 0.45, 0.5) * smoothstep(0.3, 0.6, wv);
        diffuseColor.rgb *= mix(1.0, 0.86, smoothstep(0.55, 0.15, w.y) * (1.0 - wet) * 0.6);` : ''}
        ${ud.grass ? 'diffuseColor.rgb *= mix(0.82, 1.25, clamp(vGH / 0.16, 0.0, 1.0));' : ''}
        ${ud.water ? `float wv2 = gNoise(vGWorld.xz * 0.9 + vec2(uTime * 0.5, uTime * 0.3)) * gNoise(vGWorld.xz * 1.7 - vec2(uTime * 0.3, -uTime * 0.45));
        diffuseColor.rgb += vec3(0.3, 0.42, 0.5) * smoothstep(0.32, 0.62, wv2);` : ''}
      }`)
    .replace('#include <opaque_fragment>', `{ float fr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * ${rim.toFixed(3)} * pow(fr, 3.0); }
      #include <opaque_fragment>`);
}
// 모든 MeshLambertMaterial 이 그릴 때 이 무늬를 씀 (만든 곳을 하나하나 고치지 않아도 됨)
THREE.MeshLambertMaterial.prototype.onBeforeCompile = function (shader) { patchLambert(shader, this); };
THREE.MeshLambertMaterial.prototype.customProgramCacheKey = function () {
  const u = this.userData || {};
  return `gfx${this.vertexColors ? 1 : 0}${u.detail ?? ''}${u.rim ?? ''}${u.water ? 'w' : ''}${u.grass ? 'g' : ''}`;
};

// ---------------- 2. 하늘 돔: 위·지평선 색, 해, 구름, 별 ----------------
const SKY = { mesh: null, u: null };
// 사냥터 빛 이름 → 하늘 모습 (낮·밤·굴 속)
const SKY_KIND = {
  village: 'day', grass: 'day', camp: 'day', desert: 'day', glacier: 'day', winter: 'day', luna: 'day', castle: 'day',
  lunahall: 'night', maple: 'night', dojo: 'night', mushroom: 'night', paradise: 'night', darkland: 'dusk', hongwol: 'haze',
  cave: 'dark', lava: 'dark', thorn: 'void', ruins: 'dusk', royal: 'night', sea: 'dark', mine: 'dark', oblivion: 'void',
};
const SKY_SET = {
  day:   { top: '#3d7fd6', cloud: 1.0, star: 0.0, sun: 1.0 },
  dusk:  { top: '#2a2440', cloud: 0.7, star: 0.15, sun: 0.25 },
  night: { top: '#050a1c', cloud: 0.35, star: 1.0, sun: 0.0 },
  dark:  { top: '#020308', cloud: 0.0, star: 0.0, sun: 0.0 },
  void:  { top: '#04020c', cloud: 0.0, star: 0.7, sun: 0.0 },
  haze:  { top: '#6a4aa8', cloud: 0.0, star: 0.0, sun: 0.0 },
};
export function buildSky(scene) {
  const u = {
    uTop: { value: new THREE.Color('#3d7fd6') }, uHorizon: { value: new THREE.Color('#9fd0f0') },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, 0.3).normalize() }, uSunCol: { value: new THREE.Color('#fff1c8') },
    uCloud: { value: 1 }, uStar: { value: 0 }, uSun: { value: 1 }, uTime: GFX.uTime,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uSunDir, uSunCol; uniform float uCloud, uStar, uSun, uTime; varying vec3 vDir;
      float h21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n2(p); p *= 2.03; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.55, h));
        col = mix(col, uHorizon * 0.75, smoothstep(0.0, -0.25, h));
        float s = max(dot(d, uSunDir), 0.0);
        col += uSunCol * uSun * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.08);
        if (uStar > 0.0 && h > 0.0) {
          vec2 g = vec2(atan(d.z, d.x) * 90.0, h * 140.0); vec2 c = floor(g);
          float r = h21(c); float tw = 0.6 + 0.4 * sin(uTime * 2.0 + r * 40.0);
          float st = step(0.992, r) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * tw;
          col += vec3(0.9, 0.95, 1.0) * st * uStar * smoothstep(0.0, 0.25, h);
        }
        if (uCloud > 0.0 && h > -0.02) {
          vec2 uv = d.xz / (h + 0.18) * 0.9 + vec2(uTime * 0.008, uTime * 0.004);
          float c = fbm(uv * 1.4); c = smoothstep(0.48, 0.78, c) * smoothstep(-0.02, 0.18, h);
          vec3 cc = mix(uHorizon * 1.05 + 0.15, vec3(1.0), 0.55 * uSun) * (0.85 + 0.25 * fbm(uv * 3.0 + 7.0));
          col = mix(col, cc, c * uCloud * 0.9);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  SKY.mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), mat);
  SKY.mesh.frustumCulled = false; SKY.mesh.renderOrder = -10;
  SKY.u = u;
  scene.add(SKY.mesh);
  return SKY.mesh;
}
const _tc = new THREE.Color(), _hc = new THREE.Color();
export function updateSky(camera, themeKey, horizon, k) {
  if (!SKY.mesh) return;
  SKY.mesh.position.copy(camera.position);
  const S = SKY_SET[SKY_KIND[themeKey] || 'day'];
  _hc.copy(horizon);
  _tc.set(S.top);
  if (S.cloud > 0.9) _tc.lerp(_hc, 0.15);
  SKY.u.uTop.value.lerp(_tc, k);
  SKY.u.uHorizon.value.lerp(_hc, k);
  SKY.u.uCloud.value += (S.cloud - SKY.u.uCloud.value) * k;
  SKY.u.uStar.value += (S.star - SKY.u.uStar.value) * k;
  SKY.u.uSun.value += (S.sun - SKY.u.uSun.value) * k;
}

// ---------------- 3. 후처리: 빛 번짐 + 색 보정 + 가장자리 어둡게 ----------------
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.12 }, uVig: { value: 0.28 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uVig; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      vec2 q = vUv - 0.5; c.rgb *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
      gl_FragColor = c; }`,
};
export function setupPost(renderer, scene, camera) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  const size = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const c = new EffectComposer(renderer, rt);
  c.addPass(new RenderPass(scene, camera));
  GFX.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.5, 0.95);
  c.addPass(GFX.bloom);
  c.addPass(new ShaderPass(GRADE));
  c.addPass(new OutputPass());
  GFX.composer = c;
  return c;
}
export function resizePost(w, h, pr) {
  if (!GFX.composer) return;
  GFX.composer.setPixelRatio(pr);
  GFX.composer.setSize(w, h);
}

// ---------------- 4. 흔들리는 풀 (풀밭 사냥터, 주인공 둘레만) ----------------
const GRASS_TH = new Set(['grass', 'camp', 'village', 'luna', 'lunahall', 'mushroom', 'paradise', 'maple']);
const GR = { mesh: null, cx: 1e9, cy: 1e9, map: null, geo: null, mat: null };
function tuftGeo() {
  const p = [], n = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, c = Math.cos(a), s = Math.sin(a);
    for (const [ox, oz] of [[-0.09, 0.03], [0.05, -0.04], [0.11, 0.06]]) {
      const w = 0.022, hgt = 0.12 + (ox + 0.1) * 0.25;
      const L = [ox * c - oz * s - w * c, 0, ox * s + oz * c - w * s], R = [ox * c - oz * s + w * c, 0, ox * s + oz * c + w * s];
      const Tp = [ox * c - oz * s + 0.02, hgt, ox * s + oz * c + 0.01];
      p.push(...L, ...R, ...Tp);
      for (let i = 0; i < 3; i++) n.push(0, 1, 0); // 위를 보는 법선: 풀 전체가 고르게 밝음
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return g;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _col = new THREE.Color();
export function updateGrass(world, m, px, py) {
  if (!m) return;
  if (GR.map !== m) { GR.map = m; GR.cx = 1e9; if (GR.mesh) { GR.mesh.parent && GR.mesh.parent.remove(GR.mesh); GR.mesh.dispose(); GR.mesh = null; } }
  if (Math.hypot(px - GR.cx, py - GR.cy) < 5 && GR.mesh && GR.mesh.parent === world) return;
  GR.cx = px; GR.cy = py;
  if (!GR.geo) { GR.geo = tuftGeo(); GR.geo.userData.shared = true; }
  if (!GR.mat) { GR.mat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide }); GR.mat.userData = { grass: true, detail: 0.05, rim: 0.0 }; }
  const R = 17, PER = 4, spots = [];
  for (let y = Math.floor(py - R); y <= py + R; y++) for (let x = Math.floor(px - R); x <= px + R; x++) {
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
    const i = y * m.w + x;
    if (m.tiles[i] !== T.FLOOR || m.paint[i] || (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 > R * R) continue;
    if (!isNaN(m.roofB[i])) continue;
    const th = m.themeAt(x, y);
    if (!GRASS_TH.has(th)) continue;
    for (let k = 0; k < PER; k++) {
      const r1 = Math.sin((x * 12.9 + y * 78.2 + k * 37.7)) * 43758.5, r2 = Math.sin((x * 39.3 + y * 11.1 + k * 91.3)) * 24634.6;
      const fx = r1 - Math.floor(r1), fy = r2 - Math.floor(r2);
      spots.push([x + fx, y + fy, th, fx * 7 + fy]);
    }
  }
  if (GR.mesh) { GR.mesh.parent && GR.mesh.parent.remove(GR.mesh); GR.mesh.dispose(); }
  if (!spots.length) { GR.mesh = null; return; }
  const im = new THREE.InstancedMesh(GR.geo, GR.mat, spots.length);
  spots.forEach(([x, y, th, r], i) => {
    _e.set(0, r * 3.1, 0); _q.setFromEuler(_e);
    const sc = 0.7 + (r % 1) * 0.5;
    _p.set(x, m.groundAt(x, y) - 0.01, y); _s.set(sc, sc * (0.85 + (r * 3 % 1) * 0.5), sc);
    _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
    const F = TH[th].floor;
    _col.set(F[Math.floor(r * 3) % 3]).multiplyScalar(1.0 + (r * 5 % 1) * 0.25);
    im.setColorAt(i, _col);
  });
  im.receiveShadow = true; im.castShadow = false; im.frustumCulled = false;
  world.add(im);
  GR.mesh = im;
}
