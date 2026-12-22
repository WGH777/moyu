<script setup lang="ts">
import { ref } from "vue";
import Fish from "../components/experiments/TuantuanIdlePreview.vue";
import { areas, type Area } from "./touchAreas";
import type { Outfit } from "./outfit";
import PreviewReef from "./PreviewReef.vue";
import Glyph from "./Glyph.vue";

defineProps<{host:Window;name:string;outfit:Outfit;quiet:boolean}>();
defineEmits<{back:[];done:[]}>();
const model=ref<InstanceType<typeof Fish>>();
const active=ref<Area>();
const ready=ref(false);
const failed=ref(false);
</script>

<template>
  <div class="practice">
    <div class="sea">
      <PreviewReef/>
      <div class="model">
        <Fish ref="model" companion practice :screen="host" :name="name" :outfit="outfit" :quiet="quiet"
          @assembled="ready=true" @unavailable="failed=true" @feeling="active=$event"/>
      </div>
      <span class="tag">{{ active ? areas[active].name : '试试看' }}</span>
    </div>
    <div class="tip" role="status">
      <span v-if="failed" role="alert">载入失败，请重新打开练习</span>
      <span v-else-if="quiet">减少动态已开启，动作练习已暂停</span>
      <span v-else>{{ active ? areas[active].tip : "直接轻划团团，或点下方部位看示范" }}</span>
    </div>
    <div class="areas" role="group" aria-label="抚摸示范">
      <button v-for="(item,key) in areas" :key="key" :class="key" type="button"
        :disabled="!ready || quiet || failed" :aria-pressed="active===key" @click="model?.preview(false,key)">
        <Glyph v-if="key==='bell'" icon="bell"/>
        <Glyph v-else-if="key==='cheek'" icon="faces"/>
        <svg v-else viewBox="0 0 40 40" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <g v-if="key==='head'" stroke="#bc6828" fill="#ffd365">
            <path d="M15 13C6 0 28 -1 25 13C37 5 43 24 28 23C41 34 20 41 20 28C15 42 -1 30 12 23C-2 23 1 6 15 13Z"/>
            <circle cx="20" cy="20" r="6" fill="#fffbe3"/>
          </g>
          <g v-else-if="key==='belly'" stroke="#ae5432">
            <path d="M5 16Q5 7 19 7Q34 5 35 18C39 39 5 39 5 16Z" fill="#ffb06c"/>
            <path d="M6 20Q19 26 35 19C35 38 8 38 6 20Z" fill="#fff6df"/>
            <path d="M11 15V13M26 15V13M16 16Q18 20 21 16M2 8L5 4M35 5L38 9" fill="none" stroke-width="2.5"/>
          </g>
          <g v-else-if="key==='dorsal'" stroke="#267789">
            <path d="M4 30Q8 9 26 5Q32 5 31 12Q37 13 34 21Q37 27 31 32Q14 28 4 30Z" fill="#71dccc"/>
            <path d="M11 26Q15 17 24 12M17 26Q20 21 28 19M23 26L29 25" fill="none" stroke="#e4ffed"/>
          </g>
          <g v-else stroke="#895493">
            <path d="M5 20C13 20 22 -1 33 6Q39 12 31 20Q38 30 31 34C20 39 14 22 5 23Z" fill="#dca5df"/>
            <path d="M13 21L28 12M13 21L29 27M13 21L25 20" stroke="#fff0dc"/>
          </g>
        </svg>
        {{ item.name }}
      </button>
    </div>
    <small>练习不加亲密度，也不保存记录</small>
    <div class="buttons">
      <button type="button" class="chip" @click="$emit('back')">返回表情</button>
      <button type="button" class="done" @click="$emit('done')">回到海湾</button>
    </div>
  </div>
</template>

<style scoped>
.practice {font-size:14px}
.sea {position:relative;isolation:isolate;border-radius:20px;overflow:hidden;height:clamp(150px,35vh,277px);
  background:radial-gradient(ellipse at 50% 0%,#fffbd8e0,transparent 75%),linear-gradient(#93e6df,#57c8cf 62%,#258caa)}
.reef {position:absolute;inset:0;width:100%;height:100%}
.model {position:absolute;left:50%;top:50%;height:min(81%,56vw);aspect-ratio:1311/1128;transform:translate(-50%,-50%);touch-action:none}
.tag {position:absolute;top:8px;left:8px;background:#fffef1ed;color:#115d5d;pointer-events:none;
  min-width:56px;text-align:center;border-radius:18px;font-size:12px;padding:6px 9px;font-weight:700}
.tip {display:flex;align-items:center;justify-content:center;min-height:47px;color:#265a67;font-weight:650}
.tip [role=alert] {color:#a44639}
.areas {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.areas button {min-height:57px;gap:7px;font-weight:650;border-radius:17px}
.areas .head,.areas .bell {background:#ffedc7}
.areas .cheek {background:#ffe4eb}
.areas .belly {background:#ffe3d0}
.areas .dorsal {background:#d8f3ee}
.areas .tail {background:#eee6fa}
.areas svg {width:30px;height:30px}
.areas button[aria-pressed=true] {box-shadow:inset 0 0 0 2px #137774;color:#0f5557}
small {display:block;text-align:center;font-size:12px;color:#507082;margin:14px auto}
.buttons {display:flex;gap:8px}
.buttons .done {flex:1.4}
@media(max-width:380px),(max-height:610px) {
  .areas {gap:5px}
  .areas button {min-height:45px;gap:3px;border-radius:14px;font-size:13px}
  .areas svg {width:25px;height:25px}
  .tip {font-size:13px;min-height:39px}
  small {margin:9px auto}
}
@media(max-height:490px) {
  .sea {height:clamp(92px,calc(94vh - 257px),170px)}
  .tip {min-height:31px;font-size:12px}
  .areas button {min-height:37px}
  small {margin:6px auto}
}
</style>
