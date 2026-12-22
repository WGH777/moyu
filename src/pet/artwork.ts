import { finMargin } from "./finMotion.ts";
import { paintCoat } from "./coats.ts";
import { decorate } from "./outfitArt.ts";
import type { Outfit } from "./outfit.ts";

// The source crop ends halfway through the fan. Follow the painted rays at
// that edge instead of exposing its straight cut when the fish turns.
export const tail = { name: "tail", pivot: [962,720], box: [830,230,481,898],
  path: "M909 545 Q984 575 1028 400 L1078 240 H1276 V369 C1304 409 1300 477 1267 524 C1300 553 1303 624 1265 677 C1302 713 1306 806 1238 850 L1270 950 V1128 H918 L906 954 L894 926 L896 912 L836 891 Z" } as const;
export const parts = [
  tail,
  { name: "dorsal", pivot: [824,407], box: [490,0,570,610],
    path: "M546 0 H1052 L1035 370 Q989 545 920 603 L497 319 Z" },
  // Keep the painted shoulder behind the cheek. The uncovered edge otherwise
  // opens a gap where the pectoral fins fold in during a long embrace.
  { name: "left", pivot: [204,850], box: [0,690,242,327],
    path: "M0 694 L185 703 Q221 734 235 828 L241 995 L175 1009 H0 Z" },
  { name: "right", pivot: [645,935], box: [590,754,320,374],
    path: "M606 913 Q689 780 823 766 Q852 878 899 949 L897 1128 H625 L593 1050 Q590 981 606 913 Z" },
  { name: "torso", pivot: [540,625], box: [0,0,1020,1128],
    path: "M0 0 H558 L581 275 C752 286 892 421 947 564 C988 663 970 746 932 824 Q917 888 876 930 Q814 839 658 909 L618 921 Q614 1005 642 1057 L650 1128 H166 L175 973 Q229 931 222 849 Q118 796 97 710 H0 Z" },
] as const;
export type Part = typeof parts[number];

// The live rig and the camera share the same clips, fin padding, dyes and
// ornament order. Apply decoration before any bends or mirrored copies.
export function paintTile(tile:HTMLCanvasElement, part:Part, painted:CanvasImageSource,
  outfit:Outfit, bitmapScale:number, clip:Path2D) {
  const [x, y, width, cropHeight] = part.box;
  const margin = finMargin[part.name];
  const height = cropHeight + 2 * margin;
  const cols = Math.ceil(width * bitmapScale), rows = Math.ceil(height * bitmapScale);
  if (tile.width !== cols) tile.width = cols;
  if (tile.height !== rows) tile.height = rows;
  const ctx = tile.getContext("2d");
  if (!ctx) throw new Error("无法装配鱼鳍");
  ctx.clearRect(0,0,cols,rows);
  ctx.save();
  if (bitmapScale < 1) ctx.imageSmoothingQuality = "high";
  ctx.scale(cols / width, rows / height);
  ctx.translate(-x, margin - y);
  ctx.clip(clip);
  ctx.drawImage(painted, 0, 0, 1311, 1128);
  decorate(ctx,part.name,outfit);
  ctx.restore();
  return ctx;
}

// Flatten only the visible page, or one full-resolution portrait. Keep one
// palette and one temporary tile alive at a time, never a second live rig.
export function paintStills(image:HTMLImageElement, jobs:{set:Outfit; canvas:HTMLCanvasElement}[]) {
  const tile=document.createElement("canvas");
  const clips=parts.map(p=>new Path2D(p.path));
  // For cards sample at 437 × 376. The mask coordinates stay in original units.
  const units=jobs.every(job=>job.canvas.width<=437) ? 3 : 1;
  try {
    for (const coat of new Set(jobs.map(job=>job.set.coat))) {
      const painted=paintCoat(image,coat,units);
      if (coat && painted===image) throw new Error("无法调色");
      try {
        for (const {set,canvas} of jobs) {
          if (set.coat!==coat) continue;
          const ctx=canvas.getContext("2d");
          if (!ctx) throw new Error("无法绘制装扮");
          const scale=canvas.width/1311;
          ctx.clearRect(0,0,canvas.width,canvas.height);
          for (const [i,part] of parts.entries()) {
            paintTile(tile,part,painted,set,scale,clips[i]);
            const [x,y,w,h]=part.box, pad=finMargin[part.name];
            ctx.drawImage(tile,x*scale,(y-pad)*scale,w*scale,(h+2*pad)*scale);
          }
        }
      } finally {
        if (painted instanceof HTMLCanvasElement) painted.width=painted.height=0;
      }
    }
  } finally {
    tile.width=tile.height=0;
  }
}
