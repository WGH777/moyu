import { test } from "node:test";
import assert from "node:assert/strict";
import { createRenderer, inject, h, nextTick, shallowRef } from "vue";
import { hideLinesKey, useCompanion } from "../src/pet/useCompanion.ts";
import { fresh, storageKey } from "../src/pet/life.ts";
import { listen } from "../src/pet/listening.ts";
import { isHabit } from "../src/pet/habits.ts";

// Mount the same Vue lifecycle and watchers with a deterministic foreground
// clock, a write spy and a minimal host node. No WebView or OS is simulated.
function mount(t, desktop=false) {
  const writes=[];
  let ms=0, tick, pet, calls=0, firstDue;
  const clock=new EventTarget();
  const current=shallowRef(Object.assign(new EventTarget(),{
    document:clock,
    setInterval(fn, delay) {
      assert.equal(tick,undefined,"duplicate companion timer");
      assert.equal(delay,200);
      tick=()=>{calls++;fn();};
      return 1;
    },
    clearInterval() { tick=undefined; },
    setTimeout(fn, delay) {
      assert.equal(tick,undefined,"duplicate companion timer");
      firstDue=ms+delay;
      tick=()=>{
        if(ms<firstDue)return;
        tick=undefined;firstDue=undefined;calls++;fn();
      };
      return 2;
    },
    clearTimeout() { firstDue=undefined;tick=undefined; },
  }));
  function stub(key,value) {
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>old ? Object.defineProperty(globalThis,key,old) : delete globalThis[key]);
  }
  stub("matchMedia",()=>Object.assign(new EventTarget(),{matches:false}));
  stub("localStorage",{ getItem:()=>null, setItem:(key,value)=>writes.push([key,JSON.parse(value)]) });
  t.mock.method(performance,"now",()=>ms);
  const renderer=createRenderer({
    createElement:()=>({}), insert() {}, remove() {}, parentNode:()=>null, nextSibling:()=>null,
  });
  const settings = { setup() {
    pet.hideLines = inject(hideLinesKey);
    return () => h("div");
  } };
  const app=renderer.createApp({setup(){pet=useCompanion(current,desktop);return ()=>h(settings);}});
  app.mount({});
  t.after(()=>{app.unmount();assert.equal(tick,undefined);});
  function hidden(value){clock.hidden=value;clock.dispatchEvent(new Event("visibilitychange"));}
  return { pet, writes, hidden, polling:()=>!!tick, calls:()=>calls, firstDue:()=>firstDue,
    blur:()=>current.value.dispatchEvent(new Event("blur")), advance(delta){ ms+=delta;tick?.(); } };
}

for (const desktop of [false,true]) test((desktop?"桌宠":"海湾")+"只在前台空闲时演一次小习惯，不加分、不留档",async t=>{
  const {pet,advance,hidden,polling,writes}=mount(t,desktop);
  pet.stroke();
  await nextTick();
  assert.equal(writes.length,1);
  pet.touch("stroke","head");
  advance(41200);
  hidden(true); advance(80000); hidden(false);
  advance(799);
  assert.equal(pet.actingFace.value,"normal");
  advance(1);
  assert.equal(pet.actingFace.value,"tidyFlower");
  pet.paused.value=true; advance(75000); pet.paused.value=false;
  advance(2999);
  assert.equal(pet.actingFace.value,"tidyFlower");
  assert.equal(pet.speech.value,"");
  assert.equal(pet.gain.value,0);
  advance(1);
  assert.equal(pet.actingFace.value,"normal");
  advance(47000);
  assert.ok(pet.asleep.value);
  assert.equal(polling(),!desktop);
  await nextTick();
  assert.equal(pet.profile.points,1);
  assert.equal(writes.length,1);
});

test("同一次长抚取最后达标部位，升级、飞吻和短暂越界保留它，新一轮短抚不会沿用",t=>{
  const {pet,advance}=mount(t);
  pet.profile.points=19;
  pet.touch("stroke","head");
  advance(120);
  pet.touch("stroke","tail");
  advance(120);
  pet.stroke();
  assert.match(pet.speech.value,/升级/);
  for (let i=0;i<20;i++) { advance(150); pet.touch("stroke"); }
  pet.strokeReply("亲亲","kiss",4300);
  assert.equal(pet.actingFace.value,"kiss");
  advance(42000);
  assert.equal(pet.actingFace.value,"cheekyTail");
  pet.touch("stroke","belly");
  advance(221);
  pet.touch("stroke");
  pet.stroke();
  advance(42000);
  assert.equal(pet.actingFace.value,"pocketWarmth");
});

