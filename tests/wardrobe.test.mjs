import { test } from "node:test";
import assert from "node:assert/strict";
import { effectScope, nextTick } from "vue";
import { care, fresh, storageKey } from "../src/pet/life.ts";
import { useProfile } from "../src/pet/useProfile.ts";
import { tryTurn, turnMs, useFittingMoves } from "../src/pet/wardrobe.ts";
import { swimJoints } from "../src/pet/swimming.ts";

const saved = { ...fresh(), name:"小满", coat:1, theme:2, points:36, meals:9, size:1.12, quiet:true };
function session(t, initial=saved, blocked=false) {
  const previous = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  const db = {
    value:initial ? JSON.stringify(initial) : null,
    writes:[], failRead:blocked, failWrite:false,
    getItem(key) {
      assert.equal(key,storageKey);
      if (this.failRead) throw new Error("storage disabled");
      return this.value;
    },
    setItem(key,value) {
      assert.equal(key,storageKey);
      if (this.failWrite) throw new Error("quota");
      this.writes.push(JSON.parse(value));
      this.value=value;
    },
  };
  Object.defineProperty(globalThis,"localStorage",{value:db,configurable:true});
  const scope = effectScope();
  const open = () => scope.run(useProfile);
  t.after(() => {
    scope.stop();
    if (previous) Object.defineProperty(globalThis,"localStorage",previous);
    else delete globalThis.localStorage;
  });
  return { ...open(), db, open };
}

test("打开试衣间、原样确认、越界编号和没有记录的撤销均不写入", async t => {
  const { db, profile, previousCoat, wearCoat } = session(t);
  for (const value of [1,-1,3,1.5,NaN,"2","undo"]) assert.equal(wearCoat(value),"same");
  await nextTick();
  assert.deepEqual(db.writes,[]);
  assert.deepEqual({...profile},saved);
  assert.equal(previousCoat.value,undefined);
});

test("旧存档外观损坏只退回金橘，换上后写一次，重开不保留撤销历史", async t => {
  const { db, profile, wearCoat, previousCoat, open } = session(t,{...saved,coat:55});
  assert.deepEqual({...profile},{...saved,coat:0});
  assert.equal(wearCoat(2),"changed");
  assert.equal(previousCoat.value,0);
  await nextTick();
  assert.deepEqual(db.writes,[{...saved,coat:2}]);
  const restart = open();
  assert.equal(restart.profile.coat,2);
  assert.equal(restart.wearCoat("undo"),"same");
  assert.equal(db.writes.length,1);
});

test("撤销只换回上一步的鱼色，保留后来喂食和改名的进度", async t => {
  const { db, profile, wearCoat, previousCoat } = session(t);
  assert.equal(wearCoat(2),"changed");
  assert.equal(wearCoat(0),"changed");
  assert.equal(previousCoat.value,2);
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,0]);
  care(profile,"meal",80000);
  profile.name="小夏";
  await nextTick();
  const cared={...profile};
  assert.equal(cared.meals,saved.meals+1);
  assert.equal(wearCoat("undo"),"changed");
  assert.equal(wearCoat("undo"),"same");
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,0,0,2]);
  assert.deepEqual(db.writes.at(-1),{...cared,coat:2});
  assert.deepEqual({...profile},db.writes.at(-1));
});

test("同一轮修改设置后换色不掉设置也不重复写入", async t => {
  const { db, profile, wearCoat } = session(t,null);
  profile.size=.8;
  assert.equal(wearCoat(1),"changed");
  await nextTick();
  assert.deepEqual(db.writes,[{...fresh(),size:.8,coat:1}]);
});

