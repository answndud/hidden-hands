// 부품 세트. 부품 하나는 한 벌이다:
//   front(spec)                   앞모습. { el, target, listen(emit), leak(act), poke() }
//                                 leak은 뒷면의 사정이 앞면으로 새어 나오는 길, poke는 뒷면에서 눌렀을 때 할 일
//   back({ w, unit, spec, front }) 뒷면의 연기. { group, act, on(사건, 값), step(초), draw(), face() }
// act.workers는 이 부품의 일꾼들, act.caught(scene)은 뒤집혀서 들켰을 때, act.sounds는 낼 소리.
// 사건 가운데 near, move, press, release, leave는 watch.js가 모든 부품에 똑같이 보내고, 나머지는 listen이 보낸다.
// 뒷면의 길이는 모두 일꾼의 키가 1이고, 부품의 가운데 아래가 원점이다.
import { button } from './button.js';
import { input } from './input.js';
import { scroll } from './scroll.js';

export const parts = { button, input, scroll };
