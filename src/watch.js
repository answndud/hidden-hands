// 앞면의 사건. 마우스, 손가락, 키보드를 같은 다섯 가지로 바꾼다: near, move, press, release, leave.

const NEAR = 70, // 이만큼(px) 다가오면 near
  FAR = 110, // 이만큼 멀어지면 leave. 경계에서 떨지 않게 near보다 넓다
  LINGER = 500; // 손가락은 다가오거나 떠나는 모습이 없다. 떼고 조금 뒤에 떠난 것으로 친다

export function watch(el, emit) {
  let hover = false, // 커서가 가까이 있다
    focus = false, // 키보드가 와 있다
    near = false,
    held = false,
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
    const r = el.getBoundingClientRect(),
      x = e.clientX - (r.left + r.right) / 2,
      y = e.clientY - (r.top + r.bottom) / 2;
    emit('move', { x, y });
    return Math.hypot(Math.max(0, Math.abs(x) - r.width / 2), Math.max(0, Math.abs(y) - r.height / 2));
  };
  const gone = () => {
    hover = false;
    update();
  };

  addEventListener('pointermove', e => {
    const far = locate(e);
    if (e.pointerType === 'touch') return;
    hover = far < (hover ? FAR : NEAR);
    update();
  });
  document.documentElement.addEventListener('pointerleave', gone);
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    locate(e);
    if (e.pointerType === 'touch') hover = true;
    press();
  });
  const up = e => {
    if (e.pointerType === 'touch' && held) timer = setTimeout(gone, LINGER);
    release();
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);

  const presses = e => e.key === 'Enter' || e.key === ' ';
  el.addEventListener('focus', () => {
    focus = el.matches(':focus-visible');
    update();
  });
  el.addEventListener('blur', () => {
    focus = false;
    release();
    update();
  });
  el.addEventListener('keydown', e => presses(e) && !e.repeat && press());
  addEventListener('keyup', e => presses(e) && release());
  addEventListener('blur', release); // 창을 떠나면 뗀 것을 알 수 없다
}