test("换色、还原或撤销写入失败保留原色和撤销机会，喂食不会夹带失败的换色", async t => {
  const { db, profile, wearCoat, stored, previousCoat } = session(t);
  assert.equal(wearCoat(2),"changed");
  await nextTick();
  db.failWrite=true;
  for (const action of [0,1,"undo"]) {
    assert.equal(wearCoat(action),"blocked");
    assert.equal(profile.coat,2);
    assert.equal(previousCoat.value,1);
    assert.equal(stored.value,false);
  }
  db.failWrite=false;
  care(profile,"meal",80000);
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,2]);
  assert.equal(stored.value,true);
  assert.equal(wearCoat("undo"),"changed");
  await nextTick();
  assert.equal(previousCoat.value,undefined);
  assert.equal(db.writes.at(-1).coat,1);
});

test("无法读取存档时不盲写，读权限恢复后仍保护已有的成长", async t => {
  const { db, stored, wearCoat, profile } = session(t,saved,true);
  assert.equal(stored.value,false);
  assert.equal(wearCoat(1),"blocked");
  db.failRead=false;
  assert.equal(wearCoat(2),"stale");
  care(profile,"pet",10000);
  await nextTick();
  assert.deepEqual(db.writes,[]);
  assert.equal(db.value,JSON.stringify(saved));
});

test("另一窗口更新或清除存档后，旧窗口不能用撤销和后续互动覆盖它", async t => {
  const { db, open, wearCoat, previousCoat, profile } = session(t);
  assert.equal(wearCoat(0),"changed");
  await nextTick();
  const other=open();
  other.profile.name="小秋";
  assert.equal(other.wearCoat(2),"changed");
  await nextTick();
  assert.equal(wearCoat("undo"),"stale");
  assert.equal(previousCoat.value,1);
  care(profile,"meal",70000);
  await nextTick();
  assert.deepEqual(JSON.parse(db.value),{...saved,name:"小秋",coat:2});
  db.value=null;
  assert.equal(other.wearCoat("undo"),"stale");
  assert.equal(db.value,null);
});

test("试穿转身先看再转，停留时挥鳍，三个采样率都平滑归位", () => {
  assert.ok(tryTurn(200).gazeX>0);
  assert.equal(tryTurn(200).turn,0);
  assert.equal(tryTurn(1480).turn,1);
  assert.ok(tryTurn(1480).wave>.9);
  for (const hz of [30,60,144]) {
    let prev=0;
    for (let i=0;i<=Math.ceil(turnMs*hz/1000);i++) {
      const pose=tryTurn(1000*i/hz);
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.ok(pose.turn>=0 && pose.turn<=1);
      assert.ok(Math.abs(pose.turn-prev)<.06);
      assert.ok(Math.abs(pose.gazeX)<=1 && Math.abs(pose.gazeY)<=1);
      prev=pose.turn;
    }
    assert.equal(prev,0);
  }
  for (const ms of [0,turnMs,60000]) {
    const bones={left:0,right:0,dorsal:0,tail:0,roll:0};
    swimJoints(bones,tryTurn(ms));
    assert.ok(Object.values(bones).every(v=>Math.abs(v)<1e-8));
  }
});

test("试穿中按第二次转身或叠加表情，尾鳍仍沿原轨迹收回", () => {
  const motion=useFittingMoves();
  motion.play("turn");
  assert.deepEqual(motion.step(950),tryTurn(950));
  motion.play("wink");
  motion.play("turn");
  assert.deepEqual(motion.step(600),tryTurn(1550));
  assert.equal(motion.face.value,"wink");
  motion.play("kiss");
  assert.deepEqual(motion.step(1200),tryTurn(2750));
  assert.equal(motion.step(450),undefined);
  assert.equal(motion.turning.value,false);
  assert.equal(motion.face.value,"kiss");
  motion.step(300);
  assert.equal(motion.face.value,"normal");
});

test("试穿失焦或长时间断帧不补演，下一次从起点开始", () => {
  const motion=useFittingMoves();
  for (const interrupted of [false,true]) {
    motion.play("turn");
    motion.play("wink");
    assert.deepEqual(motion.step(290),tryTurn(290));
    if (interrupted) motion.stop();
    assert.equal(motion.step(interrupted ? 16 : 90000),undefined);
    assert.equal(motion.turning.value,false);
    assert.equal(motion.face.value,"normal");
  }
});
