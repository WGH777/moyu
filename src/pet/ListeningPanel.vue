<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, toRef, watch } from "vue";
import { listen, feelings, modes, performanceCue, type PerformanceCue, type Answer, type Feeling, type Input, type Mode } from "./listening";
import { asksForStory, storyFor, type Moment } from "./bayStories";
import { useConversationPrivacy } from "./useConversationPrivacy";
import Glyph from "./Glyph.vue";

const props = defineProps<{ name:string; paused:boolean; moment:Moment; host:Window }>();
const emit = defineEmits<{ act:[action:PerformanceCue]; close:[] }>();
const mode = ref<Mode>("auto");
const field = ref<HTMLTextAreaElement>();
const answer = shallowRef<Answer>();
const tale = shallowRef<ReturnType<typeof storyFor>>();
const ending = ref("");
const draft = ref("");
const thought = computed(()=>answer.value?.thought);
const holding = computed(()=>!!thought.value?.holding);
const hush = computed(()=>thought.value?.action==="hush");
const safety = computed(()=>thought.value?.action==="safety");
const low = computed(()=>!!thought.value && !["unsure","glad","lighter"].includes(thought.value.feeling));
const prompt = computed(()=>["今天过得怎么样？","有什么想说的，我听着。","我准备好给你打气啦。","遇到什么离谱事了？"][Object.keys(modes).indexOf(mode.value)]);
const { covered, composing, cover, reveal, escape, key } =
  useConversationPrivacy(toRef(props,"host"),()=>emit("act","hush"));
defineExpose({ escape, covered });
watch(()=>props.paused,()=>{ composing.value=false; });
function focusField() {
  if (!covered.value && !props.paused && props.host.document.hasFocus())
    field.value?.focus({preventScroll:true});
}
function resumePanel() {
  if (props.paused || !reveal()) return;
  // Do not replay an earlier joke or celebration on return.
  emit("act",holding.value ? "hug" : hush.value ? "hush" : safety.value ? "safety" : "listen");
  void nextTick(focusField);
}
function tell() {
  answer.value = undefined;
  mode.value = "auto";
  draft.value = ending.value = "";
  tale.value = storyFor(props.moment);
  emit("act","tell");
}
function choose(i:number) {
  const option = tale.value?.endings[i];
  if (!option) return;
  ending.value = option.words;
  emit("act",option.action);
}
function prefer(choice:Mode) {
  if (tale.value) {
    tale.value = undefined;
    ending.value = "";
    emit("act","listen");
  } else if (choice === mode.value && !holding.value) return;
  mode.value = choice;
  if (!draft.value.trim() && thought.value) respond({type:"reframe"});
}
function respond(input:Input) {
  const reply = listen(thought.value,input,mode.value);
  if (!reply) return;
  tale.value = undefined;
  ending.value = "";
  if (input.type==="say") draft.value = "";
  answer.value = reply;
  mode.value = reply.thought.mode;
  emit("act",performanceCue(reply.thought));
  if (input.type==="resume" || input.type==="say") void nextTick(focusField);
}
function send() {
  if (props.paused || covered.value || composing.value || !draft.value.trim() || safety.value || hush.value) return;
  if (asksForStory(draft.value)) tell();
  else respond({type:"say",text:draft.value});
}
function correct(event:Event) {
  respond({type:"correct",feeling:(event.target as HTMLSelectElement).value as Feeling});
}
function close() {
  draft.value="";
  answer.value=undefined;
  emit("close");
}
onMounted(focusField);
onBeforeUnmount(()=>{draft.value="";answer.value=undefined;});
</script>

<template>
  <section class="listen" :class="{hush}" aria-label="说说心里话" data-no-window-drag>
    <div class="bar">
      <b><Glyph icon="talk"/>{{ name }}</b>
      <small>{{ covered ? '对话已收起' : hush ? '安静陪伴中' : '本地回应 · 不存档' }}</small>
      <button v-if="!covered" class="fold" title="收起对话，保留草稿" @click="cover">收起</button>
      <button class="finish" @click="close" title="结束并清空这次对话">结束</button>
    </div>
    <button v-if="covered && !paused" class="again" @click="resumePanel">继续聊</button>
    <fieldset v-else-if="!paused">
      <div v-if="hush" class="hush-actions">
        <button v-if="holding" class="again" @click="respond({type:'release'})">松开</button>
        <button class="again" @click="respond({type:'resume'})">我想说话了</button>
      </div>
      <template v-else>
        <p class="reply" role="status" aria-live="polite" aria-atomic="true">{{ ending || tale?.opener || answer?.words || prompt }}</p>
        <div class="feedback" v-if="safety">
          <button @click="respond({type:'safe'})">我现在安全</button>
        </div>
        <template v-else>
          <div class="feedback" v-if="tale && !ending">
            <button v-for="(option,i) in tale.endings" :key="i" @click="choose(i)">{{ option.choice }}</button>
          </div>
          <div class="feedback" v-else-if="!answer && !tale && mode==='auto'">
            <button :disabled="!!draft.trim()" @click="tell"><Glyph icon="fish"/>听听{{ name }}的故事</button>
          </div>
          <div class="feedback" v-else-if="thought && answer">
            <label title="猜得不准？点这里纠正">{{ thought.feeling==="unsure" ? "选心情" : "心情 · "+feelings[thought.feeling] }}<i></i>
              <select :value="thought.feeling" aria-label="纠正团团猜的心情" @change="correct">
                <option v-for="(label,id) in feelings" :key="id" :value="id">{{ label }}</option>
              </select>
            </label>
            <button v-if="low" @click="respond({type:'better'})">好些了</button>
            <button v-if="low" @click="respond({type:'still'})">还是难受</button>
          </div>
          <div class="modes" role="group" aria-label="接下来希望团团怎么回应">
            <button v-for="(label,id) in modes" :key="id" :aria-pressed="mode===id" @click="prefer(id)">{{ label }}</button>
            <button class="hug" :aria-pressed="holding" @click="respond({type:holding?'release':'hug'})">
              <Glyph icon="heart"/>{{ holding ? "松开" : "抱抱" }}
            </button>
            <button class="stay" @click="respond({type:'quiet'})">静静陪我</button>
          </div>
          <form @submit.prevent="send" autocomplete="off">
            <textarea ref="field" v-model="draft" aria-label="想说的话" :placeholder="answer?'接着说，我在听…':'今天有件事想告诉你…'"
              maxlength="500" rows="2" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off"
              @compositionstart="composing=true" @compositionend="composing=false" @blur="composing=false" @keydown="key($event,send)"></textarea>
            <button type="submit" :disabled="!draft.trim()" :aria-label="'说给'+name+'听'">说给你听</button>
          </form>
        </template>
      </template>
    </fieldset>
    <p v-else class="reply" role="status">已暂停</p>
  </section>