test("本次开关撤销预约和正在播放的自动动作，保留手动试看，无存档",async t=>{
  const {pet,advance,writes}=mount(t);
  pet.touch("stroke","bell");
  pet.habitsEnabled.value=false;
  pet.habitsEnabled.value=true;
  advance(42000);
  assert.ok(!isHabit(pet.actingFace.value));
  pet.touch("stroke","cheek");
  advance(42000);
  assert.equal(pet.actingFace.value,"stifleLaugh");
  pet.habitsEnabled.value=false;
  assert.equal(pet.actingFace.value,"normal");
  advance(500);
  assert.equal(pet.actingFace.value,"normal");
  pet.previewStory("bellEcho");
  assert.equal(pet.actingFace.value,"bellEcho");
  advance(3000);
  pet.touch("stroke","dorsal");
  advance(42000);
  assert.ok(!isHabit(pet.actingFace.value));
  await nextTick();
  assert.deepEqual(writes,[]);
});

test("拖动和减少动态取消表演，重新打开不会补演，入睡时间不推迟",t=>{
  const {pet,advance}=mount(t,true);
  for (const stop of [pet.cancelStory,()=>{
    pet.profile.quiet=true;
    pet.previewStory("cheekyTail");
    pet.profile.quiet=false;
  }]) {
    pet.touch("stroke","bell");
    advance(42500);
    assert.equal(pet.actingFace.value,"bellEcho");
    stop();
    advance(1000);
    assert.equal(pet.actingFace.value,"normal");
    advance(48500);
    assert.ok(pet.asleep.value);
  }
});

test("新的进食与游戏接管待机故事，切后台错过整段也不重播",t=>{
  const {pet,advance,hidden}=mount(t);
  pet.touch("stroke","tail");
  pet.feed();
  pet.habitsEnabled.value=false;
  advance(42000);
  assert.equal(pet.actingFace.value,"inspectBell");
  pet.habitsEnabled.value=true;
  pet.touch("stroke","dorsal");
  pet.reward("play");
  advance(42000);
  assert.equal(pet.actingFace.value,"oneMoreBubble");
  pet.touch("stroke","head");
  advance(46000);
  hidden(true); advance(50000); hidden(false);
  assert.equal(pet.actingFace.value,"normal");
});

test("两次状态检查之间被叫醒，立即回应并按原来时间收尾，挂起可取消等待",t=>{
  const {pet,advance,firstDue,polling,hidden}=mount(t,true);
  advance(92000);
  advance(50);
  pet.stroke();
  assert.equal(pet.actingFace.value,"snug");
  assert.equal(firstDue(),92200);
  advance(150);
  for(let i=0;i<3;i++) advance(200);
  assert.equal(pet.actingFace.value,"snug");
  advance(200);
  assert.equal(pet.actingFace.value,"normal");
  pet.say("");pet.resting.value=true;
  advance(600);
  assert.equal(polling(),false);
  advance(75.5);
  pet.touch();
  assert.equal(firstDue(),93800);
  hidden(true);
  assert.equal(polling(),false);
  advance(50000);hidden(false);
  assert.ok(polling());
  assert.equal(firstDue(),undefined);
});

test("桌宠自动入睡后停止状态检查，切窗和暂停不误唤醒，轻抚能再次启动",t=>{
  const {pet,advance,hidden,polling,calls}=mount(t,true);
  advance(42000);
  assert.equal(pet.actingFace.value,"puzzled");
  advance(47600);
  assert.equal(pet.actingFace.value,"yawn");
  assert.ok(polling());
  advance(2400);
  assert.ok(pet.asleep.value);
  const before=calls();
  for(let i=0;i<1500;i++) advance(200);
  assert.equal(calls()-before,0);
  hidden(true);advance(60000);hidden(false);
  pet.paused.value=true;advance(60000);pet.paused.value=false;
  assert.ok(!polling() && pet.asleep.value);
  pet.stroke();
  assert.ok(polling());
  assert.equal(pet.actingFace.value,"snug");
  advance(1000);
  assert.equal(pet.actingFace.value,"normal");
  advance(91000);
  assert.ok(pet.asleep.value && !polling());
});

test("桌宠喂完就小憩，鱼粮与奖励按时消失，唤醒后仍会回应轻点",t=>{
  const {pet,advance,polling}=mount(t,true);
  pet.feed();
  pet.say("");pet.resting.value=true;
  assert.ok(polling() && pet.meal.value);
  advance(1200);
  assert.equal(pet.meal.value,false);
  assert.ok(polling() && pet.gain.value===3);
  advance(300);
  assert.equal(pet.gain.value,0);
  assert.equal(polling(),false);
  pet.tap();
  assert.ok(polling() && !pet.asleep.value);
  assert.equal(pet.actingFace.value,"wink");
  advance(1400);
  assert.equal(pet.actingFace.value,"normal");
});

