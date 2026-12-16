import type { PerformanceCue } from "./listening.ts";
import type { ActingFace } from "./choreography.ts";

// One acknowledgement, a short reaction, then leave room for the next line.
// No infinite excited loop, periodic reminder or feeding reward for sharing.
export function responsePose(action:PerformanceCue, ms:number, reduced=false):ActingFace {
  if (action==="hug") return "embrace";
  if (action==="hush") return "still";
  if (action==="safety") return "attentive";
  if (!reduced && ms<380) return "attentive";
  if (!reduced && ms>5200) return "attentive";
  switch (action) {
    case "listen": return !reduced && ms<1450 ? "nod" : "attentive";
    case "tell": return !reduced && ms<2150 ? "puzzled" : "shy";
    case "comfort": return !reduced && ms>2700 ? "still" : "tender";
    case "boost": return !reduced && ms>1750 ? "wink" : "star";
    case "celebrate": return !reduced && ms>2200 ? "snug" : "joy";
    case "grumble": return !reduced && ms<1600 ? "grumpy" : "smug";
  }
}

// The same wordless pause follows every conversation. Only elapsed play time
// matters here, so neither the text nor a mood is needed after closing.
export function settlingPose(elapsed:number):ActingFace|undefined {
  return elapsed < 0 || elapsed >= 24000 ? undefined : "still";
}
