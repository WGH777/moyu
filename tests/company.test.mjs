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
  const current=shallowRef({
    document:clock,
    setInterval(fn) { tick=fn;return 1; },
    clearInterval() { tick=undefined; },
  });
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
  return { pet, writes, hidden, advance(delta){ ms+=delta;tick?.(); } };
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
