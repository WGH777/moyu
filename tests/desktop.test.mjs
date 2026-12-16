import { test } from "node:test";
import assert from "node:assert/strict";
import { createRenderer, h, nextTick, ref } from "vue";
import { useDesktopControls } from "../src/pet/useDesktopControls.ts";
import { createRegionQueue, petRegion } from "../src/composables/petRegion.ts";
import { createTapRhythm, createTickle } from "../src/pet/rhythm.ts";
import { createNaturalBlink } from "../src/pet/closedFace.ts";
import { createPerformance } from "../src/pet/choreography.ts";

const rect = { left:59, top:107, width:222, height:191 };
const idle = petRegion(rect,340,390,1);

test("三个桌宠尺寸保留鳍尾空间，窗口四周的空白留给桌面，坐标只在原生层缩放", () => {
  for (const size of [.8,1,1.12]) for (const scale of [1,1.25,1.5,2]) {
    const w=222.3*size, h=w*1128/1311;
    const r = petRegion({left:170-w/2,top:202-h/2,width:w,height:h},340,390,scale);
    assert.ok(r.left >= 5 && r.left <= 170-w*.62);
    assert.ok(r.right <= 335 && r.right >= 170+w*.62);
    assert.ok(r.top >= 40 && r.top <= 202-h*.66);
    assert.ok(r.bottom <= 360 && r.bottom >= 202+h*.66);
    assert.equal(r.pixelRatio,scale);
  }
});
test("无尺寸、非数字、移出中心和缩放无效时恢复完整窗口", () => {
  for (const bad of [{width:0},{height:1},{left:200},{top:-240},{top:NaN},{height:Infinity}])
    assert.equal(petRegion({...rect,...bad},340,390,1),null);
  assert.equal(petRegion(rect,340,390,0),null);
});
test("一次只提交一个窗口区域，中途改动以最新布局为准，相同区域不重复设置", async () => {
  const first=Promise.withResolvers(), seen=[];
  const update=createRegionQueue(async r=>{seen.push(r);if (seen.length===1) await first.promise;},assert.fail);
  const wait=update(idle);
  void update(null);
  const resized={...idle,pixelRatio:1.25};
  void update(resized);
  assert.deepEqual(seen,[idle]);
  first.resolve();
  await wait;
  await update({...resized});
  await update(null);
  await update(null);
  assert.deepEqual(seen,[idle,resized,null]);
});
test("缩放或恢复失败时尝试移除裁剪，失败后仍可重试",async()=>{
  const seen=[];
  let failed=0;
  const update=createRegionQueue(async r=>{
    seen.push(r);
    if ([1,4,5].includes(seen.length)) throw Error("resize");
  },()=>failed++);
  await update(idle);
  assert.deepEqual(seen,[idle,null]);
  assert.equal(failed,0);
  await update(idle);
  await update(null);
  assert.equal(failed,1);
  await update(null);
  assert.deepEqual(seen,[idle,null,idle,null,null,null]);
});
test("单击、连击、三击和两组双击有不同回应，冷却、取消和减少动态均有效",()=>{
  const rhythm=createTapRhythm();
  const tap=ms=>rhythm.tap(ms,true);
  assert.deepEqual([0,120,260,340].map(tap),["wink","shy","joy",undefined]);
  const pair=(start,animated=true)=>[start,start+100,start+850,start+950].map(ms=>rhythm.tap(ms,animated));
  assert.equal(pair(1500).at(-1),"echo");
  assert.equal(pair(4000).at(-1),"shy");
  assert.equal(pair(35000,false).at(-1),"shy");
  assert.equal(pair(37000).at(-1),"echo");
  tap(73500); tap(73600); rhythm.reset();
  assert.equal(tap(74400),"wink");
  assert.equal(tap(74500),"shy");
  assert.equal(tap(1),"wink");
});
test("回应动作有四次分开的点头和眨眼，自然眨眼不会盖住它",()=>{
  const pose=createPerformance(), blink=createNaturalBlink();
  blink.request("normal");
  let closed=false, nods=0;
  for(let i=0;i<220;i++) {
    const p=pose.step("echo",10).pose;
    assert.equal(blink.step("echo",10),1);
    if (p.near<.35 && !closed) {
      nods++;
      assert.equal(Math.sign(p.roll),nods<=2 ? 1 : -1);
      assert.ok(p.lift<0);
    }
    closed=p.near<.35;
  }
  assert.equal(nods,4);
});
test("横向和纵向来回轻抚只笑一次，采样频率、微颤和中断不会多算",()=>{
  for(const n of [3,12,60]) for(const vertical of [false,true]){
    const tickle=createTickle();
    let replies=0;
    for(let i=0;i<=n*5;i++){
      const v=.35+.3*Math.abs((i/n)%2-1);
      if(tickle.sample(vertical ? .5 : v,vertical ? v : .5,240*i/n)) replies++;
    }
    assert.equal(replies,1);
    tickle.end();
    for(let i=0;i<200;i++) assert.equal(tickle.sample(.5+Math.sin(i)*.02,.5,i*10),false);
    for(const t of [3000,3400,3800,4200]) assert.equal(tickle.sample(t%800===200 ? .3 : .7,.5,t),false);
  }
});

