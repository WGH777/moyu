<script setup lang="ts">
import { seekSeconds, type SeekCue } from "./hideAndSeek";
import Glyph from "./Glyph.vue";

defineProps<{ cue:SeekCue; paused:boolean }>();
defineEmits<{ recall:[] }>();
const lines = {
  leaving:"我藏好你再找",
  hidden:"哪边冒泡了？",
  peek:"点我就找到啦",
  retreat:"换个地方藏！",
  found:"被你发现啦！",
  called:"听见啦，来啦",
  timeout:"我回来陪你啦",
  done:"",
};
</script>

<template>
  <div class="seek-controls">
    <span v-if="cue.seconds" class="timer" role="timer" :aria-label="'还剩'+cue.seconds+'秒'">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="19" fill="#fffcf3" stroke="#cdece4" stroke-width="4"/>
        <circle cx="22" cy="22" r="19" fill="none" :stroke="cue.seconds>3?'#299c91':'#f3835e'"
          stroke-width="4" stroke-linecap="round" :pathLength="seekSeconds" :stroke-dasharray="cue.seconds+' '+seekSeconds" transform="rotate(-90 22 22)"/>
      </svg>
      {{ cue.seconds }}
    </span>
    <Glyph v-else :icon="cue.phase==='found'?'heart':'fish'"/>
    <div class="seek-note">
      <small>海湾捉迷藏</small>
      <strong role="status">{{ paused ? "已暂停" : lines[cue.phase] }}</strong>
    </div>
    <button type="button" @click="$emit('recall')" aria-keyshortcuts="Escape">
      <Glyph icon="anchor"/>{{ cue.seconds ? "叫回来" : "立即归位" }}
    </button>
  </div>
</template>

<style scoped>
.seek-controls {
  position:absolute;top:4px;display:flex;align-items:center;gap:14px;padding:12px 14px 12px 18px;
  background:linear-gradient(150deg,#fffdf0,#fffefa);border:2px solid white;border-radius:42px;
  box-shadow:0 5px 0 #ffe4b5,0 14px 32px #1d697643;pointer-events:auto;white-space:nowrap
}
.timer,.seek-controls>svg {width:46px;height:46px;position:relative}
.timer {display:grid;place-items:center;isolation:isolate;color:#135d69;font-weight:800;font-size:19px;font-variant-numeric:tabular-nums}
.timer svg {position:absolute;inset:0;z-index:-1}
.seek-note {display:flex;flex-direction:column;width:7em;line-height:1.5;gap:1px}
.seek-note small {font-size:12px;letter-spacing:.12em;color:#477378;font-weight:600}
.seek-controls button {background:#b3f0de;color:#144f5d;font-size:15px;font-weight:700;border-radius:28px;min-width:112px;min-height:44px;box-shadow:0 3px 0 #75c8b7}
.seek-controls button:hover {background:#9de9d5}
@media(max-width:380px),(max-height:550px){
  .seek-controls {top:0;gap:8px;padding:7px 9px 7px 12px}
  .timer,.seek-controls>svg {width:38px;height:38px;font-size:16px}
  .seek-note {font-size:14px;width:6.4em}
  .seek-controls button {min-width:96px;font-size:14px}
}
@media(max-width:285px){.seek-controls button svg{display:none}.seek-controls button{min-width:66px}}
</style>
