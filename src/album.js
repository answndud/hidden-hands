// 사원증 모음. 뒷면에서 만난 일꾼마다 그림 카드가 한 장 생긴다. 글은 쓰지 않고, 화면 읽기 프로그램에만 말로 알려 준다.
import { CARDS } from './cards.js';
import { html, svg } from './parts/dom.js';

const icon = (d, className) =>
  svg('svg', { viewBox: '0 0 48 48', class: className, 'aria-hidden': 'true' }, svg('path', { d, fill: 'none', stroke: 'currentColor' }));
// 다섯씩 묶어 그은 금
function tally(years) {
  let d = '';
  for (let i = 0; i < years; i++) {
    const x = Math.floor(i / 5) * 21 + (i % 5) * 4 + 2;
    d += i % 5 < 4 ? `M${x} 2l${i % 2 ? 0.6 : -0.6} 12` : `M${x - 18} 12l17-8`;
  }
  const wide = Math.ceil(years / 5) * 21;
  return svg('svg', { viewBox: `0 0 ${wide} 16`, width: wide * 0.72, height: 11.5, class: 'tally', 'aria-hidden': 'true' }, svg('path', { d, fill: 'none', stroke: 'currentColor' })); // prettier-ignore
}

// words는 내용 파일의 글, roster는 기록, look(kind)은 그 일꾼의 { band, size }, photo(card)는 증명사진 캔버스
export function createAlbum(words, { roster, look, photo, again }) {
  const list = html('ol', {}),
    count = html('p', { className: 'count' }),
    shut = html('button', { type: 'button', className: 'shut-album', autofocus: true }, words.close),
    gift = html('button', { type: 'button', className: 'again' }, words.again),
    box = html('dialog', { id: 'album', ariaLabel: words.open }, html('div', { className: 'top' }, html('h2', {}, words.open), count, gift, shut), list), // prettier-ignore
    opener = html('button', { type: 'button', id: 'cards' });
  const slots = CARDS.map((card, i) => {
    const no = String(i + 1).padStart(2, '0'),
      li = html('li', { className: 'blank' }, html('b', {}, no));
    list.append(li);
    return { card, li, no, done: false };
  });
  const show = slot => {
    const { card, li, no } = slot,
      { band } = look(card.kind);
    slot.done = true;
    li.className = '';
    li.style.setProperty('--band', band);
    const words = html('p', { className: 'unseen' }, `${no}번 일꾼, 담당은 ${card.job}, 근속 ${card.years}년`),
      dream = html('span', { className: 'dream' }, icon(card.dream));
    li.replaceChildren(html('b', { ariaHidden: 'true' }, no), photo(card), html('span', { className: 'row-of' }, icon(card.tool, 'tool'), dream), tally(card.years), words); // prettier-ignore
  };
  // 사진은 한 장씩 찍는다. 한꺼번에 찍으면 멈칫한다
  const develop = () => {
    if (!box.open) return;
    const next = slots.find(s => !s.done && roster.has(s.card.kind));
    if (!next) return;
    show(next);
    requestAnimationFrame(develop);
  };
  const album = { box, opener, slots };
  album.refresh = fresh => {
    const text = `${roster.count()}/${CARDS.length}`;
    opener.textContent = `${words.open} ${text}`;
    count.textContent = text;
    gift.hidden = !roster.full();
    if (!fresh) return;
    opener.style.setProperty('--band', look(fresh).band);
    opener.classList.remove('fresh');
    void opener.offsetWidth; // 같은 움직임을 처음부터 다시 튼다
    opener.classList.add('fresh');
  };
  opener.onclick = () => {
    box.showModal();
    develop();
  };
  shut.onclick = () => box.close();
  gift.onclick = () => (box.close(), again());
  box.addEventListener('click', e => e.target === box && box.close());
  // 카드를 보는 동안의 손짓은 뒤의 일꾼에게 가지 않는다
  for (const name of ['pointermove', 'pointerdown', 'pointerup', 'keydown', 'keyup', 'wheel', 'touchstart', 'touchmove'])
    box.addEventListener(name, e => e.stopPropagation(), { passive: true });
  album.refresh();
  return album;
}
