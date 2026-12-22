import type { Expression } from "./life.ts";

export const side = 1080;
export const expressions = [
  "normal","wink","star","shy","kiss","joy","snug","smug","wow","puzzled",
  "grumpy","tears","dizzy","startled","yawn","drowsy","sleep",
] as const satisfies readonly ("normal"|Expression)[];
export function nextFace(index:number, step:1|-1) {
  return (index + expressions.length + step) % expressions.length;
}
const bays = [
  { sky:"#6ed6ec", glow:"#fffac2", sea:"#b5f8e7", middle:"#51cbd1", deep:"#167f9d", leaf:"#186f81", tip:"#76e9b2", coral:"#ff8871" },
  { sky:"#ee88aa", glow:"#ffe393", sea:"#ffc8ae", middle:"#ed91a5", deep:"#66599d", leaf:"#574780", tip:"#fec8ab", coral:"#ff9a65" },
  { sky:"#11254c", glow:"#808ad5", sea:"#5476b7", middle:"#255187", deep:"#132550", leaf:"#101b42", tip:"#379cbb", coral:"#9d8ad7" },
];
export const transparent = bays.length;
type Ink = CanvasRenderingContext2D;

// Draw only the bay, never capture the window or copy any text into the PNG.
export function drawBay(c:Ink, light:number) {
  if (light===transparent) return;
  const bay=bays[light], night=light===2;
  const tau=Math.PI*2;
  function fill(path:string,color:string|CanvasGradient) {
    c.fillStyle=color;
    c.fill(new Path2D(path));
  }
  function dot(x:number,y:number,r:number,color:string|CanvasGradient) {
    c.fillStyle=color;
    c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
  }
  function halo(x:number,y:number,r:number,color:string) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+"00");
    dot(x,y,r,g);
  }
  function gleam(x:number,y:number,r:number) {
    c.save(); c.translate(x,y); c.scale(r,r);
    fill("M0 -1.3Q.14 -.12 1 0Q.16 .1 0 1.3Q-.12 .1 -1 0Q-.15 -.13 0 -1.3","#fffad6");
    c.restore();
  }
  function bubble(x:number,y:number,r:number) {
    const rim=c.createRadialGradient(x,y,.54*r,x,y,r);
    rim.addColorStop(0,"#efffff11"); rim.addColorStop(.86,"#daffff55"); rim.addColorStop(1,"#fffdefdf");
    dot(x,y,r,rim);
    c.strokeStyle="#ffffffe6"; c.lineWidth=r*.115;
    c.beginPath(); c.arc(x,y,r*.73,3.65,4.46); c.stroke();
    dot(x+.42*r,y+.5*r,.1*r,"#fffaefdb");
  }
  c.save();
  c.lineCap="round";
  const sea=c.createLinearGradient(0,0,0,side);
  sea.addColorStop(0,bay.sky); sea.addColorStop(.16,bay.glow);
  sea.addColorStop(.21,bay.sea); sea.addColorStop(.52,bay.middle); sea.addColorStop(1,bay.deep);
  c.fillStyle=sea; c.fillRect(0,0,side,side);
  halo(278,140,340,night?"#ffdf9840":"#fffae9");
  if (night) {
    fill("M284 42A64 64 0 1 0 345 125A73 73 0 0 1 284 42","#fff0b8");
    for (let i=1;i<=40;i++) dot((i*377)%side,(i*i*73)%162,1+i%3,"#fffacdcd");
  } else {
    dot(278,142,75,"#fffde4");
    fill("M637 123Q687 104 735 115Q797 58 875 111Q923 99 987 123Z M-10 88Q33 55 108 84L159 91H-10Z","#fff9eb83");
  }
  const crest=c.createLinearGradient(0,160,0,280);
  crest.addColorStop(0,bay.sea+"df"); crest.addColorStop(1,bay.sea+"00");
  fill("M0 176Q107 208 292 177T610 180T899 176Q1010 155 1080 185V280H0Z",crest);
  const rays=c.createLinearGradient(0,170,0,770);
  rays.addColorStop(0,night?"#e8ecff35":"#fffad965"); rays.addColorStop(1,"#ffffff00");
  fill("M50 185H149L-40 742H-192Z M240 183H330L558 750H207Z M378 190H425L907 785H755Z M510 189H612L1355 759H1172Z",rays);
  fill("M58 186Q212 172 435 189Q232 185 58 186M384 200Q250 191 157 200Q267 205 384 200M700 201Q831 161 1040 199Q820 171 700 201","#fffdeaab");
  halo(540,525,503,night?"#72f3f991":"#fff9d492");
  for (let i=1;i<68;i++) dot((i*439)%side,225+(i*i*71)%780,1+i%4,"#fffeed94");

  // Several depths of seagrass frame the subject but stay outside the face.
  fill("M0 811Q159 862 260 965Q486 1041 709 952Q892 882 1080 922V1080H0Z",bay.tip+"60");
  fill("M0 952Q208 905 471 991T1080 877V1080H0Z",bay.leaf+"82");
  for (const edge of [0,1]) {
    c.save();
    c.translate(edge*side,side); c.scale(edge?-1:1,edge?1.1:.93);
    const green=c.createLinearGradient(0,-400,0,0);
    green.addColorStop(0,bay.tip); green.addColorStop(1,bay.leaf);
    fill("M-20 0Q67 -51 21 -237Q4 -302 56 -399C30 -282 162 -236 73 -86Q94 -161 179 -189Q155 -161 141 -112T65 0Z",green);
    c.translate(edge?19:-4,edge?65:16);
    c.strokeStyle=bay.coral; c.lineWidth=21;
    c.stroke(new Path2D("M117 -20Q161 -75 121 -157Q91 -197 129 -259 M148 -68Q210 -73 188 -150Q180 -189 202 -207 M119 -155Q73 -167 71 -208 M188 -130Q234 -132 236 -175 M112 -210Q152 -211 157 -240"));
    fill("M-65 0C-6 -61 -2 -141 -35 -196Q105 -149 59 -55Q143 -145 204 -101Q159 -102 126 -54Q228 -134 289 -76Q197 -58 180 0Z",bay.leaf);
    c.restore();
  }
  fill("M0 995Q199 1071 353 1030T706 1022Q938 1068 1080 967V1080H0Z",bay.leaf);
  for (const [x,y,r] of [[105,505,46],[160,422,19],[95,355,12],[926,261,31],[1009,784,37],[904,853,17],[335,920,14],[276,865,30],[749,956,27]]) bubble(x,y,r);
  for (const [x,y,r] of [[137,267,21],[454,84,13],[892,119,19],[980,349,10],[81,625,16],[845,904,24],[458,958,11],[1043,692,13]]) gleam(x,y,r);
  c.restore();
}

export function compose(c:Ink, body:HTMLCanvasElement, stamp:(target:Ink)=>void,
  light:number, mirror:boolean, roll:number) {
  c.clearRect(0,0,side,side);
  drawBay(c,light);
  c.save();
  try {
    c.translate(side/2,light===transparent ? 540 : 555);
    const scale=light===transparent ? .73 : .645;
    c.scale(mirror ? -scale : scale,scale);
    c.rotate(roll*Math.PI/180);
    c.translate(-655.5,-564);
    c.imageSmoothingQuality="high";
    c.drawImage(body,0,0);
    stamp(c);
  } finally { c.restore(); }
}
