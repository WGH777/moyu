type Rect = Pick<DOMRect, "left" | "top" | "width" | "height">;

// Measure the stationary layout box, never the rotating artwork. Leave room
// for the tail, drift, vertical strokes and the sleeping pose. Only the space
// outside this rectangle is returned to other Windows applications.
export function petRegion(rect: Rect, viewportWidth: number, viewportHeight: number, pixelRatio: number) {
  const { left: x, top: y, width, height } = rect;
  if (![x, y, width, height, viewportWidth, viewportHeight, pixelRatio].every(Number.isFinite)
    || Math.min(width, height, viewportWidth, viewportHeight, pixelRatio) <= 0) return null;
  const left = Math.max(0, Math.floor(x - width * .14));
  const right = Math.min(viewportWidth, Math.ceil(x + width * 1.14));
  const top = Math.max(0, Math.floor(y - height * .19));
  const bottom = Math.min(viewportHeight, Math.ceil(y + height * 1.19));
  if (left > .45 * viewportWidth || right < .55 * viewportWidth ||
      top > .45 * viewportHeight || bottom < .55 * viewportHeight ||
      right - left < .4 * viewportWidth || bottom - top < .35 * viewportHeight) return null;
  return { left, top, right, bottom, viewportWidth, viewportHeight, pixelRatio };
}

type Region = ReturnType<typeof petRegion>;

// At most one native operation in flight. A rapid open/close/DPI sequence
// only needs the latest layout after the current request finishes.
export function createRegionQueue(write: (region: Region) => Promise<void>, failed: () => void) {
  let desired: Region = null;
  let applied: string | undefined;
  let pending = false;
  return async function update(region: Region) {
    desired = region;
    if (pending) return;
    pending = true;
    try {
      while (JSON.stringify(desired) !== applied) {
        const next = desired;
        try {
          await write(next);
          applied = JSON.stringify(next);
        } catch {
          // Never leave a clipped window covering the only way to quit.
          applied = undefined;
          try {
            await write(null);
            applied = "null";
          } catch { failed(); return; }
          if (next === desired) return;
        }
      }
    } finally { pending = false; }
  };
}
