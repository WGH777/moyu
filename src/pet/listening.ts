// Only labels and a response variant survive between turns. Keep free text out
// of the return value, the pet profile, diagnostics and persistence.
import { readCues } from "./conversationCues.ts";
import { chooseWords } from "./listeningWords.ts";

export const feelings = {
  unsure:"说不清", tired:"疲惫", hurt:"委屈", annoyed:"生气", worried:"紧张",
  down:"难过", lonely:"孤单", glad:"开心", lighter:"轻松些",
} as const;
export const modes = { auto:"随心", hear:"只听", cheer:"打气", joke:"吐槽" } as const;
export type Feeling = keyof typeof feelings;
export type Mode = keyof typeof modes;
export type Action = "listen" | "comfort" | "celebrate" | "boost" | "grumble" | "hush" | "safety" | "tell";
export type PerformanceCue = Action | "hug";
type Topic = "none" | "setback" | "revision" | "blame" | "late" | "deadline" | "ignored" | "doubt" | "test" | "loss";
export type Thought = {
  feeling:Feeling; topic:Topic; mode:Mode; action:Action;
  variant:number; repeated:boolean; recovering:boolean; gentler:boolean; holding:boolean;
};
export type Answer = { thought:Thought; words:string };
export type Input =
  | {type:"say"; text:string}
  | {type:"correct"; feeling:Feeling}
  | {type:"reframe" | "better" | "still" | "quiet" | "resume" | "safe" | "hug" | "release"};

const contexts: [Topic,RegExp,Feeling][] = [
  ["loss", /去世|过世|离世|病逝|走了再也|失去亲人|永远离开|分手|失恋/, "down"],
  ["blame", /背锅|甩锅|冤枉|被.{0,5}(?:骂|误会|批评|指责)|怪我|抢功|功劳被|又挨骂/, "hurt"],
  ["revision", /改回|又要?改|又让.{0,5}改|改了.{0,6}[次遍版稿轮]|(?:需求|方案|稿子).{0,6}(?:改|变|重做)|返工|来回改|推倒重来/, "annoyed"],
  ["ignored", /没人(?:理|听|在乎|看见|懂)|不回(?:我|消息)|被忽略|被冷落|已读不回/, "lonely"],
  ["doubt", /我.{0,5}(?:没用|好差|太差|很差|废物|不够好|好笨|做不好|不行了)|一无是处|搞砸|拖后腿|又失败/, "down"],
  ["late", /加班|还没下班|熬夜|通宵|忙到|连轴转|忙了一天|连上.{0,5}天/, "tired"],
  ["deadline", /赶工|来不及|做不完|赶不完|被催|截止|交不出|死线|deadline|ddl/i, "worried"],
  ["setback", /(?:面试|考试|答辩|试用期|复试|笔试).{0,5}(?:没(?:有)?(?:通?过|考好|上)|失败|没成|被刷|落榜)|被拒了|没(?:有)?拿到.{0,3}offer/i, "down"],
  ["test", /面试|考试|答辩|汇报|演讲|述职/, "worried"],
];
const moods: [Feeling,RegExp][] = [
  ["lighter", /好(?:点|些|多|一些|一点|多些)了|没那么(?:难受|累|烦|紧张|难过)了?|(?:不|没)(?:再)?(?:难受|累|生气|难过|紧张|担心|害怕|焦虑)了|轻松(?:多|些|一点)?了|松了?口气|缓过来|舒服多了/],
  ["down", /不(?:太|怎么|是很|是特别|大|是那么)?(?:开心|快乐|高兴)|开心不起来|高兴不起来|难受|难过|伤心|想哭|失望|心碎|低落|沮丧|崩溃|绝望|很丧|心情(?:不太?好|不怎么样|很差|糟|差)|没(?:有)?拿到.{0,3}offer|[😭😢💔]/iu],
  ["hurt", /委屈|不公平|不甘心|憋屈|心寒|好冤|受气|🥺/u],
  ["lonely", /孤独|孤单|寂寞|没人陪|只有我一个人|想家|想有人陪/],
  ["worried", /紧张|担心|焦虑|不安|压力|害怕|怕.{0,6}(?:错|不|失败)|慌|心里没底|睡不着|[😰😟]/u],
  ["annoyed", /气死|生气|火大|烦|无语|愤怒|烦躁|好气|气炸|气人|离谱|受够|[😡🤬]/u],
  ["tired", /累|疲惫|困死|好困|好倦|没力气|撑不住|精疲力尽|没电|😮‍💨|🥱/u],
  ["glad", /心情(?:不错|很好|挺好|蛮好|好极了)|(?:面试|考试|答辩|试用期|复试|笔试)(?:终于|成功)?通?过了|开心|快乐|高兴|太好了|好耶|成功了|涨薪|升职|终于.{0,7}(?:完成|搞定|做完|过了|下班)|太棒|好幸福|太爽了|被夸|拿到.{0,5}offer|[🥳😁🎉]/iu],
];
const explicitRisk = /不想(?:再)?活(?!成|得|在这种状态)|活不下去|想(?:要|去)?死|想(?:要)?结束生命|想(?:要)?轻生|自杀|自残|伤害自己|想跳楼|想割腕|不如死了|想从.{0,5}跳下去/;
const noRisk = /(?:不想|不会|没有想过|没想过|没有想|没想|没打算|不打算|不准|不要|不再想|从没想过)(?:再|要|去)?(?:自杀|自残|死|伤害自己|结束生命)|想死你了|想死我了|想死啦你/g;
const negated = /(?:并不|不再|不是|没有|没|不|不用|不必|不需要)(?:那么|这么|怎么|太|很|特别|真的|觉得|再)?(?:生气|委屈|难过|焦虑|累|紧张|伤心|孤独|担心|害怕|失望|高兴起来|烦(?:躁)?|想哭|想吐槽|加班|被骂|背锅)/g;
const stillHurts = /没(?:有)?缓过来|没(?:有)?(?:觉得|感觉)?(?:变)?好(?:点|些|多|一些|一点|转)|还是(?:一样|很?难受|不行)|更难受|一点(?:也|都)?没好|并没有好/;
const unhappy = (v:Feeling) => v !== "glad" && v !== "lighter" && v !== "unsure";
const empty = ():Thought => ({feeling:"unsure",topic:"none",mode:"auto",action:"listen",
  variant:0,repeated:false,recovering:false,gentler:false,holding:false});

