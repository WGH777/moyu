import { reactive, ref, watch } from "vue";
import { coats } from "./coats.ts";
import { restore, storageKey } from "./life.ts";

export type CoatAction = number | "undo";
export type CoatResult = "changed" | "same" | "blocked" | "stale";

export function useProfile() {
  const stored = ref(true);
  const previousCoat = ref<number>();
  function read() {
    try { return localStorage.getItem(storageKey); }
    catch { stored.value = false; return undefined; }
  }
  let last = read();
  const profile = reactive(restore(last ?? null, Date.now()));

  function write(data:string):CoatResult {
    // Check the shared snapshot for care saves too. A stale window must
    // not overwrite a newer coat or growth on the next feeding.
    const latest = read();
    if (latest === undefined) return "blocked";
    if (latest !== (last ?? null)) {
      stored.value = false;
      return "stale";
    }
    try {
      localStorage.setItem(storageKey, data);
      last = data;
      stored.value = true;
      return "changed";
    } catch {
      stored.value = false;
      return "blocked";
    }
  }

  // Keep the regular batched care saves. A successful wardrobe action has
  // already written this exact snapshot before changing the visible fish.
  watch(profile, () => {
    const next = JSON.stringify(profile);
    if (next !== last) write(next);
  });

  function wearCoat(action:CoatAction):CoatResult {
    const next = action === "undo" ? previousCoat.value : action;
    const before = profile.coat;
    if (next === undefined || !Number.isInteger(next) || !coats[next] || next === before) return "same";
    // Don't let a denied wardrobe choice leak into a later meal save.
    const result = write(JSON.stringify({ ...profile, coat:next }));
    if (result !== "changed") return result;
    previousCoat.value = action === "undo" ? undefined : before;
    profile.coat = next;
    return "changed";
  }
  return { profile, stored, previousCoat, wearCoat };
}
