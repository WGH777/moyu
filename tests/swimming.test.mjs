import { test } from "node:test";
import { strict as assert } from "node:assert";
import { ref, shallowRef } from "vue";
import { createSwim, limits, swimJoints, traceLoop, unproject } from "../src/pet/swimming.ts";
import { useSwimming } from "../src/pet/useSwimming.ts";
import { createCuddle } from "../src/pet/interaction.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";

const phone = { width:390, height:586, centreY:296, fish:280 };
const desk = { width:1363, height:656, centreY:354, fish:430 };
const origin = { x:0, y:0 };
const near = (a,b,epsilon=.001) => assert.ok(Math.abs(a-b) < epsilon, a+" ~ "+b);

test("向右上方带路会先抬头加速、错峰摆鳍，再在手边减速，改向保留惯性", () => {
  const swim = createSwim(phone,origin);
  swim.guide({x:80,y:-155});
  const s = { ...swim.step(180) };
  assert.ok(s.x > 0 && s.x < 80 && s.y < 0 && s.turn > .5 && s.drive > .5 && s.pitch > 0);
  assert.ok(s.gazeX > 0 && s.gazeY < 0);
  const bones = {left:0,right:0,dorsal:0,tail:0,roll:0};
  swimJoints(bones, s);
  assert.equal(new Set(Object.values(bones)).size,5);
  swim.guide({x:-80,y:130});
  const reversed = { ...swim.step(1) };
  assert.ok(reversed.x > s.x && reversed.turn < s.turn);
  const arrived = swim.step(1450);
  near(arrived.x,-80,.03);
  near(arrived.y,130,.03);
  assert.ok(arrived.drive < .06 && arrived.turn < .01);
});

test("30、60、120 Hz 模拟同段旅程，停表不动，长挂起不补播", () => {
  const states = [30,60,120].map(hz => {
    const a = createSwim(phone,origin);
    a.guide({x:75,y:-62});
    for (let i=0; i<hz/2; i++) a.step(1000/hz);
    const frozen = {...a.step(0)};
    assert.deepEqual(a.step(0),frozen);
    return frozen;
  });
  for (const key of Object.keys(states[0])) {
    for (const b of states.slice(1)) near(states[0][key],b[key]);
  }
  const a = createSwim(phone,origin), b = createSwim(phone,origin);
  assert.deepEqual(a.step(100000), b.step(50));
});

test("极端坐标、快速反向和横竖屏变化都限制在海湾内，保留足够的转身空间", () => {
  const swim = createSwim(desk, origin);
  for (const w of [desk, phone, {...phone,width:320,fish:256}, {...desk,height:200,centreY:112,fish:176}]) {
    swim.resize(w, origin);
    for (let i=0; i<300; i++) {
      if (i%22===0) swim.guide({x:i%44 ? 5000 : -5000,y:i%66 ? -4000 : 4000});
      const s = swim.step(25);
      const bound = limits(w,s.size);
      assert.ok(Math.abs(s.x)<=bound.x && s.y>=-bound.up && s.y<=bound.down);
      assert.ok(Object.values(s).every(Number.isFinite));
    }
  }
});

test("停手后自行巡游，抚摸、按住和睡眠停在原处，靠岸回到进入前的位置", () => {
  const home = {x:-30,y:98};
  const a = createSwim(phone,home);
  a.guide({x:80,y:-150});
  for(let i=0;i<6;i++) a.step(1000,false,true);
  near(a.position().x,80);
  for(let i=0;i<5;i++) a.step(1000);
  assert.ok(a.position().x < 70);
  a.hold({x:61,y:33});
  for(let i=0;i<7;i++) a.step(1000,true);
  assert.deepEqual(a.position(), {x:61,y:33});
  a.dock();
  assert.equal(a.arrived(),false);
  a.step(650,true);
  a.step(1000);
  assert.equal(a.arrived(),true);
  near(a.position().x,home.x,.01);
  near(a.position().y,home.y,.01);
});

