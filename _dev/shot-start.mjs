// 入局分步视觉取证：桌面七步（每步可回退并说明影响）+ 移动端两步；顺带断言履历草稿随选择变
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const boot = await page.eval(`(function(){
    return {steps:document.querySelectorAll('.wstep').length,
      brief:!!document.querySelector('.wiz-side .brief'),
      step0:!!document.querySelector('.wiz-main .pane'),
      sideSticky:getComputedStyle(document.querySelector('.wiz-side')).position};})()`);
  rec("七步导航与草稿栏就位", boot.steps === 7 && boot.brief && boot.step0, JSON.stringify(boot));
  rec("草稿栏随页吸顶", boot.sideSticky === "sticky", boot.sideSticky);

  // 草稿随起点变：记下乡镇的属性，再点到县机关
  const b0 = await page.eval(`(function(){var g=document.querySelector('.brief-chips');return g?g.textContent:'';})()`);
  await page.eval("pickOrigin('county')");
  await new Promise(r => setTimeout(r, 120));
  const b1 = await page.eval(`(function(){return {chips:document.querySelector('.brief-chips').textContent,
    unit:document.querySelector('.brief-unit').textContent,
    age:document.querySelector('.brief-name em').textContent};})()`);
  rec("换起点，草稿当场改（属性/单位/年龄）", b0 !== b1.chips && /县/.test(b1.unit) && /25/.test(b1.age),
    JSON.stringify({b1, changed: b0 !== b1.chips}));
  await page.eval("pickOrigin('township')"); await new Promise(r => setTimeout(r, 80));

  // 七步桌面取证：每步只亮一处、只有一屏，且有「这一步影响」说明
  const stepImpacts = [];
  for (let i = 0; i < 7; i++) {
    await page.eval(`startStepGo(${i})`);
    await new Promise(r => setTimeout(r, 560));
    const cur = await page.eval("(function(){return {on:document.querySelectorAll('.wstep.on').length, main:document.querySelectorAll('.wiz-main .pane').length, impact:(document.querySelector('.step-impact')&&document.querySelector('.step-impact').textContent||''), back:!!document.querySelector('.wiz-nav .btn.ghost')};})()");
    stepImpacts.push(cur.impact);
    rec("第 " + (i + 1) + " 步只亮一处、只有一屏并写明影响", cur.on === 1 && cur.main === 1 && cur.impact.indexOf('这一步影响') >= 0 && (i === 0 || cur.back), JSON.stringify(cur));
    await page.shot(`_dev/shots/wiz-${i + 1}.png`);
  }
  rec("七步说明各不相同", new Set(stepImpacts).size === 7, stepImpacts.length);

  // 第三、四步：点一间屋子、填一栏来路，草稿应出现分口与来路
  await page.eval("startStepGo(2)");
  await new Promise(r => setTimeout(r, 150));
  const trKey = await page.eval("(function(){var t=PC_TRAITS[1];pickTrait(t.key);return t.key;})()");
  await new Promise(r => setTimeout(r, 120));
  await page.eval("startStepGo(4)");
  await new Promise(r => setTimeout(r, 120));
  const secKey = await page.eval("(function(){var s=secList(originNode(_originPick))[1]||secList(originNode(_originPick))[0];pickSec(s.k);return s.k;})()");
  await new Promise(r => setTimeout(r, 150));
  const b2 = await page.eval(`(function(){
    var ps=document.querySelectorAll('.brief-row .pill');
    return {pills:Array.prototype.map.call(ps,function(p){return p.textContent;}),
      hasSec:_secPick!=="", hasTr:_traitPick!=="", conn:document.querySelector('.brief-hand').textContent};})()`);
  rec("分口与来路写进草稿", b2.hasSec && b2.hasTr && b2.pills.length >= 4, JSON.stringify(b2));
  await page.shot("_dev/shots/wiz-3-filled.png");

  // 第六步：填名，草稿显示姓名；再算一次草稿与 startGame 是否相符
  await page.eval("startStepGo(5)");
  await new Promise(r => setTimeout(r, 150));
  await page.eval("onNameInput('林砚')"); await new Promise(r => setTimeout(r, 100));
  const nm = await page.eval("document.querySelector('.brief-name').textContent");
  rec("姓名填进草稿", /林砚/.test(nm), nm);

  const match = await page.eval(`(function(){
    var B=startBriefStats();
    startGame(_originPick, 424242, _homePick, placeSelFor(_homePick), _traitPick, _secPick, curBgPick());
    var out={};ORIGIN_STAT_ORDER.forEach(function(k){
      out[k]=[Math.round(B.st[k]),Math.round(G.stats[k])];});
    var bad=ORIGIN_STAT_ORDER.filter(function(k){return out[k][0]!==out[k][1];});
    var conn=[B.conn,G.conn];
    var res={bad:bad,conn:conn,age:[B.age,G.age],bg:!!G.bg&&G.bg.age===G.age,
      unit:B.sel?[B.sel.city,B.sel.county]:null};
    G=null;localStorage.clear();
    return res;})()`);
  rec("草稿属性/人脉/年龄与真正开局一致", match.bad.length === 0 && match.conn[0] === match.conn[1] && match.age[0] === match.age[1] && match.bg, JSON.stringify(match));

  // 移动端：第一、二步各一屏
  await page.goto(BASE); await page.waitFor("document.querySelector('.start')");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await new Promise(r => setTimeout(r, 300));
  await page.eval("startStepGo(0)"); await new Promise(r => setTimeout(r, 200));
  const mob = await page.eval(`(function(){
    var mini=document.querySelector('.wiz-mini'), steps=document.querySelector('.wiz-steps');
    var main=document.querySelector('.wiz-main'), side=document.querySelector('.wiz-side');
    return {ov:document.documentElement.scrollWidth<=392,
      miniOn:mini&&getComputedStyle(mini).display!=="none"&&mini.getBoundingClientRect().width>0,
      railOff:getComputedStyle(steps).display==="none",
      txt:mini?mini.textContent:"",
      briefAfterMain:side.getBoundingClientRect().top>main.getBoundingClientRect().top};})()`);
  rec("移动端无横向溢出、进度点条在顶", mob.ov && mob.miniOn && mob.railOff, JSON.stringify({ov:mob.ov,miniOn:mob.miniOn,railOff:mob.railOff}));
  rec("移动端顶条常驻身份、草稿在正文后", /人脉/.test(mob.txt) && mob.briefAfterMain, JSON.stringify({txt:mob.txt,after:mob.briefAfterMain}));
  await page.shot("_dev/shots/wiz-m1.png");
  await page.eval("startStepGo(1)"); await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/wiz-m2.png");
  await page.send("Emulation.clearDeviceMetricsOverride");

  // 真按钮走一遍：下一步/上一步、以及「以这条履历入局」真的把四步的选择带进游戏
  await page.goto(BASE); await page.waitFor("document.querySelector('.start')");
  await page.eval("localStorage.clear()");
  await page.eval("startStepGo(0)");
  const c1 = await page.eval("(function(){document.querySelector('.wiz-nav .btn.seal').click();return _startStep;})()");
  const c0 = await page.eval("(function(){document.querySelector('.wiz-nav .btn.ghost').click();return _startStep;})()");
  rec("导航按钮真的改步（下一步→1，上一步→0）", c1 === 1 && c0 === 0, c1 + "/" + c0);

  const ent = await page.eval(`(function(){
    window.confirm=function(){return true;};
    pickOrigin('county');
    var s=secList(originNode('county'))[1];
    pickSec(s.k);
    var tr=null;
    for(var i=0;i<PC_TRAITS.length;i++){if(!originTraitBlock('county',PC_TRAITS[i].key)){tr=PC_TRAITS[i];break;}}
    if(tr)pickTrait(tr.key);
    pickHome('donghai');
    onNameInput('顾行舟');
    startStepGo(6);
    var btn=document.querySelector('.enter-row .btn.seal');
    if(!btn)return {err:'no enter button'};
    btn.click();
    return {origin:G&&G.origin,sec:G&&G.sec,trait:G&&G.trait,home:G&&G.home,name:G&&G.pcName,
      wantSec:s.k,wantTr:tr?tr.key:null};})()`);
  rec("按印入局带上七步的选择", ent.origin === "county" && ent.sec === ent.wantSec && ent.trait === ent.wantTr
    && ent.home === "donghai" && ent.name === "顾行舟", JSON.stringify(ent));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));
  console.log("SUMMARY: " + results.filter(r => r.ok).length + "/" + results.length);
  return results.every(r => r.ok);
}
