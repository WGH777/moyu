import { blinkAt, blinkDurationMs, isStory } from "./life.ts";
import { isSignal } from "./signals.ts";
import type { ActingFace, Pose } from "./choreography.ts";

export function createNaturalBlink() {
  let age = Infinity;
  const scripted = (face: ActingFace) => face === "wink" || isStory(face) || isSignal(face) || face === "shy" || face === "echo" || face === "nuzzle"
    || face === "drowsy" || face === "yawn" || face === "sleep";
  function request(face: ActingFace) {
    if (!scripted(face)) age = 0;
  }
  function step(face: ActingFace, dt: number) {
    // The timer can fire just before a wink. Drop its open hold before
    // advancing, even on a slow frame. Never snap a moving lid back open.
    if (scripted(face) && blinkAt(age) === 1) age = Infinity;
    age += dt;
    return blinkAt(age);
  }
  return {
    request, step, reset: () => { age = Infinity; },
    get active() { return age < blinkDurationMs; },
  };
}

// Only the face canvas can be reused. The fins, bell and breathing keep
// moving. When both lids are closed neither gaze nor blinks affect the image.
export function closedFaceCache(scale = 1) {
  let previous:Pose|undefined;
  // Keep full-resolution rendering exact. On small canvases accumulate
  // jaw motion against the last painted pose, including a final closure.
  const tolerance = scale < 1 ? .35 / scale : 0;
  return (p:Pose) => {
    if (p.far!==0 || p.near!==0 || p.tears!==0 || p.star!==0 || p.spiral!==0) {
      previous=undefined;
      return false;
    }
    if (previous && previous.arch===p.arch && previous.brow===p.brow
      && previous.blush===p.blush && previous.width===p.width
      && (previous.gape===p.gape || (p.gape>0 && previous.gape>0 && Math.abs(p.gape-previous.gape)<tolerance))
      && previous.bend===p.bend && previous.pout===p.pout) return true;
    // The animation engine updates a single mutable Pose.
    previous={...p};
    return false;
  };
}
