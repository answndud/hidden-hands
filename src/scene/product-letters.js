// 큰 글자 "1204"의 치수. 앞면의 HTML과 뒷면의 방이 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 앞에서 본 대로 x는 오른쪽, y는 위로 자라고, 원점은 글자 전체의 한가운데 아래의 바닥이다.
// 뒤에서는 좌우가 바뀌므로 방의 x는 -x다. 획의 x는 한가운데, y는 아랫변이다.
export const LIP = 0.13, // 파란 획이 종이에서 떠 있는 두께
  MOST = 2.35, // 오늘의 막대가 오를 수 있는 높이
  DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  PAST = [1.1, 1.55, 0.9, 1.75, 2.1, 2.6]; // 지난날의 막대. 월요일부터

// 폭 wide를 나눠 쓰는 숫자판 넷과 막대 일곱
const row = (left, wide, n, gap) => {
  const w = (wide - gap * (n - 1)) / n;
  return { w, at: i => left + w / 2 + i * (w + gap) };
};
function lay({ wide, cards, order, texts, size }) {
  const digit = row(-7.1 * (wide / 14.2), cards.wide, 4, 0.16),
    day = row(-7.1 * (wide / 14.2), cards.wide, 7, cards.wide > 8 ? 0.177 : 0.163),
    strokes = {};
  for (let i = 0; i < 4; i++) strokes[`d${i}`] = { x: digit.at(i), y: cards.y, w: digit.w, h: cards.h, kind: 'card' };
  strokes.order = { ...order, kind: 'bar' };
  DAYS.forEach((id, i) => (strokes[id] = { x: day.at(i), y: 0, w: day.w, h: PAST[i], kind: 'block' }));
  strokes.today = { x: day.at(6), y: 0, w: day.w, h: MOST, kind: 'bar' };
  return { strokes, texts, size };
}
export const LAYOUTS = {
  // 왼쪽에 숫자와 막대, 오른쪽에 단추와 글
  wide: lay({
    wide: 14.2,
    cards: { wide: 9.6, y: 3.1, h: 4.2 },
    order: { x: 5.04, y: 3.1, w: 4.12, h: 4.2 },
    size: 3.52, // 숫자의 글자 크기
    texts: {
      h2: { x: 2.98, y: 1.5, w: 4 },
      lead: { x: 3, y: 0.72, w: 4 },
      note: { x: 3, y: 0, w: 4 },
      said: { x: 3, top: 0.62, w: 4 },
    },
  }),
  // 세로로 긴 화면: 숫자, 단추, 글, 막대의 차례로 쌓는다
  tall: lay({
    wide: 7,
    cards: { wide: 7, y: 9.9, h: 3.5 },
    order: { x: 0, y: 7, w: 7, h: 2.5 },
    size: 2.52,
    texts: {
      h2: { x: -3.5, y: 5.36, w: 6 },
      lead: { x: -3.48, y: 4.44, w: 6 },
      note: { x: -3.48, y: 3.62, w: 4 },
      said: { x: 0.3, top: 4.05, w: 3.2 },
    },
  }),
};
