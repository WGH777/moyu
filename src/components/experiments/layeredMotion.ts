import { holdMs as HOLD_MS } from "../../pet/life.ts";
import { createContactTrack, type Contact } from "../../pet/touchAreas.ts";
import { lingerMs } from "../../pet/habits.ts";

// All coordinates are in the preview's 280px design space, time in milliseconds.
export type Reaction = "relaxed" | "curious" | "content" | "surprised";
type Sample = { x: number; y: number; at: number };

const clamp = (x: number) => Math.max(-1, Math.min(1, x));

export function createLayeredMotion() {
  const contact = createContactTrack();
  let sample: Sample | undefined;
  let stroke = -Infinity;
  let surprise = -Infinity;
  let swept = false;
  let began: number | undefined;
  let travel = 0;
  let nuzzling = false, nextNuzzle = 0;
  let speed = 0;
  let direction = 0;
  let vertical = 0;
  let gazeX = 0;
  let gazeY = 0;
  let phase = 0;
  let energy = 0;
  let turn = 0;
  let rise = 0;
  let tail = 0;
  let left = 0;
  let right = 0;
  let lookX = 0;
  let lookY = 0;
  let lids = 1;

  // A nearby pointer attracts attention without becoming a contact sample.
  function glance(x: number, y: number) {
    leave();
    gazeX = clamp(x);
    gazeY = clamp(y);
  }

  function move(x: number, y: number, at: number, target?:Contact) {
    gazeX = clamp((x - 128) / 75);
    gazeY = clamp((y - 133) / 62);
    const before = sample;
    // Accumulate small moves instead of treating high-frequency input as stillness.
    if (before && at - before.at < 8) return;
    sample = { x, y, at };
    if (!before || at - before.at > HOLD_MS) {
      contact.clear();
      stroke = -Infinity;
      began = undefined;
      nuzzling = false;
      return;
    }
    const dx = x - before.x;
    const dy = y - before.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.5) {
      sample = before;
      return;
    }
    const velocity = 1000 * distance / (at - before.at);
    if (velocity < 8) return;
    speed = Math.min(1, Math.sqrt(velocity / 800));
    direction = dx / distance;
    vertical = -dy / distance;
    // Only the first fast pass in a stroke is unexpected. A pass during
    // cooldown is familiar too, so don't startle halfway through it later.
    if (at - stroke >= HOLD_MS) {
      contact.clear();
      swept = false;
      began = before.at;
      travel = 0;
    }
    contact.accept(target,at);
    travel += distance;
    nuzzling = false;
    if (velocity >= 900 && !swept) {
      swept = true;
      if (at - surprise > 1000) surprise = at;
    }
    stroke = at;
    return true;
  }

  // Sample only on accepted travel. Holding the pointer still, the grace
  // period after movement and a startled sweep cannot qualify a habit.
  function sustainedArea(target:Contact) {
    if (swept || stroke === -Infinity || stroke-surprise<300) return;
    const region=contact.sample(stroke);
    if (region && region.age>=lingerMs && region.area===target.area && region.side===target.side)
      return region.area;
  }

  function leave() {
    contact.clear();
    // A fast pass can cross the whole body between two frames. Let the short
    // startle finish even after the pointer leaves, without extending petting.
    sample = undefined;
    stroke = -Infinity;
    began = undefined;
    nuzzling = false;
    gazeX = gazeY = 0;
  }

  function release() {
    leave();
    surprise = -Infinity;
  }

  function step(now: number, dt: number, allowNuzzle = true) {
    const elapsed = Math.min(60, Math.max(dt, 0));
    const active = now - stroke < HOLD_MS;
    const startled = now - surprise < 300;
    const mood: Reaction = startled ? "surprised" : active ? "content" : sample ? "curious" : "relaxed";
    // One invitation after a sustained gentle stroke, only while the hand
    // stays on the fish. Consume the pause even if another action takes priority.
    const pause = now - stroke - HOLD_MS;
    if (!active && sample && began !== undefined) {
      const duration = stroke - began;
      if (allowNuzzle && !swept && pause < 150 && now >= nextNuzzle &&
        duration >= 1000 && travel >= 36 && travel * 1000 <= 280 * duration) {
        nuzzling = true;
        nextNuzzle = now + 12000;
      }
      began = undefined;
    }
    if (!allowNuzzle || pause >= 1300) nuzzling = false;
    const follow = (from: number, to: number, time: number) =>
      from + (to - from) * (1 - Math.exp(-elapsed / time));

    const strength = active ? speed : 0;
    const response = active ? 95 : 260;
    energy = follow(energy, strength, response);
    rise = follow(rise, vertical * strength, response);
    turn = follow(turn, active ? direction * speed : 0, active ? 82 : 160);
    phase += elapsed * (0.005 + energy * 0.008);
    // Fins lead the turn. The tail follows later, with a shorter kick on fast sweeps.
    const kick = startled ? 9 * Math.sin((now - surprise) * Math.PI / 300) : 0;
    left = follow(left, 7 * turn + 12 * energy * Math.sin(phase + 0.6) - kick, 65);
    right = follow(right, 6 * turn - 11 * energy * Math.sin(phase - 0.4) + kick, 80);
    tail = follow(tail, -12 * turn + 16 * energy * Math.sin(phase - 1.1) + kick, 120);
    lookX = follow(lookX, gazeX * 3.5, 90);
    lookY = follow(lookY, gazeY * 2.5, 105);
    lids = follow(lids, startled ? 1.12 : 1 - 0.48 * energy, 100);
    const settled = !active && !startled && !nuzzling && energy < 0.001 && Math.abs(rise) < 0.001 && Math.abs(turn) < 0.001
      && Math.abs(lookX - gazeX * 3.5) < 0.01 && Math.abs(lookY - gazeY * 2.5) < 0.01
      && Math.abs(lids - 1) < 0.002 && Math.max(Math.abs(left), Math.abs(right), Math.abs(tail)) < 0.03;
    const touch = active && !startled ? contact.sample(now) : undefined;
    return { mood, left, right, tail, lookX, lookY, lids, settled, energy, turn, rise, touch,
      beat: energy * Math.sin(phase), nuzzle: nuzzling };
  }

  return { move, leave, release, glance, step, sustainedArea };
}
