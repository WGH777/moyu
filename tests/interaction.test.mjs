import { test } from "node:test";
import { strict as assert } from "node:assert";
import { gesture, isTap, createPlayClock } from "../src/pet/interaction.ts";
import { angleTrail, finMargin } from "../src/pet/finMotion.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
import { createPerformance } from "../src/pet/choreography.ts";
import { care, fresh } from "../src/pet/life.ts";

test("长按中的轻微抖动不算抚摸，边界为半秒和 6 像素", () => {
  assert.equal(gesture("pending", false, 6, 240), "pending");
  assert.equal(gesture("pending", false, 6, 510), "pending");
  assert.equal(gesture("pending", false, 7, 500), "drag");
  assert.equal(isTap("pending", false, 2, 500), false);
  assert.equal(isTap("pending", false, 2, 80), true);
  assert.equal(gesture("pending", true, 7, 25), "drag");
});

test("长距离轻划和拖动确定后不互相切换，回到原点也不触发轻点", () => {
  const mode = gesture("pending", false, 11, 499);
  assert.equal(mode, "stroke");
  assert.equal(gesture(mode, false, 70, 3500), "stroke");
  assert.equal(gesture("drag", false, 2, 1800), "drag");
  assert.equal(isTap(mode, false, 0, 370), false);
  assert.equal(isTap("drag", true, 1, 80), false);
});

test("暂停与后台重叠时冻结表情倒计时，恢复时喂食限制仍按真实时间计算", () => {
  let time = 100000;
  const clock = createPlayClock(() => time);
  const profile = fresh();
  const end = clock.now() + 3600;
  assert.equal(care(profile,"meal",time).earned, 3);
  time += 400;
  clock.freeze(true);
  time += 3000;
  clock.freeze(true);
  time += 58000;
  assert.equal(end - clock.now(), 3200);
  clock.freeze(false);
  clock.freeze(false);
  assert.equal(care(profile,"meal",time).earned, 3);
  time += 300;
  assert.equal(end - clock.now(), 2900);
});

test("鼠标靠近只改变视线，首次接触不引发抚摸或快扫", () => {
  const motion = createLayeredMotion();
  motion.glance(1, -.75);
  const watching = motion.step(50, 50);
  assert.ok(watching.lookX > 0 && watching.lookY < 0);
  assert.equal(watching.mood, "relaxed");
  assert.equal(watching.energy, 0);
  motion.move(60, 130, 62);
  assert.equal(motion.step(75,25).mood, "curious");
  motion.glance(-1, 1);
  motion.move(190, 130, 80);
  assert.equal(motion.step(95,20).mood, "curious");
});

test("鳍根保持固定，鳍尖在换向时延迟跟随，暂停和长断流不残留折角", () => {
  const trail = angleTrail(200);
  trail.push(0, -12);
  trail.push(100, 10);
  trail.push(200, 0);
  const offset = x => trail.deflection(x, 340, finMargin.tail - 2);
  assert.equal(offset(0), 0);
  assert.ok(offset(170) > 0 && offset(340) < 0);
  assert.ok(Math.abs(offset(340)) < finMargin.tail);
  trail.push(200, 0);
  assert.ok(Number.isFinite(offset(240)));
  trail.push(600, 9);
  assert.equal(offset(340), 0);
  trail.clear();
  assert.equal(offset(340), 0);
});

test("鳍尖的延迟按时间插值，在不同采样频率下保持一致", () => {
  function shape(hz) {
    const trail = angleTrail(225);
    for (let i = 0; i <= hz; i++) trail.push(1000 * i / hz, 18 * i / hz);
    return [45, 115, 225, 349].map(x => trail.deflection(x,349,46));
  }
  const slow = shape(30), fast = shape(120);
  for (let i = 0; i < slow.length; i++) assert.ok(Math.abs(slow[i] - fast[i]) < 1e-8);
});

test("三粒鱼粮分别触发闭嘴，单独选择星星眼不会触发咀嚼", () => {
  const food = createPerformance(), normal = createPerformance();
  const bites = [], idle = [];
  for (let t = 10; t <= 1500; t += 10) {
    bites.push(food.step("star", 10, false, t <= 1200).pose.gape);
    idle.push(normal.step("star", 10).pose.gape);
  }
  for (const n of [50,80,110]) {
    assert.ok(bites[n] < bites[n-14] - 30 && bites[n] < bites[n+14] - 30);
    assert.ok(idle[n] > 85);
  }
  assert.ok(Math.abs(bites.at(-1) - idle.at(-1)) < 1);
});
