// 불을 끈 뒤의 같은 방. 달빛이 창과 열린 문으로 든다. 이 값으로 light/moon.png를 굽는다.
import * as workshop from './workshop.js';

export const DOOR = { z0: 1.5, z1: 2.85, y: 1.62 };
export const { ROOM } = workshop,
  name = 'moon',
  SUN = (v => v.map(c => c / Math.hypot(...v)))([-0.87, 0.26, 0.3]),
  GAIN = 4, // 어두운 빛이 뭉개지지 않게 이만큼 밝게 구워 두고, 화면에서 도로 나눈다
  LIGHT = { sun: [2.6, 3.4, 4.8], sky: [1.6, 2.2, 3.6], paper: [0.11, 0.135, 0.2], fill: [0.3, 0.36, 0.52] };
const W = workshop.WINDOW;
// 창이나 문 밖의 하늘이 보이는가
export const sky = (ox, oy, oz, dx, dy, dz) => {
    const wall = ROOM.left - 0.14;
    if (dx >= 0 || ox <= wall) return 0;
    const t = (wall - ox) / dx,
      y = oy + dy * t,
      z = oz + dz * t;
    return (y > W.y0 && y < W.y1 && z > W.z0 && z < W.z1) || (y > 0 && y < DOOR.y && z > DOOR.z0 && z < DOOR.z1) ? t : 0;
  },
  buildRoom = () => workshop.buildRoom(DOOR);