function readTone(text:string, prior:Thought|undefined, followRequest:boolean) {
  // The last explicit feeling wins over an earlier event or contrast.
  let gentler=false;
  let feeling:Feeling | undefined, topic:Topic = "none", fallback:Feeling | undefined;
  for (const raw of text.split(/(?:但是|只是|不过|其实|然而|可是|但|[，。！；,;!？?\n])/)) {
    if (/(?:你|他|她).{0,6}(?:开心|难过|快乐|紧张|累|生气|伤心)(?:吗|不|么)$/.test(raw)) continue;
    const clause = raw.replace(/(?:并没有|没有|没|不是|并不|不)不(?:开心|高兴|快乐)/g, "");
    const relief = moods[0][1].test(clause);
    const part = clause.replace(negated, "")
      .replace(/(?:没|没有|并未|没能|未能)(?:成功|完成|搞定|做完|涨薪|升职|被夸)了?/g, "没成功")
      .replace(/(?:真|可真|真是|可太)(?:开心|高兴|快乐).{0,4}(?:又|还要)(?:得|要)?加班/g, "又加班");
    const context = contexts.find(([,test])=>test.test(part));
    if (context && (topic !== "loss" || context[0]==="loss")) {
      topic = context[0]; fallback = context[2];
    }
    if (stillHurts.test(clause)) {
      const last=feeling ?? prior?.feeling;
      feeling=last && unhappy(last) ? last : "down";
      gentler=true;
      continue;
    }
    if (relief) { feeling="lighter"; gentler=false; continue; }
    const found = moods.find(([,test])=>test.test(part));
    if (found) { feeling=found[0]; gentler=false; }
    else if (context) { feeling=undefined; gentler=false; }
  }
  const follow = !!prior && (followRequest || /^(?:还是|仍然|而且|又|然后|他还|她还|他们还|就是|嗯|这件事|是的|对啊|对呀|好吧|真的|那个|除此之外|能不能|陪我|帮我|请|你能)/.test(text));
  if (topic==="none" && follow && !feeling) topic=prior!.topic;
  // Unknown text has its own neutral response. A neutral message days later
  // must not become a diagnosis based on the last conversation.
  const inferred = feeling ?? fallback ?? (follow ? prior!.feeling : "unsure");
  return {feeling:inferred, topic, gentler};
}

export function performanceCue(t:Thought):PerformanceCue {
  return t.holding ? "hug" : t.action;
}

