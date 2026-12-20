<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import Fish from "../components/experiments/TuantuanIdlePreview.vue";
import Glyph from "./Glyph.vue";
import { dragThreshold, longPressMs } from "./interaction";
import { createKnock, firstPause, lastPause, signals, signalDuration,
  type Signal, type SignalChoice, type createSignalSettings } from "./signals";

const props = defineProps<{
  settings: ReturnType<typeof createSignalSettings>;
  name: string;
  coat: number;
  host: Window;
  quiet: boolean;
}>();
const emit = defineEmits<{ done:[] }>();
const old = props.settings.state();
const choice = ref<Signal>(old.active ?? "finWink");
const hints = {
  practice:"轻点团团，隔 1 秒再点一下", preview:"点上面的团团，试试暗号",
  wait:"第一下收到，等一等…", ready:"就是现在，再点一下！",
  fast:"太快啦，等一秒再试", slow:"慢了一点，再试一次吧", reply:"对上啦！这是我们的暗号",
  held:"轻轻点一下就松手哦",
};
const status = ref<keyof typeof hints>("practice");
const hint = computed(() => props.quiet ? "减少动态已开启，暗号已暂停" : hints[status.value]);
const demo = ref<Signal | "normal">("normal");
const fail = ref("");
const unavailable = ref(false);
const knock = createKnock();
let press: { x: number; y: number; time: number; source: string } | undefined;
let timer:number | undefined;
let revision = 0;
const host = props.host;
function stop() {
  press = undefined;
  revision++;
  if (timer !== undefined) host.clearTimeout(timer);
  timer = undefined;
  knock.reset();
  demo.value = "normal";
  status.value = "practice";
}
function finishAfter(ms:number) {
  timer = host.setTimeout(() => {
    // A fresh press can straddle the last frame of a previous preview.
    if (!press) return stop();
    demo.value = "normal";
    status.value = "practice";
    knock.reset();
    timer = undefined;
  }, ms);
}
async function show(id:Signal, matched = false) {
  stop();
  choice.value = id;
  if (props.quiet || host.document.hidden || unavailable.value) return;
  status.value = matched ? "reply" : "preview";
  // Replaying the same card between frames must still restart the gesture.
  const request = revision;
  await nextTick();
  if (revision !== request) return;
  demo.value = id;
  finishAfter(signalDuration);
}
function begin(event:PointerEvent) {
  if (!event.isPrimary || event.button !== 0) return stop();
  press = { x:event.clientX, y:event.clientY, time:event.timeStamp, source:event.pointerType };
}
function practice(event:MouseEvent) {
  if (props.quiet || host.document.hidden || unavailable.value) return;
  const start = press;
  press = undefined;
  // Keyboard activation has no pointerdown. Keep it independent of touch.
  if (event.detail && (!start || event.timeStamp - start.time >= longPressMs ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > dragThreshold)) {
    stop();
    status.value = "held";
    finishAfter(1500);
    return;
  }
  revision++;
  if (timer !== undefined) host.clearTimeout(timer);
  const now = host.performance.now();
  if (knock.tap(now, event.detail && start ? start.source : "keyboard")) { void show(choice.value, true); return; }
  demo.value = "normal";
  if (knock.stage(now) !== "wait") {
    status.value = "fast";
    finishAfter(1000);
    return;
  }
  status.value = "wait";
  function update() {
    const age = host.performance.now() - now;
    if (age >= lastPause) {
      status.value = "slow";
      knock.reset();
      finishAfter(1400);
    } else {
      status.value = age < firstPause ? "wait" : "ready";
      timer = host.setTimeout(update, Math.ceil((age < firstPause ? firstPause : lastPause) - age));
    }
  }
  timer = host.setTimeout(update, firstPause);
}
function apply(action:SignalChoice) {
  if (props.settings.apply(action, choice.value)) emit("done");
  else fail.value = action === "forget" ? "未能清除本机记录，暗号设置未变。" : "无法保存到本机，可以选择「只用这次」。";
}
function visibility() { if (host.document.hidden) stop(); }
watch(() => props.quiet,stop);
onMounted(() => {
  host.addEventListener("blur",stop);
  host.document.addEventListener("visibilitychange",visibility);
});
onBeforeUnmount(() => {
  stop();
  host.removeEventListener("blur",stop);
  host.document.removeEventListener("visibilitychange",visibility);
});
</script>

