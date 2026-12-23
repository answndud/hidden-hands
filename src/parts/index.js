// 부품 세트. 부품 하나는 한 벌이다:
//   front(spec)                   앞모습. { el, target, box, drop, listen(emit), leak(act), poke(), start(act) }
//                                 target은 가리키고 누르는 자리, drop은 그 아래에 일꾼이 설 만큼 더 잡는 높이.
//                                 leak은 뒷면의 사정이 앞면으로 새어 나오는 길, poke는 뒷면에서 눌렀을 때 할 일.
//                                 poke가 없으면 그 자리에 비치는 진짜 단추나 입력창을 main.js가 찾아 누른다
//   back({ w, h, unit, spec, front }) 뒷면의 연기. { group, act, on(사건, 값), step(초), draw(), face() }
//   hung                          매달린 발판에 서므로 선반이 필요 없다
//   ledge                         선반 대신 좁은 발판에 선다
//   free                          두 손이 비어 함께 쓰는 딴짓(leisure.js)과 파업을 할 수 있다. 몇 번째 일꾼만이면 그 번호의 목록
//   wander                        첫 일꾼이 부품 안을 돌아다닌다. 크게 볼 때 따라간다
// act.workers는 이 부품의 일꾼들, act.caught(scene)은 뒤집혀서 들켰을 때, act.sounds는 낼 소리.
// 사건 가운데 near, move, press, release, leave는 watch.js가 모든 부품에 똑같이 보내고, 나머지는 listen이 보낸다.
// 뒷면의 길이는 모두 일꾼의 키가 1이고, 부품의 가운데 아래가 원점이다.
import { board } from './board.js';
import { button } from './button.js';
import { chat } from './chat.js';
import { check } from './check.js';
import { closed } from './closed.js';
import { hold } from './hold.js';
import { input } from './input.js';
import { menu } from './menu.js';
import { notice } from './notice.js';
import { orb } from './orb.js';
import { price } from './price.js';
import { progress } from './progress.js';
import { review } from './review.js';
import { save } from './save.js';
import { score } from './score.js';
import { scroll } from './scroll.js';
import { select } from './select.js';
import { slider } from './slider.js';
import { sound } from './sound.js';
import { sync } from './sync.js';
import { terms } from './terms.js';
import { theme } from './theme.js';
import { toggle } from './toggle.js';
import { visitors } from './visitors.js';

// prettier-ignore
export const parts = {
  board, button, chat, check, closed, hold, input, menu, notice, orb, price, progress,
  review, save, score, scroll, select, slider, sound, sync, terms, theme, toggle, visitors,
};
