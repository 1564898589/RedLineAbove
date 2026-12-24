# -*- coding: utf-8 -*-
import json, os, subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
man = json.load(open(os.path.join(ROOT, 'music', 'manifest.json'), encoding='utf-8'))
by_m = {t['id']: t for t in man['tracks']}

# category, tag, shadow, brief
META = {
    'shanhe': ('theme', '核心主题曲', False, '山河、城市与案头三样东西轮着出现。主菜单与地图循环使用，其余主题都从这一句里取变奏。重制版加强了铜管与弦乐的发展段。'),
    'shitu': ('theme', '', False, '写一个人在层级里往上走的日常：不急，不悲，带一点钝感。重制版用周期推子弧线把前奏、行进与推进的强弱层次拉开。'),
    'gov-night': ('theme', '新场景曲', False, '深夜批阅的最后一盏台灯：钢琴低音与箫声遥遥呼应，钢片琴像窗外很远的灯。适合案头卷宗与独处批办界面。'),
    'anliu': ('theme', '低频整治', False, '派系角力与纪律风险的主题：低音弦乐经高通去浑后不再轰鸣，鼓点像走廊尽头的脚步，紧张而不写成廉价悬疑片。'),
    'renjian': ('theme', '', False, '普通人过日子的主题：菜市场、校门口、老小区的傍晚。用在民生、家庭与市井线，温暖但不甜腻。'),
    'shidai': ('theme', '', False, '回望一个时代的声音：比事件当下更慢、更宽，弦乐铺底托住编年与述职的时间跨度。'),
    'meet-council': ('theme', '新场景曲', False, '重要会议专属：木鱼般的时钟滴答、克制的弦乐固定音型，中段短暂转入明亮调性再收回属七和弦，像议程里悬而未决的分歧。'),
    'econ-market': ('theme', '新场景曲', False, '经济与金融专属：钢琴切分、马林巴与拨弦大提琴像盘口跳动的节拍，原声低音提琴稳住重心——现代感来自律动，不用廉价电子音。'),
    'hist-moment': ('theme', '单次历史插曲', False, '重大历史节点单次曲：小调蓄力转向大调辉煌，钟与合唱收束后自然落幕，随后自动回落日常场景配乐。'),
    'intl-neg': ('intl', '', False, '谈判桌上的主题：代表时间流逝的稳定脉冲，弦乐与钢琴保持着礼貌而克制的距离。'),
    'intl-conf': ('intl', '', False, '多边会议主题：多种声部同时展开，最后收在同一个音上，适合国际组织与峰会氛围。'),
    'intl-coop': ('intl', '', False, '合作主题：轻快但不喜庆，像港口开工第一天的早晨，适合贸易、投资与科技协定。'),
    'intl-crisis': ('intl', '彻底重编曲', False, '重编曲后的危机主题：中音拨弦脉冲、高音紧张持续音与单簧管焦虑动机叠起警示，彻底摆脱旧版低频轰鸣与平铺。'),
    'intl-war': ('intl', '彻底重编曲', False, '彻底重编曲的战争主题：中提琴战术固定音型与真实军鼓、定音鼓推进，圆号与小号奏出山河动机的战争变奏，压迫感来自配器而非轰鸣。'),
    'intl-win': ('intl', '单次结算', False, '胜利主题：赢下来的声音里带着损耗，不是凯旋进行曲。单次播放，收束后回到场景配乐。'),
    'intl-lose': ('intl', '单次结算', False, '失利主题：低音下行为主，收在悬着的和弦上。单次播放，不强行循环伤口。'),
    'intl-cease': ('intl', '声场精修', False, '停火主题：紧张退去但没散尽，留一截未解决的尾音。重制收窄了过宽的声场并做了动态控制。'),
    'intl-rebuild': ('intl', '', False, '战后重建主题：慢板弦乐与钢琴，像把塌下来的东西一件件扶正。'),
    'c-donglan': ('country', '', False, '本国主题：从山河动机里抽出的核心乐句用民乐与管弦色彩重写，明亮编钟与弦乐交错。'),
    'c-veylan': ('country', '', False, '老牌大国主题：铜管与进行曲步幅，气势仍在却透出一丝疲态。'),
    'c-xihe': ('country', '', False, '东洲强国主题：弦乐与鼓点节奏利落，带着精密而紧绷的秩序感。'),
    'c-beiyuan': ('country', '', False, '北国主题：冷色调的和弦与宽广声场，像雪原上的长呼吸，冷但不荒凉。'),
    'c-canglan': ('country', '', False, '海权国家主题：船歌式的摇摆律动，弦乐起伏像潮水拍岸，重制恢复了动态层次。'),
    'c-chisha': ('country', '', False, '沙漠产油国主题：异域调式与手鼓律动，循环的节奏里带着昼夜温差的干燥感。'),
    'npc-boss': ('npc', '常态主题', False, '带过你的人的主题：温厚的大提琴与钢琴动机，像他坐在对面替你把一盏茶推过来。'),
    'npc-rival': ('npc', '常态主题', False, '对手的主题：旋律带棱角，锋芒里留着试探，与引路人的温厚互为镜像。'),
    'npc-family': ('npc', '常态主题', False, '家人的主题：室内乐编制，短句与留白，像饭桌上特意为你留的一盏灯。'),
    'npc-faction': ('npc', '常态主题', False, '派系领袖的动机：五派五色之外的听觉坐标，庄重里藏着各自的盘算。'),
    'npc-mentor': ('npc', '低音补强', False, '教过你、也骂过你的人的动机：单簧管与弦乐对话，重制补入了大提琴低音与钢琴根音，不再轻飘发虚。'),
    'npc-boss-shadow': ('npc', '命运变奏', True, '同一动机移入小调、主奏交给冷色大提琴：当老领导失势、被查或与你疏远时响起，旋律还是那句，只是灯暗了。'),
    'npc-rival-shadow': ('npc', '命运变奏', True, '对手旋律的紧绷变奏：对抗加强、和声更锐，用于摊牌、压制与利益正面相撞的时刻。'),
    'npc-family-shadow': ('npc', '命运变奏', True, '家人主题移入小调，二胡与冷钢琴作答：用于家人生病、离散、婚姻破裂等命运低谷。'),
    'npc-faction-shadow': ('npc', '命运变奏', True, '派系动机加入减七与属变和弦张力：派系公开分裂、围攻或清算迫近时的版本。'),
    'npc-mentor-shadow': ('npc', '命运变奏', True, '老教员动机交给箫与二胡，速度放慢：恩师年迈、病榻或故去时的秋日回声。'),
    'luomu-legacy': ('ending', '独立结局', False, '《山河为名》——历史留名与百姓送行：山河动机完整展开并在钟声中庄严终止，写给那些被后来人记住的事。'),
    'luomu-success': ('ending', '独立结局', False, '《功成身退》——平稳退休与急流勇退：弦乐与钢琴慢慢卸下负担，温暖地收在主和弦上。'),
    'luomu-ideal': ('ending', '独立结局', False, '《初心如愿》——理想实现与清白担当：竹笛与竖琴交织出明亮的五声色彩，像终于说出想说的话。'),
    'luomu-blocked': ('ending', '独立结局', False, '《壮志未酬》——仕途受阻、平调赋闲与未竟之事：悬置的加九和弦久久不肯落地，把话停在半句。'),
    'luomu-peak': ('ending', '独立结局', False, '《高处寒》——权力巅峰与修宪集权：低铜管圣咏之上只有一架孤独的钢琴，越高越冷。'),
    'luomu-lonely': ('ending', '独立结局', False, '《灯下独行》——闭门不出与孤独收场：大量留白的独奏钢琴，像屋子里只剩下脚步声。'),
    'luomu-regret': ('ending', '独立结局', False, '《晚钟遗恨》——审查落马与晚节追悔：大提琴挽歌逐级下行，晚钟敲响后一切归于寂静。'),
    'cold-water': ('ending', '特殊事件曲', False, '事件「冷水」的专属配乐：位至高层、纪律风险越过红线之后，材料摆上桌的那一夜。克制而不渲染审判，与《画像之前》严格互斥。'),
    'easter': ('ending', '特殊结局曲', False, '人民立场特殊结局《画像之前》：人退下来了，画像还挂在墙上。原主题反复像有人在门外站了很久（经厅堂卷积立体声重建）。'),
}

