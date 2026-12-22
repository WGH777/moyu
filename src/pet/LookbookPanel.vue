<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, watch } from "vue";
import { paintStills } from "./artwork";
import { describe, editBook, lookId, readBook, suggestions, unpack, type Edit } from "./lookbook";
import { wardrobe, type Outfit } from "./outfit";

const props=defineProps<{image:HTMLImageElement;choice:Outfit}>();
defineEmits<{try:[set:Outfit]}>();
const book=shallowRef(readBook());
const chosen=computed(()=>lookId(props.choice));
const saved=computed(()=>book.value.ids.includes(chosen.value));
const mine=ref(book.value.ids.length>0);
const page=ref(0);
const notice=ref("");
const failed=ref(false);
const pending=ref<number|"clear">();
const cancel=ref<HTMLButtonElement>();
const cards=new Map<number,HTMLCanvasElement>();
const perPage=6;
const entries=computed(()=>mine.value ? book.value.ids.map(id=>{
  const {coat,charm}=unpack(id);
  return {id,title:wardrobe.coat.options[coat].name+" · "+wardrobe.charm.options[charm].name};
}) : suggestions);
const last=computed(()=>Math.max(0,Math.ceil(entries.value.length/perPage)-1));
const shown=computed(()=>entries.value.slice(page.value*perPage,(page.value+1)*perPage));
const hint=computed(()=>{
  if (notice.value) return notice.value;
  if (book.value.status==="blocked") return "无法读取本机收藏，仍可试穿灵感搭配";
  if (book.value.status==="invalid") return "收藏格式异常，可清空后重新收藏";
  return mine.value ? "点图试穿，换上后才会生效" : "点图试穿，喜欢的话再到衣橱收藏";
});
function draw() {
  try {
    paintStills(props.image,shown.value.map(({id})=>({set:unpack(id),canvas:cards.get(id)!})));
    failed.value=false;
  } catch { failed.value=true; }
}
onMounted(draw);
watch(shown,draw,{flush:"post"});
function browse(own:boolean,at=0) {
  pending.value=undefined;
  notice.value="";
  mine.value=own;
  page.value=at;
}
function ask(id:number|"clear") {
  pending.value=id;
  void nextTick(()=>cancel.value?.focus({preventScroll:true}));
}
function edit(action:Edit) {
  pending.value=undefined;
  const {book:next,result}=editBook(book.value,action);
  book.value=next;
  const added=action!=="clear" && "add" in action;
  if (result==="changed") {
    mine.value=!!next.ids.length;
    page.value=added || !mine.value ? 0 : Math.min(page.value,last.value);
  } else page.value=Math.min(page.value,last.value);
  notice.value={
    blocked:"本机存储不可用，收藏未更改",
    invalid:"收藏格式异常，请先清空收藏",
    stale:"收藏有更新，已刷新，请重新选择",
    same:"收藏没有变化",
    changed:added ? "已收藏在本机，身上的装扮未变" : action==="clear" ? "本机收藏已清空" : "已从衣橱移除，身上的装扮未变",
  }[result];
}
</script>

<template>
  <div class="lookbook">
    <div class="selection">
      <div><strong>这套搭配</strong> <span>· 仅存本机</span><small>{{ describe(choice) }}</small></div>
      <button type="button" :disabled="saved || book.status!=='ready' || pending!==undefined" @click="edit({add:chosen})">
        {{ saved ? '已收藏' : '收藏这套' }}
      </button>
    </div>
    <div class="shelves" role="group" aria-label="选择衣橱">
      <button type="button" :aria-pressed="!mine" @click="browse(false)">搭配灵感</button>
      <button type="button" :aria-pressed="mine" @click="browse(true)">我的收藏 · {{ book.ids.length }}</button>
      <button v-if="(mine && book.ids.length) || book.status==='invalid'" type="button" class="clear"
        :disabled="pending!==undefined" @click="ask('clear')">清空收藏</button>
    </div>
    <div v-if="shown.length" class="looks" :class="{compact:entries.length<=3}">
      <div v-for="({id,title},i) in shown" :key="id" class="look"
        :class="[['gold','pink','jade'][unpack(id).coat],{marked:pending===id || pending==='clear' && mine}]">
        <button type="button" class="card" :title="describe(unpack(id))" :disabled="pending!==undefined"
          :aria-label="'试穿'+(mine?'':title+' · ')+describe(unpack(id))" @click="$emit('try',unpack(id))">
          <canvas :ref="el=>{if(el) cards.set(id,el as HTMLCanvasElement); else cards.delete(id)}"
            width="219" height="189" aria-hidden="true" :hidden="failed"/>
          <span v-if="failed">{{ wardrobe.tail.options[unpack(id).tail].name }} · {{ wardrobe.pattern.options[unpack(id).pattern].name }}</span>
          {{ title }}
        </button>
        <button type="button" v-if="mine" class="remove" :disabled="pending!==undefined"
          :aria-label="'移除第'+(page*perPage+i+1)+'套 · '+describe(unpack(id))" title="移出收藏" @click="ask(id)">
          <svg width="13" height="13" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2L10 10M2 10L10 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        </button>
      </div>
    </div>
    <div v-else class="empty">
      <strong>{{ book.status==='ready' ? '衣橱还空着' : '暂时看不到收藏' }}</strong>
      <span v-if="book.status==='ready'">试穿喜欢的搭配，点「收藏这套」</span>
      <button type="button" class="chip" @click="browse(false)">去看搭配灵感</button>
    </div>
    <div v-if="pending!==undefined" class="confirm" role="group" aria-label="确认移除">
      <strong>{{ pending==='clear' ? '清空本机所有收藏？' : '移除第'+(book.ids.indexOf(pending)+1)+'套收藏？' }}</strong>
      <button type="button" ref="cancel" @click="pending=undefined">取消</button>
      <button type="button" class="clear" @click="edit(pending==='clear'?'clear':{remove:pending})">
        {{ pending==='clear' ? '确认清空' : '确认移除' }}
      </button>
    </div>
    <div class="pager" v-else>
      <span role="status">{{ hint }}</span>
      <template v-if="last">
        <button type="button" aria-label="上一页" :disabled="page===0" @click="browse(mine,page-1)">‹</button>
        <span>{{ page+1 }}/{{ last+1 }}</span>
        <button type="button" aria-label="下一页" :disabled="page===last" @click="browse(mine,page+1)">›</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.lookbook {font-size:14px;--cell:clamp(86px,21vh,134px)}
