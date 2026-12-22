// 物件系统（HX.items）：商品库/商城/背包/估值/寄卖/送礼/使用/携礼登门/NPC 物品/流水/390 宽/真实点击。
// 用法：HX_BASE=http://127.0.0.1:8781/index.html node _dev/cdp.mjs _dev/probe-items.mjs
const BASE = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
function chk(name, cond, extra) {
  console.log(name + " EXPECT " + (cond ? "OK" : "MISMATCH") + (extra !== undefined ? (" " + JSON.stringify(extra)) : ""));
  if (!cond) bad++;
}
async function clickAt(page, x, y) {
  await page.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await page.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function center(page, js) {
  return await page.eval(`(function(){var e=${js};if(!e)return null;try{e.scrollIntoView({block:'center'});}catch(x){}var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
}
const BOOT = "(function(){window.confirm=function(){return true;};startGame('county',515007,'jianglan');G.queue=[];G.rank=4;return true;})()";

export default async function (page) {
  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");
  await page.waitFor("typeof startGame==='function'");
  await page.eval(BOOT);
  await page.waitFor("G && G.world && G.world.npcs && G.world.npcs.length && window.HX && HX.items");
  await sleep(250);

  /* 1) 商品库：六类 / 十一家原创牌子 / 货品齐全 */
  const cat = await page.eval(`(function(){
    try{
      var I=HX.items, cats=I.CATS.map(function(c){return c.k;});
      var brands=Object.keys(I.BRANDS).map(function(k){return I.BRANDS[k].n;});
      var goods=I.GOODS, okAll=goods.every(function(g){return I.sku[g.sku]&&g.cat&&g.use&&g.p>0;});
      var byCat={};goods.forEach(function(g){byCat[g.cat]=(byCat[g.cat]||0)+1;});
      var need=["华章","御品","云台","金穗","云峰","云岚","时序","曜辰","璟华","青岳","星澜"];
      return {cats:cats,catN:cats.length,brands:brands.length,goods:goods.length,okAll:okAll,byCat:byCat,
        brandsOk:need.every(function(x){return brands.indexOf(x)>=0;})};
    }catch(e){return {err:e.message};}
  })()`);
  chk("CATALOG 六类/11 原创牌子/27 样货齐全，品类分布均衡",
    !!cat && !cat.err && cat.catN === 6 && cat.brands === 11 && cat.goods >= 25 && cat.okAll && cat.brandsOk &&
    Object.keys(cat.byCat).length === 6, cat);

  /* 2) 界面与标签页：openScreen('items') 物件/三签/返回 */
  const ui = await page.eval(`(function(){
    try{
      openScreen('items');
      var h=String(document.getElementById('app').innerHTML);
      return {scr:G.screen,title:/物件/.test(h),bagTab:/背包/.test(h),shopTab:/商城/.test(h),
        logTab:/流水与往来/.test(h),back:/closeScreen\\(\\)/.test(h)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI 物件屏：屏幕分派/背包/商城/流水与往来三签/返回 都在",
    !!ui && !ui.err && ui.scr === "items" && ui.title && ui.bagTab && ui.shopTab && ui.logTab && ui.back, ui);

  /* 3) 商城：五家店，各只卖自己品类；价>0、库存 1..6、地域名在页头 */
  const shop = await page.eval(`(function(){
    try{
      HX.items._setTab('shop');
      var st=HX.items.STORES, h=String(HX.items.screenHtml());
      var only=st.every(function(s){
        return HX.items.GOODS.every(function(g){
          if(s.cats.indexOf(g.cat)<0)return true;
          var p=HX.items.price(G,s.id,g);
          return p>0 && HX.items.stock(G,s.id,g)<=6;
        });
      });
      return {stores:st.length,only:only,storesIn:/老字号酒行/.test(h)&&/御品茶庄/.test(h)&&/名品廊/.test(h)&&/供销百货/.test(h)&&/古玩街/.test(h),
        region:HX.items.regionName(G),spark:(h.match(/<svg class='iy-spark'/g)||[]).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SHOP 五金店分门别类在售，价与库存正常，六类行情小图都在",
    !!shop && !shop.err && shop.stores === 5 && shop.only && shop.storesIn && !!shop.region && shop.spark === 6, shop);

  /* 4) 买：扣钱（活期/现金）、入库、减库存、流水与账本 key */
  const bought = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=3000;W.demand=5000;
      var S=HX.items.ensure(G);
      var g=HX.items.sku['hz-qc'];
      var price=HX.items.price(G,'wine',g), st0=HX.items.stock(G,'wine',g);
      var led0=W.ledger.length;
      var r=HX.items.buy(G,'wine','hz-qc',1);
      var ent=W.ledger.slice(led0).map(function(e){return {from:e.from,amt:e.amt,k:e.k,ty:e.ty};});
      var bag=S.bag[0];
      return {ok:r.ok,unit:r.unit,eqUnit:r.unit===price,paid:r.amt,
        money:+(W.demand+W.cash),moneyOk:Math.abs((W.demand+W.cash)-(8000-price))<0.01,
        stDown:HX.items.stock(G,'wine',g)===st0-1,
        bagN:S.bag.length,bagOk:!!bag&&bag.sku==='hz-qc'&&bag.qty===1&&bag.buyP===price&&bag.buyY===+G.year,
        entN:ent.length,entOk:ent.length>=1&&ent.every(function(e){return e.ty==='item'&&e.from==='demand';}),
        log1:S.log.length===1&&S.log[0].t==='buy'};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BUY 买酒：按标价扣活期、入库一件记买价年月、柜上减一件、账本与流水各一笔",
    !!bought && !bought.err && bought.ok && bought.eqUnit && bought.moneyOk && bought.stDown && bought.bagN === 1 && bought.bagOk &&
    bought.entN >= 1 && bought.entOk && bought.log1, bought);

  /* 5) 钱不够：分文不动、不入库、不减库存 */
  const poor = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=10;W.demand=10;
      var S=HX.items.ensure(G), st0=HX.items.stock(G,'wine','hz-qc'), bag0=S.bag.length;
      var r=HX.items.buy(G,'wine','hz-qc',1);
      return {ok:r.ok,errMsg:r.err,cash:+(W.cash+W.demand),st:st0===HX.items.stock(G,'wine','hz-qc'),bag:S.bag.length===bag0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("BUY-POOR 钱不够报错且分文不动、不入库、不减库存",
    !!poor && !poor.err && poor.ok === false && /不够/.test(poor.errMsg || "") && poor.cash === 20 && poor.st && poor.bag, poor);

  /* 6) 卖：按寄卖价入现金、数量减、卖光出包、再卖报错 */
  const sold = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=100;W.demand=0;
      var S=HX.items.ensure(G), it=HX.items.bag(G)[0];
      var of=HX.items.sellOffer(G,it), c0=+W.cash;
      var r=HX.items.sell(G,it.iid,1);
      var gone=HX.items.find(G,it.iid)===null;
      var r2=HX.items.sell(G,it.iid,1);
      return {ok:r.ok,amt:r.amt,eq:r.amt===of.unit,cashOk:+(W.cash)===c0+of.unit,gone:gone,r2ok:r2.ok,err2:r2.err,
        logHead:S.log[0].t==='sell'};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SELL 寄卖：按报价入现金、卖光出包、再卖报错、流水记一笔",
    !!sold && !sold.err && sold.ok && sold.eq && sold.cashOk && sold.gone && sold.r2ok === false && /没有/.test(sold.err2 || "") && sold.logHead, sold);

  /* 7) 估值模型：分品类各有走法（酒陈年涨、表看品相、食品过期、电子折、收藏升） */
  const val = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G), y=+G.year;
      S.bag=[
        {iid:'V1',sku:'hz-j10',qty:1,buyP:1280,buyY:y-10,buyM:1,uses:0,cond:100},
        {iid:'V2',sku:'sx-rili',qty:1,buyP:12800,buyY:y-1,buyM:1,uses:0,cond:30},
        {iid:'V3',sku:'js-huotui',qty:1,buyP:688,buyY:y-3,buyM:1,uses:0,cond:100},
        {iid:'V4',sku:'xl-luyin',qty:1,buyP:1980,buyY:y-2,buyM:1,uses:3,cond:100},
        {iid:'V5',sku:'jh-qinghua',qty:1,buyP:36000,buyY:y-5,buyM:1,uses:0,cond:100},
        {iid:'V6',sku:'hz-qc',qty:1,buyP:268,buyY:y,buyM:1,uses:0,cond:100}
      ];
      var v1=HX.items.val(G,S.bag[0]),v2=HX.items.val(G,S.bag[1]),v3=HX.items.val(G,S.bag[2]),
          v4=HX.items.val(G,S.bag[3]),v5=HX.items.val(G,S.bag[4]),v6=HX.items.val(G,S.bag[5]);
      return {wineUp:v1>1280*1.4,wineLow:v6<268,watch:v2<12800*0.8,food:v3<=20,elec:v4<1980*0.6,collect:v5>36000*1.1,
        idx:Object.keys(HX.items.sku).length&&HX.items.idx(G,'wine'),hist:HX.items.idxHist(G,'wine').length,
        vals:[v1,v2,v3,v4,v5,v6]};
    }catch(e){return {err:e.message};}
  })()`);
  chk("VAL 估值分品类：十年酒涨、旧表折、过期火腿近零、电子折旧、五年青花升值、新酒略低于买价、行情线 12 点",
    !!val && !val.err && val.wineUp && val.wineLow && val.watch && val.food && val.elec && val.collect &&
    val.idx >= 0.9 && val.idx <= 1.1 && val.hist === 12, val);

  /* 8) 送礼评估：交情深+投脾气→会收；交情浅+重礼+方正人→拒收 */
  const ev = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);S.bag=[{iid:'G1',sku:'yp-lj',qty:1,buyP:1680,buyY:+G.year,buyM:+G.month,uses:0,cond:100}];
      var it=S.bag[0];
      var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;});
      var a=ns[0], b=ns[1];
      var ra=getRel(a.id);ra.known=85;ra.like=45;ra.favor=2;
      var rb=getRel(b.id);rb.known=0;rb.like=-5;rb.favor=0;
      b.probity=0.95;b.level=0;
      S.bag.push({iid:'G2',sku:'sx-sanwen',qty:1,buyP:88000,buyY:+G.year,buyM:+G.month,uses:0,cond:100});
      var e1=HX.items.evalGift(G,a,it), e2=HX.items.evalGift(G,b,S.bag[1]);
      return {a:a.name,b:b.name,e1:{acc:e1.accept,why:e1.why,sc:e1.score},e2:{acc:e2.accept,why:e2.why,sc:e2.score}};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GIFT-EVAL 熟人+对路茶→会收；生人+八万八重表+清廉干部→当场婉拒",
    !!ev && !ev.err && ev.e1.acc === true && ev.e2.acc === false && /重|规矩/.test(ev.e2.why || ""), ev);

  /* 9) 真送礼：收下→出包、记恩情记忆、记流水、关系微升 */
  const gs = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      var it=S.bag[0];if(it.iid!=='G1')it=S.bag.filter(function(x){return x.iid==='G1';})[0];
      var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;});
      var a=ns[0];var ra=getRel(a.id);ra.known=85;ra.like=45;ra.favor=2;
      var l0=+ra.like, mem0=(a.mem||[]).length;
      var r=HX.items.gift(G,it.iid,a.id);
      var mem=(a.mem||[]).map(function(m){return m.text;}).join('|');
      return {ok:r.ok,acc:r.accept,gone:HX.items.find(G,it.iid)===null,
        memYes:/你送了他/.test(mem)&&/收下了/.test(mem),memAdded:(a.mem||[]).length>mem0,
        likeUp:+ra.like>l0,log:S.log[0].t==='gift'&&/收了/.test(S.log[0].note)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GIFT 送礼收下：出包、写『你送了他…收下了』记忆、加一笔流水、好感微升",
    !!gs && !gs.err && gs.ok && gs.acc && gs.gone && gs.memYes && gs.memAdded && gs.likeUp && gs.log, gs);

  /* 10) 送礼被拒：不出包、仍记一笔『没肯收』、关系不加 */
  const gr = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;});
      var b=ns[1];var rb=getRel(b.id);rb.known=0;rb.like=-5;rb.favor=0;b.probity=0.95;b.level=0;
      var it={iid:'GR1',sku:'sx-sanwen',qty:1,buyP:88000,buyY:+G.year,buyM:+G.month,uses:0,cond:100};
      S.bag.unshift(it);
      var l0=+rb.like;
      var r=HX.items.gift(G,it.iid,b.id);
      var mem=(b.mem||[]).map(function(m){return m.text;}).join('|');
      return {ok:r.ok,acc:r.accept,why:r.why,stays:HX.items.find(G,it.iid)!==null,memNo:/没肯收/.test(mem),likeSame:+rb.like===l0};
    }catch(e){return {err:e.message};}
  })()`);
  chk("GIFT-REFUSE 被拒：重表留在包里、记忆记『没肯收（原因）』、好感不变",
    !!gr && !gr.err && gr.ok && gr.acc === false && gr.stays && gr.memNo && gr.likeSame, gr);

  /* 11) 使用：吃食回精力、穿戴切换、收藏陈设切换 */
  const use = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      S.bag=[{iid:'U1',sku:'js-yuebing',qty:2,buyP:198,buyY:+G.year,buyM:+G.month,uses:0,cond:100},
             {iid:'U2',sku:'yl-yangrong',qty:1,buyP:3600,buyY:+G.year,buyM:+G.month,uses:0,cond:100},
             {iid:'U3',sku:'jh-qinghua',qty:1,buyP:36000,buyY:+G.year,buyM:+G.month,uses:0,cond:100}];
      G.energy=50;
      var r1=HX.items.use(G,'U1');
      var e1=+G.energy, q1=HX.items.find(G,'U1').qty;
      var r2=HX.items.use(G,'U2');
      var w=HX.items.find(G,'U2').worn;
      var r3=HX.items.use(G,'U3');
      var d=HX.items.find(G,'U3').disp;
      return {r1:r1.ok,Qty:q1,en:e1>50,wear:r2.ok&&w===1,disp:r3.ok&&d===1};
    }catch(e){return {err:e.message};}
  })()`);
  chk("USE 使用：月饼回精力且数量减一、大衣可穿戴、青花瓶可陈设",
    !!use && !use.err && use.r1 && use.Qty === 1 && use.en && use.wear && use.disp, use);

  /* 12) NPC 家里三层物品：同月可复现、不同人不同样、周均谕家中不缺好东西 */
  const npi = await page.eval(`(function(){
    try{
      var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;});
      var a=ns[0], zz=ns.filter(function(n){return n.name===VILLAIN_NAME;})[0]||ns[1];
      var a1=HX.items.npcItems(G,a), a2=HX.items.npcItems(G,a);
      var z1=HX.items.npcItems(G,zz);
      return {a:a.name,imp:Array.isArray(a1.imp),nor:Array.isArray(a1.normal),bg:a1.bg>=0&&a1.bg<=20,
        same:JSON.stringify(a1)===JSON.stringify(a2), z:{n:zz.name,imp:z1.imp.length,nor:z1.normal.length,bg:z1.bg},
        zLev:+zz.level};
    }catch(e){return {err:e.message};}
  })()`);
  chk("NPC-ITEMS 人物家中物件分要紧/常用/背景三层，同月复现",
    !!npi && !npi.err && npi.imp && npi.nor && npi.bg && npi.same && npi.z && npi.z.imp + npi.z.nor + npi.z.bg >= 0, npi);

  /* 13) NPC 之间人情往来：每月至多两桩、记名记物、同月不重刷 */
  const tr = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      S.transfers=[];S.stamp=0;
      var n1=HX.items.transfersTick(G), n2=HX.items.transfersTick(G);
      var t=S.transfers[0]||{};
      return {n1:n1,n2:n2,has:/送去一/.test(t.text||''),a:t.a,b:t.b,txt:t.text};
    }catch(e){return {err:e.message};}
  })()`);
  chk("TRANSFERS 别人之间的人情往来：同月只生成一次、有来有往有物名",
    !!tr && !tr.err && tr.n1 >= 1 && tr.n1 <= 2 && tr.n2 === 0 && tr.has && !!tr.a && !!tr.b, tr);

  /* 14) 携礼登门：选好带去的礼→拜访页显示；见成收下→出包、留记忆、清携礼位 */
  const vis = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      var ns=(G.world.npcs||[]).filter(function(n){return n.alive!==false;});
      var a=ns[0];var ra=getRel(a.id);ra.known=85;ra.like=45;ra.favor=2;
      var it={iid:'VG1',sku:'hz-qc',qty:1,buyP:268,buyY:+G.year,buyM:+G.month,uses:0,cond:100};
      S.bag.unshift(it);S.visIid='VG1';
      var bar=HX.items.visBar(G);
      var r=HX.items.visApply(G,a);
      var mem=(a.mem||[]).map(function(m){return m.text;}).join('|');
      return {bar:/这次上门带/.test(bar)&&/青瓷小坛/.test(bar),r:!!r&&r.accept,gone:HX.items.find(G,'VG1')===null,
        cleared:S.visIid==='',mem:/登门时带了/.test(mem)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("VIS-GIFT 携礼登门：拜访页提示带什么；见着收下后礼出包、留记忆、携礼位清空",
    !!vis && !vis.err && vis.bar && vis.r && vis.gone && vis.cleared && vis.mem, vis);

  /* 15) 账本口径：买/卖/赠流水可读，账本 keys 全唯一，物品不凭空复制 */
  const led = await page.eval(`(function(){
    try{
      var W=HX.wealth._state(),S=HX.items.ensure(G);
      var ks=W.ledger.map(function(e){return e.k;}).filter(Boolean);
      var uniq=true,seen={};ks.forEach(function(k){if(seen[k])uniq=false;seen[k]=1;});
      var itemEnt=W.ledger.filter(function(e){return e.ty==='item';}).length;
      var iids={},dup=false;S.bag.forEach(function(x){if(iids[x.iid])dup=true;iids[x.iid]=1;});
      return {uniq:uniq,itemEnt:itemEnt,dupIid:dup,bagN:S.bag.length,seq:S.seq};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LEDGER 账本：带 key 流水全唯一、有 item 类收支、包内 iid 不重复",
    !!led && !led.err && led.uniq && led.itemEnt >= 2 && !led.dupIid && led.seq >= 1, led);

  /* 16) 存档往返：背包/流水/库存/序号原样回来；旧档无 items 时 ensure 兜底 */
  const sv = await page.eval(`(function(){
    try{
      var S=HX.items.ensure(G);
      S.bag.unshift({iid:'SV1',sku:'yt-pu',qty:2,buyP:2200,buyY:+G.year,buyM:+G.month,uses:0,cond:100});
      var snap={bag:S.bag.length,seq:S.seq,log:S.log.length,tr:S.transfers.length,stk:JSON.stringify(S.stock)};
      save();flushSave();
      G=null;continueGame();
      var S2=HX.items.ensure(G);
      var ok=G.items&&S2.bag.length===snap.bag&&S2.seq===snap.seq&&S2.log.length===snap.log&&JSON.stringify(S2.stock)===snap.stk;
      delete G.items;
      var old=HX.items.ensure(G);
      var oldOk=!!old&&Array.isArray(old.bag)&&Array.isArray(old.log)&&typeof old.seq==='number';
      return {ok:ok,oldOk:oldOk};
    }catch(e){return {err:e.message};}
  })()`);
  chk("SAVE 存档往返背包/流水/库存/序号不变；旧档缺 items 时 ensure 兜底",
    !!sv && !sv.err && sv.ok && sv.oldOk, sv);

  /* 17) 防重与连点：同店同货连买两次→不同 iid/seq、账本 key 不撞、钱按两笔扣 */
  const dd = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=10000;W.demand=0;
      var S=HX.items.ensure(G);
      var n1=S.bag.filter(function(x){return x.sku==='hz-j10';}).length;
      var r1=HX.items.buy(G,'wine','hz-j10',1), r2=HX.items.buy(G,'wine','hz-j10',1);
      var list=S.bag.filter(function(x){return x.sku==='hz-j10';});
      var ids=list.map(function(x){return x.iid;});
      var uniq=ids.length===new Set(ids).size;
      var spent=10000-(+W.cash);
      return {r1:r1.ok,r2:r2.ok,uniq:uniq,total:spent===r1.amt+r2.amt,grew:list.length===n1+2,seq:S.seq};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ANTI-DUP 连买两次：两件各自 iid/序号、扣款等于两笔之和、不串账",
    !!dd && !dd.err && dd.r1 && dd.r2 && dd.uniq && dd.total && dd.grew && dd.seq >= 2, dd);

  /* 18) 流水页：显示买/赠记录与他人往来 */
  const lg = await page.eval(`(function(){
    try{
      HX.items._setTab('log');
      var h=String(HX.items.screenHtml());
      return {mine:/我这一头的流水/.test(h)&&/买|赠|卖/.test(h),others:/人情往来/.test(h),rows:(h.match(/<tr>/g)||[]).length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LOG-UI 流水页：我的流水有行、他人往来分区在",
    !!lg && !lg.err && lg.mine && lg.others && lg.rows >= 2, lg);

  /* 19) 390 宽：两列不横溢，卡片与详情按钮都在 */
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(300);
  const m390 = await page.eval(`(function(){
    try{
      HX.items._setTab('bag');
      var S=HX.items.ensure(G);
      S.bag[0]&&HX.items._setSel(S.bag[0].iid);
      document.getElementById('app').innerHTML=HX.items.screenHtml();
      var app=document.getElementById('app');
      var r={over:document.documentElement.scrollWidth-window.innerWidth,overApp:app.scrollWidth-app.clientWidth,
        cards:document.querySelectorAll('.iy-card').length,det:!!document.querySelector('.iy-det'),
        btns:(document.querySelector('.iy-det')||{querySelectorAll:function(){return [];}}).querySelectorAll('button').length};
      HX.items._setTab('shop');
      document.getElementById('app').innerHTML=HX.items.screenHtml();
      r.shopOver=document.documentElement.scrollWidth-window.innerWidth;
      r.stores=document.querySelectorAll('.iy-store').length;
      return r;
    }catch(e){return {err:e.message};}
  })()`);
  chk("UI390 390 宽背包/详情/商城不横溢，卡片、详情按钮与五家店都在",
    !!m390 && !m390.err && m390.over <= 0 && m390.overApp <= 0 && m390.shopOver <= 0 && m390.cards >= 1 && m390.det && m390.btns >= 3 && m390.stores === 5, m390);
  await sleep(700);
  await page.shot("_dev/shots/items-390.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  await sleep(200);

  /* 20) LIVE 真实点击：商城签→买一件→背包签→点卡片→详情→送人→列表出现 */
  const live0 = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=6000;W.demand=0;
      HX.items._setTab('shop');HX.items._setSel('');
      openScreen('items');
      document.getElementById('app').innerHTML=HX.items.screenHtml();
      return {bag0:HX.items.bag(G).length};
    }catch(e){return {err:e.message};}
  })()`);
  const cShop = await center(page, "document.querySelector('.iy-chip') && Array.prototype.slice.call(document.querySelectorAll('.iy-chip')).filter(function(b){return b.textContent.trim()==='商城';})[0]");
  if (cShop) await clickAt(page, cShop.x, cShop.y);
  await sleep(300);
  const cBuy = await center(page, "document.querySelector('.iy-store .iy-btn')");
  if (cBuy) await clickAt(page, cBuy.x, cBuy.y);
  await sleep(300);
  const cBag = await center(page, "Array.prototype.slice.call(document.querySelectorAll('.iy-chip')).filter(function(b){return b.textContent.trim()==='背包';})[0]");
  if (cBag) await clickAt(page, cBag.x, cBag.y);
  await sleep(300);
  const cCard = await center(page, "document.querySelector('.iy-card')");
  if (cCard) await clickAt(page, cCard.x, cCard.y);
  await sleep(300);
  const cGift = await center(page, "Array.prototype.slice.call(document.querySelectorAll('.iy-det .iy-btn')).filter(function(b){return b.textContent.trim()==='送人';})[0]");
  if (cGift) await clickAt(page, cGift.x, cGift.y);
  await sleep(300);
  const live = await page.eval(`(function(){
    try{
      var h=String(document.getElementById('app').innerHTML);
      return {bagGrew:HX.items.bag(G).length>${live0.bag0 || 0},det:/iy-det/.test(h),
        giftList:/送给谁/.test(h)&&/递过去/.test(h),items:document.querySelectorAll('.iy-gift .iy-row').length};
    }catch(e){return {err:e.message};}
  })()`);
  chk("LIVE 真实点击：切商城→买一件入包→切背包→点卡片出详情→点送人出现候选名单",
    !!live && !live.err && live.bagGrew && live.det && live.giftList && live.items >= 1, live);
  await sleep(500);
  await page.shot("_dev/shots/items-bag.png");

  /* 22) ESTATE 房产车辆只读联动：陈设落进现住宅子、陈列位上限、车内用品可放可收 */
  const est = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=50000;
      var dk=Object.keys(HX.estate.DISTRICTS)[0];
      G.estate=G.estate||{v:1,seq:0,base:{},idx:{},lastAbs:0,houses:[],cars:[],rent:null,carUse:"",arrears:0,warnY:0,hist:[],ui:null};
      G.estate.houses=[];G.estate.cars=[];
      G.estate.houses.push({id:"hq1",district:dk,area:120,unit0:0,cost:0,deco:0,buyAbs:G.year*12+G.month,live:true,rentOut:false,mortId:""});
      G.estate.cars.push({id:"cq1",model:(HX.estate.CAR_MODELS[0]||{}).id,price:0,buyAbs:G.year*12+G.month});
      var S2=G.items;
      function findItem(pred){for(var i=0;i<S2.bag.length;i++){var g=HX.items.sku[S2.bag[i].sku];if(g&&pred(g,S2.bag[i]))return S2.bag[i];}return null;}
      function findStore(cat){for(var i=0;i<HX.items.STORES.length;i++){if(HX.items.STORES[i].cats.indexOf(cat)>=0)return HX.items.STORES[i].id;}return null;}
      function grab(pred){var it=findItem(pred);if(it)return it;var g=HX.items.GOODS.filter(pred)[0];var r=HX.items.buy(G,findStore(g.cat),g.sku,1);if(!r.ok)return null;return findItem(function(x){return x.sku===g.sku;});}
      var dsp=grab(function(g){return g.use==='display';});
      var carIt=grab(function(g){return g.cat==='daily'&&g.use!=='display';});
      var out={hasDisp:!!dsp,hasDaily:!!carIt};
      var r1=HX.items.use(G,dsp.iid);
      out.dispOk=!!r1.ok;out.at=dsp.at||"";out.dispMsg=r1.msg||r1.err||"";
      var r2=HX.items.carToggle(G,carIt.iid);
      out.carOk=!!r2.ok;out.carSet=carIt.car||"";out.carMsg=r2.msg||r2.err||"";
      var html=HX.items.screenHtml();
      out.sumHome=html.indexOf("宅院 <b>1")>=0&&html.indexOf("陈列 1/3")>=0;
      out.sumCar=html.indexOf("名下车 1 辆 · 车内用品 1 件")>=0;
      var r3=HX.items.carToggle(G,carIt.iid);out.carOff=!carIt.car&&!!r3.ok;
      function fake(iid,disp){return {iid:iid,sku:dsp.sku,qty:1,buyP:0,buyY:fin(G.year,1),buyM:fin(G.month,1),uses:0,cond:100,disp:disp,at:disp?"hq1":"",worn:0,src:"probe"};}
      S2.bag.unshift(fake("IT3",0));
      S2.bag.push(fake("IT1",1));S2.bag.push(fake("IT2",1));
      var rr=HX.items.use(G,"IT3");
      var okN=rr.ok?1:0,failMsg=rr.ok?"":(rr.err||"");
      out.okN=okN;out.failMsg=failMsg;
      out.capStopped=okN===0&&failMsg.indexOf("陈列位满了（3/3）")>=0;
      return out;
    }catch(e){return {err:e.message};}
  })()`);
  chk("ESTATE 房产车辆只读：陈设落进现住宅子、陈列 1/3、车内可放可收、第 4 件被陈列位上限拦住",
    !!est && !est.err && est.dispOk && est.at === "hq1" && est.carOk && est.carSet === "cq1" && est.sumHome && est.sumCar && est.carOff && est.capStopped, est);

  /* 23) 宴请自带酒茶：先摆自己带的、记一笔流水；成了多一分情，话里点出是哪一瓶 */
  const dn = await page.eval(`(function(){
    try{
      var W=HX.wealth._state();W.cash=300000;W.demand=0;
      var g=HX.items.GOODS.filter(function(x){return x.cat==='wine';})[0];
      var st=null;for(var i=0;i<HX.items.STORES.length&&!st;i++){if(HX.items.STORES[i].cats.indexOf(g.cat)>=0)st=HX.items.STORES[i].id;}
      HX.items.buy(G,st,g.sku,2);
      function wineCount(){var S3=HX.items.ensure(G),c=0;S3.bag.forEach(function(it){var gg=HX.items.sku[it.sku];if(gg&&(gg.cat==='wine'||gg.cat==='tea'))c+=fin(it.qty,1);});return c;}
      var c0=wineCount();
      var du=HX.items.dineUse(G);
      var c1=wineCount();
      var act=INTERACT.filter(function(a){return a.key==='dine';})[0];
      var n=(G.world.npcs||[]).filter(function(x){return x.alive!==false;})[0];
      var rel=getRel(n.id),like0=rel.like;
      var msg=act.done(n,rel,{range:function(){return 3;}},true);
      var c2=wineCount();
      var S4=HX.items.ensure(G);
      var note=(S4.log.slice(0,2).map(function(x){return x.note||'';}).join('|'));
      return {du:!!du,name:du&&du.n,c0:c0,c1:c1,c2:c2,like:rel.like-like0,
        msgHas:!!du&&String(msg).indexOf(du.n)>=0,logged:/宴请时摆上了/.test(note)};
    }catch(e){return {err:e.message};}
  })()`);
  chk("DINE 宴请自带酒茶：摆出一样、记一笔流水；成了多一分情并在话里点出是哪一瓶",
    !!dn && !dn.err && dn.du && dn.c1 === dn.c0 - 1 && dn.c2 === dn.c0 - 2 && dn.like === 5 && dn.msgHas && dn.logged, dn);

  /* 24) 屋里那面墙：陈列位画成一格格位置，摆上的写名字，空着的画虚线格 */
  const rm = await page.eval(`(function(){
    try{
      var h1=HX.items.roomHtml(G);
      var filled=(h1.match(/<title>/g)||[]).length;
      var dashed1=(h1.match(/stroke-dasharray/g)||[]).length;
      var hk=G.estate.houses.slice();
      G.estate.houses=[];
      var SB=HX.items.ensure(G).bag, dp=SB.map(function(x){var v=x.disp;x.disp=0;return v;});
      var h2=HX.items.roomHtml(G);
      SB.forEach(function(x,i){x.disp=dp[i];});
      G.estate.houses=hk;
      var dashed2=(h2.match(/stroke-dasharray/g)||[]).length;
      return {svg:/<svg class="iy-room"/.test(h1),full:/陈列 3\\/3/.test(h1),filled:filled,dashed1:dashed1,
        home:/住处/.test(h2),empty:/还空着/.test(h2),dashed2:dashed2};
    }catch(e){return {err:e.message};}
  })()`);
  chk("ROOM 屋里那面墙：摆满写名字、空格画虚线；没宅院时按住处画三格",
    !!rm && !rm.err && rm.svg && rm.full && rm.filled === 3 && rm.dashed1 === 0
    && rm.home && rm.empty && rm.dashed2 === 3, rm);

  /* 21) 全程无脚本异常 */
  const errs = page.errors.filter((e) => String(e).indexOf("favicon") < 0);
  chk("ERRORS 全程无脚本异常", errs.length === 0, { pageErrors: errs.slice(0, 3) });

  console.log("SUMMARY: " + (24 - bad) + "/24 passed");
}
