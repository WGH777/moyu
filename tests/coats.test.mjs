import { test } from "node:test";
import { strict as assert } from "node:assert";
import { tint, coatAmount, coats } from "../src/pet/coats.ts";
import { fresh, restore } from "../src/pet/life.ts";

test("默认金橘、旧存档槽位、透明像素及纯白高光保持原样",()=>{
  assert.equal(coats[fresh().coat].name,"金橘");
  for(const n of [0,1,2]) assert.equal(restore(JSON.stringify({coat:n}),10).coat,n);
  const raw = new Uint8ClampedArray([252,156,92,139,255,255,254,255,255,200,122,0]);
  for(const i of [0,1,2,77,-1]) {
    const data=raw.slice();tint(data,3,i);
    assert.deepEqual(data.slice(3),raw.slice(3));
    if (i===1 || i===2) assert.notDeepEqual(data,raw);
    else assert.deepEqual(data,raw);
    if (i===2) assert.ok(data[1]>data[0]);
    if (i===1) assert.ok(data[2]>data[1]);
  }
});
test("保留眼睛、脸颊、花和铃铛，胸鳍、背鳍、尾尖及侧面鱼鳞单独上色",()=>{
  for (const [x,y] of [[232,577],[582,673],[355,711],[472,387],[339,995],[153,657],[630,800]]) {
    assert.equal(coatAmount(x,y),0,[x,y].join());
  }
  for (const [x,y] of [[1100,530],[809,145],[60,861],[793,1011],[876,609]]) assert.equal(coatAmount(x,y),1);
});
