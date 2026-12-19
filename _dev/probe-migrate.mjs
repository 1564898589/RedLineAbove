// 存档迁移矩阵（REQ-S05）：模拟不同年代的旧档，验证 continueGame 后字段惰性补齐、可继续运行。
// 用法：HX_BASE=http://127.0.0.1:8780/index.html node _dev/cdp.mjs _dev/probe-migrate.mjs
export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  const out = [];
  const rec = (n, ok, d) => { out.push({ n, ok, d: d || "" }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? " :: " + d : "")); };
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0");
  await page.eval("(function(){while(G.queue.length){ if(G.queue[0].tip)closeTip(); else G.queue.shift(); } return true;})()");

  const shapes = [
    { name: "V9 旧档（缺 charter/elect/expose/lobby/juris/local 与 V13 四系统）", drop: ["charter", "elect", "expose", "lobby", "juris", "local", "news", "intl", "hh", "live"], check: "!!(G.charter&&G.elect&&G.expose&&G.juris&&G.local)" },
    { name: "V13 早期档（缺 news/intl/hh/live）", drop: ["news", "intl", "hh", "live"], check: "!!(G.news===null||G.news===undefined||G.news) && (HX.news.ensure(G).items&&HX.intl.ensure(G).c&&HX.hh.ensure(G).prov&&HX.live.ensure(G).ev)" },
    { name: "缺直播与督办字段（live / news.watch）", drop: ["live"], post: "G.news=G.news||{v:1,seq:0,items:[]};G.news.watch=undefined;G.news.watchSeq=undefined;", check: "Array.isArray(HX.news.ensure(G).watch) && Array.isArray(HX.live.ensure(G).ev)" },
    { name: "缺 news.hist 与 news.lastMonth", drop: [], post: "G.news=G.news||{v:1,seq:0,items:[]};delete G.news.hist; delete G.news.lastMonth;", check: "(function(){var N=HX.news.ensure(G); return N.lastMonth==='' && (N.hist===undefined || Array.isArray(N.hist));})()" }
  ];
  for (const sh of shapes) {
    const r = await page.eval(`(function(){
      var raw=JSON.parse(localStorage.getItem(SAVE_KEY));
      ${JSON.stringify(sh.drop)}.forEach(function(k){ delete raw[k]; });
      localStorage.setItem(SAVE_KEY, JSON.stringify(raw));
      G=null; continueGame();
      ${sh.post || ""}
      var ok=false, err="";
      try{ ok = !!(${sh.check}); }catch(e){ err=e.message; }
      var y=G&&G.year, m=G&&G.month;
      return {ok:ok, err:err, y:y, m:m, ended:G&&G.ended};
    })()`);
    rec(sh.name, r.ok === true, JSON.stringify(r));
  }

  const r2 = await page.eval(`(function(){
    HX.news.ensure(G); HX.intl.ensure(G); HX.hh.ensure(G); HX.live.ensure(G);
    save(); flushSave();
    var s=readSave();
    var raw=(s&&s.raw)||JSON.parse(localStorage.getItem(SAVE_KEY)||"{}");
    var keys=["news","intl","hh","live"];
    var has=keys.filter(function(k){return raw[k]!==undefined && raw[k]!==null;});
    G.screen="live"; render();
    var okLive=document.getElementById("app").innerHTML.indexOf("lv-wrap")>=0;
    G.screen="timeline"; render();
    var okTl=document.getElementById("app").innerHTML.indexOf("tl-wrap")>=0;
    G.screen="news"; render();
    var okNews=document.getElementById("app").innerHTML.indexOf("nws-wrap")>=0;
    G.screen=null; render();
    return {has:has, okLive:okLive, okTl:okTl, okNews:okNews};
  })()`);
  rec("迁移后四系统落盘并可打开屏幕", r2.has.length === 4 && r2.okLive && r2.okTl && r2.okNews, JSON.stringify(r2));

  const errsPage = (page.errors || []).slice(0, 4);
  rec("无控制台异常", errsPage.length === 0, errsPage.join(" | "));
  const fails = out.filter(x => !x.ok).length;
  console.log("SUMMARY: " + (out.length - fails) + "/" + out.length + " passed");
}