function circle(sign=1, radius=69, count=36) {
  return Array.from({length:count+1}, (_,i) => ({
    x:183 + Math.cos(2*Math.PI*sign*i/count)*radius,
    y:262 + Math.sin(2*Math.PI*sign*i/count)*radius*.83,
  }));
}
function closed([start,...points]) {
  const path = traceLoop(start);
  for (const p of points) path.add(p);
  return path.closed();
}
test("顺逆时针、稀疏采样和未完全闭合的圈都可识别，轻点、折返和小抖动不触发", () => {
  for (const ring of [circle(),circle(-1),circle(-1,50,7),circle().slice(0,-3)]) assert.ok(closed(ring));
  for (const path of [[origin],circle(1,14),circle().slice(0,21),
    [origin,{x:100,y:100},origin],Array.from({length:1500},(_,i)=>({x:i%100,y:i%2}))]) {
    assert.equal(closed(path),false);
  }
});

test("朝向变化后，按实际尾鳍的旋转、缩放和轴心取样，侧对屏幕时不命中零宽图层", () => {
  const t = {x:-800,y:-253,sx:-1,sy:1,rotate:90};
  const local = unproject({x:152,y:307},[962,720],t);
  near(local.x,1122);
  near(local.y,730);
  assert.equal(unproject(origin,[962,720],{...t,sx:0}),undefined);
});

test("连续轻抚三秒只回应一次，停顿、抬手重新计时，静止输入不算抚摸", () => {
  const cuddle = createCuddle();
  const motion = createLayeredMotion();
  let count = 0;
  for (let ms=0;ms<9000;ms+=30) {
    if (motion.move(110 + Math.sin(ms/100)*23,122,ms) && cuddle.sample(ms)) count++;
  }
  assert.equal(count,1);
  cuddle.end();
  for(let i=0;i<40;i++) assert.equal(motion.move(110,122,10000+i*120),undefined);
  for(let i=0;i<15;i++) assert.equal(cuddle.sample(15000+i*200),false);
  for(let i=0;i<15;i++) assert.equal(cuddle.sample(19000+i*200),false);
  assert.ok(cuddle.sample(22000));
  cuddle.end();
  assert.equal(cuddle.sample(22050),false);
});

function rig() {
  const enabled = ref(true);
  const style = new Map();
  let capture = null;
  const water = shallowRef({
    clientWidth:phone.width,clientHeight:phone.height,
    style:{ setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k) },
    getBoundingClientRect:()=>({left:0,top:45,width:phone.width}),
    setPointerCapture:id=>{capture=id;}, hasPointerCapture:id=>id===capture,
    releasePointerCapture:()=>{capture=null;},
  });
  const pet = shallowRef({offsetWidth:phone.fish,offsetTop:phone.centreY});
  let gifts = 0;
  const v = useSwimming(water,pet,ref(origin),enabled,()=>{},()=>gifts++);
  const input = (p, type="pointermove", pointerId=2) => ({
    type,pointerId,button:0,isPrimary:true,clientX:p.x,clientY:p.y,
  });
  function draw() {
    const ring = circle();
    v.dip(input(ring[0],"pointerdown"));
    for (const point of ring.slice(1)) v.steer(input(point));
  }
  return { v, enabled, draw, input, style, capture:()=>capture, gifts:()=>gifts };
}

test("捉迷藏必须主动邀请，画线未松手或已靠岸不能进入，开局清理旧路线", () => {
  const r = rig(), v = r.v;
  assert.equal(v.startHide(),false);
  v.toggle();
  for (let i=0;i<60;i++) v.step(1000,false);
  assert.equal(v.hunt.value,undefined);
  r.draw();
  assert.equal(v.startHide(),false);
  assert.equal(r.capture(),2);
  v.finish(r.input(circle()[0],"pointerup"));
  assert.ok(v.route.value);
  assert.ok(v.startHide());
  assert.equal(v.route.value,"");
  assert.deepEqual(v.marks.value,[]);
  assert.equal(v.startHide(),false);
  v.replay();
  v.toggle();
  r.draw();
  assert.equal(r.capture(),null);
  assert.equal(v.route.value,"");
  for (let i=0;i<14;i++) v.step(1000,false);
  assert.equal(r.gifts(),0);
  assert.equal(r.style.size,0);
  assert.equal(v.hunt.value,undefined);
  assert.equal(v.sailing.value,false);
  assert.equal(v.startHide(),false);
  v.toggle();
  v.toggle();
  assert.equal(v.startHide(),false);
});

