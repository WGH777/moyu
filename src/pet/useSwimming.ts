import { computed, ref, shallowRef, watch, type Ref } from "vue";
import { createSwim, swimDepth, traceLoop, type Point, type SwimHold, type Water } from "./swimming.ts";
import { channel, heartPath, makeTrail } from "./swimTrail.ts";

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
  const replayable = ref(false);
  let previous: { dots:Point[]; loop:boolean } | undefined;
  let number = 0;
  let lastX = "", lastY = "", lastDepth = "";
  let swim: ReturnType<typeof createSwim> | undefined;
  let pen: { id: number; origin: Point; path: ReturnType<typeof traceLoop> } | undefined;
  let trip: { trail:ReturnType<typeof makeTrail>; loop:boolean; demo:boolean } | undefined;
  let bounds: Water, fit: ReturnType<typeof channel>;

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
    cancelInk();
    clearRoute();
    previous = swim = undefined;
    swimming.value = returning.value = replayable.value = false;
    marks.value = [];
    lastX = lastY = lastDepth = "";
    for (const key of ["--travel-x", "--travel-y", "--depth"]) water.value?.style.removeProperty(key);
  }
  watch(enabled, allowed => { if (!allowed) reset(); }, {flush:"sync"});

  function measure() {
    const el = water.value, pet = swimmer.value;
    if (!el || !pet) return false;
    bounds = {width:el.clientWidth, height:el.clientHeight, centreY:pet.offsetTop, fish:pet.offsetWidth};
    fit = channel(bounds);
    return true;
  }
  function resize() {
    if (!swim || !measure()) return;
    cancelInk();
    clearRoute();
    swim.resize(bounds, home.value);
    step(0, false);
  }
  function toggle() {
    if (!enabled.value || !measure()) return;
    cancelInk();
    clearRoute();
    if (swimming.value) {
      swim?.dock();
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
    if (!swim || !swimming.value) return;
    cancelInk();
    touch();
    const dots = previous?.dots ?? heartPath(bounds);
    const trail = makeTrail(fit(dots[0]));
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
    if (!el || !pet || pen || !swimming.value || !e.isPrimary || e.button !== 0) return;
    try { el.setPointerCapture(e.pointerId); } catch { return; }
    const rect = el.getBoundingClientRect();
    const origin = { x:rect.left + rect.width / 2, y:rect.top + pet.offsetTop };
    const first = { x:e.clientX-origin.x, y:e.clientY-origin.y };
    pen = { id:e.pointerId, origin, path:traceLoop(first) };
    clearRoute();
    trip = {trail:makeTrail(fit(first)),loop:false,demo:false};
    swim?.guide(first);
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
    cancelInk();
    clearRoute();
    if (returning.value) {
      swimming.value = true;
      returning.value = false;
    }
    swim?.hold(p);
  }
  function coastToRest() {
    if (swimming.value && !pen && !trip) swim?.coastToRest();
  }
  function step(ms: number, held: SwimHold) {
    if (!swim) return;
    if (held === "doze" && (pen || trip)) held = false;
    const duration = ms > 1500 ? 50 : Math.max(0,ms);
    const count = trip && !held ? Math.max(1, Math.ceil(duration/16)) : 1;
    const dt = duration/count;
    let s;
    for (let i=0; i<count; i++) {
      if (trip && !held) {
        const target = trip.trail.advance(dt, swim.position(), bounds.fish*swimDepth(bounds));
        swim.guide(target);
      }
      s = swim.step(dt, held, !!pen, !!route.value && !held);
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
    if (trip && ribbon.value) ribbon.value.style.strokeDasharray = trip.trail.fraction().toFixed(4)+" 1";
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
    return s;
  }
  return {
    swimming, sailing, marks, route, ribbon, replayable, replay, toggle, resize, reset,
    hold, coastToRest, step, dip, steer, finish, cancelInk, position: () => swim?.position() ?? home.value,
  };
}
