// 肖像三档年龄截图：选像（男/女）/ 老化展示条 / 玩家主卡 25→47→62 岁换像
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){startStepGo(3);return true;})()");
  await sleep(1100);
  const pr = await page.eval("(function(){var e=document.querySelector('.porpick');var r=e.getBoundingClientRect();window.scrollTo(0,r.top+window.scrollY-110);return {top:r.top,h:r.height,n:e.querySelectorAll('.ppick').length};})()");
  console.log("PORPICK", JSON.stringify(pr));
  await sleep(450);
  await page.shot("_dev/shots/por-picker.png");
  await page.eval("(function(){pickGender('女');return true;})()");
  await sleep(350);
  await page.shot("_dev/shots/por-picker-f.png");

  await page.eval("(function(){HX.portraits.pickPor('m05');window.confirm=function(){return true;};startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.energy=80;render();return true;})()");
  await sleep(900);
  await page.shot("_dev/shots/por-ingame-25.png");
  const id25 = await page.eval("document.querySelector('.id-head .por-ph img').getAttribute('src')");

  await page.eval("(function(){G.age=47;render();return true;})()");
  await sleep(500);
  const id47 = await page.eval("document.querySelector('.id-head .por-ph img').getAttribute('src')");
  await page.shot("_dev/shots/por-ingame-47.png");

  await page.eval("(function(){G.age=62;render();return true;})()");
  await sleep(500);
  const id62 = await page.eval("document.querySelector('.id-head .por-ph img').getAttribute('src')");
  await page.shot("_dev/shots/por-ingame-62.png");

  // 老化展示条：同一 id 不同年龄的 NPC 肖像并排（男/女 × 青年/中年/老年）
  await page.eval(`(function(){
    var d=document.createElement('div');d.id='por-show';
    d.style.cssText='position:fixed;left:0;top:0;z-index:99999;background:#F4F1EA;padding:20px;display:flex;gap:14px;align-items:flex-start';
    var h='';
    ['男','女'].forEach(function(g){
      [29,46,64].forEach(function(a){
        h+=npcPortraitHtml({id:'show-'+g,name:'演示',gender:g,age:a,title:'科员'},{w:120,label:false});
      });
    });
    d.innerHTML=h+'<div style="font:12px/1.5 sans-serif;color:#333;max-width:150px">上：男 29/46/64 岁<br>下：女 29/46/64 岁<br>同一 id、同一张脸，按年龄自动换档</div>';
    document.body.appendChild(d);return true;
  })()`);
  await sleep(900);
  await page.shot("_dev/shots/por-aging.png");
  console.log("SHOT OK", id25, id47, id62, "errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
