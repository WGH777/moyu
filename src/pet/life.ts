import type { Moment } from "./bayStories";
import { details, type Details } from "./outfit.ts";
import type { Signal } from "./signals";
import { isHabit, type Habit } from "./habits.ts";
// These are poses, not a strip of 16 frames. Playback samples real elapsed time.
export const faces = {
  joy: "大笑", snug: "满足", puzzled: "疑惑", tears: "委屈",
  wink: "眨眼", shy: "害羞", wow: "惊喜", grumpy: "气鼓鼓",
  kiss: "飞吻", drowsy: "犯困", dizzy: "晕乎乎", star: "星星眼",
  smug: "得意", startled: "受惊", yawn: "哈欠", sleep: "熟睡",
} as const;
export type Expression = keyof typeof faces;
export type Face = Expression | "normal" | "echo";
// A story belongs to one fresh interaction. The conversation topic may
// outlive it, but is never enough to replay it on its own.
export const quietStories = {
  pocketWarmth: { moment: "pet", title: "藏好摸摸" },
  oneMoreBubble: { moment: "bubbles", title: "第六颗泡泡" },
  inspectBell: { moment: "meal", title: "谁的铃铛" },
} as const satisfies Record<string, { moment: Moment; title: string }>;
export type QuietStory = keyof typeof quietStories | Habit;
export const storyDuration = 3000;
export function isStory(face: string): face is QuietStory {
  return isHabit(face) || Object.prototype.hasOwnProperty.call(quietStories, face);
}
export type IdleFace = Face | QuietStory | Signal;
export const expressions = Object.keys(faces) as Expression[];
export const stories: Record<Expression, string> = {
  joy: "嘿嘿，被你逗笑啦！", snug: "再摸一下嘛～", puzzled: "咦？刚才有泡泡吗？", tears: "借我靠一小会儿。",
  wink: "嘘，咱俩的小秘密！", shy: "我才没有脸红呢。", wow: "哇！好大一颗！", grumpy: "哼，给我三秒消气。",
  kiss: "啵！送你一颗好运泡泡。", drowsy: "眼皮有点重了…", dizzy: "小鱼转圈圈…", star: "你也太棒了吧！",
  smug: "今天的摸鱼冠军！", startled: "哎呀，好快！", yawn: "哈啊～一起歇一歇？", sleep: "呼噜…咕噜…",
};
export const holdMs = 220;
export const blinkDurationMs = 350;
export function blinkAt(ms: number) {
  // Open hold, upper lid sweep, closed hold and a slower return.
  if (ms < 120 || ms >= blinkDurationMs) return 1;
  if (ms >= 175 && ms <= 250) return 0;
  const t = ms < 175 ? (175 - ms) / 55 : (ms - 250) / 100;
  return t * t * (3 - 2 * t);
}

// One quiet two-beat gesture before sleep. Only the pet's last activity
// shapes the gesture. Nothing here attempts to infer a person's mood.
const idleGestures: Record<Moment, readonly [Face, Face]> = {
  shell: ["puzzled", "shy"],
  bubbles: ["puzzled", "smug"],
  meal: ["smug", "shy"],
  pet: ["wink", "snug"],
  circle: ["wink", "shy"],
};
export function idleAt(ms: number, last: Moment = "shell", story?: QuietStory, skipGesture = false): IdleFace {
  if (ms >= 92000) return "sleep";
  if (ms >= 89600) return "yawn";
  if (ms >= 81000) return "drowsy";
  if (skipGesture || ms < 42000 || ms >= 42000 + storyDuration) return "normal";
  // A sustained stroke can happen between two care events. Its gesture
  // does not change the conversation topic or need a new point.
  if (story && (isHabit(story) || quietStories[story].moment === last)) return story;
  const gesture = idleGestures[last];
  return gesture[ms < (gesture[0] === "wink" ? 43100 : 43800) ? 0 : 1];
}

export function inside(mask: ImageData, x: number, y: number) {
  if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return false;
  const pixel = Math.floor(y * mask.height) * mask.width + Math.floor(x * mask.width);
  return mask.data[4 * pixel + 3] >= 64;
}

export function constrain(value: number, extent: number, size: number) {
  const limit = Math.max(0, (extent - size) / 2);
  return Math.max(-limit, Math.min(limit, value));
}

export function fresh() {
  return { name: "团团", points: 0, meals: 0, lastMeal: 0, lastCare: 0,
    theme: 0, coat: 0, quiet: false, sound: false, size: 1 };
}
export type Profile = ReturnType<typeof fresh> & { decor?:Details };
export const storageKey = "moyu.tuantuan.v1";
export function cleanName(value: string) {
  return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim()).slice(0, 8).join("") || "团团";
}
export function restore(raw: string | null, now: number): Profile {
  const p:Profile = fresh();
  try {
    const obj = JSON.parse(raw ?? "null");
    if (!obj || typeof obj !== "object") return p;
    if (typeof obj.name === "string") p.name = cleanName(obj.name);
    const decor = details(obj.decor);
    if (decor) p.decor = decor;
    for (const key of ["points", "meals", "lastMeal", "lastCare", "theme", "coat"] as const) {
      const v = obj[key];
      const max = key === "theme" || key === "coat" ? 2 : key.startsWith("last") ? now : 999999;
      if (Number.isSafeInteger(v) && v >= 0 && v <= max) p[key] = v;
    }
    if ([0.8, 1, 1.12].includes(obj.size)) p.size = obj.size;
    p.sound = obj.sound === true;
    p.quiet = obj.quiet === true;
  } catch { /* Broken saves start a local session with safe defaults. */ }
  return p;
}

export function growth(points: number) {
  return { level: 1 + Math.floor(points / 20), progress: points % 20 };
}

export function care(p: Profile, action: "meal" | "pet" | "play", now: number) {
  const meal = action === "meal";
  const last = meal ? p.lastMeal : p.lastCare;
  const wait = last > 0 ? Math.ceil((last + (meal ? 60000 : 5000) - now) / 1000) : 0;
  if (wait > 0) return { wait, earned: 0 };
  if (meal) {
    p.lastMeal = now;
    p.meals = Math.min(999999, p.meals + 1);
  } else p.lastCare = now;
  const earned = Math.min(999999 - p.points, meal ? 3 : action === "play" ? 2 : 1);
  p.points += earned;
  return { wait: 0, earned };
}
