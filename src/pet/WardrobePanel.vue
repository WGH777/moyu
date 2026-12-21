<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Fish from "../components/experiments/TuantuanIdlePreview.vue";
import PreviewReef from "./PreviewReef.vue";
import { coats } from "./coats";
import type { OutfitAction, OutfitResult } from "./useProfile";
import { original, wardrobe, slots, sameOutfit, sameDetails, type Outfit, type Slot } from "./outfit";
import OutfitIcon from "./OutfitIcon.vue";
import { moves, useFittingMoves } from "./wardrobe";

const props = defineProps<{
  name:string; host:Window; quiet:boolean;
  outfit:Outfit; previous?:Outfit; theme:number; lights:string[];
  wear:(action:OutfitAction)=>OutfitResult;
}>();
defineEmits<{ back:[]; done:[] }>();

// Closing the panel discards both drafts, including on Escape.
const choice = ref(props.outfit);
const slot = ref<Slot>("coat");
const comparing = ref(false);
const preview = computed(() => comparing.value ? props.outfit : choice.value);
const choices = computed(() => wardrobe[slot.value].options);
const nameOf = (set:Outfit, key:Slot) => wardrobe[key].options[set[key]].name;
const plain = computed(() => sameDetails(props.outfit,original));
const colorOnly = computed(() => sameDetails(choice.value,props.outfit));
const light = ref(props.theme);
const dirty = computed(() => !sameOutfit(choice.value,props.outfit));
const assembled = ref<Outfit>();
const unavailable = ref(false);
const ready = computed(() => !unavailable.value && !!assembled.value && sameOutfit(assembled.value,preview.value));
const message = ref("");
const error = ref("");
const primary = ref<HTMLButtonElement>();
const { turning, face, play, step, stop } = useFittingMoves();

function show(move:keyof typeof moves) {
  if (props.quiet || !ready.value || props.host.document.hidden) return;
  play(move);
}
watch(() => props.quiet, stop);
onMounted(() => {
  props.host.addEventListener("blur",stop);
  props.host.document.addEventListener("visibilitychange",stop);
});
onBeforeUnmount(() => {
  props.host.removeEventListener("blur",stop);
  props.host.document.removeEventListener("visibilitychange",stop);
});

function choose(next:Outfit) {
  comparing.value = false;
  choice.value = next;
  error.value = message.value = "";
}
function save(action:OutfitAction) {
  const next = action === "undo" ? props.previous : action;
  if (!next || !ready.value || comparing.value) return;
  const result = props.wear(action);
  if (result === "stale") error.value = "存档已更新，请重新打开海湾。";
  if (result === "blocked") error.value = "保存失败，装扮未变。请检查本地存储后重试。";
  if (result !== "changed") return;
  choose(next);
  if (action === "undo") message.value = "已撤销";
  else if (sameOutfit(next,original)) message.value = "已还原金橘";
  else message.value = sameDetails(next,props.outfit) ? "已换上"+coats[next.coat].name : "已换上新装";
  void nextTick(() => primary.value?.focus({preventScroll:true}));
}
</script>

