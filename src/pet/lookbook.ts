import { isOutfit, slots, wardrobe, type Outfit } from "./outfit.ts";

// v1 fixes the four radices even if the fitting room gains more options later.
// 0 is a valid favourite (the untouched painting). No profile or image data.
export const lookKey = "moyu.tuantuan.looks.v1";
export const capacity = 3 * 4 * 4 * 4;
export function lookId(set:Outfit) {
  const {coat,tail,pattern,charm} = set;
  if (!isOutfit(set) || coat>=3 || tail>=4 || pattern>=4 || charm>=4) throw new RangeError("无效装扮");
  return ((coat*4 + tail)*4 + pattern)*4 + charm;
}
function validId(id:unknown):id is number {
  return typeof id==="number" && Number.isInteger(id) && id>=0 && id<capacity;
}
export function unpack(id:number):Outfit {
  if (!validId(id)) throw new RangeError("无效编号");
  return { coat:id>>6, tail:(id>>4)&3, pattern:(id>>2)&3, charm:id&3 };
}
export function describe(set:Outfit) {
  return slots.map(key => wardrobe[key].options[set[key]].name).join(" · ");
}

// The nine combinations from the fitting-room colour sheet, in reading order.
export const suggestions = ([
  [0,1,1,3,"暮星"], [0,2,2,1,"浪尖"], [0,3,3,2,"桃酥"],
  [1,1,2,2,"云贝"], [1,2,1,3,"星愿"], [1,3,3,1,"樱糖"],
  [2,1,3,1,"紫藤"], [2,2,2,2,"潮汐"], [2,3,1,3,"流金"],
] as const).map(([coat,tail,pattern,charm,title]) => ({
  id:lookId({coat,tail,pattern,charm}), title,
}));

type Access = () => Pick<Storage,"getItem"|"setItem"|"removeItem">;
const here:Access = () => localStorage;
export type Book = {
  raw:string | null | undefined;
  status:"ready"|"invalid"|"blocked";
  ids:readonly number[];
};
export function readBook(access:Access=here):Book {
  let raw:string|null;
  try { raw = access().getItem(lookKey); }
  catch { return {raw:undefined,status:"blocked",ids:[]}; }
  if (raw===null) return {raw,status:"ready",ids:[]};
  // Bound parsing, including hostile or legacy data. Only an explicit clear
  // can replace an unrecognised record.
  if (raw.length <= capacity*4+1) {
    try {
      const ids:unknown = JSON.parse(raw);
      if (Array.isArray(ids) && ids.length<=capacity && ids.every(validId) && new Set(ids).size===ids.length)
        return {raw,status:"ready",ids};
    } catch { /* keep the original bytes */ }
  }
  return {raw,status:"invalid",ids:[]};
}

export type Edit = {add:number} | {remove:number} | "clear";
export function editBook(seen:Book, action:Edit, access:Access=here):{
  book:Book; result:"blocked"|"invalid"|"stale"|"same"|"changed";
} {
  const book=readBook(access);
  if (book.status==="blocked") return {book,result:"blocked"};
  if (book.raw!==seen.raw) return {book,result:"stale"};
  const clearing=action==="clear";
  if (!clearing && (book.status!=="ready" || !validId("add" in action ? action.add : action.remove)))
    return {book,result:"invalid"};
  let ids:readonly number[]=[];
  if (!clearing) {
    if ("add" in action) {
      if (book.ids.includes(action.add)) return {book,result:"same"};
      ids=[action.add,...book.ids];
    } else {
      if (!book.ids.includes(action.remove)) return {book,result:"same"};
      ids=book.ids.filter(id=>id!==action.remove);
    }
  }
  const raw=ids.length ? JSON.stringify(ids) : null;
  try {
    if (raw===null) access().removeItem(lookKey);
    else access().setItem(lookKey,raw);
    return {book:{raw,status:"ready",ids},result:"changed"};
  } catch { return {book,result:"blocked"}; }
}
