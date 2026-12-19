// probe-endings.mjs —— 25 个结局可达性（0.21.1 起，可复跑）：每个结局走游戏里真实的触发路径（不是直接写 G.ended）
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-endings.mjs
// 每个用例在模拟台沙箱里开一局、摆出满足条件的状态、调用真实入口（afterYearDecision / doExitPlan / resolveSpecial / endGame），
// 断言落到的结局正好是目标那一个。沙箱跑完会把玩家那一局原样放回。
export default async function (page) {
  const results = [];
  const rec = (name, ok, detail) => { results.push(ok); console.log((ok ? "PASS " : "FAIL ") + name + (detail !== undefined ? "  :: " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : "")); };
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  const n = await page.eval("Object.keys(ENDINGS).length");
  const sev = (id, y) => `G.facts.push({id:"${id}",title:"旧账",kind:"severe",year:${y},month:1,fireYear:99,dormant:0});`;
  const CASES = [
    ["death", "健康归零 → 年结终局判定", `G.stats.health=0;`, `afterYearDecision({action:"stay"})`],
    ["fall", "问题线索超过危险线 → 年结终局判定", `G.hidden.discipline=90;`, `afterYearDecision({action:"stay"})`],
    ["purge", "修宪反噬：反对声浪 3 级且风险高 → 年结终局判定", `G.charter={backlash:3};G.hidden.discipline=70;G.hidden.audit=70;G.stats.integrity=70;`, `afterYearDecision({action:"stay"})`],
    ["martyr", "桌上压着办到一半的旧案、风险高、廉洁站得住 → 年结终局判定", `G.rhp={cases:[{id:"m1",stage:"desk",desk:true,stance:"take",cards:3,cat:"x",tpl:"t"}]};G.hidden.discipline=70;G.hidden.audit=70;G.stats.integrity=70;G.fired=[];`, `afterYearDecision({action:"stay"})`],
    ["family", "家庭连续四年低位 → 年结终局判定", `G.lowFamilyStreak=4;`, `afterYearDecision({action:"stay"})`],
    ["charter_king", "修宪取消任期限制并集权、正国级任满 4 年 → 年结终局判定", `G.charter={termLimitRemoved:true,powerConcentrated:true,backlash:0};G.rank=13;G.tenure=4;`, `afterYearDecision({action:"stay"})`],
    ["sideline_top", "正国级三项职权连续两年提不起来 → 年结终局判定", `G.rank=12;G.tenure=1;G.topLowYears=2;`, `afterYearDecision({action:"stay"})`],
    ["peak", "政务院总理任满 3 年 → 年结终局判定", `G.rank=12;G.tenure=3;G.topLowYears=0;`, `afterYearDecision({action:"stay"})`],
    ["head", "国家主席任满 3 年 → 年结终局判定", `G.rank=13;G.tenure=3;G.topLowYears=0;`, `afterYearDecision({action:"stay"})`],
    ["supreme", "中央总书记任满 3 年 → 年结终局判定", `G.rank=14;G.tenure=3;G.topLowYears=0;`, `afterYearDecision({action:"stay"})`],
    ["top", "副国级到龄、账干净 → 年结终局判定", `G.rank=11;G.tenure=2;G.age=69;`, `afterYearDecision({action:"stay"})`],
    ["legacy", "到龄时两位门生在位、交割判词「留」≥2 → 年结终局判定", `G.rank=6;G.age=61;G.hoTally={keep:2,undo:0,shelve:0};(function(){var k=0;G.world.npcs.forEach(function(p){if(k<2&&p.alive!==false&&p.status==="active"){G.world.bonds.push({a:PC_ID,b:p.id,type:"patron",w:40});k++;}});})();`, `afterYearDecision({action:"stay"})`],
    ["reformer", "到龄、卷里有改革之功、廉洁 ≥70 → 年结终局判定", `G.rank=6;G.age=61;G.stats.integrity=72;G.facts.push({id:"reform",title:"改革",kind:"good",year:2,month:1,fireYear:99,dormant:0});`, `afterYearDecision({action:"stay"})`],
    ["revere", "到龄、风险低、口碑 ≥62 → 年结终局判定", `G.rank=6;G.age=61;G.stats.popularity=70;G.hidden.discipline=20;G.hidden.audit=20;`, `afterYearDecision({action:"stay"})`],
    ["retire", "到龄、其余条件都不沾 → 年结终局判定", `G.rank=6;G.age=61;G.stats.popularity=50;`, `afterYearDecision({action:"stay"})`],
    ["retire_invest", "到龄时卷里压着两笔后果严重的事 → 退场四笔账结算", `G.rank=6;G.age=61;${sev("a1", 3)}${sev("a2", 5)}G.hidden.discipline=50;G.hidden.audit=50;`, `afterYearDecision({action:"stay"})`],
    ["demote", "第二次考核不称职被降级 → 年结收尾", `G.rank=4;G.demoteCount=1;`, `afterYearDecision({action:"demote"})`],
    ["flatline", "同一级别累计 18 年未提拔 → 年结收尾", `G.rank=3;G.age=30;G.stall=18;`, `afterYearDecision({action:"stay"})`],
    ["sidelined", "过了本级晋升年龄线又拖满 8 年 → 年结收尾", `G.rank=3;G.age=58;G.stall=8;`, `afterYearDecision({action:"stay"})`],
    ["step_down", "干部身份卡「主动请辞」、账干净", `G.rank=5;G.age=40;`, `doExitPlan("resign")`],
    ["step_back", "干部身份卡「急流勇退」、账干净", `G.rank=5;G.age=40;`, `doExitPlan("stepback")`],
    ["sea", "科级至县处级、未到龄，选择下海、账干净", `G.rank=5;G.age=40;`, `doExitPlan("sea")`],
    ["recluse", "有门生在位请出山，名分一概辞谢、账干净", `G.rank=8;G.age=40;(function(){G.world.npcs.forEach(function(p){if(p.alive!==false&&p.status==="active")G.world.bonds.push({a:PC_ID,b:p.id,type:"patron",w:40});});})();`, `doExitPlan("recluse")`],
    ["whistle", "高层清算里按程序实名反映问题", `G.rank=10;`, `resolveSpecial("whistle")`],
    ["people", "人民立场生涯够格，到龄卸任时改道两幕终局", `G.rank=12;G.terms=1;G.tenure=4;G.year=36;var b=G.behav||(G.behav={});b.mass=60;b.grassroots=60;b.welfare=60;b.procedure=40;b.public=40;var y={};for(var i=0;i<12;i++)y[2+i*3]=1;G.creed={y:y,crisis:1,own:1};G.age=67;window.__elig=peopleFinaleEligible();`, `endGame("retire","到龄退休")`]
  ];
  const out = await page.eval(`(function () {
    var out = [], snapG = function () { return G ? JSON.stringify({ y: G.year, r: G.rank, s: Math.round(G.stats.health) }) : "none"; }, before = snapG();
    ${JSON.stringify(CASES)}.forEach(function (c) {
      var res = simSandbox(function () {
        startGame("county", 771001, "P06"); G.queue = []; G.screen = null; G.pendingBudget = false;
        var r;
        try { ${"/* setup */"} eval(c[2]); r = eval(c[3]); }
        catch (e) { return { err: String(e && e.message || e) }; }
        return { ended: G.ended, reason: G.endReason, left: G.endLeft, r: r && (r.id || r), elig: window.__elig || null };
      });
      out.push({ id: c[0], how: c[1], res: res || {} });
    });
    return { out: out, restored: before === snapG() };
  })()`);
  const seen = {};
  for (const o of out.out) {
    seen[o.res.ended || "(none)"] = true;
    const ok = o.res.ended === o.id;
    rec("结局「" + o.id + "」可达 · " + o.how, ok, ok ? (o.res.left ? "（到龄离开岗位）" : "ok") : { got: o.res.ended || null, err: o.res.err || null, elig: o.res.elig });
  }
  rec("25 种结局逐个走通真实触发路径", n === 25 && out.out.length === n && out.out.every((o) => o.res.ended === o.id), { endings: n, cases: out.out.length });
  rec("自检没有动玩家那一局（沙箱还原）", out.restored, {});
  const built = await page.eval(`(function(){ var r = {}; try { r.people = debugTestPeopleFirstEligibility(); } catch (e) { r.people = { ok: false, flags: [String(e)] }; } try { r.finale = debugTriggerPeopleFirstFinale(); } catch (e) { r.finale = { ok: false, flags: [String(e)] }; } try { r.variation = debugCheckEndingVariation(); } catch (e) { r.variation = { ok: false, flags: [String(e)] }; } try { r.scenes = debugCheckFinaleScenes(); } catch (e) { r.scenes = { ok: false, flags: [String(e)] }; } try { r.retire = debugCheckRetire(); } catch (e) { r.retire = { ok: false, flags: [String(e)] }; } return r; })()`);
  for (const k of Object.keys(built)) rec("内置自检 " + (built[k].label || k) + "：" + String(built[k].detail || "").slice(0, 90), built[k].ok === true, built[k].ok === true ? "" : (built[k].flags || []).slice(0, 4));
  console.log(`SUMMARY: ${results.filter(Boolean).length}/${results.length} passed`);
  if (page.errors.length) console.log("PAGE ERRORS: " + page.errors.slice(0, 3).join(" | "));
}
