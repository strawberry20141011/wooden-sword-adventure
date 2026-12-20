// 바닥 무늬 그림 (3D 바닥에 붙이는 그림)
import { T, P } from './maps.js';

const TILE = 32;
export const TH = {
  grass:   { key: 'grass',   floor: ['#5fa046', '#68a94c', '#579440'], wall: '#5f6878', wall2: '#6c7586', top: '#4c8a3a', top2: '#54933f', block: 'tree' },
  camp:    { key: 'camp',    floor: ['#62a046', '#6aa64a', '#5a9640'], wall: '#56607a', wall2: '#626c86', top: '#5a8a3c', top2: '#628f40', block: 'tree' }, // 고블린 마을
  cave:    { key: 'cave',    floor: ['#2a3346', '#2e3850', '#263042'], wall: '#151b2a', wall2: '#1d2538', block: 'rock' },   // 지하 동굴: 어두운 남색 바위
  desert:  { key: 'desert',  floor: ['#f8f4ea', '#f4efe2', '#fbf8f0'], wall: '#e0d2b0', wall2: '#e8dcbe', block: 'rock' },    // 고대 사막: 아주 밝은 모래
  lava:    { key: 'lava',    floor: ['#2c3038', '#30343d', '#282b33'], wall: '#15171c', wall2: '#1e2027', block: 'rock' },  // 심층 용암 호수: 어두운 청회색
  maple:   { key: 'maple',   floor: ['#a39a3c', '#b0a442', '#958e38'], wall: '#343a48', wall2: '#3e4454', top: '#5e6a2e', top2: '#667232', block: 'maple' },  // 메이플 월드 (밤)
  dojo:    { key: 'dojo',    floor: ['#6c6a3c', '#747140', '#636136'], wall: '#1e2a46', wall2: '#26344f', block: 'pillar' }, // 무사관
  glacier: { key: 'glacier', floor: ['#f4f8fc', '#eef4fa', '#f8fbfe'], wall: '#a8c4dc', wall2: '#b8d0e4', top: '#f4f8fc', top2: '#eaf2f8', block: 'pine' },    // 파라밤 빙하: 밝은 눈밭
  winter:  { key: 'winter',  floor: ['#e9f1f8', '#e1ebf5', '#f2f7fb'], wall: '#9cc4e4', wall2: '#b0d4ee', top: '#f4f8fc', top2: '#eef4fa', block: 'pine' },    // 빙하의 일각지대
  castle:  { key: 'castle',  floor: ['#cfe2f2', '#c6dbee', '#d6e8f6'], wall: '#8ab4da', wall2: '#9cc2e4', block: 'ice' },     // 겨울성 안: 얼음 바닥, 회색 돌벽
  thorn:   { key: 'thorn',   floor: ['#0f2a6a', '#12307a', '#0d265f'], wall: '#06123a', wall2: '#0a1a4c', block: 'spike' }, // 나락화: 깊은 파란 허공
  village: { key: 'village', floor: ['#6aa84c', '#72b153', '#629f45'], wall: '#7a6a50', wall2: '#86765a', top: '#5a9a42', top2: '#62a247', block: 'tree' },
  // ---- 2세계 ----
  lunahall: { key: 'lunahall', floor: ['#5a7a8a', '#628494', '#547280'], wall: '#3a4a64', wall2: '#445674', top: '#4a6a7a', top2: '#527484', block: 'mushroom' }, // 루나아크 회관: 달빛 푸른 풀밭
  luna:     { key: 'luna',     floor: ['#7a9a6a', '#82a272', '#729262'], wall: '#a8b0c0', wall2: '#b4bccc', top: '#6a8a5a', top2: '#729262', block: 'tree' },   // 루나아크: 흰 돌 도시
  darkland: { key: 'darkland', floor: ['#5a5464', '#625c6c', '#524c5c'], wall: '#2e2a36', wall2: '#36323f', block: 'rock' },   // 대악지: 검보라 바위 땅
  mushroom: { key: 'mushroom', floor: ['#3a5a6e', '#406276', '#365466'], wall: '#1a2838', wall2: '#203044', top: '#2e4a5a', top2: '#345062', block: 'mushroom' }, // 머시룸 포레스트: 밤 숲
  ruins:    { key: 'ruins',    floor: ['#5a5650', '#625e57', '#534f4a'], wall: '#3a3630', wall2: '#46413a', block: 'ruin' },   // 폐허 미궁
  royal:    { key: 'royal',    floor: ['#d8d0c0', '#e0d8c8', '#d0c8b8'], wall: '#6a5a7a', wall2: '#76668a', block: 'pillar' }, // 루나캐슬 안
  paradise: { key: 'paradise', floor: ['#3e5a4a', '#446252', '#385444'], wall: '#1e2a3a', wall2: '#263446', top: '#36503e', top2: '#3c5844', block: 'cherry' }, // 파라다이스: 달밤 벚꽃
  hongwol:  { key: 'hongwol',  floor: ['#a898d2', '#b0a2da', '#a08ec8'], wall: '#4e3480', wall2: '#5a3e8e', top: '#9a88c8', top2: '#a292d0', block: 'ruin' }, // 홍월단: 보랏빛 돌 폐허
  sea:      { key: 'sea',      floor: ['#2a6a7a', '#307282', '#266270'], wall: '#0e2a44', wall2: '#14344e', block: 'crystal' },   // 아틀란티스: 바다 밑 모래·돌
  mine:     { key: 'mine',     floor: ['#4a4e5a', '#525663', '#444852'], wall: '#262a36', wall2: '#2e3240', block: 'crystal' },   // 광산: 푸른 수정 박힌 바위
  oblivion: { key: 'oblivion', floor: ['#2a2038', '#302640', '#261c32'], wall: '#120c1c', wall2: '#1a1226', block: 'crystal' },   // 망각화: 보랏빛 어둠
};

