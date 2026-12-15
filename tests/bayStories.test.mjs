import { test } from "node:test";
import assert from "node:assert/strict";
import { storyFor, asksForStory } from "../src/pet/bayStories.ts";
import { responsePose, settlingPose } from "../src/pet/listeningMotion.ts";
import { createPerformance } from "../src/pet/choreography.ts";
import { createPlayClock } from "../src/pet/interaction.ts";

test("团团只在收到明确邀请时讲自己的事，不抢走用户的表达",()=>{
  for (const t of ["你今天怎么样？","团团，给我讲个小故事吧","讲一个故事","你还好吗？","说说你的事","你今天过得怎么样呀"])
    assert.ok(asksForStory(t),t);
  for (const t of ["今天被催着返工，你今天怎么样？","讲个故事，我想哭","你今天怎么样，我不想活了","不想听你讲个故事","我好累","给我打打气"])
    assert.equal(asksForStory(t),false,t);
});
test("五个游戏场景各有两个不同结局，均能回到倾听",()=>{
  const openers=new Set(), replies=new Set();
  for (const [moment,keyword] of [["shell","海螺"],["meal","鱼粮"],["pet","暖"],["circle","心"],["bubbles","泡泡"]]) {
    const {opener,endings}=storyFor(moment);
    openers.add(opener);
    assert.ok(opener.includes(keyword));
    assert.equal(endings.length,2);
    assert.notEqual(endings[0].choice,endings[1].choice);
    for(const {action,words} of endings) {
      replies.add(words);
      assert.ok(responsePose(action,650));
      assert.equal(responsePose(action,5300),"attentive");
    }
  }
  assert.equal(openers.size,5);
  assert.equal(replies.size,10);
  assert.equal(responsePose("tell",600),"puzzled");
  assert.equal(responsePose("tell",3100),"shy");
});
test("只听会重新点头，结束后的安静时间按前台时钟计算",()=>{
  const track=createPerformance();
  for (let i=0;i<2;i++) {
    track.step(responsePose("listen",200),250);
    const before=track.step(responsePose("listen",360),90).pose.lift;
    const dip=track.step(responsePose("listen",780),390).pose.lift;
    assert.ok(dip<before-12);
    assert.equal(responsePose("listen",700,true),"attentive");
    track.step(responsePose("listen",2000),1000);
  }
  let ms=0;
  const clock=createPlayClock(()=>ms);
  ms+=22500;
  assert.equal(settlingPose(clock.now()),"still");
  clock.freeze(true);
  ms+=100000;
  clock.freeze(false);
  assert.equal(settlingPose(clock.now()),"still");
  ms+=1500;
  assert.equal(settlingPose(clock.now()),undefined);
});
