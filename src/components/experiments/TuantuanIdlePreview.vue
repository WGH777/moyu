<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from "vue";
import { createLayeredMotion, type Reaction } from "./layeredMotion";
import original from "../../assets/fish/tuantuan-cropped.png";

import FaceLayer from "../../pet/FaceLayer.vue";
import { blinkAt, frameMs, inside, type Face } from "../../pet/life";

const props = withDefaults(defineProps<{
  screen?: Window; companion?: boolean; face?: Face; quiet?: boolean; frozen?: boolean; name?: string;
}>(), { face: "normal", name: "团团" });
const emit = defineEmits<{ reaction: [mood: Reaction]; stroke: []; touch: []; unavailable: [] }>();
const sleeping = computed(() => props.face === "sleep");
const visibleFace = computed(() => {
  if (props.face !== "normal") return props.face;
  if (mood.value === "surprised") return "startled";
  return "normal";
});

// All clip paths, anchors and the comparison image share the original artwork's
// coordinate system. Only the fin roots overlap, so they stay covered when turning.
const id = useId();
const clip = (name: string) => `url(#${id}-${name})`;
const artwork = ref<HTMLElement>();
const reference = ref(false);
const fins = [
  { name: "tail", pivot: "962px 720px", cycle: "4.6s", swing: "2.4deg",
    path: "M1014 407 L1078 240 H1311 V1128 H918 L886 977 L872 928 L836 891 L909 545 Z" },
  { name: "dorsal", pivot: "824px 407px", cycle: "5.2s", swing: "1.4deg",
    path: "M546 0 H1052 L1043 422 Q1037 584 920 603 L497 319 Z" },
  { name: "left", pivot: "204px 850px", cycle: "2.6s", swing: "4deg",
    path: "M0 694 L135 703 Q166 786 235 828 L224 935 L177 984 L154 1011 H0 Z" },
  { name: "right", pivot: "645px 935px", cycle: "3.2s", swing: "-4deg",
    path: "M606 913 C735 861 839 840 899 949 L897 1128 H641 L622 1056 Q596 986 606 913 Z" },
];
const torso = "M0 0 H558 L581 275 C752 286 892 421 947 564 C1027 649 963 719 932 824 Q917 888 876 930 Q814 839 658 909 L618 921 Q614 1005 642 1057 L633 1128 H174 L175 973 Q229 931 222 849 Q118 796 97 710 H0 Z";

const stage = ref<HTMLElement>();
const playing = ref(true);
const assembly = ref(false);
const reduced = ref(false);
let host: Window = window;
const hidden = ref(document.hidden);
const running = computed(() => playing.value && !assembly.value && !reference.value && !reduced.value && !props.quiet && !props.frozen && !hidden.value);
const mood = ref<Reaction>("relaxed");
const labels = { relaxed: "放松", curious: "好奇", content: "享受抚摸", surprised: "吓了一跳" };
let motion = createLayeredMotion();
let frame = 0;
let lastFrame = 0;
let nextFrame = 0;
let lastReward = -Infinity;
let blinkStart = -Infinity;
let blinkTimer = 0;
let lastGaze = -Infinity;
let quietSample: { x: number; y: number; at: number } | undefined;
let demo: { fast: boolean; start: number } | undefined;
let media: MediaQueryList | undefined;
let mask: ImageData | undefined;
const maskWidth = 328;
const maskHeight = 282;

