import { computed, reactive, ref, shallowRef, watch } from "vue";
import { details, isOutfit, sameOutfit, worn, type Outfit } from "./outfit.ts";
import { restore, storageKey } from "./life.ts";

export type OutfitAction = Outfit | "undo";
export type OutfitResult = "changed" | "same" | "blocked" | "stale";

export function useProfile() {
  const stored = ref(true);
  const previousOutfit = shallowRef<Outfit>();
  function read() {
    try { return localStorage.getItem(storageKey); }
    catch { stored.value = false; return undefined; }
  }
  let last = read();
  const profile = reactive(restore(last ?? null, Date.now()));
  const outfit = computed(() => worn(profile));

  function write(data:string):OutfitResult {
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

  function wearOutfit(action:OutfitAction):OutfitResult {
    const next = action === "undo" ? previousOutfit.value : action;
    const before = outfit.value;
    if (!next || !isOutfit(next) || sameOutfit(next,before)) return "same";
    // Don't let a denied wardrobe choice leak into a later meal save.
    const decor = details(next);
    const result = write(JSON.stringify({ ...profile, coat:next.coat, decor }));
    if (result !== "changed") return result;
    previousOutfit.value = action === "undo" ? undefined : before;
    profile.coat = next.coat;
    if (decor) profile.decor = decor;
    else delete profile.decor;
    return "changed";
  }
  return { profile, stored, outfit, previousOutfit, wearOutfit };
}
