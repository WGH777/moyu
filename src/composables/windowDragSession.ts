import { dragThreshold } from "../pet/interaction.ts";

const interactive =
  'button, input, textarea, select, option, a, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="textbox"], [role="slider"], [role="checkbox"], [role="switch"], [data-no-window-drag]';

type DragActions = {
  moveWindow: () => Promise<void>;
  tap?: (heldMs: number) => void;
  interrupted?: () => void;
  failed: (error: unknown) => void;
};

// The WebView may never receive pointerup once the OS takes over. Every
// terminal path must disarm the session before calling outside code.
export function createWindowDragSession(actions: DragActions) {
  let cleanup: (() => void) | undefined;
  let pending: symbol | undefined;

  function cancel() {
    pending = undefined;
    cleanup?.();
  }

  // The OS owns the pointer now. Only the latest drag can still report an
  // error, even if a previous request finishes while a retry is in flight.
  async function handoff(doc: Document) {
    const request = Symbol();
    pending = request;
    try {
      await actions.moveWindow();
    } catch (error) {
      if (pending === request && !doc.hidden) actions.failed(error);
    } finally {
      if (pending === request) pending = undefined;
    }
  }

  function begin(event: PointerEvent, region: HTMLElement, target: Element) {
    if (event.pointerType !== "mouse" || !event.isPrimary || event.button !== 0
      || event.buttons !== 1 || target.closest(interactive)) return;

    cancel();
    const doc = region.ownerDocument;
    const host = doc.defaultView;
    if (!host || doc.hidden) return;
    const { pointerId, screenX, screenY, timeStamp } = event;
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    const distance = (e: PointerEvent) => Math.hypot(e.screenX - screenX, e.screenY - screenY);

    function finish() {
      if (controller.signal.aborted) return;
      controller.abort();
      cleanup = undefined;
      if (region.hasPointerCapture(pointerId)) region.releasePointerCapture(pointerId);
    }

    function stop() {
      finish();
      actions.interrupted?.();
    }

    function move(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      if (e.buttons !== 1) return stop();
      if (distance(e) <= dragThreshold) return;
      stop();
      void handoff(doc);
    }

    function up(e: PointerEvent) {
      if (e.pointerId !== pointerId) return;
      const tapped = e.button === 0 && e.buttons === 0 && distance(e) <= dragThreshold;
      if (!tapped) return stop();
      finish();
      actions.tap?.(e.timeStamp - timeStamp);
    }

    function interrupted(e: PointerEvent) {
      if (e.pointerId === pointerId) stop();
    }

    cleanup = stop;
    // Capture before descendants can stop propagation for Web gestures.
    host.addEventListener("pointermove", move, options);
    host.addEventListener("pointerup", up, options);
    host.addEventListener("pointercancel", interrupted, options);
    host.addEventListener("blur", stop, { signal: controller.signal });
    doc.addEventListener("visibilitychange", () => { if (doc.hidden) stop(); }, options);
    region.addEventListener("lostpointercapture", interrupted, options);
    try {
      region.setPointerCapture(pointerId);
      event.preventDefault();
    } catch (error) {
      stop();
      actions.failed(error);
    }
  }

  return { begin, cancel };
}
