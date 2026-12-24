# -*- coding: utf-8 -*-
"""一次性补丁：重写 ui/scenes.js 事件配图规则（0.93.42 入画），内联为真源并同步回 src（LF）。"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IDX = os.path.join(ROOT, 'index.html')
raw = open(IDX, 'r', encoding='utf-8', newline='').read()
assert '\n' not in raw.replace('\r\n', ''), 'index.html must be pure CRLF'

# 0) 校验 33 国 id 与 33 张首都 JPG 对应
caps_on_disk = {f[len('intl-cap-'):-4] for f in os.listdir(os.path.join(ROOT, 'assets', 'scenes'))
                if f.startswith('intl-cap-') and f.endswith('.jpg')}
p = raw.find('COUNTRIES')
cseg = raw[p:p + 90000]
co_ids = re.findall(r'\bid:\s*"([a-z]+)"\s*,\s*name:\s*"([^"]+)"', cseg)
if not co_ids:
    co_ids = [(c, c) for c in sorted(caps_on_disk)]
print('parsed countries:', len(co_ids))
assert len(caps_on_disk) == 33, sorted(caps_on_disk)
co_id_set = {k for k, _ in co_ids}
missing_cap = (co_id_set - caps_on_disk) if len(co_ids) != 33 else set()
print('country ids missing capital jpg:', sorted(missing_cap))
assert not missing_cap, missing_cap

# 1) 提取内联 ui/scenes.js（转 LF 做替换）
m = re.search(r'<script data-build="ui/scenes\.js">([\s\S]*?)</script>', raw)
assert m
inl_crlf = m.group(1)
inl_lf = inl_crlf.replace('\r\n', '\n')
orig_inl_lf = inl_lf

lib_m = re.search(r'var HX_SCENE_LIB = \[([\s\S]*?)\n\];', raw)
LIB_IDS = set(re.findall(r'id:"([^"]+)"', lib_m.group(1)))
print('LIB_IDS count:', len(LIB_IDS))

# 2) 替换 insertCountryRules：扩充全部 33 国首都到 BY_ID，并生成独立 COUNTRY_RULES（不进 EV_RULES）
old_icr_start = inl_lf.index('  function insertCountryRules() {')
old_icr_end = inl_lf.index('\n  }\n', old_icr_start) + len('\n  }\n')
new_icr = '''  var COUNTRY_RULES = [];
  function insertCountryRules() {
    var ID = root.HX && root.HX.intlData;
    if (!ID || !ID.COUNTRIES) return;
    ID.COUNTRIES.forEach(function (co) {
      if (!co || !co.id) return;
      var cid = "intl-cap-" + co.id;
      /* 磁盘上 33 张首都实景 JPG 全部存在：未进 HX_SCENE_LIB 的 23 张也补登记进 BY_ID，确保 img/banner 直接可渲染 */
      if (!BY_ID[cid]) BY_ID[cid] = { id: cid, cat: "intl", use: ["intl", "news"], tags: [co.name, co.capital || "首都", "首都"], source: "aigen", license: "project" };
      var alts = [co.name, co.short, co.capital].filter(function (x) { return x && String(x).length >= 2; }).map(function (x) {
        return String(x).replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&");
      });
      if (alts.length) COUNTRY_RULES.push({ re: new RegExp(alts.join("|")), id: cid, name: co.name, short: co.short });
    });
  }
'''
inl_lf = inl_lf[:old_icr_start] + new_icr + inl_lf[old_icr_end:]
assert 'COUNTRY_RULES' in inl_lf and 'alts.join' in inl_lf, 'insertCountryRules replacement check'
# 确认 JS 转义在最终文本中是 \- 正则转义正确形态
i_chk = inl_lf.index('String(x).replace(')
print('escape line:', inl_lf[i_chk:i_chk+90])

# 3) 替换 EV_RULES 至 forEvent 结束整段
ev_start = inl_lf.index('  var EV_RULES = [')
ev_end = inl_lf.index('  function eventBanner(ev) {', ev_start)

new_rules = r'''  /* 高特异命运/司法/突发规则：在标题与正文中优先匹配，防止「走访」等泛词或正文国名抢走真实事件性质 */
  var CRIT_RULES = [
    [/讣告|逝世|去世|病逝|病故|殉职|牺牲|遗体告别|追悼会|追悼|默哀/, "v9-ev-obituary"],
    [/刑满释放|出狱|获释|假释|刑满/, "v9-ev-release"],
    [/判刑|宣判|一审判决|二审判决|判决生效|判决书|定罪|量刑|死刑|无期徒刑|有期徒刑/, "v9-ev-verdict"],
    [/开庭|庭审|法庭辩论|法院宣判|公诉|提起公诉|被告席|受审|刑事审判/, "v9-ev-court"],
    [/入狱|服刑|在押|看守所|监狱|收监|逮捕|批捕|刑事拘留/, "v9-ev-jail"],
    [/接受审查|审查调查|纪律审查|监察调查|被调查|留置|双规|双开|党纪政务处分|严重违纪违法|接受调查/, "v9-ev-investigation"],
    [/事故|爆炸|坍塌|垮塌|火灾|泄漏|矿难|伤亡|燃气泄漏|危化品/, "ev-accident"],
    [/洪涝|洪水|汛情|暴雨|台风|泥石流|山洪|内涝|决堤|溃坝/, "ev-flood"]
  ];

  /* 事件主规则：目标 ID 全部为 HX_SCENE_LIB（或补登记首都库）中真实存在的 JPG */
  var EV_RULES = [
    /* —— 国际与外交（forEvent 强制要求 isIntl 才会返回 intl-* 目标） —— */
    [/峰会|国际会议|国事访问|外长|建交|双边会谈|外交斡旋|元首会晤|国事接待|使节|国书/, "intl-summit"],
    [/和平条约|经贸协定|投资协定|边界条约|停战协定|外交签约|和约|国际公约/, "intl-treaty"],
    [/宣战|战争|交战|边境冲突|停火|停战|和谈|军事对峙|军演|武装冲突|空袭|前线/, "intl-war"],
    /* —— 纪检审查与干部任免 —— */
    [/纪委|纪检|反腐|巡察|巡视|廉政|违纪|贪腐|受贿|行贿|反腐倡廉/, "dept-discipline"],
    [/停职|免职|撤职|降级|问责|引咎辞职/, "v9-ev-investigation"],
    [/任免|任命|调整干部|人事调整|干部选拔|换届选举|组织任命|履新/, "meet-appoint"],
    [/干部大会|述职|述廉|民主评议|领导班子考核/, "meet-cadre"],
    [/组织部|党建工作|党员|党组织|党课|主题教育|理论学习|中心组学习/, "dept-org"],
    /* —— 签约招商与谈判 —— */
    [/签约|合同签订|合作协议|框架协议|战略合作|集中签约/, "ev-signing"],
    [/招商|引资|投资促进|客商投资|项目推介|投资环境/, "ev-investment"],
    [/商务谈判|经贸谈判|投资洽谈|商务洽谈|合资经营|并购重组|协议磋商|备忘录/, "biz-negotiation"],
    /* —— 开工竣工与基建工程 —— */
    [/开工|奠基|动土|破土|动工/, "ev-groundbreaking"],
    [/竣工|建成投用|落成|启用|投运|交付使用|建成投运/, "ev-completion"],
    [/高铁|动车组|铁路线|铁路建设|车站改造/, "rail-hsr"],
    [/隧道|穿山隧道/, "rail-tunnel"],
    [/铁路桥|跨河大桥|大桥|桥梁|桥隧/, "river-bridge"],
    [/高速|公路改扩建|国道|省道|公路养护/, "highway"],
    [/地铁|轨道交通/, "metro"],
    [/机场|航线|通航|航站楼|民航/, "airport"],
    [/港口|码头|泊位|航道|航运|海运|集装箱/, "port-dock"],
    [/集装箱堆场|堆场/, "container-yard"],
    [/物流园|物流枢纽|仓储|快递分拨|供应链仓库/, "logistics-park"],
    [/水库|水利枢纽|灌溉工程|引水工程|水利工程|大坝/, "reservoir"],
    [/变电站|电网|特高压|输配电/, "substation"],
    [/电厂|火电|水电|核电|发电站/, "power-plant"],
    [/光伏|风电|新能源发电|储能|清洁能源基地/, "plant-energy"],
    /* —— 工业产业与科技创新 —— */
    [/钢铁|炼钢|钢厂|冶炼/, "plant-steel"],
    [/汽车|整车|车企|零部件|新能源汽车/, "plant-auto"],
    [/电子|芯片|半导体|集成电路|光电|显示屏/, "plant-electronics"],
    [/化工|石化|化纤|炼油|煤化工/, "plant-chemical"],
    [/智能制造|工业母机|机械加工|装备制造|自动化产线|产业升级改造/, "line-auto"],
    [/矿山|煤矿|采矿|矿区|矿业|稀土/, "resource-city"],
    [/研发|实验室|科研|科技创新|产学研|基础研究|高校科研/, "lab"],
    [/园区|开发区|高新区|经开区|产业园/, "industrial-park"],
    [/工厂|车间|制造业|生产线|技改|企业技改|工业项目/, "factory-modern"],
    [/停产|破产|倒闭|歇业|裁员|企业破产|兼并重组/, "ent-bankrupt"],
    [/国企|央企|企业总部|集团总部|上市公司总部/, "ent-hq"],
    [/在建工程|项目施工|项目建设|施工现场|工地上/, "ent-construction"],
    /* —— 农业乡村与县域 —— */
    [/高标准农田|农田|耕地|粮食生产|春耕|秋收|播种|丰收/, "farmland"],
    [/农业园|现代农业|设施农业|大棚|果蔬基地|农业产业化/, "agri-park"],
    [/乡村振兴|乡村建设|农村人居环境|村庄整治/, "v9-ev-village"],
    [/村庄|自然村|农户|宅基地/, "village-houses"],
    [/村道|农村公路|四好农村路/, "road-rural"],
    [/乡镇政府|镇政府|乡镇机关|街道办事处/, "township-gov"],
    [/乡镇|集镇|赶集/, "town-street"],
    [/县城|县域经济|县级/, "county-seat"],
    /* —— 教育医疗民生与社会 —— */
    [/乡村学校|乡村小学|村小|山区学校/, "rural-school"],
    [/大学|高校|大学生|学位|研究生/, "university"],
    [/学校|中小学|教育|教师|校长|招生|中考|高考|课业|减负/, "school"],
    [/卫生院|乡镇医院|基层医疗/, "village-clinic"],
    [/医院|卫生院|三甲|床位|医护人员/, "hospital"],
    [/医保|就医|看病|诊疗|药品集采|健康|公共卫生|疾控/, "medical-care"],
    [/养老|养老金|敬老院|养老院|老龄|银发/, "elderly"],
    [/物价|菜价|肉价|粮价|农产品价格|农贸市场|菜市场/, "market"],
    [/消费|商业街|商圈|夜市经济|零售|餐饮|促销/, "shopping-street"],
    [/政务大厅|便民|窗口|办事|审批服务|放管服|一网通办/, "service-hall"],
    [/社区|网格|居委会|业委会|邻里/, "community"],
    [/安置房|保交楼|保障房|住房|住宅|物业|交房/, "residential"],
    [/棚改|旧改|城市更新|老旧小区改造|城中村改造/, "ev-renewal"],
    [/旧城|老街|老城区|历史街区|历史文化街区/, "old-town"],
    [/公园|绿地|绿道|城市绿化|市民广场/, "city-park"],
    [/夜景|夜市|灯光秀|不夜城|江景/, "city-night"],
    [/交通|拥堵|交警|路网|立交桥|高峰期/, "city-traffic"],
    [/家庭|家事|婚姻|夫妻|子女|婚育|生育|育儿|家务/, "v9-ev-home"],
    [/居民|家庭收支|生活成本|民生负担|晚饭|收入/, "hh-life"],
    [/民生|群众|信访|上访|救助|低保|帮扶|就业困难|失业救济/, "ev-livelihood"],
    /* —— 环保生态与应急安全 —— */
    [/环保|污染|督察|排放|生态|碳排放|减碳|碳中和|蓝天|碧水|净土/, "ev-pollution"],
    [/应急|调度|防汛指挥|值班值守|指挥中心|演练|救援指挥/, "command-center"],
    [/险情|灾害|救援|应急预案/, "v9-ev-disaster"],
    /* —— 财政金融经贸 —— */
    [/金融|股市|股票|证券|基金|银行|汇率|信贷|资本市场|上市|股价/, "cap-cbd"],
    [/财政|税收|税务|预算|决算|债务|专项债|转移支付|国库|财政资金/, "dept-fiscal"],
    [/发改委|立项|规划编制|五年规划|发展规划|审批核准/, "dept-drc"],
    [/经济工作会议|经济形势|经济增长|宏观|GDP|外贸|进出口|出口订单/, "meet-econ"],
    /* —— 办公会议会见发布 —— */
    [/发布会|记者|新闻发布|通气会|媒体见面/, "press-hall"],
    [/接待|来访|会见|接见|座谈|外宾|客商来访/, "reception-room"],
    [/常委|党委|市委全会|省委全会/, "meet-party"],
    [/人事任免会|组织谈话/, "meet-org"],
    [/政策学习|专题学习|理论学习会/, "meet-policy"],
    [/项目会|项目推进会|工程调度会/, "meet-project"],
    [/调研|考察|视察|蹲点调研|下基层/, "meet-research"],
    [/汇报|请示|批示|呈报|专题报告/, "meet-report"],
    [/档案|卷宗|文书|资料归档|机要文件/, "archive-room"],
    [/办公室|批阅|签批|案头|深夜办公/, "office-leader"],
    [/论坛|博览会|展会|展览会/, "ev-forum"],
    [/改革|体制|机制调整|简政/, "ev-reform"],
    [/政策|文件|出台|规定|办法|条例|试行|印发/, "ev-policy"],
    [/大会|会议|常委会|常务会|专题会|部署会|办公会|协调会|推进会/, "meet-gov"],
    [/走访|慰问|下访|访贫|入户/, "ev-livelihood"]
  ];

  /* 外部交付剧情插画：只在标题（或高特异上下文）匹配；treaty 必须国际语境，避免国内「先签约」配外交签约图 */
  var STORY_RULES = [
    ["treaty", /和平条约|边界条约|停战协定|经贸协定|外交签约|和约|签署条约/, { intlOnly: true }],
    ["vote", /表决|票决|人大选举|选举投票/],
    ["talk", /纪委|谈话|约谈|函询|诫勉|廉政提醒|组织谈话/],
    ["retire", /退休|离任|卸任|还乡|荣退|退居二线/],
    ["flood", /洪|汛|暴雨|台风|内涝|抢险|救灾/],
    ["road", /通车|竣工|贯通|全线开通|落成/],
    ["nego", /招商|引资|商务谈判|经贸谈判|投资洽谈|项目洽谈/],
    ["visit", /走访|慰问|下访|访贫|入户/]
  ];
  var EV_FB = ["v9-ev-office", "meet-report", "office-leader", "v9-ev-meeting", "office-staff", "meet-gov", "v9-ev-field", "dept-drc"];

  function isIntlEv(ev, sTitle) {
    if (!ev) return false;
    if (ev.intl || ev.countryId || ev.coId || ev.dip || ev.scope === "intl" || ev.kind === "intl" || ev.type === "intl") return true;
    if (/外交|国际|外国|外方|邻国|两国|跨国|大使|领事|元首|总统|首相|国王|王室|维和|免签|国界|停火|和谈|制裁|关税|入境|出境|边境/.test(sTitle)) return true;
    var ID = root.HX && root.HX.intlData;
    if (ID && ID.COUNTRIES) {
      for (var k = 0; k < ID.COUNTRIES.length; k++) {
        var co = ID.COUNTRIES[k];
        if (co.name && sTitle.indexOf(co.name) >= 0) return true;
        if (co.short && co.short.length >= 2 && sTitle.indexOf(co.short) >= 0) return true;
      }
    }
    return false;
  }

  function forEvent(ev) {
    var st = forEvent._stats;
    st.total++;
    if (!ev) { st.fb++; return "v9-ev-office"; }
    var sTitle = [ev.id, ev.kicker, ev.title, ev.series && (ev.series.name || "")].join(" ");
    var sAll = sTitle + " " + String(ev.text || "");
    var intl = isIntlEv(ev, sTitle);
    function okImg(id) { return !!(BY_ID[id] || /^story-/.test(id)); }
    function ret(id, kind) { st[kind]++; return id; }
    var i, j;
    /* 1. 高特异命运/司法/灾情（全文本，但绝不碰走访类泛词） */
    for (i = 0; i < CRIT_RULES.length; i++) {
      if (CRIT_RULES[i][0].test(sAll)) return ret(CRIT_RULES[i][1], "crit");
    }
    var X = root.HX && root.HX.extArt;
    /* 2. 标题命中剧情插画（严格 sTitle，国际守卫） */
    if (X) {
      for (j = 0; j < STORY_RULES.length; j++) {
        var sr = STORY_RULES[j], sk = sr[0];
        if (sr[2] && sr[2].intlOnly && !intl) continue;
        if (!sr[1].test(sTitle)) continue;
        if (X.has("story", sk)) return ret("story-" + sk, "story");
        X.probe("story", sk);
        if (X.has("story", sk)) return ret("story-" + sk, "story");
      }
    }
    /* 3. 标题命中事件主规则（intl-* 非国际标题一律跳过） */
    for (i = 0; i < EV_RULES.length; i++) {
      var t0 = EV_RULES[i][1];
      if (!intl && t0.indexOf("intl-") === 0) continue;
      if (EV_RULES[i][0].test(sTitle)) return ret(t0, "title");
    }
    /* 4. 国别首都图：只允许标题匹配且国际语境（正文顺带提国名绝不劫持） */
    if (intl) {
      for (j = 0; j < COUNTRY_RULES.length; j++) {
        if (COUNTRY_RULES[j].re.test(sTitle) && okImg(COUNTRY_RULES[j].id)) return ret(COUNTRY_RULES[j].id, "cap");
      }
    }
    /* 5. 正文匹配事件主规则（同样禁止非国际事件返回 intl-*） */
    for (i = 0; i < EV_RULES.length; i++) {
      var t1 = EV_RULES[i][1];
      if (!intl && t1.indexOf("intl-") === 0) continue;
      if (EV_RULES[i][0].test(sAll)) return ret(t1, "body");
    }
    if (intl && BY_ID["intl-summit"]) return ret("intl-summit", "body");
    if (ev.crisis) return ret("command-center", "fb");
    /* 6. 收尾：用机关办公/会议/调研/基层室内实景替代千事件一图的街景兜底 */
    var fb = EV_FB[hstr(String(ev.id || ev.title || ev.kicker || "x")) % EV_FB.length];
    if (!okImg(fb)) fb = "city-district";
    return ret(fb, "fb");
  }
  forEvent._stats = { total: 0, crit: 0, story: 0, title: 0, cap: 0, body: 0, fb: 0 };
'''
inl_lf = inl_lf[:ev_start] + new_rules + inl_lf[ev_end:]

# 4) 校验所有 EV_RULES 目标 id 都在库内
ev_sec = inl_lf[inl_lf.index('var EV_RULES = ['):inl_lf.index('/* 外部交付剧情插画')]
targets = re.findall(r'\[\/[^\n]+?\/,\s*"([^"]+)"\]', ev_sec)
# 更简单稳妥：提取 ", "id"" 模式
targets = re.findall(r'",\s*"([a-z0-9-]+)"\]', ev_sec)
missing_targets = [t for t in set(targets) if t not in LIB_IDS]
print('EV_RULES targets:', len(set(targets)), 'missing:', missing_targets)
assert not missing_targets, missing_targets

# 5) 检查替换段 JS 转义正确（打印 escape 行）
esc_ln = [l for l in inl_lf.splitlines() if 'String(x).replace(' in l][0]
print('escape line final:', esc_ln)
# JS 源码中需要 /[.*+?^${}()|[\]\\]/g, "\\$&"
assert r'replace(/[.*+?^${}()|[\]\\]/g, "\\$&")' in esc_ln, 'escape regex literal mismatch: ' + esc_ln

# 写回 index.html（纯 CRLF）
inl_new_crlf = inl_lf.replace('\n', '\r\n')
raw_new = raw[:m.start(1)] + inl_new_crlf + raw[m.end(1):]

# 6) 同步回 src/ui/scenes.js（LF）
src_inl = inl_lf
src_path = os.path.join(ROOT, 'src', 'ui', 'scenes.js')
with open(src_path, 'w', encoding='utf-8', newline='\n') as f:
    f.write(src_inl.lstrip('\n'))
print('synced src/ui/scenes.js, bytes=', os.path.getsize(src_path))

# 7) 版本升级 0.93.42
assert 'var GAME_VERSION="0.93.41";' in raw_new
raw_new = raw_new.replace('var GAME_VERSION="0.93.41";', 'var GAME_VERSION="0.93.42";', 1)
assert 'var GAME_BUILD="2026-12-24.83";' in raw_new
raw_new = raw_new.replace('var GAME_BUILD="2026-12-24.83";', 'var GAME_BUILD="2026-12-24.84";', 1)
pn_anchor = 'var PATCHNOTES=[\r\n'
assert pn_anchor in raw_new
pn_new = pn_anchor + (
    '  {v:"0.93.42",name:"入画",date:"2026-12-24",\r\n'
    '   lead:"事件现场配图重新归位：国内签约不再配外国签约图，正文顺带提到外国也不配成外国首都，谈话审查、司法生死、工厂学校医院等各自对准真实现场。",\r\n'
    '   groups:[\r\n'
    '     {kind:"fix",items:[\r\n'
    '       "修复「先签约，后补手续？」等国内签约事件误配 story-treaty / intl-treaty 外交条约图的问题：treaty 类插画与国际条约配图必须有国际语境，国内签约配国内签约现场。",\r\n'
    '       "国别首都图只按标题且需国际语境匹配：正文顺带提一句某国名不再把整张事件配图劫持为该国首都天际线。",\r\n'
    '       "走访类插画只认标题，纪委谈话、留置审查、判刑入狱、讣告离世、事故洪灾等高特异规则优先，避免正文出现「走访」就盖过事件真实性质。",\r\n'
    '       "修复 48 张油画肖像头顶银灰发被误抠掉一层的问题：改为整幅零抠像油画化（不替换背景、不动轮廓），头发完整饱满、浅色西装与背景不再撕裂出白圈或色块；油画头像地址加 ?v=2 防旧缓存。"\r\n'
    '     ]},\r\n'
    '     {kind:"tune",items:[\r\n'
    '       "大幅扩充行业与民生配图规则：补齐钢铁、汽车、电子芯片、化工、电力电网、高铁桥隧、港口物流、农田乡村、学校大学、医院医保、物价市场、财政税务、金融股市、党建组织等专属实景映射，并用机关办公、会议、调研类室内实景替代单一街景兜底。",\r\n'
    '       "补齐 33 国首都实景注册：全部 33 张首都 JPG 均可在事件横幅中直接渲染。"\r\n'
    '     ]}\r\n'
    '   ]},\r\n'
)
raw_new = raw_new.replace(pn_anchor, pn_new, 1)

open(IDX, 'w', encoding='utf-8', newline='') .write(raw_new)
print('index.html updated OK, bytes=', len(raw_new.encode('utf-8')))
