<script setup lang="ts">
defineProps<{ icon: string }>();
</script>
<template>
  <svg viewBox="0 0 40 40" width="24" height="24" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">
    <g v-if="icon==='hand'" stroke="#a44d31" stroke-width="1.9" fill="#ffbf83">
      <path d="M12 33 Q6 28 4 21 C3 17 6 16 9 19 L13 23 L10 11 Q10 6 14 8 L18 18 L17 6 C18 2 22 2 23 6 L24 17 L27 8 C29 4 33 6 32 10 L30 20 L34 15 C37 12 40 16 37 20 L32 31 Q27 39 17 36Z"/>
      <path d="M7 4 Q2 0 2 5 Q2 8 7 11 Q14 6 11 4 Q9 2 7 4" fill="#ff6d72" stroke="#dd5557"/>
      <path d="M14 23 Q20 23 20 29" fill="none"/>
    </g>
    <g v-else-if="icon==='flower'" stroke-width="2" stroke="#bc6828" fill="#ffd365">
      <path d="M15 13C6 0 28 -1 25 13C37 5 43 24 28 23C41 34 20 41 20 28C15 42 -1 30 12 23C-2 23 1 6 15 13Z"/>
      <circle cx="20" cy="20" r="6" fill="#fffbe3"/>
    </g>
    <g v-else-if="icon==='tail'" stroke-width="2" stroke="#895493">
      <path d="M5 20C13 20 22 -1 33 6Q39 12 31 20Q38 30 31 34C20 39 14 22 5 23Z" fill="#dca5df"/>
      <path d="M13 21L28 12M13 21L29 27M13 21L25 20" stroke="#fff0dc"/>
    </g>
    <g v-else-if="icon==='seek'" stroke="#23687a" stroke-width="2.6">
      <path d="M24 24L35 35" stroke-width="6"/>
      <circle cx="16.5" cy="16.5" r="12.8" fill="#a4eee7"/>
      <path d="M8 17Q15 8 21 16L25 13V21L21 18Q15 26 8 17Z" fill="#ffac63" stroke="#b85736" stroke-width="1.3"/>
      <circle cx="13" cy="17" r="1.2" fill="#783e33" stroke="none"/>
      <path d="M10 10Q13 7 17 7" stroke="white"/>
    </g>
    <g v-else-if="icon==='shell'" stroke="#ae533b" stroke-width="1.8">
      <path d="M11 31Q-2 18 5 13Q5 7 11 8Q14 3 20 6Q26 3 29 8Q36 7 35 14Q42 19 29 31L24 35H16Z" fill="#ffa384"/>
      <path d="M7 15L16 27M12 10L18 26M20 8V25M28 10L22 26M33 15L24 27" stroke="#ffedc5" stroke-width="2.9"/>
      <path d="M10 31Q20 22 30 31L28 35H12Z" fill="#ff8979"/>
      <circle cx="20" cy="27" r="6" fill="#fffce6"/>
      <path d="M17 27L19 25" stroke="#ffcb86"/>
    </g>
    <g v-else-if="icon==='spark'" stroke-width="1.9">
      <path d="M18 4Q20 17 32 19Q20 21 18 35Q15 21 3 19Q15 17 18 4Z" stroke="#c87a27" fill="#ffcd49"/>
      <path d="M31 3V12M26.5 7.5H35.5M8 27V35M4 31H12" stroke="#f69651" stroke-width="3.2"/>
      <path d="M15 18L17 16" stroke="#fffee3" stroke-width="3"/>
    </g>
    <g v-else-if="icon==='pearl'" stroke="#c85673" stroke-width="1.8">
      <circle cx="18" cy="22" r="15" fill="#ffa4b8"/>
      <path d="M18 30C15 26 7 23 10 18Q13 14 18 18Q24 13 26 18C29 23 21 27 18 30" fill="#fff9ea" stroke="none"/>
      <path d="M8 18Q10 12 16 11" stroke="white" stroke-width="2.8"/>
      <circle cx="33" cy="7" r="4" fill="#ffe3cf"/>
    </g>
    <g v-else-if="icon==='bell'" stroke="#9c5c27" stroke-width="2" transform="rotate(14 19 20)">
      <circle cx="20" cy="7" r="3.7" fill="#ffce76"/>
      <circle cx="20" cy="30" r="5" fill="#fb9664"/>
      <path d="M7 29Q3 28 8 23C11 20 7 9 20 9C33 9 29 20 32 23Q37 28 33 29Z" fill="#ffc451"/>
      <path d="M14 18Q14 14 18 14" stroke="#fffce4" stroke-width="3"/>
      <path d="M5 12L2 10M34 12L37 10" stroke="#fa8753" stroke-width="3.5"/>
    </g>
    <g v-else-if="icon==='talk'">
      <path d="M12 5 H28 C34 5 37 9 37 15 V22 Q37 31 28 31 H19 L9 37 L11 30 Q3 28 3 21 V15 Q3 5 12 5Z" fill="#e2faf4"/>
      <path d="M20 26 C16 22 9 18 12 13 Q15 9 20 14 Q25 9 28 13 C31 18 24 22 20 26Z" fill="#fa8082" stroke="none"/>
    </g>
    <g v-else-if="icon==='food'" stroke-width="1.9" stroke="#975129">
      <path d="M6 14 L28 8 L33 29 Q30 36 14 37Z" fill="#ffb334"/><path d="M10 21 L30 15 L32 26 L13 32Z" fill="#fff5c3"/>
      <rect x="3" y="8" width="26" height="8" rx="3" transform="rotate(-16 3 8)" fill="#ff7361"/>
      <path d="M16 25 Q19 18 24 22 L27 19 L28 24 L24 23 Q21 29 16 25" stroke="none" fill="#eb7350"/>
      <circle cx="35" cy="6" r="2.3" fill="#ffca62"/>
    </g>
    <g v-else-if="icon==='swim'" stroke-width="2" stroke="#16718a">
      <path d="M4 19 Q12 3 24 13 L29 17 L37 11 Q34 19 37 26 L29 21 Q14 32 4 19Z" fill="#53d4c7"/>
      <circle cx="13" cy="17" r="2" stroke="none" fill="#225368"/><path d="M20 17 Q15 20 21 23"/>
      <path d="M3 32 Q7 36 12 32 T21 32 T30 32 T38 32" stroke="#368dc1" stroke-width="3"/>
      <circle cx="6" cy="7" r="3" fill="#b1f5ff"/>
    </g>
    <g v-else-if="icon==='anchor'" stroke-width="3" stroke="#236680">
      <circle cx="20" cy="8" r="5" fill="#b3f1f7"/><path d="M20 13 V35 M12 17 H28 M5 24 Q6 33 20 36 Q34 33 35 24 L30 27 M5 24 L10 27"/>
    </g>
    <path v-else-if="icon==='replay'" d="M7 15 A14 14 0 1 1 7 26 M6 6 V16 H16" stroke-width="3.5"/>
    <g v-else-if="icon==='play'" stroke="#2779a1" stroke-width="1.9">
      <circle cx="15" cy="24" r="12" fill="#74dbf8"/><circle cx="30" cy="10" r="7" fill="#abf4ed"/><circle cx="34" cy="28" r="3" fill="#ced0ff"/>
      <path d="M8 23 Q9 18 14 17 M27 9 L29 7" stroke="white" stroke-width="3.4"/>
    </g>
    <g v-else-if="icon==='sleep'" stroke-width="2"><path d="M22 4 A17 17 0 1 0 36 25 Q15 31 22 4" fill="#b8a5f7" stroke="#7153ab"/><path d="M31 4 L33 10 L39 12 L33 14 L31 20 L29 14 L23 12 L29 10Z" fill="#ffdd70" stroke="#dc8b2c"/></g>
    <g v-else-if="icon==='wake'" stroke="#d67922"><circle cx="20" cy="20" r="10" fill="#ffdb62"/><path v-for="n in 8" :key="n" :transform="'rotate('+45*n+' 20 20)'" d="M20 2 V5"/></g>
    <g v-else-if="icon==='faces'" stroke="#ab5258" stroke-width="2"><path d="M5 30 Q-1 10 15 6 Q36 -2 37 19 Q38 30 24 36 Q13 38 5 30" fill="#ffaba5"/><path d="M9 19 Q12 13 15 18 M24 16 Q27 10 30 15 M15 24 Q22 29 26 21" stroke-width="2.8"/></g>
    <path v-else-if="icon==='heart'" fill="#ff7881" stroke="none" d="M20 35 C-16 11 11 -4 20 10 C30 -4 56 11 20 35"/>
    <path v-else-if="icon==='close'" d="M10 10 L30 30 M30 10 L10 30"/>
    <g v-else-if="icon==='float'"><path d="M16 31 H7 Q4 31 4 28 V10 Q4 7 7 7 H32 Q35 7 35 10 V16"/><rect x="20" y="20" width="16" height="13" rx="3" fill="currentColor"/></g>
    <path v-else-if="icon==='pin'" d="M14 6 H29 L26 10 V18 L32 24 H10 L16 18 V10Z M21 24 V35"/>
    <path v-else-if="icon==='back'" d="M20 8 L8 20 L20 32 M9 20 H33"/>
    <path v-else-if="icon==='pause'" d="M14 9 V31 M26 9 V31" stroke-width="5"/>
    <path v-else-if="icon==='resume'" d="M12 8 L32 20 L12 32 Z" fill="currentColor"/>
    <g v-else-if="icon==='sound'||icon==='mute'"><path d="M5 15 H12 L21 7 V33 L12 25 H5Z"/><path v-if="icon==='sound'" d="M26 14 Q32 20 26 26 M31 9 Q41 20 31 31"/><path v-else d="M27 16 L35 24 M35 16 L27 24"/></g>
    <g v-else-if="icon==='settings'"><path d="M17 4 H23 L25 9 L29 10 L33 9 L36 15 L32 19 V22 L36 26 L33 31 L28 30 L25 32 L23 36 H17 L15 32 L12 30 L7 31 L4 26 L8 22 V18 L4 14 L7 9 L12 10 L15 8Z"/><circle cx="20" cy="20" r="5.5"/></g>
    <g v-else-if="icon==='home'"><path d="M5 20 L20 6 L35 20 M10 17 V33 H30 V17 M17 32 V23 H23 V32"/></g>
    <g v-else-if="icon==='fish'" fill="#ff9257" stroke="none"><path d="M5 20 C9 8 20 6 29 17 L38 11 Q35 20 38 29 L29 23 C18 35 9 30 5 20Z"/><circle cx="13" cy="18" r="2.1" fill="#713627"/><circle cx="25" cy="6" r="3.4" fill="#3ebace"/></g>
  </svg>
</template>
