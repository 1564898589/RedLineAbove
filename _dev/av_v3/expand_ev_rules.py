# -*- coding: utf-8 -*-
"""在 EV_RULES 末尾追加叙事型事件关键词映射（仅追加、不重排已有规则），内联与 src 同步。"""
import os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IDX = os.path.join(ROOT, 'index.html')
raw = open(IDX, 'r', encoding='utf-8', newline='').read()
assert '\n' not in raw.replace('\r\n', '')

m = re.search(r'<script data-build="ui/scenes\.js">([\s\S]*?)</script>', raw)
inl_lf = m.group(1).replace('\r\n', '\n')

anchor = '    [/走访|慰问|下访|访贫|入户/, "ev-livelihood"]\n  ];'
assert anchor in inl_lf, 'EV_RULES tail anchor missing'

extra = '''    [/走访|慰问|下访|访贫|入户/, "ev-livelihood"],
    /* —— 叙事型事件补充映射（覆盖家事、人情请托、班子协调、审计台账、突发险情与文旅等） —— */
    [/征地|补偿争议|堵门|村民|群众诉求|诉求未解/, "ev-livelihood"],
    [/隐患|监理报告|脚手架|边坡|停工整改/, "ent-construction"],
    [/滑坡|山体垮塌|泥石流|转移安置|受灾|救灾物资/, "v9-ev-disaster"],
    [/防汛|堤坝|上堤|水位|决口|裂口/, "ev-flood"],
    [/专项审计|审计组|审计署|巡视组|督查|通报|问责函/, "dept-discipline"],
    [/台账|调档|调阅|卷宗|原始记录|档案袋/, "archive-room"],
    [/举报信|线索|串供|对抗审查|对抗组织/, "v9-ev-investigation"],
    [/名单上的|花名册|名单里/, "v9-ev-office"],
    [/体检|血压|血糖|复查|住院|重病|手术|病要|号在周末/, "medical-care"],
    [/家里来|两地分居|分居|两口子|老人住|家长里短|家里把话/, "v9-ev-home"],
    [/升学|考公|考场|划片|学区|幼儿园|特长|同学会上|同学打来电话/, "school"],
    [/请托|办事打招呼|递名片|信封|送礼|压岁钱|桌布|请吃|饭局|宴会|结识/, "reception-room"],
    [/站队|两边都在|班子里的|互不相让|分工分歧|圈子|陪绑/, "meet-party"],
    [/人选|人事安排|借人|岗位竞聘|后备干部|转正|提他的人/, "meet-appoint"],
    [/河水发黑|水质超标|断面水质|水体|黑臭|发臭|排污口/, "ev-pollution"],
    [/改制|买断工龄|发不出工资|欠薪|欠了.*工资|工人.*厂门|停工的工地/, "ent-bankrupt"],
    [/办厂|回乡办点|厂房的|扩产|新增产能/, "factory-modern"],
    [/关税|外部市场|出口企业|出口订单|外贸订单/, "meet-econ"],
    [/渔港|渔船|海捕|港口一期/, "port-dock"],
    [/人才公寓|人才住房|职工宿舍|周转房/, "residential"],
    [/撂荒|没人种|连片的田|好田/, "farmland"],
    [/旅游|民宿|游客|假期|订满|旺季/, "prov-tourism-a"],
    [/老宅|古屋|修缮|梁柱|挂牌保护/, "old-town"],
    [/上解|财力|帮扶资金|配套资金|专项补助|煤款/, "dept-fiscal"],
    [/跑项目|争取项目|争取支持|跑部/, "reception-room"],
    [/货架|抢购|超市|囤购|矿泉水|食用油/, "market"],
    [/听证会/, "press-hall"],
    [/征求意见稿|审批事项|通稿|措辞|口径/, "ev-policy"],
    [/专访|记者|稿件|媒体|报道/, "press-hall"],
    [/开标|中标|招标|采购参数|参数公示/, "ev-signing"],
    [/退二线|转任非领导|交接|到龄|期满/, "meet-appoint"],
    [/纪要|起草|心得|材料|写材料|说明材料|一份材料/, "meet-report"],
    [/验收单|验收组|验收/, "meet-project"],
    [/工期|检测报告|桩长/, "ent-construction"]'''

inl_lf = inl_lf.replace(anchor, extra, 1)
raw = raw[:m.start(1)] + inl_lf.replace('\n', '\r\n') + raw[m.end(1):]
open(IDX, 'w', encoding='utf-8', newline='').write(raw)
with open(os.path.join(ROOT, 'src', 'ui', 'scenes.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(inl_lf.lstrip('\n'))
print('EV_RULES expanded OK')
