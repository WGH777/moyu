<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { createLayeredMotion } from "../components/experiments/layeredMotion";
import { paintStills } from "./artwork";
import { createPerformance } from "./choreography";
import FaceLayer from "./FaceLayer.vue";
import { faces } from "./life";
import { describe, lookId } from "./lookbook";
import type { Outfit } from "./outfit";
import { compose, expressions, nextFace, side, transparent } from "./portrait";

const props=defineProps<{image:HTMLImageElement;choice:Outfit;light:number;lights:string[];web:boolean}>();
defineEmits<{back:[]}>();
const labels={normal:"微笑",...faces};
const lights=[...props.lights,"透明"];
const background=ref(props.light);
const index=ref(0);
const mirror=ref(false);
const still=ref<HTMLCanvasElement>();
const face=ref<InstanceType<typeof FaceLayer>>();
const body=document.createElement("canvas");
const input=createLayeredMotion().step(0,0);
const ready=ref(false);
const encoding=ref(false);
const png=ref("");
const error=ref("");
let revision=0;
let downloadUrl="";
const description=computed(()=>[describe(props.choice),labels[expressions[index.value]],
  lights[background.value],mirror.value?"朝右":"朝左"].join(" · "));

function release() {
  ++revision;
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl="";
  encoding.value=false;
  png.value=error.value="";
}
function render() {
  ready.value=false;
  release();
  try {
    const ctx=still.value?.getContext("2d");
    if (!ctx || !face.value || !body.width) throw new Error();
    const {pose}=createPerformance().step(expressions[index.value],0,true);
    face.value.draw(pose,input,1,480,false,1);
    compose(ctx,body,face.value.stamp,background.value,mirror.value,pose.roll);
    ready.value=true;
  } catch { error.value="留影绘制失败，请重新打开留影"; }
}
onMounted(()=>{
  try {
    body.width=1311; body.height=1128;
    paintStills(props.image,[{set:props.choice,canvas:body}]);
    face.value!.init(props.image);
    render();
  } catch {
    body.width=body.height=0;
    error.value="无法准备留影，请重新打开留影";
  }
});
watch([background,index,mirror],render);
onBeforeUnmount(()=>{release();body.width=body.height=0;});

function download(blob?:Blob) {
  try {
    if (blob) downloadUrl=URL.createObjectURL(blob);
    const link=still.value!.ownerDocument.createElement("a");
    link.download=["tuantuan",lookId(props.choice),expressions[index.value],background.value,mirror.value?"r":"l"].join("-")+".png";
    link.href=downloadUrl;
    link.click();
  } catch { error.value="请长按或右键保存图片"; }
}

function save() {
  if (!props.web || !ready.value || encoding.value || !still.value) return;
  error.value="";
  if (downloadUrl) return download();
  const frame=revision;
  encoding.value=true;
  function fail() {
    if (frame!==revision) return;
    encoding.value=false;
    error.value="生成 PNG 失败，请重试";
  }
  // Encode once, only on request. Downloads use a short object URL. For
  // long-press use the same bytes inline under the existing offline CSP.
  try {
    still.value.toBlob(blob=>{
      if (frame!==revision) return;
      if (!blob?.size) return fail();
      try {
        const reader=new FileReader();
        reader.onerror=fail;
        reader.onload=()=>{
          if (frame!==revision) return;
          if (typeof reader.result!=="string" || !reader.result.startsWith("data:image/png;base64,")) return fail();
          png.value=reader.result;
          encoding.value=false;
          download(blob);
        };
        reader.readAsDataURL(blob);
      } catch { fail(); }
    },"image/png");
  } catch { fail(); }
}
</script>

