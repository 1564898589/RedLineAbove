# -*- coding: utf-8 -*-
"""肖像油画 v6（零分割、零几何位移、画廊级统一色温与笔触肌理）：
在 v5 整幅 Kuwahara 基底上叠加：
1) 结构张量切向笔触感知的定向笔触滤波（沿等照度线拉长笔触，颜色差权重防跨边渗色）；
2) 亚麻画布织纹与颜料厚涂浮雕微光影（仅作用于明暗微起伏，不改变轮廓）；
3) 全局色彩映射统一冷暖画廊色温（无蒙版、无选区，从根源杜绝撕裂/白圈/少头发）。

先用 --sample 出对比图，人工目视确认后再 --all 写回 portraits/oil/。
"""
import os, sys, time, argparse
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC_DIR = os.path.join(ROOT, 'portraits')
OUT_DIR = os.path.join(SRC_DIR, 'oil')
sys.path.insert(0, os.path.join(ROOT, '_dev'))
import portrait_oil as v5


def oriented_strokes(arr, radius=4):
    """沿局部切向方向的保色线性采样合成：8 个方向线段积分（固定 8 方向离散避免逐像素插值开销，再按张量方向软加权）。
    使用连续方向采样 map_coordinates 精确沿 θ 取 2*radius+1 个样本，颜色差权重拒绝跨边缘样本。"""
    H, W, _ = arr.shape
    lum = arr.mean(axis=2)
    gx = ndimage.sobel(lum, axis=1)
    gy = ndimage.sobel(lum, axis=0)
    # 结构张量平滑求切向角
    Jxx = ndimage.gaussian_filter(gx * gx, 2.2)
    Jxy = ndimage.gaussian_filter(gx * gy, 2.2)
    Jyy = ndimage.gaussian_filter(gy * gy, 2.2)
    theta = 0.5 * np.arctan2(2.0 * Jxy, Jxx - Jyy) + np.pi * 0.5  # 沿边缘切向
    ct = np.cos(theta); st = np.sin(theta)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    acc = np.zeros_like(arr, dtype=np.float32)
    wsum = np.zeros((H, W), dtype=np.float32)
    offsets = np.linspace(-radius, radius, 2 * radius + 1)
    for s in offsets:
        sy = np.clip(yy + st * s, 0, H - 1.001).astype(np.float32)
        sx = np.clip(xx + ct * s, 0, W - 1.001).astype(np.float32)
        samp = np.stack([ndimage.map_coordinates(arr[:, :, c], [sy, sx], order=1, mode='nearest')
                         for c in range(3)], axis=2).astype(np.float32)
        diff = np.sqrt(((samp - arr) ** 2).sum(axis=2))
        wc = np.exp(-(diff * diff) / (2.0 * 0.075 * 0.075))
        ws = np.exp(-(s * s) / (2.0 * (radius * 0.62) ** 2)) * wc
        acc += samp * ws[:, :, None]
        wsum += ws
    return (acc / np.maximum(wsum[:, :, None], 1e-6)).astype(np.float32)


