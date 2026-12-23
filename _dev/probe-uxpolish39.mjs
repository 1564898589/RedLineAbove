// 体验打磨第三十九批：各模块页签切换后回到新页签顶部（历史档案/全球经济/列国/国家详情/人物卡/音乐室/新闻/世界档案/政策历届）
const base = process.env.HX_BASE || "http://127.0.0.1:8780/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function (page) {
  let passed = 0, failed = 0;
  function chk(ok, name, info) {
    if (ok) { passed++; return; }
    failed++;
    console.log("FAIL " + name + " " + JSON.stringify(info).slice(0, 900));
  }
  await page.goto(base);
  await page.eval("localStorage.clear()");
  await page.goto(base);
  await page.waitFor("document.querySelector('.start')");
  await page.eval("(function(){window.confirm=function(){return true;};startGame('county',12345,'jianglan');G.queue=[];return true;})()");
  await page.waitFor("G && G.world && window.HX && HX.intl");

  for (const [w, h, tag] of [[1280, 900, "桌面"], [390, 844, "窄屏"]]) {
    await page.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await sleep(120);
    const R = await page.eval(`(async function(){
      var wait=function(ms){return new Promise(function(r){setTimeout(r,ms);});};
      function scr(){ return document.querySelector('.screen'); }
      var out={};
      var measure=async function(label, open, tabSel, idx){
        try{ try{closeScreen();}catch(e){} open(); await wait(380);
          var s=scr(); if(!s){ out[label]={err:'no screen'}; return; }
          var max=s.scrollHeight-s.clientHeight;
          s.scrollTop=Math.min(500,max); await wait(60);
          var before=Math.round(s.scrollTop);
          var tabs=s.querySelectorAll(tabSel), b=tabs[idx];
          if(!b){ out[label]={err:'no tab',n:tabs.length,before:before}; return; }
          var txt=(b.textContent||'').trim();
          b.click(); await wait(180);
          var s2=scr(), act=document.querySelector(tabSel+'.on');
          out[label]={before:before,after:s2?Math.round(s2.scrollTop):-1,max:max,n:tabs.length,
            txt:txt,active:act?(act.textContent||'').trim():''};
        }catch(e){ out[label]={err:String(e)}; }
      };
      await measure('history', function(){ openScreen('history'); }, '.hs-tab', 1);
      await measure('globe', function(){ openScreen('globe'); }, '.gl-tab', 2);
      await measure('intl', function(){ openScreen('intl'); }, '.itl-tab', 1);
      await measure('music', function(){ openScreen('music'); }, '.mus-tab', 1);
      await measure('news', function(){ openScreen('news'); }, '.nws-tab', 2);
      await measure('worldarc', function(){ openScreen('worldarc'); }, '.wa-tab', 1);
      try{
        closeScreen(); openScreen('intl'); await wait(140);
        try{ HX.intl.clearSel(); await wait(100); }catch(e){}
        var cid=HX.intl.COUNTRIES[0].id;
        HX.intl.select(cid); await wait(180);
        var s=scr(), el=document.getElementById('itl-detail');
        var head=s?s.querySelector('.screen-top'):null;
        var hh=head?Math.round(head.getBoundingClientRect().height):0;
        if(s) s.scrollTop=Math.min(700, Math.max(0, s.scrollHeight-s.clientHeight));
        await wait(60);
        var before=s?Math.round(s.scrollTop):0;
        var tabs=document.querySelectorAll('.itl-dtab'), b=tabs[1];
        if(b){ b.click(); await wait(180); }
        var s2=scr(), el2=document.getElementById('itl-detail');
        var gap=el2&&s2?Math.round(el2.getBoundingClientRect().top-s2.getBoundingClientRect().top):999;
        var act=document.querySelector('.itl-dtab.on');
        out.intlDetail={before:before,after:s2?Math.round(s2.scrollTop):-1,gap:gap,hh:hh,
          active:act?(act.textContent||'').trim():'',n:tabs.length,hasDetail:!!el};
      }catch(e){ out.intlDetail={err:String(e)}; }
      try{
        try{closePerson();}catch(e){}
        try{closeScreen();}catch(e){}
        var n=G.world.npcs[0];
        openPerson(n.id); await wait(180);
        var m=document.querySelector('.person-modal.dz');
        var max=m?m.scrollHeight-m.clientHeight:0;
        if(m){ m.scrollTop=Math.min(500,max); await wait(60); }
        var before=m?Math.round(m.scrollTop):-1;
        var tb=document.querySelector('.dz-tab[data-dz-tab="life"]');
        if(tb){ tb.click(); await wait(140); }
        var m2=document.querySelector('.person-modal.dz'), p1=document.querySelector('.dz-panel.on');
        var after1=m2?Math.round(m2.scrollTop):-1;
        if(m2){ m2.scrollTop=Math.min(500,Math.max(0,m2.scrollHeight-m2.clientHeight)); await wait(60); }
        var tb2=document.querySelector('.dz-tab[data-dz-tab="mem"]');
        if(tb2){ tb2.click(); await wait(140); }
        var m3=document.querySelector('.person-modal.dz'), p2=document.querySelector('.dz-panel.on');
        out.dossier={before:before,after1:after1,panel1:p1?p1.getAttribute('data-dz-panel'):'',
          after2:m3?Math.round(m3.scrollTop):-1,panel2:p2?p2.getAttribute('data-dz-panel'):'',max:max};
        try{closePerson();}catch(e){}
      }catch(e){ out.dossier={err:String(e)}; }
      try{
        closeScreen(); openScreen('policy'); await wait(160);
        var s=scr();
        if(s) s.scrollTop=Math.min(500, Math.max(0, s.scrollHeight-s.clientHeight));
        await wait(60);
        var before=s?Math.round(s.scrollTop):0;
        var b=document.querySelector('button[onclick*="uiPickTerm"]');
        if(b){ b.click(); await wait(180); }
        var s2=scr();
        out.policy={before:before,after:s2?Math.round(s2.scrollTop):-1,n:document.querySelectorAll('button[onclick*="uiPickTerm"]').length};
      }catch(e){ out.policy={err:String(e)}; }
      return out;
    })()`);

    chk(!R.history.err && R.history.before > 0 && R.history.after === 0 && /年度全貌/.test(R.history.active),
      tag + "历史档案切换年度全貌页签回到顶部", R.history);
    chk(!R.globe.err && R.globe.before > 0 && R.globe.after === 0 && /全球个股/.test(R.globe.active),
      tag + "全球经济切换全球个股页签回到顶部", R.globe);
    chk(!R.intl.err && R.intl.before > 0 && R.intl.after === 0 && /列国/.test(R.intl.active),
      tag + "国际世界切换列国页签回到顶部", R.intl);
    chk(!R.music.err && R.music.before > 0 && R.music.after === 0 && /主题曲/.test(R.music.active),
      tag + "音乐鉴赏室切主题曲页签回到顶部", R.music);
    chk(!R.news.err && R.news.after === 0 && !!R.news.active,
      tag + "新闻中心切换页签回到顶部", R.news);
    chk(!R.worldarc.err && R.worldarc.after === 0 && !!R.worldarc.active,
      tag + "世界档案切换页签回到顶部", R.worldarc);
    chk(!R.intlDetail.err && R.intlDetail.hasDetail && R.intlDetail.before > 0 && R.intlDetail.n >= 5
      && R.intlDetail.after > 0 && R.intlDetail.gap >= R.intlDetail.hh + 4 && R.intlDetail.gap <= R.intlDetail.hh + 18
      && /经贸/.test(R.intlDetail.active),
      tag + "国家详情切换经贸页签定位到详情顶部（避开吸顶栏）", R.intlDetail);
    chk(!R.dossier.err && R.dossier.before > 0 && R.dossier.after1 === 0 && R.dossier.panel1 === "life"
      && R.dossier.after2 === 0 && R.dossier.panel2 === "mem",
      tag + "人物卡切换履历/记忆页签回到顶部", R.dossier);
    chk(!R.policy.err && R.policy.n >= 1 && R.policy.before > 0 && R.policy.after === 0,
      tag + "时代政策切换历届档案回到顶部", R.policy);
  }

  const errors = page.errors.filter(e => !/favicon|Failed to load resource/.test(e));
  chk(errors.length === 0, "全程无脚本异常", errors.slice(0, 2));
  console.log("SUMMARY probe-uxpolish39 " + passed + "/" + (passed + failed));
  if (failed) process.exitCode = 1;
}
