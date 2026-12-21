# V16 人物真实性 · 第一阶段全面审计报告

> 依据：`_dev/V16_人物真实性_指令.md`。执行：5 路只读审计智能体（A 对话 / B 接触与关系 / C 履历与时间线 / D 档案 UI 与信息权限 / E 测试与自动化）并行，主智能体汇总。所有行号针对 0.70.0 的 `index.html`。
> 结论先行：根因不是"文案没写好"，而是**四套人物数据源各说各话**（`G.rel` 情报 / `G.world.bonds` 关系网 / `G.story.kin` 家庭 / `G.story.mem`+`n.mem` 记忆），且接触闸只挡"动作"不挡"档案"。V16 第二阶段先统一数据与闸门，第三四阶段再动履历与对话生成器。

## 一、根因清单（按严重度）

### R1 接触闸只挡动作，不挡档案（用户案例①"基层直连最高领导人"）
- `openPerson` 42398–42411：唯一校验 `if(!findNpc(id))return;`——**只要在数据库就开档**，并顺带 `getRel`/`markFirstMet`。
- 入口无门槛：中央领导班子屏 52483（菜单 49798 无职级门）→ 科员可点开总书记看首句、关系网、家庭、评语；人物卡关系网"接触"51081；名录 52406/52412 仅同层级过滤。
- 动作层另一套闸：`reachOf` 43785（gap≤1→0；=2 且有 `hasPathTo`→1；否则 2），`interact` 42422、`reachWhy` 43812 只作用于动作块（51028/83023）。
- 附带漏洞：43787 `if(n.biz)return 0`（企业主永不受限）；71162「分管民生的副省长」缺 `level` → `npcLevel` 43775 当 0 → 科员 gap=0 可直连。

### R2 关系网/家庭/评语三源割裂（用户案例②"素不相识却有亲属/门生/盟友"）
- 关系标签：`npcBondsHtml` 51062–51090 ← `bondsOf` 39921 ← `G.world.bonds`（`addBond` 39918，字段 `{a,b,type,w,src,since,ev}`），**无 intelLevel 遮蔽**，关联度=`w*100%` 全量直出。
- 家庭：`kinOf` 101874–101922 ← `G.story.kin`，`rng(id+"|kin|"+seed)` 凭空生成配偶/子女/父母，无 id、不进 bonds，与关系网零关联。
- 评语：`assess` 101981–102024 ← `G.story.mem`（`addMem` 98617）+`G.rel`；而卡片"往来记录"读 `n.mem`（`remember` 11652）。两套记忆并存，打过十次仍"点头之交"（102005）。
- 情报标签：`intelLevel` 39963 ← `getRel(id).known`，只驱动"情报：素不相识"一处（83104/82838），不影响上面三块。
- 可复现：科员开总书记档 = 情报"素不相识" + 关系网"亲属 100%/盟友 92%" + 家庭栏 + "他对你的真实评价"同屏。
- `addBond` 缺：公开性 `pub`、是否事件建立 `evt`、失效时间；有效性只隐含于"边存在 + w<0.15 删除"（40165/43301）。

### R3 履历是哈希补白，不是真实生平
- `buildLife` 101618–101676：节点仅 9 种码（101524），每节点 `[年,code,≤24字,1]`，**无月/无区间/无地点/单位/部门/层级/职责/成果/原因**。
- `LADDER` 101545 是与现职无关的绝对年龄通用梯（22/27/31…63），非 close 人物一律取整梯（101556–101564）；`seniorCap` 37/47/58 岁硬切。
- 现职年 `ap=now−(1+hv%…)` 后把 `terms[0].y` 改写成相对年（可为负，101653–101657）；`work` 有死钳 `if(work>now-17) work=now-17`（101631）——41 岁参加工作，probe 的 16–34 反而过。
- 地名：履历文本零地名；`n.home`=虚构"原籍江左"等 15 选 1（11509/11614，**不在 MAP_REGIONS**）；`n.place=W_PLACE[tier]`（39082）全省同层同值；`n.jur` 仅省/中枢写对；档案"籍贯"取 `n.place||n.home`（99151）把任职地当籍贯。
- `npcMoveUp` 包装 101768–101774 无条件追加 post（`if(!moved)return` 也算一次），同职同年重复、无地点。
- 校验只查 `life.b/s` 与年龄漂移≤1（101798–101808），**其余零校验**（重叠/退休后在职/未出生参事/降职无因皆不拦）。
- 开局前覆盖靠倒退年份，58 岁人履历回到 1964，但同层连续段被 floor 冲成 0–1 年间隔，是"压缩补白"不是真实分年。

