import type { Pose } from "./choreography.ts";

// Only the face canvas can be reused. The fins, bell and breathing keep
// moving. When both lids are closed neither gaze nor blinks affect the image.
export function closedFaceCache() {
  let previous:Pose|undefined;
  return (p:Pose) => {
    if (p.far!==0 || p.near!==0 || p.tears!==0 || p.star!==0 || p.spiral!==0) {
      previous=undefined;
      return false;
    }
    if (previous && previous.arch===p.arch && previous.brow===p.brow
      && previous.blush===p.blush && previous.width===p.width && previous.gape===p.gape
      && previous.bend===p.bend && previous.pout===p.pout) return true;
    // The animation engine updates a single mutable Pose.
    previous={...p};
    return false;
  };
}
