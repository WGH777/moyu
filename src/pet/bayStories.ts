// The only cue from the rest of the pet is a recent game action. No dialogue,
// timestamps, scores or user details enter these little first-person stories.
import type { Action } from "./listening.ts";
type Ending = { choice:string; words:string; action:Extract<Action,"comfort"|"boost"|"celebrate"|"listen"> };
type Story = { opener:string; endings:readonly [Ending,Ending] };
const tales = {
  shell:{
    opener:"今天我捡到一枚小海螺，里面有很轻很轻的「呼——」。我听了半天，还是没猜出是谁。",
    endings:[
      { choice:"是海在打呼", words:"嘘，那我把海螺放回枕头边。海忙着涨潮退潮，难得睡个午觉。", action:"comfort" },
      { choice:"是你在吹气", words:"……我试着憋了一口气。真的没声了！这事咱俩知道就好。", action:"celebrate" },
    ],
  },
  meal:{
    opener:"刚才那颗鱼粮，有一小粒粘在我鼻尖上。我追着它游了好几圈，你猜最后谁吃到了？",
    endings:[
      { choice:"当然是你", words:"猜对啦！打了个喷嚏，它刚好落进嘴里。我把这招叫作原地外卖。", action:"celebrate" },
      { choice:"路过的小虾", words:"对呀。它还帮我把鼻尖擦干净了。下回吃饭我想给它留个座。", action:"comfort" },
    ],
  },
  pet:{
    opener:"你刚才摸过的地方还暖乎乎的。我想把这点暖意收起来，藏在哪儿好呢？",
    endings:[
      { choice:"藏进铃铛", words:"好。叮的一声放进去，再叮一声就还给你。叮——这次轮到你被摸摸了。", action:"comfort" },
      { choice:"分我一半", words:"我从中间轻轻掰开了。咦，怎么两边都还是一整份呀。", action:"celebrate" },
    ],
  },
  circle:{
    opener:"我刚游完那颗心，回头一看，水纹已经散了。我有点舍不得。你觉得它去哪儿了？",
    endings:[
      { choice:"游进我心里", words:"原来它靠岸了。那我可以放心把尾巴放下来啦。", action:"comfort" },
      { choice:"变成了浪花", words:"那浪花往前跑的时候，会不会挠到沙滩的脚心？我想跟去看看！", action:"celebrate" },
    ],
  },
  bubbles:{
    opener:"刚刚那五颗泡泡破掉时，有一颗响得特别像「咚」。我要给它安排一个乐队职位。",
    endings:[
      { choice:"当鼓手", words:"好！它负责咚，我负责咕。咚咕咚咕……糟糕，我把自己唱饿了。", action:"celebrate" },
      { choice:"负责喊下班", words:"好，咚一声，乐队全员收工。今天第一场演出只用了一秒，我很满意。", action:"boost" },
    ],
  },
} satisfies Record<string,Story>;

export type Moment = keyof typeof tales;
export const storyFor = (moment:Moment):Story => tales[moment];

// Only the whole request can start a story. A mixed message stays with the listener.
export function asksForStory(text:string) {
  return /^(?:团团)?(?:你(?:今天)?(?:怎么样|过得怎么样|过得好吗|还好吗|开心吗|在干嘛)|(?:给我)?讲(?:一)?个(?:小)?故事|说说你(?:的事)?|我想听你的故事)(?:呀|啊|呢|吧|吗)?$/.test(
    text.normalize("NFKC").replace(/[\s，,。!？?~～]/g,""));
}
