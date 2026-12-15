import { computed, onBeforeUnmount, onMounted, reactive, ref, watch, type ComputedRef } from "vue";
import { care, growth, idleAt, restore, storageKey, stories, type Face, type Expression } from "./life.ts";
import { responsePose, settlingPose } from "./listeningMotion.ts";
import type { PerformanceCue } from "./listening";
import type { Moment } from "./bayStories";
import { createPlayClock } from "./interaction.ts";
import type { Reaction } from "../components/experiments/layeredMotion";

export function useCompanion(current: ComputedRef<Window>) {
  const stored = ref(true);
  function read() {
    try { return localStorage.getItem(storageKey); }
    catch { stored.value = false; return null; }
  }
  const profile = reactive(restore(read(), Date.now()));
  watch(profile, () => {
    try { localStorage.setItem(storageKey, JSON.stringify(profile)); stored.value = true; }
    catch { stored.value = false; }
  });
  const bond = computed(() => growth(profile.points));
  const auto = ref<Face>("normal");
  const reaction = ref<Reaction>("relaxed");
  const shown = ref<Face>("normal");
  const resting = ref(false);
  const moment = ref<Moment>("shell");
  const settling = ref<ReturnType<typeof settlingPose>>();
  const paused = ref(false);
  const gain = ref(0);
  const line = ref("今天也要好好摸鱼呀～");
  const pref = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = ref(pref.matches);
  const quiet = computed(() => reduced.value || profile.quiet);
  const face = computed<Face>(() => resting.value ? "sleep" : shown.value !== "normal" ? shown.value :
    reaction.value === "surprised" ? "startled" : auto.value);
  const asleep = computed(() => face.value === "sleep");
  const speech = computed(() => {
    if (settling.value) return "";
    if (resting.value) return stories.sleep;
    if (line.value) return line.value;
    if (reaction.value === "content") return "嗯～就是这里！";
    if (face.value !== "normal") return stories[face.value];
    return "";
  });
  const clock = createPlayClock();
  const company = ref<PerformanceCue>();
  const reactionAge = ref(0);
  const listening = computed(() => !!company.value);
  const actingFace = computed(() => company.value
    ? responsePose(company.value,reactionAge.value,quiet.value) : settling.value ?? face.value);
  let reactedAt = 0;
  function accompany(action?:PerformanceCue) {
    touch();
    shown.value = "normal";
    line.value = "";
    meal.value = false;
    gain.value = 0;
    company.value = action;
    if (!action) settling.value = settlingPose(0);
    reactionAge.value = 0;
    reactedAt = clock.now();
  }
  const meal = ref(false);
  let mealEnd = 0;
  let lastInput = clock.now();
  let ends = lastInput + 6500;
  let gainEnd = 0;
  let timer = 0;
  let context: AudioContext | undefined;
  let lastNote = -Infinity;
  function chime(hz = 670) {
    if (!profile.sound || current.value.document.hidden || performance.now() - lastNote < 220) return;
    try {
      const ctx = context ??= new AudioContext();
      if (ctx.state === "suspended") void ctx.resume().catch(() => { profile.sound = false; });
      const oscillator = ctx.createOscillator();
      const volume = ctx.createGain();
      const t = ctx.currentTime;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(hz, t);
      oscillator.frequency.exponentialRampToValueAtTime(hz * 1.45, t + .12);
      volume.gain.setValueAtTime(.001, t);
      volume.gain.exponentialRampToValueAtTime(.048, t + .022);
      volume.gain.exponentialRampToValueAtTime(.001, t + .21);
      oscillator.connect(volume).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(t + .22);
      lastNote = performance.now();
    } catch { profile.sound = false; line.value = "当前设备无法播放音效"; ends = clock.now() + 2500; }
  }
  function touch() {
    lastInput = clock.now();
    settling.value = undefined;
    auto.value = "normal";
    if (resting.value) resting.value = false;
  }
  function say(text: string, pose: Face = "normal", duration = 2550) {
    touch();
    shown.value = pose;
    line.value = text;
    ends = clock.now() + duration;
  }
  function express(pose: Expression) {
    say(stories[pose], pose, 3600);
    chime(570);
  }
  function reward(kind: "pet" | "meal" | "play") {
    const previous = bond.value.level;
    const result = care(profile, kind, Date.now());
    if (kind==="pet" || result.earned) moment.value = kind==="play" ? "bubbles" : kind;
    if (result.earned) {
      if (kind === "meal") {
        meal.value = true;
        mealEnd = clock.now() + 1200;
      }
      gain.value = result.earned;
      gainEnd = clock.now() + 1450;
      if (bond.value.level !== previous) say("亲密度升级啦！ Lv." + bond.value.level, "star");
    }
    return result;
  }
  function stroke() {
    if (listening.value) return;
    touch();
    if (shown.value === "normal") say("嗯～就是这里！", "snug", 950);
    const { earned } = reward("pet");
    if (earned) chime(490);
  }
  function toggleSound() {
    profile.sound = !profile.sound;
    if (profile.sound) chime();
    else if (context) { void context.close().catch(() => {}); context = undefined; }
  }
  function advance() {
    if (current.value.document.hidden || paused.value) return;
    const now = clock.now();
    if (listening.value) {
      reactionAge.value = Math.min(5400, now-reactedAt);
      return;
    }
    if (settling.value) {
      settling.value = settlingPose(now-reactedAt);
      if (settling.value) return;
    }
    if (now >= mealEnd) meal.value = false;
    if (now >= ends) { shown.value = "normal"; line.value = ""; }
    if (now >= gainEnd) gain.value = 0;
    if (!quiet.value && !resting.value && shown.value === "normal") auto.value = idleAt(now - lastInput);
    else auto.value = "normal";
  }
  function visibility() {
    const stop = paused.value || current.value.document.hidden;
    clock.freeze(stop);
    if (stop) {
      current.value.clearInterval(timer);
      timer = 0;
    } else {
      advance();
      if (!timer) timer = current.value.setInterval(advance, 200);
    }
  }
  watch(paused, visibility, { flush: "sync" });
  function preference() { reduced.value = pref.matches; }
  function attach(target: Window) {
    visibility();
    target.document.addEventListener("visibilitychange", visibility);
  }
  function detach(target: Window) {
    target.clearInterval(timer);
    timer = 0;
    target.document?.removeEventListener("visibilitychange", visibility);
  }
  watch(current, (target, from) => { detach(from); attach(target); });
  onMounted(() => {
    attach(current.value);
    pref.addEventListener("change", preference);
  });
  onBeforeUnmount(() => {
    detach(current.value);
    pref.removeEventListener("change", preference);
    void context?.close().catch(() => {});
  });
  return { profile, stored, bond, face, moment, listening, accompany, actingFace, resting, asleep, paused, gain, meal, speech, reaction, reduced,
    quiet, touch, say, express, reward, chime, stroke, toggleSound };
}
