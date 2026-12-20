import { test } from "node:test";
import assert from "node:assert/strict";
import { createKnock, createSignalSettings, firstPause, isSignal, lastPause,
  signalDuration, signalKey, signals } from "../src/pet/signals.ts";
import { storageKey } from "../src/pet/life.ts";
import { createPerformance, joints } from "../src/pet/choreography.ts";
import { createNaturalBlink } from "../src/pet/closedFace.ts";
import { storyPropAt } from "../src/pet/storyProp.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";

test("暗号只接收同一输入的两次独立轻点，按松手间隔判定边界", () => {
  for (const gap of [-1,0,120,450,649.99,650,999.9,1899.99,1900,2400]) {
    const k = createKnock();
    assert.equal(k.stage(0), "idle");
    assert.equal(k.tap(10,"touch"), false);
    assert.equal(k.stage(10), "wait");
    assert.equal(k.stage(10+gap), gap < 0 || gap >= 1900 ? "idle" : gap < 650 ? "wait" : "ready");
    assert.equal(k.tap(10+gap,"touch"), gap >= 650 && gap < 1900);
  }
  const k = createKnock();
  assert.equal(k.tap(0,"pen"),false);
  assert.equal(k.tap(firstPause,"mouse"),false);
  k.reset();
  assert.equal(k.tap(firstPause*2,"mouse"),false);
  for (const value of [Infinity,NaN,-Infinity]) {
    assert.equal(k.tap(value,"mouse"),false);
    assert.equal(k.stage(2100),"idle");
  }
  assert.equal(k.tap(2400,""),false);
});

test("快点、连续双击和双击回声不会被拆成暗号，过期可从头开始", () => {
  const k = createKnock();
  for (const ms of [0,180,1180,1350,2350,2470,2510,2570,2580])
    assert.equal(k.tap(ms,"mouse"),false, String(ms));
  const t = 2580 + lastPause;
  assert.equal(k.tap(t,"mouse"),false);
  assert.equal(k.tap(t+1000,"mouse"),true);
  assert.equal(k.stage(t+1800),"idle");
  assert.equal(k.tap(t+2000,"mouse"),false);
  assert.equal(k.tap(t+3000,"mouse"),true);
});

function memory() {
  const entries = new Map([[storageKey, JSON.stringify({ name:"圆圆", points:23, meals:7 })]]);
  const writes = [];
  const open = () => createSignalSettings(() => ({
    getItem:key => entries.get(key) ?? null,
    setItem(key,value) { writes.push([key,value]);entries.set(key,value); },
    removeItem(key) { writes.push([key]);entries.delete(key); },
  }));
  return {entries,writes,open};
}

test("默认不开启，只用这次不写入，跨次仅还原明确选择的动作", () => {
  const {entries,writes,open} = memory();
  const before = new Map(entries);
  const s = open();
  assert.equal(s.state().active,undefined);
  assert.ok(s.apply("once","finWink"));
  assert.equal(s.state().active,"finWink");
  assert.equal(open().state().active,undefined);
  assert.ok(s.apply("forget","finWink"));
  assert.deepEqual(writes,[]);
  assert.ok(s.apply("remember","lovePearl"));
  assert.ok(s.apply("once","bellDuet"));
  assert.deepEqual(s.state(),{saved:"lovePearl",active:"bellDuet",unknown:false});
  assert.equal(open().state().active,"lovePearl");
  assert.deepEqual(writes,[[signalKey,"lovePearl"]]);
  assert.ok(s.apply("forget","bellDuet"));
  assert.equal(s.state().active,undefined);
  assert.equal(open().state().saved,undefined);
  assert.deepEqual(writes.at(-1),[signalKey]);
  assert.deepEqual(entries,before);
});

test("损坏或伪造的偏好不执行、不自动修复，允许单独清除", () => {
  const {entries,writes,open} = memory();
  for (const raw of ["", "constructor","toString","__proto__","echo","sleep","null",'{"id":"bellDuet"}']) {
    entries.set(signalKey,raw);
    const s = open();
    assert.equal(s.state().active,undefined);
    assert.equal(s.state().unknown,true);
    assert.equal(isSignal(raw),false);
    assert.equal(s.apply("remember",raw),false);
    assert.equal(s.apply("invalid","finWink"),false);
    assert.equal(entries.get(signalKey),raw);
  }
  assert.deepEqual(writes,[]);
  assert.equal(isSignal(["bellDuet"]),false);
  assert.equal(isSignal(null),false);
  assert.ok(open().apply("forget","finWink"));
  assert.equal(entries.has(signalKey),false);
});

