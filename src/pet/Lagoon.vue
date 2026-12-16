<script setup lang="ts">
const rocks = [
  [12,848,1.5],[85,890,.65],[230,861,1],[329,903,.6],[440,875,.36],
  [1133,882,.56],[1285,855,.76],[1442,876,1.4],[1522,837,1.8],[1252,892,.35],
];
const kelp = [[12,846,1.25,-17],[35,861,1.1,24],[147,875,.67,33],
  [1600,868,1.28,14],[1530,846,1.03,-28],[1410,877,.63,-42]];
const plants = [[0,797,1.3],[192,787,.85],[336,804,.46],[1192,771,.72],[1435,762,1.14],[1540,778,1.32]];
</script>
<template>
  <div class="lagoon" aria-hidden="true">
    <svg viewBox="0 0 1600 950" preserveAspectRatio="none" class="scenery">
      <defs>
        <linearGradient id="sea" x2="0" y2="1">
          <stop stop-color="#7be4e4"/><stop offset=".22" stop-color="#66dbe2"/>
          <stop offset=".69" stop-color="#3bb8d1"/><stop offset="1" stop-color="#238bb5"/>
        </linearGradient>
        <radialGradient id="sun" cx=".44" cy="0" r=".92">
          <stop stop-color="#fbfff2" stop-opacity=".94"/><stop offset=".38" stop-color="#c0fffa" stop-opacity=".54"/><stop offset="1" stop-color="#39ddd7" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="ray" x2=".1" y2="1"><stop stop-color="white" stop-opacity=".36"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
        <linearGradient id="leaf" x2=".8" y2=".85"><stop stop-color="#91eed1"/><stop offset=".33" stop-color="#36c6ae"/><stop offset="1" stop-color="#05778b"/></linearGradient>
        <linearGradient id="coral" x2=".25" y2="1"><stop stop-color="#ffdbad"/><stop offset=".3" stop-color="#ff9e8a"/><stop offset="1" stop-color="#db627c"/></linearGradient>
        <linearGradient id="sand" x2=".03" y2="1"><stop stop-color="#f8f6d4"/><stop offset="1" stop-color="#ffd6a9"/></linearGradient>
        <linearGradient id="rock" x2=".2" y2="1"><stop stop-color="#95dccb"/><stop offset=".25" stop-color="#58b6b4"/><stop offset="1" stop-color="#276989"/></linearGradient>
        <g id="shoal"><path d="M0 0 Q31 -32 76 0 Q32 32 0 0 M65 0 L95 -18 Q86 0 95 18Z"/></g>
        <g id="kelp">
          <path d="M0 0 C-92 -111 41 -153 -37 -308 C-120 -470 51 -419 25 -293 C-10 -157 78 -139 0 0" fill="url(#leaf)"/>
          <path d="M1 -13 C-35 -111 23 -178 -4 -292 Q-12 -337 -39 -372" fill="none" stroke="#e7ffcc" stroke-width="4" opacity=".29"/>
        </g>
        <g id="sprig" fill="currentColor">
          <path d="M0 0 Q-44 -51 -37 -125 Q-28 -171 -7 -104 L7 -64 Q10 -180 45 -162 Q75 -146 28 -58 Q89 -132 99 -96 Q100 -74 30 0"/>
        </g>
        <g id="branch" fill="none" stroke="url(#coral)" stroke-width="20" stroke-linecap="round">
          <path d="M0 0 Q-12 -56 3 -101 T-5 -197 M-1 -90 Q-42 -110 -43 -140 L-42 -170 M0 -119 Q50 -134 52 -182 M-4 -42 Q-79 -72 -79 -128 M-5 -39 Q51 -50 54 -94 L59 -107 M-46 -119 Q-77 -134 -70 -159 M39 -64 Q90 -72 91 -111"/>
        </g>
        <g id="stone"><ellipse cy="6" rx="83" ry="15" fill="#73575d" opacity=".2"/><path fill="url(#rock)" d="M-78 -9 Q-72 -66 -9 -65 Q48 -73 75 -21 Q86 9 37 9 Q-83 18 -78 -9"/><path d="M-50 -40 Q-29 -57 5 -53" stroke="#c8ffea" opacity=".5" stroke-width="7" stroke-linecap="round" fill="none"/></g>
      </defs>
      <rect width="1600" height="950" fill="url(#sea)"/><rect width="1600" height="950" fill="url(#sun)"/>
      <g fill="url(#ray)" opacity=".8">
        <path d="M380 0 H497 L64 740 H-135Z M528 0 H565 L266 712 H163Z M651 0 H805 L610 827 H321Z M867 0 H901 L915 659 H789Z M963 0 H1080 L1400 752 H1147Z M1111 0 H1144 L1586 715 H1489Z"/>
      </g>
      <path d="M0 68 Q120 31 301 57 T625 48 T970 39 T1293 62 T1600 50 V0 H0Z" fill="#faffef" opacity=".37"/>
      <path d="M0 88 Q93 118 300 76 T650 70 T950 47 T1277 75 T1600 71 V0 H0Z" fill="white" opacity=".24"/>
      <path d="M0 67 Q210 24 398 54 T754 43 T1112 48 T1468 50 T1700 55" stroke="white" stroke-width="5" opacity=".53" fill="none"/>
      <g fill="#1d89a9" opacity=".22">
        <use href="#shoal" transform="translate(332 309) scale(-.73 .73)"/><use href="#shoal" transform="translate(236 253) scale(-.44 .44)"/>
        <use href="#shoal" transform="translate(218 353) scale(-.5 .5)"/><use href="#shoal" transform="translate(1198 504) scale(.62)"/>
        <use href="#shoal" transform="translate(1306 453) scale(.93)"/><use href="#shoal" transform="translate(1348 546) scale(.48)"/>
      </g>
      <path d="M0 483 Q127 438 159 596 Q299 541 344 683 Q530 616 650 758 Q817 681 981 740 Q1124 578 1258 652 Q1432 469 1600 535 V950 H0" fill="#187eac" opacity=".16"/>
      <g opacity=".4" color="#168fa7"><use v-for="[x,y,s] in plants" :key="x" href="#sprig" :transform="'translate('+x+' '+y+') scale('+s+')'"/></g>
      <path d="M0 664 Q135 561 360 738 Q508 802 781 786 Q1044 727 1194 748 Q1424 602 1600 636 V950 H0" fill="#207da6" opacity=".31"/>
      <path d="M0 720 Q254 701 572 823 Q990 863 1247 781 Q1436 713 1600 734 V950 H0" fill="#7ee1d4" opacity=".7"/>
      <path d="M0 803 Q199 763 456 824 T1000 845 Q1207 851 1432 785 Q1530 770 1600 789 V950 H0" fill="url(#sand)"/>
      <path d="M0 896 Q376 800 728 911 Q1187 986 1600 810 V950 H0" fill="#fff5cf" opacity=".62"/>
      <g fill="#dfaf84" opacity=".54"><ellipse v-for="n in 56" :key="n" :cx="n*137%1600" :cy="870+n*73%80" :rx="n%6+1" :ry="n%3+1"/></g>
      <use v-for="[x,y,s,r] in kelp" :key="x" href="#kelp" :transform="'translate('+x+' '+y+') rotate('+r+') scale('+s+')'"/>
      <use href="#branch" transform="translate(235 844) rotate(12) scale(.92)"/>
      <use href="#branch" transform="translate(1434 846) rotate(9) scale(1.15)"/>
      <g color="#118990"><use href="#sprig" transform="translate(48 841) rotate(22) scale(1.38)"/><use href="#sprig" transform="translate(1550 847) scale(-1.38 1.3)"/></g>
      <g color="#54c9ad"><use href="#sprig" transform="translate(276 863) rotate(28) scale(.65)"/><use href="#sprig" transform="translate(1349 856) scale(-.78 .66)"/></g>
      <use v-for="[x,y,s] in rocks" :key="x" href="#stone" :transform="'translate('+x+' '+y+') scale('+s+')'"/>
      <path transform="translate(362 878) rotate(14)" d="M0 -34 Q5 -40 11 -10 L39 -10 Q44 -6 18 6 Q35 37 24 33 L0 17 Q-36 42 -25 22 L-17 5 Q-58 -13 -34 -13 L-9 -11Z" fill="#ff9167" stroke="#ffb57d" stroke-width="4"/>
    </svg>
    <i v-for="n in 32" :key="n" :style="{left:n*37%98+'%',top:n*71%92+'%',width:(n%5===0?28:n%3===0?15:5)+'px',animationDelay:-n*1.7+'s',animationDuration:8+n%7+'s'}"></i>
  </div>
</template>
<style scoped>
.lagoon,.scenery { position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden }
.lagoon { background:#82deeb }
.lagoon i { position:absolute;border-radius:50%;aspect-ratio:1;background:radial-gradient(circle at 32% 24%,#fff 0 7%,transparent 12%),radial-gradient(circle at 52% 43%,#fff1 50%,#ffffffb0 80%);box-shadow:inset 0 0 0 1px #fff8;animation:rise linear infinite;opacity:.78 }
@keyframes rise{0%{opacity:0;transform:translate(0,90px)}25%,72%{opacity:.72}100%{transform:translate(23px,-100px);opacity:0}}
@media(max-aspect-ratio:1/1){.scenery{width:150%;left:-25%}}
@media(max-aspect-ratio:3/4){.scenery{width:131%;left:-15.5%}}
</style>
