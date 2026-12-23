// 부품 세트. 부품 하나는 한 벌이다:
//   front(spec)              앞모습. { el, leak(act) }를 돌려준다. leak은 뒷면의 사정이 앞면으로 새어 나오는 길이다
//   back({ w, unit, spec })  뒷면의 연기. { group, act, on(사건, 값), step(초) }를 돌려준다
// 둘을 잇는 사건은 watch.js가 모든 부품에 똑같이 보낸다: near, move, press, release, leave.
// 뒷면의 길이는 모두 일꾼의 키가 1이고, 부품의 가운데 아래가 원점이다.
import { button } from './button.js';

export const parts = { button };
