# V17 记忆系统现状审计与 MEM v2 草案（审计智能体汇总）

> 依据 `_dev/V17_人物记忆与历史传承_指令.md` 一、十二节。行号针对 0.70.0 的 `index.html`。主智能体定稿前以本文件为准。

## 一、写入点

| 位置 | 存储 | 字段 | 年/月/地 | 态度/影响 | 上限 |
|---|---|---|---|---|---|
| `remember()` 11656 | `n.mem` | `{text,year,month,cls,times}` 11670 | 年月✓ 地✗ | cls 仅 good/bad/warn/scheme | 14 条 shift 11671 |
| `interact()` 42451 | 同上 | `remember(n,act.name+…,ok?"good":"")` | 同上 | 结果只进日志 42455/personResult 42457 | 14 |
| `addMem()` 98634 | `G.story.mem[id]` | `{k,t,y,m,w}` 98639 unshift | 年月✓ 地✗ | 无态度/结果/影响 | 12 条 98640；键 260→220 98642 |
| `addMemQuiet()` 98651 | 同上 | 同构 | 同上 | 同上 | 同上 |
| `applyChoiceMeta` 98900 | 落地 | 98909 addMem；98914 applyRel；98903/98907 pushChron | 年月✓ | 仅 w 与 rel{like,trust,fear,favor} | chron 320 98631 |
| `pushChron` 98626 | `G.story.chron` | `{y,m,kind,cat,title,text,ch,tags,who}` | 年月✓ 地✗ | 无 | 320 |
| 提拔 `appoint` 41582-41586 | `n.mem`+`n.note`+`closeTag` | "受过你的提携…" | 年✓ | good | 14 |
| 选任/交接 36305/36319/39788/39808/39898；会议 35833/35966/36463/36515；谋划 42268/42037/44798 | `n.mem`（与 story.mem 并用） | 一句文本 | 年月✓ | warn/scheme/good/bad | 双上限 |
| 事件 `EVENT_RUNS`/`buildReportEvent` 42596、`G.facts` 33583/40884 | `G.facts` 独立事实层 | `kind/arm/fromEvent` | 年✓ | 无 | 未见上限 |
| 风闻 `pushRumor` 41125 | `G.world.rumors` | `{year,month,kind,text,depth,related,from}` | 年月✓ | 无 | 110 |
| `npcMoveUp` 40827 | `p.terms/note/jur` | 不写 mem | 年✓ | 无 | terms 无上限 |
| `npcDie` 40957 | `p.status/alive/note` | 不写 mem、不写 obits | 年✓ | 无 | — |
| `kinOf` 101892 | `G.story.kin` | spouse/children/parents | 无年 | 无 | 600→520 101936 |

注：`obits` 只在 98605/98614 声明，无写入点（60 条上限名存实亡）。

## 二、读取点
- `assess` 101999-102041：只读 `G.story.mem`，正则计 pos/neg，输出"他一共记得你 N 件事"。
- `personStoryHtml` 99148「他记得的事」`mem.slice(0,8)`；`peopleHtml` 100786 `w` 求和。
- 卡片「往来记录」83097 读 **`n.mem`**；`debtMemos` 43465 只认 cls bad/good。
- 对话：只有 `memEventLine` 60183-60218 读 `n.mem`（六栏正则，`ME_CAP=4`）；`traitRemarkFor`/`personVoiceLine`/`classVoiceLine`/`interactSay` **均不读记忆**；`personFirstSay` 只读 `rel.metAt/d1`。
- 纪事 100774；bonds 51080；HX_NOTICE 83183 不读 mem。
- 重遇 `v9-scene-reunion` 99661 只取 `close[0]`，不查共同经历、不算断层年数。

## 三、缺口（最关键五断点）
1. **双库互盲**：`assess` 读 `story.mem`、卡片读 `n.mem`、对话正则读 `n.mem`——三处各说各话。
2. **无 place/who/attitude/res/impact**：生成不了"当年在中浦县那件事"。
3. **`w` 只写不读**：无衰减、无摘要、无归档。
4. **无双视角**：一事件只落一条，无恩人/对手/旁观/上级派生。
5. **无重遇断层**：无"距上次见面 N 年"，文案写死。

十条记忆内容：①初识时间有/地点场合无；②工作往来半（无结果）；③帮助半；④**拒绝过 无**；⑤矛盾有；⑥共同事件有；⑦利益合作有；⑧立场冲突半；⑨提携/处分半（处分只进 status）；⑩私人家庭往来无。
八元数据：时间✓ 地点✗ 相关人物✗ 内容✓ 态度✗ 结果✗ 影响✗（仅 w 无人读） 权重半。

## 四、MEM v2 草案（定稿口径）
- 结构：`G.story.mem[id]=[{y,m,place,who[],text,attitude,res,impact,w,kind,src,pid,viewer}]`，`kind∈{初识,往来,帮助,拒绝,矛盾,共事,合作,对立,提携,处分,家事}`；读侧统一 `norm(x,n)` 补默认（place→`n.place||n.jur`、w→1、kind 由 k 映射）。
- 写入口 `HX.mem.write(n,rec)`（内部即现 addMem 逻辑 + 补字段 + 去重 pid+kind+text）；`addMem/addMemQuiet` 保留为别名（v14audit 依赖签名）。
- 淘汰/衰减：写 16 条上限 + `w` 最低先出；年结 `eff=w*0.85^(年距)`，kind∈{初识,提携,处分,生死,承诺} 不衰；`eff<0.5` 汇入 `s.memArch[id]` 摘要行（kind:"摘要"，w=Σ），assess/peopleHtml 仍数得到。
- 多视角：`HX.mem.mirror(pid,facts)` 按 `pid+viewerId` 经既有 `rnd()` 98591 选视角模板，只派生 attitude/res/impact，不改 text/y/m；**不新增 RNG 抽样点**。
- 对话 API：`HX.mem.brief(n)` → `{band:关系摘要, gap:断层年数, top:eff 前 3}`；`memEventLine` 改读 top 的 text（六栏顺序不变），`interactSay` 加 `gap>=8` "多年未见"前缀。
- 迁移：`ensure()` 98608 增 `memUpgrade(s)`（补字段、n.mem 单向导入标 src:"nmem"、n.mem 保留只读），幂等，`v` 升 2。
- 审计：`HX.mem.audit(G)` 七查（不遗忘/不误引/不乱知/有据/死退状态/跨人一致/体积）。

## 五、探针保护
- v9dossier：45 行手搓 `{k,t,y,m,w}` 后断言含"汛期" ⇒ `norm()` 必须容忍缺字段；kinKeys≥100、纯 JSON 不受影响。
- v9loop：88 行 `memAfter===memBefore+1`、`lastMem.k==="婉拒请托"`、assess 句文案 ⇒ write() 对单个 v9 选项只写一条；摘要行只在年结生成；assess 文案原样。
- v14audit：327/371 快照还原；332-333 `addMem(boss.id,'帮助',…,2)` 签名；341 `/念着/、/记着/`；286 依赖 remember 仍写 n.mem（42451 不断）。
- v14ledger 97/122 读 story.mem 文本；npcvoice 依赖 memEventLine 六栏顺序与 ME_CAP ⇒ brief().top 保持"首个命中栏优先"旧顺序。
- longrun：write() 内禁 Math.random、禁改 choose() 内 RNG 取数次序；衰减只在年结后置；体积阈值先测 260 人×16 条增量再定。