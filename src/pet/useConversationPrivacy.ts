import { onScopeDispose, ref, watch, type Ref } from "vue";

// Only listen to the window displaying the pet. Gaining focus never reveals
// a hidden draft. No storage, global hotkeys or background polling.
export function useConversationPrivacy(host:Readonly<Ref<Window>>, whenCovered:()=>void) {
  const covered = ref(false);
  const composing = ref(false);
  function cover() {
    if (covered.value) return;
    covered.value = true;
    composing.value = false;
    whenCovered();
  }
  function reveal() {
    if (host.value.document.hidden) return false;
    covered.value = false;
    return true;
  }
  function attach(target:Window) {
    const doc=target.document;
    const visibility=()=>{ if (doc.hidden) cover(); };
    target.addEventListener("blur",cover);
    target.addEventListener("pagehide",cover);
    doc.addEventListener("visibilitychange",visibility);
    visibility();
    return ()=>{
      target.removeEventListener("blur",cover);
      target.removeEventListener("pagehide",cover);
      doc.removeEventListener("visibilitychange",visibility);
    };
  }
  let detach=attach(host.value);
  watch(host,target=>{
    // The document picture-in-picture window can close mid-conversation.
    cover();
    detach();
    detach=attach(target);
  },{flush:"sync"});
  onScopeDispose(()=>detach());

  function escape(e:KeyboardEvent) {
    if (e.defaultPrevented || composing.value || e.isComposing || e.keyCode===229) return;
    e.preventDefault();
    cover();
  }
  function key(e:KeyboardEvent,send:()=>void) {
    // The IME owns candidate selection and dismissal. A held Enter must not
    // submit again or add an unwanted line to the next message.
    if (e.isComposing || composing.value || e.keyCode===229) {
      e.stopPropagation();
      return;
    }
    if (e.defaultPrevented || e.key!=="Enter" || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    if (!e.repeat && !covered.value) send();
  }
  return { covered, composing, cover, reveal, escape, key };
}
