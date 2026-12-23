// 交付卫生检查：换行一致性 + 全部内联脚本块可编译 + 版本号。用法：node _dev/_chk.mjs index.html src/world/xxx.js ...
// .html 走内联块逐块编译；.js 整文件编译。只打印 FAIL 与一行 SUMMARY。
import fs from "node:fs";
import vm from "node:vm";
let bad = 0;
for (const p of process.argv.slice(2)) {
  const s = fs.readFileSync(p, "utf8");
  const lf = (s.match(/\n/g) || []).length, crlf = (s.match(/\r\n/g) || []).length, cr = (s.match(/\r/g) || []).length;
  if (/\.(html|htm)$/i.test(p)) {
    const open = /<script\b[^>]*>/g; let m, i = 0, db = 0;
    while ((m = open.exec(s))) {
      i++; if (/data-build/.test(m[0])) db++;
      const end = s.indexOf("</script>", m.index + m[0].length);
      if (end < 0) { bad++; console.log("FAIL " + p + " 块" + i + " 无闭合"); continue; }
      try { new vm.Script(s.slice(m.index + m[0].length, end), { filename: p + "#block" + i }); }
      catch (e) { bad++; console.log("FAIL " + p + " 块" + i + " " + String(e.message).slice(0, 200)); }
    }
    const v = (s.match(/GAME_VERSION="([^"]+)"/) || [])[1], b = (s.match(/GAME_BUILD="([^"]+)"/) || [])[1];
    const eolOk = lf === crlf && cr === crlf;
    console.log("SUMMARY " + p + " 行=" + lf + " CRLF=" + crlf + " 裸LF=" + (lf - crlf) + " 裸CR=" + (cr - crlf) + " | script=" + i + " data-build=" + db + " 语法失败=" + bad + " | 版本=" + v + " build=" + b);
    if (!eolOk) { bad++; console.log("FAIL " + p + " 换行不一致"); }
  } else {
    try { new vm.Script(s.replace(/^\uFEFF/, ""), { filename: p }); }
    catch (e) { bad++; console.log("FAIL " + p + " " + String(e.message).slice(0, 200)); }
    const crlfFile = crlf === lf && lf > 0, lfFile = cr === 0 && lf > 0;
    console.log("SUMMARY " + p + " 行=" + lf + " 换行=" + (crlfFile ? "CRLF" : lfFile ? "LF" : "混合(" + (lf - crlf) + " 裸LF)") + (crlfFile || lfFile ? "" : " FAIL"));
    if (!(crlfFile || lfFile)) bad++;
  }
}
if (bad) process.exitCode = 1;