test("桌宠减少动态时可静止，提示、对话和暂停恢复仍按前台时间结束",t=>{
  const {pet,advance,polling,hidden}=mount(t,true);
  pet.profile.quiet=true;
  assert.equal(polling(),false);
  pet.say("操作提示","normal",1000);
  assert.ok(polling());
  advance(500);
  hidden(true);advance(20000);
  assert.equal(polling(),false);
  hidden(false);
  assert.equal(pet.speech.value,"操作提示");
  advance(500);
  assert.equal(pet.speech.value,"");
  assert.equal(polling(),false);
  pet.accompany("listen");
  advance(5600);
  assert.ok(!polling() && pet.listening.value);
  pet.accompany("comfort");
  assert.equal(pet.actingFace.value,"tender");
  pet.accompany();
  assert.ok(polling());
  advance(24000);
  assert.equal(pet.actingFace.value,"normal");
  assert.equal(polling(),false);
  pet.paused.value=true;
  pet.profile.quiet=false;
  assert.equal(polling(),false);
  pet.paused.value=false;
  assert.ok(polling());
});

test("桌宠长时间倾听进入稳定姿势后停止检查，下一句话重新开始计时",t=>{
  const {pet,advance,polling}=mount(t,true);
  pet.accompany("comfort");
  advance(5200);
  assert.equal(pet.actingFace.value,"still");
  advance(200);
  assert.equal(pet.actingFace.value,"attentive");
  assert.equal(polling(),false);
  pet.accompany("celebrate");
  assert.ok(polling());
  advance(500);
  assert.equal(pet.actingFace.value,"joy");
  pet.accompany();
  advance(24000);
  assert.equal(pet.actingFace.value,"normal");
  assert.ok(polling());
});

test("倾听、静默和退出不写存档、不加分，随后普通喂食只写白名单",async t=>{
  const {pet,writes,advance}=mount(t);
  const sample=listen(undefined,{type:"say",text:"工号 ABC-582，今天好累"},"auto");
  pet.accompany("listen");
  pet.accompany(sample.thought.action);
  pet.stroke();
  advance(96000);
  assert.equal(pet.asleep.value,false);
  pet.accompany("hush");
  pet.stroke();
  pet.accompany();
  await nextTick();
  assert.deepEqual(writes,[]);
  assert.deepEqual({...pet.profile},fresh());
  assert.equal(pet.listening.value,false);
  assert.equal(pet.actingFace.value,"still");
  assert.equal(pet.speech.value,"");
  pet.reward("meal");
  pet.say("鱼粮","star");
  await nextTick();
  assert.equal(pet.actingFace.value,"star");
  assert.equal(pet.moment.value,"meal");
  assert.equal(writes.length,1);
  assert.equal(writes[0][0],storageKey);
  assert.deepEqual(Object.keys(writes[0][1]).sort(),Object.keys(fresh()).sort());
  assert.doesNotMatch(JSON.stringify(writes),/ABC-582|好累|tired|comfort/);
});

test("认真听、静静陪伴和结束后都尊重暂停与后台，抚摸立即接管",t=>{
  const {pet,advance,hidden}=mount(t);
  pet.accompany("comfort");
  advance(1000);
  assert.equal(pet.actingFace.value,"tender");
  pet.paused.value=true;
  advance(120000);
  pet.paused.value=false;
  assert.equal(pet.actingFace.value,"tender");
  pet.accompany("hush");
  advance(100000);
  assert.equal(pet.actingFace.value,"still");
  pet.accompany();
  advance(12500);
  assert.equal(pet.speech.value,"");
  hidden(true);
  advance(90000);
  hidden(false);
  assert.equal(pet.actingFace.value,"still");
  advance(12000);
  assert.equal(pet.actingFace.value,"normal");
  pet.accompany("listen");
  pet.accompany();
  pet.stroke();
  assert.equal(pet.actingFace.value,"snug");
  assert.equal(pet.moment.value,"pet");
});

test("在抱抱、收起、继续和结束之间切换，不给奖励、不写存档、也不自主入睡",async t=>{
  const {pet,advance,writes}=mount(t);
  for(const cue of ["hug","hush","hug"]) {
    pet.accompany(cue);
    pet.stroke();
    advance(150000);
    assert.equal(pet.actingFace.value,cue==="hug"?"embrace":"still");
    assert.equal(pet.asleep.value,false);
  }
  pet.accompany();
  await nextTick();
  assert.equal(pet.listening.value,false);
  assert.deepEqual({...pet.profile},fresh());
  assert.deepEqual(writes,[]);
});

test("开机到入睡不冒台词、不发奖励，待机中只安排一段小插曲",async t=>{
  const {pet,advance,writes}=mount(t);
  const seen=[];
  for(let i=0;i<=1500;i++) {
    assert.equal(pet.speech.value,"");
    if (seen.at(-1)!==pet.actingFace.value) seen.push(pet.actingFace.value);
    advance(200);
  }
  assert.deepEqual(seen,["normal","puzzled","shy","normal","drowsy","yawn","sleep"]);
  await nextTick();
  assert.deepEqual(writes,[]);
  pet.stroke();
  assert.equal(pet.asleep.value,false);
  assert.equal(pet.actingFace.value,"snug");
  assert.ok(pet.speech.value);
});

