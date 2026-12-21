import { coats } from "./coats.ts";

// Append, don't reorder. The numeric slots are the only saved appearance data.
export const wardrobe = {
  coat: { label:"鱼色", options:coats },
  tail: { label:"尾鳍", options:[
    { name:"原色", swatch:"" },
    { name:"暮紫", swatch:"linear-gradient(135deg,#ffb497,#df6dbe 46%,#7652cc)" },
    { name:"碧浪", swatch:"linear-gradient(135deg,#fff1ba,#4edccc 46%,#2368c2)" },
    { name:"蜜糖", swatch:"linear-gradient(135deg,#ffc8bd,#ff9938 46%,#ffe869)" },
  ] },
  pattern: { label:"花纹", options:[
    { name:"素色" }, { name:"星砂" }, { name:"浪花" }, { name:"樱瓣" },
  ] },
  charm: { label:"饰品", options:[
    { name:"不戴" }, { name:"海星" }, { name:"贝珠" }, { name:"丝结" },
  ] },
} as const;
export type Slot = keyof typeof wardrobe;
export type Outfit = Readonly<Record<Slot,number>>;
export type Details = Omit<Outfit,"coat">;
export const original:Outfit = Object.freeze({coat:0,tail:0,pattern:0,charm:0});
export const slots:Slot[] = ["coat","tail","pattern","charm"];

function valid(slot:Slot, index:unknown):index is number {
  return typeof index === "number" && Number.isInteger(index) &&
    index >= 0 && index < wardrobe[slot].options.length;
}
export function isOutfit(value:Outfit) {
  return slots.every(slot => valid(slot,value[slot]));
}
export function sameOutfit(a:Outfit, b:Outfit) {
  return slots.every(slot => a[slot] === b[slot]);
}
export function sameDetails(a:Details, b:Details) {
  return a.tail === b.tail && a.pattern === b.pattern && a.charm === b.charm;
}

export function needsPaint(part:string, before:Outfit, next:Outfit) {
  if (before.coat !== next.coat) return true;
  if (part === "tail") return before.tail !== next.tail;
  if (part === "dorsal") return before.pattern !== next.pattern;
  if (part === "torso") return before.pattern !== next.pattern || before.charm !== next.charm;
  return false;
}

// Read the three local slots independently. Never copy arbitrary properties,
// URLs, or labels from a save or a preview into the persisted profile.
export function details(value:unknown):Details | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const {tail,pattern,charm} = value as Partial<Details>;
  const selected = {
    tail:valid("tail",tail) ? tail : 0,
    pattern:valid("pattern",pattern) ? pattern : 0,
    charm:valid("charm",charm) ? charm : 0,
  };
  return sameDetails(selected,original) ? undefined : selected;
}
export function worn(profile:{coat:number; decor?:Details}):Outfit {
  return Object.freeze({...original,...profile.decor,coat:profile.coat});
}
