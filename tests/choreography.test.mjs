import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createDrawClock, createPerformance, desktopIdle, joints } from "../src/pet/choreography.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
import { createNaturalBlink } from "../src/pet/closedFace.ts";
import { storyPropAt } from "../src/pet/storyProp.ts";
import { expressions, quietStories, blinkAt } from "../src/pet/life.ts";

function play(track, face, ms, hz = 60) {
  const steps = Math.round(ms / 1000 * hz);
  let sample;
  for (let i = 0; i < steps; i++) sample = track.step(face, ms / steps);
  return { ...sample.pose };
}

test("16 种表情连续切换，打断时继承当前姿态，每种都有中间姿势", () => {
  const track = createPerformance();
  let previous = { ...track.step("normal", 0).pose };
  for (const face of [...expressions, "normal"]) {
    const first = track.step(face, 0).pose;
    for (const key in first) assert.ok(Math.abs(first[key] - previous[key]) < 1e-10, face + key);
    const samples = new Set();
    for (let n = 0; n < 180; n++) {
      const result = track.step(face, 1000 / 60);
      assert.ok(Object.values(result.pose).every(Number.isFinite));
      samples.add(JSON.stringify(Object.values(result.pose).map(v => v.toFixed(2))));
    }
    assert.ok(samples.size > 20, face);
    previous = { ...track.step(face, 0).pose };
  }
});

test("不同刷新节奏模拟同一时刻的闭眼、嘴型和转身，暂停和长断流不补播", () => {
  const [a,b,c] = [30,60,120].map(hz => play(createPerformance(),"tears",200,hz));
  for (const key of ["far","brow","roll","gape","tears"]) {
    assert.ok(Math.abs(a[key] - b[key]) < .001);
    assert.ok(Math.abs(a[key] - c[key]) < .001);
  }
  const track = createPerformance();
  assert.equal(track.step("joy", 0).clock, 0);
  assert.equal(track.step("joy", 10000).clock, 50);
  assert.equal(track.step("joy", -2).clock, 50);
});

test("自然眨眼有半闭、闭合和睁开，眨单眼时另一只眼保持睁开", () => {
  assert.deepEqual([120,147.5,175,250,300,350].map(blinkAt),[1,.5,0,0,.5,1]);
  const track = createPerformance();
  const wink = play(track,"wink",400);
  assert.ok(wink.far > .99 && wink.near < .02);
  assert.ok(play(track,"wink",800).near > .98);
});

test("自然眨眼从准备到完全睁眼按屏幕刷新，打断和重置均解除唤醒", () => {
  const blink = createNaturalBlink(), clock = createDrawClock();
  assert.equal(blink.active,false);
  clock.step(0,true);
  blink.request("normal");
  for (let t=10; t<=350; t+=10) {
    assert.equal(blink.active,true);
    const dt = clock.step(t,!blink.active);
    assert.equal(dt,10);
    assert.equal(blink.step("normal",dt),blinkAt(t));
  }
  assert.equal(blink.active,false);
  assert.equal(clock.step(360,!blink.active),undefined);
  blink.request("normal");
  blink.step("wink",20);
  assert.equal(blink.active,false);
  blink.request("normal");
  blink.reset();
  assert.equal(blink.active,false);
});

test("单眼示意时自然眨眼不盖住另一只眼", () => {
  for (const hz of [30, 60, 120, 144]) {
    const track = createPerformance(), blink = createNaturalBlink();
    const dt = 1000 / hz;
    for (let i = 0; i < hz; i++) {
      if (i === Math.round(hz * .2)) blink.request("wink");
      const { pose } = track.step("wink", dt);
      const lid = blink.step("wink", dt);
      assert.ok(pose.far * lid > .99);
      if (i === Math.round(hz * .4)) assert.ok(pose.near * lid < .02);
    }
  }
});

test("眨单眼、害羞偷看、找铃铛和回蹭不补眨，已经开始闭合的眼睛平滑睁开", () => {
  for (const face of ["wink", "shy", ...Object.keys(quietStories), "nuzzle"]) {
    const blink = createNaturalBlink();
    blink.request(face);
    assert.equal(blink.step("normal", 200), 1);

    blink.request("normal");
    assert.equal(blink.step("normal", 60), 1);
    assert.equal(blink.step(face, 140), 1);
    assert.equal(blink.step("normal", 10), 1);
    blink.request("normal");
    assert.equal(blink.step("normal", 147.5), .5);
    assert.equal(blink.step(face, 0), .5);
    assert.equal(blink.step(face, 52.5), 0);
    assert.equal(blink.step(face, 100), .5);
    assert.equal(blink.step(face, 50), 1);
    blink.request("normal");
    assert.equal(blink.step("normal", 200), 0);
    blink.reset();
    assert.equal(blink.step("normal", 0), 1);
  }
});

