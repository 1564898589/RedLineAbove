const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const NEXT = `(() => {
  for (let i=0;i<11;i++){G.month++;HX.stock.tick(G);HX.globe.tick(G);}
  G.month=1;G.year++;G.age++;livingTickYear();HX.wealth.monthTick(G);HX.stock.tick(G);yearEnd();
  G.queue=[];return true;
})()`;
const READ = `(() => {
  const H=G.histsim;
  return {abs:absYear(),years:H.years.length,last:H.years.at(-1).year,macro:G.macro.year,
    macroCpi:G.macro.nation.cpi, idx:G.stock.idx,stock:G.stock.lastAbs,
    stockHist:G.stock.idxHist.length,npcs:G.world.npcs.length,
    historics:G.world.npcs.filter(n=>n.hist).length,
    companies:G.globecon&&G.globecon.firms?Object.keys(G.globecon.firms).length:null};
})()`;
export default async function(page){
  let passed=0, failed=0;
  function check(ok,name,info){
    if(ok){passed++;return;}failed++;
    console.log("FAIL "+name+" "+JSON.stringify(info).slice(0,240));
  }
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(() => {window.confirm=()=>true;startGame('county',515007,'P06',null,null,null,{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"});G.queue=[];return true;})()`);
  async function measure(){
    return page.eval(`(() => {
      save();flushSave();
      const raw=localStorage.getItem(slotKey(curSlot()))||"";
      const o=JSON.parse(raw);
      const keys=["juris","world","globecon","macro","worldArc","histsim"];
      const packed=keys.filter(k=>o[k]&&o[k].$hxPack===1);
      const sizes=Object.fromEntries(keys.map(k=>[k,o[k]?JSON.stringify(o[k]).length:0]));
      return {year:absYear(),chars:raw.length,fail:SAVE_FAIL,packed,sizes};
    })()`);
  }
  async function reload(year){
    const before=await page.eval(READ);
    await page.goto(BASE);
    await page.waitFor("document.querySelector('.start')");
    await page.eval("continueGame()");
    await page.waitFor("G && G.histsim && G.histsim.years");
    const after=await page.eval(READ);
    console.log("RELOAD "+year+" "+JSON.stringify(after));
    check(before.abs===year && after.last===year-1 && after.years===60+year-2000 &&
      JSON.stringify(before)===JSON.stringify(after), "刷新回读 "+year, {before,after});
  }
  let peak=0;
  for(let year=2000;year<=2023;year++){
    if(year!==2000)await page.eval(NEXT);
    const m=await measure();
    peak=Math.max(peak,m.chars);
    console.log("YEAR "+JSON.stringify(m));
    check(m.year===year && m.chars>0 && m.chars<5_000_000 && m.fail==="", "写盘 "+year,m);
    if(m.fail)break;
    if(year===2012||year===2013||year===2023){
      check(m.packed.length===5,"五块已压缩 "+year,m.packed);
      const roundtrip=await page.eval(`(() => {
        const o=JSON.parse(localStorage.getItem(slotKey(curSlot())));inflateSave(o);
        return ["juris","world","globecon","macro","worldArc"].every(k=>JSON.stringify(o[k])===JSON.stringify(G[k]));
      })()`);
      check(roundtrip,"五块无损往返 "+year,roundtrip);
      await reload(year);
    }
  }
  console.log("SUMMARY probe-save-headroom "+passed+"/"+(passed+failed)+" peak="+peak);
  if(failed)process.exitCode=1;
}
