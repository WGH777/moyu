import { test } from "node:test";
import assert from "node:assert/strict";
import { createRenderer, h, nextTick, shallowRef } from "vue";
import { useCompanion } from "../src/pet/useCompanion.ts";
import { fresh, storageKey } from "../src/pet/life.ts";
import { listen } from "../src/pet/listening.ts";

// Mount the same Vue lifecycle and watchers with a deterministic foreground
// clock, a write spy and a minimal host node. No WebView or OS is simulated.
function mount(t) {
  const writes=[];
  let ms=0, tick, pet;
  const clock=new EventTarget();
  const current=shallowRef(Object.assign(new EventTarget(),{
    document:clock,
    setInterval(fn) { tick=fn;return 1; },
    clearInterval() { tick=undefined; },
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
  const app=renderer.createApp({setup(){pet=useCompanion(current);return ()=>h("div");}});
  app.mount({});
  t.after(()=>app.unmount());
  function hidden(value){clock.hidden=value;clock.dispatchEvent(new Event("visibilitychange"));}
  return { pet, writes, hidden, blur:()=>current.value.dispatchEvent(new Event("blur")), advance(delta){ ms+=delta;tick?.(); } };
}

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
