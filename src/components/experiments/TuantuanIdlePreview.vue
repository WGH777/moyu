<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createLayeredMotion, type Reaction } from "./layeredMotion";
import original from "../../assets/fish/tuantuan-cropped.png";

import { needsPaint, original as plain, type Outfit } from "../../pet/outfit";
import { paintTile, parts, tail, type Part } from "../../pet/artwork";
import { paintCoat } from "../../pet/coats";
import { artworkPoint, createCuddle } from "../../pet/interaction";
import { contactAt, practicePoint, type Area, type Contact } from "../../pet/touchAreas";
import { createTickle } from "../../pet/rhythm";
import { dorsalProjection, project, swimJoints, tailProjection, unproject, type SwimPose, type PartTransform } from "../../pet/swimming";
import { createTailCopy, flexibleFin, finMargin } from "../../pet/finMotion";
import { calmDelayMs, createDrawClock, createPerformance, desktopIdle, gazeHoldMs, joints, type ActingFace } from "../../pet/choreography";
import FaceLayer from "../../pet/FaceLayer.vue";
import { drawStoryProp } from "../../pet/storyProp";
import { createNaturalBlink } from "../../pet/closedFace";
import { inside, isStory } from "../../pet/life";
import { isSignal } from "../../pet/signals";

const props = withDefaults(defineProps<{
  outfit?: Outfit;
  fitting?: boolean;
  practice?: boolean;
  desktop?: boolean;
  navigate?: (ms: number) => SwimPose | undefined;
  screen?: Window; companion?: boolean; face?: ActingFace; quiet?: boolean; frozen?: boolean; eating?: boolean; name?: string;
}>(), { outfit:() => plain, face: "normal", name: "团团" });
const emit = defineEmits<{
  reaction: [mood: Reaction]; stroke: []; touch: [sweeping:boolean,area?:Area]; approach: [near: boolean];
  delight: []; tickle: []; unavailable: []; assembled: [outfit:Outfit]; feeling:[area?:Area];
}>();
const sleeping = computed(() => props.face === "sleep");
const visibleFace = computed(() => {
  if (props.face !== "normal") return props.face;
  if (mood.value === "surprised") return "startled";
  if (mood.value === "content") return "snug";
  return "normal";
});

// All clip paths, anchors and the comparison image share the original artwork's
// coordinate system. Only the fin roots overlap, so they stay covered when turning.
const body = ref<HTMLElement>();
const secondTail = ref<HTMLCanvasElement>();
const tailCopy = createTailCopy();
let secondTransform: PartTransform | undefined;
const bellLight = ref<SVGSVGElement>();
const bellTouched = ref(false);
const propTile = ref<HTMLCanvasElement>();
const faceLayer = ref<InstanceType<typeof FaceLayer>>();
const ready = ref(false);
const artwork = ref<HTMLElement>();
const rightEdge = ref<HTMLElement>();
const reference = ref(false);
// Most touches land on the face or torso. Test front to back so those
// events need no per-fin inverse transforms.
const hitParts = [...parts].reverse();
const contact = createCuddle();
const tickle = createTickle();
const paths = new Map(parts.map(p => [p.name, new Path2D(p.path)]));
const transforms = new Map<Part["name"], PartTransform>();
let trunk: PartTransform | undefined;
const tiles = new Map<Part["name"], HTMLCanvasElement>();
const fins = new Map<Part["name"], ReturnType<typeof flexibleFin>>();
function position(part: Part) {
  const [x,top,w,height] = part.box;
  const y = top - finMargin[part.name];
  const h = height + 2 * finMargin[part.name];
  return {
    left: x / 1311 * 100 + "%", top: y / 1128 * 100 + "%",
    width: w / 1311 * 100 + "%", height: h / 1128 * 100 + "%",
    transformOrigin: (part.pivot[0] - x) / w * 100 + "% " + (part.pivot[1] - y) / h * 100 + "%",
  };
}

// The native pet is at most ~249 CSS px across. Choose a backing store
// wider than the displayed pet and retain full detail on the Web.
let medium: MediaQueryList | undefined, dense: MediaQueryList | undefined;
let requestedScale = 1, bitmapScale = 1;
function selectDetail() {
  requestedScale = dense?.matches ? 1 : medium?.matches ? .5 : 1/3;
}

