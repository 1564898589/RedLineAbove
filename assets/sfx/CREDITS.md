# 游戏音效授权与制作说明（assets/sfx）

本目录为骰子与德州扑克真实音效，均由 **真实录音素材** 切片、叠放、变调与包络拼装而成，不含振荡器/合成噪声。

- 素材来源：**SFX Kit by Wyzowl**（CC0 1.0 Universal，公有领域贡献，可自由使用、修改、再分发、无需署名）；经 npm 包 `@fastmotion/sfx@0.7.0`（MIT AND CC0-1.0）的 `sounds/` 分发获取。
- 拼装脚本：`_dev/sfx_build.py`（保留源素材相对路径映射，可复现全部 20 个 mp3；需设置 `HX_SFX_SRC` 指向解包后的 `sounds/` 目录）。
- 规格：44.1 kHz 单声道 MP3 96 kbps，单个 3.8–21.7 KB，总计约 190 KB。

| 文件 | 用途 | 素材来源（Wyzowl SFX Kit） |
|---|---|---|
| `die-roll-1/2/3.mp3`、`die-roll-short-1/2.mp3` | 掷骰翻滚（多段真实塑料/木质触碰与滑动按节奏叠放） | `foley/foley-plastic-touch`、`foley/foley-wood-touch`、`foley/foley-card-touch`、`foley/foley-plastic-slide`、`impacts/impact-light-hard`、`impacts/impact-light-firm` |
| `die-land-1/2.mp3` | 骰子落地 | `impacts/impact-medium-soft`、`foley/foley-wood-touch`、`foley/foley-plastic-touch` |
| `dice-win-1.mp3`、`dice-win-big-1.mp3` | 掷骰判定成功/大成功 | `notifications/notification-success-warm`；`notification-success-fanfare` + `notification-success-chime` |
| `dice-fail-1.mp3`、`dice-fail-big-1.mp3` | 掷骰判定失败/大失败 | `notifications/notification-failure-low`；`notification-failure-low` + `notification-failure-deflate` |
| `poker-shuffle-1.mp3` | 洗牌 | `foley/foley-card-slide`、`foley/foley-card-touch` |
| `poker-deal-1.mp3` | 发牌 | `foley/foley-card-slide` |
| `poker-flip-1.mp3` | 翻牌/过牌 | `foley/foley-card-touch`、`foley/foley-card-slide` |
| `poker-chip-1.mp3` | 下注/跟注/加注筹码 | `money/money-coin-drop`、`money/money-coin-stack` |
| `poker-fold-1.mp3` | 弃牌 | `foley/foley-card-slide`、`foley/foley-paper-slide` |
| `poker-allin-1.mp3` | 全押 | `money/money-coins-pour` |
| `poker-win-1.mp3`、`poker-lose-1.mp3` | 牌局输赢 | `notifications/notification-success-warm`、`notification-failure-low` |
| `poker-show-1.mp3` | 摊牌亮牌 | `appear-and-vanish/appear-flip-quick`、`notifications/notification-success-clear`（或 `pluck`） |
