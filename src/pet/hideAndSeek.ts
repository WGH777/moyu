import type { SwimExpression } from "./curiosity.ts";
import { limits, swimDepth, type Point, type SwimPose, type Water } from "./swimming.ts";

type Frame = Point & SwimPose & { size:number };
type Side = -1 | 1;
type Ending = "found" | "called" | "timeout";
export type SeekCue = {
  phase:"leaving" | "hidden" | "peek" | "retreat" | Ending | "done";
  shore:Side;
  clueY?:number;
  seconds:number;
};

export const seekSeconds = 12;
const limitMs = seekSeconds*1000;
const returnMs = 1450;
const mix = (a:number,b:number,f:number) => a+(b-a)*f;
function ease(t:number, start:number, end:number) {
  const u = Math.min(1,Math.max(0,(t-start)/(end-start)));
  return u*u*(3-2*u);
}
const turnTo = (side:number) => side > 0 ? 1 : 0;
const opposite = (side:Side):Side => side === 1 ? -1 : 1;

// Drive the whole trip from the fish's foreground clock. Switch shores only
// with even the trailing fin beyond the clip, never by flipping the artwork.
export function createHideAndSeek(w:Water, home:Point, start:Frame, exit:Side) {
  let elapsed = 0;
  // Round only when sampling. Fractional frame periods must not leave one
  // screen at 1 s while another is already swimming home at the same time.
  const ageMs = () => Math.round(elapsed*1000)/1000;
  let back:{ at:number; from:Frame; why:Ending } | undefined;
  let initial = { ...start };

  function play(t:number) {
    const depth = swimDepth(w);
    const span = w.fish * depth;
    const edge = limits(w,depth);
    const out = w.width/2 + span*.8 + 12;
    const pose = { ...initial, beat:initial.beat+t*.008 };
    const seconds = Math.ceil((limitMs-t)/1000);
    let face:SwimExpression = "normal";
    const cue:SeekCue = { phase:"leaving", shore:exit, seconds };
    if (t < 1900) {
      const glide = ease(t,300,1900);
      const kick = Math.sin(Math.PI*glide);
      const look = ease(t,0,530);
      pose.x = mix(initial.x,exit*out,glide);
      pose.y = mix(initial.y,-edge.up*.38,glide) - Math.min(span*.12,edge.up*.25)*kick;
      pose.size = mix(initial.size,depth,ease(t,0,1280));
      pose.turn = mix(initial.turn,turnTo(exit),look);
      pose.drive = mix(initial.drive,.32,look)+.65*kick;
      pose.pitch = mix(initial.pitch,0,look)+8*kick;
      pose.gazeX = mix(initial.gazeX,exit,look);
      pose.gazeY = mix(initial.gazeY,-.22,look);
      pose.brake *= 1-look;
      pose.bank = mix(initial.bank,0,look)+exit*.5*kick;
      pose.wave = mix(initial.wave,0,look)+Math.sin(look*Math.PI);
      if (t > 230 && t < 720) face = "wink";
      return {pose, cue, face};
    }

    const second = t >= 6850;
    const shore = second ? exit : opposite(exit);
    const local = t - (second ? 6850 : 1900);
    const peek = ease(local,600,1570);
    const retreat = second ? 0 : ease(local,4110,4890);
    const visible = peek-retreat;
    const nod = Math.sin(local*.004)*visible;
    const kick = Math.sin(Math.PI*visible);
    cue.shore = shore;
    cue.phase = local < 1170 ? "hidden" : retreat > .16 ? "retreat" : "peek";
    if (cue.phase === "peek") {
      face = local < 1790 ? "puzzled" : local > 2280 && local < 2710 ? "wink" : "shy";
    }
    pose.x = shore * mix(out,w.width/2-span*(.15+.028*nod),visible);
    cue.clueY = (second ? edge.down : -edge.up)*.43;
    pose.y = cue.clueY + Math.min(9,edge.up*.18,edge.down*.18)*nod;
    pose.size = depth;
    pose.drive = .21+.68*kick;
    pose.turn = turnTo(-shore);
    pose.pitch = 5*nod;
    pose.gazeX = -shore*(.72+nod*.16);
    pose.gazeY = (second ? -.42 : .35) + .2*nod;
    pose.brake = .72*Math.sin(Math.PI*ease(local,1210,1950));
    pose.bank = shore*kick*.39;
    pose.wave = Math.sin(Math.PI*ease(local,1880,3150)) * (.6+.4*Math.cos(local*.014));
    return {pose, cue, face};
  }

  function finish(why:Ending) {
    if (back) return;
    const at = why === "timeout" ? limitMs : ageMs();
    const {pose,cue} = play(at);
    if (why === "found" && cue.phase !== "peek") return;
    back = { at, from:pose, why };
  }
  function step(ms:number) {
    elapsed += Math.max(0,ms);
    const age = ageMs();
    if (!back && age >= limitMs) finish("timeout");
    if (!back) return play(age);

    const {at,from,why} = back;
    const t = Math.round((age-at)*1000)/1000;
    const amount = ease(t,0,returnMs);
    const push = Math.sin(Math.PI*amount);
    const side = Math.sign(home.x-from.x);
    const turn = mix(from.turn,turnTo(side),ease(t,0,420));
    const cue:SeekCue = {phase:t >= returnMs ? "done" : why, shore:exit, seconds:0};
    const face:SwimExpression = why === "found" ? "wow" : "wink";
    const pose:Frame = {
      x:mix(from.x,home.x,amount), y:mix(from.y,home.y,amount)-Math.min(w.height*.06,32)*push,
      size:mix(from.size,1,amount), turn:turn*(1-ease(t,710,returnMs)),
      drive:mix(from.drive,.85,push)*(1-ease(t,800,returnMs)), beat:from.beat+t*.009,
      pitch:from.pitch*(1-amount)+6*push, gazeX:mix(from.gazeX,side,push)*(1-amount),
      gazeY:from.gazeY*(1-amount), wave:from.wave*(1-amount), bank:side*push*.4+from.bank*(1-amount),
      brake:from.brake*(1-amount)+.62*Math.sin(Math.PI*ease(t,790,returnMs)),
    };
    return {pose,cue,face};
  }
  function resize(next:Water, anchor:Point) {
    const scale = (f:Frame) => ({ ...f, x:f.x*next.width/w.width, y:f.y*next.height/w.height });
    initial = scale(initial);
    w = next;
    home = anchor;
    if (back) back.from = play(back.at).pose;
  }
  return {step, finish, resize};
}
