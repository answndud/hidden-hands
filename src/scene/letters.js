// 큰 글자 "무인"의 치수. 앞면의 HTML과 뒷면의 방이 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 앞에서 본 대로 x는 오른쪽, y는 위로 자라고, 원점은 "무"의 가로획 한가운데 아래의 바닥이다.
// 뒤에서는 좌우가 바뀌므로 방의 x는 -x다. 획의 x는 한가운데, y는 아랫변이다.
export const LIP = 0.13, // 파란 획이 종이에서 떠 있는 두께. 눌리면 이만큼 들어간다
  UNDER = 0.7; // 파란 획의 아랫변. 일꾼이 손을 뻗어 받칠 수 있는 높이

const T = 1.16, // 가로로 누운 획의 굵기
  S = 1.24, // 선 획의 굵기. 같은 굵기로 그으면 선 획이 가늘어 보인다
  leg = { x: 0, y: 0, w: S, h: UNDER, kind: 'block' },
  bar = { x: 0, y: UNDER, w: 7, h: T + LIP, kind: 'bar' };

export const LAYOUTS = {
  // 옆으로 나란히
  wide: {
    strokes: {
      mieum: { x: 0, y: 2.38, w: 5.7, h: 4.92, kind: 'frame', t: T, s: S },
      bar,
      leg,
      ieung: { x: 6.44, y: 2.68, w: 4.68, h: 4.68, kind: 'ring', t: 1.2 }, // 둥근 것은 위로 조금 넘겨야 같은 높이로 보인다
      i: { x: 10.08, y: 1.56, w: S, h: 5.74, kind: 'block' },
      nieun: { x: 7.55, y: 0, w: 6.3, h: 2.28, kind: 'corner', t: T, s: S },
    },
    // 글이 앉는 자리: 왼쪽, 아래, 너비. top이 있으면 위에서 잰다
    texts: {
      h1: { x: -1.61 + 0.3, y: 3.54 + 0.3, w: 2.7 },
      lead: { x: 5.64 + 0.32, y: 1.16 + 0.3, w: 3.3 },
      said: { x: -3.5, top: UNDER - 0.13, w: 2.8 },
    },
  },
  // 세로로 긴 화면: 위아래로 쌓는다. 뒤에서는 "인"이 아래층에 서 있다
  tall: {
    strokes: {
      mieum: { x: 0, y: 2.38, w: 5.7, h: 4.06, kind: 'frame', t: T, s: S },
      bar,
      leg,
      ieung: { x: -1.52, y: -4.5, w: 3.96, h: 3.96, kind: 'ring', t: 1.16 },
      i: { x: 2.88, y: -5.44, w: S, h: 4.86, kind: 'block' },
      nieun: { x: 0.12, y: -7, w: 6.76, h: 2.1, kind: 'corner', t: T, s: S },
    },
    texts: {
      h1: { x: -1.61 + 0.24, y: 3.54 + 0.24, w: 2.8 },
      lead: { x: -2.02 + 0.26, y: -5.84 + 0.12, w: 3.9 },
      said: { x: -3.5, top: UNDER - 0.13, w: 2.85 },
    },
  },
};
export const TALL = 4 / 5, // 너비가 높이의 이만큼보다 좁으면 위아래로 쌓는다. scene.css의 max-aspect-ratio와 같다
  kindOf = (w, h) => (w / h <= TALL ? 'tall' : 'wide');

// 획마다 얼마나 움직였는가: { x, y, tilt }. 앞에서 본 대로 tilt는 시계 방향(라디안)이고 획의 한가운데를 축으로 돈다.
// 앞면은 CSS로, 뒷면은 물건의 자리로 옮긴다. 처지고 주저앉는 것도 여기에 적는다
export function createSway() {
  const list = Object.fromEntries(Object.keys(LAYOUTS.wide.strokes).map(id => [id, { x: 0, y: 0, tilt: 0 }])),
    from = Object.fromEntries(Object.keys(list).map(id => [id, { x: 0, y: 0, tilt: 0 }])), // 흔들림만 따로 적는다. 누웠다 일어서는 자세는 list에 더해진다
    speed = Object.fromEntries(Object.keys(list).map(id => [id, { x: 0, y: 0, tilt: 0 }])),
    // 받치는 사람이 없는 만큼(0~1) 어디로 가는가
    loose = {
      bar: { y: -0.06, tilt: 0.004 },
      mieum: { y: -0.075, tilt: -0.013 },
    },
    // 부딪히면 받는 충격
    hit = {
      bar: { y: -0.5, tilt: 0.1 },
      mieum: { y: -0.7, tilt: -0.34 },
      ieung: { tilt: 0.05, y: -0.22 },
      i: { tilt: 0.1 },
      nieun: { tilt: -0.02, y: -0.08 },
    };
  return {
    strokes: list,
    // side는 누른 쪽. 누른 쪽으로 기운다
    kick(k, side = 1) {
      for (const id in hit) for (const key in hit[id]) speed[id][key] += hit[id][key] * k * (key === 'tilt' ? side : 1);
    },
    // 제자리에 닿아 덜컹한다
    jolt(id) {
      speed[id].tilt += 0.09;
      speed[id].y -= 0.25;
    },
    step(dt, off, side = 1) {
      for (const id in list)
        for (const key of ['x', 'y', 'tilt']) {
          const to = (loose[id]?.[key] ?? 0) * off * (key === 'tilt' ? side : 1),
            w = 21;
          speed[id][key] += (w * w * (to - from[id][key]) - 0.42 * w * speed[id][key]) * dt;
          list[id][key] = from[id][key] += speed[id][key] * dt;
        }
    },
  };
}
