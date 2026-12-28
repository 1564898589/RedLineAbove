# 报告 B · 人物与家族

## 范围
指令第 9–17 章（NPC 生命周期、职业与干部、死亡留存、家族代际、历史记忆）。

## 本阶段改动
- 0.93.154：`HX.multiVoice.onNews` 跳过 `cat === "intl"` 与 `glb:/intl:` 事件——涉外稿不再给本国四份立场自述（直接当事人/受损群体/对手派系/上级组织者），国内政策/事故灾害/人事任免照旧。
- 0.93.157：四份自述的 `cause/text` 各 4 套按事件哈希轮换，引语按指标分档说人话（不再念 `民生 48.2` 小数），负向人事不再说「服从安排」套话；数值锚点全留 `cause`（`probe-multivoice` 的 C1 真值断言不变）。
- 0.93.158：各说约谈 4 角色台词 1→4 套、三类后账回执 1→4 套；回忆录履历按真实 `rank` 升降分说法。
- 0.93.160：`HX.talk.memHook` 回忆钩子重写（不再伪造玩家原话）；寒暄仍按 `w>=45` 取记忆、四套回望句式确定性轮换。

## 证据
- `probe-p2-world300`：NPC 年龄全程合法（0–130 非法 0）；2150 年后初始人物存活占比 <30%（2300 年 94/600）；`probe-multivoice` 15/15；`probe-mvfollow` 7/7；`probe-mvresp` 13/13；`probe-p3-memhook` 5/5；`probe-v9loop` 8/8；`probe-v9story` 17/17。
- 家族代际、婚姻、门生接棒沿用既有探针（`probe-v15family`、`probe-v15tree`、`probe-v17mem`、`probe-v17memory`、`probe-followlife`），本阶段未重跑。

## 未解决问题
- 省 18 组年龄结构尚未传导到市/县独立年龄金字塔与干部/家庭样本池（`cohortTick`、`HX.hh`）。
- 人物详档自述与回忆录长文正文未逐句去模板抽检。

## 第 46 章 B 报告逐项
- **NPC 生命周期**：出生/求学/参加工作/升迁/退休/死亡/讣告全链（`HX.world`、`HX.npcLife`）；`world300` P2W300-5 年龄非法 0、P2W300-6 2300 年 600 名册里 2000 年初始人物仅存 94 人。
- **职业系统**：既有 `probe-lifecycle-career`、`probe-p0-worldnpc` 沿用；`probe-p1-popstruct` 8/8 提供年龄队列底座。
- **家庭关系**：`HX.famTree`、`HX.npcMarriage`、`HX.marrStory`；既有 `probe-v15family` 16/16、`probe-v15tree` 9/9、`probe-v15npcmar` 21/21 沿用。
- **家族代际延续**：既有 `probe-followlife`、`probe-v17mem`、`probe-v17memory` 沿用；`probe-v17audit` 13/13（隔四年再见先提年数再引原话、升迁履历添行）。
- **历史记忆**：`HX.talk.memHook` 重写（0.93.160，`probe-p3-memhook` 5/5）；`probe-v17audit` 评语引语全部能在 `n.mem`/`G.story.mem` 账上找到（13/13）；各说/约谈/后账多套轮换（0.93.157/158）。
- **长期人物数据测试**：`world300` 300 年（600 名册、初始人物 94/600）；`probe-v10-longsim` 7/7（10–100 年 7 组配置全程 badRows=0）。
- **仍缺**：省 18 组年龄结构未传导到市/县独立年龄金字塔与干部/家庭样本池；人物详档自述与回忆录长文未逐句去模板抽检。