test("捉迷藏长挂起不快进，暂停、重新测量和继续保持拍子，暂停中能立刻召回", () => {
  const r=rig(), v=r.v;
  v.toggle();
  v.startHide();
  v.step(1000,false);
  v.step(1000,false);
  assert.equal(v.hunt.value.phase,"hidden");
  v.step(50000,false);
  assert.equal(v.hunt.value.seconds,10);
  const frozen=Array.from(r.style);
  v.step(800,true);
  v.resize();
  assert.deepEqual(Array.from(r.style),frozen);
  v.step(1340,false);
  assert.equal(v.hunt.value.phase,"peek");
  v.step(500,true);
  v.finishHide("called",true);
  assert.equal(r.style.size,0);
  assert.equal(v.sailing.value,false);
  assert.equal(v.expression.value,"normal");
  assert.equal(v.hunt.value,undefined);
});

test("找到后再召回可跳过返程，减少动态或切到小窗不留隐藏状态，不补玩", () => {
  const r=rig(), v=r.v;
  for (const mode of ["found","called","disable","return"]) {
    v.toggle();
    v.startHide();
    for (let i=0;i<4;i++) v.step(1000,false);
    if (mode!=="disable") {
      v.finishHide(mode==="found"?"found":"called");
      assert.equal(v.hunt.value.seconds,0);
      v.step(200,false);
      assert.ok(r.style.size);
    }
    if (mode==="disable" || mode==="return") r.enabled.value=false;
    else v.finishHide("called");
    r.enabled.value=true;
    assert.equal(r.style.size,0);
    assert.equal(v.hunt.value,undefined);
    assert.equal(v.sailing.value,false);
    assert.equal(v.step(900,false),undefined);
  }
  assert.equal(r.gifts(),0);
});

test("水面手势只响应起始指针，限制泡泡数量，丢失捕获和取消不会误送爱心", () => {
  const r = rig();
  r.v.toggle();
  for (const type of ["pointercancel","lostpointercapture","pointerup"]) {
    r.draw();
    assert.equal(r.capture(),2);
    assert.ok(r.v.marks.value.length<=28);
    r.v.finish(r.input(circle()[0],"pointerup",3));
    assert.equal(r.gifts(),0);
    r.v.finish(r.input(circle()[0],type));
    assert.equal(r.capture(),null);
    assert.equal(r.gifts(),0);
    for(let i=0;i<6;i++) r.v.step(1000,false);
    assert.equal(r.gifts(),type==="pointerup" ? 1 : 0);
  }
  r.v.finish(r.input(circle()[0],"pointerup"));
  assert.equal(r.gifts(),1);
});

test("切换减少动态、退出与重新进入可清理水面捕获、临时样式和游动状态", () => {
  const r = rig();
  r.v.toggle(); r.draw(); r.v.step(210,false);
  assert.ok(r.style.size && r.v.sailing.value);
  r.enabled.value=false;
  assert.equal(r.capture(),null);
  assert.ok(!r.style.size && !r.v.sailing.value);
  r.v.toggle();
  assert.equal(r.v.swimming.value,false);
  r.enabled.value=true;
  r.v.toggle();
  r.v.step(600,false);
  r.v.resize();
  assert.ok(r.v.swimming.value);
  r.v.toggle(); r.v.step(500,false); r.v.step(900,false);
  assert.ok(!r.style.size && !r.v.sailing.value);
});

