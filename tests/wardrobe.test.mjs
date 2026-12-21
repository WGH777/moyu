import { test } from "node:test";
import assert from "node:assert/strict";
import { effectScope, nextTick } from "vue";
import { care, fresh, storageKey } from "../src/pet/life.ts";
import { original } from "../src/pet/outfit.ts";
import { useProfile } from "../src/pet/useProfile.ts";
import { tryTurn, turnMs, useFittingMoves } from "../src/pet/wardrobe.ts";
import { swimJoints } from "../src/pet/swimming.ts";

const plain = coat => ({...original,coat});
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
  const { db, profile, previousOutfit, wearOutfit } = session(t);
  for (const value of [1,-1,3,1.5,NaN,"2","undo"]) assert.equal(wearOutfit(value==="undo" ? value : plain(value)),"same");
  await nextTick();
  assert.deepEqual(db.writes,[]);
  assert.deepEqual({...profile},saved);
  assert.equal(previousOutfit.value,undefined);
});

test("旧存档外观损坏只退回金橘，换上后写一次，重开不保留撤销历史", async t => {
  const { db, profile, wearOutfit, previousOutfit, open } = session(t,{...saved,coat:55});
  assert.deepEqual({...profile},{...saved,coat:0});
  assert.equal(wearOutfit(plain(2)),"changed");
  assert.equal(previousOutfit.value?.coat,0);
  await nextTick();
  assert.deepEqual(db.writes,[{...saved,coat:2}]);
  const restart = open();
  assert.equal(restart.profile.coat,2);
  assert.equal(restart.wearOutfit("undo"),"same");
  assert.equal(db.writes.length,1);
});

test("撤销只换回上一步的鱼色，保留后来喂食和改名的进度", async t => {
  const { db, profile, wearOutfit, previousOutfit } = session(t);
  assert.equal(wearOutfit(plain(2)),"changed");
  assert.equal(wearOutfit(plain(0)),"changed");
  assert.equal(previousOutfit.value?.coat,2);
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,0]);
  care(profile,"meal",80000);
  profile.name="小夏";
  await nextTick();
  const cared={...profile};
  assert.equal(cared.meals,saved.meals+1);
  assert.equal(wearOutfit("undo"),"changed");
  assert.equal(wearOutfit("undo"),"same");
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,0,0,2]);
  assert.deepEqual(db.writes.at(-1),{...cared,coat:2});
  assert.deepEqual({...profile},db.writes.at(-1));
});

test("同一轮修改设置后换色不掉设置也不重复写入", async t => {
  const { db, profile, wearOutfit } = session(t,null);
  profile.size=.8;
  assert.equal(wearOutfit(plain(1)),"changed");
  await nextTick();
  assert.deepEqual(db.writes,[{...fresh(),size:.8,coat:1}]);
});

test("换色、还原或撤销写入失败保留原色和撤销机会，喂食不会夹带失败的换色", async t => {
  const { db, profile, wearOutfit, stored, previousOutfit } = session(t);
  assert.equal(wearOutfit(plain(2)),"changed");
  await nextTick();
  db.failWrite=true;
  for (const action of [0,1,"undo"]) {
    assert.equal(wearOutfit(action==="undo" ? action : plain(action)),"blocked");
    assert.equal(profile.coat,2);
    assert.equal(previousOutfit.value?.coat,1);
    assert.equal(stored.value,false);
  }
  db.failWrite=false;
  care(profile,"meal",80000);
  await nextTick();
  assert.deepEqual(db.writes.map(x=>x.coat),[2,2]);
  assert.equal(stored.value,true);
  assert.equal(wearOutfit("undo"),"changed");
  await nextTick();
  assert.equal(previousOutfit.value,undefined);
  assert.equal(db.writes.at(-1).coat,1);
});

test("无法读取存档时不盲写，读权限恢复后仍保护已有的成长", async t => {
  const { db, stored, wearOutfit, profile } = session(t,saved,true);
  assert.equal(stored.value,false);
  assert.equal(wearOutfit(plain(1)),"blocked");
  db.failRead=false;
  assert.equal(wearOutfit(plain(2)),"stale");
  care(profile,"pet",10000);
  await nextTick();
  assert.deepEqual(db.writes,[]);
  assert.equal(db.value,JSON.stringify(saved));
});

