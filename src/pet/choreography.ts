import type { IdleFace } from "./life";
import { respond } from "./touchAreas.ts";
import { performHabit } from "./habitMotion.ts";
import type { createLayeredMotion } from "../components/experiments/layeredMotion";

export type ActingFace = IdleFace | "attentive" | "tender" | "still" | "nod" | "embrace" | "nuzzle";
export type Stroke = ReturnType<ReturnType<typeof createLayeredMotion>["step"]>;

// Artwork units. Positive bend lifts both mouth corners. The two lids can lead
// independently. Only the changing features need to be specified for each pose.
const neutral = {
  far: 1, near: 1, arch: 1, brow: 0, glance: 0, glanceY: 0, blush: 0, peer: 0, glint: 0,
  width: 35, gape: 76, bend: 14, pout: 0, star: 0, tears: 0, spiral: 0,
  roll: 0, lift: 0, shift: 0, fan: 0, slow: 0, squash: 0, curl: 0, wag: 0, crest: 0,
};
export type Pose = typeof neutral;
const keys = Object.keys(neutral) as (keyof Pose)[];
const poses: Record<ActingFace, Partial<Pose>> = {
  normal: {},
  nuzzle: {},
  inspectBell: {},
  pocketWarmth: {},
  oneMoreBubble: {},
  tidyFlower: {},
  stifleLaugh: {},
  cheekyTail: {},
  bellEcho: {},
  finWink: {},
  lovePearl: {},
  bellDuet: {},
  echo: {},
  attentive: { near:1.02, far:1, roll:-4, width:26, gape:17, bend:7, fan:3, lift:13, slow:.26 },
  nod: { near:1, far:1, roll:-3, width:28, gape:11, bend:6, fan:3, lift:10, slow:.38 },
  tender: { near:.81, far:.84, roll:3, brow:.34, width:40, gape:1, bend:16, blush:.56, slow:.52, lift:8 },
  embrace: { near:0, far:0, roll:-6, width:45, gape:0, bend:24, blush:.85, slow:.83, lift:-15, curl:1 },
  still: { near:.67, far:.71, roll:-2, width:33, gape:0, bend:12, blush:.24, slow:.84, fan:-2 },
  joy: { far: 0, near: 0, arch: -1, width: 60, gape: 101, bend: 29, blush: .84, roll: 3, fan: 4 },
  snug: { far: 0, near: 0, width: 47, gape: 0, bend: 31, blush: .72, roll: 4, lift: 19 },
  puzzled: { far: .84, near: 1.06, brow: .9, width: 24, gape: 49, bend: 0, roll: -7, lift: 8 },
  tears: { brow: 1, width: 40, gape: 3, bend: -26, tears: 1, roll: -3, lift: -22, fan: -3 },
  wink: { near: 0, arch: -1, width: 42, gape: 49, bend: 23, roll: 5, lift: 25, fan: 4, blush: .48 },
  shy: { far: .69, near: .65, width: 32, gape: 0, bend: 20, blush: 1, roll: -6, lift: -18, fan: -4 },
  wow: { far: 1.09, near: 1.09, width: 38, gape: 92, bend: 0, lift: 32, fan: 5 },
  grumpy: { far: .76, near: .76, brow: -1, width: 41, gape: 0, bend: -22, lift: 9, fan: 4, blush: .63 },
  kiss: { far: .06, near: .06, width: 17, gape: 4, bend: 0, pout: 1, blush: .9, roll: 4, lift: 17 },
  drowsy: { far: .47, near: .43, width: 34, gape: 4, bend: 7, slow: .6, lift: -12 },
  dizzy: { spiral: 1, width: 44, gape: 58, bend: 13, fan: -3 },
  star: { star: 1, lift: 20, fan: 4, width: 51, gape: 89, bend: 22 },
  smug: { far: .58, near: .69, width: 44, gape: 0, bend: 24, roll: 6, lift: 26, glance: 8 },
  startled: { far: 1.09, near: 1.09, brow: 1, width: 57, gape: 51, bend: -19, roll: -4, lift: 39, fan: 6 },
  yawn: { far: 0, near: 0, width: 44, gape: 152, bend: -64, roll: 5, fan: 5, lift: 26, slow: .75 },
  sleep: { far: 0, near: 0, width: 34, gape: 0, bend: 16, roll: -4, lift: -28, slow: 1, fan: -2 },
};

