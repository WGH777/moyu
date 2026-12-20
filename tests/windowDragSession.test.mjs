import { test } from "node:test";
import { strict as assert } from "node:assert";
import { getEventListeners } from "node:events";
import { createWindowDragSession } from "../src/composables/windowDragSession.ts";

// Model only pointer delivery and Tauri handoff. No OS window is created.
function fixture(move = async () => {}) {
  const host = new EventTarget();
  const doc = Object.assign(new EventTarget(), { defaultView: host, hidden: false });
  let captured;
  const region = Object.assign(new EventTarget(), {
    ownerDocument: doc,
    closest: () => null,
    setPointerCapture: id => { captured = id; },
    hasPointerCapture: id => captured === id,
    releasePointerCapture: () => { captured = undefined; },
  });
  const log = [], completions = [];
  const session = createWindowDragSession({
    tap: held => { completions.push(held); log.push("tap"); },
    interrupted: () => completions.push("cancel"),
    moveWindow: () => {
      log.push(captured === undefined ? "move" : "still captured");
      return move();
    },
    failed: () => log.push("failed"),
  });
  const pointer = (type, init) => Object.assign(new Event(type, {cancelable:true}), {
    pointerId: 8, screenX: -310, screenY: 50, isPrimary: true,
    pointerType: "mouse", button: 0, buttons: type === "pointerup" ? 0 : 1,
  }, init);
  function down(init, target = region) {
    const event = pointer("pointerdown", init);
    session.begin(event, region, target);
    return event.defaultPrevented;
  }
  function send(type, init, to = host) {
    to.dispatchEvent(pointer(type, init));
  }
  function clean() {
    assert.equal(captured, undefined);
    for (const name of ["pointermove", "pointerup", "pointercancel", "blur"]) {
      assert.equal(getEventListeners(host, name).length, 0, name);
    }
    assert.equal(getEventListeners(doc,"visibilitychange").length, 0);
    assert.equal(getEventListeners(region,"lostpointercapture").length, 0);
  }
  return { host, doc, region, log, completions, session, down, send, clean };
}

test("桌宠暗号只读完整轻点的按住时间，丢失捕获、远处松手和拖动各取消一次", () => {
  const {down,send,region,clean,completions} = fixture();
  down();
  send("lostpointercapture",{},region);
  send("pointerup");
  down();
  send("pointerup",{screenX:-281});
  down();
  send("pointermove",{screenY:60});
  send("pointerup");
  clean();
  assert.deepEqual(completions,["cancel","cancel","cancel"]);
  down();
  send("pointerup");
  clean();
  assert.equal(completions.length,4);
  assert.ok(Number.isFinite(completions[3]) && completions[3]>=0);
});

test("原生鼠标轻点容许 6 像素抖动，只触发一次反馈", () => {
  const { down, send, clean, log } = fixture();
  assert.ok(down());
  send("pointermove", { screenX:-304 });
  send("pointerup", { screenX:-304 });
  send("pointerup");
  clean();
  assert.deepEqual(log, ["tap"]);
});

test("超过阈值先释放捕获，再交给系统。即使没有松手事件，下次轻点仍能生效", () => {
  const { down, send, clean, log } = fixture();
  down();
  send("pointermove", { screenX:-315, screenY:55 });
  send("pointermove", { screenX:-320 });
  clean();
  down();
  send("pointerup");
  clean();
  assert.deepEqual(log, ["move","tap"]);
});

test("失焦、隐藏、丢失捕获、松键和主动取消均清理状态，不计轻点", () => {
  for (const end of ["blur","hide","lostpointercapture","pointercancel","released","cancel"]) {
    const { down, send, clean, log, doc, region, session } = fixture();
    down();
    if (end === "hide") { doc.hidden = true; send("visibilitychange", {}, doc); doc.hidden = false; }
    else if (end === "lostpointercapture") send(end, {}, region);
    else if (end === "released") send("pointermove", { buttons:0, screenY:98 });
    else if (end === "cancel") session.cancel();
    else send(end);
    clean();
    send("pointerup");
    down();
    send("pointerup");
    assert.deepEqual(log, ["tap"], end);
    clean();
  }
});

