import type { Feeling, Thought } from "./listening.ts";

type Line = { hear:string; comfort:string; joke:string; cheer:string };
// The joke is always at the situation's expense. Never repeat the user's
// words, name a person or claim knowledge of what happened elsewhere.
const scenes: Record<Exclude<Thought["topic"],"none">,Line> = {
  revision:{
    hear:"原来是又要改一轮。嗯，我在听。",
    comfort:"改了又改，最磨人的是不知道哪次才算数。你花的心思，我听见了。",
    joke:"我宣布，第一版荣获本届「绕了地球一圈还是你」大奖。",
    cheer:"来回改稿挺消耗人的。每一版里都有你做过的判断，这份功夫还在你身上。",
  },
  blame:{
    hear:"讲到这儿，好像有话一直没来得及说。这里可以慢慢讲。",
    comfort:"如果还没来得及解释就被下了结论，心里会很堵吧。你那一边的故事，我想听。",
    joke:"今天海湾暂停接收飞来的锅。团团只有鱼鳍，签不了收。",
    cheer:"一句指责装不下你做过的所有事。你有权把自己的经过说清楚，也可以先歇歇。",
  },
  late:{
    hear:"忙到这么晚。嗯，我把两片小鱼鳍都竖起来听。",
    comfort:"本来能留给自己的时间，又被工作挤掉了。累了就靠一会儿，今天已经够忙了。",
    joke:"加班这事我替你问过海星了。它说五只手也干不完，凭什么指望你两只。",
    cheer:"撑到现在已经很费劲了。今天做完的那部分，值得你好好给自己记一笔。",
  },
  deadline:{
    hear:"一边要做，一边还有人等。我在听，不催你。",
    comfort:"时间一直在追，脑子也很难歇一会儿吧。在我这儿，你可以慢半拍。",
    joke:"海湾刚发了通知，所有标着「紧急」的事，请先排队领号。",
    cheer:"把眼前最小的那一步认出来就够了。走一小步，我给你摆一次尾巴。",
  },
  ignored:{
    hear:"想说的话落了空。我把别的声音调小一点，听你说。",
    comfort:"想被认真听一听，很正常。话没说完也没关系，我在这儿。",
    joke:"我的回信比气泡还快。啵，已读。啵啵，很在意。",
    cheer:"有没有及时得到回应，决定不了你的话值不值得听。你愿意开口，已经很勇敢。",
  },
  doubt:{
    hear:"我听到你在责怪自己。愿意的话，把发生的那件事讲给我听吧。",
    comfort:"出错的时候，心里那句埋怨自己的话会特别响。先别急着给整个人打分，好吗？",
    joke:"申请撤回对自己的差评。评委团只有一条鱼，它投了反对票。",
    cheer:"你愿意把挫败说出来，已经迈了一步。一次没做好，和下次还能做好，可以同时成立。",
  },
  setback:{
    hear:"等到了一个不太想听见的结果。嗯，我在听。",
    comfort:"准备了那么久，等到这个结果，心里空了一块吧。今天先不用急着复盘。",
    joke:"本鱼申请给「下次一定」四个字放一天假。今天它们不许来烦你。",
    cheer:"结果只有短短几个字。你之前一点点练会的那些东西，还在你手里。",
  },
  test:{
    hear:"这件事好像在你心里占了不少地方。我听着。",
    comfort:"越在乎，心里越容易打鼓。我陪你在岸边待一会儿。",
    joke:"我替你预演了一次，开场白只说了一个「咕」。接下来的发挥就交给你啦。",
    cheer:"紧张也能上场。把第一句话说出来，后面一句一句来，我给你摇小旗。",
  },
  loss:{
    hear:"我在听。你愿意的话，可以说说此刻最想念的那件小事。",
    comfort:"有些告别，真的需要很久。你可以慢慢想念，想说就说，想安静也可以。",
    joke:"",cheer:"",
  },
};
const soft: Record<Feeling,readonly string[]> = {
  unsure:["嗯，我在。你想从哪一小段开始讲？","不用把前因后果都理顺，想到哪儿说到哪儿。","我听着。想停一会儿也可以。"],
  tired:["累到连说话都嫌费劲的时候，发个句号也行。我陪你歇会儿。","今天的力气大概快见底了吧。把肩膀靠下来一小会儿。","歇着也算今天的一件正经事。"],
  hurt:["有些委屈，当时忍住了，过后反而更难受。这里不用忍着。","如果能把那一刻重来一遍，你最想让对方听见哪句话？","你希望被认真对待。这份在意值得被看见。"],
  annoyed:["听着就有点窝火。你可以在这儿把那口气吐出来。","我把鱼鳍叉在腰上了。还有什么让你气不过的？","不用急着消气。等你说完，我们再慢慢往下游。"],
  worried:["心里像挂着一件放不下的事。要不要先说最担心的那一点？","那些「万一」一起冒出来，确实很吵。我在听。","事情还没落定，等着的这段也很累吧。"],
  down:["难过可以在这儿多停一会儿。你不用为了让我放心，急着说自己好了。","我游近一点。现在想哭，还是想再说两句？","说不下去也没关系，咱俩就这样待会儿。"],
  lonely:["想找个人说话，又不知道从哪里开口吗？我先游过来。","今天有没有一个瞬间，你特别想有人坐在旁边？","你想聊大事也好，想说晚饭吃了什么也好，都能说给我听。"],
  glad:["好消息收到！我高兴得连尾巴都藏不住了。最开心的是哪一刻？","这件事值得多开心一会儿。我替你再撒一把小水花！","今天这颗亮闪闪的泡泡，归你啦！"],
  lighter:["松了一点就好。我们慢慢来。","嗯，能喘口气了。咱们就照这个速度游。","这会儿可以什么都不赶。"],
};
const cheer:Record<Feeling,string> = {
  unsure:"我先替你打个气。哪怕今天只往前挪了一小步，也算数。", tired:"能说出「我累了」，也是在照顾自己。今天已经够努力了。",
  hurt:"把心里话讲出来需要勇气。你的感受值得被认真听完。", annoyed:"你知道自己在意什么，也可以选什么时候再开口。",
  worried:"就算心里打鼓，也可以一步一步往前。我给你打个轻一点的拍子。", down:"愿意开口说难过，已经很不容易。今天先对自己温柔一点。",
  lonely:"你刚刚主动搭了一座小桥。愿意伸手的这一步，很了不起。", glad:soft.glad[0], lighter:soft.lighter[0],
};