// Only the dressing room holds one undressed palette while picking details.
// Ordinary idle, swimming and signal previews release it after assembly.
let palette:{coat:number; canvas:HTMLCanvasElement} | undefined;
function releasePalette() {
  if (!palette) return;
  palette.canvas.width = palette.canvas.height = 0;
  palette = undefined;
}
function assemble(img: HTMLImageElement, previous?:Outfit) {
  if (palette?.coat !== props.outfit.coat) releasePalette();
  const painted = palette?.canvas ?? paintCoat(img,props.outfit.coat);
  if (props.fitting && painted instanceof HTMLCanvasElement) {
    palette = {coat:props.outfit.coat, canvas:painted};
  }
  const resized = bitmapScale !== requestedScale;
  bitmapScale = requestedScale;
  for (const part of parts) {
    if (!resized && previous && !needsPaint(part.name,previous,props.outfit)) continue;
    const [x, , width, cropHeight] = part.box;
    const margin = finMargin[part.name];
    const height = cropHeight + 2 * margin;
    const tile = tiles.get(part.name);
    if (!tile) throw new Error("缺少鱼鳍画布");
    const ctx = paintTile(tile, part, painted, props.outfit, bitmapScale, paths.get(part.name)!);
    if (part.name === "tail" && secondTransform && secondTail.value) tailCopy.paint(secondTail.value, ctx.canvas, true);
    if (margin) fins.set(part.name, flexibleFin(ctx, part.pivot[0] - x, part.name === "left" ? -1 : 1,
      margin, {width,height}, fins.get(part.name)?.trail));
  }
  if (!palette && painted instanceof HTMLCanvasElement) painted.width = painted.height = 0;
  if (!ready.value) {
    if (!faceLayer.value) throw new Error("无法装配面部");
    faceLayer.value.init(img);
    ready.value = true;
    syncPlayback();
  }
  if (props.outfit.coat && painted === img) emit("unavailable");
  else emit("assembled", props.outfit);
}

const playing = ref(true);
const assembly = ref(false);
const reduced = ref(false);
let host: Window = props.screen ?? window;
const hidden = ref(host.document.hidden);
const running = computed(() => playing.value && !assembly.value && !reference.value && !reduced.value && !props.quiet && !props.frozen && !hidden.value);
const mood = ref<Reaction>("relaxed");
const labels = { relaxed: "放松", curious: "好奇", content: "享受抚摸", surprised: "吓了一跳" };
let motion = createLayeredMotion();
let frame = 0;
const drawClock = createDrawClock();
let settledSleep = false;
let performanceTrack = createPerformance();
let calmTime = 0;
let lastReward = -Infinity;
const naturalBlink = createNaturalBlink();
let blinkTimer = 0;
let lastGaze = -Infinity;
let quietSample: { x: number; y: number; at: number } | undefined;
let demo: { fast: boolean; start: number; area?:Area } | undefined;
const guidePoint = ref<HTMLElement>();
let feeling:Area|undefined;
function report(area?:Area) {
  if (feeling===area) return;
  feeling=area;
  emit("feeling",area);
}

function rehearse(area:Area, elapsed:number, now:number) {
  const point=practicePoint(area,elapsed);
  const {x,y,part}=point;
  motion.move(26+x*228/1311,27+y*196/1128,now,contactAt(part,x,y));
  return point;
}

function showGuide(sample:ReturnType<typeof practicePoint>) {
  if (!guidePoint.value) return;
  // Reverse the hit test. The parent already carries the trunk transform.
  const {part,x,y}=sample;
  const joint=transforms.get(part);
  let point={x,y};
  if (joint) {
    const layer=parts.find(p=>p.name===part)!;
    point.y+=fins.get(part)?.offsetAt(x-layer.box[0]) ?? 0;
    point=project(point,layer.pivot,joint);
  }
  guidePoint.value.style.display="block";
  guidePoint.value.style.left=point.x/1311*100+"%";
  guidePoint.value.style.top=point.y/1128*100+"%";
}
let media: MediaQueryList | undefined;
let mask: ImageData | undefined;
const maskWidth = 328;
const maskHeight = 282;