test("手动入睡先垂眼再打哈欠，自动哈欠后不重复，唤醒途中能平滑改为抚摸", () => {
  const track = createPerformance();
  const sleepy = play(track,"sleep",400);
  assert.ok(sleepy.near > .2 && sleepy.near < .6);
  assert.ok(play(track,"sleep",520).gape > 125);
  const asleep = play(track,"sleep",1100);
  assert.ok(asleep.near < .001 && asleep.gape < .01);
  const half = play(track,"normal",50);
  assert.ok(half.near > .1 && half.near < .9);
  assert.ok(play(track,"snug",500).near < .01);
  play(track,"yawn",2450);
  assert.ok(play(track,"sleep",800).gape < 1);
});

test("犯困、哈欠和小憩沿用各自的眼睑节奏，已经合到一半的眨眼仍能完成", () => {
  for (const face of ["drowsy","yawn","sleep"]) {
    const blink = createNaturalBlink();
    blink.request(face);
    assert.equal(blink.step(face,200),1);
    blink.request("normal");
    blink.step("normal",80);
    assert.equal(blink.step(face,120),1);
    blink.request("normal");
    assert.equal(blink.step("normal",147.5),.5);
    assert.equal(blink.step(face,52.5),0);
    assert.equal(blink.step(face,150),1);
    blink.request("normal");
    assert.equal(blink.step("normal",200),0);
  }
});

test("打哈欠时合眼张小圆口，与大笑区分，犯困到入睡的鳍尾节奏不会突然加快", () => {
  for (const hz of [30,60,120,144]) {
    const track = createPerformance();
    const laugh = play(createPerformance(),"joy",1000,hz);
    play(track,"drowsy",8600,hz);
    let before = track.step("drowsy",0).phase;
    for (let i=1; i<=4*hz; i++) {
      const {pose,phase} = track.step(i<=2.4*hz ? "yawn" : "sleep",1000/hz);
      assert.ok(phase > before && (phase-before)*hz/1000 <= .611);
      if (i===hz) {
        assert.ok(pose.far<.01 && pose.near<.01 && pose.arch>0 && laugh.arch<0);
        assert.ok(pose.gape>3*pose.width && pose.bend<0 && laugh.bend>0);
      }
      if (i===2*hz) assert.ok(pose.fan<2 && pose.gape<60);
      before = phase;
    }
    const manual = play(createPerformance(),"sleep",950,hz);
    const still = createPerformance().step("yawn",0,true).pose;
    for (const p of [manual,still]) assert.ok(p.arch>0 && p.bend<0 && p.gape>3*p.width);
    const awake = track.step("normal",100);
    assert.ok(awake.pose.near>.65 && awake.pose.gape>40);
  }
});

test("桌面表情和视线都稳定后才减少绘制，新输入和主动表情优先", () => {
  assert.ok(desktopIdle("normal",1251,1801));
  assert.ok(desktopIdle("normal",1300,Infinity));
  for (const face of [...expressions,"echo",...Object.keys(quietStories),"attentive","tender","still","nod","embrace"])
    assert.ok(!desktopIdle(face,5000,5000),face);
  for (const [calm,away] of [[1250,3000],[3000,1800],[5000,-1],[0,Infinity],[5000,0]])
    assert.ok(!desktopIdle("normal",calm,away));
});

