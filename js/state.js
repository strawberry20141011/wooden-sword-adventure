// 게임 전체가 같이 쓰는 상태 (다른 파일보다 먼저 준비되도록 따로 둠)
export const G = {
  map: null, player: null,
  monsters: [], drops: [], projs: [], effects: [], texts: [], respawns: [], allies: [], zonesFx: [],
  flags: {}, bossTimers: {},
  time: 0, paused: false,
  mouse: { sx: 0, sy: 0, wx: 0, wy: 0, down: false },
  cam: { x: 0, y: 0, zoom: 1 },
  hooks: {},
};
