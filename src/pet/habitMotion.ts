import type { Pose } from "./choreography.ts";
import type { Habit } from "./habits.ts";

// Raised-cosine envelopes keep the anticipation, hold and release of each
// movement independent. The rig still supplies inertia through its springs.
function cue(t:number, start:number, peak:number, until:number, end:number) {
  if (t<=start || t>=end) return 0;
  if (t>=peak && t<=until) return 1;
  const u=t<peak ? (t-start)/(peak-start) : (end-t)/(end-until);
  return .5-.5*Math.cos(Math.PI*u);
}

export function performHabit(p:Pose, habit:Habit, t:number) {
  switch (habit) {
    case "tidyFlower": {
      // Spot the flower. Two head shakes, then a proud chin lift.
      const look=cue(t,0,230,700,1060);
      const tilt=cue(t,165,600,705,1020);
      const close=cue(t,725,922,1380,1640);
      const shake=close*Math.sin((t-785)*Math.PI/222);
      const proud=cue(t,1520,1890,2220,2680);
      p.glanceY=-24*look;
      p.glance=8*look-9*proud;
      p.brow=.65*look;
      p.far=(1-.42*proud)*(1-close);
      p.near=(1-.31*proud)*(1-cue(t,704,880,1340,1530));
      p.blush=.55*proud;
      p.roll=11*tilt-13*shake-6*proud;
      p.shift=-30*tilt+38*shake;
      p.lift=-18*close+31*proud;
      p.crest=12*tilt+17*shake-6*proud;
      p.wag=-12*tilt+13*shake+9*proud;
      p.fan=7*tilt+11*proud;
      p.width+=-12*look+12*proud;
      p.gape*=(1-.55*look)*(1-close)*(1-proud);
      p.bend+=17*proud-12*look;
      break;
    }
    case "stifleLaugh": {
      // Puff cheeks, try not to laugh, then let two giggles escape.
      const hold=cue(t,0,372,865,1140);
      const grin=cue(t,885,1150,1910,2220);
      const pulse=cue(t,950,1160,1220,1460)+.85*cue(t,1410,1630,1650,1990);
      const peek=cue(t,1850,2070,2280,2650);
      p.glance=20*hold-14*peek;
      p.far=(1-.28*hold)*(1-grin);
      p.near=(1-.22*hold)*(1-Math.max(grin,peek));
      p.arch-=2*grin;
      p.blush=Math.min(1,.58*hold+.94*grin+.46*peek);
      p.gape=(1-hold)*(76-28*grin+68*pulse)*(1-.9*peek);
      p.width+=21*grin-8*hold;
      p.bend+=17*grin+7*peek-19*hold;
      p.pout=.55*hold;
      p.curl=.42*hold+.8*grin;
      p.wag=7*hold-17*pulse+7*grin;
      p.roll=-6*hold+7*grin-13*pulse-4*peek;
      p.squash=.024*hold-.057*pulse;
      p.lift=10*hold-19*grin+59*pulse;
      break;
    }
    case "cheekyTail": {
      // The tail moves first. Catch it twitching again and glare at it.
      const twitch=cue(t,0,146,165,390)-.52*cue(t,350,502,530,770);
      const look=cue(t,142,373,1520,1880);
      const lean=cue(t,301,671,1150,1550);
      const kick=cue(t,1030,1200,1225,1430)-.65*cue(t,1370,1530,1580,1840);
      const jump=cue(t,1220,1400,1450,1770);
      const glare=cue(t,1550,1800,2170,2560);
      const wink=cue(t,2130,2280,2370,2600);
      p.wag=24*twitch-26*kick;
      p.glance=26*look+12*glare;
      p.glanceY=6*look;
      p.brow=.85*look-.86*glare;
      p.far=1-.34*lean+.12*jump-.28*glare;
      p.near=(1-.14*lean+.1*jump-.38*glare)*(1-wink);
      p.roll=12*lean-8*jump+5*glare;
      p.shift=38*lean-43*jump;
      p.lift=37*jump-12*glare;
      p.fan=6*lean+14*jump;
      p.crest=-8*jump;
      p.gape=(76-43*look+57*jump)*(1-glare);
      p.width+=-12*look+24*jump+7*glare;
      p.bend+=-12*look-31*glare+15*wink;
      p.blush=.65*glare;
      break;
    }
    case "bellEcho": {
      // Follow the bell, go still to listen, then lean towards the echo.
      const dip=cue(t,105,439,575,885);
      const hush=cue(t,597,860,1260,1510);
      const listen=cue(t,1250,1640,1910,2250);
      const smile=cue(t,1880,2150,2350,2700);
      p.peer=cue(t,0,260,482,790);
      p.glint=cue(t,470,650,695,1000);
      p.glance=-24*listen;
      p.glanceY=-14*listen;
      p.brow=.71*listen;
      p.near=p.far=(1-hush)*(1+.1*listen)*(1-smile);
      p.arch-=2*smile;
      p.roll=-8*dip+6*hush-12*listen+4*smile;
      p.shift=-35*listen;
      p.lift=-33*dip+17*hush+26*smile;
      p.slow=.85*hush;
      p.fan=9*dip-4*hush+11*listen;
      p.curl=.42*smile;
      p.wag=8*dip-10*listen+9*smile;
      p.blush=.7*smile;
      p.width+=-12*listen+12*smile;
      p.gape*=(1-.68*dip)*(1-hush)*(1-.63*listen)*(1-smile);
      p.bend+=14*smile-13*listen;
      break;
    }
  }
}