test("小动作记得刚才玩了什么，主动触碰立即接管，暂停与隐藏不推进",t=>{
  const {pet,advance,hidden}=mount(t);
  const pairs={meal:["smug","shy"],pet:["wink","snug"],circle:["wink","shy"],bubbles:["puzzled","smug"]};
  for(const [moment,[first,last]] of Object.entries(pairs)) {
    pet.touch();
    pet.moment.value=moment;
    advance(42000);
    assert.equal(pet.actingFace.value,first);
    hidden(true);advance(120000);hidden(false);
    pet.paused.value=true;advance(120000);pet.paused.value=false;
    assert.equal(pet.actingFace.value,first);
    advance(2200);
    assert.equal(pet.actingFace.value,last);
    assert.equal(pet.speech.value,"");
    pet.touch();
    assert.equal(pet.actingFace.value,"normal");
  }
  pet.profile.quiet=true;
  advance(43000);
  assert.equal(pet.actingFace.value,"normal");
  pet.express("wow");
  assert.ok(pet.speech.value);
});

test("靠近停留才搭话，路过、切窗、挂起和减少动态时安静，两分钟内不重复",async t=>{
  const {pet,advance,writes,hidden,blur}=mount(t);
  for(const cancel of [
    ()=>pet.approach(false),blur,()=>{hidden(true);hidden(false);},
    ()=>{pet.paused.value=true;pet.paused.value=false;},()=>pet.touch(),
  ]) {
    pet.approach(true);
    advance(1200);
    cancel();
    advance(500);
    assert.equal(pet.speech.value,"");
  }
  pet.approach(true);
  advance(4000);
  assert.equal(pet.speech.value,"");
  pet.approach(true);
  advance(1000);
  pet.approach(true);
  assert.equal(pet.speech.value,"");
  advance(600);
  const first=pet.speech.value;
  assert.ok(first);
  advance(2400);
  pet.approach(true);
  advance(1600);
  assert.equal(pet.speech.value,"");
  advance(120000);
  assert.equal(pet.speech.value,"");
  pet.touch();
  pet.profile.quiet=true;
  pet.approach(true);
  advance(1600);
  assert.equal(pet.speech.value,"");
  pet.profile.quiet=false;
  pet.approach(true);
  advance(1600);
  assert.ok(pet.speech.value && pet.speech.value!==first);
  await nextTick();
  assert.deepEqual(writes.map(w=>w[1].points),writes.map(()=>0));
});

test("一次喂食只在原有的三秒时段演一次铃铛故事，不说话、不加分、不写新存档",async t=>{
  const {pet,advance,hidden,writes}=mount(t);
  pet.feed();
  await nextTick();
  assert.equal(pet.meal.value,true);
  assert.equal(pet.moment.value,"meal");
  assert.equal(pet.profile.points,3);
  assert.equal(writes.length,1);
  advance(41999);
  assert.equal(pet.actingFace.value,"normal");
  advance(1);
  assert.equal(pet.actingFace.value,"inspectBell");
  advance(1300);
  hidden(true);
  advance(80000);
  hidden(false);
  pet.paused.value=true;
  advance(80000);
  pet.paused.value=false;
  advance(1699);
  assert.equal(pet.actingFace.value,"inspectBell");
  assert.equal(pet.speech.value,"");
  assert.equal(pet.gain.value,0);
  advance(1);
  assert.equal(pet.actingFace.value,"normal");
  advance(47000);
  assert.equal(pet.asleep.value,true);
  pet.touch();
  advance(42600);
  assert.notEqual(pet.actingFace.value,"inspectBell");
  await nextTick();
  assert.equal(writes.length,1);
  assert.deepEqual(Object.keys(writes[0][1]).sort(),Object.keys(fresh()).sort());
  assert.equal(pet.profile.points,3);
});

for(const [action,expected] of [
  ["轻抚","snug"],["倾听","attentive"],["减少动态","normal"],["主动小憩","sleep"]
]) {
  test("铃铛故事可被"+action+"立即打断，恢复后不补演",t=>{
    const {pet,advance}=mount(t);
    pet.feed();
    advance(43200);
    assert.equal(pet.actingFace.value,"inspectBell");
    if(action==="轻抚") pet.stroke();
    if(action==="倾听") pet.accompany("listen");
    if(action==="减少动态") pet.profile.quiet=true;
    if(action==="主动小憩"){pet.say("");pet.resting.value=true;}
    assert.equal(pet.actingFace.value,expected);
    if(action==="倾听") pet.accompany();
    if(action==="减少动态") pet.profile.quiet=false;
    if(action==="主动小憩") pet.touch();
    advance(250);
    assert.notEqual(pet.actingFace.value,"inspectBell");
    advance(42000);
    assert.notEqual(pet.actingFace.value,"inspectBell");
  });
}

