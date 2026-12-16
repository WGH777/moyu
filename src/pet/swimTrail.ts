import { limits, swimDepth, type Point, type Water } from "./swimming.ts";

// A single, bounded stroke in the bay. No pointer IDs, timestamps or paths
// are written to the pet's save. Arc length keeps sparse and dense input alike.
const gap = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y);
export function channel(w: Water) {
  const b = limits(w, swimDepth(w));
  const fit = (n: number, max: number) => Math.max(-max, Math.min(max, n));
  return (p: Point) => ({ x:fit(p.x, b.x), y:fit(p.y, p.y < 0 ? b.up : b.down) });
}

export function heartPath(w: Water) {
  const b = limits(w, swimDepth(w));
  const radius = Math.min(b.x * .93, (b.up+b.down) * .46, 248);
  const cy = (b.down-b.up) / 2;
  return Array.from({length:97}, (_,i) => {
    const t = Math.PI * (1 + i / 48);
    return {
      x:radius * Math.sin(t) ** 3,
      y:cy-radius * (13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)+2.5)/16,
    };
  });
}

export function makeTrail(first: Point) {
  let dots = [first], lengths = [0];
  let cursor = 0;
  function total() { return lengths[lengths.length-1]; }
  function append(p: Point, exact = false) {
    const d = gap(dots[dots.length-1],p);
    if (d < (exact ? .01 : 6)) return false;
    if (dots.length >= 128) {
      // Keep the latest turns intact. Redistribute the travelling point by
      // its segment so reducing a long stroke never sends the fish back.
      const before = lengths;
      const kept = dots.filter((_,i) => i%2 === 0 || i >= 96);
      let travelled = 0, prev = 0;
      lengths = [0];
      for (let j=1; j<kept.length; j++) {
        const next = j <= 48 ? 2*j : j+48;
        const span = gap(kept[j],kept[j-1]);
        travelled += span * Math.max(0, Math.min(1,(cursor-before[prev])/(before[next]-before[prev] || 1)));
        lengths.push(total() + span);
        prev = next;
      }
      cursor = travelled;
      dots = kept;
    }
    lengths.push(total() + d);
    dots.push(p);
    return true;
  }
  function at(d: number) {
    if (d <= 0) return dots[0];
    if (d >= total()) return dots[dots.length-1];
    const j = lengths.findIndex(n => n >= d);
    const a = dots[j-1], b = dots[j];
    const f = (d-lengths[j-1]) / (lengths[j]-lengths[j-1]);
    return { x:a.x + f*(b.x-a.x), y:a.y + f*(b.y-a.y) };
  }
  function advance(ms: number, fish: Point, span: number) {
    // Let the fish catch up to the start and handle corners before advancing.
    const speed = Math.max(125, Math.min(340, span*1.04), total()/9);
    if (gap(fish, at(cursor)) <= Math.max(30,speed*.22)) {
      cursor = Math.min(total(), cursor + speed*ms/1000);
    }
    return at(cursor);
  }
  return {
    append, advance, total, points:() => dots.slice(),
    done:(fish: Point) => cursor >= total() && gap(fish, dots[dots.length-1]) < 4,
    fraction:() => total() > 0 ? cursor/total() : 0,
  };
}
