// 대장간 만들기 탭: 고른 검을 빙글빙글 돌려 보여주는 작은 3D 창
import * as THREE from 'three';
import { buildSword, updateSword, disposeSword } from './swords.js';

let R = null, scene, cam, holder, model = null, tier = -1, running = false;

function init() {
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(Math.min(2, window.devicePixelRatio));
  R.setSize(260, 260);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#555566', 1.7));
  const d = new THREE.DirectionalLight('#ffffff', 1.8); d.position.set(2, 3, 2); scene.add(d);
  cam = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  cam.position.set(0, 0, 3.6);
  holder = new THREE.Group();
  holder.rotation.z = Math.PI / 2 - 0.35;   // 검을 세워서 약간 기울임
  scene.add(holder);
}

// 가방 HTML이 다시 그려질 때마다 불러서 자리(#sword-view)에 붙임
export function mountSwordView(t) {
  const spot = document.getElementById('sword-view');
  if (!spot) return;
  if (!R) init();
  if (t !== tier) {
    if (model) { holder.remove(model); disposeSword(model); }
    model = buildSword(t, 0, { fog: false });
    const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new THREE.Vector3());
    const len = box.max.x - box.min.x;
    model.position.set(-c.x, -c.y, -c.z);
    holder.scale.setScalar(1.7 / Math.max(0.6, len));
    holder.add(model);
    tier = t;
  }
  spot.appendChild(R.domElement);
  if (!running) { running = true; requestAnimationFrame(loop); }
}

function loop(now) {
  if (!R.domElement.isConnected) { running = false; return; }
  const t = now / 1000;
  holder.rotation.y = t * 0.9;
  updateSword(model, t);
  R.render(scene, cam);
  requestAnimationFrame(loop);
}
