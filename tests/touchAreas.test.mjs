import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
import { areas, contactAt, createContactTrack, practicePoint } from "../src/pet/touchAreas.ts";
import { createPerformance, joints } from "../src/pet/choreography.ts";
import { project, tailProjection, unproject } from "../src/pet/swimming.ts";
import { createCuddle } from "../src/pet/interaction.ts";
import { holdMs } from "../src/pet/life.ts";

const spot = (area,side=1) => ({area,side});
const all = Object.keys(areas);

test("图层先于区域，左右脸、铃铛和肚子互不覆盖，胸鳍和身侧沿用普通轻抚", () => {
  assert.deepEqual(contactAt("torso",172,704),spot("cheek",-1));
  assert.deepEqual(contactAt("torso",610,800),spot("cheek"));
  assert.deepEqual(contactAt("torso",318,956),spot("bell"));
  assert.deepEqual(contactAt("torso",483,955),spot("belly"));
  assert.deepEqual(contactAt("torso",405,371),spot("head"));
  assert.deepEqual(contactAt("torso",856,661),spot("body"));
  for (const fin of ["left","right"]) assert.deepEqual(contactAt(fin,335,971),spot("body"));
  assert.deepEqual(contactAt("dorsal",610,400),spot("dorsal"));
  assert.deepEqual(contactAt("tail",990,640,true),spot("tail",-1));
});

test("六条练习轨迹从起点到终点都落在对应的原画分区", () => {
  assert.equal(all.length,6);
  for (const area of all) for (let t=0;t<=2100;t+=5) {
    const {part,x,y}=practicePoint(area,t);
    assert.equal(contactAt(part,x,y).area,area);
  }
});

test("鱼身旋转、缩放、转向和双侧尾鳍交接时，光标投影能还原到同一触点", () => {
  const source={x:1143,y:614}, anchor=[962,720], centre=[540,625];
  for (const turn of [0,.15,.39,.5,.52,.75,1]) {
    const trunk={x:245*turn+5,y:-14,rotate:-15,sx:.98,sy:1.04};
    for (const fin of Object.values(tailProjection(turn,-17)).filter(Boolean)) {
      const raw=project(project(source,anchor,fin),centre,trunk);
      const local=unproject(unproject(raw,centre,trunk),anchor,fin);
      assert.ok(Math.hypot(local.x-source.x,local.y-source.y)<1e-9);
      assert.deepEqual(contactAt("tail",local.x,local.y,fin.sx<0),spot("tail",Math.sign(fin.sx)));
    }
  }
});

test("边界轻颤不会换区或重放亮光，连续越界满 48 ms 才接管", () => {
  const track=createContactTrack(), bell=spot("bell"), belly=spot("belly");
  track.accept(bell,0);
  track.accept(belly,80);
  track.accept(bell,110);
  track.accept(belly,150);
  track.accept(belly,197);
  assert.deepEqual(track.sample(197),{...bell,age:197});
  track.accept(belly,198);
  assert.deepEqual(track.sample(198),{...belly,age:48});
  track.accept(spot("body"),200);
  track.accept(spot("body"),260);
  assert.equal(track.sample(260),undefined);
  track.clear();
  track.accept(spot("cheek"),301);
  track.accept(spot("cheek",-1),320);
  track.accept(spot("cheek",-1),370);
  assert.equal(track.sample(370).side,-1);
});

test("落点、微颤和注视不算抚摸，松手、离开和过期后清除部位", () => {
  for (const end of ["leave","release","glance","timeout"]) {
    const m=createLayeredMotion();
    m.move(110,120,0,spot("tail"));
    m.move(110.1,120,15,spot("tail"));
    assert.equal(m.step(20,20).touch,undefined);
    m.move(115,120,40,spot("head"));
    assert.equal(m.step(45,25).touch.area,"head");
    if (end!=="timeout") m[end](0,0);
    const now=end==="timeout" ? 40+holdMs : 60;
    assert.equal(m.step(now,now-45).touch,undefined);
    m.move(118,120,now+10,spot("belly"));
    assert.equal(m.step(now+10,10).touch,undefined);
    m.move(121,120,now+30,spot("belly"));
    assert.deepEqual(m.step(now+30,20).touch,{...spot("belly"),age:0});
  }
});

test("快扫惊讶先播，恢复后跟随当前部位，不补播旧部位", () => {
  const m=createLayeredMotion();
  m.move(20,80,0,spot("tail"));
  m.move(60,80,20,spot("tail"));
  for (let t=40;t<=320;t+=20) {
    m.move(60+t/10,80,t,spot("cheek"));
    const input=m.step(t,20);
    if (t<320) {
      assert.equal(input.mood,"surprised");
      assert.equal(input.touch,undefined);
    } else assert.equal(input.touch.area,"cheek");
  }
});

function play(area,hz=60,side=1) {
  const motion=createLayeredMotion(), rig=createPerformance(), frames=[];
  const dt=1000/hz;
  for (let i=0;i<=2*hz;i++) {
    const ms=i*dt, {x,y}=practicePoint(area,ms);
    motion.move(26+x*228/1311,27+y*196/1128,ms,spot(area,side));
    const input=motion.step(ms,i ? dt : 0,false);
    const {pose,phase}=rig.step(input.touch?"snug":"normal",i ? dt : 0,false,false,input);
    frames.push({ms,input,...pose,bones:joints(pose,phase,input)});
  }
  return frames;
}

