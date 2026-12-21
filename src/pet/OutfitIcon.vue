<script setup lang="ts">
import type { Slot } from "./outfit";
defineProps<{slot:Slot; index:number; swatch?:string}>();
</script>

<template>
  <i v-if="swatch" :style="{background:swatch}" aria-hidden="true"></i>
  <svg v-else viewBox="0 0 40 40" aria-hidden="true" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
    <g v-if="index===0" fill="none" stroke="#61868b">
      <circle cx="20" cy="20" r="14" stroke-dasharray="3 4"/>
      <path d="M14 20H26"/>
    </g>
    <g v-else-if="slot==='pattern'">
      <path v-if="index===1" fill="#fff2a9" stroke="#cc7929"
        d="M16 5Q18 18 30 21Q18 23 16 37Q13 23 3 21Q13 18 16 5ZM31 2Q32 9 38 10Q32 12 31 18Q29 11 24 10Q30 8 31 2Z"/>
      <g v-if="index===2" stroke="#227b9c" fill="#baf7f4">
        <path d="M2 29C12 29 10 9 24 8Q38 6 38 19Q36 26 28 24Q24 21 28 16C17 15 21 39 2 29Z"/>
        <circle cx="10" cy="10" r="3"/>
      </g>
      <path v-if="index===3" fill="#ff9eb9" stroke="#c54b72" d="M19 26C2 23 -1 4 10 10C12 1 26 5 19 26ZM23 34Q21 16 34 14Q39 15 35 20Q42 24 23 34Z"/>
    </g>
    <g v-else-if="slot==='charm'">
      <path v-if="index===1" fill="#ff915b" stroke="#a74c30" d="M15 12Q20 -6 25 12Q46 12 30 24Q36 44 20 31Q4 44 10 24Q-6 12 15 12Z"/>
      <g v-if="index===2" stroke="#b0416a">
        <path fill="#ffacc6" d="M12 35Q-5 20 5 11Q7 5 12 7Q20 0 28 7Q34 5 35 12Q45 20 28 35Z"/>
        <path d="M7 14L17 28M12 8L19 27M33 14L23 28M28 8L21 27" stroke="#fffcdb"/>
      </g>
      <path v-if="index===3" stroke="#1f638c" fill="#4cd5d4" d="M20 19Q15 32 7 32L12 37L20 24L28 37L33 32Q24 29 20 19ZM20 15Q-1 -3 3 17Q-2 35 20 23Q42 35 37 17Q41 -3 20 15Z"/>
      <circle cx="20" :cy="index===2 ? 27 : 19" :r="index===2 ? 7 : 4.5" fill="#fffddb" stroke="#bc7142"/>
    </g>
  </svg>
</template>

<style scoped>
i,svg {flex-shrink:0;width:var(--sample);height:var(--sample)}
i {border-radius:50%;box-shadow:inset 0 0 0 2px #fffb,0 2px 4px #25434c20}
</style>