<template>
  <div class="signal-panel">
    <div class="cove">
      <svg class="reef" viewBox="0 0 370 170" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#ffffff35" d="M0 0H370V20Q328 1 249 16T88 18Q44 8 0 23Z"/>
        <path fill="#ffffff23" d="M71 0H116L29 170H0ZM132 0H151L81 170H51ZM277 0H337L281 170H203Z"/>
        <path fill="#328b9942" d="M0 105Q62 103 107 152Q155 179 262 133Q311 111 370 116V170H0Z"/>
        <path fill="#147d81" opacity=".54" d="M-7 170V60Q26 90 18 127Q17 103 48 85Q49 119 28 141Q45 120 69 124L42 170ZM374 170H301Q294 151 285 135Q305 130 320 149Q300 111 315 85Q340 106 336 138Q337 93 375 66Z"/>
        <g stroke="#ebffff" stroke-width="1.7" fill="#ffffff26">
          <circle cx="54" cy="64" r="7"/><circle cx="74" cy="38" r="3"/>
          <circle cx="315" cy="59" r="5"/><circle cx="294" cy="79" r="3"/>
        </g>
        <path stroke="#ff947a" fill="none" stroke-width="9" stroke-linecap="round" d="M352 163Q344 135 351 115M347 143Q332 142 330 128M349 132Q363 129 362 119M29 163L22 123M24 144Q41 142 40 132"/>
        <path fill="#fff1cc" d="M0 146Q72 151 101 166Q224 172 293 158L370 145V170H0Z"/>
      </svg>
      <div class="model" aria-hidden="true">
        <Fish companion desktop :screen="host" :name="name" :coat="coat" :face="demo"
          :quiet="quiet" @unavailable="unavailable=true;stop()"/>
      </div>
      <button type="button" class="rehearse" aria-label="轻点团团练习暗号" :disabled="quiet || unavailable"
        @pointerdown="begin" @pointercancel="stop"
        aria-describedby="signal-instruction" @keydown.stop="event => { if (event.repeat) event.preventDefault() }" @click="practice"></button>
      <span class="mark">{{ status==='reply'?'成功':status==='preview'?'试看':'练习' }}</span>
    </div>
    <div id="signal-instruction" class="instruction" role="status">
      <span class="beats" :class="status" aria-hidden="true"><i></i><i></i></span>
      {{ unavailable ? '画面未能载入，请重试' : hint }}
    </div>
    <div class="caption">
      <strong>选一个回应</strong>
      <span>{{ quiet ? '恢复动态后生效' : '点选试看 · 不加分' }}</span>
    </div>
    <div class="responses" role="group" aria-label="暗号回应">
      <button v-for="(item,id) in signals" :key="id" type="button" :class="id" :aria-pressed="choice===id"
        @click="show(id)">
        <Glyph :icon="item.icon"/>{{ item.name }}
        <svg class="selected" v-if="id===choice" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="8" fill="#13746f"/><path d="M4.5 8L7 10.5L11.5 5.5" stroke="white" stroke-width="2" fill="none"/>
        </svg>
      </button>
    </div>
    <div class="prefs">
      <span v-if="old.active">当前 · {{ signals[old.active].name }}{{old.saved === old.active ? '（已记住）' : '（本次）'}}</span>
      <span v-else>目前未开启</span>
      <button v-if="old.saved || old.unknown" type="button" @click="apply('forget')">关闭并忘记</button>
      <button v-else-if="old.active" type="button" @click="apply('off')">关闭暗号</button>
    </div>
    <div class="actions">
      <button type="button" class="chip" @click="apply('once')">只用这次</button>
      <button type="button" class="done" @click="apply('remember')">在本机记住</button>
    </div>
    <p role="alert" v-if="fail">{{fail}}
      <button v-if="old.active" type="button" @click="apply('off')">仅本次停用</button>
    </p>
    <p v-else-if="old.unknown">无法读取已存暗号。仅本次使用不会替换旧记录。</p>
    <p v-else-if="old.saved">只用这次不会覆盖「{{ signals[old.saved].name }}」。</p>
    <p v-else>记住时只存动作编号，不记录点击。</p>
  </div>
