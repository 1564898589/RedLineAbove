# NPC 人物数据生成机制审计（只读，index.html 行号为准）

## ① 数据模型
NPC 对象（makePerson，11378-11412）：id/name/gender/age/tier/level/title/place/home/edu/bg/trait/probity/risk/health/status/alive/jur/terms[]/mem[]/note。
- `terms[i] = {y,title}`，**y 是相对年（开局第 1 年 = 1）**，与 G.year 同轴，`absYearOf(y)=startYear+y-1`（31955）。
- `life` 由 HX.npcLife 挂在同一个 NPC 上：`{v:1,b:生年(绝对),s:[[年,code,文本,1],…]}`，code∈born/school/work/post/sick/probe/retire/dead/gone，文本截 24 字，数组上限 26（96069-96271）。
- 现状示例：`{v:1,b:1934,s:[[1934,'born','原籍江左'],[1958,'school','硕士'],[2000,'work','中央总书记']]}`。
- `G.leadership=[{post,dept,npc}]`（39245）；`eraCabinetOf(term)` 靠 terms 回推历任（eraHolderAt 55401-55451）。

## ② 生成链路
1. makePerson 定 age（state 57-67、nation 52-62、prov 49-59；11384-11389），`terms` **恒为一条 `{y:1,title}`**（11401）。
2. buildWorld 按 W_TIER_QUOTA 摇人（39029-39054）；buildLeadership 只把 tier=state 且同名的活人对号，缺位就空着、不造人（39251-39262）。
3. npcLife.ensure 首次调用反推 `birth=absYear-age+1`，铺 born/school/work（96107-96130）；install 挂 makePerson/npcMoveUp/npcRetire/npcDie/startInvestigation/livingTickYear/startGame/continueGame（96223-96251）。
4. 追加点：npcMoveUp 40253、applyAmbRung 39201、stateSeatHandover 39391、npcLife 钩子 96228-96248、livingTickYear→syncAll 96249。
5. 年龄只有两处增量：livingTickYear `p.age++`（40180）、closeAging（93925）。
6. 「2000 年参加工作，任X」= stageText 的 work 分支（96166）+ 96122 的 `startYear+(t.y-1)`；terms[0].y=1 → 恒等于开局年（START_YEAR=2000，31948）。
7. 渲染：HX_CARDS.dossierHtml 接管 personMenuHtml（77934-78031），履历块 trackHtml（77803-77824，读 terms）；story 层 injectPersonStory/personStoryHtml（93821/93830）再追加 HX.dossier「人物详档」（96485）与 npcLife「一生履历」（96197-96208）。`dossierScreenHtml`（50660）是**玩家自己**的档案屏，读 G.history，与 NPC 无关。

## ③ 缺陷清单
- D1 开局年=参加工作年：所有人 terms[0].y=1，state 档又生于 1934-1943，于是"1934 年生、1958 年毕业、2000 年参加工作任中央总书记"（96112/96122/96166 + 11385 + 11401）。
- D2 只有三条：terms 单条时 ensure 只 push work（96117-96126），没有任何前史。
- D3 生年差一：`birth=now-age+1`（96112），absYear-b=age-1；summary 同段输出"1934 年生…今年 67 岁"（96191）。
- D4 年龄非动态：closeAging 与 livingTickYear 各 +1，身边人每年长两岁，life.b 不动，二者越走越偏（93925+40180）。
- D5 状态记录每年重写：pushStage 只按 (年,code,文本) 去重（96100-96103），retire/removed 常年不变 → 每年多一条"到龄退休"，26 条上限很快把 born/school 挤掉（96104/96149-96151）。
- D6 截断砍头：`splice(0,…)` 从最老砍，列表会丢掉出生那条，而 summary 仍读 life.b。
- D7 中途补人无过去：fillWorldVacancies 现造 46-57 岁新人（40442-40458），履历仍是"当年参加工作任X"。
- D8 stateSeatHandover 无去重 push（39391），同职可连年重复；npcMoveUp 同层同职也会重复（40253）。
- D9 两套口径：trackHtml 说"2000 任总书记"，一生履历说"2000 参加工作"，同屏互相打脸。
- D10 firstTermYear（96089）是死代码；D11 ensure 只在 life 缺失或 v!==1 时重建（96110），旧档已有的 v1 三条永不补全。

## ④ 改造切口（最小侵入 + 存档兼容）
- life 升 v2，**保留 {b,s} 结构不变**；新增可选 `w`（入职绝对年）、`h`（前史生成标记）。不新增 RNG 消耗（用 strHash(n.id) 派生）。
- ensure 仍在 v!==1 时重建，另加 `HX.npcLife.migrate(G)`：由 birth+18~24 定 w；按 tier 生成 1-3 条前史 post（乡镇→县→市→省→部委，年份递增止于 w）；把 `terms[0].y` 从 1 改写为 `w-startYear+1`（相对年口径不变，eraHolderAt/trackHtml 全兼容），title 一字不改。
- migrate 挂在 44516（migrateAmbitions 之后），随 continueGame 的 syncAll 生效，旧档读一次即补齐，无需版本开关。
- syncState 改"同类记录已存在即不再写"（sick 保留 3 年一次）；截断 26→40 且跳过 index 0。
- 新增 `ageOf(n,G)=absYear(G)-b` 供界面读数，并去掉 closeAging 或 livingTickYear 其中一处 +1。
- stageText 的 work 分支：当 birth+16 早于该年时不写"参加工作"（改写"任X"），从文本层消掉"67 岁参加工作"。

## ⑤ 探针约束（后续不可破坏）
probe-v14audit.mjs B4（378-411）
- `HX.npcLife.selfTest(G).ok`；每个 NPC 有 life.b 且 s.length>=2。
- 合成 p(40 岁/本科/terms[{y:1},{y:4}])：`|(startYear+year-1)-age+1-b| <= 1`（允许 ±1，改成精确 now-age 亦可通过）。
- code 必含 born/school/work/post（首条仍 work、后续 post）。
- 改 status=investigate/retire、alive=false 后必现 probe/retire/dead，deadYear>0。
- dossierHtml 文本含「一生履历」「年生」「曾任」。
- window.npcMoveUp/npcDie/startInvestigation/npcRetire 保留 `_lifeWrapped`。
- 真调 npcMoveUp 后 s 至少 +1 条，末条 code='post' 且 text===q.title。
B3（322-375）：personMenuHtml._v9pm 在；含「他记得的事」与年份原文；npcLife.dossierHtml(boss) 含「一生履历」；HX.dossier 两次渲染一致、七栏齐。
probe-v9dossier.mjs：HX.dossier.selfTest ok 且 >=100 人、七标签、html>200；页面 .v9-dossier 唯一、在 .dz 内、textContent>120、高>80；存档 G.story.kin>=100 键且纯 JSON。
probe-uipeople.mjs DOS：dossierScreenHtml 的 `.dosx-main .timeline .tn` 数 === G.history.length、段>=5、旁栏 2 卡、1600 宽无溢出（G.history 与档案屏结构不可动）。