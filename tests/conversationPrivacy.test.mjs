import { test } from "node:test";
import assert from "node:assert/strict";
import { effectScope, shallowRef } from "vue";
import { useConversationPrivacy } from "../src/pet/useConversationPrivacy.ts";

function makeHost(){
  const document=Object.assign(new EventTarget(),{hidden:false,hasFocus:()=>true});
  return Object.assign(new EventTarget(),{document});
}
function setup(t){
  const scope=effectScope(), host=shallowRef(makeHost());
  let times=0;
  const privacy=scope.run(()=>useConversationPrivacy(host,()=>times++));
  t.after(()=>scope.stop());
  return {host,...privacy,times:()=>times,dispose:()=>scope.stop()};
}
function keyboard(key,extra={}){
  return Object.assign(new Event("keydown",{cancelable:true}),{key},extra);
}
test("失焦或隐藏只收起一次，系统返回焦点不自动展示，用户主动继续才能展开",t=>{
  const p=setup(t), win=p.host.value, doc=win.document;
  p.composing.value=true;
  win.dispatchEvent(new Event("blur"));
  doc.hidden=true;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(p.times(),1);
  assert.equal(p.composing.value,false);
  assert.equal(p.reveal(),false);
  doc.hidden=false;
  doc.dispatchEvent(new Event("visibilitychange"));
  win.dispatchEvent(new Event("focus"));
  assert.equal(p.covered.value,true);
  assert.equal(p.reveal(),true);
  doc.hidden=true;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(p.times(),2);
});
test("小窗往返不会把草稿摊开，旧窗口与卸载后的监听器失效",t=>{
  const p=setup(t), old=p.host.value, next=makeHost();
  p.host.value=next;
  assert.equal(p.covered.value,true);
  p.reveal();
  old.dispatchEvent(new Event("blur"));
  old.document.hidden=true;
  old.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(p.covered.value,false);
  next.dispatchEvent(new Event("pagehide"));
  assert.equal(p.covered.value,true);
  p.reveal();
  p.dispose();
  next.dispatchEvent(new Event("blur"));
  next.dispatchEvent(new Event("pagehide"));
  assert.equal(p.covered.value,false);
});
test("模拟中文输入法选词的回车和取消候选的 Esc 均交给输入法",t=>{
  const p=setup(t);
  let sends=0;
  for(const flags of [{isComposing:true},{keyCode:229},{}]){
    p.composing.value=!Object.keys(flags).length;
    const enter=keyboard("Enter",flags), escape=keyboard("Escape",flags);
    p.key(enter,()=>sends++);
    p.escape(escape);
    assert.equal(enter.defaultPrevented,false);
    assert.equal(escape.defaultPrevented,false);
    assert.equal(p.covered.value,false);
  }
  p.composing.value=false;
  const esc=keyboard("Escape");
  p.escape(esc);
  assert.equal(esc.defaultPrevented,true);
  assert.equal(p.covered.value,true);
  p.key(keyboard("Enter"),()=>sends++);
  assert.equal(sends,0);
});
test("普通回车仅提交一次，保留换行、组合键及已处理的事件",t=>{
  const p=setup(t);
  let sends=0;
  const send=()=>sends++;
  for (const flags of [{shiftKey:true},{altKey:true},{metaKey:true},{ctrlKey:true}]) {
    const ev=keyboard("Enter",flags);
    p.key(ev,send);
    assert.equal(ev.defaultPrevented,false);
  }
  const acted=keyboard("Enter");
  acted.preventDefault();
  p.key(acted,send);
  assert.equal(sends,0);
  for (const repeat of [false,true,true]) {
    const ev=keyboard("Enter",{repeat});
    p.key(ev,send);
    assert.ok(ev.defaultPrevented);
  }
  assert.equal(sends,1);
});
