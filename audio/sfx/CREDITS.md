# 音效素材来源与授权（CC0 1.0 Universal）

- 成品音效：`audio/sfx/*.wav`（87 个变体文件）与 `audio/env/*.mp3`（16 个可选环境底床）
- 原始录音来源：fastmotion 音效包（`package/sounds/**/*.flac`），授权 **CC0 1.0 Universal（公有领域贡献，可自由商用，无署名强制要求）**。许可证文本保留在 `_dev/sfx_src_cache/LICENSE-SOUNDS.txt`。
- 制作方式：使用 ffmpeg 解码 FLAC 原始拟音后，按 `_dev/sfx_build_v3.py` 中逐 id 配方做选段切片、变调（`resample_poly`）、高通/低通滤波、包络淡入淡出与多层叠放，统一峰值/响度并软限幅（峰值 ≤ -2.8dBFS），导出 44.1kHz 16-bit WAV。
- 每个 WAV 对应的源素材文件名与处理参数完整记录在 `_dev/sfx_src/provenance.json` 中，可逐文件复现。
- 音乐与音效版权隔离：音效全部为 CC0 录音拟音加工，不含任何合成旋律音符；BGM 配乐署名与授权见 `music/CREDITS.md`。
