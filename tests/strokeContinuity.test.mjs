import { test } from "node:test";
import assert from "node:assert/strict";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
import { createPerformance, joints } from "../src/pet/choreography.ts";
import { createCuddle } from "../src/pet/interaction.ts";
import { holdMs } from "../src/pet/life.ts";
import { createSwim, limits } from "../src/pet/swimming.ts";

const rates = [30, 60, 120, 144];
const phone = { width:390, height:586, centreY:296, fish:280 };
const centre = {x:0, y:0};

function stroke(hz, speed) {
  const motion = createLayeredMotion(), cuddle = createCuddle();
  let previous, startles = 0, kisses = 0, total = 0;
  for (let i = 0; i <= 10 * hz; i++) {
    const t = 1000 * i / hz;
    const x = 64 + Math.abs((speed * i / hz) % 240 - 120);
    if (motion.move(x,127,t) && cuddle.sample(t)) kisses++;
    const { mood, energy } = motion.step(t,1000/hz);
    if (mood === "surprised" && previous !== mood) startles++;
    if (t > holdMs) assert.ok(mood === "content" || mood === "surprised");
    if (t > 1000) total += energy;
    previous = mood;
  }
  assert.equal(kisses,1);
  return { startles, mean:total / (9 * hz) };
}

test("十秒快扫只惊一下，轻抚不受惊，来回换向不断触，飞吻各一次", () => {
  for (const hz of rates) {
    const gentle = stroke(hz,30), fast = stroke(hz,1100);
    assert.equal(gentle.startles,0);
    assert.equal(fast.startles,1);
    assert.ok(gentle.mean > .18 && fast.mean > gentle.mean * 4);
  }
});

test("慢抚加速后只惊一次，停手可重新快扫，短暂离开仍遵守冷却", () => {
  const m = createLayeredMotion();
  function swipe(t) {
    m.move(80,130,t);
    m.move(130,130,t+40);
    return m.step(t+40,16).mood;
  }
  m.move(78,130,0);
  assert.equal(swipe(40),"surprised");
  m.leave();
  assert.equal(swipe(475),"content");
  for (let t = 535; t < 1950; t+=20) {
    m.move(100 + (t % 40),130,t);
    assert.equal(m.step(t,20).mood,"content");
  }
  assert.equal(m.step(2200,16).mood,"curious");
  assert.equal(swipe(2210),"surprised");
  m.release();
  assert.equal(m.step(2260,10).mood,"relaxed");
});

test("上下抚摸给鱼身相反的力，换向经过中间姿态，松手逐渐收势", () => {
  const up = createLayeredMotion(), down = createLayeredMotion();
  const track = createPerformance();
  const untouched = createLayeredMotion().step(0,0);
  const depth = (pose,phase,input) => joints(pose,phase,input).lift - joints(pose,phase,untouched).lift;
  let top, bottom;
  for (let i=0; i<=25; i++) {
    const t=i*10;
    up.move(120,162.5-i*3,t);
    down.move(120,87.5+i*3,t);
    const {pose,phase} = track.step("snug",10);
    top=depth(pose,phase,up.step(t,10));
    bottom=depth(pose,phase,down.step(t,10));
  }
  assert.ok(top > 10 && bottom < -10);
  const {pose,phase} = track.step("snug",0);
  for (let i=1; i<=25; i++) {
    up.move(120,87.5+i*3,250+i*10);
    const y = depth(pose,phase,up.step(250+i*10,10));
    assert.ok(Math.abs(y-top) < 6);
    top = y;
  }
  assert.ok(top < -10);
  up.release();
  const after=depth(pose,phase,up.step(510,10));
  assert.ok(after < 0 && after > top);
  for (let t=520; t<3000; t+=10) up.step(t,10);
  assert.ok(up.step(3000,10).settled);
});

function turning() {
  const swim=createSwim(phone,centre);
  swim.guide({x:80,y:-155});
  const start={...swim.step(130)};
  assert.ok(start.turn>.5 && start.turn<.6);
  return {swim,start};
}

test("转身途中连续十秒鼠标抚摸或按住，位置、角度和大小不漂移，鳍仍在动", () => {
  for (const hz of rates) for (const pressed of [true,false]) {
    const {swim,start}=turning();
    for (let i=0; i<10*hz; i++) {
      if (!pressed) swim.hold();
      const pose = swim.step(1000/hz,pressed);
      for (const k of ["x","y","turn","pitch","size"]) assert.equal(pose[k],start[k],k);
      assert.ok(pose.beat > start.beat);
    }
    assert.ok(swim.step(0).drive < .01);
  }
});

test("松手留出输入间隙，渐渐回正，四秒后从原地起游，靠岸可打断等待", () => {
  const {swim,start} = turning();
  swim.hold();
  assert.equal(swim.step(holdMs).turn,start.turn);
  const justReleased = swim.step(16).turn;
  assert.ok(justReleased < start.turn && start.turn-justReleased < .01);
  assert.ok(swim.step(1300).turn < .003);
  swim.step(1200);
  swim.step(4000-holdMs-16-1300-1200);
  const pos = {x:start.x,y:start.y};
  assert.deepEqual(swim.position(),pos);
  const travel = ms => {
    const p=swim.step(ms);
    return Math.hypot(p.x-pos.x,p.y-pos.y);
  };
  assert.ok(travel(80)<1 && travel(500)>1);
  swim.hold();
  swim.dock();
  swim.step(1500);
  assert.ok(swim.arrived());
});

test("手动位置靠边时原地接住，沿边拖动不会向内跳，越界仍受限", () => {
  const home={x:37,y:115};
  const swim=createSwim(phone,home);
  swim.hold();
  assert.deepEqual(swim.position(),home);
  swim.hold({x:36,y:108});
  assert.deepEqual(swim.position(),{x:36,y:108});
  swim.hold({x:-5000,y:5000});
  const b=limits(phone,1);
  assert.deepEqual(swim.position(),{x:-b.x,y:b.down});
  swim.step(500,true);
  swim.dock();
  swim.step(1500);
  assert.ok(swim.arrived());
});

test("睡眠、进食或菜单只暂停游动，松开鱼身后仍能回正", () => {
  const {swim,start} = turning();
  swim.step(500,true);
  const first = swim.step(16,"rest");
  assert.ok(first.turn < start.turn && first.turn > start.turn*.9);
  for (let i=0; i<6; i++) swim.step(1000,"rest");
  const rest = swim.step(0,"rest");
  assert.deepEqual(swim.position(),{x:start.x,y:start.y});
  assert.equal(rest.size,start.size);
  assert.ok(rest.turn < .001 && Math.abs(rest.pitch) < .001);
});