test("喂食冷却或减少动态不安排铃铛故事，聊天与暂停时不能误喂",t=>{
  const {pet,advance}=mount(t);
  pet.paused.value=true;
  pet.feed();
  pet.paused.value=false;
  pet.accompany("listen");
  pet.feed();
  pet.accompany();
  assert.equal(pet.profile.meals,0);
  pet.profile.quiet=true;
  pet.feed();
  pet.profile.quiet=false;
  advance(43000);
  assert.notEqual(pet.actingFace.value,"inspectBell");
  pet.feed();
  assert.match(pet.speech.value,/秒后再喂/);
  advance(43000);
  assert.notEqual(pet.actingFace.value,"inspectBell");
  assert.equal(pet.profile.meals,1);
});

test("喂食升级保留升级台词，没演完被打断时不影响下一次真正进食",t=>{
  const {pet,advance}=mount(t);
  let now=1000000;
  t.mock.method(Date,"now",()=>now);
  pet.profile.points=19;
  pet.feed();
  assert.match(pet.speech.value,/升级/);
  advance(42100);
  assert.equal(pet.actingFace.value,"inspectBell");
  pet.touch();
  advance(500);
  assert.equal(pet.actingFace.value,"normal");
  now+=61000;
  pet.feed();
  advance(42100);
  assert.equal(pet.actingFace.value,"inspectBell");
  assert.equal(pet.profile.meals,2);
  assert.equal(pet.profile.points,25);
});

test("靠近问候让位给轻抚，不影响冷却和手动表情", t => {
  const {pet,advance} = mount(t);
  pet.approach(true);
  advance(1600);
  assert.equal(pet.actingFace.value,"wink");
  const greeting = pet.speech.value;
  pet.stroke();
  assert.equal(pet.actingFace.value,"snug");
  assert.notEqual(pet.speech.value,greeting);
  assert.equal(pet.profile.points,1);
  advance(1000);
  pet.approach(true);
  advance(1600);
  assert.equal(pet.speech.value,"");
  pet.express("wink");
  pet.touch();
  assert.equal(pet.actingFace.value,"wink");
});

test("开启减少动态立即停止自主表演和问候，恢复后不从中途补演", t => {
  const {pet,advance} = mount(t);
  pet.approach(true);
  advance(1600);
  assert.ok(pet.speech.value);
  pet.profile.quiet = true;
  assert.equal(pet.speech.value,"");
  assert.equal(pet.actingFace.value,"normal");
  pet.profile.quiet = false;
  pet.touch();
  advance(42500);
  assert.equal(pet.actingFace.value,"puzzled");
  pet.profile.quiet = true;
  assert.equal(pet.actingFace.value,"normal");
  pet.profile.quiet = false;
  advance(1600);
  assert.equal(pet.actingFace.value,"normal");
  pet.touch();
  advance(42000);
  assert.equal(pet.actingFace.value,"puzzled");
});

test("隐藏台词只影响本次展示，保留动作、操作提示、冷却和原存档", async t => {
  const {pet,advance,writes} = mount(t);
  assert.equal(pet.hideLines.value,false);
  pet.hideLines.value=true;
  pet.express("shy");
  assert.equal(pet.actingFace.value,"shy");
  assert.equal(pet.speech.value,"");
  advance(4000);
  pet.approach(true);
  advance(1600);
  assert.equal(pet.actingFace.value,"wink");
  assert.equal(pet.speech.value,"");
  pet.reaction.value="content";
  pet.touch();
  assert.equal(pet.speech.value,"");
  pet.reaction.value="relaxed";
  pet.resting.value=true;
  assert.equal(pet.speech.value,"");
  pet.say("拖动未成功，请松开鼠标后再试一次");
  assert.match(pet.speech.value,/拖动未成功/);
  await nextTick();
  assert.deepEqual(writes,[]);
  pet.feed();
  assert.equal(pet.speech.value,"");
  pet.feed();
  assert.match(pet.speech.value,/秒后再喂/);
  pet.express("smug");
  assert.equal(pet.speech.value,"");
  pet.hideLines.value=false;
  assert.match(pet.speech.value,/冠军/);
  await nextTick();
  assert.equal(writes.length,1);
  assert.deepEqual(Object.keys(writes[0][1]).sort(),Object.keys(fresh()).sort());
});

