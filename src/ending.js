// 결말. 일꾼을 다 만나면 앞면으로 서툰 그림 한 장이 밀려 나온다. 끄기 단추를 누르면 불이 꺼지고 모두 집에 간다.
import { html, svg } from './parts/dom.js';

// 크레용으로 그린 듯 흔들리는 선. [색, 굵기, 선]
const STROKES = [
  ['#31415f', 26, 'M20 24q90 8 180-2t104 3M18 52q120-9 284 3M22 80q130 8 280-4M16 106q150-7 290 5M20 132q140 7 284-3'],
  ['#5d7352', 17, 'M12 168q80-16 160-6t140-5M10 184q150-9 302 1M14 199q140 5 296-3'],
  ['#ffe28a', 15, 'M243 44q14-3 16 8t-11 13-15-8 10-13M246 53l6 1'],
  ['#ffffff', 4, 'M42 30l1 8M38 34l9-1M112 20l0 7M108 24l8 0M176 48l1 7M172 52l9-1M296 84l0 6M293 87l7 0M78 74l0 6M74 77l8 0'],
  ['#d9c19a', 8, 'M176 206q-14-20 8-30t46-20'],
  ['#8a4b33', 9, 'M38 120q18-19 36-30 17 13 35 31'],
  ['#e9d3ad', 15, 'M52 126l1 34M66 124l0 37M80 124l-1 37M94 126l0 34'],
  ['#ffc845', 10, 'M61 136l11-1M61 142l11 0'],
  ['#7a4a2c', 9, 'M87 146l0 15'],
  ['#1f5eff', 13, 'M189 158l-3 22'],
  ['#d6a871', 5, 'M186 184l-7 15-5-1M187 184l7 14-5 2M184 163l-10 12M193 163l9 11'],
  ['#ffd23e', 12, 'M182 146q7-10 15 0M180 149l20 0'],
  ['#7a4a2c', 7, 'M200 178l8 0M200 181l8 0'],
];
const drawing = label =>
  svg(
    'svg',
    { viewBox: '0 0 320 214', role: 'img', 'aria-label': label },
    svg('filter', { id: 'crayon', x: '-5%', y: '-5%', width: '110%', height: '110%' }, svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.35, numOctaves: 2, seed: 4, result: 'n' }), svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 5 })), // prettier-ignore
    svg('g', { filter: 'url(#crayon)', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, ...STROKES.map(([stroke, width, d]) => svg('path', { stroke, 'stroke-width': width, d }))), // prettier-ignore
  );
const power = () => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: 'M12 3v9M7 6.5a8 8 0 1 0 10 0', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round' })); // prettier-ignore

export function createEnding(words, { off, on }) {
  const switchOff = html('button', { type: 'button', className: 'power', ariaLabel: words.off }, power()),
    later = html('button', { type: 'button', className: 'later' }, words.later),
    gift = html('aside', { id: 'gift', hidden: true }, drawing(words.drawing), html('div', {}, switchOff, later)),
    switchOn = html('button', { type: 'button', className: 'power' }, power(), words.on),
    // 영업이 끝난 앞면
    night = html('div', { className: 'shut', hidden: true }, html('i', { className: 'moon', ariaHidden: 'true' }), html('p', { className: 'title' }, words.shut), html('p', {}, words.note), switchOn); // prettier-ignore
  const ending = { gift, night, shown: false };
  ending.slide = () => {
    ending.shown = true;
    gift.hidden = false;
    void gift.offsetWidth;
    gift.classList.add('out');
  };
  ending.tuck = () => {
    gift.classList.remove('out');
    setTimeout(() => (gift.hidden = !gift.classList.contains('out')), 700);
  };
  later.onclick = ending.tuck;
  switchOff.onclick = () => (ending.tuck(), off());
  switchOn.onclick = on;
  return ending;
}
