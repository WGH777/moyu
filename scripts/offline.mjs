// Standalone, offline Web build. No external scripts, network, or install.
import { build } from "vite";
import vue from "@vitejs/plugin-vue";
import { mkdir, writeFile, readFile } from "node:fs/promises";

const result = await build({
  configFile: false, publicDir: false, plugins: [vue()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: { write: false, lib: { entry: "src/main.ts", name: "Moyu", formats: ["iife"] } },
});
const files = [result].flat().flatMap(r => r.output);
const js = files.find(f => f.type === "chunk").code;
const css = files.find(f => f.fileName.endsWith(".css")).source;
if (files.length !== 2 || !js.includes("data:image/png") || /<\/script/i.test(js)) throw Error("离线资源检查失败");
const policy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const page = (await readFile("index.html","utf8"))
  .replace("</head>", () => '<meta http-equiv="Content-Security-Policy" content="'+policy+'"><style>'+css+'</style></head>')
  .replace('<script type="module" src="/src/main.ts"></script>', () => '<script>'+js+'</script>');
if (page.includes('src="/src/')) throw Error("入口尚未内联");
await mkdir("dist", {recursive:true});
await writeFile("dist/moyu.html",page);
