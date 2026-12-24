// 넷째 장면의 큰 글자 "0"과 요금판의 치수. 앞면의 HTML과 뒷면의 방이 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 앞에서 본 대로 x는 오른쪽, y는 위로 자라고, 원점은 글자 전체의 한가운데 아래의 바닥이다.
// 뒤에서는 좌우가 바뀌므로 방의 x는 -x다. 획의 x는 한가운데, y는 아랫변이다.
export const START = 4, // 아무도 붙들지 않으면 0이 기울어 멈추는 수. 진짜 인원이다
  MOST = 5,
  REST = 0.032, // 하루 종일 붙들고 있어서 처음부터 조금 기울어 있다
  STEP = 0.038, // 한 사람마다 더 기우는 각도
  COSTS = [
    ['0원', '0원'],
    ['19,000원', '15,200원'],
    ['49,000원', '39,200원'],
  ];

function lay({ zero, more, less, term, plans, texts }) {
  const strokes = {
    zero: { ...zero, kind: 'zero' },
    more: { ...more, kind: 'key' },
    less: { ...less, kind: 'key' },
    term: { ...term, kind: 'term' },
  };
  // 개인, 팀, 기업의 차례로 위에서 아래로. 비싼 것일수록 무거워서 아래에 있다
  for (let i = 0; i < 3; i++) strokes[`p${i}`] = { x: plans.x, y: plans.pitch * (2 - i), w: plans.w, h: plans.h, kind: 'plan' };
  return { strokes, texts, size: plans.row };
}
export const LAYOUTS = {
  // 0, 더하기와 빼기, 요금판의 세 기둥
  wide: lay({
    zero: { x: -5.18, y: 0, w: 4, h: 7.3, t: 1.16 },
    more: { x: -0.65, y: 4.93, w: 2.4, h: 2.37 },
    less: { x: -0.65, y: 2.4, w: 2.4, h: 2.37 },
    term: { x: 3.925, y: 6.5, w: 6.35, h: 0.8 },
    plans: { x: 3.925, w: 6.35, pitch: 2.15, h: 2, row: 1 },
    texts: {
      h2: { x: -1.87, y: 0.99, w: 3 },
      lead: { x: -1.85, y: 0.35, w: 3 },
      said: { x: -1.85, top: 0.27, w: 3 },
    },
  }),
  // 세로로 긴 화면: 위층에 0과 단추, 아래에 요금판
  tall: lay({
    zero: { x: -1.93, y: 8.05, w: 3.3, h: 5.25, t: 0.95 },
    more: { x: 2.13, y: 10.75, w: 2.74, h: 2.55 },
    less: { x: 2.13, y: 8.05, w: 2.74, h: 2.55 },
    term: { x: 0, y: 5.3, w: 7, h: 0.88 },
    plans: { x: 0, w: 7, pitch: 1.77, h: 1.62, row: 0.82 },
    texts: {
      h2: { x: -3.53, y: 7.16, w: 6 },
      lead: { x: -3.48, y: 6.33, w: 4 },
      said: { x: 0.5, top: 7.0, w: 3 },
    },
  }),
};

// 0은 밑이 둥글어서 붙들지 않으면 구른다. 바닥에 닿은 채 구른 자리를 앞에서 본 대로 돌려준다: { x, y, tilt }
export function rollOf(kind, count) {
  const { w, h } = LAYOUTS[kind].strokes.zero,
    r = w / 2,
    a = REST + STEP * count,
    far = h / 2 - r;
  return { x: r * a + far * Math.sin(a), y: far * (Math.cos(a) - 1), tilt: a };
}

// 뒤에서 사람이 서고 물건이 놓이는 자리. base는 주인공이 선 층의 바닥
function spots(kind, { pivot, board, lean, march, bag, pulley }) {
  const { strokes, size } = LAYOUTS[kind],
    { zero, p0 } = strokes,
    r = zero.w / 2,
    base = zero.y,
    side = -(p0.x + p0.w / 2), // 요금판의 앞에서 본 오른쪽 끝
    pin = side + 0.24 + board / 2; // 값을 적은 판의 한가운데. 지렛대의 끝이 여기를 든다
  return {
    kind,
    base,
    ZERO: { x: -zero.x, r },
    // 0의 옆구리에서, 바닥에서 y만큼 올라간 자리의 x
    flank: (count, y) => -zero.x - r * (REST + STEP * count) - Math.sqrt(Math.max(0, r * r - (r - y) ** 2)),
    PLANS: [0, 1, 2].map(i => ({ x: (pivot + pin) / 2, up: strokes[`p${i}`].y })), // 드는 사람의 자리
    LEVER: { pivot, pin, long: pivot - pin },
    BOARD: { x: pin, wide: board, row: size, low: 0.15, edge: side + 0.3 }, // low는 요금판의 바닥에서 값이 보이는 창까지
    LEAN: [...[0, 1, 2].map(() => (pivot + pin) / 2 + 1), lean], // 팻말을 기대어 둔 자리
    MARCH: { x: march[0], z: march[1], deck: 1.66 }, // 파업할 때 서는 자리
    BAG: { x: bag[0], z: bag[1] },
    PULLEY: { x: pulley, y: zero.y + zero.h + 0.16, z: 0.72 }, // 0을 끌어당기는 추의 도르래
  };
}
export const PLACES = {
  wide: spots('wide', { pivot: -1.02, board: 4.5, lean: 0.35, march: [1.15, 2.35], bag: [1.95, 1.75], pulley: 1.35 }),
  tall: spots('tall', { pivot: 3.2, board: 3.9, lean: -1.9, march: [-0.95, 2.2], bag: [-1.55, 1.7], pulley: -1.3 }),
};
