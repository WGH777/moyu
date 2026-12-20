export const signals = {
  finWink: { name:"眨眼摆尾", icon:"spark" },
  lovePearl: { name:"爱心泡泡", icon:"pearl" },
  bellDuet: { name:"铃铛拍子", icon:"bell" },
} as const;
export type Signal = keyof typeof signals;
export function isSignal(name: unknown): name is Signal {
  return typeof name === "string" && Object.prototype.hasOwnProperty.call(signals, name);
}

export const signalDuration = 2800;
export const firstPause = 650;
export const lastPause = 1900;
export type Beat = "idle" | "wait" | "ready";

// Only isolated, completed taps on the artwork qualify. In particular, the
// last tap of a quick double must not prime a reply to the next double.
export function createKnock() {
  let last = -Infinity, isolated = false, source = "";
  function reset() {
    last = -Infinity;
    isolated = false;
    source = "";
  }
  function stage(now:number):Beat {
    const gap = now - last;
    if (!isolated || gap < 0 || gap >= lastPause) return "idle";
    return gap < firstPause ? "wait" : "ready";
  }
  function tap(now:number, input:string) {
    if (!Number.isFinite(now) || !input) { reset(); return false; }
    const match = source === input && stage(now) === "ready";
    const gap = now - last;
    isolated = !match && (gap < 0 || gap >= firstPause || source !== input);
    last = now;
    source = input;
    return match;
  }
  return {stage, tap, reset};
}

// Keep the identifier independent from the v1 growth save. No pointer data,
// scores, time, messages or inferred preferences belong to this key.
export const signalKey = "moyu.tuantuan.signal.v1";
export type SignalChoice = "once" | "remember" | "forget" | "off";
type StoragePort = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function createSignalSettings(storage:()=>StoragePort = () => localStorage) {
  let saved:Signal | undefined, active:Signal | undefined;
  let unknown = false;
  try {
    const raw = storage().getItem(signalKey);
    if (isSignal(raw)) active = saved = raw;
    else if (raw !== null) unknown = true;
  } catch { unknown = true; }
  function state() { return {saved, active, unknown}; }
  function apply(choice:SignalChoice, id:Signal) {
    if (!isSignal(id)) return false;
    if (choice === "once") { active = id; return true; }
    if (choice === "off") { active = undefined; return true; }
    try {
      if (choice === "remember") {
        storage().setItem(signalKey, id);
        active = saved = id;
      } else if (choice === "forget") {
        if (saved || unknown) storage().removeItem(signalKey);
        active = saved = undefined;
      } else return false;
      unknown = false;
      return true;
    } catch {
      // A failed write must not look like a saved or forgotten choice.
      return false;
    }
  }
  return {state,apply};
}
