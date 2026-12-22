<script setup lang="ts">
import { habits, type Habit } from "./habits";
import { areas } from "./touchAreas";
import Glyph from "./Glyph.vue";

defineProps<{enabled:boolean;quiet:boolean;meal:boolean;paused:boolean;failed:boolean}>();
defineEmits<{play:[key:Habit];toggle:[];back:[];done:[]}>();
</script>

<template>
  <div class="habits">
    <p class="guide" role="status">
      <template v-if="quiet">已开启减少动态，小习惯暂停。</template>
      <template v-else-if="failed">暂时无法载入团团，请重新打开海湾。</template>
      <template v-else-if="paused">回到海湾点「继续」后再来试看。</template>
      <template v-else-if="meal">等我咽下这一口，就演给你看。</template>
      <template v-else-if="!enabled">本次只在点选时表演，其他小剧场照常。</template>
      <template v-else>在海湾轻抚同一处约一秒，再静静等 42 秒。<br>也可以点下面的卡片，直接看我演。</template>
    </p>
    <div class="cards" role="group" aria-label="小习惯试看">
      <button type="button" v-for="(item,key) in habits" :key="key" :class="key"
        :aria-label="item.title" :aria-describedby="'hint-'+key" :disabled="quiet || failed || meal || paused" @click="$emit('play',key)">
        <i><Glyph :icon="item.icon"/></i>
        <b>{{ item.title }}</b>
        <small :id="'hint-'+key">{{ item.areas.map(area=>areas[area].name).join(' · ') }}</small>
        <svg class="play" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M4 3Q4 1 6 2L14 7Q15 8 14 9L6 14Q4 15 4 13Z"/></svg>
      </button>
    </div>
    <button class="toggle" type="button" role="switch" :aria-checked="enabled" aria-label="轻抚后自动表演小习惯"
      :disabled="quiet" @click="$emit('toggle')">
      <span>轻抚后自动表演<small>仅本次有效，试看不加亲密度</small></span>
      <i aria-hidden="true"/>
    </button>
    <div class="actions">
      <button type="button" class="chip" @click="$emit('back')">返回表情</button>
      <button type="button" class="done" @click="$emit('done')">回到海湾</button>
    </div>
  </div>
</template>

<style scoped>
.guide {font-size:14px;line-height:1.65;margin:0 0 14px;color:#426674;text-wrap:pretty}
.cards {display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cards button {position:relative;isolation:isolate;border-radius:20px;min-height:125px;overflow:hidden;
  background:linear-gradient(140deg,var(--top),var(--bottom));color:var(--ink);flex-direction:column;gap:3px}
.cards button::before {content:"";position:absolute;inset:72% -15% -30% -10%;z-index:-1;background:#fff4;border-radius:50%;transform:rotate(-8deg)}
.cards button::after {content:"";position:absolute;left:13%;top:22%;width:8px;height:8px;border:2px solid #fffb;border-radius:50%;box-shadow:12px -10px 0 -3px white}
.tidyFlower {--ink:#88421c;--top:#fff5ce;--bottom:#ffdc95}
.stifleLaugh {--ink:#8d3648;--top:#ffebee;--bottom:#ffcacf}
.cheekyTail {--ink:#5c4188;--top:#f3eaff;--bottom:#d9cbf8}
.bellEcho {--ink:#0c5b63;--top:#dffaf2;--bottom:#a1e6df}
.cards i {display:grid;place-items:center;width:50px;height:50px;border-radius:50%;background:#fff9;box-shadow:0 2px 0 #fff9}
.cards i svg {width:37px;height:37px}
.play {position:absolute;width:15px;top:12px;right:13px}
.cards b {font-size:16px}
.cards small {font-size:13px}
.toggle {width:100%;justify-content:space-between;text-align:left;margin:15px auto;padding:3px 2px;border-radius:12px;font-size:15px;font-weight:650}
.toggle small {display:block;color:#507082;font-size:12px;font-weight:400;margin-top:3px}
.toggle i {background:#748994;border-radius:99px;display:flex;width:44px;padding:3px}
.toggle i::before {content:"";width:19px;height:19px;border-radius:50%;background:white}
.toggle[aria-checked=true] i {justify-content:flex-end;background:#147c76}
.actions {display:flex;gap:8px}
.done {flex:1.4}
@media(hover:hover){.cards button:enabled:hover{transform:translateY(-2px);box-shadow:0 3px 0 #11575b33}}
@media(max-width:375px),(max-height:550px){
  .guide {font-size:12px;margin:0 0 9px}
  .cards {gap:7px}.cards button{min-height:102px;border-radius:16px}
  .cards b,.toggle {font-size:14px}
  .cards small {font-size:12px}
  .cards i {width:40px;height:40px}.cards i svg {width:30px;height:30px}
  .toggle {margin:9px auto}
}
@media(max-height:450px) {
  .guide {line-height:1.45;margin-bottom:6px}
  .cards button {min-height:66px;gap:0;border-radius:13px}
  .cards i {width:27px;height:27px}.cards i svg {width:24px;height:24px}
  .play {width:12px;top:7px;right:8px}
  .toggle {margin:5px auto}
}
</style>