.selection,.shelves,.pager,.confirm,.empty {display:flex;align-items:center;gap:7px}
.selection {justify-content:space-between;padding:12px 14px;background:#e3f5ef;border-radius:18px}
.selection span,.selection small {color:#42636c;font-size:12px}
.selection small {display:block;margin-top:3px}
.selection button {background:#137980;color:white;font-weight:650;min-height:38px;border-radius:15px;padding-inline:13px;white-space:nowrap}
.shelves {margin:9px 0;gap:14px}
.shelves button,.confirm button {min-height:35px;font-weight:650;color:#537080}
.shelves button[aria-pressed=true] {color:#126761;box-shadow:inset 0 -3px #16837a}
.shelves .clear,.confirm .clear {font-size:13px;color:#a23e31}
.shelves .clear {margin-left:auto}
.confirm strong,.pager span:first-child {margin:0 auto 0 0}
.looks {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat(2,var(--cell));gap:8px}
.looks.compact {grid-template-rows:var(--cell)}
.gold {background:linear-gradient(155deg,#fff5da,#ffe2bb)}
.pink {background:linear-gradient(155deg,#fff0eb,#ffdae4)}
.jade {background:linear-gradient(155deg,#e3fcf4,#beebe8)}
.look,.card {position:relative;border-radius:17px}
.look.marked {box-shadow:inset 0 0 0 2px #a64332}
.marked .remove {background:#a64332;color:#fff}
.marked button:disabled {opacity:1}
.card {height:100%;width:100%;flex-direction:column;font-weight:650;font-size:13px;gap:1px}
.card canvas {max-width:94%;height:70%;object-fit:contain}
.remove {position:absolute;right:0;top:0;width:30px;height:30px;border-radius:50%;background:#fffdf1e8;color:#704747}
.empty {height:calc(2 * var(--cell) + 8px);flex-direction:column;justify-content:center;background:#eef6f3;border-radius:18px}
.empty span {font-size:13px}
.empty button {flex:none;padding-inline:18px;background:white;margin-top:7px}
.pager,.confirm {margin-top:8px;min-height:37px;font-size:13px;line-height:1.4}
.pager {color:#466472}
.pager button {background:#e4f1f1;min-width:35px;height:35px;font-size:24px;line-height:1;border-radius:50%}
.confirm button {padding-inline:7px;background:#eaf4f3;border-radius:12px}
.confirm button.clear {background:#ffe4dc}
@media(hover:hover){.card:enabled:hover {box-shadow:inset 0 0 0 2px #10726f}}
@media(max-width:380px){
  .selection {padding:8px;gap:3px}
  .selection small {font-size:11px}
  .selection button {padding-inline:9px;font-size:13px}
  .shelves {font-size:13px;gap:9px}
  .looks,.pager {gap:5px}
  .card,.pager,.confirm {font-size:12px}
  .remove {width:25px;height:25px}
  .pager button {min-width:30px;height:30px}
}
@media(max-height:490px){
  .lookbook {--cell:clamp(70px,calc(47vh - 107px),109px)}
  .selection {padding-block:6px}
  .selection small {margin-top:0}
  .shelves {margin:3px 0 5px}
  .card {font-size:11px}
  .pager,.confirm {margin-top:4px;min-height:34px}
}
</style>