test("快速画折线后沿拐点游过，点击重播，抚摸能立刻接管，不自动发爱心", () => {
  const r=rig();
  r.v.toggle();r.v.step(700,false);
  const line = [{x:110,y:224},{x:110,y:441},{x:277,y:441},{x:277,y:224}];
  r.v.dip(r.input(line[0],"pointerdown"));
  line.slice(1).forEach(p=>r.v.steer(r.input(p)));
  r.v.finish(r.input(line[3],"pointerup"));
  assert.ok(r.v.replayable.value && r.v.route.value);
  const pass = [];
  for(let i=0;i<360;i++) {
    const s=r.v.step(16,false);
    if (!pass.length && s.y>85 && s.x < -45) pass.push("left");
    if (pass.length===1 && s.y>70 && s.x>65) pass.push("right");
    if (!r.v.route.value) break;
  }
  assert.deepEqual(pass,["left","right"]);
  assert.equal(r.v.route.value,"");
  assert.ok(r.v.position().y < -110);
  r.v.replay(); r.v.step(400,false);
  assert.ok(r.v.route.value);
  r.v.hold();
  assert.equal(r.v.route.value,"");
  assert.equal(r.gifts(),0);
});

test("一键爱心按相同节奏游完，暂停不推进，结束只回一次飞吻", () => {
  for (const hz of [30,60,120]) {
    const r=rig();
    r.v.toggle(); r.v.replay();
    const p = r.v.position();
    r.v.step(0,false);
    assert.deepEqual(p,r.v.position());
    for(let i=0;i<hz*8;i++) r.v.step(1000/hz,false);
    assert.equal(r.gifts(),1);
    assert.equal(r.v.replayable.value,false);
    r.v.reset();
    assert.equal(r.v.route.value,"");
  }
});

test("长笔迹采样有上限，压缩后仍保留端点，已游进度和坐标有效", async () => {
  const {makeTrail} = await import("../src/pet/swimTrail.ts");
  const p = makeTrail(origin);
  let last=origin;
  for(let i=1;i<=5000;i++) {
    last={x:i%2*100,y:i%3*40};
    p.append(last);
    const pos=p.advance(16,origin,150);
    assert.ok(Number.isFinite(pos.x+pos.y+p.fraction()));
    assert.ok(p.fraction()>=0 && p.fraction()<=1);
  }
  assert.ok(p.points().length<=128);
  assert.deepEqual(p.points()[0],origin);
  assert.deepEqual(p.points().at(-1),last);
});

test("自主巡游先摆尾再滑行，收尾后仍向前，随后减速，不用双鳍急刹",()=>{
  const a=createSwim(desk,origin);
  const push={...a.step(500)};
  const relax={...a.step(600)};
  const glide={...a.step(400)};
  const slow={...a.step(400)};
  assert.ok(push.drive>.4 && glide.drive<push.drive*.25);
  const travel=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  assert.ok(relax.x<glide.x && glide.x<slow.x);
  assert.ok(travel(relax,glide)>travel(glide,slow));
  assert.equal(glide.brake,0);
  const next={...a.step(800)};
  assert.ok(next.drive>slow.drive+.2 && next.beat>slow.beat);
});

test("转身时胸鳍左右用力不同，换向时对调，到手边收速时张鳍再放松",()=>{
  const swim=createSwim(phone,origin);
  swim.guide({x:80,y:-90});
  const turn={...swim.step(140)};
  assert.ok(turn.bank>.25 && turn.brake<.2);
  const braked={...swim.step(260)};
  assert.ok(braked.brake>.5);
  const bones=(s)=>{
    const joints={left:0,right:0,dorsal:0,tail:0,roll:0};
    swimJoints(joints,s);
    return joints;
  };
  const neutral=bones({...braked,brake:0}), open=bones(braked);
  assert.ok(open.left>neutral.left && open.right<neutral.right);
  assert.equal(open.tail,neutral.tail);
  swim.guide({x:-80,y:-90});
  assert.ok(swim.step(140).bank<-.2);
  const settled=swim.step(1500);
  assert.ok(settled.brake<.03 && Math.abs(settled.bank)<.01);
});

