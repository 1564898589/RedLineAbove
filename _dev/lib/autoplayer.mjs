/* 共享的"自动玩家"选点逻辑（注入到页面里跑的源码片段）。
 *
 * 为什么单独抽一份：同一套选点在各探针里各写了一遍，已经两次把整局拖死——
 *   phase7 把 `intelOnly`（手里没材料就点不开）的选项当成最优；
 *   smoke2 把带 `gate`（派系/材料不满足）的选项当成首选。
 * 两次都不是游戏的错：`choose()` 按规矩拒绝结算，于是队头原地不动，
 * 自动局的 while 循环永远等不到月份往前走，看起来就像"卡死"。
 *
 * 选点必须跳过游戏会拒绝的选项——这条规矩只写这一份。
 * 另附队头兜底：真遇到解不开的卡就推掉并计数，让套件"报红"而不是"挂住"。
 */

export const AUTOPLAY_PICKER = `
function hxScore(fx){
  if(!fx)return 0;
  var s=0;
  for(var k in fx){
    var v=fx[k],mid=Array.isArray(v)?(v[0]+v[1])/2:+v;
    if(typeof isNegKey==="function"&&isNegKey(k))mid=-mid;
    if(k==="health")mid*=2;   /* 身体是本钱：和游戏授权节奏层同一口径，先保命 */
    s+=mid;
  }
  return s;
}
/* policy: 'safe' 取最稳 / 'bold' 取最险 / 'plain' 取最稳但绕开标红的选项 */
function hxPick(head,policy){
  var ev=head.event,n=(ev.choices||[]).length;
  var g=[];try{g=choiceGates(ev)||[];}catch(e){}
  function legal(i){
    var c=ev.choices[i];
    if(c.intelOnly&&!head.intel)return false;   /* 没打听过就点不开的选项 */
    if(g[i])return false;                       /* 派系/材料/前置不满足的选项 */
    return true;
  }
  var best=-1,bs=null;
  for(var i=0;i<n;i++){
    if(!legal(i))continue;
    if(policy==="plain"&&ev.choices[i].cls==="danger")continue;
    var sc=hxScore(ev.choices[i].fx);
    if(best<0||(policy==="bold"?sc<bs:sc>bs)){best=i;bs=sc;}
  }
  if(best>=0)return best;
  for(var j=0;j<n;j++){if(legal(j))return j;}   /* 只剩标红的：也别卡住 */
  return 0;
}
/* 队头兜底：选完还赖着不走 = 这张卡这一局解不开。推掉并记一笔，
   让套件在 SUMMARY 里报出来，而不是让整局挂在那儿等人来杀进程。 */
function hxStuckGuard(head){
  if(G.queue[0]!==head)return false;
  window.__hxStuck=(window.__hxStuck||0)+1;
  if(window.__hxStuckIds)window.__hxStuckIds.push(head.event&&head.event.id);
  G.queue.shift();
  return true;
}
`;

/* 事件头的标准处理：选一个游戏真的会接受的选项，选不动就推掉 */
export const AUTOPLAY_EVENT_STEP = `
    if(h.event){
      var __ci=hxPick(h,POLICY);
      choose(__ci);
      if(G.queue[0]===h&&h.event&&!h.event._done)choose(__ci);   /* 两步卡：第二步再选一次 */
      hxStuckGuard(h);
      continue;
    }
`;
