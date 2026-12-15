import { test } from "node:test";
import assert from "node:assert/strict";
import { createTailCopy, flexibleFin } from "../src/pet/finMotion.ts";
import { tailProjection, unproject } from "../src/pet/swimming.ts";

const pivot = [962,720];
function project(p, t) {
  const a = t.rotate * Math.PI / 180;
  const x = (p.x - pivot[0]) * t.sx, y = (p.y - pivot[1]) * t.sy;
  return { x:pivot[0] + t.x + x*Math.cos(a) - y*Math.sin(a),
    y:pivot[1] + t.y + x*Math.sin(a) + y*Math.cos(a) };
}

test("回正沿用原画位置，中途两侧展开，所有方向都有可触摸的尾鳍", () => {
  assert.deepEqual(tailProjection(0,0), {
    primary:{x:0,y:0,rotate:0,sx:1,sy:1}, secondary:undefined,
  });
  assert.equal(tailProjection(1,0).secondary, undefined);
  const mid = tailProjection(.5,0);
  const tip = {x:1250,y:480};
  assert.ok(project(tip,mid.primary).x > 950);
  assert.ok(project(tip,mid.secondary).x < 205);
  for (const angle of [-28,-10,0,14,28]) {
    for (let i = 0; i <= 200; i++) {
      const { primary, secondary } = tailProjection(i/200, angle);
      assert.ok(Math.abs(primary.sx) > .6 && primary.sy > .65);
      if (secondary) assert.ok(primary.sx * secondary.sx < 0);
      for (const t of [primary,secondary].filter(Boolean)) {
        const restored = unproject(project(tip,t), pivot, t);
        assert.ok(Math.hypot(restored.x-tip.x, restored.y-tip.y) < 1e-8);
      }
    }
  }
});

test("转身过半前后按左右跟踪鳍尖，来回换向不跳边", () => {
  const tip = {x:1210,y:390};
  const previous = new Map();
  for (let step = 0; step <= 400; step++) {
    const turn = .6 - Math.abs(200-step)/1000;
    for (const t of Object.values(tailProjection(turn,-12))) {
      const side = Math.sign(t.sx);
      const point = project(tip,t), prior = previous.get(side);
      if (prior) assert.ok(Math.hypot(point.x-prior.x, point.y-prior.y) < 2);
      previous.set(side,point);
    }
  }
  assert.equal(previous.size,2);
});

function canvas(width, height) {
  const tile = { width, height, style:{}, getContext:()=>ctx };
  const ctx = { canvas:tile, strips:[], copies:0, clearRect(){}, resetTransform(){},
    drawImage(){ this.copies++; },
    setTransform(a,b,c,d,x,y){ this.strips.push({x,y,slope:b}); } };
  return tile;
}

test("触摸坐标跟随实际画出的鳍尖，包含反向胸鳍、末段和跳过重绘的帧", t => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  t.after(() => {
    if (before) Object.defineProperty(globalThis,"document",before);
    else delete globalThis.document;
  });
  globalThis.document = { createElement:()=>canvas(0,0) };
  for (const [width, root, side, margin] of [[481,132,1,48],[242,204,-1,24],[320,55,1,24]]) {
    const ctx = canvas(width,500).getContext("2d");
    const fin = flexibleFin(ctx,root,side,margin);
    assert.equal(fin.draw(-13,0,false),false);
    assert.equal(fin.draw(15,80,false),true);
    assert.equal(fin.offsetAt(root),0);
    const end = side < 0 ? root : width;
    for (const [i,strip] of ctx.strips.entries()) {
      const right = ctx.strips[i+1]?.x ?? end;
      for (const x of [strip.x,(strip.x+right)/2,right]) {
        assert.ok(Math.abs(fin.offsetAt(x)-strip.y-(x-strip.x)*strip.slope) < .00001);
      }
    }
    const tip = side < 0 ? 0 : width, frozen = fin.offsetAt(tip);
    assert.ok(Math.abs(frozen) > 10 && Math.abs(frozen) < margin);
    assert.equal(fin.draw(15.001,80,false),false);
    assert.equal(fin.offsetAt(tip),frozen);
    fin.draw(15,81,true);
    assert.equal(fin.offsetAt(tip),0);
  }
});

test("第二侧只在需要时分配，静止不重画，重现刷新，靠岸释放再出发", () => {
  const copy = createTailCopy(), layer = canvas(0,0), source = canvas(481,994);
  const ctx = layer.getContext("2d");
  copy.hide(true);
  assert.equal(layer.width,0);
  assert.ok(copy.paint(layer,source,false));
  assert.equal(ctx.globalCompositeOperation,"copy");
  assert.equal(layer.width,source.width);
  assert.equal(layer.height,source.height);
  copy.paint(layer,source,false);
  assert.equal(ctx.copies,1);
  copy.paint(layer,source,true);
  assert.equal(ctx.copies,2);
  copy.hide(false);
  assert.equal(layer.style.display,"none");
  copy.paint(layer,source,false);
  assert.equal(ctx.copies,3);
  copy.hide(true);
  assert.deepEqual([layer.width,layer.height],[0,0]);
  assert.ok(copy.paint(layer,source,false));
  assert.equal(ctx.copies,4);
  assert.equal(layer.style.display,"block");
});

test("辅助图层不可用时保留主尾鳍，不每帧重试，下次游泳可以恢复", () => {
  const copy = createTailCopy(), layer = canvas(0,0), source = canvas(481,994);
  const ctx = layer.getContext("2d");
  let calls = 0;
  layer.getContext = () => ++calls === 1 ? null : ctx;
  for (let i=0; i<60; i++) {
    assert.equal(copy.paint(layer,source,true),false);
    copy.hide(false);
  }
  assert.equal(calls,1);
  assert.deepEqual([layer.width,layer.height],[0,0]);
  assert.deepEqual([source.width,source.height],[481,994]);
  copy.hide(true);
  assert.equal(copy.paint(layer,source,true),true);
  assert.equal(calls,2);
});