test("摸头先眯眼再低头，持续轻抚保持小幅回应", () => {
  const frames=play("head");
  const first=frames[10], held=frames[34];
  assert.ok(first.near<.6 && Math.abs(first.lift)<5);
  assert.ok(held.near<.01 && held.far<.01 && held.lift < -10 && held.roll < -3);
  assert.ok(frames.slice(45).every(p=>p.bones.lift<15 && p.gape<2));
});

test("蹭哪侧脸就先眯哪只眼，另一只眼稍后偷看，重心跟手", () => {
  for (const side of [-1,1]) {
    const frames=play("cheek",60,side), early=frames[12], peek=frames[51];
    assert.ok((early.far-early.near)*side>.35);
    assert.ok(frames[27].shift*side>15);
    assert.ok((peek.far-peek.near)*side>.55 && peek.blush>.9);
  }
});

test("挠肚子会笑着收鳍，连续动作里有张合和起伏", () => {
  const frames=play("belly").slice(27);
  assert.ok(frames.every(p=>p.arch<-.95 && p.curl>.35 && p.gape>35));
  for (const key of ["lift","gape","bones"]) {
    const values=frames.map(p=>key==="bones" ? p.bones.right : p[key]);
    assert.ok(Math.max(...values)-Math.min(...values)>4,key);
  }
});

test("顺背鳍看向上方，换向时鳍尖跟着摆动", () => {
  const frames=play("dorsal").slice(20);
  assert.ok(frames.every(p=>p.glanceY < -14));
  assert.ok(frames.some(p=>p.crest>3 && p.bones.dorsal>3));
  assert.ok(frames.some(p=>p.crest < -3 && p.bones.dorsal < -3));
});

test("尾巴先甩再回弹，眼神早于转身，两侧姿势相反", () => {
  for (const side of [-1,1]) {
    const frames=play("tail",60,side);
    assert.ok(frames[10].glance*side>20 && Math.abs(frames[10].roll)<1);
    assert.ok(frames[13].wag*side>6 && frames[30].wag*side < -4);
    assert.ok(frames[30].roll*side>6);
    assert.ok(frames.slice(50).every(f=>Math.abs(f.wag)<4));
  }
});

test("擦铃铛先低头看，只亮一回，跨刷新率不丢动作", () => {
  for (const hz of [30,60,120,144]) {
    const frames=play("bell",hz);
    assert.ok(frames[Math.round(.21*hz)].peer>.7);
    const lit=frames.filter(f=>f.glint>.5);
    assert.ok(lit.length>hz*.18 && lit.length<hz*.32);
    assert.ok(frames.slice(hz).every(f=>f.glint<.001 && f.lift < -19));
  }
});

test("相同距离加快往返，六个部位都要能从尾摆和鱼身起伏看出变化", () => {
  // Hold the region constant to measure the complete rig after the initial gesture.
  function measure(area,hz,speed) {
    const motion=createLayeredMotion(), rig=createPerformance();
    const lifts=[], tails=[];
    for (let i=0;i<2*hz;i++) {
      const ms=i*1000/hz;
      motion.move(104+Math.abs((ms*speed/1000)%48-24),121,ms,spot(area));
      const input=motion.step(ms,1000/hz);
      const {pose,phase}=rig.step("snug",1000/hz,false,false,input);
      if (ms<500) continue;
      assert.equal(input.touch.area,area);
      const bones=joints(pose,phase,input);
      lifts.push(bones.lift);
      tails.push(bones.tail);
    }
    const range=values=>Math.max(...values)-Math.min(...values);
    return {lift:range(lifts),tail:range(tails)};
  }
  for (const area of all) for (const hz of [30,60,120,144]) {
    const slow=measure(area,hz,35), fast=measure(area,hz,360);
    assert.ok(fast.lift>slow.lift*1.3 && fast.tail>slow.tail*1.2,area+" "+hz);
  }
});

test("十秒中反复换区和换向不重置力度，不重复触发三秒飞吻", () => {
  for (const hz of [30,60,120,144]) {
    const motion=createLayeredMotion(), cuddle=createCuddle(), seen=new Set();
    let kisses=0;
    for (let i=0;i<=hz*10;i++) {
      const ms=i*1000/hz, area=all[Math.floor(ms/600)%all.length];
      if (motion.move(80+Math.abs(ms%960-480)/5,145,ms,spot(area)) && cuddle.sample(ms)) kisses++;
      const input=motion.step(ms,1000/hz);
      if (ms>180) {
        assert.equal(input.mood,"content");
        assert.ok(input.energy>.35);
        seen.add(input.touch.area);
      }
    }
    assert.deepEqual([...seen],all);
    assert.equal(kisses,1);
    motion.release();
    for (let t=1;t<3*hz;t++) motion.step(10000+t*1000/hz,1000/hz);
    assert.equal(motion.step(13000,1000/hz).settled,true);
  }
});

test("指定表情、暗号、小故事和减少动态保持原编排，旧触点不会覆盖", () => {
  const {input}=play("bell")[21];
  for (const face of ["kiss","joy","bellDuet","inspectBell","sleep","snug"]) {
    const a=createPerformance(), b=createPerformance();
    for (let i=0;i<12;i++) {
      const pose=a.step(face,30,face==="snug",false,input).pose;
      const expected=b.step(face,30,face==="snug",false,{...input,touch:undefined}).pose;
      assert.deepEqual(pose,expected);
    }
  }
});
