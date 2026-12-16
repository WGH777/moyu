import { computed, nextTick, onScopeDispose, ref, useTemplateRef } from "vue";
import { getCurrentWindow } from "@tauri-apps/api/window";

// Hidden rows keep their grid space so opening the controls never moves
// the fish out from under the mouse. Inert also removes their tab stops.
export function useDesktopControls(native: boolean, busy: () => boolean,
  hit: (event: MouseEvent) => boolean, interrupt: () => void) {
  const requested = ref(false);
  const inert = computed(() => native && !requested.value && !busy());
  const header = useTemplateRef<HTMLElement>("desktopHeader");
  const notice = ref("");
  const pinned = ref(false);
  let pinning = false;
  let closing = false;
  let disposed = false;
  let readId = 0;
  let timer: number | undefined;
  function warn(text: string) {
    if (disposed) return;
    notice.value = text;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => { notice.value = ""; }, 3200);
  }
  onScopeDispose(() => {
    disposed = true;
    if (timer !== undefined) window.clearTimeout(timer);
  });

  async function syncPin() {
    if (pinning) return;
    const id = ++readId;
    try {
      const actual = await getCurrentWindow().isAlwaysOnTop();
      if (!disposed && id === readId) pinned.value = actual;
    } catch { /* The button will retry the read before changing the window. */ }
  }
  async function pin() {
    if (!native || pinning || closing || disposed) return;
    pinning = true;
    readId++;
    try {
      const win = getCurrentWindow();
      const current = await win.isAlwaysOnTop();
      if (disposed || closing) return;
      pinned.value = current;
      await win.setAlwaysOnTop(!current);
      pinned.value = !current;
    } catch { warn("置顶未成功，请重试"); }
    finally { pinning = false; }
  }
  async function quit() {
    if (!native || closing || disposed) return;
    closing = true;
    interrupt();
    try { await getCurrentWindow().close(); }
    catch { warn("关闭失败，可按 Alt + F4 退出"); }
    finally { closing = false; }
  }

  function hide() { requested.value = false; }
  function reveal(keyboard: boolean) {
    interrupt();
    requested.value = true;
    void syncPin();
    if (keyboard) void nextTick(() => {
      if (requested.value) header.value?.querySelector<HTMLButtonElement>("button:enabled")?.focus();
    });
  }
  function context(event: MouseEvent) {
    if (!native || (event.target as Element).closest("dialog,input,textarea,select")) return;
    event.preventDefault();
    if (busy()) return;
    if (requested.value) hide();
    else if (hit(event)) reveal(false);
  }
  function outside(event: PointerEvent) {
    if (!requested.value || event.button !== 0 || (event.target as Element).closest("button,nav,.listen")) return;
    hide();
    // The same press must not count as a tap or start a drag.
    event.stopPropagation();
  }
  function shortcut(event: KeyboardEvent) {
    if (!native || busy()) return false;
    if (requested.value && event.key === "Escape") hide();
    else if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10") ||
      (inert.value && event.key === "Tab")) reveal(true);
    else return false;
    event.preventDefault();
    return true;
  }
  return { requested, inert, hide, context, outside, shortcut, notice, warn, pinned, pin, quit };
}
