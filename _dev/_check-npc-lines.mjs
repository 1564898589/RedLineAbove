import { readFileSync } from "node:fs";
const html = readFileSync("index.html", "utf8");
function grab(start, end) {
  const i = html.indexOf(start);
  const j = html.indexOf(end, i);
  if (i < 0 || j < 0) throw new Error("not found " + start);
  return html.slice(i, j + end.length);
}
function evalObj(src) {
  return new Function("return (" + src.replace(/^var\s+\w+\s*=/, "").replace(/;\s*$/, "") + ");")();
}
const TRAIT_REMARK = evalObj(grab("var TRAIT_REMARK={", "\n};"));
const TRAIT_FIRST = evalObj(grab("var TRAIT_FIRST={", "\n};"));
const MEM_EVENT = evalObj(grab("var MEM_EVENT=[", "\n];"));
const PERSON_SAY = evalObj(grab("var PERSON_SAY={", "\n};"));
const ST = ["sting", "cover", "probe", "apart", "lift"];
const fixed = ["张正宇","陈世斌","曹征圣","曹逸凡","刘芮州","陈嘉豪","李昊轩","汤龙","夏钦阳","刘鑫季","沈恒","蔡文杰","刘家俊","周均谕"];
const bad = [];
const seenS = new Map(), seenG = new Map();
function mark(map, v, who) {
  if (!v) return;
  if (map.has(v)) bad.push(who + " 与 " + map.get(v) + " 撞句/撞动作：" + v);
  else map.set(v, who);
}
/* 台词的味道闸门：省略号与破折号不许成串，语气不许靠叹号撑着 */
function style(s, who) {
  const runs = String(s).match(/…+/g) || [];
  if (runs.length > 1) bad.push(who + " 省略号成串：" + s);
  if (/！/.test(s)) bad.push(who + " 用叹号撑语气：" + s);
  if ((String(s).match(/——/g) || []).length > 1) bad.push(who + " 破折号成串：" + s);
}
/* 开场白的"头四个字"：同一池里两张脸都用它起头，就说明这是模板不是人话 */
function lead4(s) {
  return String(s).replace(/[，。？！：；、“”—…\s‘’]/g, "").slice(0, 4);
}
function leadMark(map, s, who) {
  const k = lead4(s);
  if (map.has(k)) bad.push(who + " 与 " + map.get(k) + " 同一个开头「" + k + "」");
  else map.set(k, who);
}
for (const k of fixed) {
  const bag = PERSON_SAY[k];
  if (!bag) { bad.push("缺人物：" + k); continue; }
  let n = 0;
  if (!bag.first || bag.first.length < 2) bad.push(k + " 的「初次照面」不足两句");
  const fl = new Map();
  for (const it of bag.first || []) {
    if (/[A-Za-z0-9]/.test(it.s)) bad.push(k + " 初次照面夹西文数字：" + it.s);
    style(it.s, k + "·初见"); leadMark(fl, it.s, k + "·初见");
    mark(seenS, it.s, k + "·初见"); if (it.g) mark(seenG, it.g, k + "·初见");
  }
  for (const st of Object.keys(bag)) {
    if (st === "first") continue;
    if (!ST.includes(st)) bad.push(k + " 档名不对：" + st);
    const L = bag[st];
    if (L.length === 1) bad.push(k + " 的 " + st + " 只有一句");
    n += L.length;
    for (const it of L) {
      if (/[A-Za-z0-9]/.test(it.s)) bad.push(k + " 台词夹西文数字：" + it.s);
      if (/国务院|全国人大|政治局|中南海|人民大会堂|共产党|省委|市委|县委/.test(it.s)) bad.push(k + " 点现实机构：" + it.s);
      style(it.s, k);
      mark(seenS, it.s, k); mark(seenG, it.g, k);
    }
  }
  if (n < 5) bad.push(k + " 总数不足 5：" + n);
  if (k === "周均谕") {
    for (const st of Object.keys(bag)) for (const it of bag[st]) {
      if (/反派|结局|将来|总有一天|早晚|爬到|报应/.test(it.s)) bad.push("周均谕 说破：" + it.s);
    }
  }
}
for (const tk of Object.keys(TRAIT_REMARK)) {
  for (const st of Object.keys(TRAIT_REMARK[tk])) {
    if (!ST.includes(st)) bad.push("来路 " + tk + " 档名不对：" + st);
    for (const it of TRAIT_REMARK[tk][st]) { style(it.s, "来路" + tk); mark(seenS, it.s, "来路" + tk); }
  }
}
for (const st of Object.keys(TRAIT_FIRST)) {
  if (!ST.includes(st)) bad.push("首句档名不对：" + st);
  const fl = new Map();
  for (const it of TRAIT_FIRST[st]) { style(it.s, "首句" + st); leadMark(fl, it.s, "首句" + st); mark(seenS, it.s, "首句" + st); }
}
MEM_EVENT.forEach((g, i) => {
  for (const it of g.lines) { style(it.s, "旧事" + i); mark(seenS, it.s, "旧事" + i); mark(seenG, it.g, "旧事" + i); }
});
const NPC_VOICE = evalObj(grab("var NPC_VOICE={", "\n};"));
function han(s) { return (String(s).match(/[\u4e00-\u9fff]/g) || []).length; }
for (const k of Object.keys(NPC_VOICE)) {
  const v = NPC_VOICE[k];
  let plain = 0;
  if (k !== "mass") {
    if (!v.open || v.open.length < 2) bad.push("声音类 " + k + " 缺初见开场");
    const ol = new Map();
    for (const it of v.open || []) {
      if (v.forbiddenTopics.includes(it.tp)) bad.push("声音类 " + k + " 开场撞忌题：" + it.tp);
      if (!v.favoriteTopics.includes(it.tp)) bad.push("声音类 " + k + " 开场题目不在偏爱表：" + it.tp);
      if (!(v.vocabulary || []).some(x => String(it.s).includes(x))) bad.push("声音类 " + k + " 开场无本类用词：" + it.s);
      style(it.s, "声音" + k + "·初见"); leadMark(ol, it.s, "声音" + k + "·初见");
      mark(seenS, it.s, "声音" + k + "·初见");
    }
  }
  for (const st of Object.keys(v.say)) {
    const L = v.say[st];
    if (k !== "mass") {
      if (!ST.includes(st)) bad.push(k + " 档名不对：" + st);
      if (L.length < 2 || L.length > 3) bad.push(k + " " + st + " 句数 " + L.length);
    } else if (L.length !== 3) bad.push("mass " + st + " 句数 " + L.length);
    let w = 0, t = 0, len = 0, pl = 0;
    for (const it of L) {
      if (!it.tp) bad.push(k + " " + st + " 缺 tp：" + it.s);
      if (v.favoriteTopics.includes(it.tp)) t++;
      if (v.forbiddenTopics.includes(it.tp)) bad.push(k + " " + st + " 撞忌题：" + it.tp);
      if ((v.vocabulary || []).some(x => String(it.s).includes(x))) w++;
      const c = han(it.s);
      if (c >= v.sentenceLength[0] && c <= v.sentenceLength[1]) len++;
      if (it.plain) { pl++; plain++; }
      style(it.s, "声音" + k);
      mark(seenS, it.s, "声音" + k);
    }
    if (!w) bad.push(k + " " + st + " 无本类用词");
    if (!t) bad.push(k + " " + st + " 无本类题目");
    if (!len) bad.push(k + " " + st + " 无本类句长");
    if (k === "mass" && !pl) bad.push("mass " + st + " 无平话");
  }
  if (k !== "mass" && !plain) bad.push(k + " 全类无平话");
}
console.log("PERSON_SAY 面孔 " + Object.keys(PERSON_SAY).length + " / 句 " + [...seenS.keys()].length);
console.log(bad.length ? "CHECK FAIL\n" + bad.join("\n") : "CHECK OK");
if (bad.length) process.exitCode = 1;