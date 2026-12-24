// 셋째 장면의 큰 글자, 방문자가 친 말의 치수. 앞면의 HTML과 뒷면의 방이 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 앞에서 본 대로 x는 오른쪽, y는 위로 자라고, 원점은 글자 전체의 한가운데 아래의 바닥이다.
// 뒤에서는 좌우가 바뀌므로 방의 x는 -x다. 획의 x는 한가운데, y는 아랫변이다.
export const COUNT = 5, // 글자 칸
  SAMPLE = '아무 말', // 아직 아무것도 치지 않았을 때 서 있는 말
  GAP = 0.16;

function lay({ wide, cards, level, human, texts, size, stretch = 1 }) {
  const w = (wide - GAP * (COUNT - 1)) / COUNT,
    strokes = {};
  for (let i = 0; i < COUNT; i++) strokes[`c${i}`] = { x: -wide / 2 + w / 2 + i * (w + GAP), y: cards.y, w, h: cards.h, kind: 'slab' };
  strokes.level = { ...level, kind: 'level' }; // ㅡ. t는 그 위에 얹힌 ㅇ의 반지름, s는 구멍의 반지름
  strokes.human = { ...human, kind: 'human' }; // ㅁ. t와 s는 누운 획과 선 획의 굵기
  return { strokes, row: { x: 0, y: cards.y, w: wide, h: cards.h }, texts, size, stretch };
}
export const LAYOUTS = {
  // 위에 글자, 아래에 ㅡ와 ㅇ, ㅁ
  wide: lay({
    wide: 14.2,
    cards: { y: 4.3, h: 3 },
    level: { x: -2.8, y: 1.4, w: 8.6, h: 1.12, t: 1.32, s: 0.56 },
    human: { x: 5, y: 0, w: 4.2, h: 3.93, t: 1.15, s: 1.15 },
    size: 2.62, // 큰 글자의 크기
    texts: {
      h2: { x: -7.12, y: -0.06, w: 4 },
      lead: { x: -3.72, y: -0.07, w: 3 },
      said: { x: -0.35, top: 0.52, w: 3 },
    },
  }),
  // 세로로 긴 화면: 글자, ㅡ와 ㅇ, 글, ㅁ의 차례로 쌓는다
  tall: lay({
    wide: 7,
    cards: { y: 11.2, h: 2.2 },
    level: { x: 0, y: 8.8, w: 7, h: 1, t: 1.12, s: 0.5 },
    human: { x: 0, y: 0, w: 7, h: 5.2, t: 1.55, s: 1.8 },
    size: 1.28,
    stretch: 1.36, // 좁고 긴 판을 채우게 위아래로 늘인다
    texts: {
      h2: { x: -3.5, y: 6.85, w: 6 },
      lead: { x: -3.48, y: 5.92, w: 4 },
      said: { x: 0.2, top: 6.29, w: 3.3 },
    },
  }),
};

// 뒤에서 사람이 서고 물건이 놓이는 자리. base는 수레가 다니는 층의 바닥, end는 글자판을 쌓아 둔 쪽의 끝, pole은 표시를 든 손에서 표시의 한가운데까지
function spots(kind, { base, stock, pile, ladder, rest, ground, scale, down }) {
  const { strokes } = LAYOUTS[kind],
    { c0, level, human } = strokes,
    deck = c0.y - 0.08,
    zero = -(level.x - level.w / 2 + level.t),
    full = -(level.x + level.w / 2 - level.t),
    hole = human.y + human.h / 2;
  return {
    kind,
    base,
    CELLS: { count: COUNT, first: -c0.x, gap: c0.w + GAP, w: c0.w, h: c0.h, y: c0.y + c0.h / 2 },
    DECK: { x0: -7.3 * (c0.w > 2 ? 1 : 0.5), x1: stock + 0.75, y: deck, z0: 0.36, z: 1.06 }, // 글자를 끼우는 발판. 벽과의 틈으로 글자판을 끌어올린다
    STACK: { x: stock, y: base + c0.h / 2 + 0.05, z: 0.2 }, // 글자판을 세워 둔 자리
    POST: { x: stock, z: 0.66 }, // 나르는 이의 자리
    PILE: { x: pile, y: base + 0.2, z: 1.8 }, // 떨어지면 받아 주는 자루 더미
    LADDER: { x: ladder, foot: 1.98, top: 1.14 },
    TRACK: { zero, full, y: level.y + level.h / 2, z: 0.98, base }, // ㅇ이 0과 100에 놓이는 x
    CHECK: { x: -human.x, y: hole, rest: ground + down, z: 0.64, ground, scale, pole: hole - ground - 0.58 }, // 체크 표시를 드는 자리
    REST: { x: rest, z: 1.02 }, // 걸터앉는 자리
  };
}
export const PLACES = {
    wide: spots('wide', { base: 0, stock: 8.1, pile: 8.2, ladder: 6.55, rest: 3.4, ground: 0, scale: 1.1, down: 0.54 }),
    tall: spots('tall', { base: 7.34, stock: 4.25, pile: 4.35, ladder: 2.95, rest: 1.6, ground: 0, scale: 1.55, down: 0.7 }),
  },
  START = 70;
// 앞에서 본 체크 표시. 한가운데가 원점이고, 구도의 scale을 곱해 그린다
export const TICK = {
  points: [
    [-0.5, 0.0],
    [-0.16, -0.34],
    [0.5, 0.36],
  ],
  thick: 0.25,
};
