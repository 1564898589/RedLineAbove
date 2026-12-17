// 把 _dev/_skin.css 的最新版本重新灌进 index.html（样式层唯一来源）
import fs from "fs";
const F = "index.html";
let src = fs.readFileSync(F, "utf8");
const css = fs.readFileSync("_dev/_skin.css", "utf8");
const MARK = "/* ============================================================\n   阶段21 · 朱批宣纸 v2";
const i = src.indexOf(MARK);
if(i < 0) throw new Error("skin start mark missing");
const j = src.indexOf("</style>", i);
if(j < 0) throw new Error("style end missing");
src = src.slice(0, i) + css + "\n" + src.slice(j);
fs.writeFileSync(F, src);
console.log("skin reapplied: " + css.length + " chars");