### R4 对话生成器多套、同人同句、无关系/场景语境
- 生成器全家（详见 A 表）：`sayLine` 8362、`traitRemarkFor` 58656、`personVoiceLine` 60060（仅 14 张具名脸）、`classVoiceLine` 60950（8 桶）、`memEventLine` 60165、`interactSay` 41598、`meetSpeech` 36382、`advReport` 62793、`probeIntelPick` 41345、`pushRumor` 41121。
- 同人同句：meetSpeech 36385 随机流含 id、tone 钉死立场 → 任何会议同一句；traitCallPara 58773 整月同句；`rel.d1` 存整月（58721/58729，60119 自认）；`pickFreshSay` 说完即从头（41372）。
- 身份错配：`MEET_SPEECH` 无层级键（乡镇列席与省常委同池 36382）；58512 纪委标题 → "probe" 口吻（"哪个学院毕业的？导师叫什么？"58529）每次像核人；60831–60836 归类只看 level≤1/年龄/note，部长与县委书记同 boss 桶；60680 "你就是新来的？" 对任何 level≥2 非副职成立。
- 关系错配：41385 `need:()=>null` + 41390 高信任话（"明面上别走太近"）素不相识首访即出；41587 提拔成功即"记一辈子"不看 trust；61045 街面一律 0.5 基线（全城一张嘴）。
- 场景错配：58725 卡片首开恒 `ctx="first"`；41389 `sayCtx:"private"` 覆盖 visit/dine；memEventLine 无 ctx 分支；会议无质询/汇报/表态三分。
- 缺口：逐人唯一性仅 14 人；层级只影响"知道什么"不影响"怎么说"；年龄零覆盖；宴请/考察/汇报/质询无语域；NPC 之间不说话。

### R5 档案评价无条件公开隐藏值
- 详档整块不经 `intelLevel`/`inrefOk`（102026–102057 直接渲染）；`abilityText` 101955 把 probity/risk 译成确定句并与 riskHtml 的三级门（82954–82965）自相矛盾；`traitText` 101924 暴露 amb/guile/warm/risk；`factionText` 101938 给底线原句不带 srcTag；`n.goal` 102049/99154 无条件，profileHtml 82876 却要 lvl≥2。
- 全库只有一个"评价"`assess`（单视角确定句，标签却是"他对你的真实评价"）；"存在不同说法"零实现（可借 106154「未证实」、RUMOR_SRC 50496「见报/内部/风传」）。
- 已有分层件可复用：`SRC_META` 39988（pub/inref/eye/hear）、`srcTag` 39994、`inrefRankGate` 39998、`inrefOk` 40002、`intelMask` 39974、`npcIntelHtml` 40034–40089（**目前只有这一块真正落层**）。
- 99144–99147 是全卡唯一直接输出 like/trust/fear/favor 绝对值处；关系网 51062 无 lvl 门。

### R6 自动审计覆盖缺口（对照指令 §7 十项）
已覆盖：#7 年龄/生年（selfTest+B4）、#9 重复率（v9qa ⑨⑩⑪+npcvoice）、部分 #1/#2/#4/#5/#6/#8/#10。
缺：#3 关系差异对话（npcVoice 只读 voiceStamp）、#4 随机 100 人履历、#5 地区×职业交叉、#10 30 年人物级推进（longrun 无人物断言）。

