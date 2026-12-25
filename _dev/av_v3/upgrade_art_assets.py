# -*- coding: utf-8 -*-
"""美术冲 A 批处理：
1. 48 张油画肖像 v6 全量重出（调用 portrait_oil_v6.convert_one_v6，零分割）；
2. 102 张 640×360 场景图 → 1280×720 Lanczos 高清化 + 边缘保持锐化 + 柔和局部对比 + 微颗粒；
3. 13 张物品图 640×640 → 960×960 高清化 + 阴影/高光全局色调均衡（深木色背景与浅米色布背景向统一暖画廊调靠拢）。
"""
import os, sys, glob, time
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, '_dev'))
import portrait_oil as v5
from portrait_oil_v6 import convert_one_v6

os.chdir(ROOT)


def upgrade_scene(path):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if w >= 1000:
        return False
    up = im.resize((w * 2, h * 2), Image.LANCZOS)
    arr = np.asarray(up, dtype=np.float32) / 255.0
    # 边缘导向去伪影 + 锐化（先轻去 JPEG 块噪声，再对边缘做非线性 unsharp）
    sm = np.stack([ndimage.gaussian_filter(arr[:, :, c], 0.55) for c in range(3)], axis=2)
    blur = np.stack([ndimage.gaussian_filter(arr[:, :, c], 1.7) for c in range(3)], axis=2)
    lum = arr.mean(axis=2)
    gx = ndimage.sobel(lum, axis=1); gy = ndimage.sobel(lum, axis=0)
    gm = np.sqrt(gx * gx + gy * gy)
    ew = np.clip((gm - 0.015) / 0.11, 0.15, 1.0)[:, :, None]
    sharp = sm + (arr - blur) * 0.75 * ew
    # 柔和局部对比（S 曲线轻提）
    sharp = np.clip(sharp, 0, 1)
    sharp = np.clip((sharp - 0.5) * 1.045 + 0.5, 0, 1)
    # 微颗粒掩蔽放大涂抹感
    rng = np.random.default_rng(abs(hash(os.path.basename(path))) % 100000)
    sharp = np.clip(sharp + rng.normal(0, 0.0032, (sharp.shape[0], sharp.shape[1], 1)).astype(np.float32), 0, 1)
    out = Image.fromarray((sharp * 255).astype(np.uint8), 'RGB')
    out.save(path, 'JPEG', quality=93, subsampling=0)
    return True


def upgrade_item(path):
    im = Image.open(path).convert('RGB')
    up = im.resize((960, 960), Image.LANCZOS)
    arr = np.asarray(up, dtype=np.float32) / 255.0
    # 全局曝光与暗部提升：让深木底图（如手表/怀表/白酒罐）与亮米布图平均亮度靠近统一区间（不动相对几何）
    lum = float(np.mean(arr))
    target_lum = 0.56
    ratio = (target_lum + 0.06) / max(0.12, lum)
    # 限制调整幅度在 0.88..1.20 之间避免过曝
    ratio = max(0.88, min(1.20, ratio))
    arr = np.clip(arr * ratio, 0, 1) ** 0.96
    # 色温微统一：稍收敛偏黄高光、暗部轻加冷灰
    l2 = arr.mean(axis=2, keepdims=True)
    sh = np.clip((0.35 - l2) / 0.35, 0, 1) * 0.05
    arr = arr * (1.0 - sh) + np.array([0.30, 0.33, 0.36], dtype=np.float32) * sh + arr * sh * 0.2
    arr = arr * np.array([0.992, 1.0, 1.018], dtype=np.float32)
    # 柔和锐化
    blur = np.stack([ndimage.gaussian_filter(arr[:, :, c], 1.4) for c in range(3)], axis=2)
    arr = np.clip(arr + 0.55 * (arr - blur), 0, 1)
    Image.fromarray((arr * 255).astype(np.uint8), 'RGB').save(path, 'JPEG', quality=94, subsampling=0)
    return True


if __name__ == '__main__':
    t0 = time.time()
    n_s = sum(1 for p in sorted(glob.glob('assets/scenes/*.jpg')) if upgrade_scene(p))
    print('scenes upgraded:', n_s)
    for p in sorted(glob.glob('assets/items/*.jpg')):
        upgrade_item(p)
    print('13 items upgraded')
    for i, rid in enumerate(v5.CONVERT_IDS):
        convert_one_v6(os.path.join('portraits', rid + '.jpg'),
                       os.path.join('portraits', 'oil', rid + '.jpg'), 800 + i * 7)
    print('48 oil portraits v6 rendered in %.1fs total' % (time.time() - t0))

    # 物品统一后总览图
    items = sorted(glob.glob('assets/items/*.jpg'))
    sheet = Image.new('RGB', (4 * 240, 4 * 266), (243, 239, 229))
    for i, p in enumerate(items):
        im = Image.open(p).resize((228, 228), Image.LANCZOS)
        sheet.paste(im, ((i % 4) * 240 + 6, (i // 4) * 266 + 6))
    sheet.save('_dev/视听审计/items_after_sheet.jpg', quality=90)
