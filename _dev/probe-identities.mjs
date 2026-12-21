// 身份/来路验收：十张起步牌、七种来路、并读自检、故旧热值与特质修正
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const ORIGIN_NAMES = ["乡镇新兵", "机关笔杆子", "选调生", "故旧先容", "技术官僚", "老乡镇",
  "工薪子弟", "农家子弟", "教师家庭", "经商子弟"];
export default async function (page) {
  const rec = (name, ok, info) => console.log((ok ? "PASS " : "FAIL ") + name + (info ? " :: " + info : ""));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  // 1) 两栏并读自检：70 对全覆盖、无复读、小账一给一收
  const audit = await page.eval("debugCheckOriginRead()");
  rec("两栏并读自检无告警", !!audit && audit.ok === true && (!audit.flags || !audit.flags.length),
    JSON.stringify(audit && audit.flags));

  // 2) 起步牌名录与实渲染一致
  const names = await page.eval("ORIGINS.map(function(o){return o.name})");
  rec("十张起步牌名录完整", names.join(",") === ORIGIN_NAMES.join(","), names.join(","));
  await page.eval("(function(){startStepGo(3);return true;})()");
  await new Promise(r => setTimeout(r, 250));
  await page.eval("pickOrigin('connected')");
  await new Promise(r => setTimeout(r, 250));
  const cards = await page.eval("(function(){return Array.prototype.map.call(document.querySelectorAll('.og-card'),function(c){return c.querySelector('.og-name').textContent+'|'+c.querySelector('.og-line').textContent;});})()");
  const cardNames = cards.map(card => card.split("|", 1)[0]);
  rec("十张起步牌均已渲染且保留故旧先容的处境", cardNames.length === ORIGIN_NAMES.length
    && ORIGIN_NAMES.every(name => cardNames.includes(name))
    && cards.some(card => card.startsWith("故旧先容|有人替你开了口")), JSON.stringify(cards));
  const heatRow = await page.eval("(function(){var r=document.querySelector('.mp-info');var m=(r&&r.textContent)||'';return m.indexOf('举报热值 +2')>=0;})()");
  rec("故旧先容的细则写明起手热值", heatRow);
  const hdr = await page.eval("(function(){var e=document.querySelector('.mp-info .sec-t');return e?e.textContent:'';})()");
  rec("细则抬头是身份名+处境", hdr.indexOf("故旧先容") === 0, hdr);
  await page.shot("_dev/shots/ident-origins.png");

  // 3) 七项特质：牌面亮最大两项 + 改名
  const fx = await page.eval("PC_TRAITS.map(function(t){return t.name+'='+traitFxText(t)})");
  console.log("FX :: " + fx.join("  /  "));
  const late = fx.some(s => s.indexOf("补来的文凭=") === 0);
  const heat = fx.some(s => s.indexOf("大院") === 0 && s.indexOf("举报热值 +3") > 0);
  const humble = fx.some(s => s.indexOf("寒门") === 0 && s.indexOf("人脉 -1") > 0);
  rec("补学改名补来的文凭", late);
  rec("大院牌面亮出举报热值", heat);
  rec("寒门牌面亮出人脉缺口", humble);
  await page.eval("startStepGo(2)");
  await page.eval("pickTrait('topscorer')");
  await new Promise(r => setTimeout(r, 200));
  const trCards = await page.eval("document.querySelectorAll('.tr-card').length");
  /* 七格全部摆出来、对不上的灰着放、再加一张「不填」：玩家要看得到逻辑，
     藏起来的选项等于没写理由。 */
  rec("特质牌数为七格全摆＋不填", trCards === 8, String(trCards) + "/8");
  const offNames = await page.eval("(function(){return Array.prototype.map.call(document.querySelectorAll('.tr-card.off .trc-name'),function(e){return e.textContent;});})()");
  rec("对不上的几格灰着摆出", offNames.length >= 1 && offNames.indexOf("补来的文凭") >= 0,
    JSON.stringify(offNames));
  const blockedClick = await page.eval("(function(){var before=_traitPick;pickTrait('lateedu');return {same:_traitPick===before,pick:_traitPick};})()");
  rec("点灰格选不中", blockedClick.same === true, JSON.stringify(blockedClick));
  await page.shot("_dev/shots/ident-traits.png");

  // 3b) 档案一致性：学历、家底与来路之间不许出现自相矛盾的组合
  const logic = await page.eval(`(function(){
    var out={};
    _bgPick={urban:'county',econ:'basic',res:'kin',env:'plain',edu:'zhongzhuan',major:'human'};
    out.topZ=bgTraitBlockWhy('topscorer');
    out.lateOK=!bgTraitBlockWhy('lateedu');
    _bgPick.edu='bachelor';
    out.lateZ=bgTraitBlockWhy('lateedu');
    out.alumniOK=!bgTraitBlockWhy('alumni');
    _bgPick.econ='rich';
    out.ordZ=bgTraitBlockWhy('ordinary');
    out.humZ=bgTraitBlockWhy('humble');
    out.farmerZ=bgRouteBlock('farmer',_bgPick);
    _bgPick={urban:'county',econ:'basic',res:'kin',env:'plain',edu:'zhongzhuan',major:'human'};
    out.countyZ=bgRouteBlock('county',_bgPick);
    _bgPick={urban:'county',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'};
    return out;
  })()`);
  rec("中专挡掉统考第一", !!logic.topZ && logic.topZ.indexOf("中专") >= 0, logic.topZ || "");
  rec("中专可以选补来的文凭", logic.lateOK === true);
  rec("全日制本科挡掉补来的文凭", !!logic.lateZ, logic.lateZ || "");
  rec("本科保留名校出身", logic.alumniOK === true);
  rec("优渥家底挡掉寻常人家", !!logic.ordZ && logic.ordZ.indexOf("多处产业") >= 0, logic.ordZ || "");
  rec("优渥家底挡掉寒门", !!logic.humZ, logic.humZ || "");
  rec("城市长大挡掉农家子弟", !!logic.farmerZ && logic.farmerZ.indexOf("农村") >= 0, logic.farmerZ || "");
  rec("中专挡掉县府办笔杆子", !!logic.countyZ && logic.countyZ.indexOf("大专") >= 0, logic.countyZ || "");

  // 4) 故旧先容：举报热值真的从开局挂上
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('connected',424242,'P06')");
  await page.waitFor("G && G.juris");
  const heatNow = await page.eval("({heat:G.expose&&G.expose.heat,watched:!!G.watched})");
  rec("故旧先容起手举报热值 2、在关注名单上", heatNow.heat === 2 && heatNow.watched === true, JSON.stringify(heatNow));

  // 5) 特质对动作的长期修正真的变了：统考第一的处理日常 能力 +3~+5
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',424242,'P06',null,'topscorer')");
  await page.waitFor("G && G.juris");
  const mod = await page.eval("pcTraitFx('desk',{competence:[1,2],achievement:[1,2]})");
  rec("统考第一的处理日常加成上浮", JSON.stringify(mod.competence) === "[3,5]" && JSON.stringify(mod.achievement) === "[1,2]", JSON.stringify(mod));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));
  return true;
}