def convert_one_v6(src_path, out_path, seed):
    im = Image.open(src_path).convert('RGB')
    arr = np.asarray(im, dtype=np.float32) / 255.0
    H, W, _ = arr.shape

    # v5 Kuwahara 基底（头发外轮廓与脸部结构已验证完整）
    k1 = v5.kuwahara(arr, 3)
    k2 = v5.kuwahara(k1, 2)
    lum = arr.mean(axis=2)
    gx = ndimage.sobel(lum, axis=1); gy = ndimage.sobel(lum, axis=0)
    grad = np.sqrt(gx * gx + gy * gy)
    edge_w = ndimage.gaussian_filter(np.clip((grad - 0.03) / 0.12, 0.0, 1.0), 0.8)[:, :, None]

    # 定向笔触层：以 k1 做抗闪底后沿切向拉笔触，减少方块感
    ost = oriented_strokes(k1, radius=4)
    mix_k = 0.66 - 0.42 * edge_w
    body0 = (k2 * 0.82 + k1 * 0.18) * mix_k + arr * (1.0 - mix_k)
    # 强边（眼、唇、发丝外轮廓）少混定向笔触，保留锐利度；中低梯度区（头发体块、衣褶、背景）突出刷痕
    stroke_w = 0.52 * (1.0 - 0.65 * edge_w)
    body = body0 * (1.0 - stroke_w) + ost * stroke_w

    # 反锐化细节（同 v5 但略收敛，防油画糊）
    lum2 = body.mean(axis=2)
    blur_l = ndimage.gaussian_filter(lum2, 1.25)
    body = np.clip(body + (0.32 * (lum2 - blur_l))[:, :, None], 0, 1)

    # 饱和度与 S 曲线（经典油画厚重低饱和）
    mean = body.mean(axis=2, keepdims=True)
    body = mean + (body - mean) * 0.88
    body = np.clip((body - 0.5) * 1.09 + 0.5, 0, 1)

    # 全局冷暖画廊色温均衡：轻微中和暖黄，阴影偏冷青、亮部偏暖象牙（纯全局函数无蒙版）
    lum3 = body.mean(axis=2, keepdims=True)
    sh_w = np.clip((0.48 - lum3) / 0.48, 0.0, 1.0) * 0.07
    hi_w = np.clip((lum3 - 0.55) / 0.45, 0.0, 1.0) * 0.05
    cool_c = np.array([0.86, 0.93, 1.0], dtype=np.float32)
    warm_c = np.array([1.0, 0.975, 0.90], dtype=np.float32)
    body = body * (1.0 - sh_w - hi_w) + cool_c * (lum3 * sh_w + 0.0) + warm_c * (lum3 * hi_w)
    # 轻微冷平衡补偿黄调（不改变亮度轮廓）
    body = body * np.array([0.988, 1.0, 1.026], dtype=np.float32)
    body = np.clip(body, 0, 1)

    # 椭圆冷灰画角暗角（连续空间函数）
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rn = np.sqrt(((xx - W * 0.5) / (W * 0.62)) ** 2 + ((yy - H * 0.30) / (H * 0.60)) ** 2)
    cool_w = (np.clip((rn - 0.86) / 0.55, 0.0, 1.0) ** 1.5) * 0.40
    cool_tint = np.array([0.62, 0.68, 0.73], dtype=np.float32) * (0.75 + 0.5 * body.mean(axis=2)[:, :, None])
    body = body * (1.0 - cool_w[:, :, None]) + cool_tint * cool_w[:, :, None]

    # 亚麻画布织纹 + 厚涂颜料脊线微光影（幅度极小，绝不产生几何锯齿）
    canvas = (0.5 * np.sin(xx * 2.0 * np.pi / 3.6) * np.cos(yy * 0.35) +
              0.5 * np.sin(yy * 2.0 * np.pi / 3.9) * np.cos(xx * 0.35)) * 0.0045
    hmap = ndimage.gaussian_filter(body.mean(axis=2), 0.9) + canvas * 2.2
    hx = ndimage.sobel(hmap, axis=1); hy = ndimage.sobel(hmap, axis=0)
    impasto = (-hx * 0.8 - hy * 0.9) * 0.09  # 左上光源掠射
    body = np.clip(body + canvas[:, :, None] + np.clip(impasto, -0.016, 0.016)[:, :, None], 0, 1)

    light = 1.0 + 0.07 * ((0.42 - xx / W) * 1.3 + (0.34 - yy / H) * 1.1)
    body = np.clip(body * light[:, :, None], 0, 1)
    grain = np.random.default_rng(seed).normal(0, 0.004, (H, W, 1)).astype(np.float32)
    out = np.clip(body + grain, 0, 1)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    Image.fromarray((out * 255).astype(np.uint8), 'RGB').save(out_path, 'JPEG', quality=95, subsampling=0)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--sample', action='store_true')
    ap.add_argument('--all', action='store_true')
    a = ap.parse_args()
    t0 = time.time()
    tmp = os.path.join(ROOT, '_dev', '_oil_v6_sample')
    os.makedirs(tmp, exist_ok=True)
    if a.sample:
        ids = ['k02_3', 'k05_3', 'k01', 'm19_3', 'm15', 'm22_3']
        cw, ch = 250, 336
        sheet = Image.new('RGB', (len(ids) * cw, 2 * ch + 30), (28, 32, 38))
        dr = ImageDraw.Draw(sheet)
        for i, rid in enumerate(ids):
            cur_p = os.path.join(OUT_DIR, rid + '.jpg')
            new_p = os.path.join(tmp, rid + '.jpg')
            convert_one_v6(os.path.join(SRC_DIR, rid + '.jpg'), new_p, 800 + i * 7)
            im0 = Image.open(cur_p).convert('RGB').resize((238, 316), Image.LANCZOS)
            im1 = Image.open(new_p).convert('RGB').resize((238, 316), Image.LANCZOS)
            sheet.paste(im0, (i * cw + 6, 24))
            sheet.paste(im1, (i * cw + 6, ch + 26))
            dr.text((i * cw + 8, 4), 'v5 ' + rid, fill=(230, 230, 230))
            dr.text((i * cw + 8, ch + 6), 'v6 ' + rid, fill=(240, 220, 140))
        sp = os.path.join(ROOT, '_dev', '视听审计', 'oil_v5_v6_compare.jpg')
        sheet.save(sp, 'JPEG', quality=92)
        print('sample sheet ->', sp, '%.1fs' % (time.time() - t0))
    elif a.all:
        for i, rid in enumerate(v5.CONVERT_IDS):
            convert_one_v6(os.path.join(SRC_DIR, rid + '.jpg'),
                           os.path.join(OUT_DIR, rid + '.jpg'), 800 + i * 7)
        print('48 v6 oil portraits rendered in %.1fs' % (time.time() - t0))
