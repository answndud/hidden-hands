// 없는 주소(404)의 큰 글자 "문"의 치수. 앞면의 HTML과 뒷면의 방이 함께 읽는다. 화면과 상관없는 계산만 한다.
// 1은 일꾼의 키. 앞에서 본 대로 x는 오른쪽, y는 위로 자라고, 원점은 글자 한가운데 아래의 바닥이다. 뒤에서는 좌우가 바뀌므로 방의 x는 -x다.
// 파란 ㅁ이 진짜 문이다. 위에 달려 있는데, 길 잃은 일꾼은 지도를 거꾸로 들고("곰") 맨 아래에서 찾는다.
import { LIP } from './letters.js';

export const RISE = 1.05; // 문이 올라가는 높이. 그 밑으로 사람이 빠져나간다

export const LAYOUTS = {
  wide: {
    strokes: {
      mieum: { x: 0, y: 2.92, w: 6.8, h: 2.64 + LIP, t: 0.8, s: 0.95, kind: 'door' },
      eu: { x: 0, y: 1.88, w: 9, h: 0.84, kind: 'block' },
      leg: { x: 0, y: 1.08, w: 0.95, h: 0.82, kind: 'block' },
      nieun: { x: 0, y: 0, w: 6.8, h: 1.62, t: 0.82, s: 0.95, kind: 'corner' },
    },
    texts: {
      h1: { x: -2.45 + 0.24, y: 2.92 + LIP + 0.8 + 0.2, w: 4.6 },
      lead: { x: 0.475 + 0.28, y: 0.82 + 0.2, w: 2.7 },
      said: { x: -3.4, top: -0.1, w: 2.8 },
    },
  },
  // 세로로 긴 화면: 같은 글자를 위로 늘인다
  tall: {
    strokes: {
      mieum: { x: 0, y: 4.2, w: 5, h: 4.7 + LIP, t: 1.04, s: 1.1, kind: 'door' },
      eu: { x: 0, y: 2.92, w: 5.7, h: 1.04, kind: 'block' },
      leg: { x: 0, y: 1.42, w: 1.1, h: 1.52, kind: 'block' },
      nieun: { x: 0, y: 0, w: 5, h: 2.62, t: 1.06, s: 1.1, kind: 'corner' },
    },
    texts: {
      h1: { x: -1.4 + 0.2, y: 6.2, w: 2.5 },
      lead: { x: 0.55 + 0.24, y: 1.06 + 0.2, w: 2.2 },
      said: { x: -2.5, top: -0.1, w: 2.8 },
    },
  },
};

// 뒤에서 물건이 놓이고 사람이 서는 자리
function spots(kind, { post, camp, bag, ladder, knock, walk }) {
  const { eu, mieum } = LAYOUTS[kind].strokes;
  return {
    kind,
    POST: { x: post, z: 2, r: 0.92 }, // 팻말과, 그 둘레를 맴도는 길
    CAMP: { x: camp, z: 0.95, h: 0.62 }, // 하룻밤 지낸 자리. 등을 올려 둔 상자
    BAG: { x: bag, z: 1.5 },
    DECK: eu.y + eu.h + 0.06, // 문 앞의 발판
    LADDER: { x: ladder, foot: 1.5, head: 1.02 }, // 문으로 오르는 사다리. 바닥과 발판에서 종이까지의 거리
    KNOCK: knock, // ㄴ을 두드리는 자리(x)의 왼쪽과 오른쪽 끝
    WALK: walk, // 걸어 다닐 수 있는 x의 양 끝
    DOOR: { w: mieum.w, h: mieum.h, y: mieum.y, x: ladder - 0.2 },
  };
}
export const PLACES = {
  wide: spots('wide', { post: -3.55, camp: 4.35, bag: 3.55, ladder: 1.46, knock: [-1.9, 0.6], walk: [-6.2, 5] }),
  tall: spots('tall', { post: -1.75, camp: 3.0, bag: 2.25, ladder: 0.98, knock: [-1.2, 0.3], walk: [-4, 4] }),
};
