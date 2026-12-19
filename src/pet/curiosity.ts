import type { Point } from "./swimming.ts";

type Bounds = { x:number; up:number; down:number };
type Encounter = {
  kind:"visit" | "chase";
  from:Point;
  to:Point;
  focus:Point;
  age:number;
  duration:number;
};
export type SwimExpression = "normal" | "puzzled" | "wink" | "shy" | "wow";
export type Glimmer = Point & { opacity:number; scale:number; angle:number };

const limit = (v:number, lo:number, hi:number) => Math.min(hi, Math.max(lo, v));
function ease(t:number, start:number, end:number) {
  const x = limit((t-start)/(end-start), 0, 1);
  return x*x*(3-2*x);
}

// Only the existing foreground swim clock advances these short detours.
// Positions are relative to the water's anchor, never screen coordinates.
export function createCuriosity() {
  let scene:Encounter | undefined;
  let mouse:Point | undefined;
  let dwell = 0, cooldown = 0, untilLight = 4.6, chases = 0;
  let face:SwimExpression = "normal";
  let light:Glimmer | undefined;

  function notice(point?:Point) {
    if (!point) { mouse = undefined; dwell = 0; return; }
    if (scene || cooldown > 0) return;
    // Tiny hand tremors do not restart the wait. Moving past never chases a trail.
    if (!mouse || Math.hypot(point.x-mouse.x, point.y-mouse.y) > 12) {
      mouse = point;
      dwell = 0;
    }
  }
  function clear() {
    notice();
    scene = light = undefined;
    face = "normal";
  }
  function start(from:Point, b:Bounds, span:number) {
    if (mouse) {
      const focus = mouse;
      notice();
      const dx = focus.x-from.x, dy = focus.y-from.y;
      const distance = Math.hypot(dx,dy);
      // Stop beside the pointer so the approach cannot put a fin under it.
      const reach = distance-span*.66;
      if (reach < span*.14) return;
      const to = {
        x:limit(from.x + dx*reach/distance, -b.x, b.x),
        y:limit(from.y + dy*reach/distance, -b.up, b.down),
      };
      const travel = Math.hypot(to.x-from.x, to.y-from.y);
      if (travel < span*.13) return;
      cooldown = 18;
      untilLight = Math.max(12,untilLight);
      scene = { kind:"visit", from, to, focus, age:0, duration:.75 + Math.min(2.1,travel/span*.56) };
    } else {
      untilLight = [27,32,24][chases%3];
      const dir = from.x > 0 ? -1 : 1;
      const to = {
        x:limit(from.x + dir*span*1.12, -.83*b.x, .83*b.x),
        y:limit(from.y + (from.y < 0 ? .32 : -.32)*span, -.74*b.up, .74*b.down),
      };
      if (Math.hypot(to.x-from.x,to.y-from.y) < span*.18) return;
      chases++;
      const focus = { x:to.x+dir*span*.51, y:to.y-span*.08 };
      scene = { kind:"chase", from, to, focus, age:0, duration:1.25 };
    }
  }

  // Land exactly on each cue boundary. Rounding every start to a display
  // frame would progressively shift later kicks and turns on slower screens.
  const epsilon = 1e-8;
  function remaining() {
    if (scene) return .62 + scene.duration + (scene.kind === "chase" ? 2.1 : 1.35) - scene.age;
    return mouse ? 1.25-dwell : untilLight;
  }
  function step(dt:number, pos:Point, b:Bounds, span:number) {
    if (scene && remaining() <= epsilon) clear();
    if (!scene && remaining() <= epsilon) start({x:pos.x,y:pos.y}, b, span);
    cooldown = Math.max(0,cooldown-dt);
    untilLight -= dt;
    if (!scene) {
      if (mouse) dwell += dt;
      return;
    }
    const { from, to, focus, duration, kind } = scene;
    const t = scene.age + dt*.5;
    scene.age += dt;
    const chasing = kind === "chase";
    const arrived = t - (.62 + duration);

    // Look first. One kick leads a shallow arc, then the fins open to brake.
    const travel = ease(t,.62,.62+duration);
    const arc = Math.sin(Math.PI*travel);
    const retreat = chasing ? .16 * ease(arrived,.12,.65) : 0;
    const x = limit(from.x+(to.x-from.x)*(travel-retreat),-b.x,b.x);
    const y = limit(from.y+(to.y-from.y)*travel - span*.12*arc
      + span*.085*Math.sin(Math.PI*ease(arrived,0,.68)), -b.up,b.down);
    const kicks = duration > 1.8 ? 2 : 1;
    const kick = Math.sin(kicks*Math.PI*ease(t,.37,.62+duration*(kicks === 2 ? .71 : .49))) ** 2;

    if (chasing) {
      // The light darts up just out of reach. Tuck the fins, then peek back.
      const escape = ease(arrived,-.18,.48);
      const opacity = ease(t,0,.32)*(1-ease(arrived,.35,.88));
      const dir = to.x > from.x ? 1 : -1;
      const extra = Math.max(0,span*.56-22);
      light = opacity > 0 ? {
        x:limit(focus.x - dir*span*(.22*escape + .065*Math.sin(t*4)), -b.x-extra, b.x+extra),
        y:limit(focus.y - span*(.63*escape + .06*Math.cos(t*5)), -b.up-extra,b.down+extra),
        angle:t*42+escape*115, scale:.92+.12*Math.sin(t*8)+.38*escape, opacity,
      } : undefined;
      face = t < .66 ? "puzzled" : arrived < -.1 ? "normal" : arrived < .6 ? "wow" : "shy";
    } else {
      face = arrived > .19 && arrived < 1.15 ? "wink" : "normal";
    }
    const wave = chasing ? 0 : Math.sin(2*Math.PI*ease(arrived,.12,1.17)) ** 2;
    return { x,y,kick,wave,look:light ?? focus, direction:focus.x-from.x };
  }
  return { step, notice, clear, remaining, face:()=>face, light:()=>light, kind:()=>scene?.kind };
}
