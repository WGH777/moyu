import { test } from "node:test";
import assert from "node:assert/strict";
import { angleTrail, createTailCopy, flexibleFin } from "../src/pet/finMotion.ts";
import { createPerformance, joints } from "../src/pet/choreography.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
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
  const ctx = { canvas:tile, strips:[], copies:0, resetTransform(){},
    clearRect(x,y,w,h){ this.cleared = {x,y,w,h}; },
    drawImage(image,x,y,w){
      this.copies++;
      if (w !== undefined) this.strips.at(-1).w = w;
    },
    setTransform(a,b,c,d,x,y){ this.strips.push({x,y,slope:b}); } };
  return tile;
}

function mockCanvas(t) {
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  t.after(() => {
    if (before) Object.defineProperty(globalThis,"document",before);
    else delete globalThis.document;
  });
  globalThis.document = { createElement:()=>canvas(0,0) };
}

// Name, canvas dimensions, root, direction, margin and tip delay in ms.
const fins = [
  ["tail",481,994,132,1,48,225],
  ["left",242,375,204,-1,24,145],
  ["right",320,422,55,1,24,145],
];

test("触摸坐标跟随实际画出的鳍尖，包含反向胸鳍、末段和跳过重绘的帧", t => {
  mockCanvas(t);
  for (const [,width,height,root,side,margin] of fins) {
    const ctx = canvas(width,height).getContext("2d");
    const fin = flexibleFin(ctx,root,side,margin);
    assert.equal(fin.draw(-13,0,false),false);
    assert.equal(fin.draw(15,80,false),true);
    assert.equal(fin.offsetAt(root),0);
    for (const strip of ctx.strips) {
      const right = strip.x + strip.w;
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

test("反复换向只清除重画区，保留段和新段共用接缝，命中与实际弯曲一致", t => {
  mockCanvas(t);
  for (const [name,width,height,root,side,margin,delay] of fins) {
    const ctx = canvas(width,height).getContext("2d");
    const fin = flexibleFin(ctx,root,side,margin), trail = angleTrail(delay);
    const from = side > 0 ? root : 0, to = side > 0 ? width : root;
    const step = Math.ceil((to-from)/12), painted = new Map();
    let partial = 0;
    for (let frame=0; frame<300; frame++) {
      const time = frame * 1000/60;
      const angle = frame < 240 ? 3*Math.sin(time/430) : 24*Math.sin(time/75);
      ctx.strips.length = 0;
      ctx.cleared = undefined;
      trail.push(time,angle);
      const dirty = fin.draw(angle,time,false);
      assert.equal(dirty,!!ctx.cleared);
      assert.equal(dirty,!!ctx.strips.length);
      if (dirty) {
        let x = ctx.cleared.x;
        assert.equal((x-from)%step,0);
        for (const strip of ctx.strips) {
          assert.equal(strip.x,x);
          assert.equal(strip.w,Math.min(step,to-x));
          painted.set(x,strip);
          x += strip.w;
        }
        assert.deepEqual(ctx.cleared,{x:ctx.strips[0].x,y:0,w:x-ctx.strips[0].x,h:height});
        assert.ok(ctx.cleared.x >= from && x <= to);
        if (ctx.cleared.w < to-from) partial++;
      }
      // Retain the old transforms outside the cleared region. Both sides
      // of a shared edge must agree with the same hit-test coordinate.
      for (let x=from; x<to; x+=step) {
        const strip = painted.get(x);
        const end = Math.min(to,x+step);
        for (const p of [x,end]) {
          const actual = strip ? strip.y + (p-x)*strip.slope : 0;
          assert.ok(Math.abs(fin.offsetAt(p)-actual) < 1e-5,name);
          const target = side*trail.deflection((p-root)*side,to-from,margin-2);
          assert.ok(Math.abs(actual-target) <= .35001,name);
        }
      }
    }
    assert.ok(partial > 0,name);
  }
});

test("桌宠缩小鳍片画布时限制鳍尖误差，接缝与命中共用像素边界", t => {
  mockCanvas(t);
  for (const divisor of [2,3]) {
    for (const [name,width,height,root,side,margin] of fins) {
      const full = flexibleFin(canvas(width,height).getContext("2d"),root,side,margin);
      const w = Math.ceil(width/divisor), h = Math.ceil(height/divisor);
      const ctx = canvas(w,h).getContext("2d");
      const fin = flexibleFin(ctx,root,side,margin,{width,height});
      const tip = side === 1 ? width : 0;
      let area = 0, changes = 0, idle = 0, fullIdle = 0;
      for (let frame=0; frame<300; frame++) {
        const time = frame*1000/60;
        const angle = frame < 180 ? 3*Math.sin(time/430) : 24*Math.sin(time/75);
        ctx.strips.length = 0;
        ctx.cleared = undefined;
        const dirty = fin.draw(angle,time,false);
        const fullDirty = full.draw(angle,time,false);
        if (frame < 180) {
          if (dirty) idle++;
          if (fullDirty) fullIdle++;
        }
        assert.equal(fin.offsetAt(root),0);
        assert.ok(Math.abs(fin.offsetAt(tip)-full.offsetAt(tip)) <= .35*(1+divisor)+1e-5,name);
        if (!dirty) {
          assert.equal(ctx.cleared,undefined);
          continue;
        }
        changes++;
        const box = ctx.cleared;
        assert.equal(box.h,h);
        area += box.w*box.h;
        let x = box.x;
        for (const strip of ctx.strips) {
          assert.equal(strip.x,x);
          assert.ok(Number.isInteger(x) && Number.isInteger(strip.w) && strip.w>0);
          for (const u of [0,.5,1]) {
            const at = x+strip.w*u;
            const actual = strip.y+strip.slope*strip.w*u;
            assert.ok(Math.abs(fin.offsetAt(at*width/w)*h/height-actual)<1e-5,name);
          }
          x += strip.w;
        }
        assert.equal(x,box.x+box.w);
        assert.ok(x<=w && box.x>=0);
      }
      assert.ok(changes>50 && area>0);
      assert.ok(idle>0 && idle<fullIdle,name);
      fin.draw(0,5000,true);
      assert.equal(fin.offsetAt(tip),0);
      assert.deepEqual(ctx.cleared,{x:0,y:0,w,h});
    }
  }
});

test("拖过缩放不同的屏幕时，尾鳍继续上一个动作，不因换画布而瞬间绷直", t => {
  mockCanvas(t);
  const make = (w,h,trail) => flexibleFin(canvas(w,h).getContext("2d"),132,1,48,{width:481,height:994},trail);
  const steady = make(481,994);
  let moving = make(241,497);
  for (let i=0; i<40; i++) {
    if (i===10) moving = make(481,994,moving.trail);
    if (i===25) moving = make(241,497,moving.trail);
    const time = i*16, angle = 18*Math.sin(time/118);
    steady.draw(angle,time,false);
    moving.draw(angle,time,false);
    if (i===10 || i===25) assert.ok(Math.abs(moving.offsetAt(481))>10);
    assert.ok(Math.abs(steady.offsetAt(481)-moving.offsetAt(481))<=.35);
  }
});

test("十秒待机和入睡时减少鳍片绘制，保留尾尖与左右胸鳍的动作", t => {
  mockCanvas(t);
  // Total canvas updates on 6758a84 for each fixed 600-step sequence.
  for (const [face,baseline] of [["normal",1345],["sleep",593]]) {
    const track = createPerformance(), motion = createLayeredMotion();
    const layers = fins.map(([name,w,h,root,side,margin]) => {
      const ctx = canvas(w,h).getContext("2d");
      return { name,ctx,fin:flexibleFin(ctx,root,side,margin),updates:0 };
    });
    for (let i=0; i<600; i++) {
      const dt = 1000/60;
      const { pose,phase,clock } = track.step(face,dt);
      const angles = joints(pose,phase,motion.step(clock,dt));
      for (const layer of layers) {
        if (layer.fin.draw(angles[layer.name],clock,false)) layer.updates++;
      }
    }
    const updates = layers.reduce((n,layer) => n+layer.updates,0);
    const draws = layers.reduce((n,layer) => n+layer.ctx.copies,0);
    t.diagnostic(`${face} · 画布更新 ${updates} 次，分段绘制 ${draws} 次`);
    for (const layer of layers) assert.ok(layer.updates > 100,layer.name);
    assert.ok(updates <= baseline);
    assert.ok(draws < updates*12*.85);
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
