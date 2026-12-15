// Vite development page only. Exercise the real rig, with a deterministic
// animation clock and no random blink. No profile, pointer or screen data.
import { createApp, h, onMounted, shallowRef } from "vue";
import Fish from "../src/components/experiments/TuantuanIdlePreview.vue";
import { createSwim } from "../src/pet/swimming.ts";

const mode = new URLSearchParams(location.search).get("mode");
const left = mode === "left";
const fixed = mode !== "right" && !left;
const samples = fixed ? [0,.15,.25,.35,.4,.45,.5,.55,.65,.75,.85,1]
  : [1,34,67,100,117,134,150,167,200,250,350,510];
const output = document.querySelector("output");

function timeline(end) {
  let tick = -1;
  const count = Math.ceil(end/16.67);
  return Object.assign(new EventTarget(), {
    document, performance, setTimeout(){ return 0; }, clearTimeout(){}, cancelAnimationFrame(){},
    requestAnimationFrame(cb) {
      const i = ++tick;
      if (i <= count) queueMicrotask(() => cb(20 + end*i/count));
      return i+1;
    },
  });
}

function route(turn) {
  if (fixed) return () => ({turn,drive:.18,beat:1.8,bank:0,brake:0,gazeX:.95,gazeY:0,pitch:0});
  const fish = createSwim({width:1363,height:656,centreY:354,fish:430},{x:0,y:0});
  fish.guide({x:420,y:-100});
  let elapsed = 0;
  return dt => {
    if (left && elapsed < 400 && elapsed + dt >= 400) {
      fish.step(400-elapsed);
      fish.guide({x:-420,y:100});
      dt -= 400-elapsed;
      elapsed = 400;
    }
    elapsed += dt;
    return fish.step(dt);
  };
}

function place(ctx, node) {
  const style = getComputedStyle(node);
  const [x,y] = style.transformOrigin.split(' ').map(parseFloat);
  ctx.translate(parseFloat(style.left) + x, parseFloat(style.top) + y);
  if (style.transform !== "none") {
    const t = new DOMMatrix(style.transform);
    ctx.transform(t.a,t.b,t.c,t.d,t.e,t.f);
  }
  ctx.translate(-x,-y);
}
function measure(el, actor) {
  const rig = el.querySelector(".rig");
  const rect = rig.parentElement.getBoundingClientRect();
  const bitmap = document.createElement("canvas");
  const w = bitmap.width = Math.round(rect.width);
  const h = bitmap.height = Math.round(rect.height);
  const ctx = bitmap.getContext("2d", {willReadFrequently:true});
  place(ctx, rig);
  const layers = [...rig.querySelectorAll(":scope > canvas")];
  // Both versions end with dorsal, two pectorals, torso and face.
  const n = layers.length - 5;
  if (n !== 1 && n !== 2) throw new Error("图层结构变化，请复查取样范围");
  function alpha(tiles) {
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0,0,w,h);
    ctx.restore();
    for (const tile of tiles) {
      const style = getComputedStyle(tile);
      if (!tile.width || style.display === "none") continue;
      ctx.save();
      place(ctx,tile);
      ctx.drawImage(tile,0,0,parseFloat(style.width),parseFloat(style.height));
      ctx.restore();
    }
    return ctx.getImageData(0,0,w,h).data;
  }
  const tail = alpha(layers.slice(0,n)), rest = alpha(layers.slice(n));
  const at = (x,y) => 4*(y*w+x)+3;
  let visible = 0, contact = 0, miss = 0, blank = 0, extra = 0;
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const index = at(x,y);
    if (tail[index] >= 192 && rest[index] <= 32) visible++;
    if (x<2 || y<2 || x>=w-2 || y>=h-2 || x%3 || y%3) continue;
    // Ignore mixed or translucent edges in a 5 by 5 neighbourhood.
    let floor = 255, ceil = 0;
    for (let a=-2; a<=2; a++) for (let b=-2; b<=2; b++) {
      const i = at(x+a,y+b);
      const v = Math.max(tail[i],rest[i]);
      floor = Math.min(floor,v);
      ceil = Math.max(ceil,v);
    }
    if (floor < 200 && ceil > 16) continue;
    const hit = actor.hit({clientX:rect.left+x+.5,clientY:rect.top+y+.5});
    if (floor >= 200) {
      contact++;
      if (!hit) miss++;
    } else {
      blank++;
      if (hit) extra++;
    }
  }
  bitmap.width = bitmap.height = 0;
  return {visible,contact,miss,blank,extra};
}

const actors = [], drivers = samples.map(route);
const start = performance.now();
function report() {
  const cells = [...document.querySelectorAll("section")];
  if (cells.length !== samples.length || !cells.every(el => el.querySelector("img.hidden") && el.querySelector(".rig").style.transform)) {
    if (performance.now()-start < 20000) requestAnimationFrame(report);
    else output.textContent = "未完成，检查原画是否载入、页面是否可见和系统减少动态设置。";
    return;
  }
  const rows = cells.map((el,i) => measure(el,actors[i]));
  const sum = key => rows.reduce((total,row) => total + row[key],0);
  const absent = rows.filter(row => row.visible === 0).length;
  const result = !absent && !sum("miss") && !sum("extra") && sum("contact") && sum("blank") ? "通过" : "需复查";
  output.textContent = result + " · 尾鳍不可见 " + absent + "/" + rows.length +
    " · 漏触 " + sum("miss") + "/" + sum("contact") + " · 误触 " + sum("extra") + "/" + sum("blank");
  rows.forEach((r,i) => {
    const line = document.createElement("small");
    line.textContent = "尾鳍像素 " + r.visible + " · 漏触 " + r.miss + " · 误触 " + r.extra;
    cells[i].append(line);
  });
}

createApp({
  setup() {
    const hosts = shallowRef([]);
    onMounted(() => {
      hosts.value = samples.map(t => timeline(fixed ? 420 : t + (left ? 400 : 0)));
      requestAnimationFrame(report);
    });
    return () => samples.map((t,i) => h("section",{key:i},[
      fixed ? Math.round(100*t)+"%" : t+" ms",
      h("article", [h(Fish, {companion:true,ref:el=>actors[i]=el,screen:hosts.value[i],navigate:drivers[i]})]),
    ]));
  },
}).mount("#grid");
