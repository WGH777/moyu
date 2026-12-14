<script setup lang="ts">
import { computed } from "vue";
import type { Face } from "./life";

const props = defineProps<{ face: Face; id: string }>();
const url = (key: string) => "url(#" + props.id + "-" + key + ")";
const eyes = [
  { key: "far", x: 232, y: 577, scale: .83, sign: -1 },
  { key: "near", x: 582, y: 673, scale: 1, sign: 1 },
];
const shut = computed(() => ["snug", "joy", "yawn", "sleep"].includes(props.face));
const mouths = {
  grin: "M305 652 Q362 697 422 679 C404 830 267 787 305 652Z",
  smile: "M312 687 Q343 741 394 705",
  frown: "M308 717 Q353 664 386 738",
  open: "M316 706 C329 635 404 663 385 724 C370 782 303 764 316 706Z",
  kiss: "M341 684 Q385 686 354 711 Q371 739 329 725",
  scared: "M295 714 Q306 641 362 682 Q425 682 408 753 Q357 714 295 714Z",
  yawn: "M298 699 C321 581 460 620 406 757 C369 852 269 804 298 699Z",
};
const mouth = computed(() => {
  switch (props.face) {
    case "normal": case "wink": case "star": return null;
    case "tears": case "grumpy": return "frown";
    case "puzzled": case "wow": return "open";
    case "startled": return "scared";
    case "dizzy": case "joy": return "grin";
    case "kiss": return "kiss";
    case "yawn": return "yawn";
    default: return "smile";
  }
});
</script>
<template>
  <defs>
    <radialGradient :id="id+'-soft'"><stop stop-color="white" offset=".77"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
    <mask :id="id+'-blend'" maskUnits="userSpaceOnUse" x="0" y="0" width="760" height="850">
      <ellipse cx="231" cy="574" rx="111" ry="130" transform="rotate(17 231 574)" :fill="url('soft')"/>
      <ellipse cx="585" cy="672" rx="158" ry="139" transform="rotate(17 585 672)" :fill="url('soft')"/>
    </mask>
    <radialGradient :id="id+'-lip'"><stop stop-color="#fff2e6" offset=".68"/><stop stop-color="#ffeadc" stop-opacity="0" offset="1"/></radialGradient>
    <radialGradient :id="id+'-blush'"><stop stop-color="#f73850" stop-opacity=".62"/><stop offset="1" stop-color="#ff5953" stop-opacity="0"/></radialGradient>
    <linearGradient :id="id+'-mouth'" x2="0" y2="1"><stop stop-color="#881b0d"/><stop offset=".48" stop-color="#de433d"/><stop offset="1" stop-color="#ffac94"/></linearGradient>
  </defs>
  <g v-for="eye in eyes" :key="eye.key">
    <rect :x="eye.sign < 0 ? 110 : 420" y="412" :width="eye.sign < 0 ? 245 : 330" height="410"
      :fill="url(eye.key+'-skin')" :mask="url('blend')" />
    <g v-if="!shut && !(face === 'wink' && eye.sign === 1) && face !== 'dizzy'" :class="['eye', eye.key, face]">
      <use :href="'#'+id+'-art'" :clip-path="url(eye.key)" />
    </g>
    <g :transform="'translate('+eye.x+' '+eye.y+') rotate(15) scale('+eye.scale+')'" stroke-linecap="round">
      <g class="lash" :class="{ closed: shut || (face==='wink' && eye.sign===1) }">
        <path :d="face==='joy' || face==='wink' || face==='yawn' ? 'M-91 21 Q-8 -63 91 18 Q-8 -27 -91 21' : 'M-92 0 Q0 84 94 0 Q0 43 -92 0'" stroke="#6e2917" stroke-width="13" fill="#61200e"/>
        <path :transform="'scale('+eye.sign+' 1)'" d="M74 9 l28 -4 M81 3 l14 -12" fill="none" stroke="#6e2917" stroke-width="10"/>
      </g>
      <path v-if="face==='star'" class="gleam" d="M-15 -96 Q0 -32 65 -17 Q5 1 -14 70 Q-28 0 -86 -15 Q-28 -29 -15 -96" fill="#fff8a9" stroke="#ffbd26" stroke-width="7"/>
      <g v-if="face==='dizzy'"><ellipse rx="88" ry="92" fill="#fffbdf"/><path d="M0 0 q7 -24 23 -7 c24 33 -42 59 -58 10 c-17 -66 86 -75 90 -8 c5 96 -135 92 -128 -4 C-70 -122 82 -115 84 3" stroke="#87391d" stroke-width="16" fill="none"/></g>
      <g :transform="'scale('+eye.sign+' 1)'">
        <path v-if="face==='grumpy'" d="M-80 -92 Q-20 -96 80 -148" fill="none" stroke="#6d220a" stroke-width="16"/>
        <path v-else-if="['tears','puzzled','startled'].includes(face)" d="M-82 -142 Q-47 -106 35 -113" fill="none" stroke="#a0471b" stroke-width="13"/>
        <path v-if="face==='tears'" d="M37 76 q35 -24 57 -14 q-12 19 3 51 c12 50 -49 47 -37 7 Q70 91 37 76" fill="#bcecff" stroke="white" stroke-width="6" opacity=".89"/>
      </g>
    </g>
  </g>
  <g v-if="mouth">
    <ellipse cx="355" cy="711" rx="79" ry="90" :fill="url('lip')"/>
    <path :d="mouths[mouth]" :fill="['smile','frown','kiss'].includes(mouth)?'none':url('mouth')" stroke="#b23926" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g v-if="['shy','kiss','snug','joy'].includes(face)" :fill="url('blush')">
    <ellipse cx="187" cy="695" rx="79" ry="62"/><ellipse cx="605" cy="819" rx="127" ry="71"/>
  </g>
</template>
<style scoped>
.eye { transform: translate(var(--look-x, 0px), var(--look-y, 0px)) scaleY(calc(var(--lid,1) * var(--blink,1) * var(--openness,1))); }
.eye.far { transform-origin: 231px 574px; }
.eye.near { transform-origin: 580px 673px; }
.drowsy { --openness:.46; }
.smug { --openness:.62; }
.shy { --openness:.72; }
.wow,.startled { --openness:1.1; }
.lash { opacity: var(--lash,0); }
.lash.closed { opacity: 1; }
.gleam { opacity: calc(1 - var(--lash,0)); }
</style>
