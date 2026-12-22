import { test } from "node:test";
import assert from "node:assert/strict";
import { capacity, describe, editBook, lookId, lookKey, readBook, suggestions, unpack } from "../src/pet/lookbook.ts";
import { original, wardrobe, isOutfit } from "../src/pet/outfit.ts";
import { faces, storageKey } from "../src/pet/life.ts";
import { signalKey } from "../src/pet/signals.ts";
import { tint } from "../src/pet/coats.ts";
import { compose, expressions, nextFace, side, transparent } from "../src/pet/portrait.ts";

function fake(raw) {
  const map=new Map([[storageKey,"成长"],[signalKey,"暗号"]]);
  if (raw!==undefined) map.set(lookKey,raw);
  const writes=[];
  const access=()=>({
    getItem(key) { return map.get(key) ?? null; },
    setItem(key,value) { writes.push(key); map.set(key,value); },
    removeItem(key) { writes.push(key); map.delete(key); },
  });
  return {map,writes,access};
}

test("四个槽位按固定顺序编码，192 套一一对应，金橘编号 0 可收藏",()=>{
  assert.equal(Object.values(wardrobe).reduce((n,slot)=>n*slot.options.length,1),capacity);
  assert.equal(lookId(original),0);
  const labels=new Set();
  for (let id=0;id<capacity;id++) {
    const set=unpack(id);
    assert.ok(isOutfit(set));
    assert.equal(lookId(set),id);
    labels.add(describe(set));
  }
  assert.equal(labels.size,192);
  assert.equal(describe(unpack(170)),"青瓷 · 碧浪 · 浪花 · 贝珠");
});
test("灵感搭配均可复现，不重名、不重复",()=>{
  assert.equal(new Set(suggestions.map(s=>s.id)).size,9);
  assert.equal(new Set(suggestions.map(s=>s.title)).size,9);
  for (const {id} of suggestions) assert.ok(isOutfit(unpack(id)));
});
test("试穿、查看不新建收藏，不写入昵称或额外数据",()=>{
  const {map,writes,access}=fake();
  const book=readBook(access);
  const id=lookId({...original,name:"秘密",note:"只说给你听"});
  assert.deepEqual(writes,[]);
  const {book:after}=editBook(book,{add:id},access);
  assert.equal(map.get(lookKey),"[0]");
  assert.equal(editBook(after,{add:0},access).result,"same");
  assert.equal(editBook(after,{remove:33},access).result,"same");
  assert.deepEqual(writes,[lookKey]);
});
test("收藏全部组合，重开后新收藏在前，单独移除、清空仅操作自己的键",()=>{
  const {map,writes,access}=fake();
  const initial=[...map];
  for (let add=0;add<capacity;add++)
    assert.equal(editBook(readBook(access),{add},access).result,"changed");
  const book=readBook(access);
  assert.deepEqual(book.ids,Array.from({length:192},(_,i)=>191-i));
  const after=editBook(book,{remove:75},access).book;
  assert.deepEqual(after.ids,book.ids.filter(id=>id!==75));
  assert.deepEqual(after,readBook(access));
  assert.equal(editBook(after,"clear",access).result,"changed");
  assert.deepEqual([...map],initial);
  assert.deepEqual([...new Set(writes)],[lookKey]);
});
test("移除最后一套连同收藏键一起删除",()=>{
  const {map,access}=fake("[0]");
  assert.equal(editBook(readBook(access),{remove:0},access).result,"changed");
  assert.equal(map.has(lookKey),false);
});
test("非整数、越界、字符串、空值和伪造部件拒绝写入",()=>{
  const {writes,access}=fake("[1]");
  for(const value of [null,undefined,"0",false,-1,1.4,NaN,Infinity,192,{},[]]) {
    assert.throws(()=>unpack(value),RangeError);
    assert.throws(()=>lookId({...original,charm:value}),RangeError);
    for (const action of [{add:value},{remove:value}])
      assert.equal(editBook(readBook(access),action,access).result,"invalid");
  }
  assert.deepEqual(writes,[]);
});
test("存档损坏、重复或超长时保留原值，显式清空才会删除",()=>{
  for(const raw of ["","{","null","[1,1]","[192]","[-1]","[0.1]",'["0"]',"[{}]","[true]",'{"ids":[0]}'," ".repeat(800)+"[]"]) {
    const {map,access,writes}=fake(raw);
    const book=readBook(access);
    assert.equal(book.status,"invalid");
    assert.deepEqual(book.ids,[]);
    for (const change of [{add:0},{remove:0}]) assert.equal(editBook(book,change,access).result,"invalid");
    assert.equal(map.get(lookKey),raw);
    assert.deepEqual(writes,[]);
    editBook(book,"clear",access);
    assert.equal(map.has(lookKey),false);
  }
});
test("另一窗口更新后，旧窗口新增、移除、清空都要先刷新并重新选择",()=>{
  const {map,access,writes}=fake("[7]");
  const stale=readBook(access);
  map.set(lookKey,"[2,7]");
  for (const action of [{add:3},{remove:7},"clear"]) {
    const result=editBook(stale,action,access);
    assert.equal(result.result,"stale");
    assert.deepEqual(result.book.ids,[2,7]);
  }
  assert.deepEqual(writes,[]);
  assert.equal(editBook(readBook(access),{add:3},access).book.raw,"[3,2,7]");
});
test("无法访问、读写失败、删除失败，均不误报成功",()=>{
  const fail=()=>{throw Error("blocked")};
  const {map,access}=fake("[0]");
  const book=readBook(access);
  for (const op of [fail,()=>({getItem:fail})]) {
    assert.equal(readBook(op).status,"blocked");
    assert.equal(editBook(book,"clear",op).result,"blocked");
  }
  for (const action of [{add:3},{remove:0},"clear"]) {
    const result=editBook(book,action,()=>({...access(),setItem:fail,removeItem:fail}));
    assert.equal(result.result,"blocked");
    assert.deepEqual(result.book,book);
    assert.equal(map.get(lookKey),"[0]");
  }
});
test("缩略图使用原画坐标保护眼睛与铃铛，鳞片仍能着色",()=>{
  const w=437, data=new Uint8ClampedArray(w*376*4);
  const pixel=(x,y)=>data.subarray((y*w+x)*4,(y*w+x+1)*4);
  const warm=[255,120,40,231];
  for (const [x,y] of [[77,192],[113,332],[266,48]]) pixel(x,y).set(warm);
  tint(data,w,2,3);
  assert.deepEqual([...pixel(77,192)],warm);
  assert.deepEqual([...pixel(113,332)],warm);
  assert.notDeepEqual([...pixel(266,48)],warm);
  assert.equal(pixel(266,48)[3],231);
});
test("留影可遍历微笑和图鉴全部 16 种表情，首尾双向衔接",()=>{
  assert.deepEqual([...expressions].sort(),["normal",...Object.keys(faces)].sort());
  let i=0;
  for (const face of expressions) {
    assert.equal(expressions[i],face);
    assert.equal(nextFace(nextFace(i,1),-1),i);
    i=nextFace(i,1);
  }
  assert.equal(i,0);
});
test("透明贴纸清掉旧背景，不绘制棋盘和文字，镜像同时作用于身体和脸",()=>{
  const body={};
  for (const mirror of [false,true]) {
    const calls=[];
    const spy=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args])});
    compose(spy,body,ctx=>{assert.equal(ctx,spy);calls.push(["face"])},transparent,mirror,0);
    assert.equal(side,1080);
    assert.deepEqual(calls[0],["clearRect",0,0,1080,1080]);
    assert.deepEqual(calls.map(call=>call[0]),["clearRect","save","translate","scale","rotate","translate","drawImage","face","restore"]);
    assert.equal(calls[3][1],mirror ? -calls[3][2] : calls[3][2]);
    assert.equal(calls[6][1],body);
  }
});