test("桌面安静待机十秒的呼吸与摆尾相位不变，抚摸立即接管且连续十秒不漏帧", () => {
  for (const hz of [20,30,60,75,90,120,144,165,240]) {
    const clock = createDrawClock(), track = createPerformance(), motion = createLayeredMotion();
    const frame = 1000 / hz;
    let draws = 0;
    for (let i=0; i<=hz*10; i++) {
      const now = i*frame;
      const dt = clock.step(now,desktopIdle("normal",2000+now,Infinity));
      if (dt===undefined) continue;
      const {phase} = track.step("normal",dt);
      assert.ok(Math.abs(phase-now)<1e-7);
      if (i) draws++;
    }
    assert.equal(draws,Math.min(hz,30)*10);
    for (let i=1; i<=hz*10; i++) {
      const now = 10000+i*frame;
      motion.move(120+Math.sin(i*frame/300)*55,120,now);
      const dt = clock.step(now,desktopIdle("normal",i===1 ? 12000 : 0,0));
      assert.ok(Math.abs(dt-frame)<1e-7);
      const input = motion.step(now,dt);
      if (i>3) assert.equal(input.mood,"content");
    }
  }
});

test("熟睡稳定后降低绘制频率，呼吸不变慢，唤醒后的第一帧即响应", () => {
  for (const hz of [20,30,60,90,120,144,165]) {
    const clock = createDrawClock(), track = createPerformance();
    const interval = 1000/hz;
    let asleep = false, samples = 0, previous;
    for (let i=0; i<=hz*14; i++) {
      const dt = clock.step(i*interval,asleep);
      if (!asleep) assert.notEqual(dt,undefined);
      if (dt===undefined) continue;
      const {pose,phase} = track.step("sleep",dt);
      asleep = pose.slow===1;
      if (i<=hz*4) continue;
      if (previous) assert.ok(Math.abs((phase-previous) - .35*dt) < 1e-8);
      assert.equal(pose.near,0);
      assert.equal(pose.gape,0);
      previous = phase;
      samples++;
    }
    assert.ok(asleep);
    assert.equal(samples,Math.min(30,hz)*10);
    for (let i=1;i<=hz;i++) {
      const dt = clock.step(14000+i*interval,false);
      assert.ok(dt>0);
      const {pose} = track.step("normal",dt);
      assert.ok(pose.near>0);
    }
  }
});

test("熟睡时不补画错过的帧，隐藏、暂停或换窗口后清除上个时钟", () => {
  const clock = createDrawClock();
  assert.equal(clock.step(100,true),0);
  assert.equal(clock.step(116,true),undefined);
  assert.equal(clock.step(120,false),20);
  assert.equal(clock.step(130,true),undefined);
  assert.equal(clock.step(197,true),77);
  assert.equal(clock.step(200,true),undefined);
  clock.reset();
  assert.equal(clock.step(90200,true),0);
  assert.equal(clock.step(90208,true),undefined);
  assert.equal(clock.step(90216,false),16);
  clock.reset();
  assert.equal(clock.step(0,false),0);
  assert.equal(clock.step(7,false),7);
});

test("左右胸鳍错峰，连续抚摸十秒后松手，摆尾随惯性回到待机节奏", () => {
  const track = createPerformance();
  const motion = createLayeredMotion();
  let leftPeak = 0, rightPeak = 0, maxL = 0, maxR = 0;
  for (let t = 10; t <= 1350; t += 10) {
    const {pose,phase} = track.step("normal",10);
    const {left,right} = joints(pose,phase,motion.step(t,10));
    if (left > maxL) { leftPeak = t; maxL = left; }
    if (-right > maxR) { rightPeak = t; maxR = -right; }
  }
  assert.ok(rightPeak - leftPeak >= 90);
  let high = -Infinity, low = Infinity;
  for (let t = 0; t < 10000; t += 10) {
    motion.move(130 + 52 * Math.sin(t / 180),135,t);
    const {pose,phase} = track.step("snug",10);
    const input = motion.step(t,10);
    const body = joints(pose,phase,input);
    if (t > 9000) { high = Math.max(high,body.lift); low = Math.min(low,body.lift); }
    if (t > 100) assert.equal(input.mood,"content");
  }
  assert.ok(high - low > 10);
  motion.release();
  assert.ok(motion.step(10000,10).energy > 0);
  for (let i = 1; i < 300; i++) motion.step(10000 + i * 10,10);
  assert.ok(motion.step(13000,10).settled);
});

test("减少动态时直接显示指定静态表情，不推进动画", () => {
  const track = createPerformance();
  const sleep = track.step("sleep",500,true);
  assert.equal(sleep.pose.far,0);
  assert.equal(sleep.pose.gape,0);
  assert.equal(track.step("wink",500,true).pose.far,1);
  assert.equal(track.step("normal",500,true).phase,0);
});