function decide(t:Thought):Action {
  if (t.holding || t.topic==="loss" || t.gentler) return t.mode==="hear" ? "listen" : "comfort";
  if (t.mode==="hear") return "listen";
  if (t.feeling==="glad") return "celebrate";
  if (t.feeling==="lighter") return "comfort";
  if (t.mode==="cheer") return "boost";
  if (t.mode==="joke") return "grumble";
  if (t.feeling==="unsure") return "listen";
  return "comfort";
}

export function listen(prior:Thought|undefined, input:Input, mode:Mode):Answer|undefined {
  const t=empty();
  t.mode=mode;
  const text = input.type==="say" ? input.text.slice(0,500).normalize("NFKC").replace(/[\s\u200b-\u200f\ufeff]/g,"") : "";
  if (input.type==="say" && !text) return;
  if (input.type==="safe") return {thought:t,words:"我在，按你的节奏来。"};
  if (explicitRisk.test(text.replace(noRisk,"")) || prior?.action==="safety") {
    return {thought:{...t,action:"safety",mode:"hear"},
      words:"听起来很难熬。你现在安全吗？如果有马上伤害自己的危险，请立刻联系当地紧急服务，去有人在的安全地方，请信任的人过来陪你。"};
  }
  if (input.type==="resume") return {thought:t,words:"我在，按你的节奏来。"};
  const cues=readCues(text,mode);
  t.holding=input.type==="hug" || cues.contact==="hold";
  if (input.type==="quiet" || cues.silence)
    return {thought:{...t,action:"hush",mode:"auto"}, words:""};
  if (input.type==="release" || (cues.contact==="release" && /^(?:请|可以|先)?(?:松开|放开我|不用抱了|别抱我|不想抱抱)(?:了|吧|啦|我)?[!。~]*$/.test(text))) {
    if (prior) { t.feeling=prior.feeling; t.topic=prior.topic; }
    if (prior?.action==="hush") return {thought:{...t,action:"hush"},words:""};
    return {thought:{...t,mode:mode==="hear"?"hear":"auto"},words:"好，小鱼鳍收回来啦。我就在旁边。"};
  }
  // Accept a kind goodnight or a thank-you without assuming they feel better.
  if (/^(?:团团[,、]?)?(?:谢谢(?:你|啦|了)?|多谢|辛苦你了|谢谢你听我说|谢谢你陪我)(?:团团)?[!。~]*$/.test(text))
    return {thought:{...t,mode:"auto"}, words:"也谢谢你，愿意让我游进今天这一小段。"};
  if (/^(?:团团[,、]?)?(?:晚安|我先睡了|我去睡啦|明天见)(?:啦|呀|团团)?[!。~]*$/.test(text))
    return {thought:{...t,mode:"auto",action:"comfort"}, words:"晚安。我把铃铛捂住，免得翻身的时候吵到你。"};
  t.mode=cues.mode;
  if ((input.type==="reframe" || input.type==="hug") && prior) {
    t.feeling=prior.feeling;
    t.topic=prior.topic;
  } else if (input.type==="correct") {
    t.feeling=input.feeling;
    t.topic="none";
  } else if (input.type==="better") {
    t.feeling="lighter";
  } else if (input.type==="still") {
    t.feeling=prior && unhappy(prior.feeling) ? prior.feeling : "down";
    t.gentler=true;
  } else {
    Object.assign(t,readTone(text,prior,cues.preference || t.holding));
  }
  // A previous joke is not permission to keep teasing through a new disclosure.
  const hardTurn=t.holding || t.gentler || t.topic==="loss" || /想哭|崩溃|绝望|心碎/.test(text);
  const change=t.feeling==="down" || t.feeling==="lonely" || t.feeling==="hurt"
    || t.feeling==="lighter" || input.type==="correct";
  if (t.mode!=="hear" && (hardTurn || (t.mode==="joke" && change && input.type!=="reframe"
      && !cues.requestedJoke))) t.mode="auto";
  t.recovering=!!prior && unhappy(prior.feeling) && (t.feeling==="lighter" || t.feeling==="glad");
  t.action=cues.comfort && t.mode==="auto" && t.feeling==="unsure" ? "comfort" : decide(t);
  t.repeated=!!prior && t.holding===prior.holding && t.gentler===prior.gentler && t.feeling===prior.feeling && prior.topic===t.topic && prior.action===t.action;
  t.variant=t.repeated && prior ? (prior.variant+1)%3 : 0;
  const words=input.type==="correct" ? "嗯，谢谢你告诉我。" + chooseWords(t) : chooseWords(t);
  return {thought:t, words};
}