<template>
  <div class="wardrobe">
    <div class="fitting" :class="['dawn','sunset','moon'][light]">
      <PreviewReef/>
      <div class="model" v-if="!unavailable" aria-hidden="true">
        <Fish companion desktop fitting :screen="host" :name="name" :outfit="preview" :quiet="quiet" :face="face"
          :navigate="turning || face!=='normal' ? step : undefined" @assembled="assembled=$event" @unavailable="unavailable=true;stop()"/>
      </div>
      <span class="tag">{{ comparing ? '原样' : dirty ? '试穿' : '当前' }} · {{ nameOf(preview,'coat') }}</span>
      <button class="light" type="button" title="切换预览光线，不改变海湾" @click="light=(light+1)%lights.length">
        <svg viewBox="0 0 20 20" aria-hidden="true" width="16" height="16" fill="#ffca5a" stroke="#99602a" stroke-width="1.5" stroke-linecap="round">
          <path v-if="light===2" d="M9 2A8 8 0 1 0 18 11A8 8 0 0 1 9 2Z"/>
          <g v-else><circle cx="10" cy="10" r="4.5"/><path d="M10 1V2M10 18V19M1 10H2M18 10H19M3.6 3.6L4.5 4.5M15.5 15.5L16.4 16.4M3.6 16.4L4.5 15.5M15.5 4.5L16.4 3.6"/></g>
        </svg>
        {{ lights[light] }} <span aria-hidden="true">↻</span>
      </button>
    </div>
    <div class="moves" role="group" aria-label="试穿动作">
      <strong v-if="unavailable" role="alert">试穿画面载入失败，请重新打开试衣间</strong>
      <span v-else-if="quiet">静态试穿 · 动作已暂停</span>
      <button v-else v-for="(label, id) in moves" type="button" :key="id"
        :aria-pressed="id==='turn' ? turning : face===id" :disabled="!ready" @click="show(id)">{{ label }}</button>
    </div>
    <div class="slots" role="group" aria-label="装扮部位">
      <button v-for="key in slots" :key="key" type="button" :aria-label="wardrobe[key].label"
        :aria-pressed="key===slot" :aria-describedby="'choice-'+key" @click="slot=key">
        {{ wardrobe[key].label }}<small :id="'choice-'+key">{{ nameOf(choice,key) }}</small>
      </button>
    </div>
    <div class="colors" :class="slot!=='coat' && slot" role="group" :aria-label="'试穿'+wardrobe[slot].label">
      <button v-for="(item,i) in choices" type="button" :key="item.name" :disabled="unavailable"
        :aria-pressed="choice[slot]===i" @click="choose({...choice,[slot]:i})">
        <OutfitIcon :slot="slot" :index="i" :swatch="'swatch' in item ? item.swatch : undefined"/>
        {{ item.name }}
        <svg v-if="choice[slot]===i" viewBox="0 0 16 16" aria-hidden="true" class="check">
          <circle cx="8" cy="8" r="8" fill="#116f6a"/><path d="M4 8L7 11L12 5" stroke="white" stroke-width="2" fill="none"/>
        </svg>
      </button>
    </div>
    <div class="caption status">
      <span v-if="error" role="alert">{{ error }}</span>
      <template v-else-if="dirty">
        <span role="status">{{ comparing ? '原样对比中，试穿已保留' : '试穿中，点「换上」才会保存' }}</span>
        <button type="button" :disabled="!ready" @click="comparing=!comparing">{{ comparing ? '看试穿' : '看原样' }}</button>
      </template>
      <span v-else role="status">{{ message || '点选试穿' }}</span>
      <template v-if="!dirty">
        <button v-if="previous" type="button" title="撤销本次打开期间最后一次换装" :disabled="!ready" @click="save('undo')">
          {{ sameDetails(previous,outfit) ? '撤销到'+coats[previous.coat].name : '撤销换装' }}
        </button>
        <button v-if="!sameOutfit(outfit,original)" type="button" title="恢复金橘，移除全部装饰，可再撤销"
          :disabled="!ready" @click="save(original)">{{ plain ? '还原金橘' : '恢复原画' }}</button>
      </template>
    </div>
    <div class="actions">
      <button type="button" class="chip" @click="$emit('back')">{{ dirty ? '先不换' : '返回设置' }}</button>
      <button ref="primary" type="button" class="done" :disabled="dirty && (!ready || comparing)"
        @keydown="event=>{ if(event.repeat) event.preventDefault() }"
        @click="dirty ? save(choice) : $emit('done')">{{ dirty ? colorOnly ? '换上'+coats[choice.coat].name : '换上这套' : '完成' }}</button>
    </div>
  </div>
</template>