test("渲染变慢时跳过的画面不拖长哈欠，只输出当前姿势", () => {
  const track = createPerformance();
  const nominal = play(createPerformance(), "sleep", 900);
  for (const dt of [100, 600, 200]) track.step("sleep", dt);
  const sample = track.step("sleep", 0);
  assert.ok(Math.abs(sample.clock - 900) < .01);
  assert.ok(Math.abs(nominal.gape - sample.pose.gape) < .1 && sample.pose.gape > 130);
});

test("找铃铛时先看再低头，鳍展开、铃铛闪一下，眨眼后移开视线，再慢慢收势",()=>{
  for(const hz of [30,60,90,120,144]) {
    const actor=createPerformance(), samples=[];
    for(let i=0;i<=hz*3;i++) {
      const {pose}=actor.step("inspectBell",i===0?0:1000/hz);
      samples.push({...pose});
      assert.ok(Object.values(pose).every(Number.isFinite));
      for(const key of ["glint","blush","peer"]) assert.ok(pose[key]>=0 && pose[key]<=1);
    }
    const at=seconds=>samples[Math.round(hz*seconds)];
    assert.ok(at(.38).roll>2 && at(.38).gape<15);
    assert.ok(at(.6).peer>.72 && at(.6).lift>0);
    assert.ok(at(1).lift< -17 && at(1).fan>8 && at(1).peer>.8);
    assert.ok(at(1.33).glint>.74 && at(1.33).near>.95);
    assert.equal(samples.filter((p,i)=>p.glint>.4 && samples[i-1]?.glint<=.4).length,1);
    assert.ok(at(1.66).glint<.04 && at(1.66).near<.12 && at(1.66).far<.12);
    assert.ok(at(2.22).glance>12 && at(2.22).blush>.73 && at(2.22).curl>.15);
    assert.ok(Math.abs(at(3).roll)<.5 && at(3).glint===0 && at(3).peer===0);
  }
});

test("铃铛演出随时可以平滑改为轻抚，停表与减少动态时不闪光",()=>{
  for(const ms of [300,830,1320,1650,2200,2800]) {
    const track=createPerformance();
    const before=play(track,"inspectBell",ms);
    assert.deepEqual(track.step("inspectBell",0).pose,before);
    assert.deepEqual(track.step("snug",0).pose,before);
    const after=play(track,"snug",550);
    assert.ok(after.near<.01 && after.glint<.001 && after.peer<.001);
    const still=track.step("inspectBell",1300,true).pose;
    assert.equal(still.glint,0);
    assert.equal(still.peer,0);
  }
});

test("害羞先避开视线、收鳍，再偷偷睁眼，得意则抬头张鳍后收势", () => {
  for (const hz of [30, 60, 120, 144]) {
    const shy = createPerformance(), proud = createPerformance();
    const away = play(shy, "shy", 200, hz);
    const tuck = play(shy, "shy", 350, hz);
    const peek = play(shy, "shy", 500, hz);
    assert.ok(away.glance < -8 && away.curl < .15);
    assert.ok(tuck.curl > .36 && tuck.near < .32 && tuck.lift < -26);
    assert.ok(peek.far > .84 && peek.near < .65 && peek.glance > 6 && peek.blush > .8);
    const fan = play(proud, "smug", 320, hz);
    const lift = play(proud, "smug", 280, hz);
    const settle = play(proud, "smug", 950, hz);
    assert.ok(fan.fan > 6 && lift.lift > 40 && lift.lift > fan.lift);
    assert.ok(lift.bend > 26 && lift.far < lift.near && lift.blush < .1);
    assert.ok(settle.lift < 30 && Math.abs(settle.fan) < 1);
  }
});

test("疑惑时眼神先换向再歪头，犯困时眼皮先沉再点头，打断时不跳姿势", () => {
  for (const hz of [30, 60, 120, 144]) {
    const fish = createPerformance();
    const left = play(fish, "puzzled", 600, hz);
    const glance = play(fish, "puzzled", 600, hz);
    const right = play(fish, "puzzled", 570, hz);
    assert.ok(left.glance < -8 && left.fan > 3);
    assert.ok(glance.glance > 5 && glance.roll < 0);
    assert.ok(right.roll > 2 && right.fan < -2);
    const droop = play(fish, "drowsy", 850, hz);
    const dip = play(fish, "drowsy", 360, hz);
    const recover = play(fish, "drowsy", 620, hz);
    assert.ok(droop.near < .2 && dip.lift < droop.lift - 12 && dip.fan < -3);
    assert.ok(recover.near > .43 && recover.lift > -16);
    assert.deepEqual(fish.step("snug", 0).pose, recover);
    assert.ok(play(fish, "snug", 450, hz).near < .02);
  }
  for (const face of ["shy","smug","puzzled","drowsy"]) {
    const fish = createPerformance();
    const still = {...fish.step(face, 0, true).pose};
    assert.deepEqual(fish.step(face, 1200, true).pose, still);
  }
});

