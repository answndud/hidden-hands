// 뒤집는 손짓: 들뜬 모서리를 누르거나 끌기, 맨 아래를 지나 계속 내리기, Esc로 돌아오기.
import { clamp } from './util.js';

const LONG = 1.25, // 한 번 뒤집는 데 걸리는 시간(초)
  PAST = 420; // 맨 아래에서 이만큼(px) 더 내리면 넘어간다

export function createFlip(corner, { quick, last = () => true }) {
  // k는 뒤집힌 정도, goal은 가려는 쪽
  const flip = { k: 0, goal: 0 };
  let drag = null,
    past = 0, // 맨 아래를 지나 더 내린 거리
    rested = 0,
    dragged = false;

  const go = goal => {
    flip.goal = goal;
    past = 0;
  };
  corner.addEventListener('click', e => {
    if (!dragged || !e.detail) go(flip.goal ? 0 : 1);
    dragged = false;
  });
  corner.addEventListener('pointerdown', e => {
    if (e.button) return;
    dragged = false;
    drag = { x: e.clientX, k: flip.k, id: e.pointerId };
    corner.setPointerCapture(e.pointerId);
  });
  corner.addEventListener('pointermove', e => {
    if (!drag) return;
    const far = drag.x - e.clientX;
    if (Math.abs(far) > 6) dragged = true;
    if (dragged) flip.k = clamp(drag.k + (drag.k > 0.5 ? -1 : 1) * (far / (innerWidth * 0.8)), 0, 1);
  });
  const drop = () => {
    if (!drag) return;
    // 조금만 끌어도 가려던 쪽으로 넘어간다
    if (dragged) go(drag.k > 0.5 ? (flip.k < 0.85 ? 0 : 1) : flip.k > 0.15 ? 1 : 0);
    drag = null;
  };
  corner.addEventListener('pointerup', drop);
  corner.addEventListener('pointercancel', drop);
  addEventListener('keydown', e => e.key === 'Escape' && !e.isComposing && flip.goal && go(0));

  // last는 더 내려갈 화면이 없는가
  const bottom = () => last() && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const more = far => {
    if (flip.goal || !bottom()) return;
    past = Math.max(0, past + far);
    rested = 0;
    if (past > PAST) go(1);
  };
  addEventListener('wheel', e => !e.ctrlKey && more(e.deltaY * (e.deltaMode ? 30 : 1)), { passive: true });
  let y = null; // 한 손가락으로 민 마지막 자리
  addEventListener('touchstart', e => (y = e.touches.length > 1 ? null : e.touches[0].clientY), { passive: true });
  addEventListener(
    'touchmove',
    e => {
      if (e.touches.length > 1) return void (y = null); // 두 손가락은 확대다
      if (y !== null) more((y - e.touches[0].clientY) * 1.6);
      y = e.touches[0].clientY;
    },
    { passive: true },
  );

  flip.step = dt => {
    if (drag && dragged) return;
    rested += dt;
    if (rested > 0.25) past = Math.max(0, past - dt * 1400);
    // 더 내리는 동안에는 넘어가려다 만다
    const to = flip.goal || (past / PAST) * 0.2,
      most = dt / (quick() ? 0.16 : LONG);
    flip.k += clamp(to - flip.k, -most, most);
  };
  return flip;
}
