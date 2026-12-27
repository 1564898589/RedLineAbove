// 文本去模板（0.93.152）：新闻次稿导语/按语轮换、快讯因果句改自然叙述、后台口吻清零
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
export default async function (page) {
  const BGQ = `{urban:"city",econ:"basic",res:"kin",env:"plain",edu:"bachelor",major:"human"}`;
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval(`(function(){window.confirm=function(){return true;};startGame('county',515007,'P06',null,null,null,${BGQ});return true;})()`);
  await page.waitFor("G && G.world && G.world.npcs.length");
  await page.eval("(function(){try{G.observe={on:true};G.ended='retire';}catch(e){}return 1;})()");
  const r = await page.eval(`(function(){
    try{ HX.worldClock.fastForward(G,144,{allowEnded:true}); }catch(e){ return {err:String(e)}; }
    var items=((G.news&&G.news.items)||[]).concat(((G.worldArc&&G.worldArc.news)||[]));
    var all=[], alt=[], seenT={};
    items.forEach(function(x){
      var b=(x.body||[]).map(function(s){return String(s);});
      var k=(x.title||'')+'|'+(x.abs||'')+'|'+b[0];
      if(seenT[k]) return; seenT[k]=1;
      var rec={t:x.title||'',b:b,same:x.same||''};
      all.push(rec); if(x.same) alt.push(rec);
    });
    function cnt(re){ var c=0; all.forEach(function(x){ if(x.b.some(function(s){return re.test(s);})) c++; }); return c; }
    function uniq(arr){ var m={},n=0; arr.forEach(function(s){ if(!m[s]){m[s]=1;n++;} }); return n; }
    var leadArr=alt.map(function(x){return x.b[0]||'';});
    var tailArr=alt.map(function(x){return x.b[x.b.length-1]||'';});
    var MV=((G.multiVoice&&G.multiVoice.events)||[]);
    var foreignMV=MV.filter(function(e){return /王国|共和国|联盟|制裁|通讯社|外电|央行/.test(e.title||'');}).length;
    var domMV=MV.filter(function(e){return e.voices&&e.voices.length===4;}).length;
    var plArr=all.filter(function(x){return /全体会议公报/.test(x.t);}).map(function(x){return x.b[0]||'';});
    var plenumU=uniq(plArr);
    return {
      n:all.length, altN:alt.length, mvN:MV.length, foreignMV:foreignMV, domMV:domMV, plenumN:plArr.length, plenumU:plenumU,
      legacy:cnt(/把目光放在了别处/),
      meta:cnt(/本条由真实市场|真实市场与经营状态触发|本条为督办回应稿/),
      causeLabel:cnt(/成因：/),
      naturalCE:cnt(/起因是|事情起于|缘由在|这是起因|影响是：|落到结果上/),
      badTxt:cnt(/undefined|NaN|\\[object/),
      meta2:cnt(/本条来自|本条据年度公报整理|实施范围：|本年度记录：/),
      gazN:cnt(/年度公报整理|公报摘编|公报汇编/),
      emptyHead:all.filter(function(x){return !x.b.length||!x.b[0].trim();}).length,
      leadU:uniq(leadArr), tailU:uniq(tailArr),
      leadSample:leadArr.slice(0,3), tailSample:tailArr.slice(0,3)
    };
  })()`);
  const out = [];
  const ok = (n, c, x) => out.push((c ? "PASS " : "FAIL ") + n + (x !== undefined ? " :: " + JSON.stringify(x) : ""));
  if (r.err) { console.log("FAIL 探针运行 :: " + JSON.stringify(r)); console.log("SUMMARY 0/8"); return; }
  ok("P3T-1 有次稿且正文齐全", r.altN >= 3 && r.emptyHead === 0, { n: r.n, altN: r.altN, emptyHead: r.emptyHead });
  ok("P3T-2 旧套句「把目光放在了别处」清零", r.legacy === 0, { legacy: r.legacy });
  ok("P3T-3 后台口吻（本条由…触发 / 本条为督办回应稿）清零", r.meta === 0, { meta: r.meta });
  ok("P3T-4 次稿导语不雷同（去重数 ≥ min(3, 次稿数)）", r.leadU >= Math.min(3, r.altN), { leadU: r.leadU, sample: r.leadSample });
  ok("P3T-5 文末按语不雷同（去重数 ≥ min(2, 次稿数)）", r.tailU >= Math.min(2, r.altN), { tailU: r.tailU, sample: r.tailSample });
  ok("P3T-6 快讯因果句用自然叙述且无「成因：」标签", r.causeLabel === 0 && r.naturalCE >= 1, { causeLabel: r.causeLabel, naturalCE: r.naturalCE });
  ok("P3T-7 正文无 undefined/NaN/[object 字样", r.badTxt === 0, { badTxt: r.badTxt });
  ok("P3T-8 采样量足够（12 年新闻 ≥ 20 条）", r.n >= 20, { n: r.n });
  ok("P3T-9 政策/公报稿无「本条来自/本条据年度公报整理」台账口吻且公报稿有新写法", r.meta2 === 0 && r.gazN >= 1, { meta2: r.meta2, gazN: r.gazN });
  ok("P3T-10 涉外稿件不再套国内四份自述", r.foreignMV === 0, { mvN: r.mvN, foreignMV: r.foreignMV });
  ok("P3T-11 国内事件四份自述仍齐全", r.domMV >= 1, { domMV: r.domMV });
  ok("P3T-12 全会公报不再年年一字不差（≥3 份且去重 ≥2）", r.plenumN >= 3 && r.plenumU >= 2, { plenumN: r.plenumN, plenumU: r.plenumU });
  out.forEach(function (s) { console.log(s); });
  console.log("SUMMARY " + out.filter(function (s) { return s.indexOf("PASS ") === 0; }).length + "/" + out.length);
  return r;
}