test("拒绝读取、写入或移除时，仍能临时使用，不误报记住或清除成功", () => {
  const blocked = () => { throw Error("unavailable"); };
  const locked = createSignalSettings(blocked);
  assert.equal(locked.state().unknown,true);
  assert.ok(locked.apply("once","lovePearl"));
  assert.equal(locked.apply("remember","finWink"),false);
  assert.equal(locked.state().active,"lovePearl");
  assert.ok(locked.apply("off","lovePearl"));
  assert.equal(locked.state().active,undefined);
  const readOnly = createSignalSettings(() => ({
    getItem:()=>"bellDuet",setItem:blocked,removeItem:blocked,
  }));
  assert.equal(readOnly.apply("forget","bellDuet"),false);
  assert.equal(readOnly.apply("remember","finWink"),false);
  assert.deepEqual(readOnly.state(),{active:"bellDuet",saved:"bellDuet",unknown:false});
  assert.ok(readOnly.apply("off","bellDuet"));
  assert.deepEqual(readOnly.state(),{active:undefined,saved:"bellDuet",unknown:false});
});

function poseAt(face,ms,hz=60) {
  const track = createPerformance();
  const n = Math.round(ms*hz/1000);
  for (let i=0;i<n;i++) track.step(face,ms/n);
  return track.step(face,0).pose;
}
test("眨眼摆尾的单眼与回摆、爱心泡泡的送出与闭眼、铃铛的两次拍点彼此可区分", () => {
  for (const hz of [30,60,120]) {
    const wink = poseAt("finWink",790,hz);
    assert.ok(wink.near < .04 && wink.far >= 1 && wink.wag > 13 && wink.fan > 9);
    assert.ok(poseAt("finWink",1260,hz).wag < -9);
    assert.ok(storyPropAt("finWink",735).size > .9);
    const kiss = poseAt("lovePearl",760,hz);
    assert.ok(kiss.pout > .9 && kiss.gape < 7);
    assert.ok(poseAt("lovePearl",1230,hz).glance < -13);
    assert.ok(storyPropAt("lovePearl",1680).y < storyPropAt("lovePearl",950).y - 200);
    const hug = poseAt("lovePearl",1810,hz);
    assert.ok(hug.near < .04 && hug.far < .04 && hug.curl > .7);
    for (const ms of [750,1580]) {
      const bell = poseAt("bellDuet",ms,hz);
      assert.ok(bell.glint > .8 && bell.lift < -21);
      assert.ok(storyPropAt("bellDuet",ms).size > .9);
      assert.ok(ms === 750 ? bell.roll > 5 : bell.roll < -5);
    }
    assert.equal(storyPropAt("bellDuet",1310),undefined);
    assert.ok(poseAt("bellDuet",1290,hz).glint < .04);
  }
});

test("三段回应在不同刷新节奏下分层收势，打断无跳位，自然眨眼不抢镜", () => {
  const idle = createLayeredMotion().step(0,0);
  for (const id of Object.keys(signals)) {
    const blink = createNaturalBlink();
    blink.request(id);
    assert.equal(blink.step(id,180),1);
    const track = createPerformance();
    const layers = new Set();
    let sample;
    for (let t=0,i=0;t<signalDuration;i++) {
      const dt = Math.min(signalDuration-t,[13,16,23,112,9,31][i%6]);
      sample = track.step(id,dt);
      t += dt;
      const rig = joints(sample.pose,sample.phase,idle);
      for (const [key,value] of Object.entries(rig)) {
        assert.ok(Number.isFinite(value));
        if (Math.abs(value)>6) layers.add(key);
      }
    }
    for (const key of ["tail","left","right","lift","roll"]) assert.ok(layers.has(key),id+" "+key);
    assert.equal(storyPropAt(id,signalDuration),undefined);
    assert.ok(Math.abs(sample.pose.wag)<.05 && Math.abs(sample.pose.roll)<.2);
    const before = {...sample.pose};
    assert.deepEqual(track.step("normal",0).pose,before);
    assert.equal(track.step(id,0).elapsed,0);
    const moving = {...track.step(id,730).pose};
    assert.deepEqual(track.step("snug",0).pose,moving);
    assert.equal(storyPropAt("snug",730),undefined);
  }
});
