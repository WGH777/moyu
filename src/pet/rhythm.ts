// Only completed taps count. Retain the current beat, never a click log.
export function createTapRhythm() {
  let last = -Infinity, count = 0, answering = false, nextEcho = 0;
  let animated = false;
  function reset() {
    last = -Infinity;
    count = 0;
    answering = false;
  }
  function tap(ms: number, allowEcho: boolean) {
    if (allowEcho !== animated) reset();
    animated = allowEcho;
    const gap = ms - last;
    if (gap < 0 || gap > 450) {
      answering = count === 2 && gap >= 650 && gap <= 1400;
      count = 0;
    }
    last = ms;
    count = Math.min(4, count + 1);
    if (count === 1) return "wink";
    if (count === 2) {
      if (allowEcho && answering && ms >= nextEcho) {
        nextEcho = ms + 30000;
        count = 4; // Let the fish finish its reply even if tapping continues.
        return "echo";
      }
      return "shy";
    }
    if (count === 3) return "joy";
  }
  return { tap, reset };
}

// Lock onto the strong axis of the first pass in artwork coordinates.
// Jitter and faster polling cannot add extra passes.
export function createTickle() {
  let start = 0, last = -Infinity, x = 0, y = 0;
  let horizontal = false, direction = 0, peak = 0, passes = 0;
  const distance = .14;
  function sample(u: number, v: number, ms: number) {
    if (ms < last || ms - last > 260) {
      x = u;
      y = v;
      start = ms;
      passes = 0;
    }
    last = ms;
    if (passes === 3 || ms - start > 1600) return false;
    if (!passes) {
      const dx = u - x, dy = v - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < distance) return false;
      horizontal = Math.abs(dx) >= Math.abs(dy);
      direction = Math.sign(horizontal ? dx : dy);
      peak = horizontal ? u : v;
      passes = 1;
      return false;
    }
    const current = horizontal ? u : v;
    const travel = direction * (current - peak);
    if (travel > 0) peak = current;
    if (travel > -distance) return false;
    direction *= -1;
    peak = current;
    return ++passes === 3;
  }
  return { sample, end: () => { last = -Infinity; } };
}