</template>

<style scoped>
.signal-panel {--teal:#106e6d; font-size:14px}
.cove {isolation:isolate;position:relative;overflow:hidden;border-radius:19px;height:clamp(135px,23vh,192px);background:radial-gradient(ellipse at 51% 0,#fffdee9a,transparent 75%),linear-gradient(#a2ede6,#51cbd3 63%,#279db1)}
.reef,.rehearse {position:absolute;inset:0;width:100%;height:100%}
.model {position:absolute;left:50%;top:48%;height:82%;aspect-ratio:1311/1128;transform:translate(-50%,-50%);pointer-events:none}
.rehearse {border-radius:inherit}
.rehearse:focus-visible {outline-offset:-4px}
.rehearse:active:enabled {transform:none}
.mark {position:absolute;left:11px;top:10px;pointer-events:none;border-radius:18px;padding:4px 11px;background:#fffef0df;color:#15645f;font-weight:700;font-size:12px}
.instruction,.beats,.caption,.actions,.prefs {display:flex;align-items:center}
.instruction {justify-content:center;gap:10px;margin:11px 0 17px;font-size:14px;color:#176967;font-weight:650}
.beats {gap:5px;pointer-events:none}
.beats i {width:11px;height:11px;border-radius:50%;border:2px solid #70bbb6;background:#fff}
.wait i:first-child,.ready i:first-child,.reply i {background:#1b9790;border-color:#1b9790}
.ready i:last-child {background:#ff9559;border-color:#ff9559;box-shadow:0 0 0 4px #ffca8061}
.caption,.prefs {justify-content:space-between;gap:5px}
.caption strong {font-size:16px}
.caption span,.prefs,.signal-panel p {font-size:12px;color:#486876}
.responses {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:9px}
.responses button {position:relative;min-height:82px;border-radius:17px;flex-direction:column;gap:6px;background:#fff0ce;font-weight:650;border:2px solid transparent}
.responses .lovePearl {background:#ffe6e9}
.responses .bellDuet {background:#e2f2f5}
.responses svg {width:35px;height:35px}
.responses .selected {position:absolute;right:5px;top:5px;width:16px;height:16px}
.responses button[aria-pressed=true] {color:#105e5c;border-color:var(--teal)}
.responses button:hover {box-shadow:inset 0 0 0 1px #14797985}
.prefs {min-height:38px;margin:5px 0}
.prefs button {color:#9c4241;font-weight:650;min-height:36px;text-decoration:underline;text-underline-offset:3px}
.actions {gap:10px}
.actions button {min-height:44px}
.signal-panel p {text-align:center;margin:10px 0 0;line-height:1.5}
.signal-panel p[role=alert] {color:#9c4241}
.signal-panel p button {font-weight:700;text-decoration:underline;min-height:32px}
@media (max-width:365px) {
  .responses {gap:5px}.responses button,.instruction {font-size:13px}
  .responses .selected {width:13px;height:13px;top:3px;right:3px}
}
@media (max-height:610px) {
  .cove {height:clamp(85px,23vh,133px);border-radius:15px}
  .instruction {margin:7px 0 9px;font-size:13px}
  .caption strong {font-size:14px}
  .responses {margin-top:5px}.responses button {min-height:60px;gap:2px;border-radius:12px}
  .responses svg {width:29px;height:29px}
  .prefs {margin:1px 0;min-height:29px}.prefs button {min-height:29px}
  .actions button {min-height:36px}
  .signal-panel p {margin-top:5px}
}
@media (max-height:405px) {
  .instruction {margin:4px 0}
  .responses {margin-top:3px}
  .signal-panel p {margin-top:3px}
}
</style>