test("隐藏台词时仍能看到升级提示，开启减少动态不改变气泡偏好", t => {
  const {pet}=mount(t);
  pet.profile.points=18;
  pet.hideLines.value=true;
  pet.feed();
  assert.match(pet.speech.value,/升级/);
  pet.profile.quiet=true;
  pet.express("puzzled");
  assert.equal(pet.speech.value,"");
  assert.equal(pet.actingFace.value,"puzzled");
  assert.equal(pet.hideLines.value,true);
});

test("游泳和靠岸时的短招呼让位给轻抚，飞吻和手动表情保持", t => {
  const {pet}=mount(t);
  for (const text of ["你画条线，我跟着游！","游回来陪你啦！"]) {
    pet.say(text,"wink",2200);
    pet.touch();
    assert.equal(pet.speech.value,"");
    pet.stroke();
    assert.equal(pet.actingFace.value,"snug");
  }
  pet.say("飞吻","kiss",4300);
  pet.stroke();
  assert.equal(pet.actingFace.value,"kiss");
  pet.express("wink");
  pet.stroke();
  assert.equal(pet.actingFace.value,"wink");
});

test("减少动态打断无声小动作后不重排第二次，也不推迟自动入睡", t => {
  const {pet,advance} = mount(t);
  advance(42500);
  assert.equal(pet.actingFace.value,"puzzled");
  pet.profile.quiet=true;
  pet.profile.quiet=false;
  advance(42000);
  assert.equal(pet.actingFace.value,"drowsy");
  advance(7500);
  assert.equal(pet.asleep.value,true);
});

test("桌宠的节奏只在本次连续点击生效，切窗、抚摸、拖动与暂停均打断", t => {
  const {pet,advance,blur,hidden}=mount(t);
  for(const interrupt of [blur,pet.stroke,pet.resetRhythm,
    ()=>{hidden(true);hidden(false);},
    ()=>{pet.paused.value=true;pet.paused.value=false;},
    ()=>{pet.profile.quiet=true;pet.profile.quiet=false;}]){
    advance(2000); pet.tap(); advance(100); pet.tap();
    assert.equal(pet.face.value,"shy");
    interrupt();
    advance(750); pet.tap(); advance(100); pet.tap();
    assert.equal(pet.face.value,"shy");
  }
  advance(2000); pet.tap(); advance(120); pet.tap(); advance(800); pet.tap(); advance(100); pet.tap();
  assert.equal(pet.actingFace.value,"echo");
  pet.profile.quiet=true;
  assert.equal(pet.actingFace.value,"normal");
});

test("节奏互动不打断暂停、倾听和进食，也不会绕过奖励冷却",async t=>{
  const {pet,advance,hidden,writes}=mount(t);
  pet.paused.value=true;
  pet.tap();pet.tickle();
  pet.paused.value=false;
  hidden(true);pet.tap();pet.tickle();hidden(false);
  pet.accompany("listen");pet.tap();pet.tickle();
  assert.equal(pet.actingFace.value,"attentive");
  pet.accompany();
  await nextTick();
  assert.equal(writes.length,0);
  pet.feed();pet.tap();pet.tickle();
  assert.equal(pet.actingFace.value,"star");
  advance(2800);
  pet.tickle();
  assert.equal(pet.actingFace.value,"joy");
  const base=pet.profile.points;
  for(let i=0;i<8;i++){pet.tap();advance(100);}
  assert.equal(pet.profile.points,base+1);
  await nextTick();
  assert.deepEqual(Object.keys(writes.at(-1)[1]).sort(),Object.keys(fresh()).sort());
});

test("轻抚中突然快扫，自动微笑让位，手选表情和喂食保持优先",t=>{
  const {pet,advance}=mount(t,true);
  pet.stroke();
  pet.reaction.value="surprised";
  assert.equal(pet.actingFace.value,"startled");
  assert.equal(pet.speech.value,"哎呀，好快！");
  advance(300);
  pet.reaction.value="content";
  assert.equal(pet.actingFace.value,"snug");
  pet.express("snug");
  pet.reaction.value="surprised";
  assert.equal(pet.actingFace.value,"snug");
  assert.equal(pet.speech.value,"再摸一下嘛～");
  pet.feed();
  assert.equal(pet.actingFace.value,"star");
});

for (const [action,story] of [["pet","pocketWarmth"],["play","oneMoreBubble"]]) {
  test(action + " 只触发一次三秒故事，后台和暂停不推进，不添台词或奖励", async t => {
    const { pet, advance, hidden, writes } = mount(t);
    if (action === "pet") pet.stroke();
    else { pet.say("过关", "joy"); pet.reward(action); }
    await nextTick();
    const points = pet.profile.points;
    advance(41999);
    assert.equal(pet.actingFace.value, "normal");
    advance(1);
    assert.equal(pet.actingFace.value, story);
    advance(1100);
    hidden(true); advance(80000); hidden(false);
    pet.paused.value = true; advance(90000); pet.paused.value = false;
    advance(1899);
    assert.equal(pet.actingFace.value, story);
    assert.equal(pet.speech.value, "");
    assert.equal(pet.gain.value, 0);
    advance(1);
    assert.equal(pet.actingFace.value, "normal");
    advance(47000);
    assert.ok(pet.asleep.value);
    pet.touch("stroke");
    advance(42000);
    assert.notEqual(pet.actingFace.value, story);
    await nextTick();
    assert.equal(writes.length, 1);
    assert.equal(pet.profile.points, points);
    assert.deepEqual(Object.keys(writes[0][1]).sort(), Object.keys(fresh()).sort());
  });
}

