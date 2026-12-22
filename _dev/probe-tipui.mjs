// 0.92.35：提示回执来源与状态色条 + 主界面个人财务显示净资产
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  await sleep(350);

  /* A. 主界面个人财务入口带净资产金额，与 HX.wealth.netWorth 一致 */
  const a = await page.eval(`(function(){
    G.queue.length=0;G.screen=null;render();
    var t=document.body.innerText||'';
    var nw=null;try{HX.wealth._state();nw=HX.wealth.netWorth(G);}catch(e){}
    var want=nw===null?"":"¥"+String(Math.round(nw)).replace(/\\B(?=(\\d{3})+(?!\\d))/g,",");
    var m=t.match(/个人财务[^\\n]{0,40}/);
    var nb=Array.from(document.querySelectorAll('.navbar .nb')).filter(function(x){return /个人财务/.test(x.innerText||'');})[0];
    var nbTxt=nb?nb.innerText.replace(/\s+/g,' ').trim():"";
    return {nw:nw,want:want,line:m?m[0]:"",nb:nbTxt,has:nbTxt.indexOf(want)>=0};
  })()`);
  await page.shot("_dev/shots/home-nw.png").catch(() => { });
  ok("HOME 主界面个人财务入口显示净资产金额且与 netWorth 同口径", a.nw !== null && a.has, a);

  /* B. 点击按钮后弹提示：来源行写按钮名，成功绿条 */
  await page.eval(`(function(){
    var b=Array.from(document.querySelectorAll('button')).filter(function(x){return /个人财务/.test(x.textContent||'');})[0];
    G.queue.length=0;
    if(b)b.click();
    G.queue.length=0;
    enqueueTip("测试回执","这一步办成了。",true);
    return true;
  })()`);
  await sleep(300);
  const b = await page.eval(`(function(){
    var m=document.querySelector('.tip-modal');
    var src=m?m.querySelector('.tip-src'):null;
    var h=m?m.querySelector('.card-h'):null;
    return {has:!!m,src:src?src.textContent:"",border:h?h.style.borderLeftColor:"",txt:m?m.innerText:""};
  })()`);
  await page.shot("_dev/shots/tip-src.png").catch(() => { });
  ok("TIP 提示回执带来源行（记下刚点的按钮）和绿色状态条",
    b.has && b.src.indexOf("来源：") >= 0 && b.src.indexOf("个人财务") >= 0 && b.border.length > 0, b);

  /* C. 失败提示红条；显式 src 优先于按钮名 */
  await page.eval(`(function(){
    closeTip();G.queue.length=0;
    enqueueTip("受阻","这一步没办成。",false,"","政策·测试来源");
    return true;
  })()`);
  await sleep(250);
  const c = await page.eval(`(function(){
    var m=document.querySelector('.tip-modal');
    var h=m?m.querySelector('.card-h'):null;
    var src=m?m.querySelector('.tip-src'):null;
    return {src:src?src.textContent:"",border:h?h.style.borderLeftColor:"",okText:!!(m&&/受阻/.test(m.innerText))};
  })()`);
  ok("TIP 失败回执红条，显式来源优先显示", c.okText && c.src.indexOf("政策·测试来源") >= 0 && c.border.length > 0, c);

  /* D. 旧提示（无 src）不报错、不硬造来源 */
  await page.eval(`(function(){
    closeTip();G.queue.length=0;
    G.queue.push({tip:{title:"旧提示",msg:"旧档里的提示没有来源。",ok:true}});
    render();
    return true;
  })()`);
  await sleep(250);
  const d = await page.eval(`(function(){
    var m=document.querySelector('.tip-modal');
    return {has:!!m,src:!!(m&&m.querySelector('.tip-src')),border:m?m.querySelector('.card-h').style.borderLeftColor:""};
  })()`);
  ok("TIP 无来源旧提示照常弹且不硬造来源行", d.has && !d.src && d.border.length > 0, d);

  /* E. 提示卡与人物结果卡复用事件类目图：按内容配现场图（窄幅、带「办理回执」说明） */
  const e = await page.eval(`(function(){
    closeTip();G.queue.length=0;
    enqueueTip("汛情告急","上游来水猛涨，堤段出现渗漏。",false,"","应急·值守");
    render();
    var m=document.querySelector('.tip-modal');
    var fig=m?m.querySelector('.hxa-banner.hxa-tip'):null;
    var im=fig?fig.querySelector('.hxa-img'):null;
    var src1=im?im.getAttribute('src'):'';
    var cap=fig?(fig.querySelector('.hxa-cap')||{}).textContent:'';
    var id1='';try{id1=HX.assets.forEvent({title:"汛情告急",text:"上游来水猛涨，堤段出现渗漏。",kicker:"应急·值守"});}catch(err){}
    var hnd=fig?Math.round(fig.getBoundingClientRect().height):0;
    closeTip();G.queue.length=0;
    enqueueTip("招商签约","项目框架协议当场落笔。",true,"","招商");
    render();
    var m2=document.querySelector('.tip-modal');
    var im2=m2?m2.querySelector('.hxa-tip .hxa-img'):null;
    var src2=im2?im2.getAttribute('src'):'';
    var id2='';try{id2=HX.assets.forEvent({title:"招商签约",text:"项目框架协议当场落笔。",kicker:"招商"});}catch(err){}
    closeTip();G.queue.length=0;
    G.queue=[{personResult:{act:"汛情值守",name:"周海",ok:true,msg:"人到了堤上。"}}];
    render();
    var prFig=document.querySelector('.modal .hxa-banner.hxa-tip');
    var prHas=!!prFig;
    G.queue.length=0;render();
    return {has:!!fig,src1:src1,cap:cap,id1:id1,id2:id2,src2:src2,hnd:hnd,prHas:prHas};
  })()`);
  ok("TIP 提示卡复用事件类目图：按内容配现场图（窄幅、带「办理回执」说明），不同事配不同图",
    e.has && !!e.src1 && !!e.id1 && e.src1.indexOf(e.id1 + ".jpg") >= 0 && e.hnd > 60 && e.hnd < 150
    && !!e.id2 && e.id1 !== e.id2 && e.src2 !== e.src1 && e.cap.indexOf("办理回执") >= 0, e);
  await page.shot("_dev/shots/tip-banner.png").catch(() => { });
  ok("TIP 人物结果卡同样带类目图", e.prHas, { prHas: e.prHas });

  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  ok("no console/runtime errors", errs.length === 0, errs.slice(0, 3));
  const bad = out.filter((x) => x.startsWith("FAIL"));
  console.log(out.join("\n"));
  console.log(bad.length ? "SUMMARY FAIL " + bad.length + "/" + out.length : "SUMMARY " + out.length + "/" + out.length + " OK");
}