export function curve(t: number, points: readonly number[]) {
  for (let i = 2; i < points.length; i += 2) {
    if (t > points[i]) continue;
    const x = Math.max(0, (t - points[i - 2]) / (points[i] - points[i - 2]));
    return points[i - 1] + (points[i + 1] - points[i - 1]) * x * x * (3 - 2 * x);
  }
  return points[points.length - 1];
}

// The 4×4 sheet supplies beats in ms, never a fixed render rate.
const paddle = [0, 0, 360, 1, 670, -.86, 1010, -.37, 1350, 0];
const smileBeat = [0, 0, 140, 1, 340, .13, 500, 1, 700, 0];
const reachHand = [0,0,175,0,540,1,745,.94,935,.55,1230,0];
const cheek = [0,0,315,0,585,1,760,1,1130,0];
const paddleIn = [0,0,240,1,590,-.4,825,.25,1160,0];
const yawn = [0, .12, 780, 1, 1380, .94, 2250, .05];
const bites = [0, 0, 310, 0, 435, 1, 575, 0, 735, 1, 875, 0, 1035, 1, 1200, 0];
const bounce = [0, 0, 120, -25, 340, 55, 620, -9, 840, 27, 1170, 0];
const fold = [0,0,270,-.54,525,-.25,1060,1,1270,.87,1580,1];
const lean = [0,0,300,18,1100,-27,1540,-14];
const lids = [0,.96,285,1.04,830,0];
const nod = [0, 0, 280, -2, 610, 4, 1000, 0];
// A single silent scene in the existing three-second idle slot. The eyes
// notice the bell before the chin dips. A delayed blush survives the blink.
const proud = [0,0,260,1,420,.95,680,0];
const peer = [0,0,330,0,560,1,990,.94,1230,.43,1380,.84,1590,0];
const bow = [0,0,510,0,910,1,1200,.73,1400,.9,1690,0];
const glint = [0,0,1080,0,1260,1,1490,0];
const blink = [0,0,1440,0,1550,1,1640,1,1810,0];
const sheepish = [0,0,1530,0,2010,1,2410,.95,2830,0];
const lookAside = [0,0,1720,0,1900,15,2250,15,2530,-6,2790,0];
// A cheek rests on the fin, the eyes follow a heart down to the bell,
// then one eye opens to see whether anyone noticed.
const cheekLook = [0,0,230,1,440,1,730,0];
const cradle = [0,0,250,0,660,1,920,.93,1350,0];
const tuckHeart = [0,0,825,0,1320,1,1520,.94,1840,0];
const warmGlow = [0,0,440,.78,1020,1,2050,.88,2760,0];
const warmWink = [0,0,1560,0,1750,1,2100,1,2320,0];
const tuckFlash = [0,0,1460,0,1640,1,1900,0];
const warmTail = [0,0,500,5,920,-6,1460,2,1890,11,2170,-8,2450,3,2760,0];
// Draw a breath, blow, follow the bubble and recoil a beat after it pops.
const inhaleAir = [0,0,300,1,500,0];
const blow = [0,0,265,0,515,1,860,.95,1100,0];
const followBubble = [0,0,880,0,1430,1,1580,1,1870,0];
const flinch = [0,0,1560,0,1670,1,1750,.95,1960,0];
const chuckle = [0,0,1900,0,2120,1,2410,.94,2790,0];
const giggle = [0,0,1910,0,2080,1,2250,.25,2380,.85,2680,0];
const bubbleTail = [0,0,410,-7,890,6,1420,-5,1730,12,2050,-9,2320,5,2700,0];
// Let the glance lead the larger movement. Shy and proud each get one
// short gesture before settling. Only the sleepy nod repeats.
const tuckAway = [0,0,135,0,415,1,590,1,895,0];
const blush = [0,.18,445,1];
const peek = [0,0,620,0,870,1,1000,1,1220,0];
const avert = [0,0,145,-17,580,-17,855,14,1010,14,1210,0];
const boast = [0,0,155,-.26,410,1,635,.9,1020,0];
const flare = [0,0,200,1,375,.94,690,-.24,995,0];
const search = [0,0,410,1,820,1,1480,-1,1830,-1,2240,0];
const heavyLids = [0,.53,360,.49,780,.08,1100,.09,1440,.61,1850,.53,2800,.53];
const headDip = [0,0,695,0,1060,1,1190,1,1530,-.18,1880,0,2800,0];
const echoBeat = [0,0,125,1,270,0,405,.92,560,0,980,0,1105,1,1250,0,1385,.92,1540,0];
const echoBlush = [0,0,620,.5,1440,1,1800,.9,2200,0];
const echoGlance = [0,0,520,0,680,-12,830,-12,1040,0,1570,0,1810,9,2180,0];
// A quick preparation, then two clearly separated strokes. The eye stays
// closed through the first sweep, not the return of the tail.
const tilt = [0,0,280,-.45,655,1,935,.94,1410,-.47,1880,.52,2490,0];
const signalWink = [0,0,305,0,475,1,1050,1,1280,0];
const swish = [0,0,350,-7,735,17,1160,-13,1570,11,2000,-6,2400,0];
const smile = [0,0,290,.32,590,1,1750,.93,2520,0];
const purse = [0,0,310,0,570,1,850,1,1120,0];
const send = [0,0,710,0,1110,1,1420,.97,1780,0];
const snuggle = [0,0,1320,0,1610,1,1970,1,2380,0];
const tapBell = [0,0,265,-.24,590,1,930,-.36,1130,-.24,1420,1,1800,-.36,2280,0];
const bellTilt = [0,0,265,-2,590,8,930,-3,1130,2,1420,-8,1800,3,2280,0];
const sparkle = [0,0,530,0,685,1,1020,0,1360,0,1515,1,1910,0];
const sing = [0,0,536,0,742,1,1050,0,1370,0,1570,1,1920,0];
const ringTail = [0,0,410,-6,770,11,1260,-8,1600,13,2040,-6,2460,0];
const wave = (ms: number, period: number) => Math.sin(ms * Math.PI * 2 / period);

