import test from "node:test";
import assert from "node:assert/strict";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";

function stroke(interval, speed) {
  const rig = createLayeredMotion();
  for (let t = 0; t <= 200; t += interval) rig.move(50 + t * speed / 1000, 130, t);
  return rig.step(200, 16);
}

test("同一速度不随采样频率改变，快扫与轻抚有区别", () => {
  for (const interval of [2, 4, 8, 10, 20, 40, 50]) {
    assert.ok(Math.abs(stroke(interval, 100).energy - stroke(10, 100).energy) < 1e-12);
  }
  assert.ok(stroke(10, 500).energy > stroke(10, 100).energy);
  assert.equal(stroke(10, 500).mood, "content");
  assert.equal(stroke(10, 950).mood, "surprised");
});

test("往返轻抚十秒，换向时不回到待机，停手后收敛", () => {
  const rig = createLayeredMotion();
  for (let t = 0; t <= 10000; t += 10) {
    rig.move(70 + Math.abs(t % 1000 - 500) / 5, 135, t);
    const pose = rig.step(t, 10);
    if (t >= 10) assert.equal(pose.mood, "content");
    if (t > 400) assert.ok(pose.energy > 0.45);
  }
  assert.equal(rig.step(10221, 16).mood, "curious");
  rig.release();
  for (let t = 10240; t < 13000; t += 16) rig.step(t, 16);
  const end = rig.step(13000, 16);
  assert.equal(end.mood, "relaxed");
  assert.ok(end.settled);
});

test("断流、离开和拖动后第一次采样不会误判快扫", () => {
  const rig = createLayeredMotion();
  rig.move(60, 120, 10);
  rig.move(180, 120, 400);
  assert.equal(rig.step(400, 16).mood, "curious");
  rig.release();
  rig.move(60, 120, 416);
  assert.equal(rig.step(416, 16).mood, "curious");
  rig.move(90, 120, 436);
  const pose = rig.step(436, 16);
  assert.equal(pose.mood, "surprised");
  assert.notEqual(pose.left, pose.right);
  assert.notEqual(pose.tail, pose.left);
  rig.release();
  assert.equal(rig.step(450, 14).mood, "relaxed");
});

test("快扫离开鱼身后仍完成短促摆尾，按键取消则立即结束惊讶", () => {
  const rig = createLayeredMotion();
  rig.move(70, 130, 0);
  rig.move(170, 130, 80);
  rig.leave();
  assert.equal(rig.step(80, 16).settled, false);
  const kick = rig.step(230, 16);
  assert.equal(kick.mood, "surprised");
  assert.ok(kick.tail > 0);
  assert.equal(rig.step(390, 16).mood, "relaxed");
  rig.move(70, 130, 1400);
  rig.move(170, 130, 1480);
  rig.release();
  assert.equal(rig.step(1496, 16).mood, "relaxed");
});

test("桌宠用有效移动判断唤醒，单次落点、按下释放和原地停留都不算抚摸",()=>{
  const rig=createLayeredMotion();
  assert.equal(rig.move(120,130,10),undefined);
  rig.release();
  assert.equal(rig.move(120,130,120),undefined);
  assert.equal(rig.move(120,130,190),undefined);
  assert.equal(rig.move(123,130,205),true);
  rig.release();
  assert.equal(rig.move(190,135,240),undefined);
  assert.equal(rig.step(241,16).mood,"curious");
});
