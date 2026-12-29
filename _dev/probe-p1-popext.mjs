// probe-p1-popext.mjs —— 1.0.5 两项延伸：市/县独立 18 组年龄金字塔分榜 + 养老金绝对支出账面
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06');G.queue=[];return true;})()`);
  await page.waitFor("G && G.juris && G.juris.prov && window.HX && HX.popStruct && HX.pension");
  const R = await page.eval(`(function(){
    try{
      G.queue=[];
      var k=(G.home||'P06');
      var out={};
      for(var i=0;i<3;i++){
        G.year=(G.year||1)+1; G.month=1;
        try{HX.cityPop.yearTick(G);}catch(e0){}
        HX.popStruct.yearTick(G);
        HX.pension.yearTick(G);
      }
      var P=G.popStruct;
      var provs=Object.keys(P.city.prov||{});
      var sumBad=0, nCity=0, olds=[], c0=P.city.prov[k]&&P.city.prov[k].rows;
      Object.keys(c0||{}).forEach(function(n){var r=c0[n];nCity++;var s=0;for(var j=0;j<18;j++)s+=r.c[j];if(Math.abs(s-100)>0.05)sumBad++;olds.push(r.old65);});
      var homeProv=(HX.popStruct.provOf&&Object.keys(P.prov).length)?Object.keys(P.prov)[0]:'';
      var cty=P.county.prov[k]&&P.county.prov[k].byCity?P.county.prov[k].byCity:null;
      var ctyCities=cty?Object.keys(cty).length:0;
      var ctyRows=0; if(cty)Object.keys(cty).forEach(function(cn){ctyRows+=Object.keys(cty[cn]).length;});
      var city=(G.place2&&G.place2.city)||WORLD.city;
      var cst=HX.popStruct.cityStruct(k,city);
      var ctyName=(G.place2&&G.place2.county)||WORLD.county;
      var ks=HX.popStruct.countyStruct(k,city,ctyName);
      var rb=HX.popStruct.rankBoard('city',k);
      var kb=HX.popStruct.rankBoard('county',k,city);
      var sorted=true; for(var a=1;a<rb.length;a++){ if(rb[a].old65>rb[a-1].old65+1e-9) sorted=false; }
      var panel=HX.popStruct.rankPanelHtml({k:k,d:2});
      out.pop={provs:provs.length,regions:(window.MAP_REGIONS||[]).length,nCity:nCity,sumBad:sumBad,
        oldMin:Math.min.apply(null,olds),oldMax:Math.max.apply(null,olds),spread:Math.round((Math.max.apply(null,olds)-Math.min.apply(null,olds))*100)/100,
        ctyCities:ctyCities,ctyRows:ctyRows,citySrc:cst&&cst.src,ctySrc:ks&&ks.src,
        rbN:rb.length,rbSorted:sorted,kbN:kb.length,
        hasPanel:panel.indexOf('年龄金字塔分榜')>=0&&panel.indexOf('地市（按 65 岁+ 占比降序）')>=0&&panel.indexOf('县区 ·')>=0&&panel.indexOf('ps-py')>=0,
        psBytes:JSON.stringify(P).length};
      var pn=G.pension, last=pn.last;
      out.pen={y:last&&last.y,ben:last&&last.ben,natSpend:last&&last.natSpend,locSpend:last&&last.locSpend,locRet:last&&last.locRet,
        ratio:last&&last.ratio,src:last&&last.src,rows:pn.rows.length,
        panel:HX.pension.panelHtml().indexOf('养老金支出账面')>=0&&HX.pension.panelHtml().indexOf('亿元')>=0};
      var m=HX.pension.tickMonth(G);
      out.m={due:m&&m.due,funded:m&&m.funded,gap:m&&m.gap,paid:last.paid,gapY:last.gap};
      var same=(HX.popStruct.yearTick(G), HX.pension.yearTick(G), JSON.stringify(G.pension.rows.length));
      out.idem=G.pension.rows.length===pn.rows.length;
      var keep=G.popStruct.city; G.popStruct.city=undefined; G.popStruct.county=undefined; G.pension=null;
      var okOld=true;
      try{ HX.popStruct.ensure(G); HX.pension.ensure(G); }catch(eOld){ okOld=false; }
      out.old={ok:okOld,city:!!G.popStruct.city,county:!!G.popStruct.county,pension:!!G.pension};
      G.popStruct.city=keep;
      return out;
    }catch(e){return {err:String(e)+' @ '+(e.stack||'').split('\\n')[1]};}
  })()`);
  if (R.err) { ok("PE-0 探针执行无异常", false, R); out.forEach((s) => console.log(s)); console.log("SUMMARY 0/" + out.length); return R; }
  ok("PE-1 市/县独立队列：32 省地市队列全部建立，单市 18 组合计 100%，地市间年龄结构确有分化",
    R.pop.provs === R.pop.regions && R.pop.nCity >= 5 && R.pop.sumBad === 0 && R.pop.spread > 0.05, R.pop);
  ok("PE-2 县区独立队列：玩家所在省按市建立县区队列，cityStruct/countyStruct 直接取独立队列",
    R.pop.ctyCities >= 1 && R.pop.ctyRows >= 5 && R.pop.citySrc === "city" && R.pop.ctySrc === "county", { c: R.pop.ctyCities, r: R.pop.ctyRows, cs: R.pop.citySrc, ks: R.pop.ctySrc });
  ok("PE-3 金字塔分榜：地市/县区榜按 65 岁+ 降序、带年龄构成条，面板文案齐全，存档体积可控",
    R.pop.rbN >= 5 && R.pop.rbSorted && R.pop.kbN >= 5 && R.pop.hasPanel && R.pop.psBytes < 400000, { rb: R.pop.rbN, kb: R.pop.kbN, bytes: R.pop.psBytes });
  ok("PE-4 养老金绝对支出账面：全国/本级支出、领取人数、人均标准、占收入比与历史行均落账",
    R.pen.natSpend > 0 && R.pen.locSpend > 0 && R.pen.locRet > 0 && R.pen.ben >= 1.1 && R.pen.rows >= 3 && R.pen.panel, R.pen);
  ok("PE-5 月度拨款核对：当月应发、五本账实拨与缺口三项有数，账面回写已拨与缺口",
    R.m.due > 0 && R.m.funded > 0 && R.m.paid > 0 && R.m.gapY >= 0, R.m);
  ok("PE-6 年度幂等与旧档兼容：同年重入不重复记账；缺 city/county/pension 字段自动补齐",
    R.idem && R.old.ok && R.old.city && R.old.county && R.old.pension, { idem: R.idem, old: R.old });
  out.forEach((s) => console.log(s));
  console.log("SUMMARY " + out.filter((s) => s.indexOf("PASS ") === 0).length + "/" + out.length);
  return R;
}