<style scoped>
.wardrobe {--teal:#106e6d;font-size:14px}
.fitting {position:relative;isolation:isolate;overflow:hidden;border-radius:19px;height:clamp(160px,30vh,246px);
  background:radial-gradient(ellipse at 51% 0,#fffde9c9,transparent 75%),linear-gradient(#a2ede6,#51cbd3 63%,#279db1)}
.sunset {background:radial-gradient(ellipse at 38% 12%,#ffeeba,transparent 58%),linear-gradient(#ffaca0,#ba88ad 66%,#6379a0)}
.moon {background:radial-gradient(ellipse at 72% 0,#677bad,transparent 74%),linear-gradient(#162e51,#215383 60%,#0b7b8f)}
.reef {position:absolute;inset:0;width:100%;height:100%}
.moon .reef {opacity:.68}
.model {position:absolute;left:50%;top:51%;height:min(83%,58vw);aspect-ratio:1311/1128;transform:translate(-50%,-50%);pointer-events:none}
.tag,.light {position:absolute;top:10px;border-radius:18px;padding:0 10px;height:30px;display:flex;align-items:center;background:#fffef0f2;color:#16585f;font-size:12px;font-weight:700}
.tag {left:10px}
.light {right:10px}
.light span {font-size:17px}
.moves,.actions,.colors,.caption,.slots {display:flex;gap:8px}
.moves {justify-content:center;align-items:center;margin:9px 0 5px;min-height:35px;font-size:13px}
.moves button {border-radius:18px;min-height:35px;flex:1;background:#e6f3f4;font-weight:600;transition:transform .18s}
.moves button[aria-pressed=true] {background:var(--teal);color:white}
.caption {justify-content:space-between;align-items:center;min-height:37px;font-size:13px;color:#4c6876}
.slots {margin:6px 0 9px;gap:4px}
.slots button {flex:1;min-height:49px;flex-direction:column;gap:1px;border-radius:14px;font-weight:700}
.slots button small {font-weight:500;font-size:12px;color:#547184}
.slots button[aria-pressed=true] {background:#156b71;color:white}
.slots button[aria-pressed=true] small {color:#dbfffa}
.colors {--sample:34px}
.colors.tail button:first-child,.colors.charm button:first-child,.colors.pattern button:first-child {background:#edf2ef}
.colors.tail button:nth-child(2) {background:#eee7ff}
.colors button:nth-child(4) {background:#ffe6c3}
.caption button {font-weight:700;color:var(--teal);min-height:34px;white-space:nowrap}
.status {min-height:43px;margin:2px 0}
[role=alert] {color:#9f3c28}
.colors button {flex:1;position:relative;flex-direction:column;gap:5px;border-radius:17px;font-weight:700;min-height:81px;border:2px solid transparent;background:#fff0d3}
.colors button:nth-child(2) {background:#ffe6ed}
.colors button:nth-child(3) {background:#d8f3ee}
.colors button[aria-pressed=true] {border-color:var(--teal)}
.colors.pattern button:nth-child(2),.colors.charm button:nth-child(2) {background:#fff0d3}
.colors.pattern button:nth-child(4),.colors.charm button:nth-child(3) {background:#ffe6ed}
.colors.charm button:nth-child(4) {background:#d8f3ee}
@media(max-width:380px){
  .colors {gap:4px;--sample:29px}
  .colors .check {top:2px;right:2px;width:13px}
  .status {font-size:12px;gap:3px}
}
.check {position:absolute;right:6px;top:6px;width:16px}
.actions button {min-height:44px;font-size:15px}
.actions .done {flex:1.45;margin:0}
@media(hover:hover){
  .colors button:enabled:hover,.moves button:enabled:hover,.light:hover {transform:translateY(-2px)}
  .caption button:hover {text-decoration:underline}
}
@media(max-width:415px) {
  .tag,.light {top:5px;padding:0 7px;height:28px}
  .tag {left:5px}
  .light {right:5px}
  .model {height:min(78%,54vw);top:53%}
}
@media(max-height:650px) {
  .moves {margin:6px 0 2px;min-height:32px}
  .moves button,.caption button {min-height:32px}
  .caption {min-height:32px;font-size:12px}
  .colors button {min-height:64px;gap:2px}
  .colors {--sample:26px}
  .slots {margin:4px 0 6px}
  .slots button {min-height:40px;font-size:13px}
  .actions button {min-height:37px;font-size:14px}
}
@media(max-height:490px) {
  .fitting {height:clamp(94px,calc(94vh - 257px),140px)}
  .model {height:81%;top:51%}
  .status {margin:0}
  .colors button {min-height:39px;flex-direction:row;font-size:13px;gap:4px}
  .colors {--sample:18px;gap:4px}
  .slots {margin:3px 0 4px}
  .slots button {min-height:37px;line-height:1.1}
  .slots button small {font-size:11px}
  .colors .check {width:10px;right:0;top:0}
  .tag,.light {top:5px;padding:0 6px;height:27px}
}
</style>
