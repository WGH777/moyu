<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { useWindowDrag } from "./composables/useWindowDrag";
import { usePetRegion } from "./composables/usePetRegion";
import Fish from "./components/experiments/TuantuanIdlePreview.vue";
import CaptionSwitch from "./pet/CaptionSwitch.vue";
import SignalPanel from "./pet/SignalPanel.vue";
import WardrobePanel from "./pet/WardrobePanel.vue";
import TouchPractice from "./pet/TouchPractice.vue";
import HabitPanel from "./pet/HabitPanel.vue";
import type { Area } from "./pet/touchAreas";
import { createSignalSettings, isSignal, signals } from "./pet/signals";
import Lagoon from "./pet/Lagoon.vue";
import SeekControls from "./pet/SeekControls.vue";
import ListeningPanel from "./pet/ListeningPanel.vue";
import Pearls from "./pet/Pearls.vue";
import { useSwimming } from "./pet/useSwimming";
import { coats } from "./pet/coats";
import Glyph from "./pet/Glyph.vue";
import { cleanName, constrain, expressions, faces, isStory, quietStories, type Expression, type QuietStory } from "./pet/life";
import { gesture, isTap, type Gesture } from "./pet/interaction";
import { useCompanion } from "./pet/useCompanion";
import { useDesktopControls } from "./pet/useDesktopControls";
import { useFloatingWindow } from "./pet/useFloatingWindow";
import "./pet/shore.css";

const native = isTauri();
const { available, popup, current, enter, leave } = useFloatingWindow(!native,
  () => { cancel(); close(); }, () => say("浏览器暂时无法打开小窗"));
const { profile, stored, outfit, previousOutfit, wearOutfit, bond, face, moment, listening, actingFace, accompany, resting, asleep, paused, gain, meal, speech, reaction, reduced,
  quiet, approach, touch, say, strokeReply, express, previewStory, cancelStory, reward, feed: offerMeal, chime, stroke, tap, tickle,
  resetRhythm, toggleSound, trySignal, signalBeat, resetBeat, habitsEnabled } = useCompanion(current, native);
const signalSettings = createSignalSettings();
const signal = ref(signalSettings.state().active);
const { onPointerDown, cancelWindowDrag } = useWindowDrag({
  tap: held => tapFish("mouse", held),
  interrupted: resetBeat,
  onDrag: () => { resetRhythm(); cancelStory(); },
  onFailure: () => { if (!paused.value) desktop.warn("拖动未成功，请松开鼠标后再试一次"); },
});
const water = ref<HTMLElement>();
const swimmer = ref<HTMLElement>();
const fish = ref<InstanceType<typeof Fish>>();
const dialog = ref<HTMLDialogElement>();
const editing = ref("");
const mini = ref(native);
const playing = ref(false);
const score = ref(0);
const spot = ref({ x: 0, y: 0 });
const bubble = ref({ x: 25, y: 25 });
type Panel = "settings" | "faces" | "signal" | "wardrobe" | "practice" | "habits";
const menu = ref<Panel | "">("");
const wardrobeEntry = ref<HTMLButtonElement>();
const practiceEntry = ref<HTMLButtonElement>();
const habitsEntry = ref<HTMLButtonElement>();
const dragging = ref(false);
const panel = ref<InstanceType<typeof ListeningPanel>>();
const talkButton = ref<HTMLButtonElement>();
const maskError = ref(false);
const desktop = useDesktopControls(native,
  () => maskError.value || playing.value || (listening.value && !panel.value?.covered),
  event => !!fish.value?.hit(event),
  () => { cancel(); resetBeat(); resetRhythm(); stopVisibleStory(); approach(false); fish.value?.release(); });
const { inert, notice, pinned, pin, quit } = desktop;
usePetRegion(native, swimmer,
  () => inert.value && !menu.value && !notice.value && !dragging.value,
  () => desktop.warn("窗口区域恢复失败，可按 Alt + F4 退出"));
