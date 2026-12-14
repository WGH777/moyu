<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from "vue";
import { createLayeredMotion, type Reaction } from "./layeredMotion";
import bodyBase from "../../assets/experiments/tuantuan-fin/body-base.png";
import leftFin from "../../assets/experiments/tuantuan-fin/left-pectoral-fin.png";
import rightFin from "../../assets/experiments/tuantuan-idle/right-pectoral-fin.png";
import tailFan from "../../assets/experiments/tuantuan-idle/tail-fan.png";

type Part = {
  id: "body" | "left-fin" | "right-fin" | "tail";
  src: string;
  sourceWidth: number;
  sourceHeight: number;
  x: number;
  y: number;
  scale: number;
  z: number;
  pivot: [number, number];
  baseRotation: number;
  seconds: number;
  degrees: number;
};

// P1-05D-01: provisional assembly on a 280 x 280 CSS design canvas.
// Every position, scale, layer order and pivot below is UNVERIFIED artwork fitting.
// These concept parts do not reproduce the official painting pixel for pixel.
// No reference overlay or joint mask is used; root seams remain visible for review.
const parts: Part[] = [
  { id: "tail", src: tailFan, sourceWidth: 321, sourceHeight: 430, x: 154, y: 55, scale: 0.32, z: 1, pivot: [20, 50], baseRotation: 0, seconds: 5.7, degrees: 3 },
  { id: "body", src: bodyBase, sourceWidth: 454, sourceHeight: 374, x: 46, y: 66, scale: 0.36, z: 2, pivot: [50, 55], baseRotation: 0, seconds: 4.8, degrees: 0 },
  { id: "left-fin", src: leftFin, sourceWidth: 138, sourceHeight: 100, x: 29, y: 166, scale: 0.36, z: 3, pivot: [90, 14], baseRotation: 0, seconds: 2.6, degrees: 4 },
  { id: "right-fin", src: rightFin, sourceWidth: 144, sourceHeight: 98, x: 160, y: 173, scale: 0.36, z: 4, pivot: [10, 14], baseRotation: 0, seconds: 3.2, degrees: -4 },
];

function partStyle(part: Part): CSSProperties {
  return {
    left: `${part.x / 280 * 100}%`,
    top: `${part.y / 280 * 100}%`,
    width: `${part.sourceWidth * part.scale / 280 * 100}%`,
    height: `${part.sourceHeight * part.scale / 280 * 100}%`,
    zIndex: part.z,
    transform: `rotate(${part.baseRotation}deg)`,
    transformOrigin: `${part.pivot[0]}% ${part.pivot[1]}%`,
    "--part-origin": `${part.pivot[0]}% ${part.pivot[1]}%`,
    "--cycle": `${part.seconds}s`,
    "--swing": `${part.degrees}deg`,
  };
}

const stage = ref<HTMLElement>();
const playing = ref(true);
const assembly = ref(false);
const reduced = ref(false);
const hidden = ref(document.hidden);
const running = computed(() => playing.value && !assembly.value && !reduced.value && !hidden.value);
const mood = ref<Reaction>("relaxed");
const labels = { relaxed: "放松", curious: "好奇", content: "享受抚摸", surprised: "吓了一跳" };
let motion = createLayeredMotion();
let frame = 0;
let lastFrame = 0;
let demo: { fast: boolean; start: number } | undefined;
let media: MediaQueryList | undefined;
let mask: ImageData | undefined;
const body = parts.find(p => p.id === "body")!;

