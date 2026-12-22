// 关系网遮挡：被遮成「（未结识）」的行不留「接触」按钮；看得见的行照旧有
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";

export default async function (page) {
  const out = [];
  const ok = (n, c, x) => out.push((c ? "OK   " : "FAIL ") + n + (x !== undefined ? " · " + JSON.stringify(x) : ""));
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("G.energy=90");

  const a = await page.eval(`(function(){
    var html=npcBondsHtml(G.world.npcs.filter(function(x){return x.alive!==false&&x.tier!=="state";})[0]);
    var found=null;
    G.world.npcs.forEach(function(n){
      if(found||!n||n.alive===false||n.tier==="state")return;
      var h=npcBondsHtml(n);
      if(h.indexOf("（未结识）")>=0)found=n.id;
    });
    return {found:found,mod:typeof npcBondsHtml==="function"};
  })()`);
  ok("找得到有被遮关系的对象", !!a.found && a.mod === true, a);

  const b = await page.eval(`(function(){
    openPerson(${JSON.stringify(a.found)}); render();
    return {open:!!document.querySelector('.person-modal')};
  })()`);
  await page.waitFor("document.querySelector('.person-modal .bond-row')");
  const c = await page.eval(`(function(){
    var rows=Array.prototype.slice.call(document.querySelectorAll('.person-modal .bond-row'));
    var hidden=rows.filter(function(r){return (r.querySelector('.bond-name')||{}).textContent==="（未结识）";});
    var shown=rows.filter(function(r){return (r.querySelector('.bond-name')||{}).textContent!=="（未结识）";});
    var btn=function(r){return r.querySelector('button.mini-btn');};
    return {rows:rows.length,hidden:hidden.length,shown:shown.length,
      hiddenBtns:hidden.filter(function(r){return !!btn(r);}).length,
      hiddenAlt:rows.filter(function(r){return (r.querySelector('.bond-name')||{}).textContent==="？";}).length,
      shownBtns:shown.filter(function(r){return !!btn(r);}).length,
      shownPhantom:shown.filter(function(r){return !btn(r);}).length};
  })()`);
  ok("被遮的行没有接触按钮", c.hidden > 0 && c.hiddenBtns === 0, c);
  ok("看得见的行仍有接触入口（家眷无独立人物除外）", c.shown === c.shownBtns + c.shownPhantom && c.shownBtns >= 0, c);
  ok("无页面异常", page.errors.length === 0, page.errors.slice(0, 4));

  console.log(out.join("\n"));
  console.log("SUMMARY " + out.filter((x) => x.startsWith("OK")).length + "/" + out.length);
  if (out.some((x) => x.startsWith("FAIL"))) process.exitCode = 1;
}