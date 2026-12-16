import { test } from "node:test";
import assert from "node:assert/strict";
import { listen, feelings, modes } from "../src/pet/listening.ts";
import { responsePose } from "../src/pet/listeningMotion.ts";
import { createPerformance } from "../src/pet/choreography.ts";
import { fresh, restore } from "../src/pet/life.ts";

const say=(text, mode="auto", before)=>listen(before,{type:"say",text},mode);
test("中文转折、否定和表情符号不会把不开心当成庆祝",()=>{
  for(const [text,feeling] of [
    ["我不开心","down"],["我不太开心","down"],["今天并不累","unsure"],
    ["开始很紧张，不过现在好多了","lighter"],["我不是生气，是委屈","hurt"],
    ["今天不用加班了","unsure"],["你开心吗？","unsure"],["好累，但终于搞定了！","glad"],
    ["明天面试，😰","worried"],["不难过也不生气","unsure"],["😢","down"],
    ["我想不明白这道题","unsure"],["我今天真开心，又要加班","tired"]
  ]) assert.equal(say(text).thought.feeling,feeling,text);
  assert.equal(say("  \n\u200b "),undefined);
});
test("用户的偏好优先，改稿、加班、背锅与被忽略有不同回应",()=>{
  const joke=say("又让我改回第一版，陪我吐槽","cheer");
  assert.equal(joke.thought.action,"grumble");
  assert.match(joke.words,/第一版/);
  const hear=say("今天加班到半夜，请先听我说，别给建议","joke");
  assert.equal(hear.thought.action,"listen");
  assert.doesNotMatch(hear.words,/应该|加油|海星/);
  assert.equal(say("同事甩锅给我，给我打打气").thought.action,"boost");
  assert.equal(say("发消息没人理我").thought.feeling,"lonely");
  assert.equal(say("家人刚刚去世","joke").thought.action,"comfort");
  assert.notEqual(say("不要开玩笑，我很烦","joke").thought.action,"grumble");
  assert.equal(say("我想静静","cheer").thought.action,"hush");
});
test("同次对话能接着上文吐槽，没缓过来就收住，缓过来再回应变化",()=>{
  const first=say("昨晚又加班，累坏了");
  const next=say("陪我吐槽一下","auto",first.thought);
  assert.match(next.words,/海星/);
  assert.equal(next.thought.topic,"late");
  const still=listen(next.thought,{type:"still"},"joke");
  assert.equal(still.thought.action,"comfort");
  assert.equal(still.thought.gentler,true);
  const better=listen(still.thought,{type:"better"},"joke");
  assert.equal(better.thought.recovering,true);
  assert.equal(better.thought.action,"comfort");
  assert.ok(!say("陪我吐槽").words.includes("海星"));
  assert.equal(say("一点也没好","joke",first.thought).thought.gentler,true);
});
test("纠正和换语气不需要重发，重复表达会换一句，静静陪伴不再显示原话或回复",()=>{
  const a=say("好烦");
  const b=say("好烦","auto",a.thought);
  assert.notEqual(a.words,b.words);
  const c=listen(b.thought,{type:"correct",feeling:"tired"},"auto");
  assert.equal(c.thought.feeling,"tired");
  assert.equal(c.thought.topic,"none");
  const d=listen(c.thought,{type:"reframe"},"cheer");
  assert.equal(d.thought.action,"boost");
  const quiet=listen(d.thought,{type:"quiet"},"hear");
  assert.equal(quiet.thought.action,"hush");
  assert.equal(quiet.words,"");
  assert.equal(quiet.thought.feeling,"unsure");
});
test("明确的人身危险表达中止玩笑、打气和安静模式，保留真人支持提示",()=>{
  for (const text of ["不想活了，逗我笑一下","我 想 自 残","我想伤害自己，别说了","想结束生命"]) {
    const answer=say(text,"joke");
    assert.equal(answer.thought.action,"safety");
    assert.match(answer.words,/安全/);
    assert.match(answer.words,/紧急服务/);
    assert.doesNotMatch(answer.words,/摇旗|吐槽|海星|加油/);
    assert.equal(listen(answer.thought,{type:"safe"},"auto").thought.action,"listen");
  }
  for (const text of ["我不会伤害自己","气死我了","我不想死，我只是很累","想死你了","累死了"]) {
    assert.notEqual(say(text).thought.action,"safety");
  }
});
test("不回显、不保留敏感片段，存档白名单拒绝对话字段",()=>{
  const token="别写进记录-579504";
  const result=say("<img src=x>"+token+"今天很累");
  assert.ok(!JSON.stringify(result).includes(token));
  assert.deepEqual(restore(JSON.stringify({draft:token,answer:result,mood:"tired"}),100),fresh());
  assert.deepEqual(say("累".repeat(500)+"好开心"),say("累".repeat(500)));
});
test("所有可选心情与回应方式都产生有效的动作和文案，安静与危险时不做夸张表情",()=>{
  for(const feeling of Object.keys(feelings)) for(const mode of Object.keys(modes)) {
    const result=listen(undefined,{type:"correct",feeling},mode);
    assert.ok(result.words.length>8);
    const track=createPerformance();
    for(const ms of [0,600,2000,4000,5600]) {
      const pose=track.step(responsePose(result.thought.action,ms),120).pose;
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.equal(responsePose("hush",ms),"still");
      assert.equal(responsePose("safety",ms),"attentive");
    }
  }
  assert.equal(responsePose("grumble",550),"grumpy");
  assert.equal(responsePose("grumble",2100),"smug");
  assert.equal(responsePose("comfort",1000),"tender");
  assert.equal(responsePose("comfort",3100),"still");
  assert.equal(responsePose("boost",200,true),responsePose("boost",6000,true));
});
test("上一句的吐槽不会盖过这句的难受，改变主意后能再次主动选择语气",()=>{
  const a=say("老板又要改，陪我吐槽").thought;
  for(const text of ["但我其实挺难过的","我想哭","我很孤单","我今天一点都没好","我没觉得好点了","抱抱我"]) {
    const b=say(text,a.mode,a);
    assert.equal(b.thought.action,"comfort",text);
    assert.equal(b.thought.mode,"auto",text);
  }
  assert.equal(say("我想哭，只听就好",a.mode,a).thought.action,"listen");
  assert.equal(say("别安慰我，听我说",a.mode,a).thought.action,"listen");
  assert.equal(listen(a,{type:"correct",feeling:"hurt"},a.mode).thought.action,"comfort");
  const slow=say("我还是难受",a.mode,a).thought;
  assert.equal(listen(slow,{type:"reframe"},"cheer").thought.action,"boost");
  assert.equal(say("你听我说，还是很难受","joke",a).thought.action,"listen");
  assert.equal(say("其实没有不开心").thought.feeling,"unsure");
  assert.equal(say("我不是很开心").thought.action,"comfort");
  assert.equal(say("我不快乐").thought.feeling,"down");
  assert.equal(say("我不是生气，我只是难过").thought.feeling,"down");
});
test("危险提示不被换语气或静默输入覆盖，排除常见的否定与比喻",()=>{
  const prior=say("我想伤害自己").thought;
  for(const type of ["reframe","resume","quiet","better","still"])
    assert.equal(listen(prior,{type},"cheer").thought.action,"safety");
  for(const text of ["我不想活成这样","我不想伤害自己","我没想过自残"])
    assert.notEqual(say(text).thought.action,"safety");
});
test("文字表示好些了能接住上文，仅仅道谢不会被当作已经好转",()=>{
  const low=say("我真的很难过").thought;
  assert.equal(say("我好些了","auto",low).thought.recovering,true);
  assert.equal(say("没好些","auto",low).thought.gentler,true);
  const thanks=say("谢谢你陪我","joke",low);
  assert.match(thanks.words,/谢谢你/);
  assert.equal(thanks.thought.recovering,false);
  assert.match(say("团团，晚安！").words,/铃铛/);
  assert.equal(say("谢谢，但我还是难受").thought.gentler,true);
  assert.equal(say("晚安，我想伤害自己").thought.action,"safety");
});

test("刚说起挨骂时先接住情绪，没收到邀请就不给建议或逗笑",()=>{
  const first=say("今天又被老板骂了，真烦");
  assert.equal(first.thought.topic,"blame");
  assert.equal(first.thought.action,"comfort");
  assert.match(first.words,/听/);
  assert.doesNotMatch(first.words,/你应该|建议|加油|[？?]|试试|反击/);
  const joke=say("陪我吐槽一下","auto",first.thought);
  assert.equal(joke.thought.action,"grumble");
  assert.match(joke.words,/鱼鳍/);
});
