# 《红线之上》配乐集 · 视听整改重制版（72 首在役 + 1 首历史兼容保留）

## 交付规格

- 编码：MP3，44.1 kHz，双声道，160 kbps；所有循环曲采用 45 ms 首尾等功率交叠无缝循环。
- 响度与峰值：全部循环曲单声道等效 RMS 对齐在 **-20.84 ~ -21.10 dBFS**（曲目间极差 0.26 dB），43 首重制基线曲目真峰值全部 **≤ -1.53 dBFS**；后批新增 29 首（28 首外国国家主题 + 《风暴前线》）沿用同一母带与无缝循环规范，杜绝切歌忽大忽小与削波。
- 结构：场景曲具有前奏、发展、高潮与收束/回环段落；人物曲含 5 组「常态 base + 命运低谷 shadow」同动机变奏；7 种结局各自拥有独立成曲（`luomu-*`，单次播放自然衰减，不再拼接循环）。
- 详细曲目文件名、时长、循环标志与场景用途见同目录 `music/manifest.json`；PCM 实测指标见 `_dev/视听审计/phase3_music_pcm.json`。

## 曲目构成

| 类别 | 数量 | 曲目 ID（文件见 manifest） |
|---|---|---|
| 核心政务与时代 | 10 | shanhe、shitu、gov-night（新）、anliu、renjian、shidai、meet-council（新·重要会议）、econ-market（新·经济金融）、hist-moment（新·重大历史单次）、crisis-front（新·危机） |
| 国际与外交军事 | 9 | intl-neg、intl-conf、intl-coop、intl-crisis（重编曲）、intl-war（重编曲）、intl-win、intl-lose、intl-cease、intl-rebuild |
| 国家主题 | 34 | c-donglan、c-veylan、c-xihe、c-beiyuan、c-canglan、c-chisha 及 28 首外国国家主题（c-tieling 等，完整清单见 manifest） |
| 人物主题（常态） | 5 | npc-boss、npc-rival、npc-family、npc-faction、npc-mentor（低音声部补强） |
| 人物主题（命运变奏） | 5 | npc-boss-shadow、npc-rival-shadow、npc-family-shadow、npc-faction-shadow、npc-mentor-shadow |
| 独立结局曲 | 7 | luomu-legacy、luomu-success、luomu-ideal、luomu-blocked、luomu-peak、luomu-lonely、luomu-regret |
| 特殊单次事件 | 2 | cold-water（文件 `cold-water-event.mp3`）、easter（文件 `easter-egg.mp3`） |
| 历史兼容保留 | 1 | `music/luomu.mp3`（旧七段拼接版，新引擎不再调用，仅为旧引用保留文件） |

> 合计 72 首正式曲目（70 首器乐 + 2 首特殊曲；循环 60 首、单次 12 首），全部配 512×512 封面存于 `assets/music/<id>.jpg`。

## 作曲、编曲与音源署名

1. **原创谱面与编曲**：归《红线之上》项目组。主题为「庙堂与人间」统一动机体系（山河 M1 / 仕途 M2 / 暗流 M3 / 人间 M4）的衍生创作，不含任何现成商业歌曲旋律。
2. **乐器采样音源（70 首器乐）**：
   - **GeneralUser GS SoundFont**（v1.47.1 系），作者 **S. Christian Collins**。
   - 许可证：**GeneralUser GS License v2.0**，允许自由使用、修改、再分发与商业使用（包括商业游戏与宣传），要求保留作者署名与许可声明。
   - 许可证全文副本随音频一并分发：[`music/LICENSE-GeneralUser-GS.txt`](./LICENSE-GeneralUser-GS.txt)；渲染链源副本：`_dev/music_src/GeneralUser-LICENSE.txt`。
   - 渲染方式：tinysoundfont 离线多声部连续调度采样渲染（CC11 呼吸包络、CC1 渐入与 5.3Hz 揉弦、CC64 踏板、分乐器组高通与母带 EQ/限幅），非简单单音循环或合成蜂鸣。
3. **厅堂立体声重建（2 首特殊曲）**：`cold-water-event.mp3` 与 `easter-egg.mp3` 源自项目自有录音素材，经离线厅堂脉冲响应卷积与湿声比例控制完成真实立体声重建与响度修正。

## 商用合规声明

本目录内音频均可随《红线之上》游戏本体及其宣传材料商业发布。分发时请保留本文件与 `LICENSE-GeneralUser-GS.txt`；若将音频单独提取再分发，亦须附带 GeneralUser GS License v2.0 全文与 S. Christian Collins 署名。

## 音效与环境音授权（另见 `audio/sfx/CREDITS.md`）

`audio/sfx/*.wav` 与 `audio/env/*.mp3` 全部使用 CC0 1.0 公共领域拟音素材离线加工叠层而成（可商用、无需署名），加工配方溯源见 `_dev/sfx_src/provenance.json`。
