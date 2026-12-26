import { writeFileSync } from "node:fs";
// 0.93.111 正历：物件屏买入日期/流水/人情往来年份按 G.startYear 显示公元年，不改存储值
export default async function (page) {
  const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  let pass = 0, fail = 0;
  const ok = (name, cond, info) => { if (cond) pass++; else { fail++; console.log("FAIL " + name + " " + JSON.stringify(info === undefined ? "" : info).slice(0, 1500)); } };

  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(base); await page.eval("localStorage.clear()"); await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};window.confirm2=function(){return true;};startGame('county',515111,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});return true;})()");
  await page.waitFor("G && G.local && window.HX && HX.items");
  await page.eval("(function(){while(G.queue&&G.queue.length)G.queue.shift();return true;})()");

  const A = await page.eval(`(function(){try{
    var pn = PATCHNOTES[0], p = PATCHNOTES.filter(function(x){return x && x.v==='0.93.111';})[0], k = {};
    if (p) (p.groups||[]).forEach(function(g){ k[g.kind] = (g.items||[]).length; });
    return {v:GAME_VERSION, pnV:pn.v, has:!!p && p.name==='正历', lead:pn.lead.slice(-1), fx:k.fix||0};
  }catch(e){return {err:String(e)};}})()`);
  ok("A1 版本 ≥0.93.111、公告含「正历」且版本无关、lead 句号", !A.err &&
    (function(){ var m = /^0\.93\.(\d+)$/.exec(A.v || ""); return !!m && +m[1] >= 111; })() &&
    A.pnV === A.v && A.has && A.lead === "。" && A.fx >= 1, A);

  const B = await page.eval(`(function(){try{
    var I = HX.items, S = I.ensure(G), sku = Object.keys(I.sku)[0];
    var bkp = { sy: G.startYear, y: G.year, bag: S.bag.slice(), log: S.log.slice(), tr: S.transfers.slice() };
    G.startYear = 1988; G.year = 3;
    S.bag = [{ iid: 'IY1', sku: sku, qty: 2, buyP: 88, buyY: 1, buyM: 2, uses: 0, cond: 100, disp: 0, worn: 0, src: '测试店' }];
    S.log = [{ y: 3, m: 1, t: 'buy', sku: sku, qty: 2, amt: 176, who: '', note: '测试买入' }];
    S.transfers = [{ y: 1, m: 11, a: '甲', b: '乙', text: '甲托人送去乙一份', sku: sku }, { y: 2005, m: 4, a: '丙', b: '丁', text: '旧档已存公元年', sku: sku }];
    I._setTab('bag'); I.tab('bag'); I._setSel('IY1'); openScreen('items');
    var bagHtml = I.screenHtml();
    I._setTab('log'); I.tab('log');
    var logHtml = I.screenHtml();
    var tr0 = S.transfers.filter(function (t) { return t.text.indexOf('甲托人送去乙') >= 0; })[0];
    var rawBuyY = S.bag[0].buyY, rawLogY = S.log.filter(function(l){return l.note==='测试买入';})[0].y, rawTrY = tr0 ? tr0.y : -1;
    // 恢复
    G.startYear = bkp.sy; G.year = bkp.y; S.bag = bkp.bag; S.log = bkp.log; S.transfers = bkp.tr;
    I._setTab('bag'); I.tab('bag');
    return { bagHasBuy: bagHtml.indexOf('1988年2月') >= 0, bagNotOne: bagHtml.indexOf('（1年2月') < 0,
      logHas1900: logHtml.indexOf('1990.1') >= 0, logHas1988: logHtml.indexOf('1988.11') >= 0,
      logKeep2005: logHtml.indexOf('2005.4') >= 0, logNo11td: logHtml.indexOf('<td>1.11</td>') < 0,
      rawBuyY: rawBuyY, rawLogY: rawLogY, rawTrY: rawTrY };
  }catch(e){return {err:String(e)};}})()`);
  ok("B1 非 2000 开局年（1988）下：买入日期显示「1988年2月」、第 3 年流水显示「1990.1」、第 1 年往来显示「1988.11」、已存公元年 2005 不重复加算；存储字段保持原局内年不变",
    !B.err && B.bagHasBuy && B.bagNotOne && B.logHas1900 && B.logHas1988 && B.logKeep2005 && B.logNo11td &&
    B.rawBuyY === 1 && B.rawLogY === 3 && B.rawTrY === 1, B);

  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
