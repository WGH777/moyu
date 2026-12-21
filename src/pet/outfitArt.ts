import type { Outfit } from "./outfit.ts";

type Ink = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;

// Root and tips use different dyes. Interpolate by distance along the fan,
// retaining the light/dark variation of the painted rays and the original alpha.
const dyes = [
  null,
  [[245,105,166],[117,67,207]],
  [[45,212,176],[27,120,204]],
  [[255,115,48],[255,200,33]],
] as const;
function smooth(t:number) {
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}
export function tintFan(data:Uint8ClampedArray, width:number, height:number, tail:number) {
  const dye = dyes[tail];
  if (!dye) return;
  // In the tail tile the pivot is (132, 538), including its upper margin.
  for (let row=0;row<height;row++) {
    const dy=(row+.5)*994/height-538;
    for (let col=0;col<width;col++) {
      const p=4*(row*width+col);
      if (!data[p+3]) continue;
      const dx=(col+.5)*481/width-132;
      const distance=Math.sqrt(dx*dx+dy*dy);
      const mix=smooth((distance-38)/185);
      if (!mix) continue;
      const t=smooth((distance-145)/250);
      const light=(55*data[p]+160*data[p+1]+41*data[p+2])/256;
      const depth=Math.min(1,light/175);
      const sheen=Math.max(0,(light-175)/80);
      for (let k=0;k<3;k++) {
        const color=dye[0][k]*(1-t)+dye[1][k]*t;
        const value=color*depth+(255-color)*sheen;
        data[p+k]+=(value-data[p+k])*mix;
      }
    }
  }
}

function path(c:Ink, d:string, fill:Paint, line?:string, size=5) {
  const shape=new Path2D(d);
  c.fillStyle=fill;
  c.fill(shape);
  if (line) { c.strokeStyle=line; c.lineWidth=size; c.stroke(shape); }
}
function dot(c:Ink,x:number,y:number,r:number,fill:Paint) {
  c.fillStyle=fill;
  c.beginPath();
  c.arc(x,y,r,0,Math.PI*2);
  c.fill();
}
function glaze(c:Ink,top:string,middle:string,base:string) {
  const g=c.createLinearGradient(-15,-73,12,73);
  g.addColorStop(0,top);g.addColorStop(.51,middle);g.addColorStop(1,base);
  return g;
}
function pearl(c:Ink,x:number,y:number,r:number) {
  const g=c.createRadialGradient(x-r*.35,y-r*.4,1,x,y,r);
  g.addColorStop(0,"#ffffff");g.addColorStop(.45,"#fffbe5");
  g.addColorStop(.86,"#eaa492");g.addColorStop(1,"#fff5c1");
  dot(c,x,y,r+4,"#be6539");dot(c,x,y,r,g);
}

