/* V9 叙事场景：生死追悼、家庭私人、忏悔抉择、文学特殊场景、六大跨年代故事线、政策记忆与故地重游。 */
(function (root) {
  "use strict";
  var HX = root.HX; if (!HX || !HX.story) return;
  var S = HX.story, def = S.def;
  function hasArc(c, id) { return !!(c.st.arcs[id] || (c.st.arcs["flag_" + id])); }
  function flag(c, id) { var a = c.st.arcs[id]; return !!(a && a.flags && a.flags.flag); }
  function arcStep(c, id) { var a = c.st.arcs[id]; return a ? (a.step || 0) : 0; }
  function years(c) { return c.absY() - ((c.G && c.G.startYear) ? (c.G.startYear + 0) : 2000); }

  /* ============ 一、生死追悼与退休 ============ */
  def({
    id: "v9-funeral", kind: "life", cat: "生死离别", theme: "funeral", title: "一封迟来的讣告",
    kicker: "讣告 · 追悼", once: false, cooldown: 0,
    when: function (c, it) { return true; },
    bind: function (c, it) {
      var n = (typeof findNpc === "function") ? findNpc(it.npcId) : null;
      if (!n) return null;
      var term = (n.terms && n.terms.length) ? n.terms[n.terms.length - 1] : null;
      var years = term ? Math.max(1, (it.y || S.absY()) - (term.y || it.y)) : 0;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部", ROLE: "逝者", NPC_AGE: n.age || it.age || 0,
        TERM: (term && term.title) || n.title || "干部", YEARS: String(years),
        PLACE: n.place || n.home || "原籍", HOME: n.place || n.home || "原籍",
        WILL: (n.goal && String(n.goal).slice(0, 24)) || "把手头的事办完" };
    },
    text: "讣告贴在机关大院东墙上，一张薄纸，几行铅字：{NAME}同志，因病医治无效，于{YEAR}年{T}月去世，享年{NPC_AGE}岁。\n花圈是单位统一订的。治丧名单上，你的名字排在第二行。\n档案里他最后一条任职记录停在{TERM}，之后是空白。有人说他晚年在{PLACE}养病，常问起单位门前那排树。\n你站在灵堂外，想起他最后一次跟你说话时的样子——那时你们都以为还有很长时间。",
    choices: [
      { t: "去灵前鞠三个躬，把该说的话说完", d: "不写悼词，不发通知，只是去送一程。", fx: { family: 2, integrity: 1 },
        v9: { chron: { cat: "生死", title: "送别{NAME}", text: "在灵前送别{NAME}同志，享年{NPC_AGE}岁。", tags: ["送别", "同事"], ch: 9 }, rel: { like: 4, trust: 3 }, mem: { k: "送别", t: "你在他灵前鞠了三个躬。", w: 3 }, bond: 2 } },
      { t: "让办公室拟一份生平，逐字看过再发", d: "把他当过什么、做过什么写清楚，不添不减。", fx: { reputation: 2, achievement: 1 },
        v9: { chron: { cat: "生死", title: "为{NAME}定生平", text: "审定{NAME}同志生平，记其任职{TERM}。", tags: ["送别", "文书"], ch: 9 }, ledger: { type: "decision", title: "为{NAME}审定生平", text: "生平只写有据可查的职务与实事。", tags: ["生死"] }, mem: { k: "身后事", t: "你替他逐字看过了生平。", w: 3 } } },
      { t: "找他家属问一句，有没有没办完的遗愿", d: "有些话，单位出面比家属自己说管用。", fx: { family: 1, trust: 2 },
        v9: { chron: { cat: "生死", title: "{NAME}的身后", text: "向{NAME}家属询问遗愿，记下“{WILL}”。", tags: ["遗愿", "送别"], ch: 9 }, wish: { text: "{WILL}", done: false }, promise: { who: "{NAME}", text: "替{NAME}了却遗愿：{WILL}", years: 2, tag: "wish" }, mem: { k: "遗愿", t: "你答应替他家里问问未了的事。", w: 4 }, regret: { text: "{NAME}走时，有些事还没替他了结。", w: 2 } } }
    ]
  });
  def({
    id: "v9-retire", kind: "life", cat: "仕途组织", theme: "office", title: "老同志的交接",
    kicker: "退休 · 交接", once: false, cooldown: 0,
    when: function () { return true; },
    bind: function (c, it) {
      var n = (typeof findNpc === "function") ? findNpc(it.npcId) : null;
      if (!n) return null;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部", ROLE: "老同志", NPC_AGE: n.age || 60, PLACE: n.place || n.home || "原籍" };
    },
    text: "{NAME}的办公室清空了。书柜最上层留着几本翻毛了边的旧笔记本，扉页写着“{TERM}”——那一年他刚到任。\n组织上免去他{TERM}职务的通知已下发，新来的还没宣布。钥匙交到行政处时，他多问了一句：“院里那台旧打印机，还能修吗？”\n他回{PLACE}养老。临走前在楼道里碰见你，说：“以后开会，少说两句漂亮话，多下去走走。”",
    choices: [
      { t: "留他坐一会儿，听他讲讲当年的事", d: "老干部的经验不在文件里。", fx: { competence: 1, peers: 2 },
        v9: { chron: { cat: "仕途", title: "送{NAME}退休", text: "{NAME}到龄退休，临行劝你多下基层。", tags: ["退休", "交接"], ch: 8 }, mem: { k: "退休赠言", t: "临别他说：少说漂亮话，多下去走走。", w: 3 }, arc: { id: "mentor_memory", step: 1, flags: { heard: true } } } },
      { t: "让办公室同志帮他把行李送上车", d: "不必多言，把事办周全。", fx: { trust: 1, family: 1 },
        v9: { chron: { cat: "仕途", title: "送站", text: "安排人把{NAME}的行李送上车。", tags: ["退休"], ch: 8 }, mem: { k: "送站", t: "他退休那天，你让人把他送到车站。", w: 2 } } },
      { t: "问一句：那台旧打印机，到底坏在哪", d: "玩笑话里藏着他的脾气。", fx: { reputation: 1 },
        v9: { chron: { cat: "仕途", title: "旧打印机", text: "{NAME}退休，你问起他惦记的那台旧打印机。", tags: ["退休", "细节"], ch: 8 }, mem: { k: "旧打印机", t: "他笑着说，那机器只是卡纸，没人肯拆开看一眼。", w: 2 } } }
    ]
  });
  def({
    id: "v9-famdeath", kind: "life", cat: "家庭私人", theme: "home", title: "老屋里的空椅子",
    kicker: "家事 · 丧亲", once: false, cooldown: 0,
    when: function () { return true; },
    bind: function (c, it) {
      var who = it && it.name ? it.name : "父亲";
      return { NAME: it && it.name ? it.name : "父亲", REL: it && it.rel ? it.rel : "亲人" };
    },
    text: "电话是凌晨四点来的。{NAME}走了。\n你赶回{HOME}时，堂屋已经支起灵桌，老屋的椅子上搭着一件洗得发白的旧外套。亲戚们说，老人前些天还念叨你名字，问你今年过年回不回。\n你再想解释手里的会、路上的车、批不完的文件，已经没人听了。",
    choices: [
      { t: "请几天假，按老规矩守灵发丧", d: "把手机关了，这一回只做儿女。", fx: { family: 4, energy: -6 },
        v9: { chron: { cat: "家事", title: "送别{NAME}", text: "回{HOME}为{NAME}守灵发丧。", tags: ["丧亲", "家庭"], ch: 9 }, regret: { text: "{NAME}走时，你没能把最后的话听全。", w: 3, tag: "family" }, bond: 4 } },
      { t: "当天赶回，把后事托给兄妹，单位还有急事", d: "位子上的事误不得。", fx: { achievement: 2, family: -5 },
        v9: { chron: { cat: "家事", title: "未能久留", text: "{NAME}去世，你当天返岗。", tags: ["丧亲", "亏欠"], ch: 9 }, regret: { text: "{NAME}的葬礼上，你只待了半天。", w: 4, tag: "family" }, bond: -4, mem: { k: "亏欠", t: "家人记得你在灵前接了个电话就走了。", w: 4 } } },
      { t: "晚上一个人在老屋坐一坐，再走", d: "白天办不完的事，夜里也办不完。", fx: { family: 2, health: -2 },
        v9: { chron: { cat: "家事", title: "老屋一夜", text: "在{HOME}老屋陪{NAME}坐了一夜。", tags: ["丧亲", "深夜"], ch: 9 }, regret: { text: "{NAME}走后，你总想起老屋那盏没关的灯。", w: 3, tag: "family" }, bond: 2 } }
    ]
  });
  def({
    id: "v9-spousesick", kind: "life", cat: "家庭私人", theme: "home", title: "病房外的长凳",
    kicker: "家事 · 病中", once: false, cooldown: 0,
    when: function () { return true; },
    bind: function (c, it) { return { NAME: (c.spouse && c.spouse.name) || (it && it.name) || "爱人" }; },
    text: "医生说，{NAME}这次得住上一阵子。检查单叠在手里，比任何一份文件都沉。\n这些年你出门早、回来晚，家里的事全靠她一个人张罗。她躺在病床上还惦记着让你把降压药按时吃了。\n走廊尽头的灯一夜没灭。你突然想起结婚那年，你们说好等日子安稳了，要出去走一走。",
    choices: [
      { t: "把会议往后推，这几天在医院陪着", d: "有些会，别人也能开。", fx: { family: 4, energy: -5, achievement: -1 },
        v9: { chron: { cat: "家事", title: "陪床", text: "{NAME}住院，你推掉会议在医院陪了几天。", tags: ["家庭", "病中"], ch: 9 }, bond: 5, promise: { who: "{NAME}", text: "等忙过这阵，陪{NAME}出去走一走", years: 3, tag: "spouse" }, mem: { k: "陪床", t: "她住院那几天，你每天守在床边。", w: 3 } } },
      { t: "白天上班，晚上赶去医院", d: "两头都放不下，只能两头都撑着。", fx: { family: 2, health: -3 },
        v9: { chron: { cat: "家事", title: "两头跑", text: "{NAME}住院期间，你白天上班夜里去医院。", tags: ["家庭", "病中"], ch: 9 }, bond: 2, promise: { who: "{NAME}", text: "忙过这阵，好好陪陪{NAME}", years: 3, tag: "spouse" } } },
      { t: "托家里人照看，周末再过去", d: "手头那项工作正到关口。", fx: { achievement: 2, family: -3 },
        v9: { chron: { cat: "家事", title: "周末探病", text: "{NAME}住院，你只周末去了一次。", tags: ["家庭", "亏欠"], ch: 9 }, bond: -3, regret: { text: "{NAME}生病时，你没能多陪几天。", w: 3, tag: "family" }, mem: { k: "亏欠", t: "她住院时你来得少，护士都问起你是不是很忙。", w: 3 } } }
    ]
  });
  def({
    id: "v9-promise-check", kind: "life", cat: "人物关系", theme: "reunion", title: "一句话，过了好几年",
    kicker: "旧诺 · 回响", once: true, cooldown: 0,
    when: function (c, it) {
      var p = (c.st.promises || []).filter(function (x) { return x.id === (it && it.promiseId) && !x.done; })[0];
      if (!p) return false; it._p = p; return true;
    },
    bind: function (c, it) { return { NAME: (it._p && it._p.who) || "故人", PROMISE: (it._p && it._p.text) || "答应过的事", DUE: String((it._p && it._p.dueY) || S.absY()) }; },
    text: "整理旧笔记本时，翻出一行字：{PROMISE}。落款的日子是{DUE}年。\n说这话的时候，你大概以为来日方长。后来调任、开会、应付检查，这句话被压在了文件底下。\n{NAME}没有来催过。是没放在心上，还是知道催也没用？你一时不敢确定。",
    choices: [
      { t: "现在就打电话，把这件事补上", d: "迟了几年，总比一直不办强。", fx: { trust: 2, family: 1 },
        v9: { chron: { cat: "承诺", title: "补上旧诺", text: "补办当年许诺的事：{PROMISE}", tags: ["承诺", "兑现"], ch: 9 }, promiseDone: true, mem: { k: "践诺", t: "多年后你还记得那句承诺。", w: 3 }, ledger: { type: "promise", title: "践诺", text: "补办了“{PROMISE}”", tags: ["承诺"] } } },
      { t: "先问问对方现在还需要什么", d: "别拿自己以为的好去还愿。", fx: { family: 2, trust: 2 },
        v9: { chron: { cat: "承诺", title: "问明所需", text: "为旧诺“{PROMISE}”先问{NAME}如今所需。", tags: ["承诺", "体面"], ch: 9 }, promiseDone: true, mem: { k: "尊重", t: "你没有自作主张，先问了他们真正想要什么。", w: 3 } } },
      { t: "托人带句话，这笔人情记着", d: "眼下实在抽不开身。", fx: { integrity: -1 },
        v9: { chron: { cat: "承诺", title: "话未落地", text: "旧诺“{PROMISE}”仍未兑现，只托人带话。", tags: ["承诺", "遗憾"], ch: 9 }, regret: { text: "答应{NAME}的事，到最后还是只停在一句话上。", w: 3, tag: "promise" }, mem: { k: "空诺", t: "那句承诺又往后推了一次。", w: -3 } } }
    ]
  });

  /* ============ 二、忏悔与道德抉择 ============ */
  def({
    id: "v9-confess-letters", cat: "忏悔抉择", theme: "night", title: "那些没有寄出的信",
    kicker: "深夜 · 旧案", cooldown: 60, weight: 2.2,
    when: function (c) { return years(c) >= 2 && !c.st.conf.some(function (x) { return x.scene === "v9-confess-letters"; }); },
    text: "夜里整理书柜，一沓没有邮戳的信从旧卷宗里滑出来。信是许多年前一位被调离的干部写的，反映当年那批救济款去向不明。\n那时为了稳住局面，你把信压了下来，只在内部会上点了两句。后来那人调走，事情也就不了了之。\n如今写信的人住在{HOME}乡下，据说身体不大好。信纸已经发黄，落款处的名字还很清楚。",
    choices: [
      { t: "重新审查，依法依规纠正", d: "把旧卷宗调出来，一笔一笔核对。", fx: { integrity: 4, achievement: 2 },
        v9: { conf: { id: "letters", choice: "reopen", text: "对旧案重新审查、依法纠正。", resolved: false, tags: ["旧案", "纠正"], stage: "chosen" }, chron: { cat: "忏悔", title: "重审旧案", text: "调阅当年救济款旧卷宗，决定重新审查。", tags: ["旧案", "担当"], ch: 7 }, ledger: { type: "confession", title: "旧案重审", text: "对当年压下的救济款问题重新审查。", tags: ["忏悔", "纠正"] }, schedule: { pid: "v9-confess-letters-2", after: 4, meta: { branch: "reopen" } } } },
      { t: "找到当事人家庭，先做补救", d: "先把人找到，把欠下的补上。", fx: { family: 2, integrity: 3 },
        v9: { conf: { id: "letters", choice: "compensate", text: "寻找当事人家庭，先行补救。", resolved: false, tags: ["旧案", "补救"], stage: "chosen" }, chron: { cat: "忏悔", title: "寻访当事人家属", text: "因当年旧案，派人寻访当事人家属。", tags: ["旧案", "补救"], ch: 7 }, schedule: { pid: "v9-confess-letters-2", after: 3, meta: { branch: "compensate" } } } },
      { t: "推动制度整改，不让这样的事再发生", d: "堵住当年漏掉的那道口子。", fx: { integrity: 3, competence: 2 },
        v9: { conf: { id: "letters", choice: "reform", text: "推动制度整改，堵住救济款监管漏洞。", resolved: false, tags: ["旧案", "制度"], stage: "chosen" }, chron: { cat: "忏悔", title: "制度整改", text: "从旧案里查漏洞，推动救济款公开与回访制度。", tags: ["旧案", "制度"], ch: 7 }, schedule: { pid: "v9-confess-letters-2", after: 3, meta: { branch: "reform" } } } },
      { t: "只作内部处理，不对外公开", d: "事情过去这么多年，再翻出来牵扯太广。", fx: { reputation: -1, integrity: -2 },
        v9: { conf: { id: "letters", choice: "internal", text: "只在内部处理，不公开旧案。", resolved: false, tags: ["旧案", "避讳"], stage: "chosen" }, chron: { cat: "忏悔", title: "内部处理", text: "对旧信反映的问题只在内部作了处理。", tags: ["旧案"], ch: 7 }, regret: { text: "那沓没有寄出的信，你最终还是压回了抽屉。", w: 4, tag: "letters" } } },
      { t: "不再追究，当时有当时的难处", d: "局面刚稳，不能再起波澜。", fx: { reputation: 1, integrity: -4, trust: -1 },
        v9: { conf: { id: "letters", choice: "drop", text: "决定不再追究旧事。", resolved: true, tags: ["旧案", "放下"], stage: "closed" }, chron: { cat: "忏悔", title: "不再追究", text: "决定不再追究当年救济款旧事。", tags: ["旧案", "抉择"], ch: 7 }, regret: { text: "你告诉自己当时有当时的难处，可那沓信还在抽屉里。", w: 5, tag: "letters" }, flag: "letters_dropped" } }
    ]
  });
  def({
    id: "v9-confess-letters-2", cat: "忏悔抉择", theme: "memory", title: "旧案的后续",
    kicker: "旧案 · 后续", once: true, cooldown: 0, priority: 5, scheduledOnly: true,
    when: function () { return true; },
    bind: function (c, it) {
      var b = (it && it.meta && it.meta.branch) || ((c.st.conf.filter(function (x) { return x.scene === "v9-confess-letters"; })[0] || {}).choice) || "reopen";
      it._b = b;
      return { NAME: b === "compensate" ? "那户人家的老母亲" : (b === "reform" ? "乡镇财政所的会计" : "写信的老同志"),
        PLACE: (b === "reform" ? "各乡镇" : (b === "compensate" ? "乡下" : "城里")) };
    },
    text: "几个月后，有了回音。\n{NAME}托人带话来。当年的事，有人记得，也有人不愿再提。\n翻旧账从来不是把纸面翻过来那么简单——它要动到活人的日子，也要动到你自己当年签下的字。\n夜里你把调查材料又看了一遍，在最后一页空白处，写下了自己的名字。",
    choices: [
      { t: "把结果向当事人当面说清楚", d: "对错都要有个交代。", fx: { integrity: 3, trust: 2 },
        v9: { chron: { cat: "忏悔", title: "当面交代", text: "旧案有了结果，向{NAME}当面说明。", tags: ["忏悔", "交代"], ch: 7 }, mem: { k: "交代", t: "你亲自去说明了旧案的处理结果。", w: 3 }, ledger: { type: "confession", title: "旧案交代", text: "向当事方说明了旧案处理结果。", tags: ["忏悔", "交代"], status: "resolved" }, arc: { id: "justice", step: 2, flags: { face: true } }, regretDone: "letters" } },
      { t: "按程序公开结果，接受评议", d: "让制度来收尾，而不是靠个人情面。", fx: { reputation: 2, integrity: 2 },
        v9: { chron: { cat: "忏悔", title: "公开结果", text: "将旧案结果按程序公开，接受评议。", tags: ["忏悔", "公开"], ch: 7 }, ledger: { type: "confession", title: "旧案公开", text: "旧案处理结果按程序公开。", tags: ["忏悔", "公开"], status: "resolved" }, arc: { id: "justice", step: 2, flags: { public: true } }, regretDone: "letters" } },
      { t: "此事到此为止，不必再翻", d: "能做的已经做了，再多说只会伤人。", fx: { trust: -1 },
        v9: { chron: { cat: "忏悔", title: "止于此处", text: "旧案后续未再公开，止于内部。", tags: ["忏悔", "未尽"], ch: 7 }, regret: { text: "旧案虽有回音，却没能给所有人一个明白。", w: 3, tag: "letters" } } }
    ]
  });
  def({
    id: "v9-confess-project", cat: "忏悔抉择", theme: "town", title: "那项没有验收的工程",
    kicker: "深夜 · 失误", cooldown: 48, weight: 1.6,
    when: function (c) { return years(c) >= 3 && !c.st.conf.some(function (x) { return x.scene === "v9-confess-project"; }); },
    text: "当年抢工期的那座桥，如今护栏已经锈了。通车没两年，桥面就出现了裂缝。\n当时你拍板压缩了监理环节，只为赶在汛期前拿出“献礼工程”。后来维修款从别的项目里挪了过来，账面上看不出痕迹，但你知道那笔钱本该用在别处。\n今天路过桥头，看见放学的孩子从桥上跑过，你的脚步停了一下。",
    choices: [
      { t: "主动报告问题，承担当年决策责任", d: "把当年的会议记录找出来，一并交上去。", fx: { integrity: 4, reputation: -1 },
        v9: { conf: { id: "project", choice: "own", text: "就旧工程问题主动报告并承担责任。", resolved: true, tags: ["工程", "担责"] }, chron: { cat: "忏悔", title: "为旧工程担责", text: "主动报告当年抢工期造成的桥梁质量问题。", tags: ["工程", "担责"], ch: 7 }, ledger: { type: "confession", title: "工程担责", text: "承认当年压缩监理的决策失误。", tags: ["忏悔", "担责"], status: "resolved" }, regretDone: "project" } },
      { t: "先组织专业检测，拿出整改方案", d: "先对桥上的行人负责。", fx: { competence: 2, integrity: 2, achievement: 1 },
        v9: { conf: { id: "project", choice: "fix", text: "先检测桥梁，拿出整改方案。", resolved: true, tags: ["工程", "补救"] }, chron: { cat: "忏悔", title: "检测旧桥", text: "组织对当年修建的桥梁重新检测并整改。", tags: ["工程", "补救"], ch: 7 }, schedule: { pid: "v9-confess-project-2", after: 3, meta: {} } } },
      { t: "查清当年责任，补齐被挪用的资金", d: "账要平，心也要平。", fx: { integrity: 3, finance: -1 },
        v9: { conf: { id: "project", choice: "fund", text: "查清旧工程责任，补齐被挪用资金。", resolved: true, tags: ["工程", "资金"] }, chron: { cat: "忏悔", title: "补齐旧账", text: "补齐当年挪用于桥梁维修的资金。", tags: ["工程", "资金"], ch: 7 }, ledger: { type: "confession", title: "工程补账", text: "追补被挪用的工程维修资金。", tags: ["忏悔", "工程"], status: "resolved" }, regretDone: "project" } },
      { t: "事情已经过去，别再节外生枝", d: "一提，牵扯的人太多。", fx: { reputation: 1, integrity: -3 },
        v9: { chron: { cat: "忏悔", title: "旧桥无言", text: "当年抢赶工期的桥梁问题没有主动提及。", tags: ["工程", "回避"], ch: 7 }, regret: { text: "那座桥上的裂缝，你每次路过都绕开看。", w: 4, tag: "project" }, flag: "project_avoid" } }
    ]
  });
  def({
    id: "v9-confess-project-2", cat: "忏悔抉择", theme: "town", title: "整改验收那天",
    kicker: "整改 · 回访", once: true, cooldown: 0, priority: 5, scheduledOnly: true,
    when: function () { return true; },
    text: "检测报告出来了：桥梁主体尚可，但伸缩缝和护栏必须更换。施工队进场那天，周围的居民围过来看。\n一位老人认得你，问：“这桥当年是不是您修的？”\n旁边的人替你打圆场，说领导今天只是来看看进度。老人“哦”了一声，转身走了。",
    choices: [
      { t: "追上去，把当年的事如实讲清楚", d: "认下当年抢工期的事，不推给别人。", fx: { trust: 3, integrity: 3 },
        v9: { chron: { cat: "忏悔", title: "桥头的回答", text: "向居民如实承认当年赶工期的问题。", tags: ["工程", "坦白"], ch: 7 }, ledger: { type: "confession", title: "桥头坦白", text: "向桥边居民承认当年压缩工期的失误。", tags: ["忏悔", "工程"], status: "resolved" }, mem: { k: "坦白", t: "你在桥头向居民认了当年的错。", w: 3 } } },
      { t: "让施工队立下公示牌，写明工期与责任单位", d: "话让石头说，比嘴上的检讨长久。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "忏悔", title: "公示牌", text: "在整改桥梁旁立公示牌，写明责任单位与工期。", tags: ["工程", "制度"], ch: 7 }, ledger: { type: "decision", title: "桥头公示", text: "整改工程实行现场公示与责任追溯。", tags: ["工程", "制度"] } } },
      { t: "点点头，没承认也没否认", d: "有些场合，沉默是安全的选择。", fx: { reputation: 1 },
        v9: { chron: { cat: "忏悔", title: "沉默", text: "面对居民追问，没有正面回答旧桥旧事。", tags: ["工程", "沉默"], ch: 7 }, regret: { text: "老人问“这桥是不是您修的”时，你没有回答。", w: 3, tag: "project" } } }
    ]
  });
  def({
    id: "v9-confess-crowd", cat: "忏悔抉择", theme: "street", title: "被清走的菜摊",
    kicker: "街面 · 两难", cooldown: 42, weight: 1.5,
    when: function (c) { return years(c) >= 1; },
    text: "那年为了迎检，你拍板把东街的早市一夜之间清走了。街面确实干净了，检查也过了。\n后来你才知道，卖豆腐的老周家唯一的孩子那学期没交上学费，几个摊位一夜断了生计，有人到现在见你还绕着走。\n新的农贸市场已经建好，摊位费比过去高。市场管理所的人问你：要不要给老摊户留几个减租的位置？",
    choices: [
      { t: "给老摊户留出减租摊位，公开名单", d: "把当年的账补回来，多少人受益写清楚。", fx: { popularity: 3, finance: -1, trust: 2 },
        v9: { chron: { cat: "忏悔", title: "补摊", text: "为当年被清退的早市摊户留出减租摊位。", tags: ["民生", "补救"], ch: 7 }, ledger: { type: "confession", title: "早市补摊", text: "对当年被清理的摊户作出减租安置。", tags: ["民生", "补救"], status: "resolved" }, regret: { text: "东街早市清走那夜，你没想到老周家的学费。", w: 2, tag: "crowd" }, regretDone: true } },
      { t: "按统一标准招租，不搞特殊", d: "规矩就是规矩。", fx: { reputation: 1 },
        v9: { chron: { cat: "忏悔", title: "一视同仁", text: "新市场按统一标准招租，未特别照顾旧摊户。", tags: ["民生", "规矩"], ch: 7 }, regret: { text: "规矩没错，可老周家的豆腐摊再没回来。", w: 3, tag: "crowd" } } },
      { t: "去东街走走，听听摊户现在怎么说", d: "先听，再决定。", fx: { popularity: 2, trust: 1 },
        v9: { chron: { cat: "忏悔", title: "重回东街", text: "走访东街旧摊户，听他们讲清市之后的难处。", tags: ["民生", "走访"], ch: 7 }, local: { key: "home", t: "东街早市清退后，摊户生计受损" }, promise: { who: "东街摊户", text: "替东街被清退摊户找个安身摊位", years: 2, tag: "crowd" } } }
    ]
  });
  def({
    id: "v9-confess-friend", cat: "忏悔抉择", theme: "office", title: "夹在中间的那份材料",
    kicker: "派系 · 故人", cooldown: 48, weight: 1.5,
    when: function (c) { return c.close.length > 0 && years(c) >= 2; },
    text: "一份关于{NAME}的匿名材料转到你桌上。内容有真有假，但足够让他停职配合调查一段时间。\n你知道他背后那些人一直盯着他的位子，也知道这时候把材料压下来，将来查起来你也脱不了干系。\n桌上电话响了，是{NAME}打来的。他第一句问的是：“你信吗？”",
    choices: [
      { t: "按程序办理，同时给他请一位知情律师", d: "不徇私，也不落井下石。", fx: { integrity: 3, peers: -1 },
        v9: { chron: { cat: "派系", title: "程序与故人", text: "{NAME}被反映问题，你按程序办理并保障其申辩权利。", tags: ["派系", "原则"], ch: 4 }, ledger: { type: "confession", title: "故人材料", text: "对{NAME}的问题按程序处理，未私下压案。", tags: ["派系", "原则"], status: "resolved" }, mem: { k: "没有落井下石", t: "他说，虽然被查，但你没在背后递过刀子。", w: 3 }, regret: { text: "{NAME}被调查时，你没能当面把那句“我信”说出口。", w: 2, tag: "friend" } } },
      { t: "把材料压下来，私下提醒他早做安排", d: "朋友一场，先保人再说。", fx: { integrity: -3, trust: 2 },
        v9: { chron: { cat: "派系", title: "私下压案", text: "将关于{NAME}的材料压下并私下通气。", tags: ["派系", "徇私"], ch: 4 }, ledger: { type: "confession", title: "压下材料", text: "为故人压下反映材料。", tags: ["派系", "徇私"], status: "open" }, mem: { k: "人情", t: "你替他把那份材料压了下来。", w: 4 }, regret: { text: "替{NAME}压下的那份材料，成了你后来睡不安稳的缘由。", w: 3, tag: "friend" } } },
      { t: "把材料交上去，回避表态", d: "谁也不得罪。", fx: { reputation: 1, trust: -2 },
        v9: { chron: { cat: "派系", title: "回避", text: "{NAME}的材料上交后，你选择了回避表态。", tags: ["派系", "回避"], ch: 4 }, mem: { k: "冷眼", t: "他在最难的时候，没有等到你一句话。", w: -3 } } }
    ]
  });
  def({
    id: "v9-confess-chance", cat: "忏悔抉择", theme: "night", title: "条件最合适的那次提拔",
    kicker: "机会 · 原则", cooldown: 48, weight: 1.3,
    when: function (c) { return years(c) >= 2; },
    text: "考察组下来之前，有人托话给你：只要在某个项目的表态上松一松口，这次提拔的名额就是你的。\n你的资历、考核、民主测评都够了，唯一卡着的就是那次会上的态度。\n夜里在办公室坐到很晚，桌上的水和文件都凉了。",
    choices: [
      { t: "不拿原则换位子，该怎么说还怎么说", d: "这一次上不去，下一次再说。", fx: { integrity: 4, achievement: -1 },
        v9: { chron: { cat: "仕途", title: "不换", text: "拒绝以项目表态换取提拔机会。", tags: ["原则", "仕途"], ch: 4 }, ledger: { type: "decision", title: "原则与机会", text: "拒绝拿关键表态交换晋升名额。", tags: ["原则"] } } },
      { t: "含糊其辞，先过了这一关", d: "位子上去了，以后还能补。", fx: { achievement: 2, integrity: -3 },
        v9: { chron: { cat: "仕途", title: "交换", text: "在项目表态上留了余地，换取了提拔机会。", tags: ["妥协", "仕途"], ch: 4 }, ledger: { type: "confession", title: "拿原则换机会", text: "以含糊表态换取晋升名额。", tags: ["妥协", "忏悔"] }, regret: { text: "那次提拔之后，你在会上再没把硬话说到底过。", w: 4, tag: "chance" } } },
      { t: "直接向组织说明有人递话", d: "把桌子掀开，让大家看看底下是什么。", fx: { integrity: 4, peers: -2, reputation: 1 },
        v9: { chron: { cat: "仕途", title: "拒递话", text: "向组织报告有人以提拔名额递话。", tags: ["原则", "举报"], ch: 4 }, ledger: { type: "decision", title: "报告递话", text: "将递话情况向组织如实报告。", tags: ["原则"] }, mem: { k: "硬气", t: "有人说你不识抬举，也有人暗自佩服。", w: 2 } } }
    ]
  });

  /* ============ 三、文学特殊场景 ============ */
  def({
    id: "v9-scene-first", cat: "仕途组织", theme: "office", title: "第一次坐在这个位子上",
    kicker: "履新 · 第一日", once: true, cooldown: 0, priority: 3,
    when: function (c) { return (c.G.history || []).length >= 2 || years(c) >= 1; },
    text: "报到那天的办公室还留着上一任的痕迹：半盒茶叶，一本翻旧的通讯录，窗台上两盆没人浇水的绿萝。\n通讯员把一摞待批的文件放在桌角，轻声说：“都等着您看。”\n你翻到第一页，签批栏空着。笔尖悬了一会儿，才落下自己的名字。",
    choices: [
      { t: "先把前任留下的文件和未办事项理一遍", d: "新官理旧账，从看清开始。", fx: { competence: 2 },
        v9: { chron: { cat: "仕途", title: "履新第一日", text: "到任后先清理旧文件与未办事项。", tags: ["履新", "交接"], ch: 1 }, mem: { k: "起点", t: "你写字的样子比上一任慢，但每个字都看清了才落笔。", w: 2 } } },
      { t: "叫来各科室负责人，一个个见一面", d: "先把人认全。", fx: { peers: 2 },
        v9: { chron: { cat: "仕途", title: "逐个见面", text: "到任第一天与各科室负责人逐个见面。", tags: ["履新"], ch: 1 } } },
      { t: "去门口站一会儿，看来办事的群众", d: "先看看这栋楼外面是什么样子。", fx: { popularity: 2 },
        v9: { chron: { cat: "仕途", title: "门口一瞥", text: "到任第一天在办公楼门口看群众办事。", tags: ["履新", "群众"], ch: 1 }, local: { key: "home", t: "履新首日，办公楼门前排队办事的人很多" } } }
    ]
  });
  def({
    id: "v9-scene-crowd", cat: "基层民生", theme: "field", title: "院坝里的那个问题",
    kicker: "走访 · 群众", cooldown: 30, weight: 1.5,
    when: function (c) { return years(c) >= 1; },
    text: "你在村口院坝坐下，群众围了半圈。有人问补贴什么时候到，有人问那条断头路什么时候修。\n一个穿旧胶鞋的老人挤到前面：“领导，我不问别的，就问我去年反映的危房，还管不管？”\n院坝里一下静了。陪同的乡镇干部朝你使眼色，意思是这个场合不好当场答应。",
    choices: [
      { t: "当场记下，留下自己的联系方式", d: "答应的事，回头得有人认。", fx: { popularity: 2, trust: 1 },
        v9: { chron: { cat: "群众", title: "院坝承诺", text: "在村口院坝记下老人反映的危房问题并留下联系方式。", tags: ["群众", "承诺"], ch: 2 }, promise: { who: "院坝里的老人", text: "核实并处理老人反映的危房问题", years: 1, tag: "crowd" }, local: { key: "home", t: "院坝走访记下危房问题" } } },
      { t: "让乡镇先核查，一个月内给答复", d: "按程序办，但要有期限。", fx: { competence: 1 },
        v9: { chron: { cat: "群众", title: "限期核查", text: "要求乡镇一个月内核查危房问题并答复群众。", tags: ["群众", "程序"], ch: 2 }, promise: { who: "院坝里的老人", text: "一个月内答复危房核查结果", years: 1, tag: "crowd" } } },
      { t: "安慰几句，说会带回去研究", d: "会场的规矩，不当场表态。", fx: { reputation: 1 },
        v9: { chron: { cat: "群众", title: "带回去研究", text: "院坝会上未当场答复危房问题，只称带回研究。", tags: ["群众", "回避"], ch: 2 }, regret: { text: "院坝里那句“还管不管”，你只回了“研究研究”。", w: 2, tag: "crowd" } } }
    ]
  });
  def({
    id: "v9-scene-night", cat: "日常政务", theme: "night", title: "办公楼里只剩这一盏灯",
    kicker: "深夜 · 独处", cooldown: 24, weight: 1.2,
    when: function (c) { return c.G.stats.health < 70 || years(c) >= 2; },
    text: "十一点半，走廊尽头只剩下你办公室的灯。\n白天会上定的几件事，落在纸上只有几行字，背后牵着多少人的饭碗、多少户人家的冬天。你揉揉眼睛，把改过的地方又看了一遍。\n窗外大院里，门卫室的灯还亮着。",
    choices: [
      { t: "再看一遍，确认无漏再签", d: "签下去就是责任。", fx: { competence: 2, health: -2 },
        v9: { chron: { cat: "日常", title: "深夜签批", text: "深夜逐字复核文件后才签批。", tags: ["深夜", "尽责"], ch: 7 } } },
      { t: "合上文件，明天一早再处理", d: "身子也是公家的本钱。", fx: { health: 2 },
        v9: { chron: { cat: "日常", title: "熄灯", text: "深夜合上文件，留待次日处理。", tags: ["深夜", "节制"], ch: 7 } } },
      { t: "下楼和门卫老同志聊两句", d: "听听不在汇报里的真话。", fx: { popularity: 2, energy: 2 },
        v9: { chron: { cat: "日常", title: "门卫室", text: "深夜下楼与门卫聊天，听到几句机关里的实情。", tags: ["深夜", "基层"], ch: 2 }, local: { key: "home", t: "深夜门卫室听来的几句实情" } } }
    ]
  });
  def({
    id: "v9-scene-mentor-clash", cat: "人物关系", theme: "office", title: "与老领导的那次分歧",
    kicker: "恩师 · 争论", cooldown: 36, weight: 1.6,
    when: function (c) { return c.close.some(function (x) { return x.role === "老领导"; }) && years(c) >= 2; },
    bind: function (c) {
      var b = c.close.filter(function (x) { return x.role === "老领导"; })[0];
      if (!b) return null; return { NPC_ID: b.n.id, NAME: b.n.name, TITLE: b.n.title || "老领导", ROLE: "老领导" };
    },
    text: "你提出要把那项拖了多年的改革往前推，{NAME}在电话里沉默了很久，最后说：“你是我一手带出来的，我不拦你。但你要想清楚，这一步迈出去，退不回来。”\n他讲的难处你都懂，可你也知道他上次这样劝人，是多年前一次错过时机的事。\n挂了电话，你在本子上写下两行字，又划掉了一行。",
    choices: [
      { t: "登门把道理讲透，争取他的理解", d: "不绕开他，也不敷衍他。", fx: { peers: 2, integrity: 1 },
        v9: { chron: { cat: "争论", title: "登门", text: "为改革方案登门向{NAME}说明，争取理解。", tags: ["恩师", "改革"], ch: 3 }, mem: { k: "长谈", t: "那晚你们谈到很晚，他最后说：路是你自己的。", w: 3 }, arc: { id: "mentor_arc", step: 1, flags: { talk: true } } } },
      { t: "坚持推进，按程序提交会议讨论", d: "对错让会上的人一起评。", fx: { competence: 2, peers: -1 },
        v9: { chron: { cat: "争论", title: "上会", text: "未采纳{NAME}的劝阻，将改革方案提交会议。", tags: ["恩师", "分歧"], ch: 3 }, mem: { k: "分歧", t: "你没有听他的劝，把方案直接上了会。", w: 2 }, arc: { id: "mentor_arc", step: 1, flags: { insist: true } } } },
      { t: "暂缓一步，再等等时机", d: "也许他是对的。", fx: { peers: 1, achievement: -1 },
        v9: { chron: { cat: "争论", title: "暂缓", text: "听从{NAME}的劝告，暂缓了改革方案。", tags: ["恩师", "退让"], ch: 3 }, mem: { k: "暂缓", t: "你听了他的话，把方案压了下来。", w: 2 }, arc: { id: "mentor_arc", step: 1, flags: { defer: true } } } }
    ]
  });
  def({
    id: "v9-scene-apology", cat: "忏悔抉择", theme: "meeting", title: "公开检讨",
    kicker: "会议 · 担责", cooldown: 40, weight: 1.2,
    when: function (c) { return years(c) >= 2 && (c.st.regrets.length > 0 || c.G.stats.integrity < 60); },
    text: "会上有人提到去年那件事。会议室里空气发紧，所有人都等着看你怎么说。\n按惯例，这种时候可以说“教训深刻、举一反三”，把责任分到几个环节上去。\n你翻开笔记本，第一页写着那天现场看到的几句话。",
    choices: [
      { t: "不绕弯子，当着大家认下自己的责任", d: "哪一步是我拍的板，就说哪一步。", fx: { integrity: 4, reputation: -1, trust: 3 },
        v9: { chron: { cat: "忏悔", title: "公开检讨", text: "在会议上就旧事公开认领自身责任。", tags: ["检讨", "担责"], ch: 4 }, ledger: { type: "confession", title: "公开认责", text: "会上公开检讨并认领决策责任。", tags: ["忏悔", "公开"] }, regretDone: true } },
      { t: "讲清问题，也讲清下一步怎么改", d: "认错之后，得有改法。", fx: { competence: 2, integrity: 2 },
        v9: { chron: { cat: "忏悔", title: "会上整改", text: "会上说明旧事经过并提出整改措施。", tags: ["检讨", "整改"], ch: 4 }, ledger: { type: "decision", title: "会上整改", text: "就旧事提出具体整改办法。", tags: ["整改"] } } },
      { t: "按材料照本宣科，把话说圆", d: "会上过得去就行。", fx: { reputation: 1 },
        v9: { chron: { cat: "忏悔", title: "照本宣科", text: "会上按既定材料作了表态。", tags: ["检讨", "形式"], ch: 4 }, regret: { text: "那次公开检讨，你说的是稿子，不是心里话。", w: 2, tag: "apology" } } }
    ]
  });
  def({
    id: "v9-scene-retirelife", cat: "家庭私人", theme: "home", title: "退下来以后",
    kicker: "退休 · 日常", cooldown: 60, weight: 1.1,
    when: function (c) { return c.age >= 55 || (c.G.retirePlan && c.G.retirePlan.sealed); },
    text: "不用再去单位了。早晨的院子里，老同事下棋的声音传进来。你把多年没翻的书找出来，发现书页已经发脆。\n有人上门请你“发挥余热”去协会挂名，也有人托你给现任领导递句话。{SPOUSE}在一旁择菜，头也不抬地说：“你自己看着办。”\n阳台上那盆绿萝，你终于想起来浇水了。",
    choices: [
      { t: "读书写字，把过去的事记下来", d: "不写给别人看，写给家里和孩子。", fx: { family: 2, health: 1 },
        v9: { chron: { cat: "晚年", title: "退下来以后", text: "退休后读书写字，开始整理过往笔记。", tags: ["退休", "晚年"], ch: 9 }, promise: { who: "", text: "把这辈子的经历整理成文字留给后人", years: 2, tag: "memoir" } } },
      { t: "只帮人办些实在事，不挂名、不递话", d: "退下来也要有个退下来的样子。", fx: { integrity: 2, popularity: 1 },
        v9: { chron: { cat: "晚年", title: "不挂名", text: "退休后婉拒协会挂名与递话请托。", tags: ["退休", "清白"], ch: 9 }, ledger: { type: "decision", title: "退休不挂名", text: "谢绝退休后的挂名与说情。", tags: ["退休"] } } },
      { t: "多陪陪家里人，补上这些年欠下的日子", d: "孩子都大了，能陪一天是一天。", fx: { family: 4, bond: 2 },
        v9: { chron: { cat: "晚年", title: "补日子", text: "退休后把时间留给家人。", tags: ["退休", "家庭"], ch: 9 }, bond: 4 } }
    ]
  });
  def({
    id: "v9-scene-revisit", cat: "地方治理", theme: "village", title: "许多年后，又回到这里",
    kicker: "故地 · 重游", cooldown: 50, weight: 1.5,
    when: function (c) {
      var h = (c.st.local.home && c.st.local.home.hist) || [];
      return h.length >= 2;
    },
    text: "车拐下省道，路边的白杨已经不是当年的粗细。\n这里曾是你工作过的地方，如今办公楼换了新牌子，对面开了家小超市。\n当年一起啃馒头的同事有的退了，有的调走了，也有的已经不在了。路边一个卖青菜的中年人认出你，愣了一会儿，喊了一声你的旧职务。",
    choices: [
      { t: "停下车，去老街区走一走", d: "看看当年定下的事，今天变成了什么模样。", fx: { popularity: 2 },
        v9: { chron: { cat: "地方", title: "故地重游", text: "回到曾工作过的地方，在街区与旧人攀谈。", tags: ["重游", "地方"], ch: 9 }, local: { key: "home", t: "多年后重游故地，与旧识在街头交谈" } } },
      { t: "去当年的老家属院，看看还在的老人", d: "有人还记着当年的旧事。", fx: { trust: 2, family: 1 },
        v9: { chron: { cat: "地方", title: "老家属院", text: "重访老家属院，探望还住在那里的老同志。", tags: ["重游", "故人"], ch: 9 }, mem: { k: "重逢", t: "多年后你还记得回来看他们。", w: 2 } } },
      { t: "只在车里坐一会儿，就赶回程", d: "有些地方，看过一眼就够了。", fx: { energy: 1 },
        v9: { chron: { cat: "地方", title: "车窗一瞥", text: "路过曾工作的地方，只在车里看了一会儿。", tags: ["重游"], ch: 9 } } }
    ]
  });
  def({
    id: "v9-scene-reunion", cat: "人物关系", theme: "reunion", title: "老同事重逢",
    kicker: "重逢 · 旧人", cooldown: 36, weight: 1.4,
    when: function (c) { return (c.G.history || []).length >= 2 && c.close.length > 0; },
    bind: function (c) { var x = c.close[0]; return { NPC_ID: x.n.id, NAME: x.n.name, ROLE: x.role }; },
    text: "在省城开会的间隙，有人在大厅里叫住了你。一回头才认出是{NAME}——头发白了些，背也有些驼，笑起来还是老样子。\n他说退休后帮着带孙子，偶尔翻起当年一起熬夜材料的照片，还念起你的名字。\n“那时候你脾气倔，我们都说你要吃亏。”他笑着说，“现在看，你还真没变。”",
    choices: [
      { t: "推掉晚上的应酬，和他吃一顿饭", d: "有些饭，错过就没有下一顿。", fx: { family: 2, trust: 2, energy: -2 },
        v9: { chron: { cat: "故人", title: "重逢", text: "与老同事{NAME}重逢并一起吃了顿饭。", tags: ["重逢", "故人"], ch: 9 }, mem: { k: "重逢", t: "多年后重逢，你们聊起当年熬夜写材料的日子。", w: 3 }, rel: { like: 4, trust: 3 } } },
      { t: "留个新号码，约好改日登门", d: "把联系续上。", fx: { peers: 1 },
        v9: { chron: { cat: "故人", title: "续上联系", text: "与老同事{NAME}重逢，互留了联系方式。", tags: ["重逢"], ch: 9 }, mem: { k: "重逢", t: "重逢时你留了新的号码。", w: 2 }, rel: { like: 2 } } },
      { t: "寒暄几句，赶下一场会", d: "时间不由自己。", fx: { achievement: 1 },
        v9: { chron: { cat: "故人", title: "匆匆一叙", text: "与老同事{NAME}在会场匆匆一叙。", tags: ["重逢", "匆忙"], ch: 9 }, mem: { k: "匆忙", t: "那次重逢只说了几句话。", w: 1 } } }
    ]
  });
  def({
    id: "v9-scene-letter", cat: "家庭私人", theme: "home", title: "家里来的信",
    kicker: "家书 · 牵挂", cooldown: 30, weight: 1.2,
    when: function (c) { return c.kids.length > 0; },
    bind: function (c) {
      var k = c.kids[0]; var age = (typeof kidAge === "function") ? kidAge(k) : null;
      if (age == null) age = Math.max(1, c.absY() - (k.birth || c.absY()));
      return { NAME: k.name || "孩子", KAGE: String(age) };
    },
    text: "家里寄来一封信，字迹歪歪扭扭：{NAME}在学校拿了奖状，问家里什么时候能团圆。\n信纸背面用蜡笔画了一栋房子，房子边上有个人影，旁边歪歪扭扭写着“早点回家”。\n你把信折好，夹进随身带着的笔记本里。",
    choices: [
      { t: "这个周末回去，陪孩子吃顿饭", d: "文件可以带回家看，孩子的奖状不能等。", fx: { family: 3, energy: -2 },
        v9: { chron: { cat: "家事", title: "周末回家", text: "收到家书，周末回家陪{NAME}吃饭。", tags: ["家庭", "孩子"], ch: 9 }, bond: 3, promise: { who: "{NAME}", text: "这个周末回家陪{NAME}，以后少失约", years: 1, tag: "family" } } },
      { t: "打个电话回去，让孩子把奖状念给你听", d: "看不见人，听听声音也好。", fx: { family: 2 },
        v9: { chron: { cat: "家事", title: "电话里的奖状", text: "给家里打电话，听{NAME}念了奖状。", tags: ["家庭", "孩子"], ch: 9 }, bond: 2 } },
      { t: "让秘书买件文具寄回去，附张纸条", d: "把话写在纸上。", fx: { family: 1, achievement: 1 },
        v9: { chron: { cat: "家事", title: "寄回的文具", text: "托人给{NAME}寄去文具和一张纸条。", tags: ["家庭", "孩子"], ch: 9 }, bond: 1 } }
    ]
  });

  /* ============ 四、跨年代故事线 ============ */
  def({
    id: "v9-arc-justice", cat: "历史特殊", theme: "memory", title: "迟来的那封信",
    kicker: "旧事 · 复查", cooldown: 0, weight: 3.2,
    when: function (c) {
      var a = c.st.arcs.justice; return years(c) >= 3 && (!a || !a.step) && !c.st.seen["v9-arc-justice"];
    },
    bind: function (c) { return { NAME: "当年被调走的干部 老秦", PLACE: c.G.home || "原籍" }; },
    text: "信访办转来一封信，字迹颤抖，是{NAME}写的。\n许多年前，他因反映基层虚报数据被调离岗位，此后一直背着处分。如今退休多年，他在信里问：当年的情况，还能不能重新查一查？\n信末有一行小字：“如不方便，就当我没写过。我今年七十三了，等不了太久了。”",
    choices: [
      { t: "调出当年卷宗，正式复查", d: "查清楚，不管结论向着谁。", fx: { integrity: 4, reputation: 1 },
        v9: { chron: { cat: "旧案", title: "复查旧信", text: "收到{NAME}来信，决定调卷复查多年前的处分。", tags: ["迟来正义", "复查"], ch: 6 }, arc: { id: "justice", step: 1, flags: { reopen: true } }, schedule: { pid: "v9-arc-justice-2", after: 6, meta: { branch: "reopen" } } } },
      { t: "先派人去看望，听听他现在怎么说", d: "先见人，再翻卷。", fx: { family: 2, trust: 2 },
        v9: { chron: { cat: "旧案", title: "走访老秦", text: "派员探望写信反映旧案的{NAME}。", tags: ["迟来正义", "走访"], ch: 6 }, arc: { id: "justice", step: 1, flags: { visit: true } }, schedule: { pid: "v9-arc-justice-2", after: 5, meta: { branch: "visit" } } } },
      { t: "回信说明当年的结论，婉言劝他放下", d: "旧案一翻，牵动的是现在的班子。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "旧案", title: "劝其放下", text: "对{NAME}的复查来信，回信维持原结论。", tags: ["迟来正义", "拒绝"], ch: 6 }, arc: { id: "justice", step: 1, flags: { refuse: true } }, regret: { text: "{NAME}来信问当年的事，你劝他放下。", w: 4, tag: "justice" }, schedule: { pid: "v9-arc-justice-2", after: 6, meta: { branch: "refuse" } } } }
    ]
  });
  def({
    id: "v9-arc-justice-2", cat: "历史特殊", theme: "memory", title: "复查结果",
    kicker: "旧事 · 回音", once: true, cooldown: 0, priority: 4, scheduledOnly: true,
    when: function () { return true; },
    bind: function (c, it) {
      var a = c.st.arcs.justice || {}; var f = a.flags || {};
      var b = (it && it.meta && it.meta.branch) || (f.reopen ? "reopen" : (f.visit ? "visit" : "refuse"));
      it._b = b;
      if (b === "refuse") return null;
      return { NAME: "老秦", PLACE: c.G.home || "原籍", BRANCH: b,
        OUT: b === "reopen" ? "当年反映的情况基本属实，原处分决定予以纠正" : (b === "visit" ? "老人身体已不大好，只反复问一句“组织上还认不认我当年说的话”" : "旧事已无从查起") };
    },
    text: "半年后，复查有了结论：{OUT}。\n{NAME}如今住在{PLACE}老城的一间平房里，屋里最显眼的是墙上发黄的先进工作者奖状。\n听说结论送达那天，他戴上老花镜，把纸从头到尾看了两遍，很久没说话。\n有人来问你的意见：后续怎么处理，要不要公开？",
    choices: [
      { t: "按政策恢复名誉，妥善安排其晚年生活", d: "该还的，一样不能少。", fx: { integrity: 4, popularity: 2 },
        v9: { chron: { cat: "旧案", title: "平反", text: "正式纠正{NAME}的旧处分并恢复名誉。", tags: ["迟来正义", "纠正"], ch: 6 }, arc: { id: "justice", step: 2, flags: { restored: true } }, ledger: { type: "decision", title: "纠正旧处分", text: "纠正{NAME}当年错误处分并恢复名誉。", tags: ["迟来正义"], status: "resolved" }, mem: { k: "公道", t: "迟来的结论送到老人手里，他看了两遍。", w: 4 } } },
      { t: "纠正处分，但不公开，避免牵连当年同事", d: "给老人一个交代，也给旁人留条路。", fx: { integrity: 2, peers: 2 },
        v9: { chron: { cat: "旧案", title: "内部纠正", text: "纠正{NAME}旧处分但未公开。", tags: ["迟来正义", "克制"], ch: 6 }, arc: { id: "justice", step: 2, flags: { quiet: true } }, ledger: { type: "decision", title: "内部纠正", text: "内部纠正旧处分，未公开相关责任。", tags: ["迟来正义"], status: "resolved" } } },
      { t: "只让信访办回一封信，案子不再重提", d: "到此为止，别再翻起浪来。", fx: { reputation: 1, integrity: -3 },
        v9: { chron: { cat: "旧案", title: "一封信的结尾", text: "复查结论未落实，仅由信访办回信了结。", tags: ["迟来正义", "未尽"], ch: 6 }, arc: { id: "justice", step: 2, flags: { done_min: true } }, regret: { text: "{NAME}等了多年的公道，最后只等到一封格式回信。", w: 5, tag: "justice" } } }
    ]
  });
  def({
    id: "v9-justice-aged", cat: "历史特殊", theme: "funeral", title: "一封没有等到答复的信",
    kicker: "旧事 · 迟到", cooldown: 0, weight: 1.5,
    when: function (c) {
      var a = c.st.arcs.justice; return a && a.step === 1 && a.flags && a.flags.refuse && years(c) >= 5;
    },
    text: "又过了几年，信访办转来消息：{NAME}已在去年冬天病逝。\n他留下的遗物里有一只铁皮盒，装着当年写的反映材料、几份申诉信，还有你回的那封劝他放下的信，被平整地压在盒底。\n他的女儿托人带了一句话：“父亲到走都没弄明白，当年到底是谁错了。”\n旧案卷宗就在档案室第三排。",
    choices: [
      { t: "现在重新立案复查，给逝者一个交代", d: "人已经不在了，可事情还在。", fx: { integrity: 4 },
        v9: { chron: { cat: "旧案", title: "身后复查", text: "在{NAME}去世后重新立案复查其多年前反映的问题。", tags: ["迟来正义", "身后"], ch: 9 }, arc: { id: "justice", step: 2, flags: { after_death: true } }, ledger: { type: "confession", title: "身后复查", text: "在当事人去世后启动旧案复查。", tags: ["迟来正义"], status: "resolved" }, regretDone: "justice" } },
      { t: "把铁皮盒里的材料复印一份，亲手还给家属", d: "先让家里人知道，他说的话有人看了。", fx: { family: 2, integrity: 2 },
        v9: { chron: { cat: "旧案", title: "铁皮盒", text: "将{NAME}遗物中的反映材料复印留档并归还家属。", tags: ["迟来正义", "遗物"], ch: 9 }, mem: { k: "遗物", t: "那只铁皮盒里的材料，你让人复印留了档。", w: 3 }, regretDone: "justice" } },
      { t: "事情已经过去，安抚家属即可", d: "再翻出来，大家都难做。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "旧案", title: "人去案息", text: "{NAME}去世后，旧案未再复查。", tags: ["迟来正义", "遗憾"], ch: 9 }, regret: { text: "{NAME}带着那封没有等到答复的信走了。", w: 5, tag: "justice" } } }
    ]
  });
  def({
    id: "v9-arc-mentor-2", cat: "人物关系", theme: "office", title: "老领导的那句话",
    kicker: "恩师 · 多年后", cooldown: 0, weight: 2.8,
    when: function (c) {
      var a = c.st.arcs.mentor_arc;
      if (!a || a.step !== 1) return false;
      if (c.st.seen["v9-arc-mentor-2"]) return false;
      return years(c) - Math.floor(((a.y || c.absY()) - (c.G.startYear || 2000))) >= 2 || c.close.some(function (x) { return x.role === "老领导" && (x.n.status === "retire" || (x.n.age || 0) >= 65); });
    },
    bind: function (c) {
      var b = c.close.filter(function (x) { return x.role === "老领导"; })[0];
      if (!b) return null; var f = (c.st.arcs.mentor_arc && c.st.arcs.mentor_arc.flags) || {};
      return { NPC_ID: b.n.id, NAME: b.n.name, ROLE: "老领导",
        OUT: f.insist ? "你当年没听他的，方案上了会。如今成效和争议都摆在那里。" : (f.defer ? "你当年听了他的，方案压了下来。后来再提起，已错过最好的时候。" : "你当年登门长谈，他最终说了句“路是你自己的”。") };
    },
    text: "{OUT}\n{NAME}如今退下来了，住在城郊的小院里。听说你这些年过得不算轻松，他托人带话，请你过去坐坐。\n院子里种着几畦青菜，他蹲在垄边拔草，见你来了，拍拍手上的土站起来：“来了？屋里坐。”",
    choices: [
      { t: "把这些年的难处和盘托出，听听他的看法", d: "有些话，只能对带过自己的人说。", fx: { competence: 1, trust: 2 },
        v9: { chron: { cat: "故人", title: "小院问策", text: "多年后登门拜访{NAME}，请教这些年遇到的难处。", tags: ["恩师", "重逢"], ch: 8 }, mem: { k: "问策", t: "他听完只说了一句：别把自己弄丢了。", w: 3 }, rel: { like: 4, trust: 4 }, arc: { id: "mentor_arc", step: 2, flags: { close: true } } } },
      { t: "为当年的分歧郑重道个歉", d: "那时候年轻气盛，话没说周全。", fx: { integrity: 3, trust: 2 },
        v9: { chron: { cat: "故人", title: "道歉", text: "为当年与{NAME}的分歧当面致歉。", tags: ["恩师", "道歉"], ch: 8 }, mem: { k: "道歉", t: "他说：我早忘了，你还记着。", w: 3 }, rel: { like: 5, trust: 3 } } },
      { t: "只坐了一会儿，说些客套话便告辞", d: "过去的事，不必再提。", fx: { reputation: 1 },
        v9: { chron: { cat: "故人", title: "院中一坐", text: "登门看望{NAME}，坐了片刻便告辞。", tags: ["恩师", "客套"], ch: 8 }, mem: { k: "客套", t: "那天你走得很早，他站在院门口目送。", w: 1 } } }
    ]
  });
  def({
    id: "v9-arc-youth", cat: "仕途组织", theme: "office", title: "那个年轻人",
    kicker: "干部 · 提拔", cooldown: 0, weight: 2.6,
    when: function (c) {
      if (years(c) < 1 || c.st.seen["v9-arc-youth"]) return false;
      return c.active.some(function (p) { return (+p.age || 40) <= 38; });
    },
    bind: function (c) {
      var ys = c.active.filter(function (p) { return (+p.age || 40) <= 38; });
      var r = S.rnd(c.seed + "youth")(); var n = ys[Math.floor(r * ys.length) % ys.length];
      if (!n) return null;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "年轻干部", ROLE: "年轻干部", NPC_AGE: n.age || 30 };
    },
    text: "{NAME}，{NPC_AGE}岁，{TITLE}。材料写得扎实，下乡镇也不怕沾泥，就是说话直，开会敢顶人。\n这次有个基层正职的空位，有人推荐他，也有人说他“太嫩，压不住阵”。\n他本人并不知情，还在办公室加班改一份调研报告。你把那份报告翻到最后一页，看见他手写的一行批注：“此处数据与群众反映不符，建议再核。”",
    choices: [
      { t: "破格提他下去，让他独当一面", d: "年轻人总要给个台子。", fx: { achievement: 2, peers: -1 },
        v9: { chron: { cat: "仕途", title: "破格提拔", text: "破格将年轻干部{NAME}放到基层正职岗位。", tags: ["干部", "提拔"], ch: 5 }, mem: { k: "知遇", t: "你破格把他放到了独当一面的位子上。", w: 4 }, rel: { like: 6, trust: 4 }, arc: { id: "youth_arc", step: 1, flags: { promoted: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-youth-2", after: 30, meta: { npcId: "{NPC_ID}" } } } },
      { t: "先放到副职锻炼两年再说", d: "稳一稳，对他也好。", fx: { competence: 1 },
        v9: { chron: { cat: "仕途", title: "压担锻炼", text: "安排{NAME}先任副职锻炼。", tags: ["干部", "培养"], ch: 5 }, mem: { k: "栽培", t: "你把他放在副职上先磨两年。", w: 2 }, arc: { id: "youth_arc", step: 1, flags: { deputy: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-youth-2", after: 24, meta: { npcId: "{NPC_ID}" } } } },
      { t: "把机会给了更稳妥的另一位", d: "眼下经不起试错。", fx: { peers: 1, achievement: 1 },
        v9: { chron: { cat: "仕途", title: "稳妥之选", text: "未提拔{NAME}，另选了更资深的干部。", tags: ["干部", "取舍"], ch: 5 }, mem: { k: "错过", t: "那次提拔没有轮到他，他照旧加班改报告。", w: -1 }, arc: { id: "youth_arc", step: 1, flags: { passed: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-youth-2", after: 30, meta: { npcId: "{NPC_ID}" } } } }
    ]
  });
  def({
    id: "v9-arc-youth-2", cat: "仕途组织", theme: "meeting", title: "后来，他站到了你的对面",
    kicker: "干部 · 多年后", once: true, cooldown: 0, priority: 4, scheduledOnly: true,
    when: function () { return true; },
    bind: function (c, it) {
      var a = c.st.arcs.youth_arc || {}, f = a.flags || {};
      var id = (it && it.meta && it.meta.npcId) || f.npcId;
      var n = id && typeof findNpc === "function" ? findNpc(id) : null;
      if (!n) { var ys = c.active.filter(function (p) { return (+p.age || 40) <= 48; }); if (ys.length) n = ys[0]; }
      if (!n) return null;
      var st = f.promoted ? "promoted" : (f.deputy ? "deputy" : "passed");
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部", ROLE: "昔日年轻干部", ST: st,
        LINE: st === "promoted" ? "当年你破格提他下去，他干出了名堂，如今已在另一个系统独当一面。" : (st === "deputy" ? "当年你让他先任副职，他一步步熬了上来，心里始终记着那次安排。" : "当年提拔的不是他。他没说什么，只是更加拼命地做事，如今也走到了能与你并肩议事的位置。") };
    },
    text: "{LINE}\n今天的会上，{NAME}就一项你力推的方案提出了尖锐意见，条条都指在要害上。\n散会后，他没有立刻走，站在走廊尽头等你。有人凑过来低声说：“这小子翅膀硬了，当年您可是没少提点他。”\n{NAME}看着你，没有回避。",
    choices: [
      { t: "就事论事，请他把意见写成书面材料再谈", d: "反对得有理，就该被听见。", fx: { integrity: 3, competence: 2 },
        v9: { chron: { cat: "争论", title: "听进反对声", text: "{NAME}在会上公开反对你的方案，你请其整理书面意见。", tags: ["干部", "纳谏"], ch: 4 }, mem: { k: "纳谏", t: "你没有因为反对而疏远他，反而认真看了他的意见。", w: 4 }, rel: { trust: 4, like: 2 }, ledger: { type: "decision", title: "听取反对意见", text: "对{NAME}的反对意见按书面材料深入研究。", tags: ["纳谏"] } } },
      { t: "当面把分歧说开，也承认自己方案里的疏漏", d: "位子高了，不代表每句话都对。", fx: { integrity: 3, peers: 2 },
        v9: { chron: { cat: "争论", title: "走廊长谈", text: "会后与{NAME}长谈，承认方案中的疏漏。", tags: ["干部", "胸怀"], ch: 4 }, mem: { k: "长谈", t: "他说，那天的走廊谈话，他记了很多年。", w: 4 }, rel: { like: 5, trust: 5 } } },
      { t: "提醒他注意场合，有意见可以私下提", d: "会上的规矩，总得有人守。", fx: { peers: 1 },
        v9: { chron: { cat: "争论", title: "提醒场合", text: "提醒{NAME}公开场合注意表达方式。", tags: ["干部", "规矩"], ch: 4 }, mem: { k: "敲打", t: "你让他注意场合，他点头，却没有收回意见。", w: 1 }, rel: { trust: -1 } } }
    ]
  });
  def({
    id: "v9-arc-rival", cat: "政治斗争", theme: "meeting", title: "对手递来的一杯茶",
    kicker: "对手 · 意外", cooldown: 0, weight: 2.6,
    when: function (c) {
      return years(c) >= 2 && !c.st.seen["v9-arc-rival"];
    },
    bind: function (c) {
      var rv = c.close.filter(function (x) { return x.role === "对手"; })[0];
      if (rv) return { NPC_ID: rv.n.id, NAME: rv.n.name, ROLE: "对手" };
      var n = c.active.length ? c.active[Math.floor(S.rnd(c.seed + "rival")() * c.active.length) % c.active.length] : null;
      if (!n) return null; return { NPC_ID: n.id, NAME: n.name, ROLE: "同僚" };
    },
    text: "{NAME}在班子里跟你较了多年劲。你提的他多不赞成，他分管的你也很少插手。\n可这次你分管的防汛出了险情，半夜守在堤上时，第一个带着技术队赶来的却是他。\n天亮水退，他递给你一杯浓茶，说了句：“吵架归吵架，堤不能垮。”",
    choices: [
      { t: "接过茶，说一句“这回算我欠你”", d: "争归争，事归事。", fx: { peers: 2, trust: 2 },
        v9: { chron: { cat: "斗争", title: "堤上递茶", text: "防汛险情中，{NAME}带队驰援，你承了这份情。", tags: ["对手", "风骨"], ch: 4 }, mem: { k: "堤上", t: "你们争了多年，却在堤上并肩守了一夜。", w: 4 }, rel: { like: 4, trust: 6 }, arc: { id: "rival_arc", step: 1, flags: { thaw: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-rival-2", after: 24, meta: { npcId: "{NPC_ID}" } } } },
      { t: "认真道谢，也检讨自己平日对他有成见", d: "能把生死交给他守一夜的人，不该只当对手看。", fx: { integrity: 2, peers: 2 },
        v9: { chron: { cat: "斗争", title: "检讨成见", text: "险情后向{NAME}致谢，并检讨了平日成见。", tags: ["对手", "和解"], ch: 4 }, mem: { k: "和解", t: "你说，过去有些事，是你先入为主了。", w: 4 }, rel: { like: 5, trust: 5 }, arc: { id: "rival_arc", step: 1, flags: { reconcile: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-rival-2", after: 24, meta: { npcId: "{NPC_ID}" } } } },
      { t: "礼数周到地谢过，心里仍存着戒备", d: "一次驰援，不等于从此同路。", fx: { competence: 1 },
        v9: { chron: { cat: "斗争", title: "谢而不近", text: "{NAME}险情驰援，你礼节性致谢但未深交。", tags: ["对手", "戒备"], ch: 4 }, mem: { k: "公事", t: "那杯茶你喝了，话却没说透。", w: 1 }, arc: { id: "rival_arc", step: 1, flags: { cool: true, npcId: "{NPC_ID}" } }, schedule: { pid: "v9-arc-rival-2", after: 24, meta: { npcId: "{NPC_ID}" } } } }
    ]
  });
  def({
    id: "v9-arc-rival-2", cat: "政治斗争", theme: "meeting", title: "后来，他调走了",
    kicker: "对手 · 多年后", once: true, cooldown: 0, priority: 4, scheduledOnly: true,
    when: function () { return true; },
    bind: function (c, it) {
      var a = c.st.arcs.rival_arc || {}, f = a.flags || {};
      var id = (it && it.meta && it.meta.npcId) || f.npcId;
      var n = id && typeof findNpc === "function" ? findNpc(id) : null;
      if (!n) { var x = c.close.filter(function (y) { return y.role === "对手" || y.role === "同僚"; })[0]; if (x) n = x.n; }
      if (!n) return null;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部",
        OUT: f.reconcile ? "那次堤上一夜后，你们之间的话渐渐多了起来。" : (f.thaw ? "你们依旧会争，只是争完还能一起抽根烟。" : "这些年，你们始终隔着会议桌相望。") };
    },
    text: "{OUT}\n组织上决定调{NAME}去另一个地方任职，临走前他让秘书送来一包东西：几份当年的会议简报，上面有你们互相反驳的批注。\n附了一张便条：“这些年，你我都不是什么坏人。只是站的位置不一样。”",
    choices: [
      { t: "去送送他，把当年没说开的话说开", d: "人走之前，留一句实话。", fx: { peers: 2, trust: 2 },
        v9: { chron: { cat: "斗争", title: "送对手", text: "调任前送别{NAME}，把多年分歧当面说开。", tags: ["对手", "送别"], ch: 8 }, mem: { k: "送别", t: "他说：这辈子能遇到个像样的对手，也不算白干。", w: 4 }, rel: { like: 5, trust: 4 }, arc: { id: "rival_arc", step: 2, flags: { sent_off: true } } } },
      { t: "把那包简报收好，未去送行", d: "有些交情，放在心里就好。", fx: { integrity: 1 },
        v9: { chron: { cat: "斗争", title: "收好简报", text: "{NAME}调任，未去送行，留下其批注简报。", tags: ["对手", "沉默"], ch: 8 }, mem: { k: "简报", t: "那包带着批注的简报，你留了很多年。", w: 2 } } },
      { t: "只让办公室回一句“一路顺利”", d: "公事公办。", fx: { reputation: 1 },
        v9: { chron: { cat: "斗争", title: "一路顺利", text: "{NAME}调任，仅以办公室名义致意。", tags: ["对手", "客气"], ch: 8 } } }
    ]
  });
  def({
    id: "v9-arc-people", cat: "基层民生", theme: "village", title: "老周家的账本",
    kicker: "群众 · 旧交", cooldown: 0, weight: 2.5,
    when: function (c) { return years(c) >= 2 && !c.st.seen["v9-arc-people"]; },
    bind: function (c) { return { NAME: "村东头的老周", PLACE: "乡下" }; },
    text: "多年前下乡，你在{NAME}家吃过一碗面。那时他孩子上不起学，你当场掏了工资，又协调了一笔助学款。\n后来又去过两次，再后来调走，就断了联系。今天办公室收到一个旧信封，里面是一张手写的账：哪年哪月，谁帮过他家多少钱，一笔一笔都记着。\n最后一笔写着：“还差恩人一顿面。”",
    choices: [
      { t: "抽空再去一趟，把这顿面吃了", d: "不是去调研，就是去看看。", fx: { popularity: 2, family: 2 },
        v9: { chron: { cat: "群众", title: "老周家的面", text: "重返{PLACE}看望{NAME}一家，吃了那顿迟到的面。", tags: ["群众", "旧交"], ch: 5 }, local: { key: "home", t: "老周家账本上的那顿面终于吃上了" }, promise: { who: "{NAME}", text: "得空常回来看看老周一家", years: 2, tag: "people" }, arc: { id: "people_arc", step: 1, flags: { visited: true } } } },
      { t: "托人把当年垫的钱补给他家，说明不用还", d: "一笔旧账，就此结清。", fx: { integrity: 2, family: 1 },
        v9: { chron: { cat: "群众", title: "旧账两清", text: "托人向{NAME}家说明当年资助不用归还。", tags: ["群众", "旧账"], ch: 5 }, local: { key: "home", t: "老周家账本上的恩情被郑重回应" }, arc: { id: "people_arc", step: 1, flags: { replied: true } } } },
      { t: "让办公室按一般群众来信登记处理", d: "手头正忙，回头再说。", fx: { reputation: 1 },
        v9: { chron: { cat: "群众", title: "来信登记", text: "{NAME}来信被按一般群众来信登记。", tags: ["群众", "错过"], ch: 5 }, regret: { text: "{NAME}家那本账上最后一笔，你始终没去对上。", w: 2, tag: "people" }, arc: { id: "people_arc", step: 1, flags: { ignored: true } } } }
    ]
  });

  /* ============ 五、跨届政策记忆与地方历史 ============ */
  def({
    id: "v9-policy-legacy", cat: "时代政策", theme: "policy", title: "后任怎么评这一届",
    kicker: "政策 · 跨届", cooldown: 48, weight: 2.2,
    bind: function (c) {
      var ev = c.st.policyEval || {}, keys = Object.keys(ev).sort();
      var last = keys.length ? ev[keys[keys.length - 1]] : null;
      if (!last) return { LEGACY: "上一届留下的材料字迹已经发黄，几项承诺后来办成了一半。" };
      return { LEGACY: (last.lines && last.lines.length ? last.lines.join("；") + "。" : "") + (last.verdict || "") };
    },
    when: function (c) {
      var pol = c.G.policy; return pol && Array.isArray(pol.terms) && pol.terms.length >= 2 && (c.st.policyEval && Object.keys(c.st.policyEval).length > 0);
    },
    text: "整理档案时，翻出上一届留下的政策评估材料：当年定下的目标、花掉的财政、留下的一堆项目。\n{LEGACY}\n接任的人在材料空白处写了一句批注：“前人栽的树，有的乘凉，有的还在漏风。”\n你如今也在做同样的事——今天拍板的东西，几年后也会被人这样翻出来。",
    choices: [
      { t: "实事求是评估上一届政策的成败，写进交接材料", d: "好的说好，欠的说欠。", fx: { integrity: 3, competence: 1 },
        v9: { chron: { cat: "政策", title: "评估前一届", text: "对上一届政策作出实事求是的书面评估。", tags: ["政策", "跨届"], ch: 6 }, ledger: { type: "decision", title: "政策评估", text: "对上一届政策成败如实写入交接材料。", tags: ["政策", "历史记忆"] } } },
      { t: "只讲成绩，问题留给下一任自己发现", d: "面子上总要过得去。", fx: { reputation: 1 },
        v9: { chron: { cat: "政策", title: "评功摆好", text: "交接材料中主要总结上一届成绩，未展开问题。", tags: ["政策", "避讳"], ch: 6 }, regret: { text: "那些政策留下的问题，你在交接材料里轻轻带过了。", w: 2, tag: "policy" } } },
      { t: "把遗留问题单独列出，逐项定责任和期限", d: "账摊开，才好接着办。", fx: { competence: 2, integrity: 2 },
        v9: { chron: { cat: "政策", title: "遗留清单", text: "逐项列出上一届政策遗留问题、责任与办理期限。", tags: ["政策", "担当"], ch: 6 }, schedule: { pid: "v9-policy-review", after: 12, meta: {} } } }
    ]
  });
  def({
    id: "v9-policy-review", cat: "时代政策", theme: "policy", title: "政策实施三年回头看",
    kicker: "政策 · 回访", cooldown: 60, weight: 2, scheduledOnly: true,
    when: function (c) {
      return (c.G.projects && Object.keys(c.G.projects).length > 0) || (c.G.policy && (c.G.policy.log || []).length > 0);
    },
    text: "三年过去，当年力推的那项政策到了回头看的时候。\n基层报上来的数字不错，可你下乡时听到的却是另一些话：有的地方办得扎实，有的只是把牌子换了换。\n一位老村支书蹲在田埂上抽烟，说：“政策是好政策，就是到了我们这一层，常常走样。”\n桌上的报告写满成绩，你需要决定这一页怎么往下写。",
    choices: [
      { t: "带着问题清单下去逐县核查，公开结果", d: "执行走了样，就得认账、就得改。", fx: { popularity: 2, competence: 2, achievement: 1 },
        v9: { chron: { cat: "政策", title: "回头看", text: "对推行三年的政策开展实地核查并公开结果。", tags: ["政策", "执行差异"], ch: 6 }, ledger: { type: "decision", title: "政策回头看", text: "核查政策执行差异并公开整改清单。", tags: ["政策", "执行"] }, local: { key: "home", t: "政策回头看，公开了各县执行差异" } } },
      { t: "总结成绩上报，把问题纳入下一轮完善", d: "别在自家门口先揭短。", fx: { achievement: 2 },
        v9: { chron: { cat: "政策", title: "总结上报", text: "总结政策三年成效上报，将问题留待完善。", tags: ["政策", "政绩"], ch: 6 }, regret: { text: "老村支书说的“到了我们这层就走样”，没写进报告。", w: 2, tag: "policy" } } },
      { t: "先调整政策，让其在不同地方有不同办法", d: "一地一策，不搞一刀切。", fx: { competence: 3 },
        v9: { chron: { cat: "政策", title: "分类施策", text: "根据各县实际调整政策执行口径，不搞一刀切。", tags: ["政策", "因地"], ch: 6 }, ledger: { type: "decision", title: "政策分类调整", text: "对政策实行分类指导、一地一策。", tags: ["政策", "执行"] } } }
    ]
  });
  def({
    id: "v9-local-memory", cat: "地方治理", theme: "street", title: "老照片里的那条街",
    kicker: "地方 · 记忆", cooldown: 42, weight: 1.4,
    when: function (c) { return (Object.keys(c.st.local || {}).length > 0); },
    text: "地方志办公室送来一摞老照片，说是想补一张“这些年的变化”的跨页。\n照片上那条街，你刚来时还是坑洼的柏油路，如今已经拓宽，沿街的房子翻了两遍。有人在照片背面用铅笔写着：某年某月，拆了哪几间铺子，谁家搬去了新区。\n编辑请你写一段话，附在照片旁边。",
    choices: [
      { t: "写上改了哪里，也写上没做好的地方", d: "街是大家的，账也该明明白白。", fx: { trust: 2, integrity: 2 },
        v9: { chron: { cat: "地方", title: "地方志题记", text: "为地方志照片跨页题记，兼记改观与不足。", tags: ["地方记忆", "地方志"], ch: 5 }, local: { key: "home", t: "地方志里留下了一段兼记改观与不足的题记" }, ledger: { type: "decision", title: "地方志题记", text: "在地方志中如实记录城市建设得失。", tags: ["地方记忆"] } } },
      { t: "只写成绩，让照片自己说话", d: "变化摆在那里，谁都看得见。", fx: { achievement: 1 },
        v9: { chron: { cat: "地方", title: "照片跨页", text: "为地方志老照片题写城市变化。", tags: ["地方记忆"], ch: 5 }, local: { key: "home", t: "地方志照片跨页刊出了城市建设新貌" } } },
      { t: "让地方志办公室照实写，你不署名", d: "历史的事，让写历史的人来写。", fx: { integrity: 1 },
        v9: { chron: { cat: "地方", title: "不署名", text: "未为地方志照片跨页署名题记。", tags: ["地方记忆", "克制"], ch: 5 } } }
    ]
  });

  /* ============ 六、政治斗争的人情与厚度 ============ */
  def({
    id: "v9-politics-ally", cat: "政治斗争", theme: "meeting", title: "盟友的沉默",
    kicker: "盟友 · 分歧", cooldown: 36, weight: 1.6,
    when: function (c) { return c.close.length > 0 && years(c) >= 2; },
    bind: function (c) {
      var x = c.close.filter(function (y) { return y.role === "同僚" || y.role === "对手"; })[0] || c.close[0];
      return { NPC_ID: x.n.id, NAME: x.n.name, ROLE: x.role };
    },
    text: "会上你刚把方案讲完，往常第一个附议的{NAME}这次却低着头翻材料，一言不发。\n会前他有没有跟你说过什么，你记不清了。也许是最近那次人事安排，也许是分管的资金被削了一块。\n散会后他在走廊里点了一支烟，说：“有些话，我不好在会上讲。”",
    choices: [
      { t: "找个地方坐下来，问他到底卡在哪里", d: "利益摆到桌面，总比暗里较劲强。", fx: { peers: 2, competence: 1 },
        v9: { chron: { cat: "斗争", title: "走廊之后", text: "会后与{NAME}恳谈，听其讲明顾虑与条件。", tags: ["盟友", "沟通"], ch: 4 }, mem: { k: "恳谈", t: "他把心里的疙瘩摆在明面上，你听完了。", w: 3 }, rel: { trust: 4, like: 2 } } },
      { t: "当场在会上点他的名，把分歧摆开", d: "遮遮掩掩，反而误事。", fx: { peers: -2, reputation: 1 },
        v9: { chron: { cat: "斗争", title: "当场点破", text: "会上公开点名要求{NAME}表明态度。", tags: ["盟友", "摊牌"], ch: 4 }, mem: { k: "点名", t: "你在会上点了他的名，他从此话更少了。", w: -2 }, rel: { trust: -3, like: -2 } } },
      { t: "先让方案缓一缓，私下摸清他的真实想法", d: "硬推只会把人推远。", fx: { competence: 1, achievement: -1 },
        v9: { chron: { cat: "斗争", title: "暂缓方案", text: "因{NAME}态度有变，暂缓推送方案并私下沟通。", tags: ["盟友", "权衡"], ch: 4 }, mem: { k: "缓一步", t: "你没有在会上逼他，给了彼此余地。", w: 2 }, rel: { trust: 2 } } }
    ]
  });
  def({
    id: "v9-politics-enemy-kind", cat: "政治斗争", theme: "meeting", title: "反对你的人，做了一件对的事",
    kicker: "对手 · 公心", cooldown: 40, weight: 1.4,
    when: function (c) { return years(c) >= 2; },
    bind: function (c) {
      var x = c.close.filter(function (y) { return y.role === "对手"; })[0];
      var n = x ? x.n : (c.active.length ? c.active[Math.floor(S.rnd(c.seed + "kind")() * c.active.length) % c.active.length] : null);
      if (!n) return null; return { NPC_ID: n.id, NAME: n.name, ROLE: "反对者" };
    },
    text: "一份关于你分管领域问题的报告被递到上面，措辞很重，落款是{NAME}——平时最常跟你唱反调的那位。\n你以为又是冲着你来的，可细看内容，指出的每一条都是真问题，有几处比你手下人报上来的还细。\n办公室的同志问要不要“回一下”。",
    choices: [
      { t: "照单认领，逐条整改，并注明来源是{NAME}的反映", d: "黑灯瞎火里肯说真话的人，不该被当成敌人。", fx: { integrity: 3, achievement: 2 },
        v9: { chron: { cat: "斗争", title: "认领问题", text: "逐条整改{NAME}报告中指出的问题，并注明反映来源。", tags: ["对手", "公心"], ch: 4 }, mem: { k: "服气", t: "你公开认了他指出的问题，他反倒愣了一下。", w: 4 }, rel: { like: 3, trust: 5 }, ledger: { type: "decision", title: "认领对手反映的问题", text: "对{NAME}报告指出的问题逐条整改。", tags: ["纳谏", "公心"] } } },
      { t: "问题照改，但对外不提这份报告的来路", d: "改归改，别给人做嫁衣。", fx: { competence: 2 },
        v9: { chron: { cat: "斗争", title: "改而不提", text: "整改{NAME}报告所指问题，但未公开其来源。", tags: ["对手", "分寸"], ch: 4 }, mem: { k: "改了", t: "问题改了，但没人知道是谁先捅出来的。", w: 2 } } },
      { t: "认为是刻意找茬，压着不办", d: "这种时候认了，就是示弱。", fx: { reputation: 1, achievement: -1 },
        v9: { chron: { cat: "斗争", title: "压着不办", text: "将{NAME}报告所指问题视为找茬，未予整改。", tags: ["对手", "意气"], ch: 4 }, regret: { text: "{NAME}指出的那些问题，后来果真出了事。", w: 3, tag: "enemy" }, mem: { k: "成见", t: "他把问题摆到了桌面上，你却当成了攻讦。", w: -2 } } }
    ]
  });
  def({
    id: "v9-politics-reassess", cat: "政治斗争", theme: "office", title: "当初被他拦下的那件事",
    kicker: "对手 · 重估", cooldown: 44, weight: 1.4,
    when: function (c) { return years(c) >= 3 && c.active.length > 0; },
    bind: function (c) {
      var x = c.close.filter(function (y) { return y.role === "对手"; })[0];
      var n = x ? x.n : c.active[Math.floor(S.rnd(c.seed + "reassess")() * c.active.length) % c.active.length];
      if (!n) return null; return { NPC_ID: n.id, NAME: n.name, ROLE: x ? "对手" : "同僚", PLACE: n.place || "原籍" };
    },
    text: "整理旧档时，你翻出三年前一份论证材料。落款是{NAME}，标题旁边有你当时用红笔批的四个字：“依据不足”。\n那年会上你当众把他的意见驳了回去，项目还是上了。如今回头看，他担心的配套、资金和后续维护，一条一条都应了。\n他这些年没再提过这件事，见你仍旧点头问好。",
    choices: [
      { t: "把材料带到会上，公开承认当初判断有误，请他牵头整改", d: "认一句错，比他背后让你三回更难。", fx: { integrity: 3, competence: 2, peers: 1 },
        v9: { chron: { cat: "斗争", title: "公开重估", text: "会上公开承认三年前驳{NAME}意见有误，并请其牵头整改。", tags: ["对手", "重估", "担责"], ch: 4 }, mem: { k: "认错", t: "你当众认了当年驳他意见的判断失误，还登门请他牵头整改。", w: 4 }, rel: { like: 6, trust: 8 }, ledger: { type: "decision", title: "重估旧决策", text: "公开重估三年前被{NAME}反对过的项目并请其牵头整改。", tags: ["纳谏", "重估"] } } },
      { t: "私下请他坐下来听听意见，不在会上公开认错", d: "事情要改，脸面也得留。", fx: { integrity: 1, competence: 1 },
        v9: { chron: { cat: "斗争", title: "私下请教", text: "私下约谈{NAME}听取对旧事的意见，未在会上公开认错。", tags: ["对手", "私下"], ch: 4 }, mem: { k: "私谈", t: "你关起门来向他讨教，他谈得实在，却没提当年那四个字。", w: 3 }, rel: { like: 2, trust: 3 } } },
      { t: "只在技术上修修补补，坚持当初上项目的决定", d: "项目已经上了，翻账只会动摇军心。", fx: { achievement: 1, integrity: -2 },
        v9: { chron: { cat: "斗争", title: "只作技术调整", text: "对旧项目只作技术性修补，未重估当初驳倒{NAME}的判断。", tags: ["对手", "坚持"], ch: 4 }, regret: { text: "{NAME}当年被驳回去的那份意见，后来一条条都应了。", w: 3, tag: "pol" }, mem: { k: "未改", t: "他当年说对了，你却只在技术上打了补丁。", w: -2 }, rel: { trust: -2 } } }
    ]
  });
  def({
    id: "v9-politics-ally-ask", cat: "政治斗争", theme: "night", title: "盟友递来的一份情况说明",
    kicker: "盟友 · 交换", cooldown: 40, weight: 1.3,
    when: function (c) { return years(c) >= 2 && c.close.length > 0; },
    bind: function (c) {
      var x = c.close.filter(function (y) { return y.role === "同僚"; })[0] || c.close[0];
      return { NPC_ID: x.n.id, NAME: x.n.name, ROLE: x.role };
    },
    text: "夜里{NAME}登门，手里拿着一份已经拟好的情况说明。他分管的条线上出了笔糊涂账，上级要来核查。\n“就是程序上差了一道手续，钱没进私人兜里。”他把纸推到你面前，“你签个字，帮我把这一关过了，往后你的事我绝无二话。”\n灯下那页纸写得很周全，周全得不像临时赶出来的。",
    choices: [
      { t: "把纸推回去，要求他如实向组织说明，自己不作掩饰", d: "盟友不是拿来垫背的，也不该拿来遮丑。", fx: { integrity: 3, peers: -1 },
        v9: { chron: { cat: "斗争", title: "推回说明", text: "拒绝为{NAME}签情况说明，要求其如实向组织交代。", tags: ["盟友", "规矩"], ch: 4 }, mem: { k: "没签", t: "他把情况说明递到你灯下，你没有签。", w: 2 }, rel: { trust: -2, like: -1 } } },
      { t: "签了字，把这件事压下来，记下这份人情", d: "拉一把，也许换来一个真正靠得住的人。", fx: { peers: 3, integrity: -4 },
        v9: { chron: { cat: "斗争", title: "签字担保", text: "为{NAME}签下情况说明，将分管条线糊涂账压下。", tags: ["盟友", "交换"], ch: 4 }, mem: { k: "签了字", t: "你替他签了那张情况说明，他连说了三声谢。", w: 3 }, rel: { like: 6, trust: 4, favor: 3 }, regret: { text: "{NAME}递来的那张情况说明，字是你签的，账却记在了你的名下。", w: 3, tag: "pol" }, ledger: { type: "decision", title: "签字担保盟友", text: "为{NAME}分管条线程序问题签字说明。", tags: ["盟友", "风险"] } } },
      { t: "不签字，但给他一夜时间自己去补说明、主动交代", d: "既不一同沉下去，也不把人往绝路上逼。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "斗争", title: "给一夜时间", text: "拒签情况说明，限{NAME}当夜自行向组织补报如实交代。", tags: ["盟友", "分寸"], ch: 4 }, mem: { k: "一夜", t: "你没签那张纸，只给了他当夜自己去交代的时间。", w: 3 }, rel: { trust: 2, like: 1 } } }
    ]
  });
  /* ============ 七、出身背景落在具体事上 ============ */
  def({
    id: "v9-bg-first-task", cat: "日常政务", theme: "field", title: "报到后第一件手头活",
    kicker: "出身 · 上手", cooldown: 30, weight: 1.8,
    when: function (c) { return !!(c.G.bg && !c.G.bg.neutral && c.active.length > 0); },
    bind: function (c) {
      var x = c.active[0] || c.close[0];
      var b = c.G.bg;
      return { NPC_ID: (x && x.n) ? x.n.id : "", NAME: (x && x.n) ? x.n.name : "带你的老同志",
        MAJOR: b.majorLabel || "你所学的方向",
        URBAN: (b.labels && b.labels.urban) || "", ECON: (b.labels && b.labels.econ) || "" };
    },
    text: "报到没几天，{NAME}把一摞材料放到你桌上：一件拖了半年的基层小事，手续、账目、几户人家的说法混在一起，前头经办的人调走了，没人愿意接。\n“你是{MAJOR}出身，先看看怎么弄。”他没多说，只把门带上。\n纸页边角都卷了，你知道这事办得好不好，会被人记很久。",
    choices: [
      { t: "先把来龙去脉按时间顺序理成一份清单，再逐项去问", d: "不急着下结论，先把事情看清楚。", fx: { competence: 1, integrity: 1 },
        v9: { chron: { cat: "履职", title: "第一件活", text: "把一件拖了半年的基层小事按时间线理清，逐项核实。", tags: ["上手", "从实"], ch: 3 }, mem: { k: "头一件活", t: "你把那摞卷边的材料从头理了一遍。", w: 2 } } },
      { t: "照着图纸和规范，把工程量与手续重新核一遍", d: "数字对不上，后头都白搭。", show: function (c) { return !!(c.G.bg && (c.G.bg.major === "eng" || c.G.bg.major === "agri")); }, fx: { competence: 2, achievement: 1 },
        v9: { chron: { cat: "履职", title: "重核工程量", text: "凭专业底子重核工程量和手续，找出几处前后打架的数字。", tags: ["专业", "上手"], ch: 3 }, ledger: { type: "decision", title: "第一件活按专业办", text: "用工程口径重核工程量并纠正错漏。", tags: ["专业"] }, mem: { k: "看图纸", t: "你没绕弯子，直接摊开图纸一项项对。", w: 2 } } },
      { t: "把涉及到的几户人请到一张桌上，先把话讲开", d: "事情卡住，多半是人心没通。", show: function (c) { return !!(c.G.bg && (c.G.bg.major === "human" || c.G.bg.major === "law")); }, fx: { popularity: 2, trust: 1 },
        v9: { chron: { cat: "履职", title: "一张桌上", text: "把当事几方请到一起，逐条把旧账和诉求讲开。", tags: ["群众", "专业"], ch: 3 }, mem: { k: "讲开", t: "你把人约到一张桌上，话说开了，气也顺了些。", w: 2 } } },
      { t: "把拖下来的账目和预算拆到每一笔，列出结清方案", d: "账怕算，算清了就有路。", show: function (c) { return !!(c.G.bg && c.G.bg.major === "econ"); }, fx: { competence: 2, integrity: 1 },
        v9: { chron: { cat: "履职", title: "拆账", text: "将遗留账目拆到每一笔，列出可执行的结清方案。", tags: ["专业", "账目"], ch: 3 }, ledger: { type: "decision", title: "第一件活清账", text: "逐笔拆清遗留账目并定结清方案。", tags: ["账目"] }, mem: { k: "算账", t: "你把那本糊涂账一页页拆明白了。", w: 2 } } },
      { t: "先蹲到村口和巷子里听几天，再回来动笔", d: "话在纸上，理在门口。", show: function (c) { return !!(c.G.bg && (c.G.bg.urban === "rural" || c.G.bg.urban === "town")); }, fx: { popularity: 2, trust: 1 },
        v9: { chron: { cat: "履职", title: "蹲在门口", text: "先到村口和巷子里听了几天，再回桌上写处理方案。", tags: ["基层", "群众"], ch: 3 }, mem: { k: "蹲点", t: "你没急着写材料，先去门口坐了几天。", w: 2 } } },
      { t: "找一份别处办过的成例，照着列一张对照表", d: "先看别人怎么走的，少踩一道坑。", show: function (c) { return !!(c.G.bg && c.G.bg.urban === "city"); }, fx: { competence: 2 },
        v9: { chron: { cat: "履职", title: "对照表", text: "调来外地成例，按流程列出对照表逐项对照办理。", tags: ["上手", "成例"], ch: 3 }, mem: { k: "找成例", t: "你先去找了别的城市办过的旧案来对照。", w: 2 } } }
    ]
  });
  def({
    id: "v9-bg-growth", cat: "日常政务", theme: "night", title: "短板补上一截以后",
    kicker: "出身 · 成长", cooldown: 36, weight: 1.5,
    when: function (c) { return !!(c.G.bg && !c.G.bg.neutral && c.G.bg.growth && (c.G.bg.growth.milestone || 0) >= 1); },
    bind: function (c) {
      var x = c.active[0] || c.close[0];
      var b = c.G.bg;
      return { NPC_ID: x ? x.n.id : "", NAME: x ? x.n.name : "带你的老同志",
        LEARN: "学习 " + (b.growth.study || 0) + " 次 · 工作 " + (b.growth.work || 0) + " 次" };
    },
    text: "这一年的夜里和桌边没有白熬。{LEARN}，从前别人一提就露怯的那一摊事，如今你也能接过来讲上几句。\n{NAME}在会上点了你的名，让你把最近经手的事说给大家听。\n出身写在档案第一页，可后头的页是你自己一笔一笔写下来的。",
    choices: [
      { t: "把自己怎么补上来的讲出来，也把仍不会的事说明白", d: "会了就说会，没会的不装。", fx: { competence: 1, integrity: 1 },
        v9: { chron: { cat: "成长", title: "补上来的那一截", text: "会上如实讲明自己补上的短板与仍不熟悉的地方。", tags: ["成长", "短板"], ch: 3 }, mem: { k: "补短板", t: "你没遮掩自己出身哪一栏弱，只把补上来的事讲了。", w: 3 } } },
      { t: "主动请缨去接那件从前轮不到自己的难事", d: "既然学了，就去试真格的。", fx: { achievement: 2, competence: 1 },
        v9: { chron: { cat: "成长", title: "接过难事", text: "主动请缨接手一件从前因出身背景轮不到自己的难事。", tags: ["成长", "试手"], ch: 3 }, mem: { k: "主动请缨", t: "你把补上来的本事拿去试了真格的。", w: 3 } } },
      { t: "把补上来的方法写成一份短稿，留给后头新来的人", d: "自己走过弯路，别让下一个人再走。", fx: { peers: 2, popularity: 1 },
        v9: { chron: { cat: "成长", title: "留一份短稿", text: "把补短板的方法写成短稿，供新来的同志参考。", tags: ["成长", "传帮带"], ch: 3 }, mem: { k: "写短稿", t: "你把自己补短板的路子写下来留给了新人。", w: 2 } } }
    ]
  });
})(window);
