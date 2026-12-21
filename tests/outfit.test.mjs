import { test } from "node:test";
import assert from "node:assert/strict";
import { details, isOutfit, needsPaint, original, sameDetails, sameOutfit, slots, wardrobe, worn } from "../src/pet/outfit.ts";
import { tintFan } from "../src/pet/outfitArt.ts";
import { fresh, restore } from "../src/pet/life.ts";

test("鱼色、尾鳍、花纹、饰品共 192 种，逐套存档和重开后编号一致", () => {
  const seen=new Set();
  for (const coat of wardrobe.coat.options.keys())
  for (const tail of wardrobe.tail.options.keys())
  for (const pattern of wardrobe.pattern.options.keys())
  for (const charm of wardrobe.charm.options.keys()) {
    const next={coat,tail,pattern,charm};
    assert.ok(isOutfit(next));
    const raw=JSON.stringify({...fresh(),coat,decor:details(next)});
    seen.add(raw);
    const restored=worn(restore(raw,1000));
    assert.ok(sameOutfit(restored,next));
    assert.deepEqual(restored,next);
    assert.equal(raw.includes("decor"),!sameDetails(next,original));
  }
  assert.equal(seen.size,192);
});

test("所有原有 v1 鱼色在无装饰时保留原字段和编号", () => {
  for (const coat of [0,1,2]) {
    const p={...fresh(),coat,points:88,meals:12,name:"杏仁"};
    const after=restore(JSON.stringify(p),1000);
    assert.deepEqual(after,p);
    assert.deepEqual(worn(after),{...original,coat});
    assert.equal(details(after.decor),undefined);
  }
});

test("一个槽位损坏只丢弃该项，忽略额外数据、外部路径与异常形状", () => {
  for (const bad of [NaN,Infinity,-1,1.5,4,true,"2",[2],{url:"external"}]) {
    const decor={tail:2,pattern:bad,charm:1,source:"external",script:"unused"};
    const next=restore(JSON.stringify({decor,coat:2,points:67}),1000);
    assert.deepEqual(next,{...fresh(),coat:2,points:67,decor:{tail:2,pattern:0,charm:1}});
    assert.equal(isOutfit({coat:1,...decor}),false);
  }
  for (const bad of [null,"abc",false,[1,2,3],{tail:"1",pattern:99,charm:-2}]) {
    assert.deepEqual(restore(JSON.stringify({decor:bad}),10),fresh());
  }
});

test("每个部位的展示名唯一，饰品和花纹不会复用编号以外的输入", () => {
  for (const slot of slots) {
    const names=wardrobe[slot].options.map(item=>item.name);
    assert.equal(new Set(names).size,names.length);
    assert.ok(names.every(label=>label.length>0));
    for(const invalid of [-1,NaN,"0",null,names.length]) assert.equal(isOutfit({...original,[slot]:invalid}),false);
  }
});

test("只更换饰品时只更新躯干，花纹还更新背鳍，尾色只更新尾鳍", () => {
  const parts=["tail","left","right","dorsal","torso"];
  const dirty=(next)=>parts.filter(part=>needsPaint(part,original,{...original,...next}));
  assert.deepEqual(dirty({}),[]);
  assert.deepEqual(dirty({coat:2}),parts);
  assert.deepEqual(dirty({tail:1}),["tail"]);
  assert.deepEqual(dirty({charm:1}),["torso"]);
  assert.deepEqual(dirty({pattern:3}),["dorsal","torso"]);
  assert.deepEqual(dirty({pattern:1,tail:1,charm:2}),["tail","dorsal","torso"]);
});

test("三档尾鳍图层保留鳍根、透明像素、边缘透明度与高光，渐变互不相同", () => {
  for(const ratio of [1,1/2,1/3]) {
    const width=Math.ceil(481*ratio), height=Math.ceil(994*ratio);
    const at=(x,y)=>4*(Math.floor(y*ratio)*width+Math.floor(x*ratio));
    const raw=new Uint8ClampedArray(4*width*height);
    for(const [x,y,alpha] of [[132,538,255],[360,350,255],[419,687,97],[470,330,0]]) raw.set([242,147,174,alpha],at(x,y));
    raw.set([255,255,255,255],at(437,720));
    const results=new Set();
    for(const tail of [0,1,2,3,99]) {
      const pix=raw.slice();
      tintFan(pix,width,height,tail);
      if (!tail || tail===99) { assert.deepEqual(pix,raw); continue; }
      const read=(x,y,data=pix)=>data.slice(at(x,y),at(x,y)+4);
      for(const [x,y] of [[132,538],[470,330],[437,720]]) assert.deepEqual(read(x,y),read(x,y,raw));
      assert.equal(read(419,687)[3],97);
      assert.equal(read(360,350)[3],255);
      assert.notDeepEqual(read(419,687).slice(0,3),read(360,350).slice(0,3));
      results.add(read(419,687).join());
    }
    assert.equal(results.size,3);
  }
});