</template>

<style scoped>
.listen {pointer-events:auto;background:linear-gradient(155deg,#fffffff9,#f2fffcfa);border:1.5px solid white;box-shadow:0 6px 0 #95dcca,0 14px 34px #15526430;
  padding:15px 20px 18px;border-radius:26px;width:min(540px,calc(100vw - 28px));max-height:74dvh;overflow:auto;color:#204e60;text-align:left;user-select:text}
.bar,.bar b,.feedback,.modes,form {display:flex;align-items:center;gap:8px}
.bar b {font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.bar b svg{flex-shrink:0;color:#13877f}
.bar small {font-size:13px;color:#496a74;flex-shrink:0;margin-right:auto}
.fold,.finish {font-size:14px;color:#196567;background:#e6f5f1;border-radius:13px;font-weight:700;min-width:52px;min-height:32px}
fieldset {padding:0;border:0;margin:0;min-width:0}
.reply {font-size:16px;line-height:1.6;font-weight:550;margin:9px 0 12px;overflow-wrap:anywhere;color:#184456;}
.modes {display:flex;gap:5px}
.modes button,.feedback button,.again,.feedback label {position:relative;min-height:34px;flex:1;background:#e4f3f2;border-radius:12px;color:#2f5e6f;font-size:14px;font-weight:620;white-space:nowrap}
.modes button[aria-pressed=true] {background:#176d72;color:white}
.modes .stay {background:#ffe8d2;color:#7c4129;flex:1.74}
.modes .hug {background:#ffe4e3;color:#923852;flex:1.42}
.modes .hug[aria-pressed=true] {background:#a83859;color:white}
.modes .hug svg {width:17px;height:17px}
.hush-actions{display:flex;justify-content:center;gap:10px}
.hush-actions .again{flex:0 0 auto;margin:10px 0 0}
@media(max-width:430px){.modes .hug{flex:1.05}.modes .hug svg{display:none}}
.feedback {margin:0 0 8px;gap:6px}
.feedback label,.feedback button {display:flex;align-items:center;justify-content:center;flex:0 1 auto;padding:0 10px;background:#fff0d5;color:#7c5127}
.feedback label {gap:7px;background:#d8f0f8;color:#2a5a70}
.feedback svg{width:20px;height:20px}
.feedback select {position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;font:inherit}
.feedback label:focus-within {outline:2px solid #187a86}
.feedback i {width:7px;height:7px;transform:rotate(45deg);border:solid currentColor;border-width:0 2px 2px 0;margin-top:-3px}
.again {display:block;padding:0 19px;margin:10px auto 0}
form {margin-top:10px}
textarea {border:1px solid #bddeda;font:inherit;font-size:16px;line-height:1.35;resize:none;border-radius:15px;background:white;color:inherit;flex:1;min-width:0;padding:10px;user-select:text;-webkit-user-select:text}
textarea::placeholder {color:#60818b}
textarea:focus {outline:2px solid #36a699}
form button {min-height:48px;padding:0 15px;border-radius:16px;font-size:15px;font-weight:700;background:#147771;color:white}
@media (max-width:420px),(max-height:600px) {
  .listen {padding:12px;width:calc(100vw - 16px);max-width:500px;border-radius:20px}
  .bar,.bar b,form {gap:6px}.bar small{font-size:12px}
  .modes {gap:3px}.feedback {gap:4px}.feedback label,.feedback button{padding:0 8px}
  .reply{line-height:1.45;margin:8px 0}
  form button{padding:0 9px;font-size:14px}
}
@media(max-width:368px) {
  .bar b svg{display:none}.bar{gap:4px}.fold,.finish{min-width:42px}
}
@media(max-height:510px) {
  .listen {padding:8px 10px;box-shadow:0 3px 0 #95dcca}
  .reply{font-size:14px;margin:5px 0}
  .bar b{font-size:14px}.bar b svg{width:18px;height:18px}
  .fold,.finish,.modes button,.feedback label,.feedback button{min-height:28px;font-size:13px}
  .feedback{margin-bottom:4px}form{margin-top:6px}
  textarea {height:40px;padding:7px}form button{min-height:38px}
}
</style>
