import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const patterns = [
  ["现实国家或政党", /中华人民共和国|中华民国|中国共产党|中国国民党|中共|苏维埃|苏[联俄]|台湾|香港|澳门|美国|美利坚|英国|大不列颠|法国|法兰西|日本|德国|俄罗斯|越南|朝鲜|韩国|印度|加拿大|澳大利亚|新加坡|马来西亚|印度尼西亚|英格兰|华沙|莫斯科|华盛顿|东京|台北|北京|上海|南京|香港|天津/u],
  ["现实人物", /毛泽东|邓小平|周恩来|刘少奇|朱德|林彪|江泽民|胡耀邦|赵紫阳|蒋介石|蒋经国|孙中山|斯大林|赫鲁晓夫|尼克松|罗斯福|丘吉尔|戈尔巴乔夫|叶利钦|希特勒/u],
  ["现实机构或军队", /全国各界代表会议|中央人民政府|总书记|中央纪委书记|中央政治局|中共中央|人民解放军|中国人民志愿军|红卫兵|革命委员会|国民革命军|八路军|新四军|北约|华约|联合国|世界贸易组织|世界银行|国际货币基金/u],
  ["现实事件、条约或口号", /人民公社|文化大革命|文革|大跃进|全[民国]炼钢|大炼钢铁|高级合作社|反右|三中全会|南巡|南方谈话|改革开放|世贸|入世|多边贸易谈判完成|中苏|对越自卫|南疆边境自卫|珍宝岛|抗美援朝|中日战争|甲午|卢沟桥|抗日战争|朝鲜战争|八年抗战|二战|第二次世界大战|第一次世界大战|冷战|九一八|马关条约|辛丑条约|南京条约|日内瓦协议|家庭联产承包|抓大放小|调整巩固充实提高|三线建设|西部大开发|经济特区|下放农场|沿海开放试验区|工业跃进|政治动荡与军管|政治运动|边境武装冲突|四个现代化/u],
  ["拼音和英文变体", /maozedong|dengxiaoping|zhouenlai|chiangkaishek|jiangzemin|hongweibing|wenhua(dageming|geming)|dad(a)?yuejin|gaigekaifang|renmingongshe|sovietunion|communistpartyofchina|peoples?republicofchina|greatleapforward|culturalrevolution|chinaliberationarmy|taiwan|beijing|shanghai|hongkong|tiananmen|worldtradeorganization/iu],
  ["现实缩写", /(?:^|[^a-z])(?:ccp|cpc|prc|ussr|kmt|wto|nato|roc|pla|imf|usa|uk|cccp|mzd|dxp|jzm)(?=$|[^a-z])/iu],
];
const variants = /臺|灣|聯|國|黨|華|澤|東|馬|鄧|葉|紅|衛|資|會|偉|錦|門|話|場|區|條|戰|運|動|開|發|業|務|機|軍|組|織|際|經|幣|範|優|厲|鋒|學|習|蘇|關|併|黨/g;
const converted = Object.fromEntries(Array.from("臺灣聯國黨華澤東馬鄧葉紅衛資會偉錦門話場區條戰運動開發業務機軍組織際經幣範優厲鋒學習蘇關併黨", (c, i) => [c, "台湾联国党华泽东马邓叶红卫资会伟锦门话场区条战运动开发业务机军组织际经币范优厉锋学习苏关并党"[i]]));

export function referenceCategories(text) {
  const normal = String(text).normalize("NFKD").replace(/\p{M}/gu, "").replace(variants, c => converted[c]);
  const unified = normal.replace(/[\p{Z}\p{P}\p{S}\p{Cf}]/gu, "");
  return patterns.filter(([kind, re]) => re.test(normal) || (kind !== "现实缩写" && re.test(unified))).map(([kind]) => kind);
}

function scan(name, body, offset, found) {
  body.split(/\r?\n/).forEach((line, i) => {
    const categories = referenceCategories(line);
    if (categories.length) found.push(`${name}:${offset + i} ${categories.join("、")}`);
  });
}

function run() {
  const found = [];
  const source = readFileSync("src/world/histsim.js", "utf8");
  const html = readFileSync("index.html", "utf8");
  const block = /<script data-build="world\/histsim\.js">\r?\n([\s\S]*?)\r?\n<\/script>/.exec(html);
  const patch = /\{v:"0\.93\.1",[\s\S]*?(?=\r?\n  \{v:")/.exec(html);
  scan("src/world/histsim.js", source, 1, found);
  if (block) scan("index.html", block[1], html.slice(0, block.index).split("\n").length + 1, found);
  if (patch) scan("index.html", patch[0], html.slice(0, patch.index).split("\n").length, found);
  const offices = /总书记|中央纪委书记|中央政治局|中共中央|国务院总理|中央军委主席|全国政协主席/u;
  // The only excluded source line is the read-only alias table for importing older saves.
  function officeScan(name, body) {
    body.split(/\r?\n/).forEach((line, i) => {
      if (offices.test(line) && !/^var LEGACY_OFFICE_NAMES=\[.*\]; \/\/ legacy-title-migration$/.test(line)) {
        found.push(`${name}:${i + 1} 现实核心职名`);
      }
    });
  }
  officeScan("index.html", html);
  officeScan("src/world/policy.js", readFileSync("src/world/policy.js", "utf8"));
  const covered = [
    "PROJECT_STATE.md", "_dev/未实现清单.md", "_dev/功能质量追踪表.md", "_dev/接管进度.md", "_dev/histrework-evidence.md"
  ];
  for (const path of covered) {
    readFileSync(path, "utf8").split(/\r?\n/).forEach((line, i) => {
      if (/(?:0\.93\.1|histsim|1940[—–-]1999|六十年国史|虚构中性)/i.test(line)) scan(path, line, i + 1, found);
    });
  }
  const inlineMatch = block && block[1].replaceAll("\r\n", "\n") === source.trimEnd().replaceAll("\r\n", "\n");
  const crlf = block && !/(?<!\r)\n/.test(block[0]);
  if (!inlineMatch || !crlf || !patch) console.log("FAIL 入口同步、CRLF 或版本公告定位");
  for (const line of found) console.log("FAIL " + line);
  console.log(`SUMMARY source+inline+全入口职名+patchnotes+${covered.length} docs matched-lines=${found.length} synced=${!!inlineMatch} crlf=${!!crlf}`);
  if (found.length || !inlineMatch || !crlf || !patch) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) run();
