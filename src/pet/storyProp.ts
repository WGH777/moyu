import { curve, type ActingFace } from "./choreography.ts";

// Local to the moving torso, in the same 1311 × 1128 coordinates as the
// mouth, cheek and bell. The decoration never contributes to the hit mask.
const tuck = [0,0,820,0,1530,1];
const pulse = [0,0,335,0,595,1,755,.85,930,1,1340,.76,1560,0];
const drift = [0,0,465,0,740,.23,1080,1];
const rise = [0,0,970,0,1560,1];
const inflate = [0,0,465,0,900,1,1390,.91,1560,1];
const burst = [0,0,1560,0,1880,1];
const floatHeart = [0,0,480,0,1040,1,1340,1.15,1670,.98,1800,1.1,2040,0];
const sendHeart = [0,0,480,0,1160,1];
const heartRise = [0,0,1000,0,2040,1];
const twinkle = [0,0,450,0,680,1,930,.6,1210,0];
const sound = [0,0,210,1,445,.85,690,0];

export function storyPropAt(face: ActingFace, ms: number) {
  if (face==="tidyFlower" && ms>1340 && ms<2170) {
    const t=(ms-1340)/830;
    return {x:523+33*t, y:345-51*t, size:.84*Math.sin(Math.PI*t), pop:0};
  }
  if (face==="bellEcho" && ms>685 && ms<2010) {
    const t=(ms-685)/1325;
    return {x:231-176*Math.sin(Math.PI*t*.73), y:918-481*t,
      size:.78*Math.sin(Math.PI*t)**.55, pop:0};
  }
  if (face === "finWink" && ms > 450 && ms < 1210) {
    const t = (ms-450)/760;
    return { x:738+85*t, y:570-89*t, size:curve(ms,twinkle), pop:0 };
  }
  if (face === "lovePearl" && ms > 480 && ms < 2040) {
    const t = curve(ms, sendHeart), up = curve(ms, heartRise);
    return { x:324-265*t+104*up*up, y:720+187*t*(1-t)-443*up,
      size:curve(ms,floatHeart), pop:0 };
  }
  if (face === "bellDuet") {
    const age = ms < 1360 ? ms-530 : ms-1360;
    if (age > 0 && age < 690) {
      const t = age/690;
      return { x:240-154*t, y:966-110*t, size:curve(age,sound), pop:0 };
    }
  }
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
function glint(c:Context) {
  c.beginPath();
  c.moveTo(0,-92);
  for (let i=0;i<4;i++) {
    c.quadraticCurveTo(10,-10,92,0);
    c.rotate(Math.PI/2);
  }
  c.fillStyle="#ffc139";
  c.fill();
  c.lineWidth=10;
  c.strokeStyle="#fffee5";
  c.stroke();
  c.beginPath();
  c.arc(0,0,17,0,Math.PI*2);
  c.fillStyle="white";
  c.fill();
}

function note(c:Context, second:boolean) {
  c.rotate(second ? .18 : -.19);
  const hue = second ? "#eb628c" : "#279db0";
  c.beginPath();
  c.moveTo(-33,26);
  c.lineTo(-33,-53);
  c.lineTo(53,-68);
  c.lineTo(53,14);
  for (const [color,width] of [["#fffdec",36],[hue,19]] as const) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.stroke();
  }
  for (const [x,y] of [[-52,37],[34,21]]) {
    c.beginPath();
    c.ellipse(x,y,29,21,-.45,0,Math.PI*2);
    c.fillStyle=hue;
    c.fill();
    c.lineWidth=8;
    c.strokeStyle="#fffdec";
    c.stroke();
  }
}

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
  if (face === "finWink" || face === "tidyFlower") glint(c);
  else if (face === "bellEcho") note(c,false);
  else if (face === "bellDuet") note(c,ms>=1360);
  else if (face === "pocketWarmth") heart(c);
  else {
    bubble(c, prop.pop);
    if (face === "lovePearl") {
      c.scale(.64,.64);
      heart(c);
    }
  }
  c.restore();
}
