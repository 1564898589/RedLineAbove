// 企业地图定位探针（REQ-M10）：企业页定位 → 地图下钻里出现企业钉与名字
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval("startGame('county',515007,'P06')");
  await page.waitFor("G && G.juris && G.juris.prov");
  const r = await page.eval(`(function(){
    var row=G.juris.prov.list.filter(function(e){return !e.isNation&&e.name===WORLD.province;})[0];
    var en=row.enterprises.filter(function(x){return x.status==='active'&&x.city;})[0]||row.enterprises[0];
    if(!en)return {err:'no ent'};
    var sel=HX.macro.locate(G,en.id);
    G.mapSel=sel;G.screen='map';render();
    var svg=document.getElementById('gd-map-svg');
    var pin=svg&&svg.querySelector('.gd-entpin');
    var lbl=pin&&pin.querySelector('.gd-entpin-lbl');
    var mx=pin&&pin.getAttribute('data-mx');
    var out={ent:en.name,city:en.city,county:en.county,town:en.town,d:sel.d,
      pin:!!pin,lbl:lbl?lbl.textContent:'',mx:mx,
      cnt:svg?svg.querySelectorAll('.gd-entpin').length:0};
    /* 离开地图后不应再残留 */
    G.screen=null;G.mapSel=null;render();
    out.after=!!document.querySelector('.gd-entpin');
    return out;
  })()`);
  console.log("PIN", JSON.stringify(r));
  chk("PIN 定位后地图上有企业钉与名字", !r.err && r.pin && r.lbl === r.ent && r.cnt === 1 && !!r.mx, r);
  chk("PIN 离开地图不残留", r.after === false, r);
  console.log("errors", page.errors.length, page.errors.slice(0, 3).join(" | "));
  console.log(bad === 0 ? "ENTMAP ALL OK" : ("ENTMAP FAILED " + bad));
  return bad === 0;
}