function loadMask(img: HTMLImageElement | undefined) {
  if (!img || ready.value) return;
  const canvas = document.createElement("canvas");
  canvas.width = maskWidth;
  canvas.height = maskHeight;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx) return emit("unavailable");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
    assemble(img);
  } catch (error) {
    emit("unavailable");
    console.error("无法载入团团图层", error);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

function schedule() {
  if (!frame && ready.value && running.value) {
    frame = host.requestAnimationFrame(t => tick(t + host.performance.timeOrigin - performance.timeOrigin));
  }
}

function planBlink() {
  host.clearTimeout(blinkTimer);
  if (!props.companion || !running.value || sleeping.value) return;
  blinkTimer = host.setTimeout(() => {
    naturalBlink.request(visibleFace.value);
    schedule();
    planBlink();
  }, 2800 + Math.random() * 3700);
}

function tick(now: number) {
  frame = 0;
  if (!running.value) return;
  const idle = props.desktop && !props.navigate && !props.eating && !naturalBlink.active &&
    desktopIdle(visibleFace.value, calmTime, now - lastGaze);
  const dt = drawClock.step(now, !demo && (idle || (sleeping.value && settledSleep)));
  if (dt === undefined) return schedule();
  if (now - lastGaze > gazeHoldMs && !demo) motion.leave();
  let guide;
  if (demo) {
    const elapsed = Math.max(0, now - demo.start);
    if (demo.area) {
      if (elapsed<2100) guide=rehearse(demo.area,elapsed,now);
      else release();
    } else if (demo.fast && elapsed < 420) {
      // End the sweep at a fixed sample time, even when rendering is delayed.
      const t = Math.min(elapsed, 90);
      motion.move(74 + t * 1.25, 132, demo.start + t);
    } else if (!demo.fast && elapsed < 2000) motion.move(128 - 48 * Math.cos(elapsed / 260), 132, now);
    else {
      demo = undefined;
      motion.release();
    }
  }
  const pose = motion.step(now, dt, props.companion && !props.practice && !demo && !props.eating && props.face === "normal");
  if (props.practice) report(demo?.area ?? pose.touch?.area);
  mood.value = pose.mood;
  if (!props.practice && !demo && pose.mood === "content" && now - lastReward > 5100) {
    lastReward = now;
    emit("stroke");
  }
  paint(pose, dt, naturalBlink.step(pose.nuzzle ? "nuzzle" : visibleFace.value, dt));
  if (guide) showGuide(guide);
  schedule();
}

function tileTransform(tile: HTMLCanvasElement, t: PartTransform, part: Part) {
  const height = part.box[3] + 2 * finMargin[part.name];
  tile.style.transform = `translate(${100 * t.x / part.box[2]}%,${100 * t.y / height}%) rotate(${t.rotate}deg) scale(${t.sx},${t.sy})`;
}

function paint(input: ReturnType<typeof motion.step>, dt: number, blink: number, still = false) {
  if (!ready.value) return;
  // Resize on a paint, never clear a paused or hidden pet between frames.
  if (bitmapScale !== requestedScale && source.value) assemble(source.value);
  const face = input.nuzzle ? "nuzzle" : visibleFace.value;
  const { pose, phase, clock, elapsed } = performanceTrack.step(face, dt, still, props.eating, input);
  // The sleep spring snaps to 1 only after the yawn and settling motion.
  settledSleep = face === "sleep" && pose.slow === 1 && input.settled && !still;
  const bones = joints(pose, phase, input);
  const reset = still || assembly.value;
  if (propTile.value) drawStoryProp(propTile.value, face, reset ? 0 : elapsed, bitmapScale);
  bellTouched.value = !reset && face==="snug" && input.touch?.area==="bell" && pose.glint>.001;
  if (bellLight.value) {
    // Draw over the painted highlight at (318,956), inside the moving rig.
    // The pose clock handles pause, hiding and interruption for the light.
    const light = reset ? 0 : pose.glint;
    bellLight.value.style.opacity = String(light);
    bellLight.value.style.transform = `translate(-50%,-50%) rotate(${light * 18}deg) scale(${light})`;
  }
  const swim = !reset && props.navigate?.(dt);
  const turn = swim ? swim.turn : 0;
  if (swim) {
    swimJoints(bones, swim);
    input.lookX += 3.4 * swim.gazeX;
    input.lookY += 2.6 * swim.gazeY;
    if (Math.abs(swim.gazeX) + Math.abs(swim.gazeY) > .005) input.settled = false;
  }
  // Pointer hit tests and the rendered trunk share the same local offset.
  const shift = 245 * turn + bones.shift;
  trunk = !reset ? { x:shift, y:-bones.lift, rotate:bones.roll,
    sx:1 - bones.stretch * .5, sy:1 + bones.stretch } : undefined;
  if (body.value) body.value.style.transform = reset ? "" :
    `translate(${100 * shift / 1311}%,${-100 * bones.lift / 1128}%) rotate(${bones.roll}deg) scale(${1 - bones.stretch * .5},${1 + bones.stretch})`;
  for (const part of parts) {
    const name = part.name;
    if (name === "torso") continue;
    const tile = tiles.get(name)!;
    const angle = bones[name];
    const dirty = fins.get(name)?.draw(angle, clock, reset);
    let transform: PartTransform;
    if (name === "tail") {
      const { primary, secondary } = tailProjection(turn, angle);
      transform = primary;
      secondTransform = undefined;
      if (secondary && secondTail.value && tailCopy.paint(secondTail.value, tile, !!dirty)) {
        secondTransform = secondary;
        tileTransform(secondTail.value, secondary, tail);
      } else tailCopy.hide(!swim);
    } else if (name === "dorsal") {
      transform = dorsalProjection(turn,angle);
    } else {
      const stretch = angle * .003;
      transform = { x:0, y:0, rotate:angle, sx:1 + stretch, sy:1 - stretch * .55 };
    }
    if (!reset) transforms.set(name, transform);
    if (reset) tile.style.transform = "";
    else tileTransform(tile, transform, part);
  }
  // A natural blink moves the eyelids without disturbing a resting body.
  // Repaint through the blink and once again when the eyes reopen.
  calmTime = face === "normal" && input.settled && input.mood === "relaxed" && (props.desktop || blink === 1)
    ? calmTime + Math.min(dt, 50) : 0;
  faceLayer.value?.draw(pose, input, blink, clock, blink === 1 && calmTime > calmDelayMs, bitmapScale);
}

function endContact() {
  contact.end();
  tickle.end();
  quietSample = undefined;
}

function leave() {
  endContact();
  if (demo) return;
  motion.leave();
  if (mood.value !== "relaxed") schedule();
}

function release() {
  endContact();
  if (guidePoint.value) guidePoint.value.style.display="none";
  report();
  demo = undefined;
  motion.release();
  if (mood.value !== "relaxed") schedule();
}

function locate(event: Pick<PointerEvent, "clientX" | "clientY">) {
  if (!artwork.value || !rightEdge.value) return;
  return artworkPoint(event, artwork.value.getBoundingClientRect(), rightEdge.value.getBoundingClientRect());
}
function hit(event: Pick<PointerEvent, "clientX" | "clientY">) {
  const local = locate(event);
  return local && paintedAt(local) ? local : undefined;
}
function paintedAt({ u, v }: { u: number; v: number }):Contact|undefined {
  if (!mask) return;
  if (reference.value || assembly.value) return inside(mask,u,v) ? {area:"body",side:1} : undefined;
  // Reuse the artwork mask and clips in their local spaces. A tail that
  // has swung to the other side can be touched at its visible position.
  const raw = {x:u * 1311, y:v * 1128};
  const point = trunk ? unproject(raw, [540,625], trunk) : raw;
  const ctx = tiles.get("torso")?.getContext("2d");
  if (!point || !ctx) return;
  const imageMask = mask;
  const covers = (part: Part, transform?: PartTransform) => {
    const p = transform ? unproject(point, part.pivot, transform) : point;
    if (!p) return;
    const y = p.y - (fins.get(part.name)?.offsetAt(p.x - part.box[0]) ?? 0);
    if (inside(imageMask,p.x/1311,y/1128) && ctx.isPointInPath(paths.get(part.name)!,p.x,y))
      return contactAt(part.name,p.x,y,!!transform && transform.sx<0);
  };
  for (const part of hitParts) {
    const target = covers(part, trunk ? transforms.get(part.name) : undefined);
    if (target) return target;
  }
  return trunk && secondTransform && covers(tail, secondTransform);
}
function beginStroke(clientX: number, clientY: number, at: number) {
  const point = hit({clientX, clientY});
  if (!point) return;
  const time = at + (host.performance.timeOrigin - performance.timeOrigin);
  if (props.desktop) lastGaze = performance.now();
  if (running.value) motion.move(26 + point.u * 228, 27 + point.v * 196, time);
  else quietSample = { x:clientX, y:clientY, at:time };
}
function notice(event: PointerEvent, local?: ReturnType<typeof locate>) {
  if (event.pointerType !== "mouse" || event.buttons || !artwork.value
    || !running.value || sleeping.value || demo || props.face !== "normal") return;
  const point = local ?? locate(event);
  if (!point) return;
  const dx = point.u - .5;
  const dy = point.v - .5;
  const distance = Math.hypot(dx, dy);
  if (props.companion) emit("approach", distance < .6);
  const focus = Math.max(0, Math.min(1, 2 - distance));
  lastGaze = performance.now();
  motion.glance(2 * dx * focus, 2 * dy * focus);
}
defineExpose({ hit, preview, release, beginStroke, notice, getArtwork:() => source.value });

function move(event: PointerEvent) {
  if (!artwork.value || !mask || props.frozen || hidden.value || assembly.value || reference.value || !playing.value) return;
  if (!event.isPrimary) return;
  const touch = (event.pointerType === "touch" || event.pointerType === "pen") && !!event.buttons;
  if (!touch && (event.buttons || event.pointerType !== "mouse")) return release();
  const point = locate(event);
  if (!point) return leave();
  const target = paintedAt(point);
  if (!target) { leave(); notice(event, point); return; }
  const { u, v } = point;
  lastGaze = performance.now();
  // A single cursor placement before/after a Windows drag is not a
  // stroke. Wait for real motion, including when animation is disabled.
  if (!running.value) {
    if (!props.desktop) emit("touch", false);
    const sample = quietSample;
    quietSample = { x:event.clientX, y:event.clientY, at:lastGaze };
    if (sample && lastGaze - sample.at < 220
      && Math.hypot(event.clientX - sample.x, event.clientY - sample.y) >= 1) {
      if (props.desktop) emit("touch", true);
      if (lastGaze - lastReward <= 5100) return;
      emit("stroke");
      lastReward = lastGaze;
    }
    return;
  }
  if (demo) release();
  const at = event.timeStamp + (host.performance.timeOrigin - performance.timeOrigin);
  const sweeping = !!motion.move(26 + u * 228, 27 + v * 196, at, target);
  if (!props.practice && (!props.desktop || sweeping))
    emit("touch", sweeping, sweeping ? motion.sustainedArea(target) : undefined);
  if (sweeping && !props.practice) {
    if (props.desktop && tickle.sample(u, v, at)) emit("tickle");
    if (contact.sample(at)) emit("delight");
  }
  schedule();
}

function preview(fast: boolean, area?:Area) {
  if (!running.value || !ready.value || (area && !props.practice)) return;
  release();
  const start = performance.now();
  if (area) {
    showGuide(rehearse(area,0,start));
    report(area);
  } else motion.move(fast ? 74 : 80, 132, start);
  demo = { fast, start, area };
  schedule();
}

function stop() {
  release();
  host.cancelAnimationFrame(frame);
  frame = 0;
  drawClock.reset();
  host.clearTimeout(blinkTimer);
  if (props.quiet || reduced.value || assembly.value) naturalBlink.reset();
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
function syncPlayback() {
  if (running.value) {
    planBlink();
    schedule();
    return;
  }
  stop();
  if (props.quiet || reduced.value || assembly.value) {
    motion = createLayeredMotion();
    mood.value = "relaxed";
    performanceTrack = createPerformance();
    calmTime = 0;
    paint(motion.step(performance.now(), 0), 0, 1, true);
  }
}
watch([running, sleeping, assembly, reduced, () => props.quiet], () => {
  if (sleeping.value) release();
  syncPlayback();
});
watch(visibleFace, (next, previous) => {
  // On a slow display the picker may close and reopen between two paints.
  // Observe the interruption now, retaining spring positions and velocities.
  if (isStory(previous) || isSignal(previous)) performanceTrack.step(next, 0);
  if (props.quiet || reduced.value) syncPlayback();
});

const source = ref<HTMLImageElement>();
watch(() => props.outfit, (_,previous) => {
  if (!source.value || !ready.value) return;
  try { assemble(source.value,previous); }
  catch { emit("unavailable"); }
});
onMounted(() => {
  if (props.desktop) {
    medium = window.matchMedia("(min-resolution: 1.5dppx)");
    dense = window.matchMedia("(min-resolution: 2.5dppx)");
    selectDetail();
    medium.addEventListener("change", selectDetail);
    dense.addEventListener("change", selectDetail);
  }
  media = window.matchMedia("(prefers-reduced-motion: reduce)");
  syncPreference();
  if (source.value?.naturalWidth) loadMask(source.value);
  media.addEventListener("change", syncPreference);
  listen();
});

onBeforeUnmount(() => {
  stop();
  releasePalette();
  medium?.removeEventListener("change", selectDetail);
  dense?.removeEventListener("change", selectDetail);
  media?.removeEventListener("change", syncPreference);
  detach();
});
</script>

<template>
  <div class="idle-preview" :class="{ companion }">
    <div class="idle-stage" role="img" :aria-label="companion ? name : reference ? '团团原画' : '团团分层互动预览'"
      @pointermove="move" @pointerleave="event => event.isPrimary && leave()"
      @pointerdown="event => event.isPrimary && release()" @pointerup="event => event.isPrimary && release()"
      @pointercancel="event => event.isPrimary && release()">
      <div ref="artwork" class="artwork">
        <img ref="source" :src="original" :class="{ hidden: ready && !reference }" :draggable="false" alt="" @load="loadMask(source)" @error="emit('unavailable')" />
        <div ref="body" class="rig" :class="{ moving: running }" v-show="ready && !reference" aria-hidden="true">
          <canvas ref="secondTail" class="other-lobe" width="0" height="0" :style="position(tail)" />
          <canvas v-for="part in parts" :key="part.name"
            :ref="el => { if (el) tiles.set(part.name, el as HTMLCanvasElement); }"
            :style="position(part)" />
          <FaceLayer ref="faceLayer" v-show="!assembly" />
          <canvas v-if="isSignal(visibleFace) || visibleFace === 'pocketWarmth' || visibleFace === 'oneMoreBubble' ||
            visibleFace === 'tidyFlower' || visibleFace === 'bellEcho'" ref="propTile" class="story-prop"/>
          <svg v-if="bellTouched || visibleFace === 'inspectBell' || visibleFace === 'pocketWarmth' || visibleFace === 'bellDuet' ||
            visibleFace === 'bellEcho'" ref="bellLight" class="bell-light" viewBox="-56 -56 112 112">
            <path fill="#fffdd7" stroke="#ffed89" stroke-width="3" d="M0 -53 Q4 -5 45 0 Q4 5 0 53 Q-4 5 -45 0 Q-4 -5 0 -53Z"/>
            <circle r="10" fill="white"/>
          </svg>
          <i v-if="practice" ref="guidePoint" class="guide-point"/>
          <slot />
        </div>
        <span ref="rightEdge" class="right-edge" aria-hidden="true"></span>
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
.artwork img, .rig {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
  pointer-events: none;
}
.hidden { visibility: hidden; }
.right-edge { position: absolute; inset: 0 0 0 auto; width: 0; pointer-events: none; }
.rig { transform-origin: calc(540 / 1311 * 100%) calc(625 / 1128 * 100%); }
.bell-light { position:absolute; left:24.26%; top:84.75%; width:8.54%; opacity:0; pointer-events:none; }
.guide-point {position:absolute;display:none;pointer-events:none;width:5.5%;min-width:10px;aspect-ratio:1;transform:translate(-50%,-50%);
  border:2px solid white;border-radius:50%;background:#057777;box-shadow:0 0 0 5px #fff9,0 1px 8px 5px #00526855}
.rig > canvas { position: absolute; }
.story-prop { left:0; top:0; width:calc(240 / 1311 * 100%); aspect-ratio:1; pointer-events:none; }
.other-lobe { display: none; }
.rig.moving, .rig.moving > canvas:nth-child(-n+5) { will-change: transform; }
.companion .artwork { inset: 0; width: 100%; }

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
</style>