// 칸마다 모습 (큰 세계: 칸마다 어느 사냥터 모습인지 기억함)
export function themeAt(m, x, y) {
  return TH[m.themeAt(x, y)] || TH.grass;
}

// 바닥 칠하기 (길·돌판·물·용암 등)
function drawPaint(g, code, px, py, v, x, y) {
  const r = (c) => { g.fillStyle = c; g.fillRect(px, py, TILE, TILE); };
  if (code === P.DIRT) { r((v & 1) ? '#8a6a44' : '#82623f'); g.fillStyle = '#6e5235'; g.fillRect(px + (v % 22), py + ((v >> 3) % 24), 5, 3); }
  else if (code === P.STONE || code === P.BRICK) {
    r(code === P.BRICK ? ((v & 1) ? '#6d7484' : '#666d7c') : ((v & 1) ? '#9a9ca2' : '#a3a5ab'));
    g.fillStyle = code === P.BRICK ? '#4e5462' : '#7d8086';
    g.fillRect(px, py, TILE, 2); g.fillRect(px, py, 2, TILE);
    if (code === P.BRICK) g.fillRect(px + ((y % 2) ? 16 : 0), py + 16, 2, 16), g.fillRect(px, py + 15, TILE, 2);
  }
  else if (code === P.LAVA) {
    r((v & 1) ? '#ff7a1a' : '#ff8c2a');
    g.fillStyle = '#ffd04a'; g.fillRect(px + (v % 20), py + ((v >> 2) % 20), 8, 4);
    g.fillStyle = '#c0400a'; g.fillRect(px + ((v >> 1) % 24), py + ((v >> 4) % 24), 6, 2);
  }
  else if (code === P.WATER || code === P.ICEWATER) {
    r(code === P.WATER ? ((v & 1) ? '#2a8fe0' : '#3398e6') : ((v & 1) ? '#5a9cc8' : '#6aa8d2'));
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(px + (v % 22), py + ((v >> 3) % 26), 9, 2);
  }
  else if (code === P.LILY) {
    r((v & 1) ? '#2a8fe0' : '#3398e6');
    g.fillStyle = '#2f8a3a'; g.beginPath(); g.arc(px + 16, py + 16, 15, 0.3, Math.PI * 2); g.lineTo(px + 16, py + 16); g.fill();
    g.fillStyle = '#3fa64a'; g.beginPath(); g.arc(px + 16, py + 16, 10, 0.3, Math.PI * 2); g.lineTo(px + 16, py + 16); g.fill();
  }
  else if (code === P.PLANK) {
    r((v & 1) ? '#8a6238' : '#94693c');
    g.fillStyle = '#6a4826'; g.fillRect(px, py + 15, TILE, 2); g.fillRect(px + ((y % 2) ? 10 : 24), py, 2, TILE);
  }
  else if (code === P.RED) r('#c42a2a');
  else if (code === P.ABYSS) { r('#1a48b0'); g.fillStyle = '#5ab0ff'; g.fillRect(px + 12, py + 12, 8, 8); }
}

