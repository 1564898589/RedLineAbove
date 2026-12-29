// 报到当天的话不再点名不存在的人：核对首日台词人名与在场名单
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  const r = await page.eval(`(function(){
    try{
      window.confirm=function(){return true;};
      startGame('township',515007,'P06',null,null,null,{urban:'city',econ:'basic',res:'kin',env:'plain',edu:'bachelor',major:'human'});
      var fd=firstDaySay();
      var roster=(G.world.npcs||[]).filter(function(n){return n&&n.alive!==false;}).map(function(n){return n.name;});
      var box=document.createElement('div');box.innerHTML=fd;
      var says=[].slice.call(box.querySelectorAll('.fd-s')).map(function(x){return x.textContent;});
      var bad=[];
      says.forEach(function(s){ ['老周','小王','小周','老陈','老孙','王主任'].forEach(function(k){if(s.indexOf(k)>=0)bad.push(k+':'+s);}); });
      return {says:says,bad:bad,roster:roster.slice(0,8)};
    }catch(e){return {err:String(e)};}
  })()`);
  console.log("FIRSTDAY " + JSON.stringify(r));
}
