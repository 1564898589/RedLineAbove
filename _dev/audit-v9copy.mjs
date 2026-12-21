// V9 文案审计（静态）：扫描 index.html 旧内联层 + V9 模块层的全部可见中文文案
// 检查：套话命中、长句模板重复、文案量；带断言退出码供验收调用
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = dirname(fileURLToPath(import.meta.url)) + "/..";
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const s = html.indexOf('<script id="hx-modules-begin">');
const e = html.indexOf('<script id="hx-modules-end"></script>');
const core = html.slice(0, s) + html.slice(e);
/* 模块层剔除 BANNED 自检词表本身（那是规则清单，不是玩家可见文案） */
const mods = html.slice(s, e).replace(/var BANNED = \[[\s\S]*?\];/, "");

const re = /"((?:[^"\\]|\\.){4,})"|`([^`]{4,})`/g;
/* 主题回响/专名在结局与档案各出现一次，不算模板；HTML 拼接碎片不算文案 */
const LONG_OK = new Set(["线索处置、巡视整改与立案审查", "记得这叠材料每一次寄往何处的档案室人员", "算过实际能做到多少的乡镇统计员",
  "最初坚持只报 60% 的那位科长", "上个月报过一次非零的科室负责人", "第一次真出事之后调值班表的人", "下一次农村义务教育经费核查",
  "抄下来的东西不算你的，也不算没有", "九类身份 · 看得见与担得起", " 的名字没写成给人看的话", "定下来那一条第二年就没兑现",
  /* 原籍/省名剥壳的正则代码片段，不是给玩家看的文案 */
  ").replace(/省|自治区|市/g, ", ").replace(/^原籍/, "]);

function scan(label, text) {
  let m, total = 0, chars = 0;
  const cnt = new Map();
  while ((m = re.exec(text))) {
    const t = (m[1] || m[2] || "").replace(/\\n/g, " ");
    if (!/[\u4e00-\u9fff]/.test(t)) continue;
    if (/^[a-z0-9_#.%():;,\-\/\[\] ]+$/i.test(t)) continue;
    total++; chars += t.length;
    cnt.set(t, (cnt.get(t) || 0) + 1);
  }
  const topRep = [...cnt.entries()].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
  const longDup = [...cnt.entries()].filter(([t, n]) => n >= 2 && t.length >= 12 && !/[<>'+]/.test(t) && !LONG_OK.has(t)).sort((a, b) => b[1] - a[1]);
  console.log(label + "可见中文串: " + total + " 条，去重 " + cnt.size + " 条，共 " + chars + " 字；重复≥3 次: " + topRep.length + " 条；长句重复≥2 次: " + longDup.length + " 条");
  for (const [t, n] of longDup.slice(0, 40)) console.log("  " + n + " × " + JSON.stringify(t).slice(0, 100));
  return { total, chars, longDup };
}

const a = scan("旧内联层", core);
const b = scan("V9 模块层", mods);

const generic = ["您的决策意义重大", "产生深远影响", "国家进入新阶段", "取得积极成效", "您成功完成", "关系有所改善", "获得支持", "意义深远", "影响深远", "高度重视、狠抓落实", "扎实推进", "久久为功", "真金白银投入", "主动认领、扎实推进"];
const hits = [];
for (const w of generic) {
  let c = 0, i = 0;
  while ((i = core.indexOf(w, i)) >= 0) { c++; i += w.length; }
  let j = 0, cm = 0;
  while ((j = mods.indexOf(w, j)) >= 0) { cm++; j += w.length; }
  if (c + cm) hits.push([w, c + cm]);
}
console.log("套话命中（旧层+模块层）: " + (hits.map(([w, c]) => w + ":" + c).join("  ") || "（无）"));
const fails = [];
if (hits.length) fails.push("套话未清零");
if (a.longDup.length) fails.push("旧层存在长句模板重复 " + a.longDup.length + " 条");
if (b.longDup.length) fails.push("模块层存在长句模板重复 " + b.longDup.length + " 条");
if (a.total < 10000) fails.push("旧可见文案量异常 " + a.total);
if (b.chars < 100000) fails.push("V9 可见文案量异常 " + b.chars);
console.log(fails.length ? "COPY AUDIT FAIL: " + fails.join("；") : "COPY AUDIT ALL OK");
if (fails.length) process.exitCode = 1;
