// 다섯 번째 장면의 방: 첫 장면의 그 방. 밤, 아침에는 꺼져 있던 작업등 하나가 켜져 있다. 끄면 moon.js의 빛으로 바뀐다.
import { BUTTON, LAMP } from './opening.js';
import * as MOON from './moon.js';

export { BUTTON, MOON };
export const { buildRoom, DOOR, ROOM, sky, SUN } = MOON,
  name = 'night',
  LIGHT = {
    sun: [12, 9.6, 6.5], // 등에서 1만큼 떨어진 자리의 밝기
    sky: [0.05, 0.075, 0.15],
    paper: [0.15, 0.15, 0.17], // 앞면은 아직 켜져 있다
    fill: [0.085, 0.08, 0.085],
  },
  BULB = { at: [LAMP[0], LAMP[1] - 0.06, LAMP[2]], aim: [0.9, 0, 1.5], angle: 1.2, soft: 0.5 },
  AIM = [-1.0, 1.6, 1.4],
  SPAN = 6.8,
  W = { y0: 1.8, y1: 4.8, z0: 1.05, z1: 3.7 },
  SHADE = {
    axis: 'x',
    at: ROOM.left - 0.3,
    // prettier-ignore
    walls: [[W.y1, 16, -9, 14], [W.y0, W.y1, -9, W.z0], [W.y0, W.y1, W.z1, 14], [DOOR.y, W.y0, -9, 14], [-9, DOOR.y, -9, DOOR.z0], [-9, DOOR.y, DOOR.z1, 14]],
  },
  HEART = [0.4, 0.8, 1.6],
  OUT = 0.3,
  WIDE = 7.3, // 좁은 화면에서도 방의 양 끝이 잘리지 않는다
  BEAM = { color: '#8fb4ff', opacity: 0.05, far: 8.4 },
  pane = (u, v) => [ROOM.left + 0.05, W.y0 + u * (W.y1 - W.y0), W.z0 + v * (W.z1 - W.z0)],
  BAG = { x: 1.95, z: 1.35 },
  BENCH = { x: 3.0, y: 0.635, z: 0.66 };