test("巡游跨 30、60、120 Hz 保持相同节奏，按住和松手时不重放先前冲程",()=>{
  const frames=[30,60,120].map(hz=>{
    const swim=createSwim(phone,origin);
    for(let i=0;i<hz*25;i++) {
      const s=swim.step(1000/hz);
      const b=limits(phone,s.size);
      assert.ok(Math.abs(s.x)<=b.x && s.y>=-b.up && s.y<=b.down);
      assert.ok(s.drive>=0 && s.drive<=1 && Math.abs(s.bank)<=1);
    }
    const last={...swim.step(0)};
    swim.hold({x:72,y:62});
    for(let i=0;i<4;i++) swim.step(1000,true);
    assert.deepEqual(swim.position(),{x:72,y:62});
    for(let i=0;i<4;i++) swim.step(1000);
    const launch=swim.step(80);
    assert.ok(Math.hypot(launch.x-72,launch.y-62)<1);
    return last;
  });
  for(const key of Object.keys(frames[0])) {
    for(const other of frames.slice(1)) near(frames[0][key],other[key]);
  }
});

test("长巡游在 90、144、165 Hz 和不规则帧间隔下，逐秒位置与 120 Hz 参考相差不到 1 CSS 像素",()=>{
  function sample(intervals) {
    const fish=createSwim(desk,origin);
    const snapshots=[];
    let t=0, i=0;
    for(let second=1;second<=80;second++) {
      // Split only the interval crossing a checkpoint. Do not round a frame
      // to integer milliseconds or let the error accumulate over 80 seconds.
      const end=second*1000;
      while(t<end-1e-7) {
        const dt=Math.min(intervals[i++%intervals.length],end-t);
        fish.step(dt);
        t+=dt;
      }
      snapshots.push({...fish.step(0)});
    }
    return snapshots;
  }
  const reference=sample([1000/120]);
  for(const timing of [[1000/90],[1000/144],[1000/165],[16,17,10,22,15,25,7],[18,33,44,17,9,18]]) {
    sample(timing).forEach((pose,i)=>{
      const ref=reference[i];
      const delta=Math.hypot(ref.x-pose.x,ref.y-pose.y);
      assert.ok(delta<1, "间隔 "+timing+" 第 "+(i+1)+" 秒位置差 "+delta);
      assert.ok(Math.abs(ref.turn-pose.turn)<.05);
      assert.ok(Math.abs(ref.beat-pose.beat)<.12);
    });
  }
});

test("巡游中发现铃铛时沿原方向滑停，表演结束后恢复，画线与靠岸优先",()=>{
  const fish=createSwim(desk,origin);
  fish.step(1050);
  const start=fish.position();
  fish.coastToRest();
  assert.deepEqual(fish.position(),start);
  let prev=start, lastSpeed=Infinity;
  for(let i=0;i<20;i++) {
    fish.step(50);
    const p=fish.position();
    const speed=Math.hypot(p.x-prev.x,p.y-prev.y);
    assert.ok(p.x>prev.x && p.y<prev.y && speed<lastSpeed);
    if(i===0) assert.ok(speed>3);
    prev=p; lastSpeed=speed;
  }
  fish.step(1000);
  fish.step(1000);
  assert.ok(Math.hypot(fish.position().x-prev.x,fish.position().y-prev.y)<.05);
  fish.step(1400);
  assert.ok(Math.hypot(fish.position().x-prev.x,fish.position().y-prev.y)>5);
  const {v,draw,capture}=rig();
  v.toggle();v.step(1000,false);
  draw();
  const path=v.route.value;
  v.coastToRest();
  assert.ok(path && path===v.route.value);
  assert.equal(capture(),2);
  v.toggle();
  v.coastToRest();
  v.step(1300,false);
  assert.equal(v.sailing.value,false);
});

