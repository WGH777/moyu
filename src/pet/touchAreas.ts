import type { Part } from "./artwork.ts";
import type { Pose } from "./choreography.ts";

// Original artwork coordinates, after undoing the body, joint and fin bend.
// The collar and the eye line both slope down towards the near cheek.
export const areas = {
  head:   { name:"头顶", tip:"轻轻顺过小花，看我低头眯眼", part:"torso", x:442, y:398, travel:105 },
  cheek:  { name:"脸颊", tip:"摸摸两边的腮红，我会往手心蹭", part:"torso", x:618, y:806, travel:76 },
  belly:  { name:"肚子", tip:"在铃铛旁轻挠，我会笑着缩起来", part:"torso", x:518, y:981, travel:62 },
  dorsal: { name:"背鳍", tip:"顺着背鳍来回摸，看鳍尖跟着摆", part:"dorsal", x:809, y:194, travel:102 },
  tail:   { name:"尾巴", tip:"扫过大尾巴，我会回头看一眼", part:"tail", x:1140, y:658, travel:89 },
  bell:   { name:"铃铛", tip:"轻擦金铃铛，看我低头找亮光", part:"torso", x:332, y:993, travel:58 },
} as const;
export type Area = keyof typeof areas;
export type Contact = { area:Area | "body"; side:1|-1 };
type Response = { area:Area; side:1|-1; age:number };

// A short path near the centre of each painted region, in the same units
// as the live hit test. The guide runs on the rig's existing frame clock.
export function practicePoint(area:Area,ms:number) {
  const {part,x,y,travel}=areas[area];
  return {part,x:x-travel*Math.cos(ms/170),y:y+9*Math.sin(ms/85)};
}

export function contactAt(part:Part["name"],x:number,y:number,mirrored=false):Contact {
  if (part==="tail") return {area:"tail",side:mirrored ? -1 : 1};
  if (part==="dorsal") return {area:"dorsal",side:1};
  if (part==="torso") {
    if (((x-334)/92)**2+((y-998)/99)**2<=1) return {area:"bell",side:1};
    if (y>902 || (x>332 && x<492 && y>823)) return {area:"belly",side:1};
    if (((x-606)/167)**2+((y-810)/88)**2<=1) return {area:"cheek",side:1};
    if (((x-182)/121)**2+((y-696)/94)**2<=1) return {area:"cheek",side:-1};
    if (x<795 && y<425+.19*x) return {area:"head",side:1};
  }
  return {area:"body",side:1};
}

// A moving gill or collar can cross the finger between two samples. Change
// response only after a short, sustained crossing. No new stroke or reward.
export function createContactTrack() {
  let current:Contact|undefined, candidate:Contact|undefined;
  let since=0, crossed=0;
  const matches=(a:Contact|undefined,b:Contact)=>a?.area===b.area && a.side===b.side;
  function clear() { current=candidate=undefined; }
  function accept(next:Contact | undefined,at:number) {
    if (!next) return clear();
    if (!current) {
      current=next;
      since=at;
    } else if (matches(current,next)) candidate=undefined;
    else if (!matches(candidate,next)) {
      candidate=next;
      crossed=at;
    } else if (at-crossed>=48) {
      current=next;
      since=crossed;
      candidate=undefined;
    }
  }
  function sample(now:number):Response | undefined {
    if (!current || current.area==="body") return;
    return {area:current.area,side:current.side,age:Math.max(0,now-since)};
  }
  return {accept,clear,sample};
}

// Targets for the existing damped springs. Gaze leads body motion, and
// lingering on one spot never restarts the first flick or flash.
export function respond(p:Pose, touch:Response, energy:number, turn:number, beat:number) {
  const {area,side,age}=touch;
  const strength=.52+.48*energy;
  const ease=(delay:number,ms:number)=>{
    const t=Math.min(1,Math.max(0,(age-delay)/ms));
    return t*t*(3-2*t);
  };
  const pulse=(delay:number,ms:number)=>Math.sin(Math.PI*Math.min(1,Math.max(0,(age-delay)/ms)));
  const quick=Math.min(1,Math.max(0,(energy-.5)/.45));
  switch (area) {
    case "head": {
      const nod=ease(55,180);
      p.far=p.near=.68*(1-ease(0,150));
      p.roll=-8*nod*strength;
      p.lift=-30*nod*strength+6*beat;
      p.squash=-.046*nod*strength;
      p.width=35; p.bend=14; p.gape=22*quick;
      p.blush=.48; p.curl=.24*nod;
      break;
    }
    case "cheek": {
      const nest=ease(45,205)*(.82+.18*Math.sin((age-110)*.009));
      const peek=.73*pulse(415,670);
      p.glance=side*12;
      p.near=.95*(1-ease(side===1?0:110,190))+(side===1?0:peek);
      p.far=.95*(1-ease(side===1?110:0,190))+(side===1?peek:0);
      p.shift=side*48*nest*strength;
      p.roll=side*8*nest;
      p.lift=11+7*beat;
      p.blush=.98; p.curl=.42*nest;
      p.width=38; p.bend=26; p.gape=37*quick;
      break;
    }
    case "belly": {
      const laugh=Math.sin(age*.015);
      p.arch=-1; p.blush=.9;
      p.width=54; p.gape=49+38*energy+22*laugh; p.bend=27;
      p.lift=24+17*laugh*strength; p.roll=6*laugh*strength;
      p.squash=-(.045+.024*laugh)*strength;
      p.curl=.62+.18*laugh;
      p.wag=-9*laugh*strength;
      break;
    }
    case "dorsal":
      p.far=.72; p.near=.88; p.glanceY=-16;
      p.crest=16*turn+4*beat;
      p.lift=14*strength; p.roll=2; p.blush=.32;
      p.fan=6*strength; p.width=34; p.gape=21+30*quick; p.bend=13;
      break;
    case "tail": {
      const flick=pulse(0,230)-.72*pulse(230,330);
      p.glance=side*27; p.glanceY=-3; p.brow=.56;
      p.near=1.1; p.far=.92; p.blush=.31;
      p.width=22; p.gape=35+18*flick; p.bend=4;
      p.roll=side*8*ease(75,150); p.lift=10+10*flick;
      p.wag=side*(20*flick+8*beat)*strength;
      p.fan=8*strength;
      break;
    }
    case "bell": {
      const dip=ease(85,185);
      p.far=p.near=1.04; p.peer=ease(0,90); p.brow=.45;
      p.glint=pulse(90,390);
      p.width=19; p.gape=33; p.bend=1;
      p.roll=-5*dip+3*beat; p.shift=12*beat;
      p.lift=-23*dip; p.fan=5*dip; p.blush=.22;
      break;
    }
  }
}