test("忽略按钮、右键、多键、触摸和其他指针，远处松手不误判为点按", () => {
  const { down, send, clean, log } = fixture();
  assert.equal(down({}, { closest: selector => selector.includes("button") }), false);
  for (const init of [{ button:2 }, { buttons:3 }, { pointerType:"touch" }, { isPrimary:false }]) {
    assert.equal(down(init), false);
    clean();
  }
  down();
  send("pointermove", { pointerId:9, screenY:85 });
  send("pointerup", { pointerId:9 });
  send("pointerup", { screenY:61 });
  clean();
  assert.deepEqual(log, []);
});

test("初始化捕获失败后可重试，不残留鼠标监听", () => {
  const { region, down, send, clean, log } = fixture();
  const capture = region.setPointerCapture;
  region.setPointerCapture = () => { throw new Error("capture unavailable"); };
  down();
  clean();
  region.setPointerCapture = capture;
  down();
  send("pointerup");
  clean();
  assert.deepEqual(log, ["failed","tap"]);
});

test("原生拖动调用抛错或异步拒绝不阻塞下一次操作", async () => {
  for (const fail of [() => { throw new Error("failed"); }, async () => { throw new Error("failed"); }]) {
    const { down, send, clean, log } = fixture(fail);
    down();
    send("pointermove", { screenX:-300 });
    await Promise.resolve();
    clean();
    down();
    send("pointerup");
    clean();
    assert.deepEqual(log, ["move","failed","tap"]);
  }
});

test("系统迟到的拖动失败不盖掉下一次轻点，等待期间不持有捕获", async () => {
  for (const released of [false, true]) {
    const drag = Promise.withResolvers();
    const { down, send, clean, log } = fixture(() => drag.promise);
    down();
    send("pointermove", { screenX:-300 });
    clean();
    down();
    if (released) send("pointerup");
    drag.reject(new Error("late failure"));
    await Promise.resolve();
    if (!released) send("pointerup");
    assert.deepEqual(log, ["move","tap"]);
    clean();
  }
});

test("切窗、取消或页面隐藏后，原生拖动的迟到错误保持安静", async () => {
  for (const end of ["blur","cancel","hidden"]) {
    const drag = Promise.withResolvers();
    const { host, doc, down, send, clean, log, session } = fixture(() => drag.promise);
    down();
    send("pointermove", { screenY:60 });
    clean();
    if (end === "blur") {
      // App.vue also cancels on blur after the OS has taken the pointer.
      host.addEventListener("blur", session.cancel, { once:true });
      send("blur");
    } else if (end === "cancel") session.cancel();
    else doc.hidden = true;
    drag.reject(new Error("late failure"));
    await Promise.resolve();
    assert.deepEqual(log, ["move"], end);
    doc.hidden = false;
    down();
    send("pointerup");
    assert.deepEqual(log, ["move","tap"], end);
    clean();
  }
});

test("重试时只报告当前拖动的失败，较早的成功或失败都不影响它", async () => {
  for (const outcome of ["resolve","reject"]) {
    const first = Promise.withResolvers(), retry = Promise.withResolvers();
    const queue = [first,retry];
    const { down, send, clean, log } = fixture(() => queue.shift().promise);
    for (let i=0; i<2; i++) {
      down();
      send("pointermove", { screenX:-320 });
      clean();
    }
    first[outcome]();
    await Promise.resolve();
    assert.deepEqual(log, ["move","move"]);
    retry.reject(new Error("current failure"));
    await Promise.resolve();
    assert.deepEqual(log, ["move","move","failed"]);
    clean();
  }
});
