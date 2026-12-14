<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useWindowDrag } from "./composables/useWindowDrag";
import Fish from "./components/experiments/TuantuanIdlePreview.vue";
import Lagoon from "./pet/Lagoon.vue";
import Glyph from "./pet/Glyph.vue";
import { cleanName, constrain, expressions, faces, type Expression } from "./pet/life";
import { gesture, isTap, type Gesture } from "./pet/interaction";
import { useCompanion } from "./pet/useCompanion";
import { useFloatingWindow } from "./pet/useFloatingWindow";
import "./pet/shore.css";

const native = isTauri();
const { available, popup, current, enter, leave } = useFloatingWindow(!native,
  () => { cancel(); close(); }, () => say("浏览器暂时无法打开小窗"));
const { profile, stored, bond, face, resting, asleep, paused, gain, meal, speech, reaction, reduced,
  quiet, touch, say, express, reward, chime, stroke, toggleSound } = useCompanion(current);
const { onPointerDown, cancelWindowDrag } = useWindowDrag(tapFish, () => {
  if (!paused.value) say("拖动未成功，请松开鼠标后再试一次");
});
const water = ref<HTMLElement>();
const swimmer = ref<HTMLElement>();
const fish = ref<InstanceType<typeof Fish>>();
const dialog = ref<HTMLDialogElement>();
const pinned = ref(false);
const editing = ref("");
const mini = ref(native);
const playing = ref(false);
const score = ref(0);
const spot = ref({ x: 0, y: 0 });
const bubble = ref({ x: 25, y: 25 });
const menu = ref<"settings" | "faces" | "">("");
const dragging = ref(false);
const maskError = ref(false);
const shells = ["晨光", "晚霞", "月夜"];
const coats = ["金橘", "樱桃", "蓝莓"];
const petMotion = computed(() => [face.value, "coat" + profile.coat, { dragging: dragging.value }]);
const message = computed(() => paused.value ? "已暂停" : playing.value ? "戳破泡泡  " + score.value + " / 5" : speech.value);
let start: { mode: Gesture; id: number; x: number; y: number; left: number; top: number; at: number } | undefined;
let tapIndex = 0;
let observer: ResizeObserver | undefined;
let motionQuery: MediaQueryList;
let hold = false;

