// 소리. 녹음 파일 없이 그 자리에서 만든다. 브라우저는 첫 누름 뒤에야 소리를 허락한다.
// 앞면에서도 뒷면의 소리가 벽 너머처럼 작고 먹먹하게 새어 나온다.

export function createSound() {
  let audio = null,
    out = null,
    muffle = null,
    noise = null;
  const sound = { on: true };
  // 소리 장치를 여는 데 0.2초쯤 멈춘다. 첫 누름이 끊기지 않게 한가할 때 미리 열어 두고, 누르면 깨우기만 한다
  sound.prepare = () => {
    if (audio) return;
    audio = new AudioContext();
    muffle = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 700 });
    out = new GainNode(audio, { gain: 0.35 });
    muffle.connect(out).connect(audio.destination);
    noise = new AudioBuffer({ length: audio.sampleRate, sampleRate: audio.sampleRate });
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  };
  sound.start = () => {
    if (!sound.on) return;
    sound.prepare();
    if (audio.state === 'suspended') audio.resume();
  };
  // 뒤집힌 정도에 맞춰 벽이 걷힌다
  sound.open = k => {
    if (!audio) return;
    muffle.frequency.value = 700 + k * 7000;
    out.gain.value = sound.on ? 0.35 + k * 0.35 : 0;
  };
  // 짧은 음 하나. from에서 to로 미끄러진다
  const tone = (type, from, to, long, loud, filter) => {
    const t = audio.currentTime,
      osc = new OscillatorNode(audio, { type, frequency: from }),
      gain = new GainNode(audio, { gain: 0 });
    osc.frequency.exponentialRampToValueAtTime(to, t + long);
    gain.gain.linearRampToValueAtTime(loud, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + long);
    if (filter) osc.connect(new BiquadFilterNode(audio, { type: 'bandpass', frequency: filter, Q: 3 })).connect(gain);
    else osc.connect(gain);
    gain.connect(muffle);
    osc.start(t);
    osc.stop(t + long + 0.02);
  };
  const hiss = (frequency, long, loud, attack = 0.004) => {
    const t = audio.currentTime,
      source = new AudioBufferSourceNode(audio, { buffer: noise, loop: true }),
      gain = new GainNode(audio, { gain: 0 });
    gain.gain.linearRampToValueAtTime(loud, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, t + long);
    source
      .connect(new BiquadFilterNode(audio, { type: 'bandpass', frequency, Q: 1.2 }))
      .connect(gain)
      .connect(muffle);
    source.start(t, Math.random() * 0.5);
    source.stop(t + long + 0.02);
  };
  const vary = () => 0.92 + Math.random() * 0.16;
  const sounds = {
    // 읏
    oop: () => tone('sawtooth', 210 * vary(), 290, 0.13, 0.5, 620),
    hit: () => (tone('sine', 150, 55, 0.2, 1), hiss(420, 0.09, 0.7), tone('sawtooth', 300 * vary(), 150, 0.3, 0.5, 700)),
    thud: () => (tone('sine', 120, 50, 0.18, 1), hiss(300, 0.07, 0.6)),
    stamp: () => (tone('sine', 210 * vary(), 90, 0.08, 0.7), hiss(900, 0.04, 0.4)),
    click: () => tone('square', 900, 500, 0.04, 0.3),
    tick: () => hiss(1900 * vary(), 0.03, 0.35),
    scratch: () => hiss(1300 * vary(), 0.07, 0.22),
    dice: () => [0, 90, 210].forEach(ms => setTimeout(() => sound.on && hiss(1500 * vary(), 0.04, 0.5), ms)),
    splash: () => (tone('sine', 420 * vary(), 160, 0.16, 0.5), hiss(700, 0.2, 0.3)),
    // 라디오에서 새어 나오는 가락 한 도막
    radio: () => [0, 210, 420, 840].forEach((ms, i) => setTimeout(() => sound.on && tone('square', [392, 494, 587, 440][(i + Math.floor(Math.random() * 4)) % 4], 392, 0.17, 0.07, 1300), ms)), // prettier-ignore
    card: () => (tone('sine', 880, 1320, 0.12, 0.25), hiss(2400, 0.05, 0.3)),
    off: () => (hiss(1100, 0.05, 0.9), tone('sine', 90, 45, 0.5, 0.9)),
    bell: () => tone('sine', 1480, 1400, 0.35, 0.3),
    creak: () => tone('sawtooth', 95 * vary(), 128, 0.22, 0.35, 520),
    sigh: () => setTimeout(() => sound.on && hiss(520, 0.9, 0.5, 0.18), 700),
  };
  sound.play = name => {
    if (audio?.state === 'running' && sound.on) sounds[name]?.();
  };
  sound.turn = on => {
    sound.on = on;
    if (sound.on) sound.start();
  };
  return sound;
}