watch(() => panel.value?.covered, desktop.hide, { flush: "sync" });
const shells = ["晨光", "晚霞", "月夜"];
const message = computed(() => {
  if (notice.value) return notice.value;
  if (native && maskError.value) return "团团载入失败，请退出后重试";
  if (native && !playing.value) return "";
  if (hunt.value) return "";
  return paused.value ? "已暂停" : playing.value ? "戳破泡泡  " + score.value + " / 5" : speech.value;
});
let start: { mode: Gesture; id: number; x: number; y: number; left: number; top: number; at: number } | undefined;
let tapIndex = 0;
let observer: ResizeObserver | undefined;
let motionQuery: MediaQueryList;
const openWater = computed(() => !listening.value && !mini.value && !popup.value && !native && !quiet.value && !maskError.value);
const voyage = useSwimming(water, swimmer, spot, openWater, touch, delight);
const { swimming, sailing, marks, route, replayable, hunt } = voyage;
// A detour can borrow an expression without sending a line, changing the
// conversation, earning points or postponing the ordinary sleep clock.
const displayFace = computed(() => hunt.value || actingFace.value === "normal" ? voyage.expression.value : actingFace.value);
const petMotion = computed(() => [displayFace.value, { dragging: dragging.value }]);
const wishes = ref(0);
const circle = ref(false);
watch(face, next => { if (next !== "kiss") circle.value = false; });
watch(actingFace, next => {
  if (!isStory(next)) return;
  if (playing.value || menu.value || desktop.requested.value) cancelStory();
  else voyage.coastToRest();
});

function delight(demo: boolean) {
  if (listening.value || paused.value || playing.value || menu.value) return;
  const lines = ["你画的圈，我偷偷换成了心。", "今天的辛苦，我帮你吹走啦！",
    "老板来了？我装鱼，你装忙。", "这片海里，最喜欢你。"];
  circle.value = true;
  moment.value = "circle";
  const line = lines[wishes.value++ % lines.length];
  say(demo ? "这一圈，是专门游给你的。" : line, "kiss", 4300);
  chime(820);
}
function cuddleKiss() {
  if (hunt.value || listening.value || paused.value || playing.value || menu.value || meal.value) return;
  circle.value = false;
  strokeReply("摸了这么久，换我亲亲你！", "kiss", 4300);
  chime(820);
}
function swim() {
  if (hunt.value) return;
  cancel();
  fish.value?.release();
  voyage.toggle();
  say(swimming.value ? "你画条线，我跟着游！" : "游回来陪你啦！", "wink", 2200);
}
function replay() {
  if (hunt.value || paused.value || meal.value || start) return;
  voyage.replay();
  say(replayable.value ? "这条路，我还记得！" : "看好啦，猜猜我在画什么？", "wink", 1750);
}
function hide() {
  if (paused.value || meal.value || asleep.value || menu.value || start || playing.value || !voyage.startHide()) return;
  resetBeat();
  fish.value?.release();
  say("");
}
function recall() { voyage.finishHide("called", paused.value); }
function found() {
  if (!paused.value && hunt.value?.phase === "peek") voyage.finishHide("found");
}
function navigate(ms: number) {
  if (hunt.value) return voyage.step(ms, paused.value);
  if (start) return voyage.step(ms, true);
  if (asleep.value || menu.value || meal.value) return voyage.step(ms, "rest");
  const dozing = face.value === "drowsy" || face.value === "yawn";
  return voyage.step(ms, dozing ? "doze" : false, actingFace.value === "normal" || actingFace.value === "wink");
}
function holdForInteraction() {
  if (native) cancelWindowDrag();
  if (sailing.value) voyage.hold();
}
function pet(sweeping:boolean, area?:Area) {
  if (hunt.value) return;
  if (!sweeping && isSignal(actingFace.value)) return;
  if (sweeping && signalBeat.value !== "idle") resetBeat();
  if (native) resetRhythm();
  touch("stroke", playing.value || menu.value ? undefined : area);
  holdForInteraction();
}
function nearFish(near: boolean) {
  approach(near && !desktop.requested.value && !start && !menu.value && !playing.value && !sailing.value);
}
function waterDown(e: PointerEvent) {
  if (start || !swimming.value || playing.value || paused.value || menu.value || meal.value) return;
  voyage.dip(e);
}
function waterMove(e: PointerEvent) {
  if (hunt.value || paused.value || desktop.requested.value) return;
  if (e.buttons || e.pointerType !== "mouse") voyage.steer(e);
  else {
    if (!start && !menu.value && !meal.value && !asleep.value) voyage.notice(e);
    fish.value?.notice(e);
  }
}

