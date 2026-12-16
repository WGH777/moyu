<script setup lang="ts">
// Sample both lobes in mirror order from the tip, re-spacing the pearls by
// arc length so they don't pile up at the two cusps of the heart.
const outline = Array.from({length:121}, (_,i) => {
  const t = Math.PI * (1 - i / 120);
  return {x: 93 * Math.sin(t) ** 3,
    y: -5.8 * (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t) + 2.5)};
});
const lengths = [0];
for (let i = 1; i < outline.length; i++) {
  const p = outline[i], prev = outline[i-1];
  lengths.push(lengths[i-1] + Math.hypot(p.x - prev.x, p.y - prev.y));
}
const pearls = Array.from({length:36}, (_, i) => {
  const n = Math.min(i, 36-i);
  const point = outline[lengths.findIndex(v => v >= lengths[120] * (n / 18))];
  return { x:i > 18 ? -point.x : point.x, y:point.y, delay:n * .032 };
});
const wire = pearls.map(p => p.x+','+p.y).join(' ');
</script>

<template>
  <svg class="pearls" aria-hidden="true" viewBox="-100 -100 200 200" fill="none">
    <defs>
      <radialGradient id="peach" cx=".43" cy=".4" r=".64">
        <stop stop-color="#fff4c6"/><stop offset=".5" stop-color="#ffb3ab"/><stop offset="1" stop-color="#ff547e"/>
      </radialGradient>
    </defs>
    <g class="glint">
      <polygon :points="wire" stroke="#fffbe1" stroke-width="2.4" stroke-linejoin="round"/>
      <path v-for="pos in ['-88 -67','58 68','90 -60','-67 53']" :key="pos" :transform="'translate('+pos+')'"
        d="M0 -12 Q0 -2 8 0 Q0 2 0 12 Q0 2 -8 0 Q0 -2 0 -12" fill="#fffbdc"/>
    </g>
    <g v-for="(p,i) in pearls" :key="i" class="pearl"
      :style="{'--x-end':p.x+'px','--y-end':p.y+'px',animationDelay:p.delay+'s'}">
      <circle :r="i%3 ? 5 : 6.5" fill="url(#peach)" stroke="#fff9ea" stroke-width=".9"/>
      <circle cx="-1.8" cy="-2" r="1.55" fill="white"/>
    </g>
  </svg>
</template>

<style scoped>
.pearls {position:absolute;pointer-events:none;left:21%;top:8%;width:43%;overflow:visible;transform:translate(-50%,-50%);--mouth-x:12px;--mouth-y:214px}
.pearls.pearl-ring {left:50%;top:49%;width:min(205%,calc(89vw / var(--depth,1)),calc(92cqh / var(--depth,1)));--mouth-x:-24px;--mouth-y:14px}
.pearl {animation:blossom 3.45s both}
.glint {filter:drop-shadow(0 0 3px #ff647e);animation:glimmer 3.35s .25s both}
@keyframes blossom {
  0% {opacity:0;transform:translate(var(--mouth-x),var(--mouth-y)) scale(.2)}
  9% {opacity:.95}
  35%,74% {opacity:1;transform:translate(var(--x-end),var(--y-end))}
  100% {opacity:0;transform:translate(var(--x-end),calc(var(--y-end) - 25px)) scale(.68)}
}
@keyframes glimmer {0%,30%,100%{opacity:0}45%,75%{opacity:1}}
</style>