export function chooseWords(t:Thought) {
  const i=t.variant;
  if (t.holding) {
    if (t.mode==="hear") return "嗯。抱抱，我在听。";
    if (t.feeling==="glad") return "抱住啦！你的开心好像会冒泡，挠得我痒痒的。";
    if (t.feeling==="tired") return "肩膀借你靠。今天剩下的力气，就留给自己吧。";
    if (t.feeling==="hurt") return "小鱼鳍给你搭着。那口忍了很久的气，在这里可以慢慢松下来。";
    return ["来，抱住了。可以什么都不说。","嗯，再贴近一点。小铃铛也安静了。","还在呢。想抱多久都可以。"][i];
  }
  if (t.mode==="hear") {
    if (t.gentler) return "嗯，还是不好受。我在听。";
    if (t.recovering) return "嗯，听见了。我陪你慢慢来。";
    if (t.topic!=="none" && i===0) return scenes[t.topic].hear;
    return ["嗯，我在听。你慢慢说。","听见了，我在这儿。","嗯。说到哪里都可以。"][i];
  }
  if (t.feeling==="unsure" && t.action==="comfort") return "我游近一点，陪你靠一会儿。话没说完也没关系。";
  if (t.gentler) return ["嗯，还不好受。那我就把鱼鳍收好，陪你坐一会儿。",
    "还很难受啊。你不需要给我一个好转的答案。","嗯，我在这儿。你愿意的话，下一句也慢慢说。"][i];
  if (t.recovering && t.feeling==="lighter") return "刚才那股劲儿松了一点呀。咱们就在这儿缓一缓，不急着往前赶。";
  if (t.topic!=="none" && i===0 && t.action!=="celebrate" && t.feeling!=="lighter") {
    const scene=scenes[t.topic];
    if (t.action==="grumble") return scene.joke;
    if (t.action==="boost") return scene.cheer;
    return scene.comfort;
  }
  if (t.action==="listen") return ["嗯，我在听。你慢慢说。","后来呢？我还在这儿。","我听见了。想再说一点，或者停一会儿，都行。"][i];
  if (t.action==="boost") return [cheer[t.feeling],"我会在旁边给你摇旗。累了咱就把旗子铺下来坐一会儿。","不用一口气游到对岸。够得到的下一步，就很好。"][i];
  if (t.action==="grumble") return ["我试着换位思考了一下。换了八个位置，还是觉得这事挺离谱。",
    "我刚吐了个槽，水位都下降了两厘米。","这事要是能做成鱼粮，我建议先看看保质期。"][i];
  return soft[t.feeling][i];
}
