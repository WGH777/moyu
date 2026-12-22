import { provide, type InjectionKey, type Ref, computed, onBeforeUnmount, onMounted, ref, watch, type ComputedRef } from "vue";
import { useProfile } from "./useProfile.ts";
import { care, growth, holdMs, idleAt, isStory, stories, storyDuration,
  type Face, type IdleFace, type Expression, type QuietStory } from "./life.ts";
import { responsePose, settlingPose } from "./listeningMotion.ts";
import type { PerformanceCue } from "./listening";
import type { Moment } from "./bayStories";
import { createPlayClock, longPressMs } from "./interaction.ts";
import { createTapRhythm } from "./rhythm.ts";
import { createKnock, isSignal, signalDuration, type Beat, type Signal } from "./signals.ts";
import type { Reaction } from "../components/experiments/layeredMotion";
import { habitFor, isHabit } from "./habits.ts";
import type { Area } from "./touchAreas";

export const hideLinesKey: InjectionKey<Ref<boolean>> = Symbol("hideLines");

export function useCompanion(current: ComputedRef<Window>, desktop = false) {
  const { profile, stored, outfit, previousOutfit, wearOutfit } = useProfile();
  const bond = computed(() => growth(profile.points));
  const auto = ref<IdleFace>("normal");
  let pendingStory: QuietStory | undefined;
  const habitsEnabled = ref(true);
  let skipGesture = false;
  const reaction = ref<Reaction>("relaxed");
  // A smile earned by stroking may yield to a sudden sweep. A face the
  // user chose explicitly keeps its own duration.
  const shown = ref<IdleFace | "stroke">("normal");
  const resting = ref(false);
  const moment = ref<Moment>("shell");
  const settling = ref<ReturnType<typeof settlingPose>>();
  const paused = ref(false);
  const gain = ref(0);
  // A session-only display choice. System feedback remains visible.
  const hideLines = ref(false);
  provide(hideLinesKey, hideLines);
  const line = ref<string | { notice: string }>("");
  const pref = matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = ref(pref.matches);
  const quiet = computed(() => reduced.value || profile.quiet);
  const face = computed<IdleFace>(() => {
    if (resting.value) return "sleep";
    if (shown.value !== "normal" && shown.value !== "stroke") return shown.value;
    if (reaction.value === "surprised") return "startled";
    return shown.value === "stroke" ? "snug" : auto.value;
  });
  const asleep = computed(() => face.value === "sleep");
  const speech = computed(() => {
    if (settling.value) return "";
    if (typeof line.value !== "string") return line.value.notice;
    if (hideLines.value) return "";
    if (resting.value) return stories.sleep;
    if (shown.value === "stroke" && reaction.value === "surprised") return stories.startled;
    if (line.value) return line.value;
    if (reaction.value === "content") return "嗯～就是这里！";
    if (reaction.value === "surprised") return stories.startled;
    return "";
  });
  const clock = createPlayClock();
  const rhythm = createTapRhythm();
  const knock = createKnock();
  const signalBeat = ref<Beat>("idle");
  function resetBeat() {
    knock.reset();
    signalBeat.value = "idle";
  }
  const company = ref<PerformanceCue>();
  const reactionEndMs = 5400;
  const reactionAge = ref(0);
  const listening = computed(() => !!company.value);
  const actingFace = computed(() => company.value
    ? responsePose(company.value,reactionAge.value,quiet.value) : settling.value ?? face.value);
  let reactedAt = 0;
  function accompany(action?:PerformanceCue) {
    rhythm.reset();
    resetBeat();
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
  let ends = lastInput;
  let gainEnd = 0;
  // A fly-by only attracts the eyes. Store neither coordinates nor a trail.
  let nearSince: number | undefined;
  let nextHello = 0;
  let greetings = 0;
  let greeting = false;
  function dismissGreeting() {
    if (!greeting) return;
    greeting = false;
    shown.value = "normal";
    line.value = "";
  }
  const greetingsText = ["来啦，给你留了个位置。", "我在练习隐身。……没练成。", "刚想去探险。嗯，再陪你一会儿。"];
  function leave() { nearSince = undefined; }
  function approach(near: boolean) {
    if (!near || paused.value || listening.value || quiet.value || settling.value ||
        current.value.document.hidden || face.value !== "normal" || line.value) return leave();
    if (nearSince === undefined && clock.now() >= nextHello) nearSince = clock.now();
  }
  function greet(now: number) {
    if (nearSince === undefined || now - nearSince < 1500) return;
    const age = now - nearSince;
    leave();
    if (age > 2100 || quiet.value || face.value !== "normal" || line.value || meal.value) return;
    nextHello = now + 120000;
    say(greetingsText[greetings++ % greetingsText.length], "wink", 2200);
  }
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
    } catch { profile.sound = false; line.value = { notice: "当前设备无法播放音效" }; ends = clock.now() + 2500; }
  }
  // A native drag must be able to interrupt a scene without waking a
  // sleeping fish. Do not reset the sleep deadline when clearing the cue.
  function cancelStory() {
    pendingStory = undefined;
    if (isStory(shown.value) || isSignal(shown.value)) shown.value = "normal";
    if (isStory(auto.value)) {
      auto.value = "normal";
      skipGesture = true;
    }
  }
  watch(habitsEnabled, enabled => {
    if (enabled) return;
    if (isHabit(pendingStory)) pendingStory = undefined;
    if (isHabit(auto.value)) {
      auto.value = "normal";
      skipGesture = true;
    }
  }, { flush:"sync" });
  function touch(source?: "stroke", area?:Area) {
    dismissGreeting();
    leave();
    const now = clock.now();
    // Pointer samples keep arriving between the less frequent care events.
    // Keep the current stroke's cue, never an earlier game or meal.
    if (source !== "stroke" || now - lastInput > holdMs ||
        (pendingStory !== "pocketWarmth" && !isHabit(pendingStory))) pendingStory = undefined;
    if (source === "stroke" && area && habitsEnabled.value && !quiet.value && !listening.value &&
        !meal.value && !paused.value && !current.value.document.hidden) pendingStory = habitFor(area);
    if (isStory(shown.value) || isSignal(shown.value)) shown.value = "normal";
    skipGesture = false;
    lastInput = now;
    settling.value = undefined;
    auto.value = "normal";
    if (resting.value) resting.value = false;
  }
  function show(text: string, pose: IdleFace | "stroke", duration: number, source?: "stroke") {
    touch(source);
    shown.value = pose;
    // Unposed lines report window errors. A wink accompanying a greeting
    // or navigation can yield to a stroke, unlike a chosen expression.
    greeting = pose === "wink";
    line.value = text && pose === "normal" ? { notice:text } : text;
    ends = clock.now() + duration;
  }
  function say(text: string, pose: Face = "normal", duration = 2550) {
    rhythm.reset();
    show(text, pose, duration);
  }
  function strokeReply(text: string, pose: "kiss" | "joy", duration: number) {
    rhythm.reset();
    show(text, pose, duration, "stroke");
  }
  function express(pose: Expression) {
    say(stories[pose], pose, 3600);
    greeting = false;
    chime(570);
  }
  function previewStory(story: QuietStory) {
    if (quiet.value || paused.value || meal.value || listening.value || current.value.document.hidden) return;
    rhythm.reset();
    show("", story, storyDuration);
    gain.value = 0;
  }
  function notify(text: string, pose: Face) {
    say("", pose);
    line.value = { notice: text };
  }
  function reward(kind: "pet" | "meal" | "play") {
    const previous = bond.value.level;
    const result = care(profile, kind, Date.now());
    if (kind !== "meal" || result.earned) moment.value = kind === "play" ? "bubbles" : kind;
    if (result.earned) {
      if (kind === "meal") {
        meal.value = true;
        mealEnd = clock.now() + 1200;
      }
      gain.value = result.earned;
      gainEnd = clock.now() + 1450;
      if (bond.value.level !== previous) notify("亲密度升级啦！ Lv." + bond.value.level, "star");
    }
    // Finishing a game still counts when the shared points cooldown is on.
    // Arm after any level-up announcement, which resets the idle clock.
    if (!quiet.value && kind !== "meal") pendingStory = kind === "play" ? "oneMoreBubble" : "pocketWarmth";
    return result;
  }
  function feed() {
    if (listening.value || paused.value) return;
    const { wait, earned } = reward("meal");
    if (wait) { notify("我吃饱啦，" + wait + " 秒后再喂吧", "smug"); return; }
    if (bond.value.progress >= earned) say("咔嚓！小鱼粮真香～", "star");
    chime(760);
    // Arm only after the meal / level-up line has reset the idle clock.
    // Never reconstruct this cue from the saved meal count or story topic.
    if (!quiet.value) pendingStory = "inspectBell";
  }
  function stroke() {
    if (listening.value) return;
    rhythm.reset();
    resetBeat();
    // A care pulse during a long stroke can also announce a level-up.
    // Preserve the qualified gesture across that pulse, never a stale one.
    const habit = isHabit(pendingStory) && clock.now()-lastInput<=holdMs ? pendingStory : undefined;
    touch();
    if (shown.value === "normal") show("嗯～就是这里！", "stroke", 950);
    const { earned } = reward("pet");
    if (habit) pendingStory = habit;
    if (earned) chime(490);
  }
  function trySignal(id: Signal | undefined, input: string, held: number) {
    if (!id || !isSignal(id) || quiet.value || listening.value || paused.value || asleep.value ||
      meal.value || current.value.document.hidden || !(held >= 0 && held < longPressMs)) {
      resetBeat();
      return false;
    }
    const now = clock.now();
    const matched = knock.tap(now, input);
    signalBeat.value = knock.stage(now);
    if (!matched) return false;
    // The first tap was an ordinary care interaction. A reply never gives
    // a second reward or schedules another idle story.
    if (desktop) rhythm.tap(now, true);
    show("", id, signalDuration);
    gain.value = 0;
    return true;
  }
  function tap() {
    if (listening.value || paused.value || meal.value || current.value.document.hidden) return;
    const pose = rhythm.tap(clock.now(), !quiet.value);
    if (!pose) return;
    if (pose === "echo") show("", pose, 2200);
    else {
      show(stories[pose], pose, pose === "wink" ? 1200 : 1800);
      if (pose === "wink") chime(570);
    }
    reward("pet");
  }
  function tickle() {
    if (listening.value || paused.value || meal.value || quiet.value || current.value.document.hidden) return;
    if (shown.value === "normal" || shown.value === "stroke" || shown.value === "snug") strokeReply("痒痒痒，哈哈！", "joy", 1150);
  }
  function toggleSound() {
    profile.sound = !profile.sound;
    if (profile.sound) chime();
    else if (context) { void context.close().catch(() => {}); context = undefined; }
  }
  function advance() {
    if (current.value.document.hidden || paused.value) return;
    const now = clock.now();
    if (signalBeat.value !== "idle") {
      signalBeat.value = knock.stage(now);
      if (signalBeat.value === "idle") knock.reset();
    }
    if (listening.value) {
      reactionAge.value = Math.min(reactionEndMs, now-reactedAt);
      return;
    }
    if (settling.value) {
      settling.value = settlingPose(now-reactedAt);
      if (settling.value) return;
    }
    if (now >= mealEnd) meal.value = false;
    if (now >= ends) { greeting = false; shown.value = "normal"; line.value = ""; }
    if (now >= gainEnd) gain.value = 0;
    greet(now);
    if (!quiet.value && !resting.value && shown.value === "normal") auto.value = idleAt(now - lastInput, moment.value, pendingStory, skipGesture);
    else auto.value = "normal";
  }
  // Only the companion state timer can stop here. Rendering and input
  // remain live. Never freeze the foreground clock or strand a timed cue.
  const needsTimer = computed(() => {
    if (!desktop) return true;
    if (listening.value) return reactionAge.value < reactionEndMs;
    if (!quiet.value && !asleep.value) return true;
    return !!(settling.value || meal.value || gain.value || line.value || shown.value !== "normal");
  });
  const checkMs = 200;
  let origin = 0;
  let cancelTimer: (() => void) | undefined;
  function stopTimer() {
    cancelTimer?.();
    cancelTimer = undefined;
  }
  function syncTimer() {
    const host = current.value;
    if (paused.value || host.document.hidden || !needsTimer.value) return stopTimer();
    if (cancelTimer) return;
    function start() {
      const id = host.setInterval(advance, checkMs);
      cancelTimer = () => host.clearInterval(id);
    }
    // Touch responds immediately. Resume checks on the original cadence so
    // waking between ticks doesn't extend the smile or the following kiss.
    const offset = desktop ? (clock.now() - origin) % checkMs : 0;
    if (offset < 1) return start();
    const id = host.setTimeout(() => { start(); advance(); }, checkMs - offset);
    cancelTimer = () => host.clearTimeout(id);
  }
  if (desktop) watch(needsTimer, syncTimer, { flush: "sync" });
  function visibility() {
    const stop = paused.value || current.value.document.hidden;
    clock.freeze(stop);
    if (stop) {
      leave();
      rhythm.reset();
      resetBeat();
    } else {
      if (!cancelTimer) origin = clock.now();
      advance();
    }
    syncTimer();
  }
  watch(paused, visibility, { flush: "sync" });
  watch(quiet, enabled => {
    rhythm.reset();
    resetBeat();
    if (!enabled) return;
    if (shown.value === "echo") shown.value = "normal";
    leave();
    cancelStory();
    dismissGreeting();
    // Cancelling a scene must not restart its countdown or postpone sleep.
    if (auto.value !== "normal") skipGesture = true;
    auto.value = "normal";
  }, { flush: "sync" });
  function preference() { reduced.value = pref.matches; }
  function attach(target: Window) {
    visibility();
    target.addEventListener("blur", leave);
    target.addEventListener("blur", rhythm.reset);
    target.addEventListener("blur", resetBeat);
    target.document.addEventListener("visibilitychange", visibility);
  }
  function detach(target: Window) {
    stopTimer();
    rhythm.reset();
    resetBeat();
    leave();
    target.removeEventListener("blur", leave);
    target.removeEventListener("blur", rhythm.reset);
    target.removeEventListener("blur", resetBeat);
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
  return { profile, stored, outfit, previousOutfit, wearOutfit, bond, face, moment, listening, accompany, actingFace, resting, asleep, paused, gain, meal, speech, reaction, reduced,
    quiet, approach, touch, say, strokeReply, express, previewStory, cancelStory, reward, feed, chime, stroke, tap, tickle,
    resetRhythm: rhythm.reset, toggleSound, trySignal, signalBeat, resetBeat, habitsEnabled };
}
