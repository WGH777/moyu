import { holdMs } from "./life.ts";
import { createCuriosity } from "./curiosity.ts";

export type Point = { x: number; y: number };
export type Water = { width: number; height: number; centreY: number; fish: number };
// A hand (true) holds the pose too. Rest stops travel immediately, while
// dozing lets the current stroke coast to a stop before the fish sleeps.
export type SwimHold = boolean | "rest" | "doze";
export type SwimPose = {
  drive: number; beat: number; turn: number; pitch: number; gazeX: number; gazeY: number;
  brake: number; bank: number; wave: number;
};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const approachRate = 8.6;
const restSeconds = 4;
export const swimDepth = (w: Water) => w.width < 600 ? .59 : .65;
export function limits(w: Water, size: number) {
  // Leave space for the rotating fins, surface and dock. Coordinates are
  // relative to the pet's CSS anchor, which differs on narrow screens.
  const pad = w.fish * size * .56 + 8;
  return {
    x: Math.max(0, w.width / 2 - pad),
    up: Math.max(0, w.centreY - pad),
    down: Math.max(0, w.height - w.centreY - pad),
  };
}

export function createSwim(w: Water, home: Point) {
  let depth = swimDepth(w);
  let edge = limits(w, depth);
  const s = { ...home, size: 1, drive: 0, beat: 0, turn: 0, pitch: 0, gazeX: 0, gazeY: 0, brake: 0, bank: 0, wave: 0 };
  let vx = 0, vy = 0, time = 0;
  let burstTime = 0, pace = 0;
  let launch: Point | undefined;
  let target = home;
  let wait = 0;
  let returning = false;
  let parked = false;
  let side = 0;
  const curiosity = createCuriosity();

  function resize(next: Water, anchor: Point) {
    curiosity.clear();
    w = next;
    home = anchor;
    depth = swimDepth(w);
    edge = limits(w, depth);
    // The animation clock may be paused indefinitely. Fit the new shore
    // immediately without advancing the pose, even during a return trip.
    constrainPosition();
    if (returning) dock();
    else if (parked) {
      // Resize may move the shore under a resting fish. Keep the remaining
      // hold and the current turn, and let go of the old target.
      target = { x:s.x, y:s.y };
    } else guide(target, wait);
  }
  function guide(p: Point, stay = 3.4) {
    curiosity.clear();
    returning = parked = false;
    target = { x:clamp(p.x, -edge.x, edge.x), y:clamp(p.y, -edge.up, edge.down) };
    wait = stay;
  }
  function coastToRest() {
    if (returning || parked || wait > 0) return;
    // Project the stopping point along the current velocity. With this
    // distance, vx - k*dx = 0, so speed decays without reversing direction.
    guide({ x: s.x + vx / approachRate, y: s.y + vy / approachRate });
  }
  function dock() {
    curiosity.clear();
    returning = true;
    parked = false;
    target = home;
    side = 0;
  }
  // A hand-placed home may sit just outside the swimming margin. Apply the
  // same bounds while travelling and dragging so neither can cause a jump.
  function constrainPosition() {
    const b = limits(w, s.size);
    const x = clamp(s.x, Math.min(-b.x, home.x), Math.max(b.x, home.x));
    const y = clamp(s.y, Math.min(-b.up, home.y), Math.max(b.down, home.y));
    // When the margin grows while docking, keep any speed directed back
    // into the water. Repeatedly cancelling it would pin the fish to shore.
    if ((s.x - x) * vx > 0) vx = 0;
    if ((s.y - y) * vy > 0) vy = 0;
    s.x = x;
    s.y = y;
  }
  function hold(p?: Point) {
    curiosity.clear();
    if (p) {
      s.x = p.x;
      s.y = p.y;
      constrainPosition();
    }
    if (p || !parked) target = { x:s.x, y:s.y };
    vx = vy = 0;
    wait = restSeconds;
    returning = false;
    parked = true;
  }
  function integrate(dt: number, held: SwimHold, tracing: boolean, explore: boolean) {
    const dozing = held === "doze";
    if (!held) wait -= dt;
    const drift = !returning && !held && wait <= 0;
    const approach = (v: number, end: number, rate: number) => end + (v - end) * Math.exp(-rate * dt);
    // In free swimming a short tail push accelerates the fish. On the glide,
    // the tail relaxes before the body loses speed. Hand-guided paths keep
    // their original timing. All distances and periods are art direction.
    let push = 1;
    const detour = drift && explore ? curiosity.step(dt, s, edge, w.fish*depth) : undefined;
    if (detour) {
      target = detour;
      push = detour.kick;
      launch = undefined;
      burstTime = pace = 0;
    } else if (drift) {
      launch ??= {x:s.x, y:s.y};
      parked = false;
      // Midpoint sampling and continuous drag keep the stroke independent
      // of whether a display happens to land just before or after a kick.
      const phase = (burstTime + dt * .5) % 2.25;
      burstTime += dt;
      push = phase < .85 ? Math.sin(Math.PI * phase / .85) ** 2 : 0;
      const before = pace;
      pace = approach(pace, 1.9 * push, 1.1 + 3.25 * push);
      time += dt * (before + pace) * .5;
      // Join the route from the current spot after a drag, without snapping.
      const join = 1 - Math.exp(-1.65 * burstTime * burstTime);
      // Long and short passes alternate without a random jump at each turn.
      const x = edge.x * (.71 + .095*Math.cos(time*.36)) * Math.sin(time*.55);
      const y = (edge.down - edge.up) / 2 - (edge.down + edge.up) *
        (.27*Math.sin(time*.86 + .55) + .07*Math.sin(time*.39));
      target = { x:launch.x + (x - launch.x) * join, y:launch.y + (y - launch.y) * join };
    } else {
      burstTime = pace = 0;
      launch = undefined;
    }
    const previousSpeed = Math.hypot(vx, vy);
    const dx = target.x - s.x, dy = target.y - s.y;
    // Critically damped pursuit. A moving finger changes the goal, never
    // the current velocity. Zoom out to swim and come closer on the way home.
    const k = detour ? approachRate : drift ? 4.8 : tracing ? 16 : approachRate;
    const decay = Math.exp(-k * dt);
    const ax = vx - k * dx, ay = vy - k * dy;
    s.x = target.x + (ax * dt - dx) * decay;
    s.y = target.y + (ay * dt - dy) * decay;
    vx = (vx - ax * k * dt) * decay;
    vy = (vy - ay * k * dt) * decay;
    // A moving hand refreshes the hold. Leave room for the next pointer
    // sample, then ease back into the resting pose over the first 200 ms.
    // Fins, eyes and breathing remain live throughout the contact.
    const sinceTouch = restSeconds - wait - dt * .5;
    const settle = parked && held !== "rest" && !dozing ? clamp((sinceTouch - holdMs / 1000) / .2, 0, 1) : 1;
    if (!held && settle) s.size = approach(s.size, returning ? 1 : depth, (returning ? 5 : 7) * settle);
    constrainPosition();

    const span = Math.max(w.fish * s.size, 1);
    const speed = Math.hypot(vx, vy);
    const effort = Math.tanh(speed / span * 1.35);
    // Coasting consumes the last push. Let both fins brake without
    // starting another tail stroke as the eyelids get heavy.
    const drive = dozing ? 0 : drift ? effort * .1 + push * (.48 + effort * .38) : effort;
    s.drive = approach(s.drive, drive, drive > s.drive ? 13 : 5);
    s.beat += dt * (5 + s.drive * 7);
    // Passive gliding needs little fin braking. A short stop at a drawn
    // target calls for both pectorals to flare, then tuck back in.
    const brake = (drift && !detour) || (held && !dozing) || !dt ? 0 : clamp((previousSpeed - speed) / (span * dt * 5), 0, 1);
    s.brake = approach(s.brake, brake, brake > s.brake ? 11 : 6);
    if (!returning) {
      if (detour) side = detour.direction > span*.08 ? 1 : 0;
      else if (parked || (!drift && Math.hypot(dx, dy) < 2)) side = 0;
      else if (Math.abs(dx) > span * (tracing ? .033 : .065)) side = dx > 0 ? 1 : 0;
    }
    // The leading fin commits first. Once oriented, the asymmetry fades.
    const bank = returning || parked ? 0 : (side - s.turn) * Math.min(1, Math.abs(dx) * 6 / span);
    s.bank = approach(s.bank, bank, 12);
    s.wave = approach(s.wave, detour?.wave ?? 0, 22);
    if (settle) {
      s.turn = approach(s.turn, side, (side ? 6 : 5) * settle);
      s.pitch = approach(s.pitch, -Math.tanh(vy / span) * 13, 7 * settle);
    }
    s.gazeX = approach(s.gazeX, Math.tanh(4 * (detour ? detour.look.x-s.x : dx) / span), 16);
    s.gazeY = approach(s.gazeY, Math.tanh(4 * (detour ? detour.look.y-s.y : dy) / span), 16);
  }
  function step(ms: number, held: SwimHold = false, following = false, tracing = false, explore = true) {
    if (returning) held = false;
    if (!explore || following || tracing || held) curiosity.clear();
    if (held === "doze") coastToRest();
    else if (held) hold();
    if (following && !held) wait = 3.4;
    const seconds = ms > 1500 ? .05 : Math.max(0, ms) / 1000;
    if (!seconds) return s;
    const count = Math.max(1, Math.ceil(seconds * 120));
    const dt = seconds/count;
    const free = explore && !held && !returning && !tracing && !following;
    for (let i = 0; i < count; i++) {
      const cut = free && wait <= 0 ? curiosity.remaining() : dt;
      if (cut > 1e-8 && cut < dt-1e-8) {
        integrate(cut, held, tracing, free);
        integrate(dt-cut, held, tracing, free);
      } else integrate(dt, held, tracing, free);
    }
    return s;
  }
  function arrived() {
    return returning && Math.hypot(s.x - home.x, s.y - home.y) < .3 && s.size > .998 && s.turn < .004;
  }
  function notice(p?:Point) {
    if (!p || (!returning && !parked && wait <= 0)) curiosity.notice(p);
  }
  return { guide, dock, hold, coastToRest, step, arrived, resize, notice,
    expression:curiosity.face, light:curiosity.light, encounter:curiosity.kind,
    position: () => ({ x:s.x, y:s.y }) };
}

