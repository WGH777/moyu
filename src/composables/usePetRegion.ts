import { onBeforeUnmount, onMounted, watch, type Ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { createRegionQueue, petRegion } from "./petRegion";

// The Windows host owns the outer hit area. The alpha mask continues to
// decide which points inside it can trigger a stroke, tap or drag.
export function usePetRegion(native: boolean, swimmer: Ref<HTMLElement | undefined>,
  compact: () => boolean, failed: () => void) {
  if (!native || !/Windows/i.test(navigator.userAgent)) return;
  let reported = false;
  const update = createRegionQueue(async region => {
    await invoke("set_pet_window_region", { region });
    reported = false;
  }, () => {
    if (!reported && !disposed) failed();
    reported = true;
  });
  let dpi: MediaQueryList | undefined;
  let observer: ResizeObserver | undefined;
  let disposed = false;
  function refresh() {
    if (disposed || document.hidden) return;
    const rect = compact() && swimmer.value?.getBoundingClientRect();
    void update(rect ? petRegion(rect, innerWidth, innerHeight, devicePixelRatio) : null);
  }
  function scaleChanged() {
    dpi?.removeEventListener("change", scaleChanged);
    dpi = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    dpi.addEventListener("change", scaleChanged);
    refresh();
  }
  watch(compact, refresh, { flush: "post" });
  onMounted(() => {
    observer = new ResizeObserver(refresh);
    if (swimmer.value) observer.observe(swimmer.value);
    window.addEventListener("resize", refresh);
    document.addEventListener("visibilitychange", refresh);
    scaleChanged();
  });
  onBeforeUnmount(() => {
    disposed = true;
    observer?.disconnect();
    dpi?.removeEventListener("change", scaleChanged);
    window.removeEventListener("resize", refresh);
    document.removeEventListener("visibilitychange", refresh);
    void update(null);
  });
}