function loadMask(event: Event) {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch (error) {
    console.error("分层实验无法读取鱼身透明度", error);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function schedule() {
  if (!frame && running.value) frame = requestAnimationFrame(tick);
}

function tick(now: number) {
  frame = 0;
  const el = stage.value;
  if (!running.value || !el) return;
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
  const set = (key: string, value: number, unit = "deg") =>
    el.style.setProperty("--" + key, value.toFixed(3) + unit);
  set("left", pose.left);
  set("right", pose.right);
  set("tail", pose.tail);
  set("look-x", pose.lookX, "px");
  set("look-y", pose.lookY, "px");
  set("lid", pose.lids, "");
  lastFrame = now;
  if (!pose.settled || demo) schedule();
  else lastFrame = 0;
}

function leave() {
  if (demo) return;
  motion.leave();
  if (mood.value !== "relaxed") schedule();
}

function release() {
  demo = undefined;
  motion.release();
  if (mood.value !== "relaxed") schedule();
}

function move(event: PointerEvent) {
  if (!running.value || !stage.value || !mask) return;
  if (event.buttons || event.pointerType !== "mouse") return release();
  const box = stage.value.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const x = (event.clientX - box.left) * 280 / box.width;
  const y = (event.clientY - box.top) * 280 / box.height;
  const col = Math.floor((x - body.x) / body.scale);
  const row = Math.floor((y - body.y) / body.scale);
  // Use the resting silhouette so idle breathing cannot generate artificial strokes.
  if (col < 0 || row < 0 || col >= mask.width || row >= mask.height
    || mask.data[4 * (row * mask.width + col) + 3] < 64) return leave();
  if (demo) release();
  motion.move(x, y, event.timeStamp);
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
  cancelAnimationFrame(frame);
  frame = lastFrame = 0;
  demo = undefined;
  motion.release();
}

function syncVisibility() { hidden.value = document.hidden; }
function syncPreference() { reduced.value = media?.matches ?? false; }

watch(running, value => { if (value) schedule(); else stop(); });
watch([reduced, assembly, hidden], () => {
  motion = createLayeredMotion();
  mood.value = "relaxed";
  stage.value?.removeAttribute("style");
});

onMounted(() => {
  media = window.matchMedia("(prefers-reduced-motion: reduce)");
  syncPreference();
  media.addEventListener("change", syncPreference);
  document.addEventListener("visibilitychange", syncVisibility);
  window.addEventListener("blur", release);
});

onBeforeUnmount(() => {
  stop();
  media?.removeEventListener("change", syncPreference);
  document.removeEventListener("visibilitychange", syncVisibility);
  window.removeEventListener("blur", release);
});
</script>

<template>
  <div class="idle-preview" :class="{ assembly }" :style="{ '--idle-play-state': running ? 'running' : 'paused' }">
    <div ref="stage" class="idle-stage" role="img" aria-label="分层团团实验，装配待验收"
      @pointermove="move" @pointerleave="leave" @pointerdown="release" @pointercancel="release">
      <div v-for="part in parts" :key="part.id" class="part" :class="part.id" :style="partStyle(part)">
        <div class="response">
          <img class="motion" :src="part.src" alt="" :draggable="false" @load="part.id === 'body' && loadMask($event)" />
        </div>
      </div>
      <div v-if="!assembly" class="face" aria-hidden="true">
        <span class="eye far"></span>
        <span class="eye near"></span>
        <span class="mouth"></span>
      </div>
    </div>
    <div class="controls" data-no-window-drag>
      <span>{{ assembly ? "静态装配" : reduced ? "已减少动态" : !playing ? "已暂停" : labels[mood] }} · 分层实验，配准待验收</span>
      <div>
        <button type="button" :disabled="!running" @click="preview(false)">试轻抚</button>
        <button type="button" :disabled="!running" @click="preview(true)">试快扫</button>
        <button type="button" :disabled="reduced || assembly" :aria-pressed="playing" @click="playing = !playing">
          {{ playing ? "暂停" : "继续" }}
        </button>
        <button type="button" :aria-pressed="assembly" @click="assembly = !assembly">
          {{ assembly ? "返回互动" : "静态装配" }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.idle-preview, .response {
  position: relative;
  width: 100%;
  height: 100%;
}

.idle-stage { position: absolute; inset: 0; }
.part, .face { position: absolute; pointer-events: none; }
.response { transform-origin: var(--part-origin); }
.left-fin .response { transform: rotate(var(--left, 0deg)); }
.right-fin .response { transform: rotate(var(--right, 0deg)); }
.tail .response { transform: rotate(var(--tail, 0deg)); }

.motion {
  display: block;
  width: 100%;
  height: 100%;
  user-select: none;
  transform-origin: var(--part-origin);
  animation: idle-sway var(--cycle) ease-in-out infinite;
  animation-play-state: var(--idle-play-state);
}

.body .motion { animation-name: idle-breathe; }
.assembly .motion { animation: none; }

/* Sample only the face features from the existing 1311 × 1128 artwork.
   Keep skin edges soft, without editing or exporting a second copy of the asset. */
.face { inset: 0; z-index: 5; }
.face span {
  position: absolute;
  background-image: url("../../assets/fish/tuantuan-cropped.png");
  background-repeat: no-repeat;
  mask-image: radial-gradient(ellipse closest-side, black 72%, transparent 100%);
}
.eye { transform: translate(var(--look-x, 0px), var(--look-y, 0px)) scaleY(var(--lid, 1)); }
.far {
  left: 25%; top: 39%; width: 14.3%; height: 17.9%;
  background-size: 595.91% 402.86%; background-position: 11% 51.3%;
}
.near {
  left: 42%; top: 41%; width: 19.3%; height: 18.6%;
  background-size: 437% 376%; background-position: 42.5% 62.6%;
}
.mouth {
  left: 35.2%; top: 51%; width: 9%; height: 9.5%;
  background-size: 936.43% 752%; background-position: 24.8% 64.8%;
}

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
  margin: 4px 2px 0;
  color: inherit;
  font: inherit;
  border: 1px solid #84634b;
  cursor: pointer;
}
.controls button:disabled { opacity: 0.65; cursor: default; }
.controls button:hover:enabled { background: #ffe4bb; }
@media (prefers-reduced-motion: reduce) {
  .motion { animation: none; }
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
