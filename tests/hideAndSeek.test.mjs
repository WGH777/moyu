import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHideAndSeek } from "../src/pet/hideAndSeek.ts";
import { createSwim } from "../src/pet/swimming.ts";

const wide = {width:1180, height:500, centreY:270, fish:350};
const narrow = {width:320, height:352, centreY:180, fish:228};
const home = {x:-83, y:27};
const start = () => {
  const swim = createSwim(wide,home);
  swim.guide({x:180,y:-46});
  return {...swim.step(250)};
};
const game = (side=1) => createHideAndSeek(wide,home,start(),side);
function same(a,b,eps=1e-6) {
  for (const key of Object.keys(a))
    assert.ok(Math.abs(a[key]-b[key]) < eps,key+" "+a[key]+" vs "+b[key]);
}

test("从正在游动的姿态出发，只在鱼尾完全离开海湾时换边，先后两次向内探头", () => {
  for (const side of [-1,1]) {
    const g = game(side);
    let prev = g.step(0);
    same(prev.pose,start());
    const switches = [], peeks = [];
    for (let t=10;t<12000;t+=10) {
      const next = g.step(10);
      const {pose,cue} = next;
      assert.ok(Object.values(pose).every(Number.isFinite));
      if (prev.cue.shore !== cue.shore) {
        switches.push(cue.shore);
        for (const frame of [prev.pose,pose])
          assert.ok(Math.abs(frame.x) > wide.width/2 + wide.fish*frame.size*.65);
      } else {
        assert.ok(Math.abs(pose.x-prev.pose.x) < 14);
        assert.ok(Math.abs(pose.y-prev.pose.y) < 6);
      }
      if (cue.phase === "peek") {
        if (prev.cue.phase !== "peek") peeks.push(cue.shore);
        assert.equal(Math.sign(pose.x),cue.shore);
        assert.ok(Math.abs(pose.x)-wide.fish*pose.size*.45 < wide.width/2);
        assert.equal(pose.turn,Number(cue.shore<0));
        assert.ok(pose.gazeX*cue.shore < 0);
      }
      prev = next;
    }
    assert.deepEqual(switches,[-side,side]);
    assert.deepEqual(peeks,[-side,side]);
  }
});

test("探头前后不能提前找到，两个窗口内均可点中，重复点击不改变归位原因", () => {
  for (const at of [0,2150,3850,6550,7360,9300,11999]) {
    const g=game();
    const from=g.step(at);
    g.finish("found");
    if (from.cue.phase !== "peek") {
      assert.deepEqual(g.step(0),from);
      continue;
    }
    assert.equal(g.step(0).cue.phase,"found");
    g.finish("called");
    assert.equal(g.step(800).cue.phase,"found");
    assert.equal(g.step(650).cue.phase,"done");
  }
});

test("离开、藏身、探头及退回均从当前姿态召回，回到手动拖放的位置", () => {
  for (const at of [0,400,1480,2300,3110,4830,6350,6750,7060,8960,11999]) {
    const g = game();
    const from = g.step(at);
    g.finish("called");
    const back = g.step(0);
    same(from.pose,back.pose);
    assert.equal(back.cue.phase,"called");
    assert.equal(g.step(1449).cue.phase,"called");
    const done = g.step(1);
    assert.equal(done.cue.phase,"done");
    same({...home,size:1,drive:0,turn:0,brake:0,bank:0,wave:0},done.pose);
  }
});

test("12 秒超时，跨过时间边界的余量用于返程，不重复播放最后一次探头", () => {
  const g = game(-1);
  assert.equal(g.step(11999).cue.seconds,1);
  assert.equal(g.step(201).cue.phase,"timeout");
  const sameTime = game(-1);
  same(g.step(0).pose,sameTime.step(12200).pose);
  assert.equal(g.step(1249).cue.phase,"timeout");
  assert.equal(g.step(1).cue.phase,"done");
});

test("30、60、144 Hz 的两次探头与归程一致，暂停零步长不改变节拍", () => {
  const clocks = [30,60,144].map(hz=>({g:game(-1),hz}));
  for (let i=1;i<=27;i++) {
    const states = clocks.map(({g,hz})=>{
      for (let j=0;j<hz/2;j++) g.step(1000/hz);
      const frozen = g.step(0);
      assert.deepEqual(g.step(0),frozen);
      return frozen;
    });
    for (const s of states.slice(1)) {
      same(states[0].pose,s.pose);
      assert.deepEqual(s.cue,states[0].cue);
    }
  }
});

test("暂停时改尺寸，藏好的鱼不会露尾，探头仍可够到，返程朝新的落点", () => {
  const anchor={x:8,y:-18};
  for (const at of [2210,4300,7000,9820]) {
    const g=game(-1);
    const from=g.step(at);
    g.resize(narrow,anchor);
    const {pose,cue}=g.step(0);
    assert.deepEqual([cue.phase,cue.shore,cue.seconds],[from.cue.phase,from.cue.shore,from.cue.seconds]);
    assert.ok(Math.abs(cue.clueY-pose.y)<=9);
    assert.ok(Math.abs(cue.clueY)<Math.abs(from.cue.clueY));
    if (cue.phase==="hidden") assert.ok(Math.abs(pose.x)>narrow.width/2+pose.size*narrow.fish*.65);
    else assert.ok(Math.abs(pose.x)<narrow.width/2);
    g.finish("called");
    g.step(490);
    g.resize(wide,home);
    assert.equal(g.step(0).cue.phase,"called");
    same(home,g.step(960).pose);
  }
});

test("横屏、大屏和窄屏使用三档鱼身，气泡指向探头一侧，返航力度不超过满幅", () => {
  for (const [width,height,base] of [[320,343,230],[390,570,280],[844,263,180],[1920,837,490]]) {
    for (const size of [.75,1,1.25]) {
      const w={width,height,centreY:height*.54,fish:Math.min(base*size,width*.8)};
      const spot={x:0,y:0};
      for (const t of [3070,4020,8020,9876]) {
        const g=createHideAndSeek(w,spot,createSwim(w,spot).step(0),1);
        const before=g.step(t-1);
        if (t===3070 || t===8020) assert.equal(before.cue.phase,"hidden");
        const {cue,pose}=g.step(1);
        assert.equal(cue.phase,"peek");
        assert.equal(cue.shore,Math.sign(pose.x));
        assert.equal(Math.sign(cue.clueY),t<6850?-1:1);
        assert.ok(Math.abs(cue.clueY-pose.y)<=9);
        assert.ok(w.centreY+pose.y-w.fish*pose.size*.5>0);
        assert.ok(w.centreY+pose.y+w.fish*pose.size*.5<height);
        g.finish("found");
        for(let i=0;i<45;i++) {
          const back=g.step(1000/30).pose;
          assert.ok(back.drive>=0 && back.drive<=1 && Math.abs(back.gazeX)<=1);
        }
      }
    }
  }
});
