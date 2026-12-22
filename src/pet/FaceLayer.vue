<script setup lang="ts">
import { ref } from "vue";
import { closedFaceCache } from "./closedFace";
import type { Pose, Stroke } from "./choreography";

const surface = ref<HTMLCanvasElement>();
type Context = CanvasRenderingContext2D;
const rad = Math.PI / 180;
const ink = "#702211";
const eyes = [
  { x:232, y:577, scale:.83, side:-1, rx:111, ry:130, top:"#fff0dd", bottom:"#ffcfb9",
    cut:new Path2D("M146 631 C138 561 189 484 242 476 C326 462 322 654 246 665 Q174 680 146 631 Z") },
  { x:582, y:673, scale:1, side:1, rx:158, ry:139, top:"#ffe3ce", bottom:"#ffab99",
    cut:new Path2D("M470 701 C473 601 558 532 628 576 Q697 613 705 728 Q648 806 529 761 Q478 742 470 701 Z") },
];
const gleam = new Path2D("M-15 -96 Q0 -32 65 -17 Q5 1 -14 70 Q-28 0 -86 -15 Q-28 -29 -15 -96");
const spiral = new Path2D("M0 0 q7 -24 23 -7 c24 33 -42 59 -58 10 c-17 -66 86 -75 90 -8 c5 96 -135 92 -128 -4 C-70 -122 82 -115 84 3");
const drop = new Path2D("M37 76 q35 -24 57 -14 q-12 19 3 51 c12 50 -49 47 -37 7 Q70 91 37 76");
let layers: ReturnType<typeof prepare> | undefined;

