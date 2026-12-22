// The order is part of the v1 save format. Slot 0 always uses the untouched
// painting. All palettes operate on the first-party art at assembly time.
export const coats = [
  { name:"金橘", swatch:"linear-gradient(140deg,#fff1b5,#ffa131 48%,#ff816c)" },
  { name:"樱雪", swatch:"linear-gradient(140deg,#fff3dd,#ffa7bf 48%,#bb457a)" },
  { name:"青瓷", swatch:"linear-gradient(140deg,#fbffdb,#68d8cc 48%,#207fa2)" },
] as const;

type Ramp = readonly (readonly [number,number,number])[];
const petals: Ramp = [
  [78,24,54],[134,34,77],[180,51,92],[211,68,111],[241,92,132],
  [255,135,152],[255,180,184],[255,218,205],[255,251,230],
];
const glaze: Ramp = [
  [17,39,75],[19,68,105],[25,93,127],[28,122,144],[29,155,163],
  [55,188,185],[106,218,200],[190,241,218],[255,254,225],
];
function lookup(ramp:Ramp) {
  const data = new Uint8ClampedArray(256*3);
  for(let i=0;i<256;i++) {
    const j = i >> 5, t = (i%32)/32;
    for(let c=0;c<3;c++) data[i*3+c] = ramp[j][c]*(1-t) + ramp[j+1][c]*t;
  }
  return data;
}
const colors = [null,lookup(petals),lookup(glaze)];
function feather(d:number) {
  const t = Math.max(0, Math.min(1, (d-.76)*2.65));
  return t*t*(3-2*t);
}

// Feather around the original warm cheeks, the gold flower and the bell.
// Coordinates are shared with the 1311 × 1128 rig. No image files are modified.
export function coatAmount(x:number,y:number) {
  const dx=x-430, dy=y-612;
  const u=(dx*.966+dy*.259)/365, v=(dy*.966-dx*.259)/308;
  const face=feather(u*u+v*v);
  const flower=feather(((x-472)/110)**2 + ((y-387)/101)**2);
  const bell=feather(((x-339)/116)**2 + ((y-995)/109)**2);
  return Math.min(face,flower,bell);
}
export function tint(data:Uint8ClampedArray, width:number, coat:number, units=1) {
  const palette=colors[coat];
  if (!palette) return;
  for(let i=0; i<data.length; i+=4) {
    if (!data[i+3]) continue;
    const r=data[i],g=data[i+1],b=data[i+2];
    const chroma=Math.max(r,g,b)-Math.min(r,g,b);
    if (chroma<=4) continue;
    const amt=coatAmount(i/4%width*units, Math.floor(i/4/width)*units)*Math.min(1,(chroma-4)/22);
    if (!amt) continue;
    const j=((r*55+g*160+b*41)>>8)*3;
    data[i]=r+(palette[j]-r)*amt;
    data[i+1]=g+(palette[j+1]-g)*amt;
    data[i+2]=b+(palette[j+2]-b)*amt;
  }
}

export function paintCoat(image:HTMLImageElement, coat:number, units=1) {
  if (!colors[coat]) return image;
  const source=document.createElement("canvas");
  source.width=image.naturalWidth/units;
  source.height=image.naturalHeight/units;
  const ctx=source.getContext("2d",{willReadFrequently:true});
  if (!ctx) return image;
  ctx.drawImage(image,0,0,source.width,source.height);
  const pixels=ctx.getImageData(0,0,source.width,source.height);
  tint(pixels.data,source.width,coat,units);
  ctx.putImageData(pixels,0,0);
  return source;
}
