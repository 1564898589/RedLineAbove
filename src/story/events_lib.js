/* V9 事件库：日常政务/基层民生/地方治理/经济财政/仕途组织/政治斗争/人物关系/家庭私人/生死离别/历史特殊/隐藏跨年代。
   每条独立成篇，非换名换数模板；全部经 HX.story 引擎按条件触发并写入 G.story。 */
(function (root) {
  "use strict";
  var HX = root.HX; if (!HX || !HX.story) return;
  var S = HX.story, def = S.def;
  function yrs(c) { return c.absY() - ((c.G && c.G.startYear) ? c.G.startYear : 2000); }
  function pick(c, key, pool) {
    pool = pool || c.active;
    if (!pool || !pool.length) return null;
    return pool[Math.floor(S.rnd(c.seed + key)() * pool.length) % pool.length];
  }
  function npc(key, role) {
    return function (c) {
      var n = pick(c, key);
      if (!n) return null;
      return { NPC_ID: n.id, NAME: n.name, TITLE: n.title || "干部", ROLE: role || "同事" };
    };
  }
  function reg(key, role) { return { npc: key, role: role || "同事" }; }

  /* ================= 日常政务 ================= */
  def({ id: "v9-gov-01", cat: "日常政务", theme: "office", title: "一摞没人签字的呈批件",
    kicker: "公文 · 流转", cooldown: 15, weight: 1.3,
    text: "一摞呈批件在三个科室之间转了一圈，又回到你桌上。每一页的流转单都写着“拟同意”，却没有一个人肯先签名字。\n最底下那份涉及一笔说不清用途的经费。谁都知道签了是什么意思，所以都等着你落第一笔。",
    choices: [
      { t: "把经办人叫来，一笔一笔问清依据再签", d: "签的是名字，担的是责任。", fx: { competence: 2, integrity: 1 },
        v9: { chron: { cat: "公文", title: "逐笔问明", text: "对流转多日的呈批件逐笔追问依据后才签批。", tags: ["公文", "尽责"] }, ledger: { type: "decision", title: "问明再签", text: "对无依据的呈批件要求补充说明。", tags: ["公文"] } } },
      { t: "退回重办，要求附上政策依据", d: "材料不全，不该上桌。", fx: { competence: 1, reputation: 1 },
        v9: { chron: { cat: "公文", title: "退回重办", text: "将无依据呈批件退回，要求补充政策依据。", tags: ["公文"] } } },
      { t: "照惯例签上“阅知”，把球往下传", d: "多一事不如少一事。", fx: { reputation: 1, integrity: -1 },
        v9: { chron: { cat: "公文", title: "阅知", text: "对依据不清的呈批件签了“阅知”。", tags: ["公文", "圆滑"] }, regret: { text: "那摞谁也拿不准的呈批件，你签了“阅知”。", w: 1, tag: "office" } } }
    ] });
  def({ id: "v9-gov-02", cat: "日常政务", theme: "office", title: "督查组明天就到",
    kicker: "迎检 · 连夜", cooldown: 18, weight: 1.3,
    text: "省里督查组明天一早到。下午的会上，有人提议把沿线的宣传牌连夜换新，把几个没完工的项目先围起来。\n乡镇报上来的台账还差两周没补齐，办公室已经安排人加班“完善”。\n雨下得不小，工人们在路上等着你一句话。",
    choices: [
      { t: "不许连夜补台账，如实说明进度", d: "让督查组看到真的，总比看到抹平的强。", fx: { integrity: 3, reputation: -1 },
        v9: { chron: { cat: "督查", title: "不补台账", text: "督查前制止连夜补台账，要求如实反映进度。", tags: ["迎检", "如实"] }, ledger: { type: "decision", title: "如实迎检", text: "督查前不补台账、不遮问题。", tags: ["迎检"] } } },
      { t: "同意加班补齐台账，把面上先撑住", d: "督查出了岔子，全年工作都白干。", fx: { reputation: 2, integrity: -2 },
        v9: { chron: { cat: "督查", title: "连夜补账", text: "督查前要求乡镇连夜补齐台账。", tags: ["迎检", "形式"], }, regret: { text: "为迎检连夜补出来的台账，你自己都不信。", w: 2, tag: "office" } } },
      { t: "撤掉宣传牌，带督查组直接看未完工现场", d: "问题摆出来，反而好说。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "督查", title: "看现场", text: "督查组到来前撤下宣传牌，直接查看未完工项目。", tags: ["迎检", "担当"] } } }
    ] });
  def({ id: "v9-gov-03", cat: "日常政务", theme: "office", title: "值班表上的空缺",
    kicker: "机关 · 值守", cooldown: 20, weight: 1.1,
    text: "周末汛期值班表贴出去，最辛苦的夜班那一格又被悄悄空了出来。\n办公室说是“等领导指示”。几个年轻科员已经连着值了三个周末，眼圈都是黑的。\n你路过值班室，看见泡面桶堆在门口。",
    choices: [
      { t: "把自己的名字填进夜班，按表轮值", d: "表上缺谁都不该缺一把手。", fx: { peers: 2, popularity: 1, health: -2 },
        v9: { chron: { cat: "机关", title: "夜班", text: "周末汛期值班，把自己的名字填进夜班表。", tags: ["值守", "作风"] } } },
      { t: "重新排班，落实轮休与补贴", d: "不能总让年轻人白熬。", fx: { peers: 2, competence: 1 },
        v9: { chron: { cat: "机关", title: "重排值班", text: "重新排定汛期值班，落实轮休和值守补贴。", tags: ["值守", "制度"] }, ledger: { type: "decision", title: "值班轮休", text: "落实汛期值班轮休与补贴。", tags: ["机关"] } } },
      { t: "批评办公室办事不力，限期重排", d: "先把责任压下去。", fx: { peers: -1 },
        v9: { chron: { cat: "机关", title: "批评", text: "就值班空缺批评办公室并要求重排。", tags: ["值守"] } } }
    ] });
  def({ id: "v9-gov-04", cat: "日常政务", theme: "meeting", title: "周一例会的“下一步”",
    kicker: "例会 · 空话", cooldown: 16, weight: 1.2,
    text: "周一例会上，三个科室的汇报几乎一个腔调：“高度重视、稳步推进、下一步将继续加大力度”。\n台下有人低头看手机，有人翻材料，没人提上周那件没办成的事。\n轮到你讲话，讲稿是办公室提前拟好的，四平八稳。",
    choices: [
      { t: "扔开讲稿，点名问那件没办成的事卡在哪", d: "例会不是念稿会。", fx: { competence: 2, peers: -1 },
        v9: { chron: { cat: "会议", title: "当场追问", text: "周一例会上抛开讲稿，追问未办成事项的症结。", tags: ["例会", "务实"] } } },
      { t: "照稿讲完，强调几条纪律要求", d: "会议总要有个完整样子。", fx: { reputation: 1 },
        v9: { chron: { cat: "会议", title: "照稿讲话", text: "按讲稿完成周一例会讲话。", tags: ["例会"] } } },
      { t: "让每个科室只说一件最棘手的事，不许念稿", d: "把会开短，把问题说实。", fx: { competence: 2, reputation: 1 },
        v9: { chron: { cat: "会议", title: "短会", text: "改例会议程为各科室只讲一件最棘手的事。", tags: ["例会", "作风"] }, ledger: { type: "decision", title: "例会改革", text: "例会只讲问题、限时发言。", tags: ["会议"] } } }
    ] });
  def({ id: "v9-gov-05", cat: "日常政务", theme: "office", title: "领导调研的路线",
    kicker: "接待 · 路线", cooldown: 20, weight: 1.1,
    text: "上级领导下来调研，办公室拟了一条路线：示范点、新建广场、干净的示范村。\n名单上被划掉的几个地方，恰好是上次反映问题最多的村。\n路线的最后一项，安排了在镇食堂吃工作餐，菜单已经定好。",
    choices: [
      { t: "在路线里加一个普通村，不提前打招呼", d: "看真的，比看排好的有用。", fx: { integrity: 2, popularity: 1 },
        v9: { chron: { cat: "调研", title: "临时加一站", text: "上级调研路线中临时加入一个未安排的普通村。", tags: ["调研", "真实"] } } },
      { t: "路线照旧，但把工作餐减成简单饭菜", d: "面上过得去，铺张省下来。", fx: { reputation: 1 },
        v9: { chron: { cat: "调研", title: "简餐", text: "调研工作餐改为简单饭菜。", tags: ["调研", "节约"] } } },
      { t: "嘱咐乡镇把路线沿线打扫干净", d: "第一印象也是工作的一部分。", fx: { reputation: 2, popularity: -1 },
        v9: { chron: { cat: "调研", title: "净线", text: "安排乡镇清扫调研路线沿线。", tags: ["调研", "形式"], }, regret: { text: "那条被精心安排的调研路线，绕开了最该去的人家。", w: 2, tag: "office" } } }
    ] });
  def({ id: "v9-gov-06", cat: "日常政务", theme: "field", title: "信访窗口前的那双布鞋",
    kicker: "接访 · 窗口", cooldown: 18, weight: 1.3,
    text: "你去信访大厅坐班。排在前面的是一位穿布鞋的老人，手里塑料袋里装着厚厚的材料，边角已经磨毛。\n他说为了一块宅基地的界桩，跑了七个部门，每回都被告知“不归我们管”。\n窗口的工作人员小声提醒你，这人不属于你分管的线口。",
    choices: [
      { t: "先接过来，现场指定一个牵头部门跟到底", d: "谁都不管，那就由你定一个人管。", fx: { popularity: 2, trust: 2 },
        v9: { chron: { cat: "信访", title: "现场定牵头", text: "信访坐班现场接下老人多年未决的宅基地纠纷并指定牵头部门。", tags: ["信访", "担当"] }, promise: { who: "信访老人", text: "把老人反映的宅基地纠纷跟到底并回访", years: 1, tag: "crowd" }, local: { key: "home", t: "信访大厅现场接下一桩跑了七年的宅基地纠纷" } } },
      { t: "按线口转办，要求五个工作日内回复", d: "程序先走对。", fx: { competence: 1 },
        v9: { chron: { cat: "信访", title: "限期转办", text: "将老人信访事项按线口转办并限五个工作日答复。", tags: ["信访", "程序"] } } },
      { t: "耐心解释管辖权，请他去对应部门", d: "不能越过分管范围。", fx: { reputation: 1, popularity: -1 },
        v9: { chron: { cat: "信访", title: "解释管辖", text: "向信访老人解释管辖范围，告知其前往对应部门。", tags: ["信访", "推诿"], }, regret: { text: "信访大厅那双磨破的布鞋，你想起来就心里发堵。", w: 2, tag: "crowd" } } }
    ] });
  def({ id: "v9-gov-07", cat: "日常政务", theme: "office", title: "年度总结里的一页空白",
    kicker: "考核 · 总结", cooldown: 24, weight: 1.2,
    text: "年度总结写到最后一页，秘书留了一行字请你定调：过去一年哪件事没办成，要不要写进去。\n写进去，考核表上不好看；不写，来年再翻旧账，还是这一页空白。\n你在办公室坐到灯亮，桌上摊着两份不同的稿子。",
    choices: [
      { t: "把没办成的事照实写进去，附原因和下一步", d: "总结不是报喜单。", fx: { integrity: 2, achievement: 1 },
        v9: { chron: { cat: "考核", title: "如实总结", text: "年度总结如实写入未完成事项及原因。", tags: ["总结", "如实"] }, ledger: { type: "decision", title: "年度总结", text: "年度总结写入未完成事项与补救安排。", tags: ["总结"] } } },
      { t: "只写成绩，把遗憾留到明年再补", d: "考核之年，先顾眼前。", fx: { achievement: 2, integrity: -1 },
        v9: { chron: { cat: "考核", title: "只报成绩", text: "年度总结侧重成绩，未列未完成事项。", tags: ["总结", "政绩"] } } },
      { t: "把未办成的事单独列一份，交班子一起看", d: "不藏，也不散。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "考核", title: "另列欠账", text: "将年度未完成事项单独成页提交班子。", tags: ["总结", "担当"] } } }
    ] });

  /* ================= 基层民生 ================= */
  def({ id: "v9-liv-01", cat: "基层民生", theme: "village", title: "低保名单上的那户人家",
    kicker: "民生 · 低保", cooldown: 20, weight: 1.4,
    text: "新一年的低保名单贴出来了。村口有人议论：名单上有一户，儿子在城里开货车；而真正卧床的孤寡老人却被刷了下来，理由是“材料不全”。\n村支书搓着手说，表是上面催着报的，来不及细核。\n老人家里的灶台已经冷了两天。",
    choices: [
      { t: "立即组织逐户复核，把弄错的当场纠正", d: "钱不多，但那是人家的活命钱。", fx: { popularity: 3, trust: 1, finance: -1 },
        v9: { chron: { cat: "民生", title: "复核低保", text: "组织低保名单逐户复核，将不符合条件者清出、漏保老人补入。", tags: ["低保", "纠正"] }, ledger: { type: "decision", title: "低保复核", text: "逐户复核低保名单并公开结果。", tags: ["民生"] }, local: { key: "home", t: "低保名单逐户复核，孤寡老人重新吃上低保" } } },
      { t: "先给老人补办材料，其余下月再核", d: "先解眼前的急。", fx: { popularity: 2 },
        v9: { chron: { cat: "民生", title: "补办低保", text: "先为卧床孤寡老人补办低保材料。", tags: ["低保", "救急"] }, promise: { who: "孤寡老人", text: "把低保名单其余存疑户核实清楚", years: 1, tag: "crowd" } } },
      { t: "让村里自己再核一遍，维持名单", d: "不能越过村级组织。", fx: { popularity: -1 },
        v9: { chron: { cat: "民生", title: "村级再核", text: "低保名单交由村里自行复核。", tags: ["低保", "拖延"] }, regret: { text: "那位没上了低保的老人，你去时他家灶台是冷的。", w: 3, tag: "crowd" } } }
    ] });
  def({ id: "v9-liv-02", cat: "基层民生", theme: "village", title: "断头路修到谁家门口",
    kicker: "民生 · 修路", cooldown: 24, weight: 1.4,
    text: "两个村为一条断头路的走向争了三年。张村说先修到他们村口，能连上省道；李村说他们那边孩子上学要绕十里。\n项目资金只够修一半。两村的老人各自按了手印，材料同时递到你桌上。\n施工队已经进场，在岔路口停着。",
    choices: [
      { t: "先修孩子上学那一头，另一半再想办法", d: "谁更急，先给谁修。", fx: { popularity: 2, achievement: 1, finance: -1 },
        v9: { chron: { cat: "民生", title: "先修上学路", text: "断头路资金一半，优先修建李村孩子上学的路段。", tags: ["修路", "次序"] }, ledger: { type: "decision", title: "断头路", text: "优先解决学生上学绕行路段。", tags: ["民生"] }, local: { key: "home", t: "断头路先修到李村村口，孩子上学少绕十里" }, promise: { who: "张村村民", text: "把断头路另一半纳入下一年计划", years: 2, tag: "crowd" } } },
      { t: "按两村人口比例各修一段，两头都不落下", d: "不偏不倚，也有个说法。", fx: { popularity: 1, competence: 1 },
        v9: { chron: { cat: "民生", title: "两村分修", text: "断头路按人口比例分修两段。", tags: ["修路", "折中"] } } },
      { t: "先修连省道那一头，把交通优势做出来", d: "发展总要有个重点。", fx: { achievement: 2, popularity: -1 },
        v9: { chron: { cat: "民生", title: "先通省道", text: "断头路优先修通张村连省道路段。", tags: ["修路", "政绩"] }, local: { key: "home", t: "张村断头路连上省道，李村孩子仍绕十里" } } }
    ] });
  def({ id: "v9-liv-03", cat: "基层民生", theme: "village", title: "村小的最后一间教室",
    kicker: "民生 · 教育", cooldown: 26, weight: 1.3,
    text: "镇上村小只剩四个学生。教育局按生源算账，说下学期撤并，孩子都转到镇中心小学。\n可四个孩子里最远的要翻一道梁，冬天天亮得晚，家长不放心。老校长教了三十年书，说只要还有一个孩子，他就愿意留下。\n撤并文件就压在桌上，就差一个盖章。",
    choices: [
      { t: "暂缓撤并，先配齐校车和冬季宿点", d: "账要算，孩子安全更要算。", fx: { popularity: 2, finance: -2, competence: 1 },
        v9: { chron: { cat: "民生", title: "留住村小", text: "暂缓村小撤并，先为远途学生配校车与冬季宿点。", tags: ["教育", "村小"] }, ledger: { type: "decision", title: "村小撤并", text: "暂缓村小撤并，先解决学生通学安全。", tags: ["民生", "教育"] }, local: { key: "home", t: "村小暂时保留，四个孩子有了冬季宿点" } } },
      { t: "按规划撤并，给四个孩子落实转学补助", d: "生源在减少，学校终究要集中。", fx: { achievement: 1, popularity: -1 },
        v9: { chron: { cat: "民生", title: "撤并村小", text: "按规划撤并村小，落实学生转学补助。", tags: ["教育", "撤并"] }, local: { key: "home", t: "村小撤并，四个孩子转去镇中心小学" } } },
      { t: "去村小坐一天，听听家长和老校长怎么说", d: "章先别盖。", fx: { popularity: 1 },
        v9: { chron: { cat: "民生", title: "村小一日", text: "到村小听家长与老校长意见后再议撤并。", tags: ["教育", "走访"] }, local: { key: "home", t: "县里来人在村小听了一天的课" } } }
    ] });
  def({ id: "v9-liv-04", cat: "基层民生", theme: "village", title: "井水发浑的那个月",
    kicker: "民生 · 饮水", cooldown: 22, weight: 1.3,
    text: "三个村的井水突然发浑，有老人说喝了肚子不舒服。上游那座小化工厂夜里还在排黑水。\n村民把水样端到你面前，瓶底一层灰白沉淀。环保的人说检测要一周，厂里说手续齐全。\n村口的水缸已经见底了。",
    choices: [
      { t: "先停厂、送水、再查，不能等报告出来", d: "人先喝上干净水，再论谁的责任。", fx: { popularity: 3, integrity: 2, finance: -1 },
        v9: { chron: { cat: "民生", title: "停厂送水", text: "井水受污染，先行停厂并组织送水，后启动调查。", tags: ["饮水", "应急"] }, ledger: { type: "decision", title: "饮水应急", text: "立即停厂送水并检测水源。", tags: ["民生", "环保"] }, local: { key: "home", t: "三个村井水发浑，县里送水车进村、化工厂停产" } } },
      { t: "等检测报告出来，按程序处理", d: "没有结论，不好动企业。", fx: { competence: 1, popularity: -2 },
        v9: { chron: { cat: "民生", title: "等报告", text: "井水发浑一事等待检测报告后再处理。", tags: ["饮水", "迟缓"] }, regret: { text: "井水发浑那几天，你让人等报告，村民多喝了几天浑水。", w: 3, tag: "crowd" } } },
      { t: "约谈企业负责人，限期整改并公开结果", d: "先把话说到底。", fx: { popularity: 1, achievement: 1 },
        v9: { chron: { cat: "民生", title: "约谈企业", text: "就井水污染约谈企业负责人，责令限期整改。", tags: ["饮水", "环保"] } } }
    ] });
  def({ id: "v9-liv-05", cat: "基层民生", theme: "field", title: "工资条上的红手印",
    kicker: "民生 · 欠薪", cooldown: 24, weight: 1.3,
    text: "工地门口的公示牌下，二十几个农民工按了红手印，欠薪已经半年。包工头说是开发商没拨款，开发商说是工程验收没过。\n年关将近，有人蹲在路边抽烟，有人抱着孩子等。\n劳动监察大队的人也在场，说手续还在协调。",
    choices: [
      { t: "由财政先行垫付工人工资，再向责任方追偿", d: "先让人回家过年。", fx: { popularity: 3, finance: -2, trust: 1 },
        v9: { chron: { cat: "民生", title: "垫付欠薪", text: "决定由财政先行垫付农民工欠薪，再依法追偿。", tags: ["欠薪", "垫付"] }, ledger: { type: "decision", title: "欠薪垫付", text: "财政先行垫付欠薪并追责。", tags: ["民生", "欠薪"] }, local: { key: "home", t: "二十多名农民工年前拿到了垫付的工资" } } },
      { t: "把开发商和包工头叫到一起，限期结清", d: "谁的责任谁领。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "民生", title: "限期结清", text: "召集开发商与包工头限期结清农民工工资。", tags: ["欠薪", "协调"] }, promise: { who: "农民工", text: "盯着欠薪结清情况，直到全部发到手", years: 1, tag: "crowd" } } },
      { t: "让监察大队按程序走，政府不直接介入", d: "依法行政，不能替企业垫钱。", fx: { popularity: -2 },
        v9: { chron: { cat: "民生", title: "按程序", text: "农民工欠薪交劳动监察按程序处理，未予垫付。", tags: ["欠薪", "程序"] }, regret: { text: "年关前那二十几个红手印，最后也没等到一个准信。", w: 3, tag: "crowd" } } }
    ] });
  def({ id: "v9-liv-06", cat: "基层民生", theme: "home", title: "独居老人家的灯",
    kicker: "民生 · 养老", cooldown: 22, weight: 1.2,
    text: "社区摸排发现，辖区里有十几位独居老人，有的几天没人敲过门。一位老人跌倒在家，第二天才被邻居发现。\n社区想办个日间照料点，场地有，缺经费也缺人。民政说要按项目申报，最快明年。\n老人的儿女大多在外地。",
    choices: [
      { t: "先建日间照料点，经费从办公费用里挤", d: "等不到明年的事，今年先办。", fx: { popularity: 2, finance: -1, family: 1 },
        v9: { chron: { cat: "民生", title: "照料点", text: "挤出经费在社区先办独居老人日间照料点。", tags: ["养老", "救急"] }, local: { key: "home", t: "社区办起了日间照料点，独居老人有人敲门了" } } },
      { t: "组织干部与志愿者结对，定期上门", d: "钱不够，人先顶上。", fx: { popularity: 2, trust: 1, energy: -2 },
        v9: { chron: { cat: "民生", title: "结对上门", text: "组织干部志愿者与独居老人结对定期上门。", tags: ["养老", "结对"] }, promise: { who: "独居老人", text: "让结对上门的制度不因检查结束而停掉", years: 2, tag: "crowd" } } },
      { t: "按程序申报项目，明年再启动", d: "没有预算，不好乱开口子。", fx: { competence: 1, popularity: -1 },
        v9: { chron: { cat: "民生", title: "明年再报", text: "日间照料点按程序申报，待来年预算安排。", tags: ["养老", "等待"] } } }
    ] });

  /* ================= 地方治理 ================= */
  def({ id: "v9-local-01", cat: "地方治理", theme: "town", title: "老城改造的第一锤",
    kicker: "城建 · 拆迁", cooldown: 24, weight: 1.4,
    text: "老城区改造方案定了，红线一划，要拆掉半条老街。多数住户盼着搬新房，只有街尾几户老人舍不得祖屋，有一位还要靠临街门面维持生计。\n开发商催着清场，说工期一天都耽误不起。\n老街的青石板上，还留着早晨菜贩洒下的水渍。",
    choices: [
      { t: "调整方案，保留老街门面和几户老人的住处", d: "城市要新，根也不能刨断。", fx: { popularity: 2, finance: -1, integrity: 1 },
        v9: { chron: { cat: "城建", title: "留住老街", text: "调整老城改造方案，保留老街门面与几户老人原住房。", tags: ["城建", "留根"] }, local: { key: "home", t: "老街半条保留下来，街尾的门面房还在" } } },
      { t: "按红线清场，补偿按最高标准执行", d: "公平补偿，但工程不能停。", fx: { achievement: 2, finance: -2, popularity: -1 },
        v9: { chron: { cat: "城建", title: "按期清场", text: "按红线推进老城清场，补偿按上限执行。", tags: ["城建", "拆迁"] }, local: { key: "home", t: "老城改造按期开工，街尾几户搬去了新区" } } },
      { t: "一户一户上门谈，谈妥一户动一户", d: "慢一点，别把事做绝。", fx: { popularity: 1, competence: 1 },
        v9: { chron: { cat: "城建", title: "逐户谈", text: "老城改造改为逐户协商、谈妥再动。", tags: ["城建", "协商"] }, local: { key: "home", t: "老城改造改成了一户一户坐下来谈" } } }
    ] });
  def({ id: "v9-local-02", cat: "地方治理", theme: "street", title: "夜市该摆在哪里",
    kicker: "城市 · 夜市", cooldown: 22, weight: 1.2,
    text: "入夏后，桥头的夜市越来越热闹，也招来投诉：有车过不去，沿街住户说吵到半夜。城管几次清理，摊贩和城管在桥上打起了游击。\n小贩们多是下岗职工和进城农户，其中一位摊主说：“不摆摊，孩子学费从哪来？”\n新修的市民广场空着，可离居民区太近。",
    choices: [
      { t: "在河堤规划固定摊位，统一管理、错时收摊", d: "堵不住就疏，规矩立清楚。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "城市", title: "夜市安家", text: "为桥头夜市在河堤划出固定摊位并错时管理。", tags: ["夜市", "疏导"] }, ledger: { type: "decision", title: "夜市规划", text: "划定夜市固定摊位与收摊时间。", tags: ["城市"] }, local: { key: "home", t: "桥头夜市搬到河堤，摊贩有了固定位置" } } },
      { t: "坚决取缔，还路于民", d: "城市秩序不能讨价还价。", fx: { reputation: 2, popularity: -2 },
        v9: { chron: { cat: "城市", title: "取缔夜市", text: "对桥头夜市予以取缔。", tags: ["夜市", "秩序"] }, local: { key: "home", t: "桥头夜市被取缔，桥上清净了，摊贩散了" } } },
      { t: "先去夜市走一圈，和摊主、住户都谈谈", d: "先听听两边的理。", fx: { popularity: 1 },
        v9: { chron: { cat: "城市", title: "夜市走访", text: "实地走访桥头夜市摊主与沿街住户。", tags: ["夜市", "走访"] }, local: { key: "home", t: "桥头夜市的问题被摆到桌面上，两边坐下来谈" } } }
    ] });
  def({ id: "v9-local-03", cat: "地方治理", theme: "town", title: "河道上的那片违建",
    kicker: "治理 · 拆违", cooldown: 24, weight: 1.2,
    text: "河道边一排违建仓库，汛期一到就挡住行洪。可仓库里堆着几十户小商户的货，其中几间还是当年为了安置拆迁户默许盖起来的。\n水利局的整改通知下了三次，没人愿意去动。\n汛期预报说，今年雨水偏多。",
    choices: [
      { t: "汛前坚决拆除，同时帮商户找安置仓", d: "河要通，人的生计也得有去处。", fx: { popularity: 1, achievement: 2, finance: -1 },
        v9: { chron: { cat: "治理", title: "拆违安置", text: "汛前拆除河道违建仓库，并协调商户安置仓库。", tags: ["拆违", "防汛"] }, local: { key: "home", t: "河道违建拆了，商户搬进了临时安置仓" } } },
      { t: "先拆挡住行洪的几间，其余限期自拆", d: "给个缓冲，汛期别出事。", fx: { competence: 1 },
        v9: { chron: { cat: "治理", title: "分步拆违", text: "先拆河道行洪断面内违建，其余限期自拆。", tags: ["拆违"] } } },
      { t: "等汛期过了再说，眼下先稳商户", d: "几十户人家的饭碗不能一夜砸了。", fx: { popularity: 1, achievement: -1 },
        v9: { chron: { cat: "治理", title: "暂缓拆违", text: "河道违建暂缓拆除，待汛期后再议。", tags: ["拆违", "拖延"] }, regret: { text: "河道边那片违建，你想着等汛期过去再拆。", w: 2, tag: "local" } } }
    ] });
  def({ id: "v9-local-04", cat: "地方治理", theme: "street", title: "政务大厅的最后一公里",
    kicker: "政务 · 办事", cooldown: 20, weight: 1.2,
    text: "新政务大厅启用一个月，群众还是抱怨：办一件事要跑三个窗口，每个窗口都让“先到那边开个证明”。\n一个抱着材料的中年人跑了一上午，在意见簿上写：“大厅大了，事还是难办。”\n窗口负责人说，系统是上面统一配的，改不了。",
    choices: [
      { t: "设综合窗口，让群众只跑一次、内部流转", d: "系统改不了，人可以先并起来。", fx: { competence: 2, popularity: 2 },
        v9: { chron: { cat: "政务", title: "综合窗口", text: "政务大厅设综合窗口，实行一次受理、内部流转。", tags: ["政务", "改革"] }, ledger: { type: "decision", title: "综合窗口", text: "推行一窗受理、内部流转。", tags: ["政务", "改革"] }, local: { key: "home", t: "政务大厅变一窗受理，群众不用来回跑" } } },
      { t: "建立投诉直查，哪个窗口推诿查哪个", d: "先治态度。", fx: { reputation: 2, peers: -1 },
        v9: { chron: { cat: "政务", title: "直查推诿", text: "对政务大厅窗口推诿问题建立投诉直查机制。", tags: ["政务", "作风"] } } },
      { t: "向上面反映系统问题，等统一升级", d: "根子在系统，不在窗口。", fx: { competence: 1 },
        v9: { chron: { cat: "政务", title: "反映系统", text: "就政务系统流转问题向上反映，等待统一升级。", tags: ["政务"] } } }
    ] });
  def({ id: "v9-local-05", cat: "地方治理", theme: "town", title: "一条路的早高峰",
    kicker: "交通 · 拥堵", cooldown: 22, weight: 1.1,
    text: "城区唯一的跨河桥，早高峰堵得水泄不通。群众建议修新桥，财政算了算说至少五年。\n交警提出先优化信号灯和单行线，公交公司提出加开两趟快线。规划局说这些只是临时办法。\n每天早上七点半，桥上的喇叭声传进临河的居民楼。",
    choices: [
      { t: "先上信号优化和公交快线，新桥列入五年规划", d: "远的要有规划，近的要有办法。", fx: { competence: 2, popularity: 1 },
        v9: { chron: { cat: "交通", title: "先治拥堵", text: "以信号优化与公交快线缓解跨河桥拥堵，新桥列入规划。", tags: ["交通", "治堵"] }, local: { key: "home", t: "跨河桥早高峰疏了些，新桥进了五年规划" } } },
      { t: "咬牙集中财力先修新桥", d: "长痛不如短痛。", fx: { achievement: 2, finance: -3 },
        v9: { chron: { cat: "交通", title: "集中财力修桥", text: "集中财力启动新城跨河桥建设。", tags: ["交通", "建设"] }, ledger: { type: "decision", title: "新桥立项", text: "集中财力率先启动跨河新桥。", tags: ["交通"] } } },
      { t: "先调研论证，暂不做决定", d: "别拍脑袋。", fx: { reputation: 1 },
        v9: { chron: { cat: "交通", title: "调研论证", text: "跨河桥拥堵问题先行调研论证。", tags: ["交通", "调研"] } } }
    ] });

  /* ================= 经济财政 ================= */
  def({ id: "v9-eco-01", cat: "经济财政", theme: "factory", title: "招商饭桌上的那张纸",
    kicker: "经济 · 招商", cooldown: 20, weight: 1.4,
    text: "外地老板来谈投资，席间递过一张纸：要政策、要土地、要税收返还，还暗示“别的县给得更多”。\n项目落地能带来数百个就业岗位，但算细账，前五年财政几乎拿不到钱。\n园区里的地已经平整好了，就等项目签约。",
    choices: [
      { t: "逐项算清财政承受能力，守住底线再谈", d: "招来的企业得留得住，也得算得过账。", fx: { competence: 2, integrity: 1 },
        v9: { chron: { cat: "经济", title: "算账招商", text: "对招商项目逐项测算财政承受能力，守住优惠底线。", tags: ["招商", "算账"] }, ledger: { type: "decision", title: "招商底线", text: "招商优惠以财政可承受为限。", tags: ["经济"] } } },
      { t: "答应条件先签下来，落地了再说", d: "先把项目和就业拉进来。", fx: { achievement: 3, finance: -2 },
        v9: { chron: { cat: "经济", title: "优惠签约", text: "以较大优惠条件签下招商项目。", tags: ["招商", "让利"], }, ledger: { type: "decision", title: "招商签约", text: "以税收返还与低价土地签下项目。", tags: ["经济", "招商"] } } },
      { t: "只给标准化政策，不搞私下承诺", d: "规矩摆在明处。", fx: { integrity: 2, achievement: -1 },
        v9: { chron: { cat: "经济", title: "明处招商", text: "只按公开政策与客商洽谈，不作私下承诺。", tags: ["招商", "透明"] } } }
    ] });
  def({ id: "v9-eco-02", cat: "经济财政", theme: "office", title: "工资发放日的前三天",
    kicker: "财政 · 保工资", cooldown: 24, weight: 1.4,
    text: "财政局长报来数字：这个月工资缺口还差一截，账上的钱只够发教师和医疗系统，机关干部得往后拖几天。\n有人建议先挪一笔专项资金周转，下个月再补回去；也有人建议把几个在建项目先停一停。\n办公室外面，等着报销单据的人排到了走廊。",
    choices: [
      { t: "停缓两个非紧急项目，先把工资发齐", d: "人心散了，什么都干不成。", fx: { finance: 1, peers: 2, achievement: -1 },
        v9: { chron: { cat: "财政", title: "保工资", text: "停缓非紧急项目，优先保障当月工资发放。", tags: ["财政", "三保"] }, ledger: { type: "decision", title: "保工资", text: "停缓项目保当月工资。", tags: ["财政"] } } },
      { t: "先挪专项资金周转，下月归还", d: "账面上的事，周转得开就行。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "财政", title: "挪用周转", text: "临时挪用专项资金周转发放工资。", tags: ["财政", "挪用"] }, regret: { text: "那笔被挪来发工资的专项资金，后来补得很吃力。", w: 2, tag: "finance" } } },
      { t: "如实向干部职工说明情况，分两批发放", d: "把难处摊开讲。", fx: { peers: 1, integrity: 1 },
        v9: { chron: { cat: "财政", title: "分批发放", text: "向干部职工如实说明财政困难，工资分两批发放。", tags: ["财政", "坦诚"] } } }
    ] });
  def({ id: "v9-eco-03", cat: "经济财政", theme: "factory", title: "工业园里的半拉子厂房",
    kicker: "经济 · 项目", cooldown: 26, weight: 1.3,
    text: "三年前引进的工业园项目，如今只剩一片半拉子厂房。老板资金链断了，人已经联系不上，银行在催贷，几十个工人还等着安置。\n当初签约时，县里给了不少承诺。\n园区空地被风刮得沙沙响。",
    choices: [
      { t: "依法处置资产，先安置工人再清盘", d: "项目可以烂，人不能被拖着。", fx: { popularity: 2, competence: 1 },
        v9: { chron: { cat: "经济", title: "处置烂尾", text: "依法清盘半拉子工业园项目，优先安置工人。", tags: ["项目", "处置"] }, local: { key: "home", t: "半拉子厂房被依法处置，工人拿到安置费" } } },
      { t: "继续招商接盘，给新投资方更多优惠", d: "盘活了，之前的账才好说。", fx: { achievement: 2, finance: -1 },
        v9: { chron: { cat: "经济", title: "另寻接盘", text: "为半拉子厂房寻找新投资方接盘。", tags: ["项目", "接盘"] } } },
      { t: "追责当初拍板的人，总结教训", d: "总得有人为这笔账负责。", fx: { integrity: 2, peers: -1 },
        v9: { chron: { cat: "经济", title: "追责烂尾", text: "对半拉子项目当初的决策进行追责与总结。", tags: ["项目", "追责"] } } }
    ] });
  def({ id: "v9-eco-04", cat: "经济财政", theme: "office", title: "税收“开门红”的数字",
    kicker: "财政 · 数字", cooldown: 24, weight: 1.2,
    text: "一季度税收出来，比预期低了一截。有人出主意：让几家重点企业先把下季度的税预缴一部分，把“开门红”的数字做上来，下半年再冲抵。\n企业老板在电话里没有明说，但意思传到了。\n上报的截止时间就在后天。",
    choices: [
      { t: "不搞预缴，如实上报", d: "数字难看点就难看点。", fx: { integrity: 3, achievement: -1 },
        v9: { chron: { cat: "财政", title: "如实上报", text: "拒绝让企业预缴税款，如实上报一季度数字。", tags: ["财政", "求真"] }, ledger: { type: "decision", title: "不搞预缴", text: "税收数字如实上报。", tags: ["财政"] } } },
      { t: "同意协调预缴，先过这一关", d: "全年任务重，不能一开始就掉队。", fx: { achievement: 2, integrity: -2 },
        v9: { chron: { cat: "财政", title: "预缴冲量", text: "协调重点企业预缴税款以保“开门红”。", tags: ["财政", "数字"] }, regret: { text: "那次“开门红”是让企业预缴出来的，年底账面很难看。", w: 2, tag: "finance" } } },
      { t: "把缺口原因拆清楚，向上面说明实际情况", d: "讲清楚为什么，比硬撑强。", fx: { integrity: 2, competence: 2 },
        v9: { chron: { cat: "财政", title: "说明缺口", text: "向上面说明一季度税收缺口的原因与应对。", tags: ["财政", "坦诚"] } } }
    ] });

  /* ================= 仕途组织 ================= */
  def({ id: "v9-career-01", cat: "仕途组织", theme: "office", title: "考察组的谈话名单",
    kicker: "组织 · 考察", cooldown: 26, weight: 1.3,
    text: "考察组下来谈话，名单是办公室拟的：清一色的科室负责人和平时走得近的人。\n考察组长随口问了一句：“有没有平时提反对意见的同志？”\n桌角放着一份基层干部名册，有几个名字被人用铅笔圈过，又擦掉了。",
    choices: [
      { t: "把几个爱提意见的基层干部也加进名单", d: "听好话容易，听真话才难。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "组织", title: "加进意见者", text: "主动将常提意见的基层干部加入考察谈话名单。", tags: ["考察", "胸襟"] } } },
      { t: "按原名单谈话，另请考察组随机抽人", d: "交给组织来定。", fx: { integrity: 1 },
        v9: { chron: { cat: "组织", title: "随机抽取", text: "请考察组在原名单外随机抽取谈话对象。", tags: ["考察"] } } },
      { t: "维持名单，安排干部提前打好招呼", d: "谈话不出岔子就好。", fx: { achievement: 1, integrity: -2 },
        v9: { chron: { cat: "组织", title: "打招呼", text: "考察谈话前安排干部打招呼。", tags: ["考察", "拉票"], }, regret: { text: "考察组那次谈话，听见的多是事先排好的话。", w: 2, tag: "career" } } }
    ] });
  def({ id: "v9-career-02", cat: "仕途组织", theme: "office", title: "民主推荐会上的那张票",
    kicker: "组织 · 推荐", cooldown: 28, weight: 1.2,
    text: "民主推荐会开始前，有人把一张折好的纸塞到你手里：某位候选人的“情况介绍”。\n会场里，几位平时不怎么说话的同事都在看你。你投不投这一票，有些人比你自己还在意。\n票箱就放在前排桌上。",
    choices: [
      { t: "按自己的判断投票，不理会递来的纸", d: "这一票只写自己认得的人。", fx: { integrity: 3 },
        v9: { chron: { cat: "组织", title: "独立投票", text: "民主推荐会上按自身判断投票，未受递条影响。", tags: ["推荐", "原则"] } } },
      { t: "看完材料，按其中情况如实判断", d: "了解比避开更重要。", fx: { integrity: 1, competence: 1 },
        v9: { chron: { cat: "组织", title: "参考材料", text: "参阅候选人材料后作出推荐选择。", tags: ["推荐"] } } },
      { t: "跟着多数人的意思投，不给以后添麻烦", d: "大家都选他，总不会错。", fx: { peers: 1, integrity: -1 },
        v9: { chron: { cat: "组织", title: "随大流", text: "民主推荐随多数人意向投票。", tags: ["推荐", "从众"] } } }
    ] });
  def({ id: "v9-career-03", cat: "仕途组织", theme: "office", title: "民主生活会上的第三条",
    kicker: "组织 · 生活会", cooldown: 26, weight: 1.2,
    text: "民主生活会开到自我批评环节，班子里几个人照着稿子念“工作方法有时简单”“学习还不够深入”，一条比一条客气。\n轮到你点评。联络指导组的同志坐在角落里，笔停在纸上。\n如果也这么念下去，这场会半小时就能结束。",
    choices: [
      { t: "点出具体问题，不绕弯子", d: "生活会不是茶话会。", fx: { integrity: 2, peers: -1 },
        v9: { chron: { cat: "组织", title: "生活会直说", text: "民主生活会上点出班子成员的具体问题。", tags: ["生活会", "直率"] } } },
      { t: "先带头把自己的问题说透", d: "自己先下不来台，别人才敢。", fx: { integrity: 3, peers: 1 },
        v9: { chron: { cat: "组织", title: "带头认领", text: "民主生活会上带头把自身问题说透。", tags: ["生活会", "带头"] } } },
      { t: "照惯例提两条温和意见，把会开完", d: "团结比什么都重要。", fx: { peers: 1 },
        v9: { chron: { cat: "组织", title: "温和意见", text: "民主生活会上按惯例提出两条温和意见。", tags: ["生活会", "客气"] } } }
    ] });
  def({ id: "v9-career-04", cat: "仕途组织", theme: "office", title: "调令来的那一天",
    kicker: "组织 · 调任", cooldown: 32, weight: 1.1,
    text: "调令来得突然。手头有三件事还没办完：一个签约在即的项目，一件拖着没解决的纠纷，还有答应过一户人家的事。\n交接只有三天。新来的同志还没到，办公室催着列一个移交清单。\n窗台上的绿萝刚长出两片新叶。",
    choices: [
      { t: "把没办完的事逐条写进移交清单，注明进度", d: "人走事不断。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "组织", title: "移交清单", text: "调任前列出未办事项清单并逐条注明进度。", tags: ["调任", "交接"], ch: 8 }, ledger: { type: "decision", title: "移交清单", text: "将未完成事项逐条移交并注明进度。", tags: ["调任"] } } },
      { t: "把最急的那件办完再走", d: "不留尾巴。", fx: { achievement: 2, energy: -3 },
        v9: { chron: { cat: "组织", title: "办完再走", text: "调令下达后坚持把最急的一件事办结再赴任。", tags: ["调任", "尽责"], ch: 8 } } },
      { t: "按常规交接，剩下的事交给新同志", d: "到了新岗位，自有新任务。", fx: { reputation: 1 },
        v9: { chron: { cat: "组织", title: "常规交接", text: "按常规办理调任交接。", tags: ["调任"], ch: 8 } } }
    ] });

  /* ================= 政治斗争 ================= */
  def({ id: "v9-pol-01", cat: "政治斗争", theme: "meeting", title: "常委会上的不同意见",
    kicker: "会议 · 分歧", cooldown: 24, weight: 1.4,
    text: "常委会研究一项大额支出，会上出现两种意见。分管副职把难处说得很直，另一位则认为机不可失。\n轮到你表态时，所有人都看着你。其实两种意见各有道理，只是没人愿意先退一步。\n会议纪要等着定调。",
    choices: [
      { t: "暂缓拍板，让两方各补充一份可行性材料", d: "吵不出结果，就用事实说话。", fx: { competence: 2 },
        v9: { chron: { cat: "会议", title: "暂缓定调", text: "常委会分歧事项暂缓拍板，要求两方补充可行性材料。", tags: ["常委会", "审慎"] } } },
      { t: "支持分管副职的审慎意见", d: "财政的底子摆在那里。", fx: { finance: 1, achievement: -1 },
        v9: { chron: { cat: "会议", title: "审慎定调", text: "常委会上采纳审慎意见，放缓大额支出。", tags: ["常委会", "财政"] } } },
      { t: "拍板支持上项目，出了问题自己担", d: "机会错过就没了。", fx: { achievement: 3, reputation: -1 },
        v9: { chron: { cat: "会议", title: "拍板上项", text: "常委会上拍板支持大额项目，自担决策责任。", tags: ["常委会", "担当"] }, ledger: { type: "decision", title: "大额支出决策", text: "拍板上马争议项目并承担决策责任。", tags: ["会议", "决策"] } } }
    ] });
  def({ id: "v9-pol-02", cat: "政治斗争", theme: "night", title: "匿名信上的笔迹",
    kicker: "暗流 · 匿名信", cooldown: 30, weight: 1.3,
    text: "一封匿名信寄到了纪检部门，反映你在某个项目上的问题，内容半真半假。信里提到的时间、地点都对得上。\n有人劝你“找找关系压下去”，也有人说“清者自清，不必理会”。\n深夜你翻出那年的工作日志，一页一页核对。",
    choices: [
      { t: "主动向组织说明情况，接受核查", d: "真金不怕火，但得自己站出来。", fx: { integrity: 3, reputation: 1 },
        v9: { chron: { cat: "斗争", title: "主动说明", text: "就匿名信反映事项主动向组织说明并接受核查。", tags: ["匿名信", "坦然"] }, ledger: { type: "decision", title: "接受核查", text: "主动向组织说明匿名信反映情况。", tags: ["纪检"] } } },
      { t: "托人打听是谁写的，先把源头按住", d: "不能让人背后捅刀子。", fx: { reputation: 1, integrity: -2 },
        v9: { chron: { cat: "斗争", title: "追查源头", text: "托人打听匿名信来源。", tags: ["匿名信", "私下"] }, regret: { text: "那封匿名信之后，你先想到的是查谁写的，而不是查自己。", w: 2, tag: "pol" } } },
      { t: "不理会，照常工作", d: "查来查去，总会清楚。", fx: { reputation: -1, integrity: 1 },
        v9: { chron: { cat: "斗争", title: "不理会", text: "对匿名信未作回应，照常工作。", tags: ["匿名信", "沉默"] } } }
    ] });
  def({ id: "v9-pol-03", cat: "政治斗争", theme: "meeting", title: "一次站队的饭局",
    kicker: "关系 · 饭局", cooldown: 30, weight: 1.2,
    text: "一位即将退下来的老领导做东，请了几位老部下，说是叙旧。席间话锋一转，谈起某位候选人的“不是”。\n在座的人都听得出意思：这顿饭吃完，总要有人表个态。\n酒过三巡，老领导的目光落到你身上。",
    choices: [
      { t: "谈旧不谈新，把话题岔开", d: "饭可以吃，队不能站。", fx: { integrity: 2, peers: 1 },
        v9: { chron: { cat: "斗争", title: "岔开话题", text: "老领导饭局上被要求表态，婉转岔开话题。", tags: ["饭局", "分寸"] } } },
      { t: "顺着老领导的话表个态", d: "总得给老面子。", fx: { peers: 2, integrity: -1 },
        v9: { chron: { cat: "斗争", title: "饭桌表态", text: "在饭局上顺着老领导意思表了态。", tags: ["饭局", "站队"] }, mem: { k: "表态", t: "饭桌上那句附和的话，有人记在了心里。", w: 2 } } },
      { t: "起身告辞，说身体不适", d: "借故离席，谁也不得罪。", fx: { peers: -1 },
        v9: { chron: { cat: "斗争", title: "借故离席", text: "老领导饭局上借故提前离席。", tags: ["饭局", "回避"] } } }
    ] });
  def({ id: "v9-pol-04", cat: "政治斗争", theme: "office", title: "那份签字顺序",
    kicker: "公文 · 联签", cooldown: 24, weight: 1.2,
    text: "一份联合上报文件，涉及两个部门。谁先签字，谁就担主要责任；谁后签字，谁就能挑毛病。\n两个部门负责人谁也不肯先落笔，文件在你桌上压了三天。\n上面催报的电话已经打来两次。",
    choices: [
      { t: "由你首先签，责任写清楚由你牵头", d: "总得有人先落笔。", fx: { integrity: 2, competence: 1 },
        v9: { chron: { cat: "斗争", title: "率先签字", text: "联合上报文件由自己首先签字并明确牵头责任。", tags: ["联签", "担责"] } } },
      { t: "把两家叫到一起，当面把分歧记进文件", d: "有分歧就写进去。", fx: { integrity: 3, competence: 1 },
        v9: { chron: { cat: "斗争", title: "写入分歧", text: "召集两部门会商，将分歧如实写入联合文件。", tags: ["联签", "透明"] } } },
      { t: "让两个部门继续协调，协调好再报", d: "程序不能跳。", fx: { competence: -1 },
        v9: { chron: { cat: "斗争", title: "继续协调", text: "联合文件交由两部门继续协调。", tags: ["联签", "拖延"] } } }
    ] });

  /* ================= 人物关系 ================= */
  def({ id: "v9-rel-01", cat: "人物关系", theme: "office", title: "老部下的请托", npc: "any", role: "老部下", cooldown: 22, weight: 1.5,
    text: "{NAME}跟你跑了多年基层，办事踏实。今天他第一次开口：孩子毕业想进你分管的单位，笔试过了，面试怕有闪失，想请你“关照一句”。\n他说完就低头搓手，像是怕你为难。\n桌上的茶还热着。",
    choices: [
      { t: "明确告诉他这事不能打招呼，但可以帮他问问政策", d: "情分归情分，规矩归规矩。", fx: { integrity: 3, peers: -1 },
        v9: { rel: { trust: 2, like: 1 }, mem: { k: "婉拒请托", t: "他托你为孩子的事打招呼，你讲了规矩，也给了办法。", w: 3 }, chron: { cat: "人情", title: "婉拒请托", text: "对{NAME}为孩子招考的请托，明确不打招呼、帮问政策。", tags: ["请托", "原则"] } } },
      { t: "答应帮问一句，不算什么大事", d: "多年的交情摆在那里。", fx: { peers: 2, integrity: -2 },
        v9: { rel: { like: 4, favor: 2 }, mem: { k: "应了请托", t: "你答应替他家孩子问一句。", w: 3 }, chron: { cat: "人情", title: "应下请托", text: "答应为{NAME}孩子招考一事打招呼。", tags: ["请托", "人情"], }, regret: { text: "{NAME}孩子招考那次，你终究还是开了口。", w: 2, tag: "rel" } } },
      { t: "不置可否，让他按程序走", d: "不答应，也不驳面子。", fx: { integrity: 1 },
        v9: { rel: { trust: -1 }, mem: { k: "没有回应", t: "他请你关照孩子的事，你没有给准话。", w: 1 } } }
    ] });
  def({ id: "v9-rel-02", cat: "人物关系", theme: "office", title: "替人背下来的那口锅", npc: "any", role: "下属", cooldown: 24, weight: 1.4,
    text: "一份报表出了错，数字对不上，上面追责下来。具体承办的{NAME}红着眼圈站在门口，说那天家里孩子发烧，忙中出错。\n按职责，签字的负责人也有责任；可若是你开口，板子多半只落在她一个人身上。\n走廊里的人在等你的说法。",
    choices: [
      { t: "主动担起领导责任，再按制度处理具体问题", d: "板子不能全打在干活的人身上。", fx: { integrity: 2, peers: 2 },
        v9: { rel: { like: 5, trust: 4 }, mem: { k: "替她担责", t: "报表出错时，你先担了领导责任。", w: 4 }, chron: { cat: "人情", title: "担责护下", text: "报表出错，主动承担领导责任后再按制度处理。", tags: ["担责", "下属"] } } },
      { t: "按制度追责，同时安排人帮她补上业务", d: "错要认，本事也要长。", fx: { integrity: 2, competence: 1 },
        v9: { rel: { trust: 2 }, mem: { k: "按制度", t: "出了问题你按制度追责，也让人帮她把业务补起来。", w: 2 } } },
      { t: "让她自己写检查，把责任厘清", d: "谁承办谁负责。", fx: { reputation: 1 },
        v9: { rel: { trust: -2, fear: 1 }, mem: { k: "检查", t: "那次报表出错，她一个人写了检查。", w: 2 } } }
    ] });
  def({ id: "v9-rel-03", cat: "人物关系", theme: "office", title: "老领导的电话", npc: "boss", role: "老领导", cooldown: 26, weight: 1.5,
    text: "退休多年的{NAME}打来电话，声音比从前低了些。他有个旧部下属的单位遇到点麻烦，想请你在“适当的时候”帮着说句话。\n他说得很含蓄，最后补了一句：“要是为难，就当我没打这个电话。”\n你握着话筒，想起当年他是怎么带你入门的。",
    choices: [
      { t: "答应了解情况，但明说只按规矩办", d: "情要还，原则也不能丢。", fx: { integrity: 2, peers: 1 },
        v9: { rel: { trust: 2 }, mem: { k: "讲明原则", t: "老领导来电话说情，你答应了解但讲明按规矩办。", w: 3 }, chron: { cat: "人情", title: "老领导来电", text: "接到{NAME}说情电话，答应了解情况但坚持按规矩办。", tags: ["老领导", "原则"] } } },
      { t: "应承下来，回头帮着打个招呼", d: "他开口一次不容易。", fx: { peers: 2, integrity: -2 },
        v9: { rel: { like: 4, favor: 2 }, mem: { k: "还情", t: "他退休多年第一次开口，你应了下来。", w: 3 }, chron: { cat: "人情", title: "应下人情", text: "答应为{NAME}旧部的事打招呼。", tags: ["老领导", "人情"], }, regret: { text: "老领导那个电话，你终究还是应承了不该应承的话。", w: 2, tag: "rel" } } },
      { t: "委婉说明现在的位置不好插手", d: "少惹一事是一事。", fx: { peers: -1 },
        v9: { rel: { like: -3, trust: -2 }, mem: { k: "被婉拒", t: "他难得开口，你婉言推辞了。", w: -2 } } }
    ] });
  def({ id: "v9-rel-04", cat: "人物关系", theme: "night", title: "深夜送来的那筐土鸡蛋", npc: "any", role: "同事", cooldown: 22, weight: 1.2,
    text: "晚上加班，{NAME}提着一筐土鸡蛋来到办公室，说是老家亲戚带来的，不值钱，让你补补身子。\n筐底压着一个信封，摸着不薄。\n他放下东西就走，楼道里传来急促的脚步声。",
    choices: [
      { t: "追出去把信封退回去，鸡蛋按市价买下", d: "人情可以有，信封不能收。", fx: { integrity: 3 },
        v9: { rel: { trust: 1, fear: 1 }, mem: { k: "退回信封", t: "送来的土鸡蛋你买下了，信封追出去退了。", w: 3 }, chron: { cat: "人情", title: "退回信封", text: "退回{NAME}送来的信封，按市价买下土鸡蛋。", tags: ["廉洁", "人情"] } } },
      { t: "只留下鸡蛋，信封让办公室登记上交", d: "按程序来。", fx: { integrity: 3 },
        v9: { rel: { fear: 2 }, mem: { k: "登记上交", t: "那筐鸡蛋留下了，信封交给办公室登记。", w: 3 }, ledger: { type: "decision", title: "上交礼金", text: "将礼金登记上交。", tags: ["廉洁"] } } },
      { t: "收下，想着以后找机会还个人情", d: "机关里往来，谁没个难处。", fx: { integrity: -3, peers: 1 },
        v9: { rel: { like: 2, favor: 2 }, mem: { k: "收下信封", t: "那晚他送来的信封，你收下了。", w: 3 }, regret: { text: "那筐鸡蛋底下的信封，你收下了，后来总想还回去。", w: 3, tag: "rel" } } }
    ] });

  /* ================= 家庭私人 ================= */
  def({ id: "v9-fam-01", cat: "家庭私人", theme: "home", title: "孩子升学填志愿", cooldown: 30, weight: 1.3,
    when: function (c) { return c.kids.length > 0; },
    bind: function (c) { var k = c.kids[0]; return { NAME: k.name || "孩子", KID_ID: k.name || "孩子" }; },
    text: "{NAME}要填志愿了，拿着报名表来问你意见。你想让他/她选个稳妥的专业，将来少吃苦；孩子却说想学地质，去野外跑。\n家里人意见不合，饭桌上突然安静下来。{SPOUSE}放下筷子，说：“你天天忙工作，这会儿倒来拿主意了。”\n报名表要家长签字。",
    choices: [
      { t: "尊重孩子的选择，陪他把想走的路想清楚", d: "路是他自己的，摔了也不冤。", fx: { family: 3, bond: 2 },
        v9: { chron: { cat: "家事", title: "升学志愿", text: "孩子填志愿，尊重其学地质的意愿。", tags: ["家庭", "孩子"], ch: 9 }, bond: 2 } },
      { t: "坚持稳妥的专业，把自己的经验讲给他听", d: "吃过的亏，总想替孩子绕开。", fx: { family: 1 },
        v9: { chron: { cat: "家事", title: "稳妥志愿", text: "为孩子升学志愿与其长谈，建议选择稳妥专业。", tags: ["家庭", "孩子"], ch: 9 } } },
      { t: "把决定权交给配偶和孩子，自己签字即可", d: "家里的事，自己总是缺席。", fx: { family: -1 },
        v9: { chron: { cat: "家事", title: "签字", text: "孩子升学志愿交由家人决定，自己只签了字。", tags: ["家庭", "缺席"], ch: 9 }, regret: { text: "孩子填志愿那天，你把决定权推给了家里人。", w: 2, tag: "family" } } }
    ] });
  def({ id: "v9-fam-02", cat: "家庭私人", theme: "home", title: "父母第一次进城", cooldown: 32, weight: 1.3,
    when: function (c) { return c.parents.some(function (p) { return p.alive !== false; }); },
    bind: function (c) { var p = c.parents.filter(function (x) { return x.alive !== false; })[0] || {}; return { NAME: p.name || p.rel || "父亲", REL: p.rel || "父亲" }; },
    text: "{NAME}头一回到你工作的城里来，拎着编织袋，装着自家腌的咸菜和晒干的红薯。\n站在机关大院门口，老人拘谨地不肯进去，说鞋上有泥。你在楼上开会，秘书打电话说人在门口等了一会儿了。\n会还有半小时才散。",
    choices: [
      { t: "请假下楼，先带老人在城里转转", d: "会可以改期，爹娘等不了几回。", fx: { family: 3, energy: -2 },
        v9: { chron: { cat: "家事", title: "陪父母进城", text: "放下手头会议，陪来城里的{NAME}逛了逛。", tags: ["家庭", "父母"], ch: 9 }, bond: 2 } },
      { t: "让秘书先安排老人到食堂吃饭，散会就去", d: "先把会开完。", fx: { family: 1 },
        v9: { chron: { cat: "家事", title: "食堂等候", text: "{NAME}来城里，请人先安排吃饭，散会后才见到。", tags: ["家庭", "父母"], ch: 9 } } },
      { t: "让老人先坐车回去，改日再接", d: "手头实在走不开。", fx: { family: -2 },
        v9: { chron: { cat: "家事", title: "先让回去", text: "{NAME}来城里未及相见，让其先返回。", tags: ["家庭", "亏欠"], ch: 9 }, regret: { text: "{NAME}第一次来城里，在门口等了一会儿又回去了。", w: 3, tag: "family" } } }
    ] });
  def({ id: "v9-fam-03", cat: "家庭私人", theme: "home", title: "亲戚找上门", cooldown: 26, weight: 1.3,
    text: "老家的表叔带着儿子找上门，说孩子想找份工作，听说你在城里“说得上话”。\n表叔当年帮过你家不少忙，逢年过节总念着旧情。他坐在客厅里，一杯茶喝了半天，欲言又止。\n{SPOUSE}在厨房里，没有说话。",
    choices: [
      { t: "帮着打听招聘信息，但不打招呼", d: "信息可以给，后门不能开。", fx: { integrity: 2, family: 1 },
        v9: { chron: { cat: "家事", title: "亲戚求职", text: "亲戚上门求职，只提供招聘信息，未打招呼。", tags: ["家庭", "原则"], ch: 9 }, bond: 1 } },
      { t: "留饭，但明确说这个口子不能开", d: "把话说清楚，比含糊强。", fx: { integrity: 2, family: -1 },
        v9: { chron: { cat: "家事", title: "留饭讲清", text: "亲戚请托求职，留饭并说明不能打招呼。", tags: ["家庭", "原则"], ch: 9 } } },
      { t: "给熟人单位打个电话试试", d: "亲戚一场，能帮就帮。", fx: { family: 2, integrity: -2 },
        v9: { chron: { cat: "家事", title: "帮亲戚打电话", text: "为亲戚求职给熟人单位打了招呼。", tags: ["家庭", "人情"], ch: 9 }, regret: { text: "为表叔家孩子找工作打的那个电话，你后来不太愿提起。", w: 2, tag: "family" } } }
    ] });
  def({ id: "v9-fam-04", cat: "家庭私人", theme: "home", title: "结婚纪念日的那顿饭", cooldown: 34, weight: 1.3,
    when: function (c) { return c.spouse && c.fam && c.fam.marry !== false; },
    text: "今天是你们结婚纪念日。{SPOUSE}提前订了小馆子，说好晚上七点。\n六点半，办公室来电话：下面乡镇出了点突发情况，需要你协调。\n你站在办公室窗前，看着桌上那张写着饭店名字和桌号的纸条。",
    choices: [
      { t: "先到场处理，电话里向爱人说明情况", d: "日子可以补，事不能拖。", fx: { achievement: 2, family: -1 },
        v9: { chron: { cat: "家事", title: "纪念日失约", text: "结婚纪念日因突发情况失约，电话向{SPOUSE}说明。", tags: ["家庭", "工作"], ch: 9 }, bond: -1 } },
      { t: "让副手先去，自己吃完这顿饭再去", d: "一年就这一顿。", fx: { family: 3, competence: -1 },
        v9: { chron: { cat: "家事", title: "纪念日晚饭", text: "结婚纪念日先陪{SPOUSE}吃饭，再赶往现场。", tags: ["家庭", "纪念日"], ch: 9 }, bond: 3 } },
      { t: "直接赶去现场，连电话也忘了打", d: "一忙起来就顾不上了。", fx: { achievement: 2, family: -3 },
        v9: { chron: { cat: "家事", title: "失约", text: "结婚纪念日没打招呼就赶去处理突发情况。", tags: ["家庭", "亏欠"], ch: 9 }, bond: -3, regret: { text: "结婚纪念日那顿没吃成的饭，{SPOUSE}再没提过。", w: 2, tag: "family" } } }
    ] });

  /* ================= 生死离别（补充） ================= */
  def({ id: "v9-death-01", cat: "生死离别", theme: "funeral", title: "倒在会议桌旁的同事", npc: "any", role: "同事", cooldown: 40, weight: 1.2,
    when: function (c) { return yrs(c) >= 2; },
    text: "{NAME}在连续加了几天班后，倒在了会议室里，送医院没能抢救过来。\n他桌上还摊着一份没写完的材料，保温杯里的茶还是满的。家里留下年迈的父母和还在上中学的孩子。\n单位同事凑钱，办公室在商量抚恤和后事。",
    choices: [
      { t: "亲自操办后事，按政策落实家属抚恤", d: "人能做的，也就是这些了。", fx: { peers: 2, integrity: 2, finance: -1 },
        v9: { chron: { cat: "生死", title: "送别{NAME}", text: "{NAME}积劳猝逝，亲自安排后事并落实家属抚恤。", tags: ["送别", "同事"], ch: 9 }, mem: { k: "送别", t: "{NAME}走得太突然，你替他操办了后事。", w: 3 }, ledger: { type: "decision", title: "同事身后事", text: "为{NAME}落实抚恤并办理后事。", tags: ["生死"] } } },
      { t: "推动单位体检和加班制度整改", d: "不能再有人这样倒下。", fx: { peers: 2, competence: 1 },
        v9: { chron: { cat: "生死", title: "整改加班", text: "{NAME}去世后，推动单位年度体检与加班调休制度整改。", tags: ["送别", "制度"], ch: 9 }, ledger: { type: "decision", title: "体检与调休", text: "建立年度体检与强制调休制度。", tags: ["制度", "生死"] } } },
      { t: "按常规程序由办公室处理", d: "单位有单位的规矩。", fx: { reputation: 1 },
        v9: { chron: { cat: "生死", title: "按常规", text: "{NAME}去世后，后事交由办公室按常规办理。", tags: ["送别"], ch: 9 }, regret: { text: "{NAME}倒在会议室那天，你没来得及见他最后一面。", w: 2, tag: "life" } } }
    ] });
  def({ id: "v9-death-02", cat: "生死离别", theme: "memory", title: "老同学的一封信", cooldown: 42, weight: 1.2,
    when: function (c) { return yrs(c) >= 4; },
    text: "同学群里传来消息：当年睡你下铺的老同学病重，想见见老同学。你上一次见他，还是十年前的聚会。\n他如今在老家一所中学教书，一辈子没离开过讲台。\n手机屏幕亮着，他的头像还是当年那张黑白合影。",
    choices: [
      { t: "请一天假赶回去看他", d: "有些面，见一面少一面。", fx: { family: 2, energy: -2 },
        v9: { chron: { cat: "生死", title: "探病", text: "专程回老家探望病重的老同学。", tags: ["故人", "探病"], ch: 9 }, regret: { text: "老同学病重那次，你赶回去见了最后一面。", w: 1, tag: "life" } } },
      { t: "先打个电话，约好下周再去", d: "手头的事安排不开。", fx: { reputation: 1 },
        v9: { chron: { cat: "生死", title: "电话相约", text: "给病重老同学打电话，约定下周探望。", tags: ["故人"], ch: 9 }, promise: { who: "老同学", text: "下周回老家探望病重的老同学", years: 1, tag: "friend" } } },
      { t: "录一段视频托同学带去", d: "人不到，话到了。", fx: { family: 1 },
        v9: { chron: { cat: "生死", title: "视频问候", text: "录制视频托同学带给病重老同学。", tags: ["故人"], ch: 9 } } }
    ] });

  /* ================= 历史特殊 ================= */
  def({ id: "v9-hist-01", cat: "历史特殊", theme: "memory", title: "建县纪念日的旧档案", cooldown: 40, weight: 1.2,
    when: function (c) { return yrs(c) >= 3; },
    text: "县里筹备建县纪念展，档案局翻出一批旧文件：有当年修水库的民工名册，有历次灾害的记录，也有几份没能落实的批示。\n展览筹备组问你，那些没办成的旧事要不要展。\n玻璃展柜擦得很亮，老照片上的人大多已经不在了。",
    choices: [
      { t: "要展，把没办成的也如实标注出来", d: "历史不是只挑好看的那一页。", fx: { integrity: 2, popularity: 1 },
        v9: { chron: { cat: "历史", title: "如实布展", text: "建县纪念展如实展出未落实的旧批示与历史欠账。", tags: ["历史", "档案"], ch: 6 }, ledger: { type: "decision", title: "纪念展", text: "纪念展同时呈现成绩与历史欠账。", tags: ["历史记忆"] } } },
      { t: "只展成绩，旧账另行存档", d: "展览还是要有展览的样子。", fx: { reputation: 1 },
        v9: { chron: { cat: "历史", title: "只展成绩", text: "建县纪念展只展出成绩，旧账另行存档。", tags: ["历史", "取舍"], ch: 6 } } },
      { t: "另设一间小屋，专门放这些旧文件", d: "让想看的人看得到。", fx: { integrity: 2 },
        v9: { chron: { cat: "历史", title: "旧档专室", text: "纪念展另设旧文件专室，保留历史欠账记录。", tags: ["历史", "档案"], ch: 6 } } }
    ] });
  def({ id: "v9-hist-02", cat: "历史特殊", theme: "reunion", title: "老劳模的座谈会", cooldown: 38, weight: 1.2,
    when: function (c) { return yrs(c) >= 2; },
    text: "县里请来几位老劳模座谈。一位白发老人说，当年修渠时落下了腰伤，如今药费报销还有人说不合规定。\n另一位老人从头到尾没说话，只在散会时拉着你的袖子问：“现在的年轻人，还肯下那样的力气吗？”\n会议室墙上的奖状已经褪色。",
    choices: [
      { t: "当场记下老劳模的困难，责成部门核实", d: "功臣的难处不能拖着。", fx: { popularity: 2, integrity: 1 },
        v9: { chron: { cat: "历史", title: "劳模座谈", text: "老劳模座谈会上记下老人药费报销困难并责成核实。", tags: ["历史", "劳模"], ch: 5 }, promise: { who: "老劳模", text: "核实并解决老劳模药费报销问题", years: 1, tag: "crowd" } } },
      { t: "认真回答老人的问题，讲现在年轻人的难处", d: "两代人都不容易。", fx: { trust: 2 },
        v9: { chron: { cat: "历史", title: "两代人", text: "座谈会上与老劳模谈起两代人的不同难处。", tags: ["历史", "座谈"], ch: 5 } } },
      { t: "总结几句，安排合影结束座谈", d: "座谈会总要有个圆满样子。", fx: { reputation: 1 },
        v9: { chron: { cat: "历史", title: "合影", text: "老劳模座谈会按流程结束并合影。", tags: ["历史", "形式"], ch: 5 } } }
    ] });

  /* ================= 隐藏与时代小事件 ================= */
  def({ id: "v9-hid-01", cat: "隐藏事件", theme: "night", title: "档案室最里面那格铁柜", cooldown: 60, weight: 0.8,
    when: function (c) { return yrs(c) >= 3; },
    text: "整理档案室时，管理员指给你看最里面那格铁柜：里面是几份没有编号的旧材料，涉及本地一件早已被人遗忘的事。\n管理员说，按规矩该销毁，但一直没人签字。\n钥匙就插在锁孔里。",
    choices: [
      { t: "按档案规定重新编号归档", d: "让该留的留下来。", fx: { integrity: 2 },
        v9: { chron: { cat: "旧档", title: "铁柜归档", text: "将档案室无编号旧材料按规定编号归档。", tags: ["档案", "历史"], ch: 6 }, ledger: { type: "decision", title: "旧材料归档", text: "无编号旧材料重新归档保存。", tags: ["档案"] } } },
      { t: "按规定销毁，不许再提", d: "有些事过去就过去了。", fx: { reputation: 1, integrity: -1 },
        v9: { chron: { cat: "旧档", title: "销毁旧料", text: "按规定销毁档案室无编号旧材料。", tags: ["档案", "封存"], ch: 6 } } },
      { t: "先锁上柜门，等想清楚再说", d: "不急这一时。", fx: { energy: 1 },
        v9: { chron: { cat: "旧档", title: "锁上铁柜", text: "将档案室铁柜重新锁上，暂缓处理。", tags: ["档案"], ch: 6 } } }
    ] });
  def({ id: "v9-hid-02", cat: "隐藏事件", theme: "home", title: "老家院墙上的粉笔字", cooldown: 60, weight: 0.8,
    when: function (c) { return yrs(c) >= 2; },
    text: "回老家时，你在老屋外墙上看见一行褪色的粉笔字，是很多年前写下的：“为民办事，不怕吃亏。”\n字迹已经模糊，墙角堆着柴火。邻居说，写这字的人后来进了城，当了大官。\n你站在墙前，半天没动。",
    choices: [
      { t: "把那行字记在随身的本子上", d: "别让自己忘了。", fx: { integrity: 2 },
        v9: { chron: { cat: "旧事", title: "墙上粉笔字", text: "在老屋外墙上看见旧日写下的“为民办事，不怕吃亏”。", tags: ["初心", "旧事"], ch: 1 } } },
      { t: "笑着摇摇头，上车走了", d: "少年话，当不得真。", fx: { reputation: 1 },
        v9: { chron: { cat: "旧事", title: "旧墙", text: "回老家看见旧日粉笔字，一笑置之。", tags: ["旧事"], ch: 1 } } },
      { t: "让人把墙重新刷一下，别让字再褪", d: "留着给后辈看。", fx: { family: 1 },
        v9: { chron: { cat: "旧事", title: "刷新墙字", text: "请人重新描清老屋外墙上的旧字。", tags: ["初心", "旧事"], ch: 1 } } }
    ] });
})(window);
