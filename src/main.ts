import { createApp } from "vue";

async function start() {
  const lab = import.meta.env.DEV && new URLSearchParams(location.search).has("lab");
  const page = lab ? await import("./Lab.vue") : await import("./App.vue");
  createApp(page.default).mount("#app");
}
void start();
