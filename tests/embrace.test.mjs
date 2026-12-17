import { test } from "node:test";
import assert from "node:assert/strict";
import { listen, performanceCue } from "../src/pet/listening.ts";
import { responsePose } from "../src/pet/listeningMotion.ts";
import { createPerformance, joints } from "../src/pet/choreography.ts";
import { createLayeredMotion } from "../src/components/experiments/layeredMotion.ts";
import { closedFaceCache } from "../src/pet/closedFace.ts";

const say=(text,prior,mode=prior?.mode??"auto")=>listen(prior,{type:"say",text},mode);
const pose=(thought,ms=1000)=>responsePose(performanceCue(thought),ms);

test("普通的好心情、面试成败和还没好转分别回应",()=>{
  const cases=[
    ["我今天心情不错","glad"],["我心情不太好","down"],["面试过了！","glad"],
    ["复试没有通过","down"],["今天没拿到 offer","down"],["我没有拿到OFFER","down"],
    ["我刚才没缓过来，但是现在好多了","lighter"],["我以为好些了，结果根本没有缓过来","down"],
    ["我没有生气，只是有点失望","down"],["我不是难过，我就是委屈","hurt"],
  ];
  for(const [text,feeling] of cases) assert.equal(say(text).thought.feeling,feeling,text);
  const before=say("被同事冤枉了").thought;
  const after=say("我还是没缓过来",before);
  assert.equal(after.thought.feeling,"hurt");
  assert.equal(after.thought.gentler,true);
  assert.equal(after.thought.recovering,false);
  assert.equal(say("现在松了口气",after.thought).thought.recovering,true);
  assert.notEqual(say("我没有升职").thought.action,"celebrate");
});

test("只听不追问，连续表达保持语气，主动改口才能换为打气",()=>{
  for(const text of ["明天面试","被催着交稿","没人理我","又得改回第一版","大家都怪我",
    "我搞砸了","昨晚还在加班","我失恋了","考试没过","我还是没缓过来","我很开心","没什么"]){
    let before=say("我想请你只听，别问了",undefined,"joke").thought;
    for(let i=0;i<4;i++){
      const answer=say(text,before);
      assert.equal(answer.thought.action,"listen",text);
      assert.doesNotMatch(answer.words,/[?？]|应该|要不要|加油|后来呢/);
      before=answer.thought;
    }
  }
  const a=say("明天要面试，先不要问问题，就听我说");
  assert.equal(a.thought.mode,"hear");
  assert.doesNotMatch(a.words,/[?？]/);
  const b=say("现在可以给我打打气了",a.thought);
  assert.equal(b.thought.action,"boost");
  assert.equal(b.thought.topic,"test");
  assert.equal(say("我不想静静，我想说说话").thought.action,"listen");
  assert.notEqual(say("我不想听你开玩笑",undefined,"joke").thought.action,"grumble");
});

test("抱抱单独表达亲近，不猜测心情，不把一般叙述或拒绝当成邀请",()=>{
  for(const text of ["抱抱我","想要一个抱抱","团团，抱我一下","我想找个人抱一下","给我一个拥抱","🫂"]) {
    const t=say(text).thought;
    assert.equal(t.feeling,"unsure",text);
    assert.equal(pose(t),"embrace",text);
    assert.equal(pose(t,3600000),"embrace");
  }
  for(const text of ["我想抱怨两句","请不要抱我","我不想要一个抱抱","我不想被抱抱","我不需要你抱抱我","我想抱着电脑睡觉","拥抱大海"]) {
    assert.equal(say(text).thought.holding,false,text);
  }
  const happy=say("我拿到 offer 啦，抱抱我");
  assert.equal(happy.thought.feeling,"glad");
  assert.match(happy.words,/开心/);
});

