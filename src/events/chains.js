/* ============================================================
   事件 · 连载与打听（chains.js）
   ------------------------------------------------------------
   两件从前没有的事，做在这一层：
   ① 连载：一张卡上写 then:{id,after}，这段事一个月（或两个月）
      之后自己找回来，换一张卡接着演。不是随机再抽中一次，
      是这一局里你已经做过的那件事有了下文。
   ② 打听：卡上写 intel:{energy,ask,hint,say} 与 fog:[账目键]，
      后果先遮住，花一回精力才看得见。有的格（intelOnly）
      更是打听过了才走得出来 —— 不知道来的是谁，就没有那一手棋。

   ★ 这一层挂在页面末尾的模块块里，boot() 早它一步跑过。
     所以：
     - 事件只 push 进 EVENTS，靠 tier:[] 与 chainOnly 把自己
       挡在随机池外（抽取器看不到，覆盖率分母也不算它）；
     - 函数一律经 window.HX.chain 暴露，index.html 那几处
       都按 typeof 守卫调用，哪一头不在都不抛错；
     - G.pending 随存档走，旧档没有这一个键时就地补齐。
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 连载事件 ---------- */
  var CHAIN_EVENTS = [
    /* ===== 甲 · 一张纸条（征地补偿名单） ===== */
    { id: "hc_a1", mustAsk: true, tier: ["town", "county", "city"], once: true, w: 6, cd: { months: 24 },
      series: { name: "一张纸条", no: 1 },
      kicker: "征地补偿",
      title: "门房递上来一张纸",
      text: "夜里十点，门房把一张折了两折的纸送上楼：南洼村征地补偿的名单，四十七户，最后一行拿铅笔圈了个圈。圈里那个人从前在你分管的口子上做过事。纸是从镇政府的信封里抽出来的，没有落款，也没写让谁看。",
      intel: { energy: 6, ask: "把门房叫回来，问一句", hint: "谁送来的、想借你的手做什么，纸上一个字也没写。",
        say: "门房想起来了：送纸的是个骑摩托的年轻人，只说「给我们村的」。可这纸先过了镇党政办的收发登记——这院里，有人比你先看过它。" },
      fog: ["audit", "suspicion"],
      choices: [
        { t: "收进抽屉，先不动它", d: "多一事不如少一事", fx: { energy: [1, 2], audit: [6, 9], suspicion: [4, 7] },
          then: { id: "hc_a2a", after: 1 } },
        { t: "叫分管副职连夜把名单核一遍", d: "宁可今晚不睡", fx: { competence: [2, 4], energy: [-8, -5], audit: [-3, -1] },
          then: { id: "hc_a2b", after: 1 } },
        { t: "原样交办公室登记，附一张阅办签", d: "进了流程，也就进了别人的眼", fx: { integrity: [3, 5], trust: [-1, 0], suspicion: [1, 3] },
          then: { id: "hc_a2a", after: 2 } }
      ] },

    { id: "hc_a2a", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一张纸条", no: 2 },
      kicker: "征地补偿",
      title: "村里来人了",
      text: "半个月后，南洼村八个人到县里反映：补偿名单上有三户没签字，钱却已经拨了。转办单压在你案头，办公室问要不要排进你这个月的日程——排在哪儿，就是什么说法。",
      choices: [
        { t: "自己接访，把名单摊开当面说", d: "话说在明处，火气才下得去", fx: { popularity: [3, 5], petition: [-5, -2], energy: [-6, -4] },
          then: { id: "hc_a3a", after: 1 } },
        { t: "让信访口按程序转回镇里", d: "程序没错，人还在门口", fx: { petition: [2, 5], competence: [1, 3] },
          then: { id: "hc_a3a", after: 1 } },
        { t: "托人给村里带句话，先把人劝回去", d: "人劝回去了，事还在", fx: { integrity: [-4, -2], suspicion: [3, 6] },
          then: { id: "hc_a3b", after: 1 } }
      ] },

    { id: "hc_a2b", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一张纸条", no: 2 },
      kicker: "征地补偿",
      title: "名单上的三户",
      text: "核到后半夜：四十七户里，多算了三户、少算了一户。多出来的三户，签字栏里有两个是村干部的亲戚。分管副职把核稿放在你桌上，只问一句：往哪儿报。",
      choices: [
        { t: "报县里，附一份核查说明", d: "把纸面翻过来给人看", fx: { integrity: [5, 7], peers: [-4, -1], petition: [-3, 0] },
          then: { id: "hc_a3b", after: 1 } },
        { t: "退回镇里重做，不往上报", d: "自己改的错，最好自己改完", fx: { competence: [2, 4], suspicion: [2, 4] },
          then: { id: "hc_a3a", after: 2 } },
        { t: "先在镇里内部消化", d: "四个人关起门来对了一遍账", fx: { integrity: [-5, -2], audit: [3, 6] },
          then: { id: "hc_a3b", after: 1 } }
      ] },

    { id: "hc_a3a", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一张纸条", no: 3 },
      kicker: "征地补偿",
      title: "圈里的那个人",
      text: "年底，县政府办转来一份函，措辞客气：南洼村补偿名单的事已经引起注意，请说明名单上那个圈注是何人所加。你盯着那个圈才看明白——它不是铅笔随手画的，压得很重，像是有人专门圈给谁看。",
      choices: [
        { t: "如实说明来处，连纸条一并交上去", d: "交出这张纸，也就交出了递纸的人", fx: { integrity: [5, 8], trust: [-2, 0], suspicion: [-5, -2] } },
        { t: "只说是一份群众反映件，不提纸条", d: "话说到这里，刚刚好", fx: { audit: [3, 6], suspicion: [3, 5] } },
        { t: "先找递纸的人对一对说法", d: "两个人说一样的话，才不像编的", fx: { integrity: [-7, -4], discipline: [4, 7] } }
      ] },

    { id: "hc_a3b", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一张纸条", no: 3 },
      kicker: "征地补偿",
      title: "这张纸的来处",
      text: "事情告一段落，镇党政办那个管收发的被调去看仓库。临走前他到楼上来了一趟，站在门口说：那张纸不是他收的，是有人提前塞进当天的公文里让他一起送上来的。「后面有人想看看，你会怎么办。」说完他就下楼了。",
      choices: [
        { t: "到此为止，这句话烂在肚里", d: "知道是谁，不等于要去找谁", fx: { suspicion: [-3, 0], competence: [1, 2] } },
        { t: "把这条线记进自己的工作笔记", d: "记下来，以后总有用得着的一天", fx: { competence: [2, 4], suspicion: [2, 4] } },
        { t: "主动向组织说明这几个月的经过", d: "自己讲，比被人问出来强", fx: { integrity: [4, 6], trust: [1, 3], peers: [-3, -1] } }
      ] },

    /* ===== 乙 · 那顿饭（设备采购） ===== */
    { id: "hc_b1", mustAsk: true, tier: ["town", "county", "city"], once: true, w: 5, cd: { months: 24 },
      series: { name: "那顿饭", no: 1 },
      kicker: "设备采购",
      title: "一个不谈事的电话",
      text: "读书时的老同学打来电话，说周末带个做设备的人来坐坐，「不谈事，就是认识认识」。电话里他笑着补了一句：这个人你也该见见，明年的项目少不了打交道。",
      intel: { energy: 5, ask: "让人先查一查这人的底", hint: "这个人是哪家的、为什么偏偏这个时候来，电话里一句没提。",
        say: "工商信息拉出来：这人名下挂着三家公司，两家去年刚在邻县中过同类的设备标。他还托人问过你们今年的项目计划什么时候出。" },
      fog: ["audit", "integrity"],
      choices: [
        { t: "去坐坐", d: "见一面，不见得就是答应什么", fx: { peers: [2, 4], audit: [3, 6], integrity: [-2, 0] },
          then: { id: "hc_b2", after: 1 } },
        { t: "不去，改天请老同学一个人来", d: "把饭局改成叙旧", fx: { peers: [-2, 0], integrity: [2, 3] },
          then: { id: "hc_b2n", after: 1 } },
        { t: "去，但把采购的事当场挑明", d: "先把自己的规矩摆在桌上", intelOnly: true,
          fx: { competence: [2, 4], peers: [1, 3], audit: [-3, -1] },
          then: { id: "hc_b2", after: 1 } }
      ] },

    { id: "hc_b2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "那顿饭", no: 2 },
      kicker: "设备采购",
      title: "桌布底下的一张纸",
      text: "饭吃到一半，那人把一张纸从桌布底下推过来：明年设备采购的技术参数，有一行是照着他家的型号写的，连公差都一模一样。他不看你，只看杯子：「您看看，这样写合不合适。」",
      choices: [
        { t: "推回去，只说一句：按程序来", d: "纸上没留字，桌上也没留话", fx: { integrity: [5, 7], peers: [-4, -1] },
          then: { id: "hc_b3", after: 2 } },
        { t: "收下，说带回去研究研究", d: "收了纸，就欠了话", fx: { integrity: [-6, -3], audit: [4, 7], peers: [2, 4] },
          then: { id: "hc_b3", after: 2 } },
        { t: "当场叫服务员结账，回头把这事告诉老同学", d: "饭钱你自己付，话说在明处", fx: { integrity: [4, 6], peers: [-3, -1], popularity: [1, 2] },
          then: { id: "hc_b3", after: 2 } }
      ] },

    { id: "hc_b2n", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "那顿饭", no: 2 },
      kicker: "设备采购",
      title: "同学一个人来了",
      text: "第二周，老同学一个人来了，坐下就说：那家公司的老板找县里两位领导都打过招呼，「你要是为难，我不怪你，只是这顿饭我得替他把话带到。」",
      choices: [
        { t: "把话说死：这个标，我一步不碰", d: "话说死了，同学情分也淡了", fx: { integrity: [5, 7], peers: [-3, -1] } },
        { t: "不答应，也不把门关死", d: "留半句，日后好相见", fx: { suspicion: [3, 6], peers: [1, 3] } },
        { t: "反过来问他：那两位领导是谁", d: "问出口，就是想知道谁在替你安排", fx: { competence: [2, 4], suspicion: [3, 5] } }
      ] },

    { id: "hc_b3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "那顿饭", no: 3 },
      kicker: "设备采购",
      title: "开标那天",
      text: "参数公示出来，那一行还在；开标，中标的正是那家。散场时[DISC]的同志在电梯口遇见你，只问了一句：这个项目的技术参数，是谁审的。",
      choices: [
        { t: "如实说：审过，没看出问题", d: "没看出问题是本事，也是话柄", fx: { integrity: [4, 6], audit: [3, 5] } },
        { t: "说参数是业务口定的，自己只签了程序", d: "程序签了字，责任就签不了走", fx: { audit: [6, 9], integrity: [-4, -2] } },
        { t: "反问一句：是不是有人反映了什么", d: "这一问，等于承认你心里有数", fx: { suspicion: [5, 8], competence: [1, 3] } }
      ] },

    /* ===== 丙 · 一句托付（老领导的内侄） ===== */
    { id: "hc_c1", mustAsk: true, tier: ["town", "county", "city"], once: true, w: 5, cd: { months: 24 },
      series: { name: "一句托付", no: 1 },
      kicker: "人情往来",
      title: "退休后的第一通电话",
      text: "带过你的老领导退下来第三个月，第一次给你打电话。先问了身体，然后说：他内侄在你辖区的平台公司门口站了两天，「孩子不容易，你看着办。」说完就把电话挂了，没等你答。",
      choices: [
        { t: "回一句：我问问", d: "问问，不等于办", fx: { peers: [2, 3], integrity: [-2, 0] },
          then: { id: "hc_c2", after: 1 } },
        { t: "把难处当面说清楚", d: "话说得再软，也是拒了", fx: { integrity: [4, 6], peers: [-3, -1] },
          then: { id: "hc_c2", after: 2 } },
        { t: "不接这个话头，只问身体", d: "绕开的话，他听得出来", fx: { integrity: [2, 3], peers: [-2, 0] },
          then: { id: "hc_c2", after: 2 } }
      ] },

    { id: "hc_c2", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一句托付", no: 2 },
      kicker: "人情往来",
      title: "人来报到了",
      text: "那个孩子自己找上门，履历干净，笔试差三分。平台公司的经理把两份方案放在你面前：补录进来，或者先走劳务派遣，明年再考。「您是领导，您定个调子，我们照办。」",
      choices: [
        { t: "按劳务派遣进，先干着", d: "口子开了一寸", fx: { integrity: [-4, -2], peers: [2, 3], suspicion: [2, 4] },
          then: { id: "hc_c3", after: 6 } },
        { t: "让他明年再考，今年不开口子", d: "差三分就是差三分", fx: { integrity: [4, 6], peers: [-3, -1] },
          then: { id: "hc_c3", after: 6 } },
        { t: "给经理打电话，问能不能按特殊人才引进", d: "一个电话，就是一道指令", fx: { integrity: [-7, -4], audit: [5, 8], peers: [3, 5] },
          then: { id: "hc_c3", after: 6 } }
      ] },

    { id: "hc_c3", chainOnly: true, mustAsk: true, tier: [], once: true, w: 0,
      series: { name: "一句托付", no: 3 },
      kicker: "人情往来",
      title: "巡察翻到了那一页",
      text: "一年后，巡察组翻到平台公司的招聘台账。劳务派遣那一栏里有个名字，进公司的时间，正好是你接到那通电话的半个月后。巡察组的问题很平：这个人，是怎么进来的。",
      choices: [
        { t: "说清楚是熟人托付，自己没打招呼", d: "把来龙去脉放在纸上", fx: { integrity: [4, 6], trust: [-2, 0], suspicion: [-4, -1] } },
        { t: "把那个电话的事揽下来", d: "一个电话，够写一页材料", fx: { integrity: [-6, -3], discipline: [4, 7], peers: [3, 5] } },
        { t: "说记不清了", d: "记不清，是最不好接的一句", fx: { suspicion: [5, 8], audit: [3, 5] } }
      ] },

    /* ===== 丁 · 两张带打听的日常卡（随机池里出） ===== */
    { id: "hc_d1", tier: ["town", "county", "city"], once: true, w: 6, cd: { months: 20 },
      kicker: "收到一份没署名的东西",
      title: "牛皮纸信封",
      text: "桌上多了个牛皮纸信封，里面三页复印件：一笔工程款的签批单，签字栏是你的前任。最后一页的边角有个订书钉印，像是从整本卷宗里拆下来的。",
      intel: { energy: 6, ask: "让办公室问一问收发", hint: "谁送来的、为什么送到你桌上，信封上一个字也没写。",
        say: "收发那边说，信封是夹在当天的报纸里送进来的。邮戳是本市的，寄出时间在三天前——送信的人，在等你先动。" },
      fog: ["audit", "suspicion", "discipline"],
      choices: [
        { t: "原样封存，等组织来问", d: "不动它，就是不动自己", fx: { integrity: [4, 6], suspicion: [-3, 0] } },
        { t: "转给纪委，附一张情况说明", d: "交上去的，就不归你管了", fx: { integrity: [5, 8], peers: [-4, -1], discipline: [-3, -1] } },
        { t: "先找前任问一句", d: "问过的人，从此都知道你知道", fx: { suspicion: [3, 6], trust: [1, 2] } }
      ] },

    { id: "hc_d2", tier: ["county", "city"], once: true, w: 6, cd: { months: 18 },
      kicker: "风从打印室出来",
      title: "半个月里，三个人都说你要动",
      text: "半个月里三个人先后跟你提同一件事：你要动。版本不一样——有人说去市里，有人说去人大，有人说去一个更大也更远的地方。每个人说完都补一句：我也是听来的。",
      intel: { energy: 5, ask: "托人把三个版本都核一遍", hint: "三个版本互相打架，总有一个离真话更近。",
        say: "核下来，最像真的那个版本是从组织部打印室传出来的。管打印的同志说，上周那台机器只出过两份任职材料，其中一份的单位空着，还没填。" },
      fog: ["trust", "peers", "achievement"],
      choices: [
        { t: "不打听，该来的会来", d: "把心思放回手上的事", fx: { achievement: [3, 5], trust: [-2, 0] } },
        { t: "主动去问分管领导", d: "问了，就等于表了态", fx: { trust: [2, 4], suspicion: [2, 4] } },
        { t: "托人把三个版本都核实一遍", d: "打听消息，也是递话", fx: { competence: [2, 4], suspicion: [3, 6], peers: [1, 2] } }
      ] }
  ];

  function byId(id) {
    for (var i = 0; i < CHAIN_EVENTS.length; i++) if (CHAIN_EVENTS[i].id === id) return CHAIN_EVENTS[i];
    // 也查主库：这一段可能是老档里存的、后来挪进 EVENTS 的
    if (typeof EVENTS !== "undefined" && EVENTS) {
      for (var j = 0; j < EVENTS.length; j++) if (EVENTS[j] && EVENTS[j].id === id) return EVENTS[j];
    }
    return null;
  }

  function register() {
    if (typeof EVENTS === "undefined" || !EVENTS) return 0;
    var have = {};
    EVENTS.forEach(function (e) { if (e && e.id) have[e.id] = 1; });
    var n = 0;
    CHAIN_EVENTS.forEach(function (e) { if (!have[e.id]) { EVENTS.push(e); n++; } });
    return n;
  }

  /* 一个月记一段：at 用 monthSeq 那一套（年*12+月），读档后照样对得上 */
  function schedule(then, src) {
    if (!then || typeof G === "undefined" || !G) return null;
    var id = (typeof then === "string") ? then : then.id;
    if (!id || !byId(id)) return null;
    var after = (typeof then === "object" && then.after !== undefined) ? +then.after : 1;
    if (!(after >= 0)) after = 1;
    var at = monthSeq() + after;
    G.pending = G.pending || [];
    /* 同一段同一个月只挂一次：读档重放或同一格被点了两遍，不会叠出两张卡 */
    for (var i = 0; i < G.pending.length; i++)
      if (G.pending[i] && G.pending[i].id === id && G.pending[i].at === at) return G.pending[i];
    var rec = { id: id, at: at, src: (src && src.id) || "" };
    G.pending.push(rec);
    return rec;
  }

  /* 月初开口：到期的那些段按原定月份落到队尾之前，玩家先看见下文 */
  function tick() {
    if (typeof G === "undefined" || !G || !G.pending || !G.pending.length) return 0;
    var now = monthSeq(), due = [], keep = [];
    G.pending.forEach(function (b) {
      if (!b || !b.id) return;
      (b.at <= now ? due : keep).push(b);
    });
    if (!due.length) return 0;
    G.pending = keep;
    due.sort(function (a, b) { return (a.at - b.at) || (String(a.id) < String(b.id) ? -1 : 1); });
    var fired = 0;
    due.forEach(function (b) {
      var ev = byId(b.id);
      if (!ev) return;                       /* 表上没有这一段了：静默收束，不卡月末 */
      ev._after = null;
      ev._fromAction = false;
      ev._fromSlot = false;
      queueEvent(ev);
      fired++;
    });
    return fired;
  }

  /* “先把来历摸清”这一格：花精力，把遮住的那半页翻出来 */
  function intel() {
    if (typeof G === "undefined" || !G || !G.queue || !G.queue.length) return false;
    var head = G.queue[0];
    if (!head || !head.event || !head.event.intel || head.intel) return false;
    var it = head.event.intel;
    var cost = it.energy === undefined ? 6 : Math.max(0, +it.energy);
    if ((G.energy || 0) < cost) return false;
    G.energy = Math.max(0, (G.energy || 0) - cost);
    head.intel = 1;
    if (typeof pushLog === "function") pushLog("打听 · " + fillNames(head.event.title), "");
    if (typeof save === "function") save();
    if (typeof render === "function") render();
    return true;
  }

  /* fog：把遮住的那几笔从预览里摘掉，剩下的照常给看。
     返回 {fx:剩下的, hidden:摘掉几笔}；事件没写 fog 或已经打听过，原样返回。 */
  function mask(fx, fog, revealed) {
    if (!fx || !fog || revealed) return { fx: fx, hidden: 0 };
    if (fog === true) {
      var n0 = Object.keys(fx).filter(function (k) { return Math.abs(mid(fx[k])) >= 0.5; }).length;
      return { fx: {}, hidden: n0 };
    }
    var out = {}, hidden = 0;
    Object.keys(fx).forEach(function (k) {
      if (fog.indexOf(k) >= 0) { if (Math.abs(mid(fx[k])) >= 0.5) hidden++; }
      else out[k] = fx[k];
    });
    return { fx: out, hidden: hidden };
  }
  function mid(v) {
    if (Array.isArray(v)) return (v[0] + v[1]) / 2;
    return typeof v === "number" ? v : 0;
  }

  function bar(ev, head) {
    var it = ev && ev.intel;
    if (!it) return "";
    var done = !!(head && head.intel);
    if (done) {
      return '<div class="intel-bar done"><span class="intel-said">'
        + '<b>打听来的：</b>' + esc(fillNames(it.say || "")) + '</span></div>';
    }
    var cost = it.energy === undefined ? 6 : Math.max(0, +it.energy);
    var poor = (typeof G !== "undefined" && G && (G.energy || 0) < cost);
    return '<div class="intel-bar">'
      + '<button class="ibtn' + (poor ? "" : " on") + '" onclick="HX.chain.intel()"'
      + (poor ? ' disabled title="这个月精力不够了"' : "") + '>'
      + esc(it.ask || "先打听清楚") + ' · 精力 ' + cost + '</button>'
      + '<span class="intel-hint">' + esc(it.hint || "结果看不透；打听一回，能看清几处。") + '</span>'
      + '</div>';
  }

  var CN_NO = ["", "一", "二", "三", "四", "五", "六"];
  function series(ev) {
    var s = ev && ev.series;
    if (!s || !s.name) return "";
    var no = +s.no || 1;
    return "连载 · 「" + s.name + "」 · 第" + (CN_NO[no] || no) + "段";
  }

  window.HX = window.HX || {};
  window.HX.chain = {
    events: CHAIN_EVENTS, register: register, schedule: schedule, tick: tick,
    intel: intel, mask: mask, bar: bar, series: series
  };
  register();
})();