function direct(p: Pose, face: ActingFace, ms: number, from: ActingFace, input?: Stroke) {
  Object.assign(p, neutral, poses[face]);
  switch (face) {
    case "tidyFlower": case "stifleLaugh": case "cheekyTail": case "bellEcho":
      performHabit(p,face,ms);
      break;
    case "finWink": {
      const lean = curve(ms, tilt), wink = curve(ms, signalWink), happy = curve(ms, smile);
      p.glance = -10 * curve(ms + 115, tilt);
      p.glanceY = -6 * happy;
      p.near -= wink;
      p.far += .055 * wink;
      p.arch -= 2 * wink;
      p.width += 17 * happy;
      p.bend += 14 * happy;
      p.gape *= 1 - .98 * happy;
      p.blush = .84 * happy;
      p.roll = 10 * lean;
      p.shift = -31 * lean;
      p.lift = 38 * lean;
      p.fan = 12 * curve(ms + 90, tilt);
      p.wag = curve(ms, swish);
      break;
    }
    case "lovePearl": {
      const puff = curve(ms, purse), reach = curve(ms, send), close = curve(ms, snuggle);
      const glow = curve(ms, smile);
      p.glance = -12 * puff - 17 * reach;
      p.glanceY = 11 * puff - 19 * reach;
      p.near = (1 - .54 * puff) * (1 - close);
      p.far = (1 - .46 * puff) * (1 - curve(ms - 55, snuggle));
      p.pout = puff;
      p.gape *= (1 - puff) * (1 - .56 * reach) * (1 - close);
      p.bend += 16 * close - 14 * puff;
      p.width += 13 * close - 15 * puff;
      p.blush = Math.max(glow, close);
      p.curl = .86 * close;
      p.fan = 9 * reach - 5 * puff;
      p.wag = -.75 * curve(ms - 60, swish);
      p.lift = 22 * curve(ms, inhaleAir) - 18 * puff + 36 * reach - 14 * close;
      p.roll = 7 * reach - 6 * close;
      p.shift = -33 * reach + 14 * close;
      p.slow = .65 * close;
      break;
    }
    case "bellDuet": {
      const beat = curve(ms, tapBell), note = curve(ms, sing), grin = curve(ms, smile);
      p.peer = Math.max(0, curve(ms + 160, tapBell));
      p.glint = curve(ms, sparkle);
      p.near -= note;
      p.far -= curve(ms - 45, sing);
      p.arch -= 2 * note;
      p.gape = 76 - 63 * grin + 76 * note;
      p.width += 17 * grin;
      p.bend += 12 * grin;
      p.blush = .72 * grin;
      p.fan = 12 * curve(ms + 70, tapBell);
      p.wag = curve(ms, ringTail);
      p.lift = -47 * beat + 14 * grin;
      p.roll = curve(ms, bellTilt);
      p.squash = -.022 * beat;
      break;
    }
    case "pocketWarmth": {
      const look = curve(ms, cheekLook), hold = curve(ms, cradle);
      const tuck = curve(ms, tuckHeart), wink = curve(ms, warmWink);
      const warmth = curve(ms, warmGlow);
      p.glance = 17 * look - 12 * wink;
      p.glanceY = 12 * look;
      p.near = (1 - hold) * (1 - wink);
      p.far = (1 - curve(ms - 65, cradle)) * (1 - .27 * tuck);
      p.arch -= 2 * Math.max(hold, wink);
      p.peer = tuck;
      p.blush = warmth;
      p.glint = curve(ms, tuckFlash);
      p.bend += 16 * warmth;
      p.width += 13 * hold + 10 * wink;
      p.gape *= (1 - warmth) * (1 - hold);
      p.curl = .74 * hold + .45 * tuck;
      p.fan = 5 * look + 9 * wink;
      p.wag = curve(ms, warmTail);
      p.roll = 11 * hold - 8 * tuck + 6 * wink;
      p.shift = 32 * hold - 14 * tuck;
      p.lift = -22 * hold - 34 * tuck + 36 * wink;
      p.slow = .55 * hold + .32 * tuck;
      break;
    }
    case "oneMoreBubble": {
      const breath = curve(ms, inhaleAir), puff = curve(ms, blow);
      const follow = curve(ms, followBubble), jump = curve(ms, flinch);
      const grin = curve(ms, chuckle), laugh = curve(ms, giggle);
      p.glance = -18 * follow - 13 * puff;
      p.glanceY = 13 * puff - 21 * follow;
      p.near = (1 - .48 * puff + .1 * follow) * (1 - jump) * (1 - grin);
      p.far = (1 - .42 * puff + .1 * follow) * (1 - curve(ms - 32, flinch)) * (1 - grin);
      p.arch -= 2 * grin;
      p.brow = .7 * jump;
      p.pout = puff;
      p.gape = Math.max(0, 76 + 36 * breath - 52 * follow - 60 * jump + 28 * laugh) * (1 - puff);
      p.bend += 17 * grin - 14 * puff - 23 * jump;
      p.width += 20 * grin - 18 * puff - 11 * follow;
      p.blush = .58 * puff + .92 * grin;
      p.roll = -6 * puff + 10 * follow - 11 * jump + 5 * laugh;
      p.lift = 26 * breath - 23 * puff + 38 * follow - 46 * jump + 41 * laugh;
      p.shift = 24 * puff - 36 * follow + 58 * jump;
      p.fan = 8 * breath - 7 * puff + 14 * jump + 6 * laugh;
      p.wag = curve(ms, bubbleTail);
      p.squash = .025 * breath - .022 * puff - .035 * jump + .015 * laugh;
      break;
    }
    case "nuzzle": {
      // Look up, paddle towards the hand, then rest the cheek against it.
      const reach = curve(ms, reachHand);
      const close = curve(ms, cheek);
      const x = (input?.lookX ?? 0) / 3.5, y = (input?.lookY ?? 0) / 2.5;
      p.shift = 62 * x * reach;
      p.lift = (14 - 62 * y) * reach;
      p.roll = -9 * x * reach;
      p.fan = 10 * curve(ms, paddleIn);
      p.curl = .28 * close;
      p.near = 1 - close;
      p.far = 1 - curve(ms - 48, cheek);
      p.blush = .88 * reach;
      p.width += 12 * close;
      p.bend += 18 * close;
      p.gape *= (1 - close) * (1 - .88 * reach);
      break;
    }
    case "echo": {
      // Two quick answers, a shy glance, then a second pair. The fins
      // open just before each nod and the lids follow a little later.
      const dip = curve(ms, echoBeat);
      const close = curve(ms - 40, echoBeat);
      const blush = curve(ms, echoBlush);
      p.lift = 14 * blush - 39 * dip;
      p.roll = (ms < 900 ? 6 : -6) * dip;
      p.fan = 12 * curve(ms + 65, echoBeat) - 3 * blush;
      p.near -= .97 * close;
      p.far -= .64 * close;
      p.glance = curve(ms, echoGlance);
      p.blush = blush;
      p.width += 15 * blush;
      p.gape *= (1 - .95 * blush) * (1 - .8 * dip);
      p.bend += 14 * blush;
      break;
    }
    case "inspectBell": {
      const grin = curve(ms, proud);
      const dip = curve(ms, bow);
      const close = curve(ms, blink);
      const shy = curve(ms, sheepish);
      p.peer = curve(ms, peer);
      p.glint = curve(ms, glint);
      p.glance = 6 * grin + curve(ms, lookAside);
      p.far = (1 - .35 * grin - .16 * dip - .22 * shy) * (1 - close);
      p.near = (1 - .29 * grin + .08 * dip - .32 * shy) * (1 - close);
      p.brow = .76 * dip;
      p.blush = .16 * grin + .93 * shy;
      p.width += 10 * grin - 12 * dip + 6 * shy;
      p.gape *= (1 - .94 * grin) * (1 - .62 * dip) * (1 - shy);
      p.bend += 12 * grin - 14 * dip + 9 * shy;
      p.slow = .7 * dip + .22 * shy;
      p.roll = 5 * grin - 9 * dip + 5 * shy;
      p.lift = 18 * grin - 27 * dip + 17 * close - 10 * shy;
      p.fan = 7 * p.peer + 3 * dip - 5 * shy;
      p.curl = .21 * shy;
      break;
    }
    case "embrace": {
      // Reach, close the eyes and tuck both fins. Then keep the hold alive
      // with a small slow breath, without replaying the approach.
      const breath = wave(ms - 1400, 4300);
      p.curl = curve(ms,fold);
      p.near = curve(ms,lids);
      p.far = curve(ms-65,lids);
      p.roll = -6*p.curl + 1.3*breath;
      p.fan = 2.3*breath;
      p.lift = curve(ms,lean) + 8*breath;
      p.squash = -.024*p.curl + .008*breath;
      p.blush = .38 + .46*Math.max(0,p.curl);
      break;
    }
    case "nod": {
      const dip = curve(ms,[0,0,285,1,560,0,725,.38,960,0]);
      p.lift -= 40* dip; p.roll += 5*dip; p.fan += 4*dip;
      p.near -= .64*dip; p.far -= .56*dip;
      break;
    }
    case "attentive":
      p.roll += curve(ms, [0,0,360,-3,920,2,1500,0]);
      p.lift += curve(ms,[0,0,360,19,660,-9,990,9,1540,0]);
      p.glance = 5 * wave(ms, 6200);
      break;
    case "tender": {
      const bow = curve(ms,[0,0,360,1,740,.2,1100,.82,1600,0]);
      p.near -= bow*.38; p.far -= bow*.35;
      p.fan += 8*bow; p.lift -= 28*bow;
      break;
    }
    case "still":
      p.far = p.near = .64 + .1*wave(ms,5000);
      p.lift = 6*wave(ms,5000);
      break;
    case "sleep":
      if (from === "yawn" || ms >= 1580) break;
      // Droop 480, yawn 650, close 450, then settle into slow breathing.
      if (ms < 480) Object.assign(p, neutral, poses.drowsy);
      else if (ms < 1130) Object.assign(p, neutral, poses.yawn);
      else p.slow = .75;
      break;
    case "yawn": {
      // Keep sleepy lids and round the mouth on the inhale. Release the
      // fins with the jaw instead of carrying a grin into sleep.
      const inhale = curve(ms, yawn);
      p.gape *= inhale;
      p.width = 28 + 16 * inhale;
      p.bend = 12 - 76 * inhale;
      p.fan *= inhale;
      p.lift *= inhale;
      break;
    }
    case "snug":
      if (input?.touch && input.mood==="content") {
        respond(p,input.touch,input.energy,input.turn,input.beat);
      } else if (ms < 130) { p.far = p.near = .76; p.lift = -7; }
      else if (input?.mood === "content") {
        // The hand supplies the rhythm. Keep a soft closed smile at low
        // speed, then open the jaw as each stroke picks up momentum.
        p.gape = 48 * Math.min(1, Math.max(0, (input.energy - .53) / .34));
        p.roll = 1.5;
        p.lift = 14;
      } else {
        const lean = curve((ms - 130) % 700, smileBeat);
        p.roll += 3 * lean;
        p.lift += 32 * lean;
        p.fan += 4 * lean;
        p.gape += 10 * lean;
      }
      break;
    case "joy": case "star": case "wow": {
      const rise = curve(ms, bounce);
      p.lift += rise;
      p.squash = rise * .0007;
      p.fan += rise * .08;
      if (face === "joy") {
        p.gape += 20 * wave(ms, 405);
        p.roll += 2.7 * wave(ms - 90, 810);
      }
      break;
    }
    case "puzzled":
      p.fan = 5 * curve(ms, search);
      p.glance = curve(ms, [0, 0, 340, -12, 830, -12, 1210, 11, 1840, 11, 2330, 0]);
      p.roll += curve(ms, [0, 6, 600, 0, 1100, 0, 1620, 12, 2060, 12, 2680, 5]);
      break;
    case "wink":
      p.near = curve(ms, [0, .9, 160, 0, 670, 0, 970, 1]);
      p.roll += curve(ms, nod);
      p.fan += 4 * wave(ms, 540) * Math.exp(-ms / 950);
      break;
    case "shy": {
      const tuck = curve(ms, tuckAway);
      const glance = curve(ms, peek);
      p.glance = curve(ms, avert);
      p.curl = .52 * tuck;
      p.near -= .49 * tuck + .18 * glance;
      p.far += .30 * glance - .44 * tuck;
      p.blush = curve(ms, blush);
      p.roll += 5 * glance - 4 * tuck;
      p.lift += 15 * glance - 21 * tuck;
      break;
    }
    case "tears": p.bend += 5 * wave(ms, 360); p.lift -= 8 * wave(ms, 950); break;
    case "grumpy": case "startled":
      p.roll += 7 * wave(ms, 314) * Math.exp(-ms / 720);
      p.fan += 3 * wave(ms, 352);
      break;
    case "kiss":
      p.pout = curve(ms, [0, 0, 425, 1, 1190, 1, 1700, 0]);
      p.gape += (1 - p.pout) * 36;
      p.lift += 21 * p.pout;
      break;
    case "drowsy": {
      const cycle = ms % 2800;
      const dip = curve(cycle, headDip);
      p.far = p.near = curve(cycle, heavyLids);
      p.lift -= 28 * dip;
      p.roll -= 5 * dip;
      p.fan -= 5 * dip;
      break;
    }
    case "dizzy": p.roll = 7 * wave(ms, 1060); p.lift = 28 * wave(ms + 265, 1060); break;
    case "smug": {
      const chin = curve(ms, boast);
      p.fan = 9 * curve(ms, flare);
      p.lift += 24 * chin;
      p.roll += 4 * chin;
      p.glance += 8 * chin;
      p.far -= .19 * chin;
      p.bend += 7 * chin;
      break;
    }
  }
}

