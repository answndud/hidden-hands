// 앞면의 사건. 마우스, 손가락, 키보드를 같은 다섯 가지로 바꾼다: near, move, press, release, leave.
// 앞면이든 뒷면이든 종이 위의 같은 자리로 바꿔 재므로, 뒷면에서 비치는 부품을 가리키고 누를 수도 있다.

const NEAR = 60, // 이만큼(px) 다가오면 near
  FAR = 95, // 이만큼 멀어지면 leave. 경계에서 떨지 않게 near보다 넓다
  LINGER = 500; // 손가락은 다가오거나 떠나는 모습이 없다. 떼고 조금 뒤에 떠난 것으로 친다

// page: { at(e) 종이 위의 자리, rect() 부품이 놓인 네모, back(e) 뒷면에서 누른 것인가, poke() 뒷면에서 눌렀을 때 할 일 }
export function watch(el, emit, page) {
  let hover = false, // 커서가 가까이 있다
    focus = false, // 키보드가 와 있다
    near = false,
    held = false,
    behind = false, // 뒷면에서 눌렀다
    from = null, // 누른 자리
    timer = 0;
  const update = () => {
    const now = hover || focus || held;
    if (now === near) return;
    near = now;
    emit(near ? 'near' : 'leave');
  };
  const press = () => {
    if (held) return;
    clearTimeout(timer);
    held = true;
    update();
    emit('press');
  };
  const release = () => {
    if (!held) return;
    held = false;
    emit('release');
    update();
  };
  // 부품의 가운데에서 잰 자리를 알리고, 가장자리까지의 거리를 돌려준다
  const locate = e => {
    const at = page.at(e),
      r = page.rect();
    if (!at) return Infinity;
    const x = at.x - (r.left + r.width / 2),
      y = at.y - (r.top + r.height / 2);
    emit('move', { x, y });
    return Math.hypot(Math.max(0, Math.abs(x) - r.width / 2), Math.max(0, Math.abs(y) - r.height / 2));
  };
  const gone = () => {
    hover = false;
    update();
  };

  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    hover = locate(e) < (hover ? FAR : NEAR);
    update();
  });
  document.documentElement.addEventListener('pointerleave', gone);
  addEventListener('pointerdown', e => {
    behind = page.back(e);
    if (e.button || (!behind && !el.contains(e.target))) return;
    if (locate(e) > 0 && behind) return;
    if (e.pointerType === 'touch') hover = true;
    from = { x: e.clientX, y: e.clientY };
    press();
  });
  const up = e => {
    if (e.pointerType === 'touch' && hover) (clearTimeout(timer), (timer = setTimeout(gone, LINGER))); // 창을 잃어 먼저 뗀 것으로 쳤어도 떠난다
    // 화면을 넘기려고 쓸고 지나간 손가락은 누른 것이 아니다
    const still = e.pointerType !== 'touch' || !from || Math.hypot(e.clientX - from.x, e.clientY - from.y) < 14;
    if (held && behind && e.type === 'pointerup' && still) page.poke(e);
    release();
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  const presses = e => (e.key === 'Enter' || e.key === ' ') && !e.target.matches?.('input[type=text], textarea'); // 입력창의 빈칸은 글자다
  el.addEventListener('focusin', e => {
    if (page.quiet?.()) return;
    focus = e.target.matches(':focus-visible');
    if (focus) emit('move', { x: 0, y: 0 });
    update();
  });
  el.addEventListener('focusout', e => {
    if (el.contains(e.relatedTarget)) return;
    focus = false;
    release();
    update();
  });
  el.addEventListener('keydown', e => presses(e) && !e.repeat && press());
  addEventListener('keyup', e => presses(e) && release());
  addEventListener('blur', release); // 창을 떠나면 뗀 것을 알 수 없다
}
