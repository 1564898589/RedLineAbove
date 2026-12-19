// 巡检：局内行动区 + 事件选择卡 + 窄屏主屏
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county',515007,'jianglan')");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){window.confirm=function(){return true;};G.queue=[];G.screen=null;render();return true;})()");
  await page.waitFor("document.querySelector('.navbar')");
  await page.eval("(function(){economyYearTick();rankUpdate([]);render();return true;})()");

  // 1) 行动区（日历下方）
  await page.eval("(function(){var el=document.querySelector('.action-grid');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/ingame-act.png");

  // 2) 事件选择卡
  await page.eval(`(function(){
    var ev={title:"县里来的那份名单",kicker:"池 · 人事",text:"月底，组织部转来一份后备干部建议名单。\\n你看了两遍，发现本单位的两个名字都不在上面。",
      choices:[
        {t:"按程序上报，不在这份名单上做文章",d:"把意见写进备案材料，留痕。",fx:{hp:-2,merit:2}},
        {t:"找部长当面问一句为什么",d:"问清楚口径，也让人知道你看见了。",fx:{rel:3,risk:1},cls:"danger"},
        {t:"把名单压一压，等下次调整",d:"稳住眼前，欠下的人情以后再说。",fx:{merit:-3,like:1}}
      ]};
    queueEvent(ev);render();return true;})()`);
  await page.waitFor("document.querySelector('.overlay .choice')", 4000);
  await new Promise(r => setTimeout(r, 250));
  await page.shot("_dev/shots/ingame-event.png");

  // 3) 窄屏主屏
  await page.eval("(function(){G.queue=[];G.screen=null;render();window.scrollTo(0,0);return true;})()");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/ingame-mobile.png");
  await page.eval("window.scrollTo(0,document.body.scrollHeight)");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/ingame-mobile-act.png");
  await page.eval("(function(){var el=document.querySelector('.action-grid');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await new Promise(r => setTimeout(r, 300));
  await page.shot("_dev/shots/ingame-mobile-grid.png");
  await page.send("Emulation.clearDeviceMetricsOverride", {});

  const flow = await page.eval("({ovf:document.documentElement.scrollWidth>document.documentElement.clientWidth})");
  console.log("SHOTS OK", JSON.stringify(flow), "errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}