## 二、修复设计（第二阶段落地口径）

### 2.1 接触层级（B 组方案，改 6 处）
`reachOf` 43785 并入同单位/共同上级/同派/历史互动；`reachWhy` 43812 换档位文案；`openPerson` 42398 加访问闸并决定 `metAt`；`personFirstSay` 58711/58739 未获准不出首句；`npcBondsHtml` 51062 按 `intelLevel` 遮名遮强度；`kinOf` 101874 改由 bonds 的 kin/inlaw 派生。

| 档 | 判据 | 渠道 |
|---|---|---|
| 0 当面 | 同格/同单位直属 gap≤1 | 直接谈 |
| 1 汇报 | 隔 1 层、同一分管线 | 工作会议/汇报 |
| 2 引荐 | 隔 2 层且有 w≥0.55 硬关系 | 中间人牵线（×0.6，`reachMul` 43830 已有） |
| 3 逐级 | 隔 2 层无关系 | 逐级汇报（等 1–3 月） |
| 4 安排 | 隔 3 层 | 仅会议/调研/接待事件触发 |
| 5 不可 | 隔 ≥4 层 | 只读邸报 |

拒绝文案（进 `reachWhy`）：尚无直接接触渠道／当前级别无法直接安排会面／需要通过所属部门逐级汇报／尚未建立足够的社会关系／等待正式会议或组织安排。

### 2.2 关系数据统一（最小改法）
- `addBond` 加 `pub`（公开性）、`evt`（事件来源 0/1）；旧档迁移在 `migrateSaveData`/`test-phase8` 同步补默认值。
- `kinOf` 生成配偶/子女时**同时写 kin/inlaw 边并给成员 id**，家庭与关系网同源；档案只读 bonds 派生视图。
- 关系标签前置 `knownOf` 40137 门槛（`bondReachOk` 40139 加 known 条件）。
- `assess` 改读 `n.mem ∪ story.mem`；`intelLevel==0` 输出"素不相识"而非"点头之交"；分上级/同僚/下属/亲族四视角 + 未知态。

### 2.3 履历段模型（C 组方案）
新 row（兼容旧 `[y,code,txt]`）：`y0,y1,m0,m1 / code / country,provK,cityK,countyK,townK（存区划 key）/ unit(jur) / dept / title / level(TIER_LEVEL) / nature(任/晋/转/兼/挂/退) / duty / result / reason / src(fact|derived) / id`。
- 可派生：provK… 由 `jur|place|provK|cohort home` 反查 MAP_REGIONS；level 由 TIER_LEVEL；nature 由 code+前后 title 差；y1=下一段 y0−1；reason 由 terms 差与 `out.kind`。
- 需补生成器：duty/result 按 部门×层级×年代 确定性文本库（id 哈希选句，禁 RNG）；月由 id 哈希定 1–12（年不变）；老 NPC `home` 映射 32 省另存 `homeK`（不改原文）。
- 校验集中 `HX.npcLife.validate(n,G)`：R1 born≤school≤work；R2 入学 16–28；R3 入职 16–30；R4 梯级年龄单调；R5 年份严格递增；R6 retire/dead 后无 post；R7 y≤now；R8 退休龄按 40765 的 60/63/65/68；R9 段区间不重叠；R10 现职级别≥末段否则标"降职+原因"。`ensure()` 末轻量修、`syncAll()` 全量跑、probe 直接调。
- 兼容硬闸：post 文本逐字=title（probe-npclife:72）；born 文本逐字=n.home（probe-v14career bornTxt===home）；stages≥5、四代样本 stages≥4、leader span≥20 且 `<2000`、pre2000≥55% 全保；地名只进新字段。
- `LIFE_V` 升 3，旧 v2 行由 ensure 重建，保留 sick/probe/retire/dead/gone 回填（101670–101675 已有）。