<template>
  <div class="portrait">
    <FaceLayer ref="face" hidden/>
    <div class="print" :class="{glass:background===transparent}">
      <canvas ref="still" :width="side" :height="side" role="img" :aria-label="description" :hidden="!!png || !ready"/>
      <img v-if="png" :src="png" :alt="description" draggable="false"/>
    </div>
    <div class="skies" role="group" aria-label="留影背景">
      <button type="button" v-for="(title,i) in lights" :key="title" :aria-pressed="background===i" @click="background=i">
        <i :class="['morning','evening','night','glass'][i]" aria-hidden="true"/>{{ title }}
      </button>
    </div>
    <div class="features" role="group" aria-label="留影表情与方向">
      <button type="button" aria-label="上一个表情" @click="index=nextFace(index,-1)">‹</button>
      <select aria-label="留影表情" :value="index" @change="index=Number(($event.target as HTMLSelectElement).value)">
        <option v-for="(id,i) in expressions" :key="id" :value="i">{{ labels[id] }}</option>
      </select>
      <button type="button" aria-label="下一个表情" @click="index=nextFace(index,1)">›</button>
      <button type="button" class="mirror" :aria-pressed="mirror" @click="mirror=!mirror">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 1V19 M7 4L1 16H7Z M13 4L19 16H13Z"/>
        </svg>镜像
      </button>
    </div>
    <div class="output" role="status">
      <span v-if="error" role="alert">{{ error }}</span>
      <template v-else-if="!web">桌面可预览 · 请在 Web 海湾保存 PNG</template>
      <template v-else-if="encoding">正在生成 PNG…</template>
      <template v-else-if="png">已请求下载，也可长按或右键保存上图</template>
      <template v-else>1080 × 1080 · {{ background===transparent ? '透明贴纸' : '海湾头像' }} · 仅含画面</template>
    </div>
    <div class="actions">
      <button type="button" class="chip" @click="$emit('back')">继续试穿</button>
      <button v-if="web" type="button" class="done" :disabled="!ready || encoding" @click="save">
        <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">
          <path d="M10 2V13M5 8L10 13L15 8M2 13V17H18V13"/>
        </svg>保存 PNG
      </button>
    </div>
  </div>
</template>

<style scoped>
.portrait {font-size:14px}
.print {width:min(100%,clamp(130px,calc(94vh - 305px),335px));aspect-ratio:1;margin:auto;overflow:hidden;border-radius:21px;
  box-shadow:0 3px 13px #24425c20;background:#e7f1f0}
.print canvas,.print img {width:100%;height:100%;vertical-align:top}
.print img {user-select:auto;-webkit-touch-callout:default}
.skies,.features,.actions {display:flex;gap:6px}
.skies {margin:15px 0 8px}
.skies button,.features button,.features select {background:#e9f2f1;min-height:40px;border-radius:13px;font-weight:650}
.skies button {flex:1}
.skies i {width:18px;height:18px;border-radius:50%;box-shadow:inset 0 0 0 1px #23506322}
.morning {background:linear-gradient(#fff5a5,#58d9d0 60%,#1592aa)}
.evening {background:linear-gradient(#ffdd85,#fc8e9c 60%,#9466b8)}
.night {background:radial-gradient(circle at 34% 30%,#fff9cd 13%,transparent 15%),linear-gradient(#122852,#5558ad)}
.glass {background:conic-gradient(#d3e4e6 25%,white 0 50%,#d3e4e6 0 75%,white 0) 0 0/20px 20px}
i.glass {background-size:10px 10px}
.skies button[aria-pressed=true],.features button[aria-pressed=true] {background:#146d70;color:white}
.features select {font:inherit;font-weight:650;cursor:pointer;min-width:0;flex:1;border:0;color:inherit;text-align:center;text-align-last:center}
.features select:focus-visible {outline:3px solid #15668f;outline-offset:2px}
.features button {width:43px;font-size:24px}
.features .mirror {font-size:14px;width:28%}
.output {text-align:center;color:#456875;font-size:13px;padding:12px 0}
.output [role=alert] {color:#9f3c28}
.actions button {min-height:44px}
.actions .done {flex:1.5}
@media(max-width:380px){
  .skies button,.features .mirror {font-size:13px}
  .skies,.features {gap:4px}
  .skies i {width:14px;height:14px}
  .output {font-size:12px}
}
@media(max-height:650px) {
  .print {width:min(100%,clamp(116px,calc(94vh - 224px),320px))}
  .skies {margin:9px 0 6px}
  .skies button,.features button,.features select,.actions button {min-height:35px}
  .output {padding:7px 0}
}
</style>