test("暖意从脸颊移到铃铛，眼神先行，收鳍、低头、闪光后单眼偷看", () => {
  for (const hz of [30, 60, 120, 144]) {
    const fish = createPerformance();
    const next = ms => play(fish, "pocketWarmth", ms, hz);
    const look = next(300), rest = next(530), tuck = next(570);
    const flash = next(340), wink = next(260), done = next(1000);
    assert.ok(look.glance > 12 && look.glanceY > 8 && look.curl < .03);
    assert.ok(rest.near < .08 && rest.far < .08 && rest.curl > .6 && rest.blush > .7);
    assert.ok(tuck.peer > .9 && tuck.lift < -25 && tuck.glint === 0);
    assert.ok(flash.glint > .75 && flash.wag > 4);
    assert.ok(wink.far > .98 && wink.near < .01 && wink.fan > 8);
    assert.ok(done.glint < .001 && Math.abs(done.roll) < .05);
  }
  const cheek = storyPropAt("pocketWarmth", 600);
  const bell = storyPropAt("pocketWarmth", 1510);
  assert.equal(cheek.x, 610);
  assert.ok(Math.hypot(bell.x - 318, bell.y - 956) < 2 && bell.size < cheek.size);
});

test("吹泡泡、追视、破裂、缩头和笑脸依次发生，泡泡绕开远侧眼睛", () => {
  for (const hz of [30, 60, 120, 144]) {
    const fish = createPerformance();
    const next = ms => play(fish, "oneMoreBubble", ms, hz);
    const air = next(300), puff = next(400), look = next(850);
    const recoil = next(250), laugh = next(500), done = next(700);
    assert.ok(air.gape > 100 && puff.pout > .9 && puff.gape < 5);
    assert.ok(look.glance < -15 && look.glanceY < -18 && look.lift > 28);
    assert.ok(recoil.near < .15 && recoil.fan > 10 && recoil.wag > 8 && recoil.lift < 0);
    assert.ok(laugh.gape > 80 && laugh.arch < -.8 && laugh.blush > .5);
    assert.ok(done.near > .99 && Math.abs(done.glanceY) < .01);
  }
  for (let ms = 466; ms <= 1560; ms += 2) {
    const prop = storyPropAt("oneMoreBubble", ms);
    // Check the outside rim against the original iris centre in artwork units.
    assert.ok(Math.hypot(prop.x-232, prop.y-577) - 79*prop.size > 96);
    assert.equal(prop.pop, 0);
  }
  assert.ok(storyPropAt("oneMoreBubble", 1650).pop > 0);
  assert.equal(storyPropAt("oneMoreBubble", 1880), undefined);
});

test("小剧场道具与姿势共用时钟，暂停不漂移，抚摸接管后道具立即消失", () => {
  for (const story of ["oneMoreBubble","pocketWarmth"]) {
    const fish = createPerformance();
    const prior = play(fish, story, 910);
    const hold = fish.step(story, 0);
    assert.deepEqual(hold.pose, prior);
    assert.ok(Math.abs(hold.elapsed - 910) < 1e-6);
    assert.ok(storyPropAt(story, hold.elapsed));
    assert.ok(Math.abs(fish.step(story, 20000).elapsed - 960) < 1e-6);
    const before = {...fish.step(story, 0).pose};
    const after = fish.step("snug", 0);
    assert.deepEqual(after.pose, before);
    assert.equal(after.elapsed, 0);
    assert.equal(storyPropAt("snug", 910), undefined);
    assert.equal(storyPropAt(story, 3000), undefined);
    const still = fish.step(story, 800, true).pose;
    assert.equal(still.wag, 0);
    assert.equal(still.glanceY, 0);
  }
});
