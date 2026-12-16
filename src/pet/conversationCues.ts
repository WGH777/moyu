import type { Mode } from "./listening.ts";

// An invitation to hug doesn't tell us whether someone is happy, hurt or just
// saying hello. Keep the requested gesture independent from the guessed mood.
const quiet = /想静静|想安静|安静陪|静静陪|安静一会|别说话|先不聊|别说了|不用(?:说话|回(?:复|答|我|了|$))|别出声/;
const declineQuiet = /(?:不想|不要|不需要|不用|别再)(?:你|一个人)?(?:静静|安静)/;
const keepHolding = /(?:先别|不要|别|不用|不想你)(?:再|你)?(?:松开|放开)|再抱(?:一会|一阵|一下)/;
const release = /松开|放开我|(?:不要|不想|不用|不需要|别|不)(?:再|要|你|被|给我|人|有人|让你)?(?:来|给我)?(?:一?个)?(?:拥)?抱/;
const request = /(?:想|来|要|给我|能不能|可以|让我|求|需要|有人|想被|你|先|再|个|给|想要)(?:个|你|一个|人)?抱(?:一抱|一下|抱|住我|我)|抱抱我|抱我一下|给我(?:一?个)?拥抱|想要?个?拥抱|^(?:团团)?抱(?:抱|一抱|一下|住我|我)(?:吧|我|呀|嘛|好不好|可以吗|好吗|一下|啦)?$|🫂/u;
const hear = /别(?:再|给我|给|一直)?(?:建议|讲道理|劝|安慰|分析|说教|问|追问|打气)|不(?:想听|需要|要|用)(?:你|给我|再|来)?(?:建议|大道理|安慰|鼓励|问|追问|给建议|打气|讲道理)|只(?:是)?想(?:说|吐槽|有人听)|只听|听着就好|听我(?:说|讲)/;
const joke = /陪我吐槽|一起吐槽|帮我吐槽|逗我|来个笑话/;
const cheer = /鼓励(?:一下|下)?我|给我(?:加油|打打?气|点?鼓励)|帮我打打?气|夸夸我|给点信心/;
const noJoke = /(?:别|不要|不想|不用|不需要)(?:再|听)?(?:你|陪我|给我)?(?:开玩笑|搞笑|讲笑话|吐槽|逗)|我是认真的/;

export function readCues(text:string, selected:Mode) {
  let mode=selected;
  let contact:"hold"|"release"|undefined;
  let silence=false, requestedJoke=false, comfort=false, preference=false;
  for (const part of text.split(/(?:[,.!?;。；、~]|但是|不过|可是|而是|改成)/)) {
    if (!part) continue;
    if (declineQuiet.test(part)) silence=false;
    else if (quiet.test(part)) silence=true;
    if (keepHolding.test(part)) contact="hold";
    else if (release.test(part)) contact="release";
    else if (request.test(part)) contact="hold";

    let next:Mode|undefined;
    if (hear.test(part) && !/(?:不[用要]|别)只听/.test(part)) next="hear";
    else if (noJoke.test(part)) next=mode==="joke" ? "auto" : mode;
    else if (/安慰(?:一下|下)?我|别鼓励/.test(part)) { next="auto"; comfort=true; }
    else if (joke.test(part)) next="joke";
    else if (cheer.test(part)) next="cheer";
    if (next) {
      preference=true;
      requestedJoke=next==="joke";
      mode=next;
    }
  }
  return { mode, contact, silence, requestedJoke, comfort, preference };
}
