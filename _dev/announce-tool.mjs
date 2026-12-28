#!/usr/bin/env node
// 官方公告工具：公告数据与程序分离；草稿生成与正式发布分开，发布必须显式确认审核。
// 用法：
//   node _dev/announce-tool.mjs check
//   node _dev/announce-tool.mjs sync
//   node _dev/announce-tool.mjs draft --version 1.0.1 [--date 2026-12-30] [--title "《红线之上》1.0.1 版本更新说明"]
//   node _dev/announce-tool.mjs publish 1.0.1 --reviewed [--important]
//   node _dev/announce-tool.mjs list
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const INDEX = path.join(ROOT, "index.html");
const DATA_DIR = path.join(ROOT, "_dev", "announcements");
const PUB = path.join(DATA_DIR, "published.json");
const DRAFTS = path.join(DATA_DIR, "drafts");
const NOTES = path.join(DATA_DIR, "notes");
const BEGIN = "/* <ANNOUNCEMENT_DATA_BEGIN> */";
const END = "/* <ANNOUNCEMENT_DATA_END> */";
const CATS = ["release", "update", "hotfix", "notice"];
const argv = process.argv.slice(2);
const cmd = argv[0] || "check";
const flag = (name) => argv.includes(name);
const opt = (name, def = "") => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : def;
};