function place(x = 0, y = 0) {
  if (!water.value || !swimmer.value) return;
  const space = water.value;
  const pet = swimmer.value;
  spot.value = {
    x: constrain(x, space.clientWidth, pet.offsetWidth + 36),
    y: constrain(y, space.clientHeight, pet.offsetHeight + (mini.value ? 8 : 32) + space.clientHeight * .12),
  };
}
function recenter() { voyage.reset(); place(); }
function press(e: PointerEvent) {
  if (hunt.value || (listening.value && !native)) return;
  if (start || paused.value || !e.isPrimary || e.button !== 0 || !fish.value?.hit(e)) return resetBeat();
  if (native && e.pointerType === "mouse") {
    // Wait for a completed tap. Moving a sleeping pet must not wake it.
    onPointerDown(e);
    return;
  }
  touch();
  if (sailing.value) voyage.hold();
  const pos = voyage.position();
  cancelWindowDrag();
  start = { mode:"pending", id:e.pointerId, x:e.clientX, y:e.clientY, left:pos.x, top:pos.y, at:e.timeStamp };
  // Keep touch events on the artwork so its stroke handler still receives them.
  try { (e.target as Element).setPointerCapture(e.pointerId); }
  catch { resetBeat(); cancel(); }
}
function move(e: PointerEvent) {
  if (desktop.requested.value) { e.stopPropagation(); return; }
  if (e.pointerType === "mouse" && !e.buttons && !start) return;
  if (!start || start.id !== e.pointerId) { e.stopPropagation(); return; }
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  const prior = start.mode;
  start.mode = gesture(prior, e.pointerType === "mouse", Math.hypot(dx, dy), e.timeStamp - start.at);
  if (prior === "pending" && start.mode !== "pending") resetBeat();
  if (start.mode === "stroke") {
    if (prior === "pending") fish.value?.beginStroke(start.x, start.y, start.at);
    return;
  }
  e.stopPropagation();
  if (start.mode !== "drag") return;
  if (prior === "pending") resetRhythm();
  dragging.value = true;
  fish.value?.release();
  if (swimming.value) voyage.hold({x:start.left + dx, y:start.top + dy});
  else place(start.left + dx, start.top + dy);
}
function cancel() {
  voyage.forgetPointer();
  voyage.cancelInk();
  start = undefined;
  dragging.value = false;
  cancelWindowDrag();
}
function endGesture(e: PointerEvent) {
  if (start?.id !== e.pointerId) return;
  resetBeat();
  fish.value?.release();
  cancel();
}
function lift(e: PointerEvent) {
  if (!start || start.id !== e.pointerId) return;
  fish.value?.release();
  const held = e.timeStamp - start.at;
  const tap = isTap(start.mode, e.pointerType === "mouse", Math.hypot(e.clientX - start.x, e.clientY - start.y), held);
  cancel();
  if (tap) tapFish(e.pointerType,held);
  else resetBeat();
}
function tapFish(input:string, held:number) {
  if (listening.value || paused.value || menu.value) return;
  if (signal.value && !playing.value && trySignal(signal.value,input,held)) return;
  if (native) {
    if (!playing.value) tap();
    return;
  }
  const taps: Expression[] = ["wink", "shy", "kiss", "smug", "puzzled", "joy"];
  express(taps[tapIndex++ % taps.length]);
  reward("pet");
}
function cuddle() {
  holdForInteraction();
  say("再摸一会儿嘛～", "snug", 1750);
  fish.value?.preview(false);
  reward("pet");
  chime(530);
}
function feed() {
  holdForInteraction();
  offerMeal();
}
function nap() {
  holdForInteraction();
  if (asleep.value) {
    resting.value = false;
    say("睡醒啦，继续陪你！", "wink");
    chime(610);
  } else {
    fish.value?.release();
    say("");
    resting.value = true;
    chime(320);
  }
}
function play() {
  cancel();
  if (sailing.value) recenter();
  playing.value = !playing.value;
  score.value = 0;
  bubble.value = { x: 20, y: 33 };
  if (!playing.value) recenter();
  say(playing.value ? "" : "下次再玩呀！", "wow");
  chime();
}
function pop() {
  if (paused.value || !playing.value) return;
  score.value++;
  chime(550 + 90 * score.value);
  if (score.value === 5) {
    playing.value = false;
    say("五颗泡泡，全部抓住啦！", "joy");
    reward("play");
    recenter();
    return;
  }
  if (!quiet.value && water.value) {
    place((bubble.value.x / 100 - .5) * water.value.clientWidth * .58,
      (bubble.value.y / 100 - .5) * water.value.clientHeight * .55);
  }
  bubble.value = { x: (score.value % 2 ? 68 : 14) + Math.random() * 17, y: 15 + Math.random() * 68 };
  say("", score.value % 2 ? "star" : "wink", 1100);
}
function talk() {
  if (paused.value || listening.value) return;
  cancel();
  fish.value?.release();
  if (playing.value) play();
  recenter();
  accompany("listen");
}
function finishTalking() {
  if (!listening.value) return;
  cancel();
  fish.value?.release();
  accompany();
  desktop.hide();
  if (!native) void nextTick(()=>talkButton.value?.focus({preventScroll:true}));
}
function pause() {
  paused.value = !paused.value;
  cancel();
}
function stopVisibleStory() {
  if (isStory(actingFace.value) || isSignal(actingFace.value)) cancelStory();
}
async function open(which: Panel) {
  const returning = menu.value === "wardrobe" && which === "settings";
  const fromPractice = menu.value === "practice" && which === "faces";
  const fromHabits = menu.value === "habits" && which === "faces";
  if (hunt.value) voyage.reset();
  desktop.hide();
  resetBeat();
  resetRhythm();
  stopVisibleStory();
  if (which === "faces" && playing.value) play();
  cancel();
  fish.value?.release();
  editing.value = profile.name;
  menu.value = which;
  await nextTick();
  if (!dialog.value?.open) dialog.value?.showModal();
  else if (dialog.value) {
    dialog.value.scrollTop = 0;
    if (returning) wardrobeEntry.value?.focus();
    else if (fromPractice) practiceEntry.value?.focus();
    else if (fromHabits) habitsEntry.value?.focus();
    else dialog.value.querySelector<HTMLButtonElement>(".cross")?.focus({preventScroll:true});
  }
}
function close() { dialog.value?.close(); menu.value = ""; }
function applySignal() {
  signal.value = signalSettings.state().active;
  close();
}
function select(pose: Expression) {
  if (swimming.value) voyage.hold();
  close();
  if (pose === "sleep") { say(""); resting.value = true; }
  else express(pose);
}
function watchStory(story: QuietStory) {
  if (sailing.value) voyage.hold();
  close();
  previewStory(story);
}
function saveName() {
  profile.name = cleanName(editing.value);
  editing.value = profile.name;
}
function key(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.keyCode===229 || menu.value || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (desktop.shortcut(e)) return;
  if (e.key === "Enter" && hunt.value?.phase === "peek" && e.target === current.value.document.body) {
    e.preventDefault();
    found();
  }
  if (e.key === "Escape") {
    if (hunt.value) recall();
    else if (listening.value) panel.value?.escape(e);
    else if (playing.value && !paused.value) play();
    else if (swimming.value && !paused.value) swim();
    else if (popup.value) leave();
  }
  if (e.code === "Space" && e.target === current.value.document.body) { e.preventDefault(); pause(); }
}
function updateLayout() {
  if (!native) mini.value = motionQuery.matches;
}
watch([mini, () => profile.size], () => nextTick(recenter));
function blur() {
  cancel();
  desktop.hide();
  if (native && menu.value) close();
}
function cancelHiddenDrag() {
  if (!current.value.document.hidden) return;
  if (native) blur();
  else cancel();
}
function setupScreen() {
  motionQuery = current.value.matchMedia("(max-width: 480px) and (max-height: 510px)");
  updateLayout();
  motionQuery.addEventListener("change", updateLayout);
  current.value.addEventListener("keydown", key);
  current.value.addEventListener("blur", blur);
  current.value.document.addEventListener("visibilitychange", cancelHiddenDrag);
  void nextTick(recenter);
}
function detach(target: Window) {
  motionQuery?.removeEventListener("change", updateLayout);
  target.removeEventListener("keydown", key);
  target.removeEventListener("blur", blur);
  target.document.removeEventListener("visibilitychange", cancelHiddenDrag);
}
watch(current, (_, previous) => { detach(previous); setupScreen(); }, {flush:"post"});
onMounted(() => {
  setupScreen();
  observer = new ResizeObserver(() => {
    place(spot.value.x, spot.value.y);
    if (sailing.value) voyage.resize();
  });
  if (water.value) observer.observe(water.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  detach(current.value);
});
</script>

<template>
  <div v-if="popup" class="return"><Glyph icon="fish"/><span>{{ profile.name }}正在小窗里陪你</span><button class="done" @click="leave">带回海湾</button></div>
  <Teleport :disabled="!popup" :to="popup?.document.body ?? 'body'">
  <main :class="['bay', 'theme'+profile.theme, { mini, native, paused, quiet, playing, listening:listening && !inert, sailing, hunting:!!hunt, resting:asleep }]"
    @contextmenu="desktop.context" @pointerdown.capture="desktop.outside" @pointercancel.capture="resetBeat">
    <Lagoon v-if="!native" />
    <header ref="desktopHeader" class="top" :inert="inert" @click.capture="resetBeat">
      <button type="button" class="identity" :disabled="listening" aria-label="查看亲密度与设置" @click="open('settings')">
        <span class="badge"><Glyph icon="fish"/></span>
        <span class="nameplate">
          <span class="name"><span>{{ profile.name }}</span> <small>Lv.{{ bond.level }}</small></span>
          <span class="meter"><Glyph icon="heart"/><span class="track"><i :style="{width:bond.progress*5+'%'}"></i></span><span>{{ bond.progress }}/20</span></span>
        </span>
      </button>
      <div class="tools">
        <button v-if="!native && !listening && !mini" class="signal-entry" title="我们的暗号" aria-label="我们的暗号"
          :disabled="paused || playing || meal || maskError" :class="{ paired:signal && !quiet }" @click="open('signal')">
          <Glyph icon="shell"/><span>暗号</span>
        </button>
        <button ref="talkButton" v-if="!native && !listening" class="talk" :disabled="paused" title="说说心里话" aria-label="说说心里话" @click="talk">
          <Glyph icon="talk"/><span>说说</span>
        </button>
        <button v-if="available && !listening" :title="popup?'带回海湾':'桌面小窗'" :aria-label="popup?'带回海湾':'桌面小窗'" @click="popup ? leave() : enter()"><Glyph :icon="popup?'back':'float'"/></button>
        <button v-if="native" :class="{ active:pinned }" aria-label="窗口置顶" :title="pinned?'取消置顶':'窗口置顶'" :aria-pressed="pinned" @click="pin"><Glyph icon="pin"/></button>
        <button v-if="!listening" :aria-label="profile.sound?'关闭音效':'开启音效'" :title="profile.sound?'关闭音效':'开启音效'" @click="toggleSound"><Glyph :icon="profile.sound?'sound':'mute'"/></button>
        <button :aria-label="paused?'继续':'暂停'" :title="paused?'继续':'暂停'" @click="pause"><Glyph :icon="paused?'resume':'pause'"/></button>
        <button v-if="!listening" aria-label="设置" title="设置" @click="open('settings')"><Glyph icon="settings"/></button>
        <button v-if="native" aria-label="退出摸鱼" title="退出摸鱼" @click="quit"><Glyph icon="close"/></button>
      </div>
    </header>
    <div ref="water" class="water" @pointerleave="approach(false); voyage.forgetPointer()" @pointerdown.capture="approach(false)"
      @pointerdown="waterDown" @pointerdown.self="resetBeat" @pointermove.self="waterMove"
      @pointerup.self="voyage.finish" @pointercancel.self="voyage.finish" @lostpointercapture.self="voyage.finish"
      :style="{ '--size':profile.size, '--x':spot.x+'px', '--y':spot.y+'px' }">
      <span v-if="hunt && (hunt.phase==='hidden' || hunt.phase==='peek')" :key="hunt.shore"
        class="seek-clue" :class="{right:hunt.shore===1}" :style="{ '--clue-y':hunt.clueY+'px' }" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
      </span>
      <svg v-if="route" class="wake" aria-hidden="true">
        <polyline :points="route" stroke="#12578035" stroke-width="7"/>
        <polyline :points="route" stroke="#efffff" stroke-width="4" stroke-dasharray="1 10"/>
        <polyline :ref="el => { voyage.ribbon.value = el as SVGPolylineElement | undefined }" :points="route" pathLength="1" stroke="#fff3a6" stroke-width="3.5" stroke-dasharray="0 1"/>
      </svg>
      <i v-for="(mark,i) in marks" :key="mark.id" class="pearl-trail" aria-hidden="true"
        :class="{ ripple:!i }" :style="{ left:'calc(50% + '+mark.x+'px)', top:'calc(var(--anchor) + '+mark.y+'px)' }"></i>
      <svg v-if="swimming" :ref="el => { voyage.glimmer.value = el as SVGSVGElement | undefined }" class="glimmer" viewBox="-30 -30 60 60" aria-hidden="true">
        <circle r="18" fill="#fffcc3" opacity=".24"/>
        <path d="M0 -20 Q2 -3 16 0 Q2 3 0 20 Q-2 3 -16 0 Q-2 -3 0 -20Z" fill="#ffcf54" stroke="#fffde5" stroke-width="2.5"/>
        <path d="M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10Z" fill="#fffef0"/>
        <g fill="#fffcc4"><circle cx="16" cy="-15" r="3"/><circle cx="-14" cy="15" r="2"/><circle cx="22" cy="-6" r="1.5"/></g>
      </svg>
      <div ref="swimmer" class="swimmer" :class="petMotion" @pointerenter="voyage.forgetPointer()"
        @pointerdown="press" @pointermove.capture="move" @pointercancel="endGesture" @pointerup="lift" @lostpointercapture="endGesture">
        <div class="drift">
          <Fish ref="fish" :screen="popup" companion :outfit="outfit" :name="profile.name" :face="displayFace" :quiet="quiet" :frozen="paused || menu==='signal' || menu==='wardrobe' || menu==='practice'" :eating="meal"
            :navigate="sailing ? navigate : undefined" @delight="cuddleKiss" :desktop="native" @tickle="!hunt && !playing && !menu && tickle()"
            @reaction="reaction = $event" @approach="nearFish" @stroke="!hunt && stroke()" @touch="pet" @unavailable="maskError=true">
            <div v-if="meal" class="crumbs" aria-hidden="true"><i></i><i></i><i></i></div>
          </Fish>
        </div>
        <button v-if="hunt?.phase==='peek'" class="peek-target" :disabled="paused" :aria-label="'找到'+profile.name" aria-keyshortcuts="Enter" @pointerdown.stop @click.stop="found"></button>
        <span v-if="signalBeat !== 'idle'" class="signal-beats" :class="signalBeat" aria-hidden="true"><i></i><i></i></span>
        <template v-if="!native && !hunt">
          <span v-if="gain" class="reward"><Glyph icon="heart"/>+{{ gain }}</span>
          <Pearls v-if="actingFace==='kiss' && !quiet" :key="wishes" :class="{ 'pearl-ring':circle && swimming }"/>
          <span v-else-if="actingFace==='kiss'" class="kiss-heart"><Glyph icon="heart" /></span>
          <span v-if="actingFace==='embrace'" class="hug-sign" aria-hidden="true"><Glyph icon="heart"/><Glyph icon="heart"/></span>
          <span v-if="resting" class="snore" aria-hidden="true">z Z</span>
        </template>
      </div>
      <span v-if="message && (!listening || notice)" class="words" :class="{ moving:!playing && !mini }" role="status">{{ message }}</span>
      <button v-if="playing" :disabled="paused" class="bubble" :style="{ left:bubble.x+'%', top:bubble.y+'%' }" aria-label="戳泡泡" @click="pop"></button>
    </div>
    <footer v-if="listening" class="company" :inert="inert">
      <ListeningPanel ref="panel" :host="current" :name="profile.name" :paused="paused" :moment="moment" @act="accompany" @close="finishTalking"/>
    </footer>
    <footer v-else :inert="inert" @click.capture="resetBeat">
      <SeekControls v-if="hunt" :cue="hunt" :paused="paused" @recall="recall"/>
      <div v-else-if="swimming" class="swim-tools">
        <button class="replay" :disabled="paused || meal" @click="replay">
          <Glyph :icon="replayable ? 'replay' : 'heart'"/>{{ replayable ? "再游一遍" : "游个爱心" }}
        </button>
        <button class="replay" :disabled="paused || meal || asleep" @click="hide"><Glyph icon="seek"/>捉迷藏</button>
      </div>
      <nav class="dock" :inert="!!hunt" :class="{wide:openWater}" :aria-label="native?'桌宠快捷操作':'互动'" @click="desktop.hide">
        <button :disabled="paused || playing" @click="cuddle"><Glyph icon="hand"/>摸摸</button>
        <button :disabled="paused || playing" @click="feed"><Glyph icon="food"/>喂食</button>
        <button v-if="openWater" :disabled="paused || playing" :aria-pressed="swimming" :class="{active:swimming}" @click="swim"><Glyph :icon="swimming?'anchor':'swim'"/>{{ swimming ? "靠岸" : "游泳" }}</button>
        <button :disabled="paused" :class="{active:playing}" @click="play"><Glyph icon="play"/>{{ playing ? "结束" : "泡泡" }}</button>
        <button :disabled="paused || playing" @click="nap"><Glyph :icon="asleep?'wake':'sleep'"/>{{ asleep ? "唤醒" : "小憩" }}</button>
        <button v-if="native" :disabled="paused" @click="talk"><Glyph icon="talk"/>说说</button>
        <button v-else :disabled="paused" @click="open('faces')"><Glyph icon="faces"/>表情</button>
      </nav>
      <p v-if="hunt" class="hint">
        <template v-if="paused">继续后接着玩，也可以直接叫回来</template>
        <template v-else-if="hunt.seconds"><span class="mouse-help">探头时点我或按 Enter · Esc 召回</span><span class="touch-help">看到团团探头，轻点一下</span></template>
        <template v-else>正在游回原来的位置</template>
      </p>
      <p class="hint" v-else-if="signalBeat !== 'idle' && !mini" role="status">{{ signalBeat === 'wait' ? '第一下收到，等一等…' : '再点一下鱼身，试试我们的暗号' }}</p>
      <p class="hint" v-else-if="swimming"><span class="mouse-help">鼠标停在空白水面等我游近 · </span>画线带路 · 画圈有惊喜</p>
      <p class="hint" v-else-if="!mini">{{ maskError ? "暂时无法识别鱼身，请使用上方按钮" : playing ? "点亮水里的五颗大泡泡" : "轻划鱼身来抚摸" }}<template v-if="!maskError && !playing"> · <span class="mouse-help">按住拖动换位置</span><span class="touch-help">长按半秒再拖动</span></template></p>
    </footer>
    <dialog ref="dialog" :class="{studio:menu==='wardrobe' || menu==='practice'}" @close="menu=''" @click.self="close" aria-labelledby="panel-title">
      <section>
        <div v-if="menu!=='wardrobe'" class="row heading">
          <h2 id="panel-title">
            <Glyph v-if="menu==='signal'" icon="shell"/>
            <Glyph v-if="menu==='practice'" icon="hand"/>
            <Glyph v-if="menu==='habits'" icon="spark"/>
            {{ menu==='faces'?'表情图鉴':menu==='signal'?'我们的暗号':menu==='practice'?'抚摸练习':menu==='habits'?'团团的小习惯':'陪伴设置' }}
          </h2>
          <button class="cross" aria-label="关闭面板" @click="close"><Glyph icon="close"/></button>
        </div>
        <WardrobePanel v-if="menu==='wardrobe'" :outfit="outfit" :theme="profile.theme" :lights="shells"
          :name="profile.name" :previous="previousOutfit" :wear="wearOutfit" :quiet="quiet || paused"
          :host="current" :web="!native" @back="open('settings')" @done="close"/>
        <SignalPanel v-else-if="menu==='signal'" :settings="signalSettings" :host="current" :outfit="outfit" :name="profile.name"
          :quiet="quiet" @done="applySignal"/>
        <TouchPractice v-else-if="menu==='practice'" :host="current" :name="profile.name" :outfit="outfit"
          :quiet="quiet || paused" @back="open('faces')" @done="close"/>
        <HabitPanel v-else-if="menu==='habits'" :enabled="habitsEnabled" :quiet="quiet" :meal="meal" :paused="paused" :failed="maskError"
          @toggle="habitsEnabled=!habitsEnabled" @play="watchStory" @back="open('faces')" @done="close"/>
        <template v-else-if="menu==='faces'">
          <div v-if="!native" class="practice-entry">
            <button ref="practiceEntry" type="button" :disabled="quiet || paused || maskError" @click="open('practice')">
              <Glyph icon="hand"/>抚摸练习
            </button>
            <button ref="habitsEntry" type="button" @click="open('habits')"><Glyph icon="spark"/>小习惯</button>
          </div>
          <div class="faces">
            <button v-for="pose in expressions" :key="pose" @click="select(pose)">{{ faces[pose] }}</button>
          </div>
          <div class="story-list" role="group" aria-labelledby="story-title">
            <h3 id="story-title">无声小剧场</h3>
            <span>{{ quiet ? "减少动态已开启" : meal ? "等我咽下这一口" : "每段 3 秒" }}</span>
            <button v-for="(item, story) in quietStories" :key="story" :disabled="quiet || meal || paused || maskError"
              @click="watchStory(story)">
              <Glyph :icon="item.moment === 'pet' ? 'hand' : item.moment === 'bubbles' ? 'play' : 'food'"/>
              {{ item.title }}
            </button>
          </div>
        </template>
        <template v-else-if="menu==='settings'">
          <form class="row" @submit.prevent="saveName">
            <label for="nickname">昵称</label>
            <input v-model="editing" id="nickname" maxlength="16" autocomplete="off" @change="saveName"><button class="chip" type="submit">保存</button>
          </form>
          <p>亲密度 Lv.{{ bond.level }} · 再攒 {{ 20-bond.progress }} 颗心升级 · 已喂食 {{ profile.meals }} 次</p>
          <div class="row" v-if="!native"><b>海湾</b><button class="chip" v-for="(item,i) in shells" :key="item" :aria-pressed="profile.theme===i" @click="profile.theme=i">{{ item }}</button></div>
          <div class="row"><b>鱼色</b>
            <button ref="wardrobeEntry" type="button" class="chip coat" @click="open('wardrobe')">
              <i :style="{background:coats[profile.coat].swatch}"/>{{ coats[profile.coat].name }} · 试衣间 <span aria-hidden="true">›</span>
            </button>
          </div>
          <div class="row"><b>大小</b><button class="chip" v-for="(item,i) in [0.8,1,1.12]" :key="item" :aria-pressed="profile.size===item" @click="profile.size=item">{{ ['小','中','大'][i] }}</button></div>
          <div class="row"><b>暗号</b><button class="chip signal-choice" :disabled="paused || playing || meal || maskError" @click="open('signal')">
            <Glyph icon="shell"/>{{ signal ? signals[signal].name : '约个暗号' }}<span aria-hidden="true">›</span>
          </button></div>
          <CaptionSwitch v-if="!native" />
          <div v-if="native" class="row"><b>小习惯</b><button type="button" class="chip" :disabled="quiet" :aria-pressed="habitsEnabled"
            @click="habitsEnabled=!habitsEnabled">{{ quiet?'减少动态已开启':habitsEnabled?'本次自动表演':'本次已停用' }}</button></div>
          <div class="row"><b>减少动态</b><button class="chip" :disabled="reduced" :aria-pressed="quiet" @click="profile.quiet=!profile.quiet">{{ reduced?'跟随系统':quiet?'已开启':'已关闭' }}</button></div>
          <p v-if="native">右键点鱼身或按 Shift + F10 打开操作，按 Esc 收起。左键按住拖动，轻扫抚摸。试试换个节奏点它。每分钟可喂食一次。</p>
          <p v-else>鼠标移过或手指轻划来抚摸。按住鱼身拖动，手机上请先长按半秒。每分钟可喂食一次。{{ quiet ? '减少动态时暂停游泳和气泡特效。' : '连续轻抚三秒还有小惊喜。' }}</p>
          <p v-if="openWater">点「游泳」后，在空白水面按住滑动来带路。画一个圈，看看团团会回送什么。点「靠岸」就回到原位。</p>
          <p>「说说」用本地规则回应你主动输入的文字，可能猜错。点猜测的心情可以纠正。切换窗口或按 Esc 会收起对话。点「继续聊」才会显示内容。「结束」清空本次对话和草稿。</p>
          <p v-if="!stored" role="alert">当前无法保存，下次打开可能丢失进度。</p>
          <div class="row"><button v-if="!native" class="chip" @click="recenter();close()">回到中央</button><button class="done" @click="saveName();close()">完成</button></div>
        </template>
      </section>
    </dialog>
  </main>
  </Teleport>
</template>
