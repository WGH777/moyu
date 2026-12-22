import { test } from "node:test";
import assert from "node:assert/strict";
import { habits, habitFor, isHabit } from "../src/pet/habits.ts";
import { areas, practicePoint, contactAt } from "../src/pet/touchAreas.ts";
import { idleAt, isStory } from "../src/pet/life.ts";
import { createPerformance, desktopIdle } from "../src/pet/choreography.ts";
import { storyPropAt } from "../src/pet/storyProp.ts";
import { dorsalProjection, project, unproject } from "../src/pet/swimming.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";

test("六个部位各有一个小习惯，拒绝无匹配的接触和继承属性",()=>{
  assert.deepEqual(Object.values(habits).flatMap(item=>item.areas).sort(),Object.keys(areas).sort());
  assert.deepEqual(Object.keys(areas).map(habitFor),
    ["tidyFlower","stifleLaugh","stifleLaugh","tidyFlower","cheekyTail","bellEcho"]);
  for (const key of [undefined,"body","__proto__","constructor","toString","pocketWarmth"]) {
    assert.equal(isHabit(key),false);
    assert.equal(habitFor(key),undefined);
  }
});

test("实际移动才累计 700 毫秒，抬手、静止、掠过和断触不借用之前的时间",()=>{
  const head={area:"head",side:1};
  for (const mode of ["slow","leave","release","still","gap","sweep"]) {
    const m=createLayeredMotion();
    m.move(80,80,0,head);
    for (let t=20;t<=700;t+=20) {
      m.move(80+t/20+(mode==="sweep"?25:0),80,t,head);
      assert.equal(m.sustainedArea(head),undefined);
    }
    if (mode==="release" || mode==="leave") m[mode]();
    m.move(mode==="still"?115:mode==="sweep"?141:116,80,mode==="gap"?950:720,head);
    assert.equal(m.sustainedArea(head),mode==="slow"?"head":undefined,mode);
  }
});

test("换边或换部位必须重新满足时长，越界第一帧也不能沿用旧位置",()=>{
  const m=createLayeredMotion();
  let at=0;
  for (const target of [{area:"cheek",side:1},{area:"cheek",side:-1},{area:"tail",side:1},{area:"body",side:1}]) {
    for (let i=0;i<40;i++,at+=20) {
      m.move(30+at/20,90,at,target);
      if (i<=34 || target.area==="body") assert.equal(m.sustainedArea(target),undefined);
      if (i>=36 && target.area!=="body") assert.equal(m.sustainedArea(target),target.area);
    }
  }
});

test("四种采样率下，沿六处各自的轨迹轻抚均能触发",()=>{
  for (const hz of [30,60,120,144]) for (const area of Object.keys(areas)) {
    const m=createLayeredMotion();
    const result=new Set();
    for (let i=0;i<=hz*1.2;i++) {
      const t=i*1000/hz;
      const {part,x,y}=practicePoint(area,t);
      const target=contactAt(part,x,y);
      if (!m.move(26+x*228/1311,27+y*196/1128,t,target)) continue;
      const matched=m.sustainedArea(target);
      if (matched) {
        assert.ok(t>=700);
        result.add(matched);
      }
    }
    assert.deepEqual([...result],[area],area+" @ "+hz);
  }
});

test("只替换原有三秒待机时段，不依赖谈话主题，不改变睡眠和绘制节奏",()=>{
  for (const id of Object.keys(habits)) {
    assert.ok(isHabit(id) && isStory(id));
    assert.equal(desktopIdle(id,9000,9000),false);
    assert.equal(idleAt(42000,"meal",id,true),"normal");
    assert.deepEqual([41999,42000,44999,45000,81000,89600,92000].map(t=>idleAt(t,"shell",id)),
      ["normal",id,id,"normal","drowsy","yawn","sleep"]);
  }
});

function play(id,hz) {
  const actor=createPerformance();
  const frames=[];
  for (let i=0;i<=hz*3;i++) {
    const {pose}=actor.step(id,i?1000/hz:0);
    assert.ok(Object.values(pose).every(Number.isFinite));
    frames.push({...pose});
  }
  return ms=>frames[Math.round(ms*hz/1000)];
}

for (const hz of [30,60,120]) test(hz+" 帧下四段表演的视线、鳍尾与表情按顺序衔接",()=>{
  const flower=play("tidyFlower",hz);
  assert.ok(flower(380).glanceY < -16 && flower(700).roll>6);
  assert.ok(flower(1200).near<.05 && flower(2050).lift>19);
  const laugh=play("stifleLaugh",hz);
  assert.ok(laugh(700).blush>.35 && laugh(700).gape<10);
  assert.ok(laugh(1260).lift>laugh(1510).lift+14 && laugh(1720).lift>laugh(1510).lift+10);
  assert.ok(laugh(2280).near<.12 && laugh(2280).far>.92);
  const tail=play("cheekyTail",hz);
  assert.ok(tail(200).wag>14 && tail(470).glance>22);
  assert.ok(tail(1270).wag< -12 && tail(2050).brow< -.56 && tail(2360).near<.08);
  const bell=play("bellEcho",hz);
  assert.ok(bell(400).peer>.8 && bell(730).glint>.8 && bell(1050).far<.05);
  assert.ok(bell(1780).glance< -17 && bell(2320).bend>24);
  for (const at of [flower,laugh,tail,bell]) {
    const end=at(3000);
    assert.ok(Math.abs(end.roll)<.4 && Math.abs(end.lift)<1 && end.near>.98 && end.far>.98);
  }
});

test("花瓣闪光、铃铛音符各自在场内出现，收场不残留，换表情不跳帧",()=>{
  for (const id of Object.keys(habits)) {
    const actor=createPerformance();
    const pose={...actor.step(id,1150).pose};
    assert.deepEqual(actor.step("normal",0).pose,pose);
    for (const ms of [0,3000]) assert.ok(!storyPropAt(id,ms));
    assert.equal(!!storyPropAt(id,1600),id==="tidyFlower" || id==="bellEcho");
  }
  assert.ok(storyPropAt("bellEcho",1560).y<storyPropAt("bellEcho",820).y);
});

test("理花甩头时背鳍前根留在额头后方，转身时触点仍能还原",()=>{
  const pivot=[824,407], tip={x:809,y:194};
  for (let angle=-25;angle<=25;angle++) for (const turn of [0,.25,.5,.75,1]) {
    const transform=dorsalProjection(turn,angle);
    const root=project({x:580,y:275},pivot,transform);
    assert.ok(root.y>=275+.2*(root.x-580)-.01);
    const hit=unproject(project(tip,pivot,transform),pivot,transform);
    assert.ok(Math.hypot(hit.x-tip.x,hit.y-tip.y)<1e-6);
  }
});
