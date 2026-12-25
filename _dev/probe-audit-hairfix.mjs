// 复验 48 张 v5 零抠像油画肖像：文件与缓存参数、浏览器实载无破图、用户反馈同型 m19_3 档案实机截图
import { writeFileSync } from "node:fs";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const lines = [];
  let pass = 0, fail = 0;
  const ok = (n, c, x) => {
    if (c) pass++; else fail++;
    const s = (c ? "PASS " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x).slice(0, 240) : "");
    lines.push(s);
    if (!c) console.log(s);
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const netBad = [], oilImgsLoaded = [];
  await page.send("Network.enable");
  page.onEvent("Network.responseReceived", (p) => {
    const u = (p.response && p.response.url) || "";
    if (p.response && p.response.status >= 400 && !/favicon/.test(u)) netBad.push({ u, status: p.response.status });
    if (/portraits\/oil\/.+\.jpg/.test(u)) oilImgsLoaded.push({ u: u.split("/").pop(), status: p.response.status });
  });

  await page.goto(BASE);
  await page.waitFor("window.HX && HX.portraits");
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x: 400, y: 400, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: 400, y: 400, button: "left", clickCount: 1 });

  const load48 = await page.eval(`(async function(){
    var ids=[];
    for(var i=1;i<=8;i++)ids.push('k0'+i,'k0'+i+'_2','k0'+i+'_3');
    for(var j=15;j<=22;j++)ids.push('m'+j,'m'+j+'_2','m'+j+'_3');
    var errs=[];
    var dims=await Promise.all(ids.map(function(id){
      return new Promise(function(res){
        var im=new Image();
        im.onload=function(){res({id:id,w:im.naturalWidth,h:im.naturalHeight,src:im.src});};
        im.onerror=function(){errs.push(id);res({id:id,w:0,h:0});};
        im.src=HX.portraits.url(id);
      });
    }));
    var bad=dims.filter(function(d){return d.w<200||d.h<200;});
    return {count:dims.length,errs:errs,bad:bad.length,sampleSrc:dims[0].src,m19u:HX.portraits.url('m19_3')};
  })()`);
  ok("48 张 v5 油画肖像全部实载成功（带 ?v=3 缓存刷新参数、尺寸 ≥200）",
    load48.count === 48 && load48.errs.length === 0 && load48.bad === 0 && /\?v=3$/.test(load48.m19u), load48);

  await page.eval("(function(){localStorage.clear();startGame('county',12345,'P06');G.queue=[];location.hash='#/game';render();return 1;})()");
  await sleep(700);

  // 预置合法 root 缓存解析年龄档（m19 与 k02 在 58 岁的实际 CHAIN 档），打开档案页
  const openRes = await page.eval(`(function(){
    G.hxPortraitProfiles=G.hxPortraitProfiles||{};
    var m={id:'hairfix_m19_usercase',name:'陈嘉豪',gender:'男',age:58,tier:'state',rank:12,title:'国资主任',trait:'作风强硬',status:'active',rel:{}};
    var k={id:'hairfix_k02_case',name:'沈明远',gender:'男',age:58,tier:'prov',rank:10,title:'省国资委主任',trait:'稳重审慎',status:'active',rel:{}};
    G.hxPortraitProfiles[m.id]={por:'m19_3',root:'m19',age0:58};
    G.hxPortraitProfiles[k.id]={por:'k02_3',root:'k02',age0:58};
    G.world.npcs.push(m);G.world.npcs.push(k);
    G.queue=[];G.screen=null;G.personView=m.id;
    render();
    return {found:true,id:m.id,prof:HX.portraits.profileOfNpc(m),url:HX.portraits.url(HX.portraits.profileOfNpc(m))};
  })()`);
  ok("成功打开 58 岁国资主任陈嘉豪档案页", openRes.found && /^m\d+/.test(openRes.prof || ""), openRes);
  await sleep(1200);
  const domCheck = await page.eval(`(function(){
    var imgs=Array.from(document.querySelectorAll('#app img')).filter(function(im){return /portraits\\/oil\\//.test(im.src);});
    return {oilCount:imgs.length,oilSrcs:imgs.map(function(i){return i.src.split('/').slice(-2).join('/');}),broken:imgs.filter(function(i){return i.complete&&i.naturalWidth===0;}).length};
  })()`);
  ok("档案页油画头像全部加载无破图（带 v=3 防缓存参数）", domCheck.oilCount >= 1 && domCheck.broken === 0 && domCheck.oilSrcs.every(function (s) { return s.indexOf("?v=3") > 0; }), domCheck);
  await page.shot("_dev/视听审计/shot_m19_3_hair_fixed_ingame.png");

  // 第二张：k02 链灰白短发肖像档案页
  await page.eval(`(function(){
    var n=G.world.npcs.filter(function(x){return x.id==='hairfix_k02_case';})[0];
    if(n){G.personView=n.id;render();}
    return !!n;
  })()`);
  await sleep(1000);
  await page.shot("_dev/视听审计/shot_k02_3_hair_fixed_ingame.png");

  ok("48 张油画请求网络状态全 200", oilImgsLoaded.length >= 48 && oilImgsLoaded.every(function (x) { return x.status === 200; }), { count: oilImgsLoaded.length });
  ok("全程非 favicon 0 个 4xx/5xx", netBad.length === 0, netBad.slice(0, 5));
  ok("全程无 JS 异常", page.errors.length === 0, page.errors.slice(0, 5));

  writeFileSync("_dev/_last_hairfix_probe.log", lines.join("\n") + "\n", "utf8");
  console.log("SUMMARY " + pass + "/" + (pass + fail));
}