test("巡游犯困时顺势滑停，胸鳍短暂张开，哈欠结束前不再冲刺", () => {
  for (const hz of [30,60,90,120,144]) {
    const fish = createSwim(desk,origin);
    const start = {...fish.step(1050)};
    let last = start, speed = Infinity, brake = 0;
    const dt = 1000/hz;
    for (let i=1; i<=hz*11; i++) {
      const s = {...fish.step(dt,"doze")};
      const distance = Math.hypot(s.x-last.x,s.y-last.y);
      if (i===1) assert.ok(s.x>last.x && s.y<last.y && distance > dt*.05);
      assert.ok(distance <= speed + 1e-8);
      assert.ok(s.drive <= last.drive && s.beat > last.beat);
      if (i>hz*2) assert.ok(distance < 1e-6 && s.turn < .001 && s.brake<.001);
      brake = Math.max(brake,s.brake);
      last = s;
      speed = distance;
    }
    assert.ok(brake>.15);
    const end = fish.position();
    const asleep = fish.step(500,"rest");
    assert.deepEqual(fish.position(),end);
    assert.ok(asleep.drive<.001 && Math.abs(asleep.pitch)<.001);
  }
});

test("犯困时轻抚马上停在手边，重新带路和靠岸都能接管", () => {
  const {v,draw,capture,input,gifts,style}=rig();
  v.toggle();
  v.step(1000,false);
  const start = {...v.step(45,"doze")};
  v.hold();
  const held = v.step(100,true);
  for (const key of ["x","y","size","turn","pitch"]) assert.equal(held[key],start[key]);
  draw();
  v.step(120,"doze");
  assert.equal(capture(),2);
  v.finish(input(circle()[0],"pointerup"));
  for (let i=0;i<7;i++) v.step(1000,"doze");
  assert.equal(gifts(),1);
  assert.equal(v.route.value,"");
  v.toggle();
  v.step(1500,"doze");
  assert.ok(!v.sailing.value && style.size===0);
});

test("犯困途中暂停、改变海湾大小和重新起游都不跳回旧航线", () => {
  const fish = createSwim(desk,origin);
  fish.step(800);
  const start = {...fish.step(150,"doze")};
  assert.deepEqual(fish.step(0,"doze"),start);
  fish.resize({...desk,width:desk.width-60},origin);
  for(let i=0;i<10;i++) fish.step(1000,"doze");
  const rest = fish.position();
  assert.ok(rest.x>start.x && rest.y<start.y);
  fish.step(1000,"rest");
  for (let i=0;i<4;i++) fish.step(1000);
  assert.deepEqual(fish.position(),rest);
  const travel = ms => {
    const p = fish.step(ms);
    return Math.hypot(p.x-rest.x,p.y-rest.y);
  };
  assert.ok(travel(80)<1 && travel(700)>1);
});

test("抚摸中尺寸重算保留朝向和远近，缩窄后停在边界，不朝旧位置滑走", () => {
  const swim = createSwim(desk,origin);
  swim.guide({x:425,y:0});
  const turn = {...swim.step(180)};
  swim.hold();
  swim.resize({...desk,width:desk.width-10},origin);
  const still = {...swim.step(150)};
  for (const key of ["x","y","turn","size"]) assert.equal(still[key],turn[key],key);
  swim.resize(phone,origin);
  const edge = {...swim.step(0)};
  assert.ok(edge.x <= limits(phone,edge.size).x);
  for(let i=0; i<100; i++) {
    const s=swim.step(16);
    assert.equal(s.x,edge.x);
    assert.equal(s.y,edge.y);
  }
});

test("鱼身停住时不重复写海湾坐标，松手、靠岸和再次出发仍正确更新", () => {
  const {v,style} = rig();
  let writes=0;
  const write=style.set.bind(style);
  style.set=(key,value)=>{ writes++;return write(key,value); };
  v.toggle();
  v.step(800,false);
  v.hold();
  const start=writes;
  for(let i=0;i<600;i++) v.step(1000/60,true);
  assert.equal(writes,start);
  v.hold({x:20,y:32});
  v.step(16,true);
  assert.equal(style.get("--travel-x"),"20.00px");
  assert.equal(writes,start+2);
  v.toggle();
  v.step(1500,false);
  assert.equal(style.size,0);
  v.toggle();
  v.step(0,false);
  assert.equal(style.size,3);
});

