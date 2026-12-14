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

// Lock the first deliberate movement until pointerup. Holding still must
// neither start a stroke nor turn a slow swipe into a drag halfway through.
export function gesture(mode: Gesture, mouse: boolean, distance: number, age: number): Gesture {
  if (mode !== "pending" || distance <= dragThreshold) return mode;
  return mouse || age >= longPressMs ? "drag" : "stroke";
}

export function isTap(mode: Gesture, mouse: boolean, distance: number, age: number) {
  return mode === "pending" && distance <= dragThreshold && (mouse || age < longPressMs);
}
