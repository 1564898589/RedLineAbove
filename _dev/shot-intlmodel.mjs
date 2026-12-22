import { join } from "node:path";
export default async function (page) {
  const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("startGame('county', 12345, 'jianglan')");
  await page.waitFor("G && G.queue.length>0 && window.HX && HX.intlModel");
  await page.eval(`(async()=>{var n=0;while(G.queue.length&&n<80){n++;var h=G.queue[0];if(h.tip)closeTip();else if(h.event)(function(){var g=choiceGates(h.event),ci=0;for(var i=0;i<h.event.choices.length;i++){if(!g[i]){ci=i;break;}}choose(ci);})();else if(h.flow){if(h.flow.done)flowNext();else flowPick(0);}else if(h.yearReport)confirmYear();else if(h.personResult)closePersonResult();else G.queue.shift();}G.queue=[];return true;})()`);
  await page.eval(`(function(){var I=HX.intl.ensure(G);G.rank=12;G.dept="mofcom";I.c.weilan.rel=70;G.screen="intl";HX.intl.select("weilan");render();return true;})()`);
  await page.waitFor("document.querySelector('#itl-detail .itlm-wrap')");
  await new Promise((r) => setTimeout(r, 700));
  await page.eval(`(function(){var x=document.querySelector('.itlm-wrap');if(x)x.scrollIntoView({block:'start'});return true;})()`);
  await new Promise((r) => setTimeout(r, 400));
  await page.shot(join(process.cwd(), "_dev", "shots", "intlmodel-desk.png"));
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await page.eval("render()");
  await new Promise((r) => setTimeout(r, 500));
  await page.eval(`(function(){var x=document.querySelector('.itlm-wrap');if(x)x.scrollIntoView({block:'start'});return true;})()`);
  await new Promise((r) => setTimeout(r, 300));
  await page.shot(join(process.cwd(), "_dev", "shots", "intlmodel-390.png"));
  await page.send("Emulation.clearDeviceMetricsOverride");
}