test("吐槽中途能抱抱，松开不声称好转，静默和求助优先于动效",()=>{
  const annoyed=say("又要改回第一版，陪我吐槽").thought;
  const hugged=listen(annoyed,{type:"hug"},annoyed.mode);
  assert.equal(hugged.thought.mode,"auto");
  assert.equal(hugged.thought.feeling,"annoyed");
  assert.equal(pose(hugged.thought),"embrace");
  assert.equal(pose(say("先别松开",hugged.thought).thought),"embrace");
  for(const release of [listen(hugged.thought,{type:"release"},"auto"),say("松开吧",hugged.thought)]) {
    assert.equal(release.thought.holding,false);
    assert.equal(release.thought.recovering,false);
    assert.equal(release.thought.feeling,"annoyed");
  }
  const quiet=say("抱抱我，不用说话",annoyed);
  assert.equal(quiet.words,"");
  assert.equal(pose(quiet.thought),"embrace");
  assert.equal(listen(quiet.thought,{type:"release"},"auto").words,"");
  assert.equal(pose(say("我想静静",hugged.thought).thought),"still");
  assert.equal(say("其实是我紧张",hugged.thought).thought.holding,false);
  const urgent=say("我想伤害自己，先别说话，抱抱我",hugged.thought);
  assert.equal(urgent.thought.action,"safety");
  assert.equal(pose(urgent.thought),"attentive");
  for(const type of ["hug","release"]) assert.equal(listen(urgent.thought,{type},"auto").thought.action,"safety");
});

test("双鳍先打开再向内合，长抱不重播靠近动作，切换连续，减少动态显示静态姿势",()=>{
  for(const hz of [30,60,120]) {
    const track=createPerformance(), motion=createLayeredMotion();
    function sample(seconds) {
      let state;
      for(let i=0;i<Math.round(hz*seconds);i++) state=track.step("embrace",1000/hz);
      return {pose:{...state.pose},body:joints(state.pose,state.phase,motion.step(state.clock,1000/hz))};
    }
    const open=sample(.4), hold=sample(.8);
    assert.ok(open.pose.near>.89 && open.body.left>0 && open.body.right<0);
    assert.ok(hold.pose.near<.02 && hold.body.left < -10 && hold.body.right>10);
    const held=sample(9);
    assert.equal(held.pose.near,0);
    assert.ok(held.pose.curl>.99);
    assert.notEqual(held.body.lift,sample(.8).body.lift);
    const start={...track.step("embrace",0).pose};
    assert.deepEqual(track.step("attentive",0).pose,start);
    assert.ok(track.step("attentive",450).pose.near>.99);
    assert.equal(responsePose("hug",9999,true),"embrace");
    const still={...track.step("embrace",100,true).pose};
    assert.deepEqual(track.step("embrace",1400,true).pose,still);
  }
});

test("小画布闭眼时累计微小嘴型变化，闭合、转表情和重新睁眼立即重画",()=>{
  const p={...createPerformance().step("snug",0,true).pose,gape:4};
  const skip=closedFaceCache(1/3);
  assert.equal(skip(p),false);
  p.gape+=.4;
  assert.equal(skip(p),true);
  p.gape+=.4;
  assert.equal(skip(p),true);
  p.gape+=.4;
  assert.equal(skip(p),false);
  p.blush+=.01;
  assert.equal(skip(p),false);
  p.gape=.2;
  assert.equal(skip(p),false);
  p.gape=0;
  assert.equal(skip(p),false);
  assert.equal(skip(p),true);
  p.near=.01;
  assert.equal(skip(p),false);
  p.near=0;
  assert.equal(skip(p),false);
});

test("闭眼稳定后复用面部绘制，呼吸与鱼鳍继续变化，睁眼或泪滴立刻刷新",()=>{
  const track=createPerformance(), skip=closedFaceCache();
  for(let i=0;i<360;i++) skip(track.step("embrace",1000/60).pose);
  const lift=new Set();
  for(let i=0;i<600;i++) {
    const {pose}=track.step("embrace",1000/60);
    lift.add(pose.lift);
    assert.equal(skip(pose),true);
  }
  assert.ok(lift.size>500);
  const {pose}=track.step("embrace",0);
  for (const feature of ["blush","bend","arch","width","brow","pout","gape","near","far","tears","spiral","star"]) {
    assert.equal(skip({...pose,[feature]:pose[feature]+.1}),false,feature);
    assert.equal(skip(pose),false,feature);
  }
  assert.equal(skip(track.step("attentive",20).pose),false);
});