// Only reuse the neutral face once the eyes, expression and motion settle.
export const calmDelayMs = 1250;
export const gazeHoldMs = 1800;
export function desktopIdle(face: ActingFace, calmMs: number, sincePointerMs: number) {
  // A pointer event can precede the next motion step, so the last pose
  // alone cannot tell us whether there is new input to display.
  return face === "normal" && calmMs > calmDelayMs && sincePointerMs > gazeHoldMs;
}

// Keep the same animation callback for instant wake-up. A settled pose
// can skip a redraw, and the next pose gets all elapsed time.
export function createDrawClock() {
  const interval = 1000 / 30;
  let last: number | undefined;
  let due = 0;
  function step(now: number, atRest: boolean) {
    if (atRest && now + .25 < due) return;
    const dt = last === undefined ? 0 : Math.max(0, now - last);
    // Follow the ideal cadence on uneven refresh rates. After a stall,
    // start from now instead of trying to paint missed frames.
    due = (atRest && last !== undefined && now - due < interval ? due : now) + interval;
    last = now;
    return dt;
  }
  function reset() { last = undefined; due = 0; }
  return { step, reset };
}

export function createPerformance() {
  const pose = { ...neutral }, target = { ...neutral }, speed = { ...neutral };
  let current: ActingFace = "normal", from: ActingFace = current;
  let elapsed = 0, phase = 0, clock = 0, eatingMs = 0;
  for (const key of keys) speed[key] = 0;

  function integrate(face: ActingFace, dt: number, still: boolean, eating: boolean, input?: Stroke) {
    // A pose change without elapsed time must preserve the spring exactly.
    if (dt === 0 && !still) return;
    elapsed += dt;
    clock += dt;
    if (still) Object.assign(target, neutral, poses[face]);
    else direct(target, face, elapsed, from, input);
    eatingMs = eating ? eatingMs + dt : 0;
    if (eating && !still && face === "star") {
      // Three crumbs arrive 300 ms apart. Anticipate each one and close
      // the jaw just after it reaches the mouth, then return to the smile.
      const chew = curve(eatingMs, bites);
      target.gape += 28 - 104 * chew;
      target.width -= 9 * chew;
      target.roll -= 3 * chew;
      target.lift -= 21 * chew;
      target.far = target.near = 1 - .5 * chew;
    }
    // Closed-form damped springs retain velocity across an interruption.
    // Lids lead, the jaw follows, then the centre of mass catches up.
    for (const k of keys) {
      if (still) { pose[k] = target[k]; speed[k] = 0; continue; }
      const rate = k === "far" || k === "near" ? .036 : k === "blush" ? .009 :
        k === "roll" || k === "lift" || k === "slow" ? .014 : .024;
      if (target[k] === pose[k] && speed[k] === 0) continue;
      const offset = pose[k] - target[k];
      if (Math.abs(offset) < 1e-6 && Math.abs(speed[k]) < 1e-8) {
        pose[k] = target[k];
        speed[k] = 0;
        continue;
      }
      const change = speed[k] + rate * offset;
      const decay = Math.exp(-rate * dt);
      pose[k] = target[k] + (offset + change * dt) * decay;
      speed[k] = (speed[k] - rate * change * dt) * decay;
    }
    phase += dt * (1 - .65 * pose.slow);
  }

  function step(face: ActingFace, delta: number, still = false, eating = false, input?: Stroke) {
    if (face !== current) { from = current; current = face; elapsed = 0; }
    // Keep gesture duration on a slow display. Substeps only advance the rig,
    // never redraw skipped frames. Discard long stalls after suspension.
    const dt = still ? 0 : delta > 1500 ? 50 : Math.max(0, delta);
    const steps = Math.max(1, Math.ceil(dt / 17));
    for (let i = 0; i < steps; i++) integrate(face, dt / steps, still, eating, input);
    return { pose, phase, clock, elapsed };
  }
  return { step };
}

export function joints(p: Pose, phase: number, input: Stroke) {
  const stroke = (delay: number) => curve((phase + 1350 - delay) % 1350, paddle);
  const breath = wave(phase, 3400);
  const fan = p.fan + 3.9 * stroke(0);
  // Trade the small horizontal nuzzle for a signed vertical follow.
  // Both signals share the same envelope, so |rise| never exceeds energy.
  const nuzzleLift = 18 * (input.energy - Math.abs(input.rise)) + 46 * input.rise;
  return {
    left: input.left * .72 + fan - p.curl*21,
    right: input.right * .65 - (p.fan + 4.6 * stroke(104)) + p.curl*25,
    dorsal: -input.tail * .2 + 1.9 * wave(phase - 80, 2700) + .2 * fan + p.crest,
    tail: input.tail * .55 + p.curl*6 + p.wag + 3.6 * wave(phase - 215, 2700) - 1.9 * stroke(260),
    shift: input.turn * 42 + p.shift,
    roll: input.turn * 7 + 1.8 * input.beat + p.roll + .9 * wave(phase, 2700),
    lift: nuzzleLift + 12 * input.beat + p.lift + 7 * breath,
    stretch: .009 * breath + p.squash + .014 * input.beat,
  };
}
