// Sample earlier joint angles at increasing distances from the root. When
// a stroke reverses, the base turns first and the tip finishes the last beat.
interface Sample { time: number; angle: number }
export function angleTrail(delay: number) {
  const samples: Sample[] = [];
  function push(time: number, angle: number) {
    const last = samples[samples.length - 1];
    if (last && (time < last.time || time - last.time > delay)) samples.length = 0;
    if (last && last.time === time) last.angle = angle;
    else samples.push({ time, angle });
    while (samples.length > 2 && samples[1].time < time - delay) samples.shift();
  }
  function deflection(distance: number, reach: number, limit: number) {
    const latest = samples[samples.length - 1];
    if (!latest || distance <= 0) return 0;
    const u = Math.min(1, distance / reach);
    const t = latest.time - delay * u;
    let i = samples.length - 1;
    while (i > 0 && samples[i - 1].time >= t) i--;
    const b = samples[i], a = samples[Math.max(0, i - 1)];
    const f = a === b ? 0 : (t - a.time) / (b.time - a.time);
    const past = a.angle + (b.angle - a.angle) * f;
    const offset = reach * u * Math.sin((past - latest.angle) * Math.PI / 180);
    return limit * Math.tanh(offset / limit);
  }
  return { push, deflection, clear: () => { samples.length = 0; } };
}

export const finMargin = { tail: 48, left: 24, right: 24, dorsal: 0, torso: 0 };

export function flexibleFin(ctx: CanvasRenderingContext2D, root: number, side: number, margin: number,
  artwork: { width: number; height: number } = ctx.canvas, history?: ReturnType<typeof angleTrail>) {
  const { width, height } = artwork;
  const { width: cols, height: rows } = ctx.canvas;
  const reach = side > 0 ? width - root : root;
  const original = document.createElement("canvas");
  original.width = cols;
  original.height = rows;
  const snapshot = original.getContext("2d");
  if (!snapshot) throw new Error("无法缓存鱼鳍");
  snapshot.drawImage(ctx.canvas, 0, 0);
  const trail = history ?? angleTrail(reach > 280 ? 225 : 145);
  const from = side > 0 ? root : 0;
  const to = side > 0 ? width : root;
  const step = Math.ceil(reach / 12);
  const points = new Float32Array(Math.ceil(reach / step) + 1);
  const drawn = new Float32Array(points.length);
  // Simulate in artwork units. Round shared strip boundaries once in the
  // bitmap so a partial redraw never clears part of a neighbouring strip.
  const edges = Int32Array.from(points, (_, i) => Math.round(Math.min(to, from + i*step) * cols / width));
  if (side > 0) edges[0] = Math.ceil(root * cols / width);
  else edges[edges.length-1] = Math.floor(root * cols / width);
  const scaleY = rows / height;
  // Accumulate motion against the last drawn curve in bitmap pixels.
  const tolerance = .35 / scaleY;
  let bent = false;

  function draw(angle: number, time: number, still: boolean) {
    if (still) {
      trail.clear();
      if (bent) {
        ctx.clearRect(0, 0, cols, rows);
        ctx.drawImage(original, 0, 0);
        drawn.fill(0);
        bent = false;
      }
      return false;
    }
    trail.push(time, angle);
    // Render adjoining affine segments from the clean texture, never from
    // the previous frame. Keep the original pixels behind the root intact.
    let dirty = false;
    let first = points.length, last = -1;
    for (let i = 0; i < points.length; i++) {
      const x = Math.min(to, from + i * step);
      points[i] = side * trail.deflection((x - root) * side, reach, margin - 2);
      const change = Math.abs(points[i] - drawn[i]);
      if (change > tolerance) dirty = true;
      // On a redraw, also update joints past a quarter of the limit.
      // This keeps small changes from triggering more tail copies later.
      if (change > tolerance / 4) {
        first = Math.min(first, i);
        last = i;
      }
    }
    // Subpixel changes accumulate against the last drawn shape. Rotation
    // still runs every frame, including very slow breathing during sleep.
    if (!dirty) return false;
    // Each moved joint affects both adjacent strips. Keep the outer seam
    // anchored to the pixels that remain on the canvas, also for hit tests.
    for (let i = first; i <= last; i++) drawn[i] = points[i];
    const start = Math.max(0, first - 1);
    const end = Math.min(points.length - 1, last + 1);
    ctx.clearRect(edges[start], 0, edges[end]-edges[start], rows);
    for (let i = start; i < end; i++) {
      const x = edges[i], w = edges[i+1] - x;
      ctx.setTransform(1, (drawn[i+1] - drawn[i]) * scaleY / w, 0, 1, x, drawn[i] * scaleY);
      ctx.drawImage(original, x, 0, w, rows, 0, 0, w, rows);
    }
    ctx.resetTransform();
    bent = true;
    return true;
  }

  // Hit testing undoes exactly the shear of the last *drawn* strip. Using
  // the newer trail here would move the hit zone during a skipped redraw.
  function offsetAt(x: number) {
    const pixel = x * cols / width;
    if (!bent || pixel < edges[0] || pixel > edges[edges.length-1]) return 0;
    let i = 0;
    while (pixel > edges[i+1]) i++;
    const t = (pixel - edges[i]) / (edges[i+1] - edges[i]);
    return drawn[i] + (drawn[i + 1] - drawn[i]) * t;
  }
  return { draw, offsetAt, trail };
}

// During a turn the two lobes share the same painted rays and delayed tip.
// No second bitmap is needed at rest or in the native window. Keep the
// allocation through repeated turns in one swim, then release it on docking.
export function createTailCopy() {
  let ctx: CanvasRenderingContext2D | undefined;
  let visible = false;
  let unavailable = false;
  function paint(tile: HTMLCanvasElement, source: HTMLCanvasElement, dirty: boolean) {
    if (unavailable) return false;
    if (!ctx) {
      tile.width = source.width;
      tile.height = source.height;
      ctx = tile.getContext("2d") ?? undefined;
      if (!ctx) {
        // Keep the primary fan. Retry next swim, not every frame.
        tile.width = tile.height = 0;
        unavailable = true;
        return false;
      }
      ctx.globalCompositeOperation = "copy";
    }
    if (!visible || dirty) ctx.drawImage(source, 0, 0);
    if (!visible) tile.style.display = "block";
    visible = true;
    return true;
  }
  function hide(release: boolean) {
    if (release) unavailable = false;
    if (!ctx) return;
    if (visible) ctx.canvas.style.display = "none";
    visible = false;
    if (release) {
      ctx.canvas.width = ctx.canvas.height = 0;
      ctx = undefined;
    }
  }
  return { paint, hide };
}