// Keep a constant amount of geometry, even for a very long touch. Signed area
// distinguishes a loop in either direction from a back-and-forth stroke.
export function traceLoop(first: Point) {
  let last = first, twiceArea = 0, distance = 0;
  let left = first.x, right = left, top = first.y, bottom = top;
  function add(p: Point) {
    distance += Math.hypot(last.x - p.x, last.y - p.y);
    twiceArea += (last.x - first.x) * (p.y - first.y) - (last.y - first.y) * (p.x - first.x);
    left = Math.min(left, p.x); right = Math.max(right, p.x);
    top = Math.min(top, p.y); bottom = Math.max(bottom, p.y);
    last = p;
  }
  function closed() {
    const a = right - left, b = bottom - top;
    const small = Math.min(a,b), large = Math.max(a,b);
    return small >= 48 && small >= large * .4 && distance < (a + b) * 2.7
      && Math.abs(twiceArea) >= .9 * a * b && Math.hypot(last.x - first.x, last.y - first.y) <= large * .38;
  }
  return { add, closed };
}

export function swimJoints(bones: { left:number; right:number; tail:number; dorsal:number; roll:number }, s: SwimPose) {
  const wave = (phase: number) => s.drive * Math.sin(s.beat - phase);
  bones.left += 9 * wave(0) + 10 * s.brake + 12 * s.bank;
  bones.right -= 8 * wave(.74) + 10 * s.brake - 12 * s.bank + 19 * s.wave;
  bones.dorsal += 3 * wave(1.1) - 8 * s.turn;
  bones.tail += 15 * wave(1.8);
  bones.roll += s.pitch * (1 - 2 * s.turn) - 22 * s.turn + 2.2 * wave(.5);
}