### 2.4 对话生成器改造（A 组清单，按风险排序）
1. `advReport` 62793 加逐人 salt 与层级档（无探针直连，先做）。
2. `personVoiceKey` 60204/`PERSON_SAY` 59804 加"派生袋"（id+seed×trait×tier，2 句/档，额度沿用 vSaid）；牵连 `debugCheckPersonVoice` 60248/60288、probe-v9text:66。
3. `NPC_VOICE` 60542 + `voiceRead` 60902 加 tier/age 语域修饰（只改读法不改表），`pvFilter` 60925 加本层词表；牵连 `_check-npc-lines.mjs` 86–88、`voiceTableProbe` 61083。
4. `meetSpeech` 36382：seed 并入会议序号，池按 level 分三档；牵连 v9qa ⑨/⑪。
5. `traitCallPara` 58773 salt 改 `rel.calls`；`personFirstSay` 58721 的 `d1` 限定 `metAt===idx`。
6. `interactSay` 41598 各 `sayCtx` 改 `scene` 枚举，按（层级差, trust）选池；牵连 npcvoice:82。

### 2.5 档案 UI 十模块（D 组方案）
复用：1 基础资料→dz-id 83095；2 当前职务→82796（补任职起始年月）；4 人际关系→npcBondsHtml（加 lvl 门）；8 公开/内部→npcIntelHtml 40075 升为模块容器；10 人物状态→riskHtml 82941。
扩数据：3 人物经历→stages（依赖 2.3）；5 家族→kinOf 加 src/known。
新块：6 政治关系（factionOf 26823+bondFac 40115）；7 个人评价（多源容器，assess 降为其一源）；9 重要事件（story.mem∪n.mem∪HX_NOTICE∪life 关键码）。
权限键：`SRC_META` 扩 5 键 pub/inref/hear/eye/inv；行结构沿用 `{s,k,v,why}` 40039；每字段 `_vis:{src,minLvl}`，渲染统一过 gate，**禁止 102048 式旁路**。
布局：保 dz-cols 双栏 3046（左 1/2/3/5，右 4/6/7/8/9/10），≤760 单列 3082；`.v9-dossier` 七栏原文顺序不动，新模块作兄弟 `.dz-sec`；dz-foot 保留（99127 插入锚）。v9-pm-grid 100964 补 390 单列。

### 2.6 测试（E 组方案）
新建 `_dev/probe-v16persona.mjs`（§7 的 4/5/6/7，纯数据秒级）、`_dev/probe-v16rel.mjs`（8+#3）、`_dev/probe-v16reach.mjs`（1/2+clickgate 增补）、`_dev/probe-v16longrun.mjs`（10，2 局 P06/P11×30 年≈5s，复用 `__lrRun` 骨架）。
取数判定：100 人随机（RNG("v16|"+seed)）；120 人时间线反例（3 年龄×9 省×bg/edu 分层各 4）；30 年推进 snap0/snap1 比 Σlife/bonds/rel 键与悬空端点。

## 三、既有探针保护清单（改前必读）
- probe-npclife:58-61,72,95,98（节点/在职/`st[2]===p.title`/「2000年，参加工作」）
- probe-v14audit:256-257,296,318-319,339-353,374-375,410-411（肖像/门生（你）/七栏/assess h1===h2/升退审亡钩子）
- probe-npcvoice:47-52,79-101,103-120,136-153（reach=2/0、"渠道：没有"、.pact、认知范围）
- probe-v9dossier:26-27,29,33,67（七栏标签、kinKeys≥100、纯 JSON）
- probe-clickgate:102-108,159-191,307,328（modal:person 直接 openPerson 加闸后可能被挡）
- test-phase8:113-130、probe-endings:27,38、probe-v14counter:30、probe-v14npc:49-177、index.html:63046（手搓 bonds 用例，新增必填字段需同步）
- probe-longrun:17-21（NPC 生成/命名/寿命改动会改写种子流，9277/9137 补位须重扫）
- probe-v14cohort:65、probe-v14career:133（ISO 不造 NPC、履历三条）