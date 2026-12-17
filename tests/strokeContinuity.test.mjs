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

function dragAcross(hz, speed, direction = 1, seconds = 1.5) {
  const rig = createLayeredMotion(), track = createPerformance(), dt = 1000/hz;
  const samples = [];
  function frame(t, allow = true) {
    const input = rig.step(t, dt, allow);
    const face = input.nuzzle ? "nuzzle" : input.mood === "content" ? "snug" : "normal";
    const {pose, phase} = track.step(face, dt, false, false, input);
    return {input, body:joints(pose, phase, input), face:{...pose}};
  }
  for (let i = 0; i <= hz*seconds; i++) {
    const distance = i*speed/hz % 216;
    rig.move(128 + direction*(54 - Math.abs(distance - 108)), 130, i*dt);
    samples.push(frame(i*dt));
  }
  return {rig, frame, samples};
}

test("相同路径，轻抚闭眼微笑，快抚笑开嘴，侧身与尾拍更明显", () => {
  const range = (samples, key) => {
    const values = samples.map(s => s.body[key]);
    return Math.max(...values)-Math.min(...values);
  };
  for (const hz of rates) {
    const slow = dragAcross(hz,72,1,2).samples.slice(hz);
    const quick = dragAcross(hz,600,1,2).samples.slice(hz);
    assert.ok(slow.every(s=>s.face.near<.01 && s.face.gape<1 && s.face.bend>20));
    assert.ok(quick.every(s=>s.face.gape>22 && s.input.mood==="content"));
    assert.ok(range(quick,"shift")>range(slow,"shift")*1.35);
    assert.ok(range(quick,"tail")>range(slow,"tail")*1.2);
    assert.ok(quick.every(s=>Math.abs(s.body.shift)<45));
  }
});

test("换向先转身再带动尾根，停手时保留惯性", () => {
  for (const hz of rates) {
    const {samples,rig,frame} = dragAcross(hz,216,1,1);
    // Both runs have the same swim beat. Subtract them to isolate the
    // steering response even when a tail beat opposes the new direction.
    const mirror = dragAcross(hz,216,-1,1).samples.slice(hz/2);
    const reversal = samples.slice(hz/2);
    const cross = reversal.findIndex(s=>s.body.shift < 0);
    assert.ok(cross>0 && cross*1000/hz<140);
    const steering = reversal.map((s,i)=>(s.body.tail-mirror[i].body.tail)/2);
    const lag = (steering.findIndex(x=>x>0)-cross)*1000/hz;
    assert.ok(lag>=60 && lag<=150);
    assert.ok(steering[cross]<-1.5 && steering.at(-1)>2.5);
    const end = samples.at(-1).body;
    rig.release();
    const coast = frame(1000+1000/hz).body;
    assert.ok(coast.shift<0 && coast.shift>end.shift);
    for (let i=1;i<=hz*3;i++) frame(1000+1000*i/hz);
    assert.ok(frame(4100).input.settled);
  }
});

test("轻抚停留后只回蹭一次，先看手再贴近，左右方向对称，随后回正", () => {
  for (const hz of rates) for (const side of [-1,1]) {
    const {frame} = dragAcross(hz,72,side);
    const look = [];
    for(let i=1;i<=hz*4;i++)look.push(frame(1500+i*1000/hz));
    const at = sec => look[Math.round(sec*hz)-1];
    assert.equal(look.filter((v,i)=>v.input.nuzzle&&!look[i-1]?.input.nuzzle).length,1);
    assert.ok(!at(.16).input.nuzzle && at(.35).input.nuzzle);
    assert.ok(at(.45).face.near > .6);
    assert.ok(at(.95).face.near < .23 && at(.95).face.blush > .5);
    assert.ok(at(.95).body.shift*side>28 && Math.abs(at(.45).body.shift)<18);
    assert.ok(at(1.1).body.shift*side>18);
    assert.ok(!at(1.7).input.nuzzle && Math.abs(at(2.3).body.shift)<.1);
    assert.ok(at(3.8).input.settled);
  }
});

test("短划、抖动、快扫、离开、拖动、其他表情和长断流不触发回蹭", () => {
  for(const [speed,seconds,interrupt] of [[70,.5],[10,1.5],[600,1.5],[1100,1.5],[72,1.5,"leave"],
    [72,1.5,"release"],[72,1.5,"other"],[72,1.5,"late"]]){
    const {rig,frame}=dragAcross(60,speed,1,seconds);
    if(interrupt==="leave")rig.leave();
    if(interrupt==="release")rig.release();
    for(let age=interrupt==="late"?800:10;age<=2000;age+=10){
      const allow=interrupt!=="other"||age>300;
      assert.ok(!frame(seconds*1000+age,allow).input.nuzzle);
    }
  }
});

test("回蹭中重新抚摸立即接管，短时连续停留不重复讨摸",()=>{
  const {rig,frame}=dragAcross(60,72);
  for(let t=1510;t<=2330;t+=10)frame(t);
  const peak=frame(2340);
  assert.ok(peak.input.nuzzle);
  rig.move(180,130,2350);
  rig.move(177,130,2370);
  const takeover=frame(2370);
  assert.equal(takeover.input.mood,"content");
  assert.ok(!takeover.input.nuzzle && Math.abs(takeover.body.shift-peak.body.shift)<6);
  for(let t=2380;t<=5000;t+=10){
    if(t<3700)rig.move(177-(t-2370)*.07,130,t);
    assert.ok(!frame(t).input.nuzzle);
  }
});

test("停在鱼身上方时向上蹭，停在下方时低头，手动动作可以打断且不补演",()=>{
  for(const sign of [-1,1]){
    const rig=createLayeredMotion(),track=createPerformance();
    for(let t=0;t<=2900;t+=10){
      if(t<=1500)rig.move(125,133+sign*40*(t/750-1),t);
      const input=rig.step(t,10,t!==2480);
      const face=input.nuzzle?"nuzzle":input.mood==="content"?"snug":"normal";
      const {pose}=track.step(face,10,false,false,input);
      if(t===2450){
        assert.ok(input.nuzzle);
        assert.ok(pose.lift*sign < -15);
      }
      if(t>=2480)assert.ok(!input.nuzzle);
    }
  }
});