function loadMask(event: Event) {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  const canvas = document.createElement("canvas");
  canvas.width = maskWidth;
  canvas.height = maskHeight;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return emit("unavailable");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch (error) {
    emit("unavailable");
    console.error("无法读取鱼身透明度", error);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function schedule() {
  if (!frame && running.value) frame = host.requestAnimationFrame(() => tick(performance.now()));
}

function planBlink() {
  host.clearTimeout(blinkTimer);
  if (!props.companion || !running.value || sleeping.value) return;
  blinkTimer = host.setTimeout(() => {
    blinkStart = performance.now();
    schedule();
    planBlink();
  }, 2800 + Math.random() * 3700);
}

function tick(now: number) {
  frame = 0;
  const el = stage.value;
  if (!running.value || !el) return;
  if (lastFrame && now < nextFrame - 1) return schedule();
  nextFrame = !lastFrame || now - nextFrame > frameMs ? now + frameMs : nextFrame + frameMs;
  if (now - lastGaze > 1800 && !demo) motion.leave();
  if (demo) {
    const elapsed = Math.max(0, now - demo.start);
    if (demo.fast && elapsed < 420) {
      // End the sweep at a fixed sample time, even when rendering is delayed.
      const t = Math.min(elapsed, 90);
      motion.move(74 + t * 1.25, 132, demo.start + t);
    } else if (!demo.fast && elapsed < 2000) motion.move(128 - 48 * Math.cos(elapsed / 260), 132, now);
    else {
      demo = undefined;
      motion.release();
    }
  }
  const pose = motion.step(now, lastFrame ? now - lastFrame : 16);
  mood.value = pose.mood;
  if (!demo && pose.mood === "content" && now - lastReward > 5100) {
    lastReward = now;
    emit("stroke");
  }
  const blink = blinkAt(now - blinkStart);
  const set = (key: string, value: number, unit = "deg") =>
    el.style.setProperty("--" + key, value.toFixed(3) + unit);
  set("left", pose.left * 0.72);
  set("right", pose.right * 0.65);
  set("tail", pose.tail * 0.55);
  set("dorsal", -pose.tail * 0.2);
  set("look-x", pose.lookX * 3.5, "px");
  set("look-y", pose.lookY * 3.5, "px");
  set("lid", pose.lids, "");
  set("blink", blink, "");
  set("lash", blink < .19 ? 1 : 0, "");
  set("lean", pose.turn * 4);
  set("lift", pose.energy * -18, "px");
  lastFrame = now;
  if (!pose.settled || demo || now - blinkStart < 245) schedule();
  else lastFrame = 0;
}

function leave() {
  quietSample = undefined;
  if (demo) return;
  motion.leave();
  if (mood.value !== "relaxed") schedule();
}

function release() {
  quietSample = undefined;
  demo = undefined;
  motion.release();
  if (mood.value !== "relaxed") schedule();
}

function hit(event: PointerEvent) {
  if (!artwork.value || !mask) return;
  const box = artwork.value.getBoundingClientRect();
  const u = (event.clientX - box.left) / box.width;
  const v = (event.clientY - box.top) / box.height;
  if (inside(mask, u, v)) return { u, v };
}
defineExpose({ hit, preview, release });

function move(event: PointerEvent) {
  if (!artwork.value || !mask || props.frozen || hidden.value || assembly.value || reference.value || !playing.value) return;
  const touch = event.pointerType === "touch" && event.isPrimary;
  if (!touch && (event.buttons || event.pointerType !== "mouse")) return release();
  const point = hit(event);
  if (!point) return leave();
  const { u, v } = point;
  lastGaze = performance.now();
  emit("touch");
  if (!running.value) {
    const sample = quietSample;
    quietSample = { x:event.clientX, y:event.clientY, at:lastGaze };
    if (sample && lastGaze - sample.at < 220 && lastGaze - lastReward > 5100
      && Math.hypot(event.clientX - sample.x, event.clientY - sample.y) >= 1) {
      emit("stroke");
      lastReward = lastGaze;
    }
    return;
  }
  if (demo) release();
  motion.move(26 + u * 228, 27 + v * 196, event.timeStamp + (host.performance.timeOrigin - performance.timeOrigin));
  schedule();
}

function preview(fast: boolean) {
  if (!running.value) return;
  release();
  const start = performance.now();
  motion.move(fast ? 74 : 80, 132, start);
  demo = { fast, start };
  schedule();
}

function stop() {
  host.cancelAnimationFrame(frame);
  frame = lastFrame = nextFrame = 0;
  host.clearTimeout(blinkTimer);
  blinkStart = -Infinity;
  demo = undefined;
  motion.release();
}

function syncVisibility() { hidden.value = host.document.hidden; }
function listen() {
  host.document.addEventListener("visibilitychange", syncVisibility);
  host.addEventListener("blur", release);
}
function detach() {
  host.document?.removeEventListener("visibilitychange", syncVisibility);
  host.removeEventListener("blur", release);
}
watch(() => props.screen, target => {
  stop();
  detach();
  host = target ?? window;
  listen();
  syncVisibility();
  planBlink();
  schedule();
});
function syncPreference() { reduced.value = media?.matches ?? false; }

watch(mood, value => emit("reaction", value));
watch([running, sleeping], () => {
  if (!running.value) return stop();
  if (sleeping.value) release();
  planBlink();
  schedule();
});
watch([() => props.quiet, () => props.frozen], () => {
  motion = createLayeredMotion();
  stage.value?.removeAttribute("style");
  mood.value = "relaxed";
});
watch([reduced, assembly, reference, hidden], () => {
  motion = createLayeredMotion();
  mood.value = "relaxed";
  stage.value?.removeAttribute("style");
});

onMounted(() => {
  media = window.matchMedia("(prefers-reduced-motion: reduce)");
  syncPreference();
  planBlink();
  media.addEventListener("change", syncPreference);
  listen();
});

onBeforeUnmount(() => {
  stop();
  media?.removeEventListener("change", syncPreference);
  detach();
});
</script>

<template>
  <div class="idle-preview" :class="[{ assembly, reference, companion, sleeping, still: quiet || reduced }, face]" :style="{ '--idle-play-state': running ? 'running' : 'paused' }">
    <div ref="stage" class="idle-stage" role="img" :aria-label="companion ? name : reference ? '团团原画' : '团团分层互动预览'"
      @pointermove="move" @pointerleave="leave" @pointerdown="release" @pointerup="release" @pointercancel="release">
      <div ref="artwork" class="artwork">
        <img :src="original" :class="{ hidden: !reference }" :draggable="false" alt="" @load="loadMask" />
        <svg v-show="!reference" viewBox="0 0 1311 1128" aria-hidden="true">
          <defs>
            <image :id="id + '-art'" :href="original" width="1311" height="1128" />
            <clipPath :id="id + '-torso'"><path :d="torso" /></clipPath>
            <clipPath v-for="fin in fins" :id="id + '-' + fin.name" :key="fin.name">
              <path :d="fin.path" />
            </clipPath>
            <clipPath :id="id + '-far'">
              <path d="M146 631 C138 561 189 484 242 476 C326 462 322 654 246 665 Q174 680 146 631 Z" />
            </clipPath>
            <clipPath :id="id + '-near'">
              <path d="M470 701 C473 601 558 532 628 576 Q697 613 705 728 Q648 806 529 761 Q478 742 470 701 Z" />
            </clipPath>
            <linearGradient :id="id + '-far-skin'" gradientUnits="userSpaceOnUse" x1="0" y1="475" x2="0" y2="669">
              <stop stop-color="#fff0dd" /><stop offset=".7" stop-color="#ffebdb" /><stop offset="1" stop-color="#ffcfb9" />
            </linearGradient>
            <linearGradient :id="id + '-near-skin'" gradientUnits="userSpaceOnUse" x1="0" y1="559" x2="0" y2="778">
              <stop stop-color="#ffe3ce" /><stop offset=".6" stop-color="#ffdecb" /><stop offset="1" stop-color="#ffab99" />
            </linearGradient>
          </defs>
          <g class="lean"><g class="breathing">
            <g v-for="fin in fins" :key="fin.name" :class="['part', fin.name]"
              :style="{ '--pivot': fin.pivot, '--cycle': fin.cycle, '--swing': fin.swing }">
              <g class="sway">
                <use :href="'#' + id + '-art'" :clip-path="clip(fin.name)" />
              </g>
            </g>
            <use :href="'#' + id + '-art'" :clip-path="clip('torso')" />
            <FaceLayer v-if="!assembly" :id="id" :face="visibleFace" />
          </g></g>
        </svg>
      </div>
    </div>
    <div v-if="!companion" class="controls" data-no-window-drag>
      <span>{{ reference ? "正式原画" : assembly ? "静态装配" : reduced ? "已减少动态" : !playing ? "已暂停" : labels[mood] }}</span>
      <div>
        <button type="button" :disabled="!running" @click="preview(false)">试轻抚</button>
        <button type="button" :disabled="!running" @click="preview(true)">试快扫</button>
        <button type="button" :disabled="reduced || assembly || reference" :aria-pressed="playing" @click="playing = !playing">
          {{ playing ? "暂停" : "继续" }}
        </button>
        <button type="button" :disabled="reference" :aria-pressed="assembly" @click="assembly = !assembly">
          {{ assembly ? "返回互动" : "静态装配" }}
        </button>
        <button type="button" :aria-pressed="reference" @click="reference = !reference">
          {{ reference ? "返回分层" : "原画对照" }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.idle-preview { position: relative; width: 100%; height: 100%; }
.idle-stage { position: absolute; inset: 0; }
.artwork {
  position: absolute;
  left: calc(26 / 280 * 100%);
  top: calc(27 / 280 * 100%);
  width: calc(228 / 280 * 100%);
  aspect-ratio: 1311 / 1128;
  touch-action: none;
}
.artwork img, .artwork svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
  pointer-events: none;
}
.artwork svg { overflow: visible; }
.hidden { visibility: hidden; }
.part, .sway { transform-origin: var(--pivot); }
.left { transform: rotate(var(--left, 0deg)); }
.right { transform: rotate(var(--right, 0deg)); }
.tail { transform: rotate(var(--tail, 0deg)); }
.dorsal { transform: rotate(var(--dorsal, 0deg)); }
.sway {
  animation: idle-sway var(--cycle) ease-in-out infinite;
  animation-play-state: var(--idle-play-state);
}
.breathing {
  transform-origin: 540px 625px;
  animation: idle-breathe 4.8s ease-in-out infinite;
  animation-play-state: var(--idle-play-state);
}
.assembly .sway, .assembly .breathing { animation: none; }
.companion .artwork { inset: 0; width: 100%; }
.lean { transform-origin: 540px 625px; transform: translateY(var(--lift,0px)) rotate(var(--lean,0deg)); }
.sleeping .sway { animation-duration: 9s; }
.sleeping .breathing { animation-duration: 7s; }
.still .sway,.still .breathing { animation: none; }

.controls {
  position: absolute;
  inset: auto 0 4px;
  text-align: center;
  color: #633a26;
  font: 11px/1.5 "Microsoft YaHei", sans-serif;
}
.controls span, .controls button {
  display: inline-block;
  padding: 2px 5px;
  border-radius: 5px;
  background: #fff8ed;
}
.controls button {
  margin: 3px 1px 0;
  padding-inline: 4px;
  color: inherit;
  font: inherit;
  border: 1px solid #84634b;
  cursor: pointer;
}
.controls button:disabled { opacity: 0.65; cursor: default; }
.controls button:hover:enabled { background: #ffe4bb; }
@media (prefers-reduced-motion: reduce) {
  .sway, .breathing { animation: none; }
}

@keyframes idle-sway {
  0%, 50%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(var(--swing)); }
  75% { transform: rotate(calc(-1 * var(--swing))); }
}

@keyframes idle-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.008, 1.012); }
}
</style>