test("靠岸中被接住时原地停留，再次靠岸能回到原位", () => {
  const {v,style,gifts} = rig();
  v.toggle();
  v.step(900,false);
  v.toggle();
  assert.ok(v.sailing.value && !v.swimming.value);
  const midway = {...v.step(70,false)};
  v.hold();
  assert.ok(v.swimming.value);
  for (let i=0; i<10; i++) {
    const held = v.step(16,false);
    for (const k of ["x","y","turn","pitch","size"]) assert.equal(held[k],midway[k]);
  }
  v.toggle();
  v.step(1400,false);
  assert.equal(v.sailing.value,false);
  assert.equal(style.size,0);
  assert.equal(gifts(),0);
});

test("追光时先看再游，星光溜走后刹停、回缩和害羞，随后继续巡游", () => {
  const a=createSwim(desk,origin);
  for(let i=0;i<46;i++) a.step(100);
  assert.equal(a.encounter(),undefined);
  const peek={...a.step(300)};
  const star={...a.light()};
  assert.equal(a.encounter(),"chase");
  assert.equal(a.expression(),"puzzled");
  assert.ok(peek.gazeX<-.9 && star.x<peek.x && star.opacity>.9);
  const kick={...a.step(620)};
  assert.ok(kick.drive>.4 && kick.x<peek.x && kick.turn<.05);
  const miss={...a.step(1050)};
  assert.equal(a.expression(),"wow");
  assert.ok(miss.brake>.3 && miss.x<kick.x-150);
  const fold={...a.step(450)};
  assert.ok(a.light().y<star.y-90 && fold.gazeY<-.8);
  const shy={...a.step(520)};
  assert.equal(a.expression(),"shy");
  assert.equal(a.light(),undefined);
  assert.ok(shy.x>fold.x && shy.drive<.05);
  a.step(1150);
  assert.equal(a.encounter(),undefined);
  const p=a.position();
  a.step(800);
  assert.ok(Math.hypot(a.position().x-p.x,a.position().y-p.y)>5);
});

test("空白水面停留才游近，留出抚摸距离，眨眼时单侧胸鳍挥两下", () => {
  const a=createSwim(desk,origin);
  const goal={x:-440,y:100};
  a.notice(goal);
  a.step(800);
  a.notice({x:goal.x+5,y:goal.y-4});
  a.step(440);
  assert.equal(a.encounter(),undefined);
  const start={...a.step(180)};
  assert.equal(a.encounter(),"visit");
  assert.ok(start.gazeX<-.7 && start.gazeY>0);
  let peak=false,waves=0,closest=Infinity;
  for(let i=0;i<240;i++) {
    const s=a.step(1000/60);
    if(a.encounter()!=="visit") break;
    assert.equal(a.light(),undefined);
    const distance=Math.hypot(goal.x-s.x,goal.y-s.y);
    closest=Math.min(closest,distance);
    if(s.wave>.5 && !peak) {
      assert.equal(a.expression(),"wink");
      const bones=wave=>{
        const j={left:0,right:0,tail:0,dorsal:0,roll:0};
        swimJoints(j,{...s,wave});
        return j;
      };
      const idle=bones(0),greet=bones(s.wave);
      assert.equal(idle.left,greet.left);
      assert.ok(greet.right<idle.right-9);
      waves++;
    }
    peak=s.wave>.5;
  }
  assert.equal(waves,2);
  assert.ok(closest>145 && closest<202);
  assert.equal(a.encounter(),undefined);
  a.notice({x:450,y:100});
  a.step(1400);
  assert.equal(a.encounter(),undefined);
});

test("路过、移开与暂停都不累计错误的停留，游近时不改追新的光标", () => {
  const a=createSwim(desk,origin);
  for(let i=0;i<15;i++){
    a.notice({x:-350+i*20,y:120});
    a.step(90);
  }
  a.notice();
  a.step(800);
  assert.equal(a.encounter(),undefined);
  a.notice({x:-420,y:30});
  a.step(1200);
  for(let i=0;i<100;i++) a.step(0);
  assert.equal(a.encounter(),undefined);
  a.step(100);
  assert.equal(a.encounter(),"visit");
  a.notice({x:460,y:20});
  a.step(1300);
  assert.ok(a.step(1400).x<-150);
});