export type PartTransform = { x:number; y:number; rotate:number; sx:number; sy:number };

// The leading root (580,275) sits 244 units left of the dorsal pivot.
// Clockwise rotation lifts that edge ~4.26 units per degree. Allow for
// the slope of the brow too, keeping the orange overlap behind the head.
export function dorsalProjection(turn:number, angle:number):PartTransform {
  const stretch=angle*.003;
  return { x:-245*turn, y:102*turn+4.55*Math.max(0,angle),
    rotate:angle, sx:1+stretch, sy:1-stretch*.55 };
}

// Project two sides of the fan behind the body. Each keeps its own handedness
// and folds towards the centre, where the torso fully occludes it. The previous
// single plane passed through zero width when seen head on. Artwork pivot
// (962,720), tucked pivot (535,620), units in the original 1311 × 1128 image.
function tailLobe(amount: number, angle: number, left: boolean): PartTransform {
  const u = clamp((amount - .1) / .8, 0, 1);
  const smooth = u * u * (3 - 2 * u);
  const spread = smooth * (1.32 - .32 * smooth);
  const stretch = angle * .005;
  return {
    x: -427 + (left ? -337 : 427) * spread,
    y: -100 + (left ? -88 : 100) * spread,
    rotate: angle + (left ? 15 * spread : 0),
    sx: (left ? -1 : 1) * (.32 + .68 * spread) * (1 + stretch),
    sy: (.39 + .61 * spread) * (1 - stretch * .55),
  };
}

export function tailProjection(turn: number, angle: number) {
  // Primary and secondary are drawing slots. At the crossover both display
  // identical pixels. Keep the wider lobe on the existing flexible canvas.
  const left = turn > .5;
  const amount = left ? turn : 1 - turn;
  return {
    primary: tailLobe(amount, angle, left),
    secondary: amount < .9 ? tailLobe(1 - amount, angle, !left) : undefined,
  };
}

// Map a point on a painted tile into the trunk's coordinate space.
export function project(p: Point, pivot: readonly number[], t: PartTransform) {
  const x = (p.x - pivot[0]) * t.sx, y = (p.y - pivot[1]) * t.sy;
  const a = t.rotate * Math.PI / 180;
  return {
    x:pivot[0] + t.x + x * Math.cos(a) - y * Math.sin(a),
    y:pivot[1] + t.y + x * Math.sin(a) + y * Math.cos(a),
  };
}

export function unproject(p: Point, pivot: readonly number[], t: PartTransform) {
  if (Math.abs(t.sx) < .001 || Math.abs(t.sy) < .001) return;
  const x = p.x - t.x - pivot[0], y = p.y - t.y - pivot[1];
  const a = t.rotate * Math.PI / 180;
  return {
    x:pivot[0] + (x * Math.cos(a) + y * Math.sin(a)) / t.sx,
    y:pivot[1] + (y * Math.cos(a) - x * Math.sin(a)) / t.sy,
  };
}
