// 存档档卡：每档带一行最近近况（G.log 最近一条，超长截断），空档/无日志旧档不硬造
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

  const a = await page.eval(`(function(){
    var longT='这是一条很长的日志用来测试档卡近况的超长截断是否按四十四字截断并补上省略号不会撑破一行也不应换行';
    G.log=G.log||[];
    G.log.unshift({when:'2026年5月',text:'调研城关污水厂项目，协调设备进场',cls:''});
    save(); flushSave();
    var s1=slotInfo(1);
    var h=slotPanelHtml();
    var longS=slotRecent({log:[{when:'2026年5月',text:longT}]});
    return {recent:s1.recent,empty:s1.empty,
      inPanel:h.indexOf('近况')>=0&&h.indexOf('调研城关污水厂项目')>=0,
      nRecent:(h.match(/class="sl-recent"/g)||[]).length,
      longOk:longS==='2026年5月 · '+longT.slice(0,44)+'…',
      longS:longS,
      emptyTail:slotRecent({log:[]})===''&&slotRecent({})===''&&slotRecent(null)===''};
  })()`);
  ok("有档的档卡写一行近况：取最近一条日志并带年月", !!a.recent && /2026年5月/.test(a.recent) && a.inPanel && a.nRecent === 1, a);
  ok("超长近况截断到 44 字补省略号；空日志/旧档没有 log 就不写这一行", a.longOk && a.emptyTail, { longS: a.longS, emptyTail: a.emptyTail });

  const b = await page.eval(`(function(){
    /* 存档屏整页：三档里只有第一档有近况行 */
    var h=slotScreenHtml();
    return {screen:h.indexOf('存档')>=0,nRecent:(h.match(/class="sl-recent"/g)||[]).length,
      txt:h.indexOf('调研城关污水厂项目')>=0};
  })()`);
  ok("存档屏：有档的只有一行近况，空档不硬造", b.screen && b.nRecent === 1 && b.txt, b);

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}