test("追光中停表完全冻结，抚摸、带路、改尺寸、打盹、靠岸均可抢先接管", () => {
  for(const interrupt of ["hold","guide","resize","doze","dock","story","expression"]) {
    const a=createSwim(desk,origin);
    for(let i=0;i<6;i++)a.step(1000);
    const frozen={...a.step(0)},star={...a.light()};
    assert.equal(a.encounter(),"chase");
    assert.deepEqual({...a.step(0)},frozen);
    assert.deepEqual(a.light(),star);
    if(interrupt==="hold")a.hold();
    if(interrupt==="guide")a.guide({x:-250,y:50});
    if(interrupt==="resize")a.resize(phone,origin);
    if(interrupt==="doze")a.step(16,"doze");
    if(interrupt==="dock")a.dock();
    if(interrupt==="story")a.coastToRest();
    if(interrupt==="expression")a.step(16,false,false,false,false);
    assert.equal(a.light(),undefined,interrupt);
    assert.equal(a.expression(),"normal",interrupt);
    assert.equal(a.encounter(),undefined,interrupt);
    const after=a.step(1300);
    if(interrupt==="hold")assert.deepEqual(a.position(),{x:frozen.x,y:frozen.y});
    if(interrupt==="guide")near(after.x,-250,.3);
    if(interrupt==="dock")assert.ok(a.arrived());
    assert.equal(a.light(),undefined);
  }
});

test("追光或返航中暂停再缩窄窗口，立刻落回水面范围，停表期间不推进鳍尾", () => {
  for (const returning of [false, true]) {
    const swim=createSwim(desk,origin);
    for (let i=0;i<5;i++) swim.step(1000);
    assert.ok(swim.light());
    if (returning) swim.dock();
    const before={...swim.step(0)};
    const edge=limits(phone,before.size);
    assert.ok(before.x>edge.x);
    swim.resize(phone,origin);
    const fit={...swim.step(0)};
    assert.equal(fit.x,edge.x);
    for (const key of ["beat","turn","pitch","size","drive","wave"]) assert.equal(fit[key],before[key]);
    assert.equal(swim.light(),undefined);
    assert.deepEqual(swim.step(0),fit);
    swim.step(1400);
    assert.equal(swim.arrived(),returning);
  }
});

test("星光不出海湾，长时间巡游不连播，横竖屏和缓慢帧下均保持有效姿态", () => {
  for(const w of [desk,phone,{width:320,height:350,centreY:180,fish:250}]) {
    const a=createSwim(w,origin);
    let last=-Infinity, prior, count=0;
    for(let t=0;t<80000;t+=40) {
      const s=a.step(40),light=a.light();
      const b=limits(w,s.size);
      assert.ok(Object.values(s).every(Number.isFinite));
      assert.ok(Math.abs(s.x)<=b.x && s.y>=-b.up && s.y<=b.down);
      if(light) {
        assert.ok(Math.abs(light.x)<=w.width/2-29);
        assert.ok(light.y+w.centreY>=29 && light.y+w.centreY<=w.height-29);
      }
      if(!prior && a.encounter()==="chase"){
        assert.ok(t-last>=23000);
        last=t;count++;
      }
      prior=a.encounter();
    }
    assert.equal(count,3);
  }
});

test("星光不占用手绘路线，暂停不会重写位置，关闭游泳清除道具且不触发爱心",()=>{
  const {v,enabled,draw,style,gifts}=rig();
  const star={style:{}};
  v.glimmer.value=star;
  v.toggle();
  for(let i=0;i<5;i++) v.step(1000,false);
  assert.ok(+star.style.opacity>.8 && star.style.transform.includes("translate"));
  assert.equal(v.expression.value,"puzzled");
  const paused=[...style], stop={...star.style};
  v.step(0,false);
  assert.deepEqual([...style],paused);
  assert.deepEqual(star.style,stop);
  draw();
  assert.equal(star.style.opacity,"");
  assert.equal(v.expression.value,"normal");
  assert.ok(v.route.value);
  enabled.value=false;
  assert.equal(style.size,0);
  assert.equal(v.sailing.value,false);
  assert.equal(gifts(),0);
});
