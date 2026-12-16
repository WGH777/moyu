import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import {
  blinkAt, care, cleanName, constrain, expressions, faces, fresh, growth, idleAt, inside, restore, stories,
} from "../src/pet/life.ts";

test("图鉴包含 16 个不同表情，每个都配有回应", () => {
  assert.equal(new Set(Object.values(faces)).size, 16);
  assert.deepEqual(expressions, Object.keys(stories));
  for (const id of expressions) assert.ok(stories[id].length);
});
test("眨眼时间轴按 30 Hz 采样能闭眼、复原，低帧率跳过后不会卡住", () => {
  const lids = Array.from({length:13}, (_, i) => blinkAt(i * 1000 / 30));
  assert.equal(lids[0], 1);
  assert.equal(lids[6], 0);
  assert.equal(lids.at(-1), 1);
  assert.equal(blinkAt(10000), 1);
  for (const value of lids) assert.ok(value >= 0 && value <= 1);
});
test("无人互动逐渐犯困，打哈欠后睡着，新输入使计时归零", () => {
  assert.deepEqual([0,12400,23200,43400,82000,90500,95000,180000,0].map(ms => idleAt(ms)),
    ["normal","normal","normal","puzzled","drowsy","yawn","sleep","sleep","normal"]);
});
test("透明角落、边界、无效坐标不触发，半透明鳍根可命中", () => {
  const mask = {width:2,height:2,data:Uint8Array.from([0,0,0,0,0,0,0,63,0,0,0,64,0,0,0,255])};
  for (const [x,y] of [[0,0],[.7,.1],[1,.6],[-.1,0],[0,1],[NaN,.7]]) assert.equal(inside(mask,x,y),false);
  assert.ok(inside(mask,0,.5) && inside(mask,.99,.99));
});
test("极小窗口、拖到左右边缘均能收回", () => {
  assert.equal(constrain(-500,1000,300),-350);
  assert.equal(constrain(500,1000,300),350);
  assert.ok(constrain(-20,300,350) === 0);
});
test("喂食冷却跨重开生效，抚摸奖励限频，亲密度升级", () => {
  const t = 100000;
  const profile = fresh();
  profile.points = 17;
  assert.equal(care(profile,"meal",t).earned,3);
  assert.deepEqual(growth(profile.points), {level:2, progress:0});
  const next = restore(JSON.stringify(profile), t + 100);
  assert.equal(care(next,"meal",t+59999).wait,1);
  assert.equal(care(next,"meal",t+60000).wait,0);
  assert.equal(next.meals,2);
  assert.equal(care(next,"pet",t+61000).earned,1);
  assert.equal(care(next,"pet",t+61100).earned,0);
  assert.equal(care(next,"play",t+66000).earned,2);
  assert.equal(next.points,26);
});
test("默认静音，损坏或超范围存档不会注入设置，中文昵称按字符截断", () => {
  for (const s of [null,"null","bad", "123", '{"points":-2,"theme":33,"sound":"on","lastMeal":888,"size":0}'])
    assert.deepEqual(restore(s,100),fresh());
  assert.equal(cleanName("  \u0000  "), "团团");
  assert.equal(cleanName("  🐟一二三四五六七八 "), "🐟一二三四五六七");
  const profile = {...fresh(),name:"小桃",sound:true,theme:2,coat:1,quiet:true,size:1.12};
  assert.deepEqual(restore(JSON.stringify(profile),200),profile);
});
test("原生窗口配置和权限边界，未赋予外部打开、执行、写文件权限", () => {
  const read = p => JSON.parse(readFileSync(new URL("../src-tauri/"+p,import.meta.url),"utf8"));
  const [win] = read("tauri.conf.json").app.windows;
  assert.ok(win.transparent && !win.decorations && !win.shadow && !win.focus && !win.resizable);
  const cap = read("capabilities/default.json");
  assert.deepEqual(cap.windows,["main"]);
  assert.deepEqual(cap.permissions, ["core:default","core:window:allow-start-dragging",
    "core:window:allow-close","core:window:allow-set-always-on-top"]);
});