ORDER = [
    'shanhe', 'shitu', 'gov-night', 'anliu', 'renjian', 'shidai', 'meet-council', 'econ-market', 'hist-moment',
    'intl-neg', 'intl-conf', 'intl-coop', 'intl-crisis', 'intl-war', 'intl-win', 'intl-lose', 'intl-cease', 'intl-rebuild',
    'c-donglan', 'c-veylan', 'c-xihe', 'c-beiyuan', 'c-canglan', 'c-chisha',
    'npc-boss', 'npc-rival', 'npc-family', 'npc-faction', 'npc-mentor',
    'npc-boss-shadow', 'npc-rival-shadow', 'npc-family-shadow', 'npc-faction-shadow', 'npc-mentor-shadow',
    'luomu-legacy', 'luomu-success', 'luomu-ideal', 'luomu-blocked', 'luomu-peak', 'luomu-lonely', 'luomu-regret',
    'cold-water', 'easter'
]
tracks = []
for tid in ORDER:
    m = by_m[tid]
    cat, tag, sh, brief = META[tid]
    t = {
        'id': tid, 'title': '《' + m['title'] + '》', 'cat': cat, 'sub': m['scene'],
        'loop': bool(m['loop']), 'file': m['file'], 'dur': round(m['duration'], 2),
        'status': 'ready', 'brief': brief
    }
    if tag: t['tag'] = tag
    if sh: t['shadow'] = True
    tracks.append(t)
assert len(tracks) == 43

tpl = open(os.path.join(ROOT, '_dev', 'av_v3', 'music_template.js'), encoding='utf-8').read()
js = tpl.replace('/*__TRACKS__*/[]', json.dumps(tracks, ensure_ascii=False, indent=2))
out = os.path.join(ROOT, '_dev', 'av_v3', 'music.js')
open(out, 'w', encoding='utf-8', newline='\n').write(js)
subprocess.run(['node', '--check', out], check=True)
print('BUILT music.js with', len(tracks), 'tracks, all ready=', all(t['status'] == 'ready' for t in tracks))
