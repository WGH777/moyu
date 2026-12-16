// Only presentation time is pausable. Feeding and bond limits use real time.
export function createPlayClock(read: () => number = () => performance.now()) {
  let offset = 0;
  let stoppedAt: number | undefined;
  return {
    now: () => (stoppedAt ?? read()) - offset,
    freeze(stop: boolean) {
      if (stop) stoppedAt ??= read();
      else if (stoppedAt !== undefined) {
        offset += read() - stoppedAt;
        stoppedAt = undefined;
      }
    },
  };
}

export const longPressMs = 500;
export const dragThreshold = 6;
export type Gesture = "pending" | "stroke" | "drag";

type Bounds = Pick<DOMRect, "left" | "top" | "width" | "height">;

// A rotated bounding box is wider than the artwork. Its centre, however,
// is still correct. The centre of the right edge gives the local x axis,
// including the bay's drift and the scale of the swimming fish.
export function artworkPoint(event: Pick<PointerEvent, "clientX" | "clientY">, box: Bounds, edge: Bounds) {
  const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
  const ax = 2 * (edge.left - cx) + edge.width;
  const ay = 2 * (edge.top - cy) + edge.height;
  const widthSquared = ax * ax + ay * ay;
  const area = Math.sqrt(widthSquared * (edge.width ** 2 + edge.height ** 2));
  if (!(area > 0)) return;
  const dx = event.clientX - cx, dy = event.clientY - cy;
  // Project onto the width and its perpendicular. Keep values outside
  // [0,1] so the eyes can still follow a pointer near the fish.
  return { u: .5 + (dx * ax + dy * ay) / widthSquared, v: .5 + (dy * ax - dx * ay) / area };
}

// Lock the first deliberate movement until pointerup. Holding still must
// neither start a stroke nor turn a slow swipe into a drag halfway through.
export function gesture(mode: Gesture, mouse: boolean, distance: number, age: number): Gesture {
  if (mode !== "pending" || distance <= dragThreshold) return mode;
  return mouse || age >= longPressMs ? "drag" : "stroke";
}

export function isTap(mode: Gesture, mouse: boolean, distance: number, age: number) {
  return mode === "pending" && distance <= dragThreshold && (mouse || age < longPressMs);
}

// A kiss is a response to sustained stroking, independent of bond cooldowns.
// A quiet hand, a long gap or an explicit release ends this particular stroke.
export function createCuddle() {
  let last = -Infinity, since = 0;
  function sample(ms: number) {
    if (ms - last > 260 || ms < last) since = ms;
    last = ms;
    if (ms - since < 3000) return false;
    since = Infinity;
    return true;
  }
  return { sample, end: () => { last = -Infinity; } };
}