test("轻抚、挠痒和连续抚摸飞吻共用一次暖意，短暂掠过不会重演", t => {
  const {pet, advance} = mount(t, true);
  pet.stroke();
  for (let i = 1; i <= 35; i++) {
    advance(100);
    pet.touch("stroke");
    if (i === 5) pet.tickle();
    if (i === 30) pet.strokeReply("飞吻", "kiss", 4300);
  }
  assert.equal(pet.actingFace.value, "kiss");
  advance(42000);
  assert.equal(pet.actingFace.value, "pocketWarmth");
  pet.touch("stroke");
  assert.equal(pet.actingFace.value, "normal");
  advance(42000);
  assert.notEqual(pet.actingFace.value, "pocketWarmth");
});

test("五颗泡泡完成时即使奖励冷却，故事也能接上，升级提示优先", t => {
  const {pet, advance} = mount(t);
  pet.stroke();
  pet.say("过关", "joy");
  assert.equal(pet.reward("play").earned, 0);
  assert.equal(pet.profile.points, 1);
  assert.equal(pet.moment.value, "bubbles");
  advance(43000);
  assert.equal(pet.actingFace.value, "oneMoreBubble");
  pet.profile.lastCare = 0;
  pet.profile.points = 18;
  pet.say("过关", "joy");
  pet.reward("play");
  assert.match(pet.speech.value, /升级/);
  advance(43000);
  assert.equal(pet.actingFace.value, "oneMoreBubble");
  pet.stroke();
  assert.equal(pet.actingFace.value, "snug");
  advance(42000);
  assert.equal(pet.actingFace.value, "pocketWarmth");
});

test("桌宠拖动取消故事，无需唤醒熟睡的鱼，原来的入睡时间不变", t => {
  const {pet, advance, polling} = mount(t, true);
  pet.stroke();
  advance(42600);
  assert.equal(pet.actingFace.value, "pocketWarmth");
  pet.cancelStory();
  advance(800);
  assert.equal(pet.actingFace.value, "normal");
  advance(48600);
  assert.ok(pet.asleep.value && !polling());
  pet.cancelStory();
  assert.ok(pet.asleep.value && !polling());
});

test("剧场试看不改故事话题、亲密度和存档，手动表情或倾听可以中断", async t => {
  const {pet, advance, writes} = mount(t);
  for (const story of ["inspectBell","pocketWarmth","oneMoreBubble"]) {
    pet.previewStory(story);
    advance(2999);
    assert.equal(pet.actingFace.value, story);
    assert.equal(pet.speech.value, "");
    advance(1);
    assert.equal(pet.actingFace.value, "normal");
    assert.equal(pet.moment.value, "shell");
    advance(39000);
    assert.equal(pet.actingFace.value, "puzzled");
  }
  pet.previewStory("oneMoreBubble");
  pet.express("wow");
  assert.equal(pet.actingFace.value, "wow");
  pet.previewStory("pocketWarmth");
  pet.accompany("listen");
  assert.equal(pet.actingFace.value, "attentive");
  pet.previewStory("inspectBell");
  assert.equal(pet.actingFace.value, "attentive");
  await nextTick();
  assert.deepEqual(writes, []);
  assert.deepEqual({...pet.profile}, fresh());
});

test("暂停、后台、进食和减少动态优先，关掉减少动态后不追补", t => {
  const {pet, advance, hidden} = mount(t);
  pet.paused.value = true;
  pet.previewStory("pocketWarmth");
  pet.paused.value = false;
  hidden(true);
  pet.previewStory("oneMoreBubble");
  hidden(false);
  assert.equal(pet.actingFace.value, "normal");
  pet.feed();
  pet.previewStory("oneMoreBubble");
  assert.equal(pet.actingFace.value, "star");
  advance(3500);
  pet.previewStory("pocketWarmth");
  pet.profile.quiet = true;
  pet.previewStory("oneMoreBubble");
  pet.profile.quiet = false;
  assert.equal(pet.actingFace.value, "normal");
  pet.say("过关", "joy");
  pet.reward("play");
  advance(42500);
  assert.equal(pet.actingFace.value, "oneMoreBubble");
  pet.profile.quiet = true;
  pet.profile.quiet = false;
  advance(500);
  assert.equal(pet.actingFace.value, "normal");
  advance(49000);
  assert.ok(pet.asleep.value);
});