test("另一窗口更新或清除存档后，旧窗口不能用撤销和后续互动覆盖它", async t => {
  const { db, open, wearOutfit, previousOutfit, profile } = session(t);
  assert.equal(wearOutfit(plain(0)),"changed");
  await nextTick();
  const other=open();
  other.profile.name="小秋";
  assert.equal(other.wearOutfit(plain(2)),"changed");
  await nextTick();
  assert.equal(wearOutfit("undo"),"stale");
  assert.equal(previousOutfit.value?.coat,1);
  care(profile,"meal",70000);
  await nextTick();
  assert.deepEqual(JSON.parse(db.value),{...saved,name:"小秋",coat:2});
  db.value=null;
  assert.equal(other.wearOutfit("undo"),"stale");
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

const summer={coat:2,tail:1,pattern:3,charm:2};
const snow={coat:1,tail:3,pattern:2,charm:1};
test("整套装扮一次写入，之后修改试穿对象不会影响存档，重开不保留撤销", async t => {
  const { db, open, outfit, wearOutfit }=session(t);
  const trial={...summer,source:"never-save"};
  assert.equal(wearOutfit(trial),"changed");
  trial.charm=1;
  assert.equal(wearOutfit(summer),"same");
  await nextTick();
  assert.deepEqual(db.writes,[{...saved,coat:2,decor:{tail:1,pattern:3,charm:2}}]);
  assert.deepEqual(outfit.value,summer);
  const next=open();
  assert.deepEqual(next.outfit.value,summer);
  assert.equal(next.wearOutfit("undo"),"same");
});

test("只变化花纹也可撤销，撤销不会收回喂食、海湾和昵称变更", async t => {
  const { profile, db, outfit, previousOutfit, wearOutfit }=session(t);
  assert.equal(wearOutfit(snow),"changed");
  assert.equal(wearOutfit({...snow,pattern:1}),"changed");
  assert.deepEqual(previousOutfit.value,snow);
  care(profile,"meal",90000);
  profile.name="小浪";
  profile.theme=1;
  await nextTick();
  assert.equal(wearOutfit("undo"),"changed");
  await nextTick();
  assert.deepEqual(outfit.value,snow);
  assert.deepEqual(db.writes.at(-1),{...profile,name:"小浪",meals:10,theme:1,decor:{tail:3,pattern:2,charm:1}});
  assert.equal(wearOutfit("undo"),"same");
});

test("恢复原画移除全部装饰字段，撤销还原可完整找回四项", async t => {
  const { db, outfit, wearOutfit }=session(t);
  assert.equal(wearOutfit(summer),"changed");
  assert.equal(wearOutfit(original),"changed");
  await nextTick();
  assert.deepEqual(db.writes.at(-1),{...saved,coat:0});
  assert.equal(wearOutfit("undo"),"changed");
  await nextTick();
  assert.deepEqual(outfit.value,summer);
  assert.deepEqual(db.writes[0],db.writes[2]);
  assert.equal(db.writes.length,3);
});

test("非法选项、存储受限和旧窗口冲突都不会部分写入装扮或污染成长",async t=>{
  const { db, outfit, previousOutfit, wearOutfit, profile, open }=session(t);
  assert.equal(wearOutfit(snow),"changed");
  await nextTick();
  assert.equal(wearOutfit({...summer,pattern:99}),"same");
  db.failWrite=true;
  for(const action of [summer,original,"undo"]) assert.equal(wearOutfit(action),"blocked");
  assert.deepEqual(outfit.value,snow);
  assert.deepEqual(previousOutfit.value,plain(1));
  db.failWrite=false;
  care(profile,"pet",20000);
  await nextTick();
  assert.deepEqual(db.writes.at(-1).decor,{tail:3,pattern:2,charm:1});
  const other=open();
  assert.equal(other.wearOutfit(summer),"changed");
  assert.equal(wearOutfit("undo"),"stale");
  assert.equal(wearOutfit(original),"stale");
  await nextTick();
  assert.deepEqual(outfit.value,snow);
  assert.deepEqual(open().outfit.value,summer);
  assert.equal(db.writes.length,3);
});
