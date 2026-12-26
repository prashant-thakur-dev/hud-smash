const STEP = 1 / 60;

/** Fixed 60 updates a second; draws at most once per update, even on fast monitors. */
export function startLoop(update: (dt: number) => void, draw: () => void): void {
  let last = performance.now();
  let acc = 0;
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    acc += Math.min((now - last) / 1000, 0.1);
    last = now;
    let stepped = false;
    // The small tolerance avoids skipped frames on 60 Hz screens.
    while (acc >= STEP - 0.001) {
      update(STEP);
      acc = Math.max(0, acc - STEP);
      stepped = true;
    }
    if (stepped) draw();
  };
  requestAnimationFrame(frame);
}