function pin(c:Ink,charm:number) {
  // In the painted shoulder between the original flower and dorsal fin.
  c.translate(640,390);
  c.rotate(.27);
  if (charm===1) {
    const star="M-22 -28Q-4 -115 17 -46Q22 -27 41 -27Q120 -24 54 18Q46 23 51 39Q70 107 9 63Q0 54 -11 63Q-75 103 -50 31Q-46 19 -58 12Q-120 -33 -39 -28Z";
    path(c,star,glaze(c,"#ffefd7","#ff9255","#ec4249"),"#993d3b",10);
    path(c,star,"#0000","#fff1a6",5);
    for (let k=0;k<5;k++) {
      dot(c,0,-37,6,"#fff7c4");dot(c,0,-52,3,"#fff1b5");
      c.rotate(2*Math.PI/5);
    }
    pearl(c,0,0,21);
  } else if (charm===2) {
    const fan="M-37 55Q-117 0 -76 -33Q-76 -62 -43 -60Q-32 -87 0 -73Q32 -87 43 -60Q76 -62 76 -33Q117 0 37 55L25 70H-25Z";
    path(c,fan,glaze(c,"#fff3f2","#f778ac","#bd356d"),"#843e65",10);
    path(c,fan,"#0000","#ffe4a4",5);
    for (let k=-2;k<=2;k++) {
      c.save();
      c.translate(0,38);c.rotate(k*.39);
      path(c,"M0 0Q-12 -88 -1 -100Q8 -98 0 0","#fff1ce");
      c.restore();
    }
    pearl(c,0,30,33);
  } else if (charm===3) {
    const blue=glaze(c,"#c0fffd","#36c6cd","#2262ac");
    for (const side of [-1,1]) {
      c.save();c.scale(side,1);
      path(c,"M2 9Q4 65 49 85L54 56L82 50Q45 38 32 7Z",blue,"#184b7e",6);
      path(c,"M0 -8C35 -54 100 -89 91 -29Q89 -10 95 7Q103 66 3 23Z",blue,"#184b7e",7);
      path(c,"M9 -4Q45 -43 77 -46Q38 -18 9 -4","#d8ffff");
      path(c,"M14 8Q72 -13 77 17Q46 23 14 8","#216ca5");
      c.restore();
    }
    pearl(c,0,4,24);
  }
}

// One motif in local painted coordinates for each of the two moving plates.
function marking(c:Ink,dorsal:boolean,pattern:number) {
  c.translate(dorsal ? 840 : 856,dorsal ? 184 : 628);
  c.rotate(dorsal ? .55 : -.19);
  if (pattern===1) {
    for (const [x,y,r] of [[0,0,57],[-38,-91,28],[25,99,26]]) {
      c.save();c.translate(x,y);c.scale(r/50,r/50);
      path(c,"M0 -55Q9 -9 45 0Q9 8 0 55Q-8 10 -45 0Q-9 -10 0 -55Z","#fff9cc","#d9843c",4);
      c.restore();
    }
    for(const [x,y] of [[36,-58],[-43,53],[-8,131]]) dot(c,x,y,10,"#fff6df");
  } else if (pattern===2) {
    for(const y of [-58,38]) {
      c.save();c.translate(0,y);
      path(c,"M-61 37C-32 33 -41 -38 15 -38Q63 -39 58 -4Q55 22 28 13Q12 6 28 -11C-4 -16 1 62 -61 37Z","#e5fff5","#368da7",5);
      dot(c,-46,-30,10,"#fffde5");dot(c,24,44,8,"#fffde5");
      c.restore();
    }
  } else if (pattern===3) {
    for (const [x,y,r] of [[-29,-56,-.48],[12,42,.67],[-27,126,-1.35]]) {
      c.save();c.translate(x,y);c.rotate(r);
      const petal=c.createLinearGradient(0,-72,0,26);
      petal.addColorStop(0,"#fffceb");petal.addColorStop(1,"#fa6b96");
      path(c,"M0 26C-78 -17 -26 -92 0 -54C26 -92 78 -17 0 26Z",petal,"#bd416c",4);
      path(c,"M0 10Q-4 -21 0 -40Q4 -21 0 10","#fffbd9");
      c.restore();
    }
    dot(c,49,-69,12,"#fffcd6");dot(c,-52,20,9,"#fffcd6");
  }
}

export function decorate(c:Ink,part:string,outfit:Outfit) {
  if (part==="tail" && outfit.tail) {
    const {width,height}=c.canvas;
    const image=c.getImageData(0,0,width,height);
    tintFan(image.data,width,height,outfit.tail);
    c.putImageData(image,0,0);
  }
  if (part!=="dorsal" && part!=="torso") return;
  c.save();
  c.globalCompositeOperation="source-atop";
  c.lineJoin="round";
  if (outfit.pattern) {
    c.save();
    marking(c,part==="dorsal",outfit.pattern);
    c.restore();
  }
  if (part==="torso" && outfit.charm) pin(c,outfit.charm);
  c.restore();
}