function drawFloor(g, m, th, x, y, v, px, py) {
  const code = m.paint && m.paint[y * m.w + x];
  if (code) { drawPaint(g, code, px, py, v, x, y); return; }
  g.fillStyle = th.floor[v % 3];
  g.fillRect(px, py, TILE, TILE);
  const theme = th.key;
  if (theme === 'camp') {
    // 고블린 마을: 밟혀서 드러난 흙
    if ((v % 5) < 2) { g.fillStyle = (v & 1) ? '#8a6a42' : '#7f6140'; g.fillRect(px + 2, py + 2, TILE - 4, TILE - 4); }
    g.fillStyle = '#4e8a39';
    for (let i = 0; i < 2; i++) { const bx = (v * (i + 3)) % 28, by = (v * (i + 7)) % 26; g.fillRect(px + bx, py + by, 2, 4); }
    if (v > 248) { g.fillStyle = '#d8d0b8'; g.fillRect(px + 10, py + 12, 8, 3); g.fillRect(px + 12, py + 10, 3, 7); }
    return;
  }
  if (theme === 'maple') {
    // 떨어진 단풍잎·벚꽃잎
    g.fillStyle = '#6a7a36';
    if (v & 4) g.fillRect(px + (v % 24), py + ((v >> 2) % 24), 5, 3);
    const leaf = ['#e0602a', '#f0a030', '#ffb0c8', '#d84a3a'];
    for (let i = 0; i < 3; i++) if ((v >> i) & 1) { g.fillStyle = leaf[(v + i) % 4]; g.fillRect(px + ((v * (i + 5)) % 28), py + ((v * (i + 9)) % 28), 4, 3); }
    return;
  }
  if (theme === 'glacier') {
    // 얼음 바닥 금
    g.fillStyle = '#a8cce6';
    if (v & 2) g.fillRect(px + (v % 20), py + ((v >> 3) % 28), 12, 1);
    if (v & 8) g.fillRect(px + ((v >> 2) % 28), py + (v % 18), 1, 12);
    g.fillStyle = '#ffffff';
    if (v & 16) g.fillRect(px + ((v >> 1) % 26), py + ((v >> 4) % 26), 3, 2);
    return;
  }
  if (theme === 'grass' || theme === 'village') {
    g.fillStyle = '#4e8a39';
    for (let i = 0; i < 3; i++) { const bx = (v * (i + 3)) % 28, by = (v * (i + 7)) % 26; g.fillRect(px + bx, py + by, 2, 4); }
    if (v > 246) { g.fillStyle = v & 1 ? '#ffe36a' : '#ff8ab0'; g.fillRect(px + 12, py + 12, 4, 4); g.fillStyle = '#fff'; g.fillRect(px + 13, py + 13, 2, 2); }
  } else if (theme === 'cave') {
    g.fillStyle = '#3a4560';
    if (v & 4) g.fillRect(px + (v % 24), py + ((v >> 2) % 24), 5, 3);
    if (v > 244) { g.fillStyle = '#9fe8ff'; g.fillRect(px + 8, py + 18, 3, 3); }
  } else if (theme === 'thorn') {
    g.fillStyle = '#1a3f94';
    if (v & 4) g.fillRect(px + (v % 24), py + ((v >> 2) % 24), 6, 2);
    if (v > 236) { g.fillStyle = '#7fd0ff'; g.fillRect(px + 14, py + 14, 3, 3); }
  } else if (theme === 'desert') {
    g.fillStyle = '#ece4d0';
    if (v & 2) g.fillRect(px + 4, py + (v % 20) + 4, 18, 2);
    if (v > 250) { g.fillStyle = '#c8b48a'; g.fillRect(px + 10, py + 14, 6, 4); }
  } else if (theme === 'lava') {
    g.fillStyle = '#3c414c';
    if (v & 4) g.fillRect(px + (v % 22), py + ((v >> 2) % 22), 6, 3);
    if (v > 238) { g.fillStyle = '#ff7a1a'; g.fillRect(px + 6, py + 16, 12, 2); }
  } else if (theme === 'dojo') {
    g.fillStyle = '#8c6239';
    g.fillRect(px, py + 15, TILE, 2);
    g.fillRect(px + ((y % 2) ? 8 : 24), py, 2, 15);
    g.fillRect(px + ((y % 2) ? 20 : 4), py + 17, 2, 15);
  } else if (theme === 'winter') {
    g.fillStyle = '#d3e0ee';
    if (v & 4) g.fillRect(px + (v % 22), py + ((v >> 2) % 22), 8, 4);
    g.fillStyle = '#ffffff';
    if (v & 64) g.fillRect(px + ((v >> 1) % 28), py + ((v >> 3) % 28), 2, 2);
  } else if (theme === 'lunahall' || theme === 'mushroom') {
    // 달빛 풀 + 빛나는 포자
    g.fillStyle = theme === 'mushroom' ? '#2e4a62' : '#6a8a9a';
    for (let i = 0; i < 3; i++) { const bx = (v * (i + 3)) % 28, by = (v * (i + 7)) % 26; g.fillRect(px + bx, py + by, 2, 4); }
    if (v > 236) { g.fillStyle = theme === 'mushroom' ? ['#4ad8ff', '#c06aff', '#ff6ac8'][v % 3] : '#ffb0d0'; g.fillRect(px + 12, py + 12, 3, 3); }
  } else if (theme === 'luna') {
    g.fillStyle = '#5e7e50';
    for (let i = 0; i < 3; i++) { const bx = (v * (i + 3)) % 28, by = (v * (i + 7)) % 26; g.fillRect(px + bx, py + by, 2, 4); }
    if (v > 248) { g.fillStyle = '#f4f2ee'; g.fillRect(px + 12, py + 12, 4, 4); }
  } else if (theme === 'darkland') {
    g.fillStyle = '#2a2632';
    if (v & 4) g.fillRect(px + (v % 22), py + ((v >> 2) % 22), 7, 3);
    if (v & 32) g.fillRect(px + ((v >> 1) % 26), py + ((v >> 3) % 26), 2, 6);
    if (v > 244) { g.fillStyle = '#8a3aff'; g.fillRect(px + 10, py + 16, 6, 2); }
  } else if (theme === 'ruins') {
    g.fillStyle = '#4a4640';
    g.fillRect(px, py + 15, TILE, 1); g.fillRect(px + ((y % 2) ? 8 : 24), py, 1, 15); g.fillRect(px + ((y % 2) ? 20 : 4), py + 16, 1, 16);
    if (v & 8) { g.fillStyle = '#3e5a36'; g.fillRect(px + (v % 24), py + ((v >> 2) % 24), 6, 4); } // 이끼
  } else if (theme === 'royal') {
    g.fillStyle = '#b8b0a0';
    g.fillRect(px, py, TILE, 1); g.fillRect(px, py, 1, TILE);
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(80,60,40,0.12)'; g.fillRect(px + 1, py + 1, TILE - 1, TILE - 1); }
  } else if (theme === 'paradise') {
    g.fillStyle = '#2e4a3a';
    for (let i = 0; i < 2; i++) { const bx = (v * (i + 3)) % 28, by = (v * (i + 7)) % 26; g.fillRect(px + bx, py + by, 2, 4); }
    const pet = ['#ffb6d0', '#ffd0e0', '#f08ab0'];
    for (let i = 0; i < 2; i++) if ((v >> (i + 2)) & 1) { g.fillStyle = pet[(v + i) % 3]; g.fillRect(px + ((v * (i + 5)) % 28), py + ((v * (i + 9)) % 28), 3, 2); }
  } else if (theme === 'sea') {
    g.fillStyle = '#4a8a8a';
    if (v & 4) g.fillRect(px + (v % 22), py + ((v >> 2) % 22), 6, 3);
    if (v > 240) { g.fillStyle = ['#ff8aa8', '#ffd08a', '#c8a8ff'][v % 3]; g.fillRect(px + 10, py + 12, 4, 3); }
  } else if (theme === 'mine') {
    g.fillStyle = '#3a3e48';
    if (v & 4) g.fillRect(px + (v % 22), py + ((v >> 2) % 22), 7, 3);
    if (v > 238) { g.fillStyle = '#6ac8ff'; g.fillRect(px + 12, py + 14, 3, 3); }
  } else if (theme === 'oblivion') {
    g.fillStyle = '#3a2a50';
    if (v & 8) g.fillRect(px + (v % 24), py + ((v >> 2) % 24), 5, 2);
    if (v > 242) { g.fillStyle = '#c08aff'; g.fillRect(px + 10, py + 12, 3, 3); }
  } else if (theme === 'castle') {
    g.fillStyle = '#93a7bc';
    g.fillRect(px, py, TILE, 1); g.fillRect(px, py, 1, TILE);
    if (v & 8) { g.fillStyle = '#c3d3e2'; g.fillRect(px + 6, py + 6, 6, 3); }
  }
}


