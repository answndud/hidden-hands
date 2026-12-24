// 녹음한 소리를 튼다. 소리를 만들어 내지는 않는다. 녹음이 아직 없는 종류는 조용히 지나간다.
// 연기는 { state, who }(몸짓이 바뀌었다)나 { event, who }(무언가 부딪혔다)를 쌓아 두고, 화면의 voices가 그것을 소리의 종류로 옮긴다.
import { clamp } from '../util.js';
import { KINDS } from './sounds.js';

const MOST = 14, // 한꺼번에 나는 소리의 수
  DULL = 900, // 종이 너머로는 이보다 높은 소리가 깎인다(Hz)
  // 앞면에서도 종이 너머로 먹먹하게 들리는 소리와, 깎이는 만큼 키우는 정도. 발소리와 놀람과 한숨은 뒤집어야 들린다
  WALL = { push: 1.05, fall: 1.2, metal: 1.2, switch: 1.4 },
  SOFT = { tap: 1.7, hold: 1.3, paper: 1.5, cloth: 1.5 }, // 작은 소리는 방문자가 만진 뒤에만 난다
  AFTER = 8; // 만진 뒤 이만큼(초). 주문 하나를 다 나르는 시간이다

export function createSound(button) {
  const buffers = {},
    last = {},
    feet = new WeakMap(),
    counts = {}; // 종류마다 몇 번 냈는가. 검사가 본다
  let audio = null,
    out = null, // 전체의 크기
    veil = null, // 종이가 가린 정도
    hall = null, // 작업장의 울림
    bed = null, // 바탕 소리의 크기
    list = {},
    playing = 0,
    crowd = { n: 0, at: 0 }, // 방금 난 발소리의 수. 여럿이 걸으면 한 걸음씩은 작아진다
    touched = -Infinity, // 마지막으로 만진 때
    behind = false,
    muted = false;
  const sound = { counts, get muted() { return muted; }, get playing() { return playing; }, get state() { return audio?.state; } }; // prettier-ignore

  // 소리 장치를 여는 데 0.2초쯤 멈춘다. 아직 아무것도 움직이지 않는 맨 처음에 연다
  sound.open = async () => {
    list = await (await fetch('sound/list.json')).json();
    if (Object.keys(list).some(k => KINDS[k])) audio = new AudioContext();
  };
  // 파일은 뒷면이 다 준비된 뒤에 받는다
  sound.load = async () => {
    if (!audio) return;
    const kinds = Object.keys(list).filter(k => KINDS[k]);
    out = new GainNode(audio, { gain: 0.9 });
    veil = new BiquadFilterNode(audio, { type: 'lowpass', frequency: DULL, Q: 0.4 });
    hall = new ConvolverNode(audio, { buffer: echo(audio) });
    bed = new GainNode(audio, { gain: 0 });
    veil
      .connect(out)
      .connect(new DynamicsCompressorNode(audio, { threshold: -12, ratio: 5 }))
      .connect(audio.destination);
    hall.connect(new GainNode(audio, { gain: 0.22 })).connect(veil);
    bed.connect(veil);
    for (const name of ['pointerdown', 'keydown', 'input']) addEventListener(name, () => (touched = performance.now()), { passive: true });
    // 브라우저는 손짓이 있어야 소리를 낸다
    const wake = () => !document.hidden && audio.resume();
    for (const name of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(name, wake, { passive: true });
    document.addEventListener('visibilitychange', () => (document.hidden ? audio.suspend() : navigator.userActivation?.hasBeenActive !== false && wake())); // prettier-ignore
    for (const kind of kinds) buffers[kind] = await audio.decodeAudioData(await (await fetch(`sound/${kind}.m4a`)).arrayBuffer());
    if (buffers.room) {
      const [from, long] = list.room[0],
        node = new AudioBufferSourceNode(audio, { buffer: buffers.room, loop: true, loopStart: from, loopEnd: from + long });
      node.connect(bed);
      node.start(0, from);
    }
    button.hidden = false;
  };
  button.addEventListener('click', () => {
    muted = !muted;
    button.setAttribute('aria-pressed', !muted);
    out?.gain.setTargetAtTime(muted ? 0 : 0.9, audio.currentTime, 0.05);
  });

  // x는 방의 자리. 뒤에서 본 오른쪽이 +이고, 앞면에서는 좌우가 바뀐다
  sound.play = (kind, { x = 0, gain = 1, wait = 0 } = {}) => {
    const through = behind ? 1 : (WALL[kind] ?? (performance.now() - touched < AFTER * 1000 && SOFT[kind]));
    if (!through) return;
    counts[kind] = (counts[kind] ?? 0) + 1;
    const takes = list[kind],
      buffer = buffers[kind];
    if (!buffer || !out || muted || audio.state !== 'running' || playing >= MOST) return;
    // 방금 쓴 것은 피해서 고른다
    let i = Math.floor(Math.random() * takes.length);
    if (i === last[kind]) i = (i + 1) % takes.length;
    last[kind] = i;
    if (kind === 'step') {
      crowd.n = crowd.n * Math.exp((crowd.at - audio.currentTime) / 0.5) + 1;
      crowd.at = audio.currentTime;
      gain /= Math.sqrt(1 + (crowd.n - 1) * 0.4);
    }
    const [from, long, heard = -20] = takes[i], // heard는 이 녹음이 귀에 들리는 크기. 도구가 재 두었다
      node = new AudioBufferSourceNode(audio, { buffer, playbackRate: 0.95 + Math.random() * 0.1 }),
      full = 10 ** ((KINDS[kind].level - heard) / 20) * through,
      level = new GainNode(audio, { gain: full * gain * (0.9 + Math.random() * 0.2) }),
      side = new StereoPannerNode(audio, { pan: clamp((x * (behind ? 1 : -1)) / 7, -0.75, 0.75) });
    node.connect(level).connect(side);
    side.connect(veil);
    side.connect(hall);
    playing++;
    node.onended = () => (playing--, side.disconnect());
    node.start(audio.currentTime + wait, from, long);
  };

  // 한 장마다: 쌓인 소리를 내고, 발이 닿는 순간을 듣는다
  sound.hear = (page, isBehind) => {
    const { actor, voices } = page,
      was = behind;
    behind = isBehind;
    for (const { state, event, who } of actor.sounds) {
      const line = voices[state ?? `${event}!`];
      if (line) sound.play(line[0], { x: who?.body.x, gain: line[1], wait: line[2] });
    }
    actor.sounds.length = 0;
    for (const { body, state } of page.cast()) {
      const old = feet.get(body),
        now = { a: body.feet[0].t, b: body.feet[1].t, hop: body.hop };
      feet.set(body, now);
      if (!old || state === 'gone') continue;
      const pace = clamp(Math.hypot(body.vx, body.vz) / 2.5, 0, 1),
        landed = old.hop > 0.02 && !now.hop;
      if (landed) sound.play('step', { x: body.x, gain: 1.6 });
      else if (!now.hop && ((old.a < 1 && now.a === 1) || (old.b < 1 && now.b === 1))) sound.play('step', { x: body.x, gain: 0.45 + pace * 0.75 }); // prettier-ignore
    }
    if (!bed) return;
    if (was !== behind || !bed.set) veil.frequency.setTargetAtTime(behind ? 18000 : DULL, audio.currentTime, 0.12);
    bed.set = true;
    // 바탕 소리는 하루가 저물수록 얇아지고, 불을 끄면 사라져 발소리만 남는다
    const level = behind ? page.hum() * KINDS.room.gain : 0;
    if (Math.abs(level - (bed.want ?? 0)) > 0.004) bed.gain.setTargetAtTime((bed.want = level), audio.currentTime, level ? 0.6 : 1.4);
  };
  return sound;
}
// 나무 벽에 부딪혀 돌아오는 울림의 모양. 소리가 아니라 녹음에 입히는 공간이다
function echo(audio) {
  const long = Math.round(audio.sampleRate * 0.55),
    buffer = new AudioBuffer({ length: long, numberOfChannels: 2, sampleRate: audio.sampleRate });
  for (const c of [0, 1]) {
    const data = buffer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < long; i++) {
      const t = i / long;
      soft += (Math.random() * 2 - 1 - soft) * (0.5 - t * 0.4); // 높은 소리가 먼저 사라진다
      data[i] = i < audio.sampleRate * 0.008 ? 0 : soft * (1 - t) ** 2 * Math.exp(-t * 4);
    }
  }
  return buffer;
}
