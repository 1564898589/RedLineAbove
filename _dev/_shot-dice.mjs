// 骰子演出层实拍：准备 / 掷骰中 / 落地揭晓 / 2d20 优势
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const fs = await import("node:fs");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval(`(function(){
    G.queue.length=0;G.screen=null;G.personView=null;G.sched.cur=2;G.energy=90;
    if(!G.dicePrefs)G.dicePrefs={speed:1,sound:true,anim:true};
    var n=G.world.npcs.filter(function(x){return x.alive!==false&&x.close;})[0]||G.world.npcs[0];
    interact(n.id,'dine');
    return true;
  })()`);
  await sleep(350);
  const shot = (n) => page.send("Page.captureScreenshot", {}).then((r) => fs.writeFileSync("_dev/" + n, Buffer.from(r.data, "base64")));
  await shot("shot-dice-prep.png");
  await page.eval("(function(){HX.dice.rollResult();return true;})()");
  await sleep(380);
  await shot("shot-dice-roll.png");
  await sleep(1700);
  await shot("shot-dice-result.png");
  await page.eval("(function(){var b=document.querySelector('.hxd-ov [data-act=ok]');if(b)b.click();return true;})()");
  await sleep(600);
  await shot("shot-dice-revealed.png");
  /* 2d20 优势中段 */
  await page.eval(`(function(){G.dicePrefs.speed=1;HX.dice.play({adv:true,dis:false,d1:7,d2:17,die:17,mod:1,dc:12,total:18,ok:true,margin:6,prob:91,baseDc:12,ability:'人望',abilityMod:1,skillMod:0,act:'试探',who:'示例'},{title:'试探',who:'示例',auto:true});return true;})()`);
  await sleep(520);
  await shot("shot-dice-adv-roll.png");
  await sleep(1500);
  await shot("shot-dice-adv-result.png");
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  console.log(JSON.stringify({ errors: errs.slice(0, 3) }));
}
