import { computed, onBeforeUnmount, shallowRef } from "vue";

interface FloatingApi {
  requestWindow(options: {width: number; height: number}): Promise<Window>;
}

// Move the single Vue tree, so the fish, pose and save file have one owner.
export function useFloatingWindow(enabled: boolean, reset: () => void, failure: () => void) {
  const api = (window as Window & { documentPictureInPicture?: FloatingApi }).documentPictureInPicture;
  const available = enabled && !!api && window.top === window;
  const popup = shallowRef<Window>();
  const current = computed(() => popup.value ?? window);
  let opening = false;
  let disposed = false;

  function restore() {
    reset();
    popup.value = undefined;
  }
  function leave() {
    const child = popup.value;
    if (!child) return;
    child.removeEventListener("pagehide", restore);
    restore();
    child.close();
  }
  async function enter() {
    if (!available || !api || opening || popup.value) return;
    opening = true;
    let child: Window | undefined;
    try {
      child = await api.requestWindow({ width: 350, height: 400 });
      if (disposed || child.closed) { child.close(); return; }
      const doc = child.document;
      doc.title = "摸鱼";
      doc.documentElement.lang = "zh-CN";
      const style = doc.createElement("style");
      for (const sheet of Array.from(document.styleSheets)) {
        if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
        style.textContent += Array.from(sheet.cssRules, rule => rule.cssText).join("\n");
      }
      doc.head.append(style);
      child.addEventListener("pagehide", restore, {once:true});
      reset();
      popup.value = child;
    } catch {
      child?.close();
      failure();
    } finally { opening = false; }
  }
  onBeforeUnmount(() => { disposed = true; leave(); });
  return { available, popup, current, enter, leave };
}