// 바닥 그림 한 조각 (CS×CS 칸). 벽 칸은 벽 꼭대기 색으로 칠함
export const CHUNK = 24;
export function buildChunkCanvas(m, X0, Y0) {
  const CS = CHUNK;
  const c = document.createElement('canvas');
  c.width = CS * TILE; c.height = CS * TILE;
  const g = c.getContext('2d');
  for (let y = Y0; y < Y0 + CS; y++) for (let x = X0; x < X0 + CS; x++) {
    const px = (x - X0) * TILE, py = (y - Y0) * TILE;
    if (x >= m.w || y >= m.h) continue;
    const th = themeAt(m, x, y);
    const t = m.get(x, y), v = m.vari[y * m.w + x];
    if (t === T.WALL) { g.fillStyle = (v & 1) ? th.top || th.wall : th.top2 || th.wall2; g.fillRect(px, py, TILE, TILE); if (th.top) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(px + (v % 20), py + ((v >> 3) % 22), 9, 6); } continue; }
    if (t === T.LIQUID && !m.paint[y * m.w + x]) { g.fillStyle = '#2a8fe0'; g.fillRect(px, py, TILE, TILE); continue; }
    drawFloor(g, m, th, x, y, v, px, py);
  }
  const GATE_TINT = { gate1: 'rgba(90,110,140,0.22)', gate2: 'rgba(140,100,200,0.18)', gate3: 'rgba(80,200,255,0.2)' };
  for (const b of m.bossRooms) {
    const r = b.rect;
    if (b.open || r.x1 < X0 || r.x0 >= X0 + CS || r.y1 < Y0 || r.y0 >= Y0 + CS) continue;
    g.fillStyle = GATE_TINT[b.flag] || 'rgba(120,0,0,0.14)';
    g.fillRect((r.x0 - X0) * TILE, (r.y0 - Y0) * TILE, (r.x1 - r.x0 + 1) * TILE, (r.y1 - r.y0 + 1) * TILE);
    g.strokeStyle = 'rgba(170,30,30,0.45)'; g.lineWidth = 4;
    for (const rad of [4, 2.5]) { g.beginPath(); g.arc((b.cx - X0) * TILE, (b.cy - Y0) * TILE, rad * TILE, 0, Math.PI * 2); g.stroke(); }
  }
  return c;
}
