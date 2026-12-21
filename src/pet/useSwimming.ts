import { computed, ref, shallowRef, watch, type Ref } from "vue";
import { createSwim, swimDepth, traceLoop, type Point, type SwimHold, type Water } from "./swimming.ts";
import { channel, heartPath, makeTrail } from "./swimTrail.ts";
import type { SwimExpression } from "./curiosity.ts";
import { createHideAndSeek, type SeekCue } from "./hideAndSeek.ts";

export function useSwimming(
  water: Ref<HTMLElement | undefined>, swimmer: Ref<HTMLElement | undefined>,
  home: Ref<Point>, enabled: Readonly<Ref<boolean>>, touch: () => void, delight: (demo: boolean) => void,
) {
  const swimming = ref(false);
  const returning = ref(false);
  const sailing = computed(() => swimming.value || returning.value);
  const marks = ref<(Point & { id: number })[]>([]);
  const route = shallowRef("");
  const ribbon = ref<SVGPolylineElement>();
  const glimmer = ref<SVGSVGElement>();
  const expression = ref<SwimExpression>("normal");
  const replayable = ref(false);
  const hunt = shallowRef<SeekCue>();
  let game:ReturnType<typeof createHideAndSeek> | undefined;
  let nextShore:1|-1 = -1;
  let previous: { dots:Point[]; loop:boolean } | undefined;
  let number = 0;
  let lastX = "", lastY = "", lastDepth = "";
  let swim: ReturnType<typeof createSwim> | undefined;
  let pen: { id: number; origin: Point; path: ReturnType<typeof traceLoop> } | undefined;
  let trip: { trail:ReturnType<typeof makeTrail>; loop:boolean; demo:boolean } | undefined;
  let bounds: Water, fit: ReturnType<typeof channel>;

  function showEncounter() {
    expression.value = swim?.expression() ?? "normal";
    const star = glimmer.value;
    if (!star) return;
    const light = swim?.light();
    if (!light) {
      if (star.style.opacity) star.style.opacity = "";
      return;
    }
    star.style.opacity = light.opacity.toFixed(3);
    star.style.transform = `translate(-50%,-50%) translate(${light.x.toFixed(2)}px,${light.y.toFixed(2)}px) rotate(${light.angle.toFixed(1)}deg) scale(${light.scale.toFixed(3)})`;
  }
  function forgetPointer() { swim?.notice(); }
  function notice(e:PointerEvent) {
    if (!swimming.value || !swim || game || pen || trip || e.buttons || e.pointerType !== "mouse" || !e.isPrimary) return;
    // Only pointermove.self from the water. Both offsets use the same CSS
    // pixel space as the swimming bounds, without reading layout every move.
    swim.notice({x:e.offsetX-bounds.width/2, y:e.offsetY-bounds.centreY});
  }
  function releasePen() {
    const id = pen?.id;
    pen = undefined;
    if (id !== undefined && water.value?.hasPointerCapture(id)) water.value.releasePointerCapture(id);
  }
  function clearRoute() { trip = undefined; route.value = ""; }
  function cancelInk() {
    if (pen) { releasePen(); clearRoute(); swim?.hold(); }
  }
  function reset() {
    game = hunt.value = undefined;
    cancelInk();
    clearRoute();
    previous = swim = undefined;
    showEncounter();
    swimming.value = returning.value = replayable.value = false;
    marks.value = [];
    lastX = lastY = lastDepth = "";
    for (const key of ["--travel-x", "--travel-y", "--depth"]) water.value?.style.removeProperty(key);
  }
  watch(enabled, allowed => { if (!allowed) reset(); }, {flush:"sync"});

  function measure() {
    const el = water.value, pet = swimmer.value;
    if (!el || !pet) return false;
    const next = {width:el.clientWidth, height:el.clientHeight, centreY:pet.offsetTop, fish:pet.offsetWidth};
    if (!next.width || !next.height || !next.fish) return false;
    bounds = next;
    fit = channel(bounds);
    return true;
  }
  function resize() {
    if (!swim || !measure()) return;
    if (game) {
      game.resize(bounds, home.value);
      playHide(0);
      return;
    }
    cancelInk();
    clearRoute();
    swim.resize(bounds, home.value);
    step(0, false);
  }
  function toggle() {
    if (game || !enabled.value || !measure()) return;
    cancelInk();
    clearRoute();
    if (swimming.value) {
      swim?.dock();
      showEncounter();
      swimming.value = false;
      returning.value = true;
    } else {
      if (!swim) swim = createSwim(bounds, home.value);
      else swim.guide({x:0, y:0}, 0);
      swimming.value = true;
      returning.value = false;
    }
  }
  function showRoute() {
    route.value = trip && trip.trail.total() >= 32
      ? trip.trail.points().map(p => p.x.toFixed(1)+","+p.y.toFixed(1)).join(" ") : "";
  }
  function replay() {
    if (game || !swim || !swimming.value) return;
    cancelInk();
    touch();
    const dots = previous?.dots ?? heartPath(bounds);
    const first = fit(dots[0]);
    const trail = makeTrail(first);
    swim.guide(first);
    showEncounter();
    for (const p of dots.slice(1)) trail.append(fit(p), true);
    trip = { trail, loop:previous?.loop ?? true, demo:!previous };
    showRoute();
  }
  function steer(e: PointerEvent) {
    if (!pen || pen.id !== e.pointerId || !trip) return;
    const p = { x:e.clientX - pen.origin.x, y:e.clientY - pen.origin.y };
    pen.path.add(p);
    if (trip.trail.append(fit(p), e.type==="pointerup")) showRoute();
    const prev = marks.value[marks.value.length - 1];
    if (!prev || Math.hypot(prev.x - p.x, prev.y - p.y) >= 12) {
      if (marks.value.length === 28) marks.value.splice(1, 1);
      marks.value.push({ ...p, id:++number });
    }
    touch();
  }
  function dip(e: PointerEvent) {
    const el = water.value, pet = swimmer.value;
    if (game || !el || !pet || pen || !swimming.value || !e.isPrimary || e.button !== 0) return;
    try { el.setPointerCapture(e.pointerId); } catch { return; }
    const rect = el.getBoundingClientRect();
    const origin = { x:rect.left + rect.width / 2, y:rect.top + pet.offsetTop };
    const first = { x:e.clientX-origin.x, y:e.clientY-origin.y };
    pen = { id:e.pointerId, origin, path:traceLoop(first) };
    clearRoute();
    trip = {trail:makeTrail(fit(first)),loop:false,demo:false};
    swim?.guide(first);
    showEncounter();
    marks.value = [];
    steer(e);
  }
  function finish(e: PointerEvent) {
    if (pen?.id !== e.pointerId || !trip) return;
    if (e.type !== "pointerup") return cancelInk();
    steer(e);
    trip.loop = pen.path.closed();
    const dots = trip.trail.points();
    if (trip.trail.total() >= 32) {
      previous = {dots, loop:trip.loop};
      replayable.value = true;
    } else {
      swim?.guide(dots[dots.length-1]);
      clearRoute();
    }
    releasePen();
  }
  function hold(p?: Point) {
    if (game) return;
    cancelInk();
    clearRoute();
    if (returning.value) {
      swimming.value = true;
      returning.value = false;
    }
    swim?.hold(p);
    showEncounter();
  }
  function coastToRest() {
    if (!game && swimming.value && !pen && !trip) {
      swim?.coastToRest();
      showEncounter();
    }
  }
  function startHide() {
    if (!swim || !swimming.value || !enabled.value || pen || game || !measure()) return false;
    clearRoute();
    marks.value = [];
    swim.hold();
    showEncounter();
    const initial = swim.step(0);
    const side = Math.abs(initial.x) < bounds.width*.16 ? nextShore : initial.x > 0 ? 1 : -1;
    nextShore = side === 1 ? -1 : 1;
    game = createHideAndSeek(bounds, home.value, initial, side);
    playHide(0);
    return true;
  }
  function finishHide(reason:"called"|"found", instant = false) {
    if (!game) return;
    if (reason === "called" && (instant || hunt.value?.seconds === 0)) return reset();
    game.finish(reason);
    playHide(0);
  }
  function playHide(ms:number) {
    if (!game) return;
    const { pose, cue, face } = game.step(ms);
    if (cue.phase === "done") { reset(); return; }
    const old = hunt.value;
    if (old?.phase !== cue.phase || old.seconds !== cue.seconds ||
      old.shore !== cue.shore || old.clueY !== cue.clueY) hunt.value = cue;
    expression.value = face;
    applyPosition(pose);
    return pose;
  }
  function step(ms: number, held: SwimHold, explore = true) {
    if (!swim) return;
    const duration = ms > 1500 ? 50 : Math.max(0,ms);
    if (game) return playHide(held ? 0 : duration);
    if (held === "doze" && (pen || trip)) held = false;
    const count = trip && !held ? Math.max(1, Math.ceil(duration/16)) : 1;
    const dt = duration/count;
    let s;
    for (let i=0; i<count; i++) {
      if (trip && !held) {
        const target = trip.trail.advance(dt, swim.position(), bounds.fish*swimDepth(bounds));
        swim.guide(target);
      }
      s = swim.step(dt, held, !!pen, !!route.value && !held, explore && !trip);
      if (trip && !pen && !held && trip.trail.done(s)) {
        const { loop, demo } = trip;
        clearRoute();
        if (loop) {
          swim.guide({x:0, y:0}, 5);
          delight(demo);
        }
      }
    }
    if (!s || swim.arrived()) { reset(); return; }
    showEncounter();
    if (trip && ribbon.value) ribbon.value.style.strokeDasharray = trip.trail.fraction().toFixed(4)+" 1";
    applyPosition(s);
    return s;
  }
  function applyPosition(s:Point & {size:number}) {
    const style = water.value?.style;
    if (style) {
      const x = s.x.toFixed(2) + "px", y = s.y.toFixed(2) + "px", depth = s.size.toFixed(4);
      if (x !== lastX) style.setProperty("--travel-x", x);
      if (y !== lastY) style.setProperty("--travel-y", y);
      if (depth !== lastDepth) style.setProperty("--depth", depth);
      lastX = x;
      lastY = y;
      lastDepth = depth;
    }
  }
  return {
    hunt, startHide, finishHide,
    swimming, sailing, marks, route, ribbon, glimmer, expression, notice, forgetPointer,
    replayable, replay, toggle, resize, reset,
    hold, coastToRest, step, dip, steer, finish, cancelInk, position: () => swim?.position() ?? home.value,
  };
}
