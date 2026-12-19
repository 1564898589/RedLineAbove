// V8-3 画面：主界面本职要务卡 / 政务运行全屏（批件四阶段）/ 窄屏
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};return true;})()");
  await page.eval("(function(){startGame('county',515007,'jianglan');return true;})()");
  await page.waitFor("G && G.juris && G.juris.prov");
  await page.eval("(function(){G.queue=[];G.screen=null;G.energy=80;G.stats.trust=60;G.stats.peers=60;render();return true;})()");
  await new Promise(r => setTimeout(r, 350));

  // 1) 主界面：本职要务卡（滚到卡片）
  await page.eval("(function(){var el=document.querySelector('.adm-panel');if(el)el.scrollIntoView({block:'center'});return true;})()");
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/v8admin-main.png");

  // 2) 把第一件走完（实），再造四件分别停在 待请示 / 待承办 / 承办中 / 待反馈
  await page.eval(`(function(){
    window.scrollTo(0,0);
    hxAdmAct(1,'pet',0);hxAdmAct(1,'run',0);hxAdmAct(1,'sup',0);hxAdmAct(1,'fb',0);
    var A=G.admin,am=G.year*12+G.month;
    function mk(no,t,src,d,tk,dim){A.issues.push({no:no,id:'ad'+no,t:t,src:src,d:d,dim:dim,track:tk,dept:'',y:G.year,m:G.month,am:am,due:am+3,stage:'new',support:0,lead:0,sup:0,deferred:false,meet:false,overdue:0,pet:null,inst:null,run:null,supAct:null,fb:null,closedAm:0,log:[]});A.seq=no;A.tally.opened++;}
    mk(2,'老旧小区改造停滞','群众来信','居民来信反映，小区改造拆了半截停了工，雨天积水、夜里没灯，已经拖了快半年。','social','livelihood');
    mk(3,'重点项目用地卡壳','项目单位反映','青溪县一个列入年度计划的重点项目，用地手续卡在环节上已逾两月，设备已进场却开不了工。','drc','economy');
    mk(4,'平台公司债务临近到期','审计提示','审计提示：本地一家平台公司下季度有较大规模债务到期，偿债来源尚未落实。','fiscal','debt');
    mk(5,'河道断面水质连续超标','环保通报','环保通报显示，本地一处河道断面水质连续两个月超标，上游有养殖场和排污口嫌疑。','agri','environment');
    G.energy=95;
    hxAdmAct(2,'pet',1);                       // 待承办
    hxAdmAct(3,'pet',0);hxAdmAct(3,'run',0);   // 承办中 · 待督办
    hxAdmAct(4,'pet',0);hxAdmAct(4,'run',2);hxAdmAct(4,'sup',0); // 已督办 · 待反馈
    openScreen('admin');
    return true;
  })()`);
  await page.waitFor("document.querySelector('.screen .adm-sum')");
  await new Promise(r => setTimeout(r, 400));
  await page.shot("_dev/shots/v8admin-screen.png");

  // 3) 向下滚到批示/承办/督办/反馈的卡片
  await page.eval("(function(){var el=document.querySelector('.ad-issue[data-ad=\"3\"]');if(el)el.scrollIntoView({block:'start'});return true;})()");
  await new Promise(r => setTimeout(r, 350));
  await page.shot("_dev/shots/v8admin-chain.png");

  // 4) 窄屏（390）
  await page.eval("(function(){window.scrollTo(0,0);return true;})()");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await new Promise(r => setTimeout(r, 450));
  await page.shot("_dev/shots/v8admin-mobile.png");
  const mob = await page.eval("(function(){return {ovf:document.documentElement.scrollWidth-document.documentElement.clientWidth,cols:getComputedStyle(document.querySelector('.ad-opts')||document.body).gridTemplateColumns};})()");
  console.log("MOBILE", JSON.stringify(mob));
  await page.send("Emulation.clearDeviceMetricsOverride");
  console.log("V8ADMIN SHOT OK errors:", page.errors.length, page.errors.slice(0, 3).join(" | "));
  return true;
}
