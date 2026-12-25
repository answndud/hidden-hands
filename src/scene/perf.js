// 성능 기록 화면: 주소 뒤에 ?perf를 붙이면 나온다. 실제로 쓰는 창에서 잰다. 기록은 화면에만 보이고 어디로도 보내지 않는다.
// "10분 돌리기"는 스스로 뒤집고 누르면서 잰다. 통과 기준은 CLAUDE.md에 있다.
export function createPerf({ stage, page, flip, go }) {
  const box = document.createElement('div'),
    text = document.createElement('pre'),
    run = document.createElement('button'),
    copy = document.createElement('button');
  box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9;padding:14px 16px;border-radius:12px;background:rgb(10 12 18 / .86);color:#fff;font:13px/1.55 ui-monospace,Menlo,monospace'; // prettier-ignore
  text.style.cssText = 'margin:0 0 10px;white-space:pre;font:inherit';
  for (const [b, label] of [
    [run, '10분 돌리기'],
    [copy, '결과 복사'],
  ]) {
    // prettier-ignore
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'margin-right:8px;padding:6px 12px;border:0;border-radius:8px;font:inherit;cursor:pointer';
    box.append(b);
  }
  box.prepend(text);
  document.body.append(box);

  let bins = new Uint32Array(400), // 0.5ms 단위로 센 프레임
    frames = 0,
    slow = 0,
    stops = [],
    work = 0,
    most = 0, // 한 장에 그린 명령의 가장 많은 수
    skip = 20, // 켜자마자 몇 장은 세지 않는다
    began = performance.now(),
    minutes = [],
    auto = 0,
    shown = 0;
  const reset = () => {
    bins = new Uint32Array(400);
    frames = slow = work = most = 0;
    gpu.fill(0);
    stops = [];
    minutes = [];
    skip = 20;
    began = performance.now();
  };
  // 그래픽 장치가 일한 시간. 잴 수 있는 브라우저(크롬)에서만 나온다
  const gl = stage.renderer.getContext(),
    timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    gpu = new Uint32Array(400), // 0.1ms 단위
    asked = [],
    { draw } = stage;
  if (timer)
    stage.draw = () => {
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = asked.shift();
        if (!gl.getParameter(timer.GPU_DISJOINT_EXT)) gpu[Math.min(399, Math.round(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e5))]++;
        gl.deleteQuery(q);
      }
      const q = asked.length < 8 && gl.createQuery();
      if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
      draw();
      if (q) (gl.endQuery(timer.TIME_ELAPSED_EXT), asked.push(q));
    };
  const middle = () => {
    const all = gpu.reduce((a, b) => a + b, 0);
    let left = all / 2;
    return all ? gpu.findIndex(n => (left -= n) <= 0) / 10 : null;
  };
  const at = k => {
    let left = frames * k;
    for (let i = 0; i < bins.length; i++) if ((left -= bins[i]) <= 0) return (i / 2).toFixed(1);
    return '200+';
  };
  const report = () => {
    const seconds = (performance.now() - began) / 1000,
      size = `${stage.renderer.domElement.width}x${stage.renderer.domElement.height}`,
      calls = stage.renderer.info.render.calls,
      share = ((slow / Math.max(1, frames)) * 100).toFixed(2),
      time = middle(),
      pass = !stops.length && share <= 1 && most <= 250 && !(time > 5);
    return [
      `${pass ? '통과' : '미달'}  ${Math.floor(seconds / 60)}분 ${Math.floor(seconds % 60)}초, ${frames}장`,
      `한 장   보통 ${at(0.5)}ms  느린 1% ${at(0.99)}ms`,
      `25ms 넘음 ${share}% (기준 1%)`,
      `50ms 넘음 ${stops.length}번 (기준 0번) ${stops.slice(-3).join(' ')}`,
      `계산     ${(work / Math.max(1, frames)).toFixed(2)}ms`,
      `그리기   ${calls}번, 많을 때 ${most}번 (기준 250번), ${size}`,
      `그래픽   ${time === null ? '이 브라우저에서는 잴 수 없음' : `보통 ${time}ms (기준 5ms)`}`,
      `분마다   ${minutes.join(' ') || '-'}`,
    ].join('\n');
  };
  run.onclick = () => {
    auto = auto ? 0 : 600;
    reset();
    run.textContent = auto ? '멈추기' : '10분 돌리기';
    run.blur();
  };
  copy.onclick = async () => {
    await navigator.clipboard.writeText(`${report()}\n${navigator.userAgent}\n${innerWidth}x${innerHeight}@${devicePixelRatio}`);
    copy.textContent = '복사됨';
  };
  let turn = 0;
  document.addEventListener('visibilitychange', () => (skip = 20));

  return (ms, cpu) => {
    if (document.hidden) return;
    if (skip-- > 0) return;
    frames++;
    work += cpu;
    most = Math.max(most, stage.renderer.info.render.calls);
    bins[Math.min(399, Math.round(ms * 2))]++;
    if (ms > 25) slow++;
    if (ms > 50) stops.push(`${page().def.name}/${flip.k.toFixed(1)}:${Math.round(ms)}ms`);
    const now = performance.now(),
      minute = Math.floor((now - began) / 60000);
    if (minute > minutes.length) minutes.push(`${at(0.99)}`);
    if (auto) {
      const t = (now - began) / 1000;
      if (t > auto) ((auto = 0), (run.textContent = '10분 돌리기'));
      // 40초마다: 뒤집고, 지켜보고, 만져 보고, 돌아와서 다음 화면으로 옮긴다
      const beat = Math.floor(t % 40);
      if (beat !== turn) {
        turn = beat;
        if (beat === 2) flip.goal = 1;
        if (beat === 36) flip.goal = 0;
        page().demo?.(beat);
        if (beat === 38) go.next();
      }
    }
    if (now - shown > 500 && (!auto || now - shown > 1000)) {
      shown = now;
      text.textContent = report();
    }
  };
}