// Exercise Vue lifecycle and the real Tauri JS command names against a
// simulated window. Native hit testing and movement are separate smoke tests.
function mount(t,native=true) {
  const old=Object.getOwnPropertyDescriptor(globalThis,"window");
  let desk, interrupted=0, onTop=false;
  const calls=[], busy=ref(false), timers=new Map();
  const api={
    metadata:{currentWindow:{label:"main"}},
    async invoke(cmd,args){
      calls.push(cmd);
      assert.equal(args.label,"main");
      if(cmd==="plugin:window|is_always_on_top") return onTop;
      if(cmd==="plugin:window|set_always_on_top") {onTop=args.value;return;}
      if(cmd==="plugin:window|close") return;
      throw Error(cmd);
    }
  };
  globalThis.window={__TAURI_INTERNALS__:api,
    setTimeout(fn){timers.set(1,fn);return 1;},clearTimeout(id){timers.delete(id);}};
  const {createApp}=createRenderer({
    createElement:()=>({}),insert(){},remove(){},parentNode:()=>null,nextSibling:()=>null,
  });
  const app=createApp({setup(){
    desk=useDesktopControls(native,()=>busy.value,e=>e.hit,()=>interrupted++);
    return ()=>h("main");
  }});
  app.mount({});
  t.after(()=>{
    app.unmount();
    if(old) Object.defineProperty(globalThis,"window",old);
    else delete globalThis.window;
    assert.equal(timers.size,0);
  });
  function event(args={}) {
    return {target:{closest:()=>null},button:0,preventDefault(){this.prevented=true;},
      stopPropagation(){this.stopped=true;},...args};
  }
  return {desk,busy,calls,api,event,timers,interrupted:()=>interrupted};
}
test("只有右击鱼身才展开，点空白收起且不误触，键盘能独立使用",async t=>{
  const {desk,event,interrupted,busy}=mount(t);
  assert.ok(desk.inert.value);
  const blank=event();
  desk.context(blank);
  assert.ok(blank.prevented && desk.inert.value);
  const field=event({target:{closest:()=>true}});
  desk.context(field);
  assert.ok(!field.prevented);
  desk.context(event({hit:true}));
  assert.ok(!desk.inert.value);
  assert.equal(interrupted(),1);
  desk.outside(field);
  assert.ok(!field.stopped && desk.requested.value);
  desk.outside(blank);
  assert.ok(blank.stopped && desk.inert.value);
  for(const key of [{key:"F10",shiftKey:true},{key:"Tab"},{key:"ContextMenu"}]){
    assert.ok(desk.shortcut(event(key)));
    await nextTick();
    assert.ok(desk.shortcut(event({key:"Escape"})));
    assert.ok(desk.inert.value);
  }
  busy.value=true;
  assert.ok(!desk.inert.value);
  assert.ok(!desk.shortcut(event({key:"Escape"})));
  desk.context(event({hit:true}));
  assert.ok(!desk.requested.value);
});
test("Web 保留原按钮和浏览器菜单，不请求桌面权限",async t=>{
  const {desk,event,calls}=mount(t,false);
  const e=event({hit:true,key:"Tab"});
  desk.context(e);
  desk.outside(e);
  assert.ok(!desk.shortcut(e) && !desk.inert.value && !e.prevented && !e.stopped);
  await desk.pin(); await desk.quit();
  assert.deepEqual(calls,[]);
});
test("置顶读取真实状态，忽略过期读取和快速重复点击",async t=>{
  const {desk,api,calls,event}=mount(t);
  const read=Promise.withResolvers(), normal=api.invoke;
  let first=true;
  api.invoke=(cmd,args)=>{
    if(first){first=false;return read.promise;}
    return normal(cmd,args);
  };
  desk.context(event({hit:true}));
  await Promise.all([desk.pin(),desk.pin()]);
  read.resolve(false);
  await new Promise(setImmediate);
  assert.equal(desk.pinned.value,true);
  assert.deepEqual(calls,["plugin:window|is_always_on_top","plugin:window|set_always_on_top"]);
  await desk.pin();
  assert.equal(desk.pinned.value,false);
});
test("置顶与退出失败有独立提示，可在失败后再次退出，销毁时清理定时器",async t=>{
  const {desk,api,calls,timers}=mount(t);
  const normal=api.invoke;
  api.invoke=async()=>{throw Error("not available");};
  await desk.pin();
  assert.match(desk.notice.value,/置顶/);
  assert.equal(desk.pinned.value,false);
  await desk.quit();
  assert.match(desk.notice.value,/Alt \+ F4/);
  assert.equal(timers.size,1);
  api.invoke=normal;
  await Promise.all([desk.quit(),desk.quit()]);
  assert.deepEqual(calls,["plugin:window|close"]);
});