function fail(msg) { console.error("ERROR " + msg); process.exit(1); }
function readJson(p, def) {
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return def; }
}
function loadPublished() {
  const a = readJson(PUB, null);
  if (!Array.isArray(a)) fail("published.json 不存在或不是数组");
  return a;
}
function sortPub(a) {
  return a.slice().sort((x, y) => {
    if (x.date !== y.date) return x.date < y.date ? 1 : -1;
    const vx = String(x.version).split(".").map(Number), vy = String(y.version).split(".").map(Number);
    for (let i = 0; i < 3; i++) { if ((vx[i] || 0) !== (vy[i] || 0)) return (vy[i] || 0) - (vx[i] || 0); }
    return String(y.id).localeCompare(String(x.id));
  });
}
function validate(list, opts = {}) {
  const errs = [];
  const seen = new Set();
  for (const [i, a] of list.entries()) {
    const tag = a && a.id ? a.id : "#" + i;
    if (!a || typeof a !== "object") { errs.push(tag + " 不是对象"); continue; }
    for (const k of ["id", "version", "title", "category", "date", "body", "pinned", "published", "isNew"]) {
      if (a[k] === undefined) errs.push(tag + " 缺少字段 " + k);
    }
    if (seen.has(a.id)) errs.push(tag + " id 重复");
    seen.add(a.id);
    if (!/^\d+\.\d+\.\d+$/.test(String(a.version || ""))) errs.push(tag + " 版本号不是 x.y.z");
    if (!CATS.includes(a.category)) errs.push(tag + " 分类非法：" + a.category);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date || ""))) errs.push(tag + " 日期不是 YYYY-MM-DD");
    if (!Array.isArray(a.body) || a.body.length < 1) errs.push(tag + " 正文为空");
    for (const k of ["pinned", "published", "isNew"]) if (typeof a[k] !== "boolean") errs.push(tag + " " + k + " 必须是布尔");
    const txt = JSON.stringify(a);
    if (/0\.93\./.test(txt)) errs.push(tag + " 正文出现内部开发版本号 0.93.x");
    if (opts.publishedOnly && a.published !== true) errs.push(tag + " 未发布（published 不是 true）");
  }
  return errs;
}
function indexBlock(list) {
  const json = JSON.stringify(list, null, 2);
  return BEGIN + "\nvar HX_ANNOUNCEMENTS=" + json + ";\n" + END;
}
function readIndex() {
  const raw = fs.readFileSync(INDEX, "utf8");
  const crlf = raw.includes("\r\n");
  return { raw, crlf, lf: raw.replace(/\r\n/g, "\n") };
}
function writeIndexLf(lf, crlf) {
  fs.writeFileSync(INDEX, crlf ? lf.replace(/\n/g, "\r\n") : lf, "utf8");
}
function syncIndex(list) {
  const { crlf, lf } = readIndex();
  const i = lf.indexOf(BEGIN), j = lf.indexOf(END);
  if (i < 0 || j < 0 || j < i) fail("index.html 中找不到公告数据标记");
  const next = lf.slice(0, i) + indexBlock(list) + lf.slice(j + END.length);
  writeIndexLf(next, crlf);
}
function currentIndexList() {
  const { lf } = readIndex();
  const i = lf.indexOf(BEGIN), j = lf.indexOf(END);
  if (i < 0 || j < 0) return null;
  const body = lf.slice(i + BEGIN.length, j).trim();
  const m = /^var\s+HX_ANNOUNCEMENTS\s*=\s*([\s\S]*);\s*$/.exec(body);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (e) { return null; }
}
function gitLogSince(lastVer) {
  const tag = "v" + lastVer;
  const hasTag = (() => { try { execSync(`git rev-parse -q --verify refs/tags/${tag}`, { cwd: ROOT, stdio: "pipe" }); return true; } catch (e) { return false; } })();
  const range = hasTag ? `${tag}..HEAD` : "-40";
  try {
    const out = execSync(`git log ${range} --no-merges --pretty=format:%h%x09%s`, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return { range, tag: hasTag ? tag : "", lines: out.split(/\r?\n/).filter(Boolean) };
  } catch (e) {
    return { range, tag: "", lines: [] };
  }
}
function parseNotes(ver) {
  const p = path.join(NOTES, ver + ".md");
  if (!fs.existsSync(p)) return null;
  const txt = fs.readFileSync(p, "utf8").replace(/\r\n/g, "\n");
  const sec = { new: [], tune: [], fix: [], other: [], compat: "" };
  let cur = null;
  for (const raw of txt.split("\n")) {
    const l = raw.trim();
    if (!l) continue;
    if (/^#+\s*/.test(l)) {
      const h = l.replace(/^#+\s*/, "");
      if (/新增/.test(h)) cur = "new";
      else if (/优化|调整/.test(h) && !/其他/.test(h)) cur = "tune";
      else if (/修复/.test(h)) cur = "fix";
      else if (/其他/.test(h)) cur = "other";
      else if (/存档兼容/.test(h)) cur = "compat";
      else cur = null;
      continue;
    }
    if (cur === "compat") sec.compat += (sec.compat ? "\n" : "") + l;
    else if (cur && Array.isArray(sec[cur])) sec[cur].push(l.replace(/^[-*]\s*/, ""));
  }
  return sec;
}
function draft() {
  const ver = opt("--version");
  if (!/^\d+\.\d+\.\d+$/.test(ver)) fail("draft 需要 --version x.y.z");
  const date = opt("--date", new Date().toISOString().slice(0, 10));
  const pub = loadPublished();
  const last = sortPub(pub)[0];
  const lastVer = last ? last.version : "0.0.0";
  const notes = parseNotes(ver);
  const log = gitLogSince(lastVer);
  const title = opt("--title", `《红线之上》${ver} 版本更新说明`);
  const body = [];
  body.push({ quote: "各位玩家：\n感谢大家体验《红线之上》。本次更新主要针对实际发现的问题进行调整，具体内容如下。" });
  const secDefs = [
    ["new", "一、新增内容"],
    ["tune", "二、系统优化"],
    ["fix", "三、问题修复"],
    ["other", "四、其他调整"]
  ];
  for (const [k, h] of secDefs) {
    const items = (notes && notes[k] && notes[k].length) ? notes[k] : ["（待补充）"];
    body.push({ h }, { list: items });
  }
  const compat = (notes && notes.compat) ? notes.compat : "本次更新与 1.0.0 正式版存档兼容，可继续读取原有存档。";
  body.push({ h: "五、存档兼容性说明" }, { p: compat });
  body.push({ h: "待整理：本次提交记录（审核后删除本节）" }, { note: `自动收集自 git log ${log.range}，共 ${log.lines.length} 条；请改写为面向玩家的表述，删除内部函数名与开发细节，再发布。` }, { list: log.lines.length ? log.lines.map((x) => x.replace(/\t/, " · ")) : ["（没有新提交）"] });
  const draftObj = {
    id: `RL-${ver}-${date.replace(/-/g, "")}`,
    version: ver,
    title,
    category: opt("--category", "update"),
    date,
    summary: "本次更新说明待审核补充。",
    pinned: false,
    published: false,
    isNew: true,
    important: false,
    saveCompat: { status: "compatible", label: "存档兼容性说明", text: compat },
    body
  };
  fs.mkdirSync(DRAFTS, { recursive: true });
  const out = path.join(DRAFTS, ver + ".json");
  if (fs.existsSync(out) && !flag("--force")) fail(`草稿已存在：${out}（如需覆盖加 --force）`);
  fs.writeFileSync(out, JSON.stringify(draftObj, null, 2) + "\n", "utf8");
  console.log("DRAFT " + path.relative(ROOT, out));
  console.log("下一步：按 _dev/官方公告发布规范.md 审核并改写正文（去掉「待整理」一节），然后运行：");
  console.log(`  node _dev/announce-tool.mjs publish ${ver} --reviewed`);
}
function publish() {
  const ver = argv[1] && !argv[1].startsWith("--") ? argv[1] : opt("--version");
  if (!/^\d+\.\d+\.\d+$/.test(ver)) fail("publish 需要版本号，如：publish 1.0.1 --reviewed");
  if (!flag("--reviewed")) fail("正式发布必须经人工审核确认：请加 --reviewed（不能提交代码就自动发布）");
  const dp = path.join(DRAFTS, ver + ".json");
  if (!fs.existsSync(dp)) fail("找不到草稿 " + path.relative(ROOT, dp) + "，先运行 draft");
  const d = readJson(dp, null);
  if (!d) fail("草稿 JSON 解析失败");
  const hasTodo = JSON.stringify(d.body || []).includes("待整理：本次提交记录");
  if (hasTodo && !flag("--allow-todo")) fail("草稿里还留着「待整理：本次提交记录」一节，请先审核改写并删除该节");
  d.published = true;
  d.isNew = true;
  if (flag("--important")) d.important = true;
  if (flag("--pinned")) d.pinned = true;
  const pub = loadPublished().filter((x) => x.id !== d.id && x.version !== d.version);
  pub.push(d);
  const errs = validate(pub, { publishedOnly: true });
  if (errs.length) fail("校验失败：\n" + errs.join("\n"));
  const sorted = sortPub(pub);
  fs.writeFileSync(PUB, JSON.stringify(sorted, null, 2) + "\n", "utf8");
  syncIndex(sorted);
  fs.unlinkSync(dp);
  console.log("PUBLISHED v" + ver + " " + d.id + "（已写入 published.json 并同步 index.html）");
  console.log("提醒：请同步更新 index.html 的 GAME_VERSION / GAME_BUILD，并提交本次发布。");
}
function check() {
  const pub = loadPublished();
  const errs = validate(pub, { publishedOnly: true });
  const cur = currentIndexList();
  if (!cur) errs.push("index.html 公告数据块解析失败");
  else if (JSON.stringify(cur) !== JSON.stringify(pub)) errs.push("index.html 数据块与 published.json 不一致，请运行 sync");
  const drafts = fs.existsSync(DRAFTS) ? fs.readdirSync(DRAFTS).filter((f) => f.endsWith(".json")) : [];
  for (const f of drafts) {
    const d = readJson(path.join(DRAFTS, f), null);
    if (!d) { errs.push("草稿 " + f + " 解析失败"); continue; }
    if (d.published === true) errs.push("草稿 " + f + " 不应为 published=true");
  }
  if (errs.length) { console.error("FAIL 公告校验：" + errs.length + " 项"); errs.forEach((e) => console.error(" - " + e)); process.exit(1); }
  console.log(`OK 公告校验通过：已发布 ${pub.length} 篇，草稿 ${drafts.length} 篇，index.html 与源文件一致`);
}
function list() {
  const pub = loadPublished();
  console.log("已发布：");
  for (const a of sortPub(pub)) console.log(`  v${a.version}  ${a.date}  [${a.category}]  ${a.id}  ${a.pinned ? "置顶 " : ""}${a.title}`);
  const drafts = fs.existsSync(DRAFTS) ? fs.readdirSync(DRAFTS).filter((f) => f.endsWith(".json")) : [];
  console.log("草稿（未发布）：");
  if (!drafts.length) console.log("  （无）");
  for (const f of drafts) { const d = readJson(path.join(DRAFTS, f), {}); console.log(`  v${d.version || "?"}  ${d.date || "?"}  ${f}  ${d.title || ""}`); }
}

if (cmd === "check") check();
else if (cmd === "sync") {
  const pub = loadPublished();
  const errs = validate(pub, { publishedOnly: true });
  if (errs.length) fail("校验失败：\n" + errs.join("\n"));
  syncIndex(sortPub(pub));
  console.log("SYNC OK 已把 published.json 写入 index.html 公告数据块");
} else if (cmd === "draft") draft();
else if (cmd === "publish") publish();
else if (cmd === "list") list();
else { console.error("未知命令：" + cmd); process.exit(2); }
