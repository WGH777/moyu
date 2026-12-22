import type { Area } from "./touchAreas";

// One replaceable cue within the current stroke. No coordinates, counters,
// per-user profiles or history are required to select the next idle gesture.
export const habits = {
  tidyFlower: { title:"理理小花", icon:"flower", areas:["head","dorsal"] },
  stifleLaugh: { title:"忍住不笑", icon:"faces", areas:["cheek","belly"] },
  cheekyTail: { title:"尾巴别闹", icon:"tail", areas:["tail"] },
  bellEcho: { title:"听听回声", icon:"bell", areas:["bell"] },
} as const satisfies Record<string,{title:string;icon:string;areas:readonly Area[]}>;
export type Habit = keyof typeof habits;

export function isHabit(key:unknown): key is Habit {
  return typeof key==="string" && Object.prototype.hasOwnProperty.call(habits,key);
}

const byArea = new Map<Area,Habit>();
for (const key of Object.keys(habits) as Habit[]) {
  for (const area of habits[key].areas) byArea.set(area,key);
}
export const habitFor = (area:Area) => byArea.get(area);
export const lingerMs = 700;