function place(x = 0, y = 0) {
  if (!water.value || !swimmer.value) return;
  const space = water.value;
  const pet = swimmer.value;
  spot.value = {
    x: constrain(x, space.clientWidth, pet.offsetWidth + 36),
    y: constrain(y, space.clientHeight, pet.offsetHeight + (mini.value ? 8 : 32) + space.clientHeight * .12),
  };
}
function recenter() { place(); }
function press(e: PointerEvent) {
  if (start || paused.value || !e.isPrimary || e.button !== 0 || !fish.value?.hit(e)) return;
  touch();
  if (native && e.pointerType === "mouse") {
    // Native mouse gestures have one owner, even when the OS consumes pointerup.
    onPointerDown(e);
    return;
  }
  cancelWindowDrag();
  start = { mode:"pending", id:e.pointerId, x:e.clientX, y:e.clientY, left:spot.value.x, top:spot.value.y, at:e.timeStamp };
  // Keep touch events on the artwork so its stroke handler still receives them.
  try { (e.target as Element).setPointerCapture(e.pointerId); }
  catch { cancel(); }
}
function move(e: PointerEvent) {
  if (e.pointerType === "mouse" && !e.buttons && !start) return;
  if (!start || start.id !== e.pointerId) { e.stopPropagation(); return; }
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  const prior = start.mode;
  start.mode = gesture(prior, e.pointerType === "mouse", Math.hypot(dx, dy), e.timeStamp - start.at);
  if (start.mode === "stroke") {
    if (prior === "pending") fish.value?.beginStroke(start.x, start.y, start.at);
    return;
  }
  e.stopPropagation();
  if (start.mode !== "drag") return;
  dragging.value = true;
  fish.value?.release();
  place(start.left + dx, start.top + dy);
}
function cancel() {
  start = undefined;
  dragging.value = false;
  cancelWindowDrag();
}
function endGesture(e: PointerEvent) {
  if (start?.id !== e.pointerId) return;
  fish.value?.release();
  cancel();
}
function lift(e: PointerEvent) {
  if (!start || start.id !== e.pointerId) return;
  fish.value?.release();
  const tap = isTap(start.mode, e.pointerType === "mouse",
    Math.hypot(e.clientX - start.x, e.clientY - start.y), e.timeStamp - start.at);
  cancel();
  if (tap) tapFish();
}
function tapFish() {
  if (paused.value || menu.value) return;
  const taps: Expression[] = ["wink", "shy", "kiss", "smug", "puzzled", "joy"];
  express(taps[tapIndex++ % taps.length]);
  reward("pet");
}
function cuddle() {
  say("再摸一会儿嘛～", "snug", 1750);
  fish.value?.preview(false);
  reward("pet");
  chime(530);
}
function feed() {
  const { wait, earned } = reward("meal");
  if (wait) { say("我吃饱啦，" + wait + " 秒后再喂吧", "smug"); return; }
  if (bond.value.progress >= earned) say("咔嚓！小鱼粮真香～", "star");
  chime(760);
}
function nap() {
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
function pause() {
  paused.value = !paused.value;
  cancel();
}
async function open(which: "faces" | "settings") {
  if (which === "faces" && playing.value) play();
  cancel();
  fish.value?.release();
  editing.value = profile.name;
  menu.value = which;
  await nextTick();
  dialog.value?.showModal();
}
function close() { dialog.value?.close(); menu.value = ""; }
function select(pose: Expression) {
  close();
  if (pose === "sleep") { say(""); resting.value = true; }
  else express(pose);
}
function saveName() {
  profile.name = cleanName(editing.value);
  editing.value = profile.name;
}
function key(e: KeyboardEvent) {
  if (menu.value || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Escape") {
    if (playing.value && !paused.value) play();
    else if (popup.value) leave();
  }
  if (e.code === "Space" && e.target === current.value.document.body) { e.preventDefault(); pause(); }
}
async function pin() {
  if (!native || hold) return;
  hold = true;
  try {
    const win = getCurrentWindow();
    await win.setAlwaysOnTop(!pinned.value);
    pinned.value = !pinned.value;
  } catch { say("置顶未成功，请查看窗口权限"); }
  finally { hold = false; }
}
async function quit() {
  if (!native) return;
  try { await getCurrentWindow().close(); }
  catch { say("关闭失败，可按 Alt + F4 退出"); }
}
function updateLayout() {
  if (!native) mini.value = motionQuery.matches;
  recenter();
}
watch(() => profile.size, () => nextTick(recenter));
function setupScreen() {
  motionQuery = current.value.matchMedia("(max-width: 480px) and (max-height: 510px)");
  updateLayout();
  motionQuery.addEventListener("change", updateLayout);
  current.value.addEventListener("keydown", key);
  current.value.addEventListener("blur", cancel);
  void nextTick(recenter);
}
function detach(target: Window) {
  motionQuery?.removeEventListener("change", updateLayout);
  target.removeEventListener("keydown", key);
  target.removeEventListener("blur", cancel);
}
watch(current, (_, previous) => { detach(previous); setupScreen(); }, {flush:"post"});
onMounted(() => {
  setupScreen();
  observer = new ResizeObserver(recenter);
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
  <main :class="['bay', 'theme'+profile.theme, { mini, native, paused, quiet, playing, resting:asleep }]">
    <Lagoon v-if="!native" />
    <header class="top">
      <button type="button" class="identity" aria-label="查看亲密度与设置" @click="open('settings')">
        <span class="badge"><Glyph icon="fish"/></span>
        <span class="nameplate">
          <span class="name"><span>{{ profile.name }}</span> <small>Lv.{{ bond.level }}</small></span>
          <span class="meter"><Glyph icon="heart"/><span class="track"><i :style="{width:bond.progress*5+'%'}"></i></span><span>{{ bond.progress }}/20</span></span>
        </span>
      </button>
      <div class="tools">
        <button v-if="available" :title="popup?'带回海湾':'桌面小窗'" :aria-label="popup?'带回海湾':'桌面小窗'" @click="popup ? leave() : enter()"><Glyph :icon="popup?'back':'float'"/></button>
        <button v-if="native" :class="{ active:pinned }" aria-label="窗口置顶" :aria-pressed="pinned" @click="pin"><Glyph icon="pin"/></button>
        <button :aria-label="profile.sound?'关闭音效':'开启音效'" :title="profile.sound?'关闭音效':'开启音效'" @click="toggleSound"><Glyph :icon="profile.sound?'sound':'mute'"/></button>
        <button :aria-label="paused?'继续':'暂停'" :title="paused?'继续':'暂停'" @click="pause"><Glyph :icon="paused?'resume':'pause'"/></button>
        <button aria-label="设置" title="设置" @click="open('settings')"><Glyph icon="settings"/></button>
        <button v-if="native" aria-label="退出摸鱼" @click="quit"><Glyph icon="close"/></button>
      </div>
    </header>
    <div ref="water" class="water" @pointermove.self="fish?.notice($event)" :style="{ '--size':profile.size, '--x':spot.x+'px', '--y':spot.y+'px' }">
      <div ref="swimmer" class="swimmer" :class="petMotion"
        @pointerdown="press" @pointermove.capture="move" @pointercancel="endGesture" @pointerup="lift" @lostpointercapture="endGesture">
        <div class="drift">
          <Fish ref="fish" :screen="popup" companion :name="profile.name" :face="face" :quiet="quiet" :frozen="paused" :eating="meal"
            @reaction="reaction = $event" @stroke="stroke" @touch="touch" @unavailable="maskError=true">
            <div v-if="meal" class="crumbs" aria-hidden="true"><i></i><i></i><i></i></div>
          </Fish>
        </div>
        <span v-if="gain" class="reward"><Glyph icon="heart"/>+{{ gain }}</span>
        <span v-if="face==='kiss'" class="kiss-heart"><Glyph icon="heart" /></span>
        <span v-if="asleep" class="snore" aria-hidden="true">z Z</span>
      </div>
      <span v-if="message" class="words" :class="{ moving:!playing && !mini }" role="status">{{ message }}</span>
      <button v-if="playing" :disabled="paused" class="bubble" :style="{ left:bubble.x+'%', top:bubble.y+'%' }" aria-label="戳泡泡" @click="pop"></button>
    </div>
    <footer>
      <nav class="dock" aria-label="互动">
        <button :disabled="paused || playing" @click="cuddle"><Glyph icon="hand"/>摸摸</button>
        <button :disabled="paused || playing" @click="feed"><Glyph icon="food"/>喂食</button>
        <button :disabled="paused" :class="{active:playing}" @click="play"><Glyph icon="play"/>{{ playing ? "结束" : "泡泡" }}</button>
        <button :disabled="paused || playing" @click="nap"><Glyph :icon="asleep?'wake':'sleep'"/>{{ asleep ? "唤醒" : "小憩" }}</button>
        <button :disabled="paused" @click="open('faces')"><Glyph icon="faces"/>表情</button>
      </nav>
      <p class="hint" v-if="!mini">{{ maskError ? "暂时无法识别鱼身，请使用上方按钮" : playing ? "点亮水里的五颗大泡泡" : "轻划鱼身来抚摸" }}<template v-if="!maskError && !playing"> · <span class="mouse-help">按住拖动换位置</span><span class="touch-help">长按半秒再拖动</span></template></p>
    </footer>
    <dialog ref="dialog" @close="menu=''" @click.self="close" aria-labelledby="panel-title">
      <section>
        <div class="row heading"><h2 id="panel-title">{{ menu==='faces'?'表情图鉴':'陪伴设置' }}</h2><button class="cross" aria-label="关闭面板" @click="close"><Glyph icon="close"/></button></div>
        <template v-if="menu==='faces'">
          <p>选一个表情，看看{{ profile.name }}的反应。</p>
          <div class="faces">
            <button v-for="pose in expressions" :key="pose" @click="select(pose)">{{ faces[pose] }}</button>
          </div>
        </template>
        <template v-else-if="menu==='settings'">
          <form class="row" @submit.prevent="saveName">
            <label for="nickname">昵称</label>
            <input v-model="editing" id="nickname" maxlength="16" autocomplete="off" @change="saveName"><button class="chip" type="submit">保存</button>
          </form>
          <p>亲密度 Lv.{{ bond.level }} · 再攒 {{ 20-bond.progress }} 颗心升级 · 已喂食 {{ profile.meals }} 次</p>
          <div class="row" v-if="!native"><b>海湾</b><button class="chip" v-for="(item,i) in shells" :key="item" :aria-pressed="profile.theme===i" @click="profile.theme=i">{{ item }}</button></div>
          <div class="row"><b>鱼色</b><button class="chip" v-for="(item,i) in coats" :key="item" :aria-pressed="profile.coat===i" @click="profile.coat=i">{{ item }}</button></div>
          <div class="row"><b>大小</b><button class="chip" v-for="(item,i) in [0.8,1,1.12]" :key="item" :aria-pressed="profile.size===item" @click="profile.size=item">{{ ['小','中','大'][i] }}</button></div>
          <div class="row"><b>减少动态</b><button class="chip" :disabled="reduced" :aria-pressed="quiet" @click="profile.quiet=!profile.quiet">{{ reduced?'跟随系统':quiet?'已开启':'已关闭' }}</button></div>
          <p>{{ native ? '鼠标轻扫抚摸，按住鱼身拖动窗口。图钉可切换置顶。' : '鼠标移过或手指轻划来抚摸。按住鱼身拖动，手机上请先长按半秒。' }}每分钟可喂食一次。</p>
          <p v-if="!stored" role="alert">当前无法保存，下次打开可能丢失进度。</p>
          <div class="row"><button v-if="!native" class="chip" @click="recenter();close()">回到中央</button><button class="done" @click="saveName();close()">完成</button></div>
        </template>
      </section>
    </dialog>
  </main>
  </Teleport>
</template>
