# 报告 F · 可运行版本 · 提交记录 · 未解决问题

## 可运行版本
- 运行时：`index.html`（单文件纯前端，纯 CRLF，`node _dev/chk.mjs index.html` → 行 156967、CRLF 156967、裸 LF/CR 0、`script=81 data-build=75`、语法失败 0、版本 `0.93.160` build `2026-12-28.116`）。
- 玩家可见版本：`GAME_RELEASE="1.0"`、`playerVersion()="1.0"`；`RELEASE_NOTES` 已含 v1.0 正式说明（含人口/文本/署名条目，不泄内部编号）。
- 本地服务：8780 静态服务（`python -m http.server 8780 --bind 127.0.0.1`），探针走 `node _dev/cdp.mjs _dev/probe-*.mjs`。

## 提交记录（第二阶段 0.93.146–0.93.160，本地 commit，未 push）
```
61da39f feat 0.93.160 旧话：HX.talk 回忆钩子重写为四套回望句式并补全 v1.0 公告（第二阶段 P3）
1816552 feat 0.93.159 人丁：18 组五岁队列人口模型联动省账人口与城镇化教育（第二阶段 P1）
1f35cad feat 0.93.158 回话：约谈与后账多套轮换，回忆录履历故地改自然句（第二阶段 P3）
6ca25fd feat 0.93.157 心声：四份自述引语去仪表盘念数腔与多模板轮换（第二阶段 P3）
1722b65 feat 0.93.156 编年：编年经济/派系条改完整句式，修国际稿 undefined 署名（第二阶段 P3）
38e7919 test: 300 年探针编年口径对齐 G.annals（10/10，编年 [9,400]）
0943400 tune 0.93.155 公报：非换届年全会公报按年份轮换四种写法（第二阶段 P3）
2408c06 fix 0.93.154 涉外：涉外稿不再套国内四份自述（第二阶段 P3）
b1ecbe1 feat 0.93.153 稿风：政策稿/公报稿去台账口吻（第二阶段 P3 去模板第二批）
2800942 feat 0.93.152 去套：新闻次稿导语/按语轮换、快讯因果句改自然叙述（第二阶段 P3）
73e571a feat 0.93.151 词压：存档 LZW 改字符词表压缩（第二阶段 P0 存档瘦身第二批）
55a196a feat 0.93.150 人丁：省账人口随发展水平转型回落（第二阶段 P1）
625ae3d feat 0.93.149 轻档：存档瘦身第一批…（第二阶段 P0）
05579cc feat 0.93.148 同频：省账上限提升 + 列国与其余世界同频…（第二阶段 P2）
19dc2a8 feat 0.93.147 稳锚：本国长期通胀封顶回落…（第二阶段 P2）
cdc5e83 feat 0.93.146 长世：300 年世界压力测试…（第二阶段 P2）
```
（前 5 条与 0.93.156 之前由并行会话提交，本轮接手后核对证据并补齐 0.93.160 的文档与提交。）

## 推送状态
- 分支 `rebuild-v2` 无上游；远端 `origin`（`https://github.com/1564898589/hongxzs.git`）只有 `main`。
- 2026-12-27 尝试 `git push -u origin rebuild-v2` 失败：`Invalid username or token. Password authentication is not supported`；本机凭据管理器无 github 凭据。
- 处理方式（任选）：用户在本机终端 `git push -u origin rebuild-v2` 登录/输入 PAT；或提供 PAT 由开发会话推送后撤销；或配置 credential manager。

## 未解决问题（按优先级）
1. **第 41 章 20 项验收原文未入库**：`00_验收总表.md` 的 20 项按总纲归纳，需与原指令逐条对表。
2. **10/30/50 年压力测试**本阶段未重跑独立快照（沿用 `14_longsim.json`）。
3. **专项系统回归**（家族/企业/国际/股市等）沿用既有探针，本阶段只做 `world300`/`world100` 间接回归。
4. **存档继续瘦身**需动 `worldArc.people/news` 字段结构（历史档案完整性口径待定）。
5. **省 18 组年龄结构**尚未传导到市/县年龄金字塔与干部/家庭样本池。
6. **人物详档自述 / 回忆录长文**未逐句去模板抽检；企业类多年同名新闻标题仍会重复。
7. 部分旧探针把 `GAME_VERSION` 钉死在历史版本号（如 `probe-mvtalk`），复跑只作行为参考。

## 修改文件清单（本阶段 0.93.146–0.93.164）
- 运行时：`index.html`（唯一运行时；全部功能与文本改动都在此文件，另有 0.93.156 同步 `src/world/intl_sim3.js`、`src/world/intl.js` 的静态配置读取修复——如存在同名文件）。
- 新增探针：`_dev/probe-p2-world300.mjs`、`_dev/probe-p3-detmpl.mjs`、`_dev/probe-p3-memhook.mjs`、`_dev/probe-p1-ageecon.mjs`、`_dev/probe-perf-load.mjs`（及并行会话新增的 `probe-p1-popstruct`、`probe-p3-voices`、`probe-p3-tale`）。
- 修订探针：`_dev/probe-v10-world100.mjs`、`_dev/probe-p0-save.mjs`（阈值随口径校准）、`_dev/probe-stock.mjs`、`_dev/probe-intl.mjs`、`_dev/probe-v17audit.mjs`。
- 证据：`_dev/v1.0-audit/14_world100.json`、`14_world300.json`、`14_longsim.json`。
- 文档：`_dev/第二阶段总纲.md`、`_dev/接管进度.md`、`_dev/交接口令.md`、`_dev/第二阶段指令原文.md`、`_dev/第二阶段报告/`（00、A–H）。
