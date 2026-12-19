// 阶段12：音频验收 —— 默认静音、UI 不发声、BGM 资产可解码与路由
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";
const results = [];
function rec(n, ok, d) { results.push({ n, ok }); console.log((ok ? "PASS " : "FAIL ") + n + (d ? "  :: " + d : "")); }
function j(o) { return JSON.stringify(o); }

const FLAGS = `(function(){
  return {sfx:window.HX_AUDIO_ENABLED,amb:window.HX_AMBIENCE,musicOpen:MUSIC.open,
    hasAudio:!!window.HX_AUDIO,play:typeof (window.HX_AUDIO||{}).play};})()`;

const SILENT = `(function(){
  localStorage.clear();
  startGame('county',515007,'jianglan');G.autoPick=true;go('#/game');render();
  var before=document.getElementsByTagName('audio').length,err=null,threw=null;
  try{
    openScreen('map');closeScreen();
    openScreen('economy');closeScreen();
    openScreen('dossier');closeScreen();
    openScreen('annals');closeScreen();
    var b=document.querySelector('button');if(b)b.click();
    try{HX_AUDIO.play('ui_click');}catch(e){threw=""+e;}
  }catch(e){err=""+e;}
  var after=document.getElementsByTagName('audio').length;
  return {before:before,after:after,err:err,threw:threw,sfx:window.HX_AUDIO_ENABLED};})()`;

const DECODE = `(function(){
  function load(src){
    return new Promise(function(done){
      var a=new Audio();var done1=false;
      function fin(v){if(done1)return;done1=true;done(v);}
      a.addEventListener('loadedmetadata',function(){fin({ok:true,dur:+a.duration.toFixed(2),src:a.src});});
      a.addEventListener('error',function(){fin({ok:false,src:a.src});});
      setTimeout(function(){fin({ok:false,timeout:true,src:a.src});},8000);
      a.preload='metadata';a.src=src;
    });
  }
  return Promise.all([load(EASTER_EGG),load(ENDING_COLD)]).then(function(r){
    return {easter:r[0],cold:r[1],
      routeE:bgmSrc('easter_egg'),routeC:bgmSrc('ending_cold'),routeBad:bgmSrc('no_such')};});})()`;

const PLAY = `(function(){
  return new Promise(function(done){
    try{playMusic(ENDING_COLD,false);}catch(e){done({err:""+e});return;}
    setTimeout(function(){
      var cur=_currentAudio;
      var st={src:cur?cur.src:'',paused:cur?cur.paused:null,vol:cur?+cur.volume.toFixed(2):null,
        flag:!!(MUSIC&&MUSIC.playing)};
      try{stopMusic();}catch(e){}
      st.afterStop=cur?cur.paused:null;
      done(st);
    },900);
  });})()`;

const EASTER = `(function(){
  return new Promise(function(done){
    try{playEasterEgg();}catch(e){done({err:""+e});return;}
    setTimeout(function(){
      var st={src:_easterAudio?_easterAudio.src:'',paused:_easterAudio?_easterAudio.paused:null,
        open:MUSIC.open};
      try{stopEasterEgg();}catch(e){}
      st.afterStop=_easterAudio?_easterAudio.paused:null;
      done(st);
    },700);
  });})()`;

export default async function (page) {
  await page.goto(BASE); await page.eval("localStorage.clear()"); await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const F = await page.eval(FLAGS);
  rec("默认全静音符合玩家设置（音效/环境音关，BGM 层开）",
    F.sfx === false && F.amb === false && F.musicOpen === true && F.hasAudio && F.play === "function", j(F));

  const S = await page.eval(SILENT);
  rec("界面操作不产生任何音频元素、不抛异常",
    S.err === null && S.threw === null && S.after === S.before,
    j(S));

  const D = await page.eval(DECODE);
  rec("两首 BGM 资产真实可解码（时长 > 10s）",
    D.easter.ok && D.cold.ok && D.easter.dur > 10 && D.cold.dur > 10,
    j({ easter: D.easter, cold: D.cold }));
  rec("事件 BGM 键名路由到真实文件，未知键不杜撰",
    /easter-egg\.mp3$/.test(D.routeE) && /cold-water-event\.mp3$/.test(D.routeC) && D.routeBad === null,
    j({ routeE: D.routeE, routeC: D.routeC, routeBad: D.routeBad }));

  const P = await page.eval(PLAY);
  rec("playMusic 真实装载并受 stopMusic 控制",
    /cold-water-event\.mp3$/.test(P.src || "") && P.paused === false && P.afterStop === true,
    j(P));

  const E = await page.eval(EASTER);
  rec("彩蛋曲目可播可停且指回真实文件",
    /easter-egg\.mp3$/.test(E.src || "") && E.afterStop === true, j(E));

  rec("运行时无控制台异常", page.errors.length === 0, page.errors.slice(0, 3).join(" | "));

  const pass = results.filter((r) => r.ok).length;
  console.log("SUMMARY: " + pass + "/" + results.length);
  return pass === results.length;
}
