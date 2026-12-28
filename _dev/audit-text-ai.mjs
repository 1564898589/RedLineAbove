// audit-text-ai.mjs —— 玩家可见文本 AI 腔 / 口号 / 时代词静态审计（只读，输出汇总与样本）
// 用法：node _dev/audit-text-ai.mjs [--samples 8] [--dump out.txt]
import fs from "node:fs";

const args = process.argv.slice(2);
const getArg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const samplesN = +(getArg("--samples", "6"));
const dumpTo = getArg("--dump", "");
const files = ["index.html", "src/story/events_lib.js", "src/story/content.js", "src/events/chains.js",
  "src/world/live.js", "src/world/news.js", "src/world/dynamics.js", "src/world/households.js",
  "src/world/policy.js", "src/world/intl_sim3.js", "src/world/intl.js", "src/story/memoir.js", "src/story/npc_life.js"];

const PATS = [
  ["对举-不是X而是Y", /不是[^。！？\n“”"]{1,26}而是/g],
  ["对举-并非X而是Y", /并非[^。！？\n“”"]{1,26}而是/g],
  ["对举-不只是X更是Y", /不只是[^。！？\n“”"]{1,22}更是/g],
  ["对举-与其说不如说", /与其说[^。！？\n“”"]{1,24}不如说/g],
  ["对举-表面X实际Y", /表面(?:上)?[^。！？\n“”"]{1,24}实际(?:上)?/g],
  ["对举-看似X实则Y", /看似[^。！？\n“”"]{1,22}(?:实则|其实)/g],
  ["对举-真正的X是Y", /真正的[^。！？\n“”"]{1,14}，?是/g],
  ["升华-这让他明白", /(?:让人|使他|让她|让他|使他明白|让人明白|他终于明白|这才明白|也许.{0,8}这就是|或许.{0,8}这就是)/g],
  ["升华-多年以后", /多年以后|许多年后|很多年后|总有一天/g],
  ["升华-三连让/是", /让[^。！？\n“”]{2,14}，让[^。！？\n“”]{2,14}，让/g],
  ["升华-不是句号", /，?这就是[^。！？\n“”]{2,18}。(?=.{0,3}$)/g],
  ["口号词", /淬炼|底色|成色|答卷|赶考|压舱石|定盘星|久久为功|驰而不息|钉钉子|抓铁有痕|踏石留印|生动实践|谱写|华章|星辰大海|奔赴|赋能|抓手|闭环|新台阶|新高度|新篇章|再出发|新征程|强劲动力|快进键|加速度|绘就|奏响|唱响|擦亮|厚植|涵养|筑牢|夯实|砥砺|淬火|洗礼|号角|巨轮|澎湃|铿锵|嘹亮|组合拳|顶层设计|底层逻辑|方法论|颗粒度|拉通|沉淀/g],
  ["网络/现代词", /内卷|躺平|破防|打工人|社畜|社恐|卷王|yyds|绝绝子|硬核|干货|凡尔赛|吃瓜|打卡|赛道|流量|出圈|降维打击|996|福报|我太难了|离谱|整活|玩梗|吐槽|安利|种草|拔草|栓Q|社死|PUA|情绪价值|边界感|立人设|人设|复盘|赋能|抓手|闭环|链路|颗粒度|对齐|拉通|底层逻辑|顶层设计|互联网\+|大数据|区块链|元宇宙/g],
  ["口号-排比三顿", /[^。！？\n“”]{2,10}，[^。！？\n“”]{2,10}，[^。！？\n“”]{2,10}。[”"]?$/g],
];
const CN = /[\u4e00-\u9fa5]{2,}/;

function clean(text) {
  // 去 /* */ 与行注释（保留换行/长度），粗略但够静态审计
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, (m, a) => a + " ".repeat(m.length - a.length));
}
function extractStrings(text) {
  // 提取单行内的引号字符串（运行时可见文本主要来自字面量），保留行号
  const out = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const re = /(["'])((?:\\.|(?!\1)[^\\])*?)\1/g;
    let m;
    while ((m = re.exec(line))) {
      const s = m[2];
      if (s && CN.test(s) && s.length <= 400) out.push({ line: i + 1, s });
    }
  }
  return out;
}

let report = [];
let grandTotal = 0;
for (const f of files) {
  if (!fs.existsSync(f)) continue;
  const raw = fs.readFileSync(f, "utf8");
  const strings = extractStrings(clean(raw));
  const zhChars = strings.reduce((a, x) => a + (x.s.match(/[\u4e00-\u9fa5]/g) || []).length, 0);
  let fileHits = 0;
  const lines = [];
  lines.push(`## ${f}  strings=${strings.length} zhChars=${zhChars}`);
  for (const [name, re] of PATS) {
    const hits = [];
    for (const it of strings) {
      re.lastIndex = 0;
      if (re.test(it.s)) hits.push(it);
    }
    if (hits.length) {
      fileHits += hits.length;
      lines.push(`  [${name}] ${hits.length}`);
      hits.slice(0, samplesN).forEach((h) => lines.push(`    L${h.line}: ${h.s.replace(/\s+/g, " ").slice(0, 150)}`));
    }
  }
  grandTotal += fileHits;
  report.push(lines.join("\n"));
}
report.push(`\nTOTAL_HITS=${grandTotal}`);
const text = report.join("\n");
console.log(text);
if (dumpTo) fs.writeFileSync(dumpTo, text, "utf8");
