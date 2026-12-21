import { ref } from "vue";
import type { SwimPose } from "./swimming.ts";

// A single in-place turn on the existing fin and tail rig. The mini preview
// borrows the fish's foreground time and never starts a swimming session.
export const turnMs = 3200;
export const moves = { turn:"转个身", wink:"眨眨眼", kiss:"飞个吻" };

// Both tracks use the rig's draw clock. Only transitions touch Vue state.
// Starting a wink mid-turn must not snap the body back to its resting angle.
export function useFittingMoves() {
  const turning = ref(false);
  const face = ref<"normal" | "wink" | "kiss">("normal");
  let turnTime = 0, faceTime = 0;
  function stop() {
    turning.value = false;
    face.value = "normal";
  }
  function play(move:keyof typeof moves) {
    if (move === "turn") {
      if (!turning.value) turnTime = 0;
      turning.value = true;
    } else {
      faceTime = 0;
      face.value = face.value === move ? "normal" : move;
    }
  }
  function step(ms:number) {
    if (face.value !== "normal") {
      faceTime += ms;
      if (faceTime >= 1950) face.value = "normal";
    }
    if (!turning.value) return;
    turnTime += ms;
    if (turnTime < turnMs) return tryTurn(turnTime);
    turning.value = false;
  }
  return { turning, face, play, step, stop };
}

function rise(ms:number, start:number, end:number) {
  const t = Math.max(0,Math.min(1,(ms-start)/(end-start)));
  return (1-Math.cos(t*Math.PI))*.5;
}
export function tryTurn(ms:number):SwimPose {
  const turn = rise(ms,260,1180) - rise(ms,2070,3020);
  const look = rise(ms,0,360) - rise(ms,1610,2220);
  const active = rise(ms,0,320) - rise(ms,2520,turnMs);
  const bank = Math.sin(Math.PI*turn) * (ms<1600?1:-1);
  return {
    gazeX:look*.92-(rise(ms,1640,2030)-rise(ms,2520,turnMs))*.7,
    gazeY:-.28*active,
    drive:.28*active+.56*Math.abs(bank), beat:ms*.008,
    turn, bank, pitch:bank*6,
    wave:Math.sin(Math.PI*rise(ms,1140,1910)),
    brake:.65*Math.sin(Math.PI*rise(ms,860,1410)),
  };
}