for (const desktop of [false,true]) {
  test((desktop ? "桌宠逻辑" : "海湾逻辑")+"收到暗号只结算普通第一拍，回应静音且不追加故事", async t => {
    const {pet,advance,writes} = mount(t,desktop);
    const send = () => {
      if (pet.trySignal("bellDuet","mouse",49)) return true;
      if (desktop) pet.tap();
      else { pet.express("wink"); pet.reward("pet"); }
      return false;
    };
    assert.equal(send(),false);
    assert.equal(pet.signalBeat.value,"wait");
    assert.equal(pet.actingFace.value,"wink");
    await nextTick();
    assert.equal(pet.profile.points,1);
    advance(800);
    assert.equal(pet.signalBeat.value,"ready");
    assert.ok(send());
    assert.equal(pet.signalBeat.value,"idle");
    assert.equal(pet.actingFace.value,"bellDuet");
    assert.equal(pet.speech.value,"");
    assert.equal(pet.gain.value,0);
    advance(1000);
    pet.paused.value=true;
    advance(45000);
    pet.paused.value=false;
    advance(1600);
    assert.equal(pet.actingFace.value,"bellDuet");
    advance(200);
    assert.equal(pet.actingFace.value,"normal");
    advance(39200);
    assert.equal(pet.actingFace.value,"wink");
    advance(50000);
    assert.ok(pet.asleep.value);
    await nextTick();
    assert.equal(writes.length,1);
    assert.equal(writes[0][0],storageKey);
    assert.deepEqual(Object.keys(writes[0][1]),Object.keys(fresh()));
    assert.equal(writes[0][1].points,1);
  });
}

test("失焦、隐藏、暂停、切换说说、抚摸与减少动态都清掉未完成的一拍", t => {
  const {pet,advance,hidden,blur} = mount(t);
  const knock = () => pet.trySignal("lovePearl","touch",33);
  for (const interrupt of [
    blur, () => { hidden(true); advance(60000); hidden(false); },
    () => { pet.paused.value=true; advance(43000); pet.paused.value=false; },
    () => { pet.accompany("listen"); pet.accompany(); },
    () => { pet.profile.quiet=true; pet.profile.quiet=false; },
    pet.stroke,pet.resetBeat,
  ]) {
    pet.resetBeat();
    assert.equal(knock(),false);
    advance(700);
    interrupt();
    assert.equal(pet.signalBeat.value,"idle");
    advance(200);
    assert.equal(knock(),false);
    advance(1901);
    assert.equal(pet.signalBeat.value,"idle");
  }
});

test("未开启、无效动作、按住、正在进食、倾听、休息与后台不会留下一拍", t => {
  const {pet,advance,hidden} = mount(t,true);
  function blocked(id="finWink",held=40) {
    assert.equal(pet.trySignal(id,"mouse",held),false);
    assert.equal(pet.signalBeat.value,"idle");
  }
  assert.equal(pet.trySignal(undefined,"mouse",44),false);
  blocked("echo");
  for (const held of [500,1800,-2,NaN]) blocked("finWink",held);
  pet.feed(); blocked();
  advance(2000);
  pet.accompany("listen"); blocked(); pet.accompany();
  pet.resting.value=true; blocked(); pet.resting.value=false;
  pet.profile.quiet=true; blocked(); pet.profile.quiet=false;
  pet.paused.value=true; blocked(); pet.paused.value=false;
  hidden(true); blocked(); hidden(false);
  assert.equal(pet.trySignal("finWink","mouse",499),false);
  assert.equal(pet.signalBeat.value,"wait");
});

test("双击、两组回声、飞吻和撤销在已配置暗号时仍能正常接管", t => {
  const {pet,advance} = mount(t,true);
  function tap() {
    if (!pet.trySignal("finWink","mouse",35)) pet.tap();
    return pet.actingFace.value;
  }
  assert.equal(tap(),"wink"); advance(200);
  assert.equal(tap(),"shy"); advance(850);
  assert.equal(tap(),"wink"); advance(220);
  assert.equal(tap(),"echo"); advance(3000);
  tap(); advance(950); assert.equal(tap(),"finWink");
  pet.strokeReply("轻轻蹭一蹭","kiss",4300);
  assert.equal(pet.actingFace.value,"kiss");
  advance(4500);
  for (const takeOver of [() => pet.touch("stroke"), pet.cancelStory, () => {
    pet.profile.quiet=true; pet.profile.quiet=false;
  }]) {
    tap(); advance(950); assert.equal(tap(),"finWink");
    takeOver();
    assert.equal(pet.actingFace.value,"normal");
    advance(3300);
    assert.equal(pet.actingFace.value,"normal");
  }
});
