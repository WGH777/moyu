import { isTauri } from "@tauri-apps/api/core";
import { onBeforeUnmount } from "vue";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createWindowDragSession } from "./windowDragSession";

type WindowGestures = {
  tap?: (heldMs: number) => void;
  interrupted?: () => void;
  onFailure?: () => void;
  onDrag?: () => void;
};

export function useWindowDrag({ tap, interrupted, onFailure, onDrag }: WindowGestures = {}) {
  const session = createWindowDragSession({
    moveWindow: () => {
      onDrag?.();
      return getCurrentWindow().startDragging();
    },
    tap,
    interrupted,
    failed(error) {
      console.error("启动窗口拖动失败", error);
      onFailure?.();
    },
  });

  function onPointerDown(event: PointerEvent) {
    if (!isTauri() || !(event.currentTarget instanceof HTMLElement)
      || !(event.target instanceof Element)) return;
    session.begin(event, event.currentTarget, event.target);
  }

  onBeforeUnmount(session.cancel);
  return { onPointerDown, cancelWindowDrag: session.cancel };
}
