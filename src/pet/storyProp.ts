import { curve, type ActingFace } from "./choreography.ts";

// Local to the moving torso, in the same 1311 × 1128 coordinates as the
// mouth, cheek and bell. The decoration never contributes to the hit mask.
const tuck = [0,0,820,0,1530,1];
const pulse = [0,0,335,0,595,1,755,.85,930,1,1340,.76,1560,0];
const drift = [0,0,465,0,740,.23,1080,1];
const rise = [0,0,970,0,1560,1];
const inflate = [0,0,465,0,900,1,1390,.91,1560,1];
const burst = [0,0,1560,0,1880,1];

export function storyPropAt(face: ActingFace, ms: number) {
  if (face === "pocketWarmth" && ms > 335 && ms < 1560) {
    const t = curve(ms, tuck);
    return { x: 610 - 292 * t, y: 816 + 140 * t - 200 * t * (1 - t),
      size: curve(ms, pulse), pop: 0 };
  }
  if (face === "oneMoreBubble" && ms > 465 && ms < 1880) {
    // Clear the far eye before rising, even when the head tilts.
    const t = curve(ms, drift), up = curve(ms, rise);
    return { x: 325 - 270 * t + 55 * up * up, y: 720 + 165 * t * (1-t) - 22 * t - 408 * up,
      size: curve(ms, inflate), pop: curve(ms, burst) };
  }
}

type Context = CanvasRenderingContext2D;
function heart(c: Context) {
  const pink = c.createLinearGradient(0,-52,0,58);
  pink.addColorStop(0,"#ff99ac");
  pink.addColorStop(1,"#ed3659");
  c.beginPath();
  c.moveTo(0,62);
  c.bezierCurveTo(-20,44,-96,-9,-55,-48);
  c.quadraticCurveTo(-25,-74,0,-39);
  c.bezierCurveTo(35,-83,89,-44,58,7);
  c.quadraticCurveTo(44,29,0,62);
  c.fillStyle = pink;
  c.fill();
  c.lineWidth = 9;
  c.strokeStyle = "#fff8d9";
  c.stroke();
  c.beginPath();
  c.moveTo(-46,-25);
  c.quadraticCurveTo(-42,-38,-30,-37);
  c.stroke();
}

function bubble(c: Context, pop: number) {
  if (pop > 0) {
    c.globalAlpha = 1 - pop;
    c.beginPath();
    c.arc(0,0,73 + 26 * pop,0,2*Math.PI);
    c.lineWidth = 9;
    c.strokeStyle = "#f0ffff";
    c.globalAlpha *= Math.max(0,1 - 4 * pop);
    c.stroke();
    c.globalAlpha = 1 - pop;
    for (let i=0; i<7; i++) {
      c.rotate(2 * Math.PI / 7);
      c.beginPath();
      c.moveTo(0, 36 + 61 * pop);
      c.lineTo(0, 84 + 29 * pop);
      c.lineWidth = 15 - 9 * pop;
      c.strokeStyle = i % 2 ? "#fff" : "#fff8ba";
      c.stroke();
    }
    return;
  }
  const water = c.createRadialGradient(-9,-8,9,0,0,76);
  water.addColorStop(0,"#d0f8ff4d");
  water.addColorStop(.69,"#62d9ffdd");
  water.addColorStop(1,"#ada6ffef");
  c.beginPath();
  c.arc(0,0,74,0,2*Math.PI);
  c.fillStyle = water;
  c.fill();
  c.lineWidth = 9;
  c.strokeStyle = "#f7ffff";
  c.stroke();
  c.beginPath();
  c.arc(0,0,52,3.52,4.47);
  c.lineWidth = 12;
  c.stroke();
  c.beginPath();
  c.arc(0,0,56,.56,1.3);
  c.strokeStyle = "#ffe8af";
  c.lineWidth = 7;
  c.stroke();
}

// Allocate just one small tile while the story is mounted. Drive it with
// the pose clock so that hiding, pausing or interrupting freezes both.
export function drawStoryProp(canvas: HTMLCanvasElement, face: ActingFace, ms: number, scale: number) {
  const prop = storyPropAt(face, ms);
  if (!prop) {
    if (canvas.style.display !== "none") canvas.style.display = "none";
    return;
  }
  const side = 240;
  if (canvas.width !== side * scale) canvas.width = canvas.height = side * scale;
  const c = canvas.getContext("2d");
  if (!c) return;
  canvas.style.display = "block";
  canvas.style.transform = `translate(${prop.x / side * 100 - 50}%,${prop.y / side * 100 - 50}%)`;
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(scale * prop.size, scale * prop.size);
  c.lineJoin = c.lineCap = "round";
  if (face === "pocketWarmth") heart(c);
  else bubble(c, prop.pop);
  c.restore();
}
