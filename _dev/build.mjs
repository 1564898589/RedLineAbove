#!/usr/bin/env node
// 零依赖构建设：把 src/ 下的模块按清单顺序内联回 index.html，保持"双击可运行"的单文件。
// - 标记：<script id="hx-modules-begin"></script> ... <script id="hx-modules-end"></script>
// - 可重复执行（幂等）：每次先删旧注入块再写新块。
// - 模块为普通脚本片段（非 ES module），通过 window.HX.<module> 暴露接口。
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url)) + "/..";
const HTML = join(ROOT, "index.html");
const SRC = join(ROOT, "src");

// 清单：文件相对 src/ 的路径，按依赖顺序（底层先）。新模块加这里即被内联。
const MODULES = [
  "v2/core.js",
  "data/geo_base.js",
  "world/intl_data.js",
  "world/world_map.js",
  "v2/names.js",
  "v2/geo_elev.js",
  "v2/geo.js",
  "v2/world.js",
  "data/scenes.js",
  "world/ext_art.js",
  "world/map.js",
  "world/village.js",
  "world/drill.js",
  "world/transport.js",
  "world/admin.js",
  "economy/economy.js",
  "world/policy.js",
  "economy/macro.js",
  "world/dynamics.js",
  "events/chains.js",
  "ui/viz.js",
  "ui/scenes.js",
  "ui/portraits.js",
  "story/core.js",
  "story/content.js",
  "story/events_lib.js",
  "story/memoir.js",
  "politics/policy_depth.js",
  "story/npc_life.js",
  "story/dossier.js",
  "world/hx32.js",
  "world/intl_art.js",
  "world/intl_sim.js",
  "world/intl_sim2.js",
  "world/intl_sim3.js",
  "world/intl.js",
  "world/intl_ui.js",
  "world/intl_detail.js",
  "world/households.js",
  "world/command.js",
  "world/forecast.js",
  "world/news.js",
  "world/live.js",
  "world/timeline.js",
  "world/factions.js",
  "world/music.js",
  "world/ending_art.js",
];

const BEGIN = '<script id="hx-modules-begin">/* hx-build:auto — 由 _dev/build.mjs 生成，勿手改 */</script>';
const END   = '<script id="hx-modules-end"></script>';

function readAll() {
  let html = readFileSync(HTML, "utf8");
  const hasBegin = html.indexOf(BEGIN) >= 0;
  const hasEnd = html.indexOf(END) >= 0;
  if (!hasBegin || !hasEnd) {
    // 首次：在 </body> 前注入一对标记
    html = html.replace("</body>", BEGIN + "\n" + END + "\n</body>");
  } else {
    // 删掉旧注入内容，保留标记
    const re = new RegExp(BEGIN.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\\s\\S]*?" + END.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    html = html.replace(re, BEGIN + "\n" + END);
  }
  return html;
}

function build() {
  let html = readAll();
  let total = 0;
  const chunks = [];
  for (const rel of MODULES) {
    const p = join(SRC, rel);
    let code;
    try { code = readFileSync(p, "utf8"); }
    catch (e) { console.error("缺少模块：" + rel); process.exitCode = 1; return; }
    total += Buffer.byteLength(code);
    // 转义 </script>，防止提前闭合
    code = code.replace(/<\/script>/g, "<\\/script>");
    chunks.push(`<script data-build="${rel}">\n${code}\n</script>`);
  }
  // 把注入块内容放在 BEGIN 与 END 之间
  const bundle = chunks.join("\n");
  html = html.replace(END, bundle + "\n" + END);
  writeFileSync(HTML, html);
  console.log(`构建完成：${MODULES.length} 个模块内联，模块代码 ${(total/1024).toFixed(1)} KB，index.html 现 ${(Buffer.byteLength(html)/1024/1024).toFixed(2)} MB`);
}

build();