function spot(c: Context, x: number, y: number, w: number, h: number, color: string, edge: number) {
  c.save();
  c.translate(x, y);
  c.scale(w, h);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(edge, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function tile(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建面部图层");
  return ctx;
}

function prepare(image: HTMLImageElement) {
  // Cache the feathered skin and the two untouched irises just once.
  const skin = tile(720, 600);
  skin.translate(-72, -320);
  const pupils = eyes.map(({ x, y, cut, rx, ry, top, bottom }) => {
    const patch = tile(340, 320);
    patch.translate(170, 160);
    const shade = patch.createLinearGradient(0, -110, 0, 110);
    shade.addColorStop(0, top);
    shade.addColorStop(.64, top);
    shade.addColorStop(1, bottom);
    patch.fillStyle = shade;
    patch.fillRect(-170, -160, 340, 320);
    patch.globalCompositeOperation = "destination-in";
    patch.rotate(17 * rad);
    spot(patch, 0, 0, rx, ry, "#ffffff", .77);
    skin.drawImage(patch.canvas, x - 170, y - 160);
    const iris = tile(300, 280);
    iris.translate(150 - x, 140 - y);
    iris.clip(cut);
    iris.drawImage(image, 0, 0);
    return iris.canvas;
  });
  spot(skin, 355, 711, 88, 92, "#fff0e1", .68);
  return { skin:skin.canvas, pupils };
}

function eye(c: Context, i: number, p: Pose, gazeX: number, gazeY: number, lid: number, clock: number) {
  if (!layers) return;
  const { x, y, scale, side } = eyes[i];
  const open = Math.min(1.11, (i ? p.near : p.far) * lid);
  const shut = Math.max(0, 1 - open);
  const arc = 70 * p.arch * shut;
  c.save();
  c.translate(x, y);
  c.rotate(15 * rad);
  c.scale(scale, scale);
  // Sweep a curved eyelid over the original painted iris. The eye stays round.
  c.save();
  c.beginPath();
  const top = -65 * open;
  const curve = arc - 185 * open;
  c.moveTo(-124, top);
  c.quadraticCurveTo(0, curve, 124, top);
  c.lineTo(124, 70 * open);
  c.quadraticCurveTo(0, arc + 172 * open, -124, 70 * open);
  c.clip();
  c.save();
  c.scale(1 / scale, 1 / scale);
  c.rotate(-15 * rad);
  if (open > 1) c.scale(1, open);
  c.drawImage(layers.pupils[i], -150 + gazeX, -140 + gazeY);
  c.restore();
  if (p.star > .001) {
    c.save();
    c.globalAlpha = p.star;
    const size = .88 + .14 * Math.sin(clock / 140 + i);
    c.scale(size, size);
    c.rotate(.13 * Math.sin(clock / 240));
    c.fillStyle = "#fff8a9"; c.fill(gleam);
    c.strokeStyle = "#ffbd26"; c.lineWidth = 7; c.stroke(gleam);
    c.restore();
  }
  if (p.spiral > .001) {
    c.save();
    c.globalAlpha = p.spiral;
    c.rotate(clock / 270);
    c.fillStyle = "#fffbdf";
    c.beginPath(); c.arc(0, 0, 100, 0, 2 * Math.PI); c.fill();
    c.strokeStyle = "#87391d"; c.lineWidth = 16; c.stroke(spiral);
    c.restore();
  }
  c.restore();
  c.scale(side, 1);
  if (shut > .001) {
    c.save();
    c.globalAlpha = Math.min(1, shut * 1.65);
    // Draw the middle 73% of the same quadratic used for the aperture.
    const edge = top + .235 * (curve - top);
    const centre = curve - .235 * (curve - top);
    c.translate(0, edge);
    c.strokeStyle = ink;
    c.lineWidth = 10 + 9 * shut;
    c.beginPath(); c.moveTo(-90, 0); c.quadraticCurveTo(0, centre - edge, 90, 0); c.stroke();
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(85, 0); c.lineTo(105, -10); c.stroke();
    c.restore();
  }
  if (Math.abs(p.brow) > .001) {
    c.save();
    c.globalAlpha = Math.abs(p.brow);
    c.strokeStyle = "#883418"; c.lineWidth = 14;
    c.beginPath(); c.moveTo(-76, -116 - 27 * p.brow);
    c.quadraticCurveTo(-26, -101, 68, -127 + 24 * p.brow); c.stroke();
    c.restore();
  }
  if (p.tears > .001) {
    const t = (clock / 1450 + i * .46) % 1;
    c.globalAlpha = p.tears * Math.sin(Math.PI * t);
    c.translate(0, 65 * t * t);
    c.fillStyle = "#bcecff"; c.fill(drop);
    c.lineWidth = 6; c.strokeStyle = "white"; c.stroke(drop);
  }
  c.restore();
}

function mouth(c: Context, p: Pose) {
  const { width:w, bend:b, pout:k } = p;
  const h = p.gape * .5;
  c.save();
  c.translate(355 - 14 * k, 711);
  c.rotate(15 * rad);
  // The smile, frown, open jaw and pursed lips share one continuous contour.
  const y = -h * .76 - b * .46;
  c.beginPath(); c.moveTo(-w, y - 22 * k);
  c.quadraticCurveTo(16 * k, y + 2 * b - 18 * k, w - 7 * k, y);
  const bottom = y + (8 * h + 4 * b) / 3 + 21 * k;
  const taper = w * Math.max(0, 1 - h / 26) * (1 - k) * 2 / 3;
  c.bezierCurveTo(w - taper + 6 * k, bottom, -w + taper, bottom, -w, y + 22 * k);
  const g = c.createLinearGradient(0, y, 0, y + Math.max(1, 1.55 * h + b));
  g.addColorStop(0, "#861907"); g.addColorStop(.45, "#cd3834"); g.addColorStop(1, "#ff9e87");
  c.fillStyle = g; c.fill();
  c.strokeStyle = "#b93923"; c.lineWidth = 8 - Math.min(4, h * .12); c.stroke();
  c.restore();
}

let neutralDrawn = false;
let unchangedClosedFace = closedFaceCache();
function init(image: HTMLImageElement) {
  layers = prepare(image);
  unchangedClosedFace = closedFaceCache();
  neutralDrawn = false;
}

function draw(p: Pose, input: Stroke, blink: number, clock: number, neutral: boolean, scale: number) {
  const canvas = surface.value;
  if (!layers || !canvas) return;
  if (canvas.width !== 720 * scale) {
    canvas.width = 720 * scale;
    canvas.height = 600 * scale;
    // Resizing clears even a cached neutral or sleeping face.
    neutralDrawn = false;
    unchangedClosedFace = closedFaceCache(scale);
  }
  if (neutral && neutralDrawn) return;
  const c = canvas.getContext("2d");
  if (!c) return;
  neutralDrawn = neutral;
  if (unchangedClosedFace(p)) return;
  c.clearRect(0, 0, canvas.width, canvas.height);

  c.save();
  c.scale(scale, scale);
  c.drawImage(layers.skin, 0, 0);
  c.translate(-72, -320);
  c.lineCap = "round";
  c.lineJoin = "round";
  for (let i = 0; i < 2; i++) {
    // Looking at the bell brings the pupils slightly together. A distant
    // mouse or swim target should not pull them apart during that glance.
    const gazeX = input.lookX * 3.5 * (1 - p.peer) + p.glance - eyes[i].side * p.peer * 14;
    const gazeY = input.lookY * 3.5 * (1 - p.peer) + p.peer * 18 + p.glanceY;
    eye(c, i, p, gazeX, gazeY, blink * input.lids, clock);
  }
  mouth(c, p);
  if (p.blush > .001) {
    c.globalAlpha = p.blush;
    spot(c, 187, 695, 79, 62, "#ff39578a", 0);
    spot(c, 605, 819, 127, 71, "#ff39578a", 0);
  }
  c.restore();
}
function stamp(context:Context) {
  if (!surface.value?.getContext("2d")) throw new Error("无法绘制表情");
  context.drawImage(surface.value,72,320,720,600);
}
defineExpose({ init, draw, stamp });
</script>

<template>
  <canvas ref="surface" width="720" height="600" aria-hidden="true" />
</template>
<style scoped>
canvas { position:absolute; left:calc(72 / 1311 * 100%); top:calc(320 / 1128 * 100%); width:calc(720 / 1311 * 100%); height:calc(600 / 1128 * 100%); }
</style>
