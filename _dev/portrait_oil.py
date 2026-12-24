# -*- coding: utf-8 -*-
"""将 48 张照片风肖像（k01-k08 三档 + m15-m22 三档）离线统一为灰蓝油画风。

零外部生图依赖（零 ImageGen credit）：
1. 边界连通域洪水填充抠像 + 孔洞填充（保护灰白发不被误抠）+ 软边收缩去背景溢色；
2. 从 72 张原油画链按径向分箱中位数拟合真实背景色曲线（深青灰带中心柔光晕影）；
3. 积分图（SAT）向量化快速 Kuwahara 油画滤波（两遍）+ 45° 左上方向光塑形 + 画布微肌理 + 白平衡校准。

用法：
  py -3.12 _dev/portrait_oil.py --sample       # 只跑 6 张样本生成对照表到 _dev/视听审计/
  py -3.12 _dev/portrait_oil.py --all          # 全量 48 张输出到 portraits/oil/<id>.jpg 并出联络图
"""
import os, glob, argparse, math
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
import cv2

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
SRC_DIR = os.path.join(ROOT, 'portraits')
OUT_DIR = os.path.join(SRC_DIR, 'oil')
OIL_ROOTS_72 = (
    ['f01', 'f02', 'f03', 'f04', 'f05', 'f09', 'f10', 'f11', 'f12', 'f13', 'f14'] +
    ['m01', 'm02', 'm03', 'm04', 'm05', 'm09', 'm10', 'm11', 'm12', 'm13', 'm14'] +
    ['m06', 'm07', 'm08', 'f06', 'f07', 'f08']
)
CONVERT_IDS = (
    ['k%02d%s' % (i, s) for i in range(1, 9) for s in ('', '_2', '_3')] +
    ['m%d%s' % (i, s) for i in range(15, 23) for s in ('', '_2', '_3')]
)


def box_sum(arr, y0, x0, y1, x1):
    """积分图（带一圈 0 边）矩形和：arr[y0:y1, x0:x1] 区域，所有坐标均为绝对索引偏移量。"""
    return arr[y1, x1] - arr[y0, x1] - arr[y1, x0] + arr[y0, x0]


def sat_with_zero(a):
    s = np.cumsum(np.cumsum(a, axis=0, dtype=np.float64), axis=1, dtype=np.float64)
    out = np.zeros((a.shape[0] + 1, a.shape[1] + 1, a.shape[2]), dtype=np.float64)
    out[1:, 1:, :] = s
    return out


def kuwahara(img, r):
    """img float32 HxWx3 in 0..1；标准四象限最小方差 Kuwahara（向量化 SAT）。"""
    H, W, _ = img.shape
    pad = np.pad(img, ((r, r), (r, r), (0, 0)), mode='reflect')
    ps = sat_with_zero(pad)
    ps2 = sat_with_zero(pad * pad)
    n = float((r + 1) * (r + 1))
    # 在 pad 坐标下，当前像素对应 p = (y+r, x+r)；四象限 [p0, p0+r+1]
    yy, xx = np.mgrid[0:H, 0:W]
    y = yy + r; x = xx + r
    quads = [(-r, 0, -r, 0), (0, r + 1, -r, 0), (-r, 0, 0, r + 1), (0, r + 1, 0, r + 1)]
    best_var = None; best_mean = None
    for dx0, dx1, dy0, dy1 in quads:
        # 对 Q 偏移：y0 = y + dy0, y1 = y + (dy1 if dy1 > dy0 else r+1 if dy0==0 else dy0)
        if dx0 == -r:
            ylo, yhi = y - r, y + 1
        else:
            ylo, yhi = y, y + r + 1
        if dy0 == -r:
            xlo, xhi = x - r, x + 1
        else:
            xlo, xhi = x, x + r + 1
        S = box_sum(ps, ylo, xlo, yhi, xhi)
        S2 = box_sum(ps2, ylo, xlo, yhi, xhi)
        mean = S / n
        var = np.maximum(0.0, S2 / n - mean * mean).sum(axis=2)
        if best_var is None:
            best_var = var; best_mean = mean
        else:
            m = var < best_var
            best_var = np.where(m, var, best_var)
            best_mean = np.where(m[:, :, None], mean, best_mean)
    return best_mean.astype(np.float32)


def segment_person(arr_u8):
    """OpenCV grabCut 概率图割分割：确定前景（内头脸椭圆）+ 概率前景（躯干梯形/深色发丝）+ 确定背景边框。"""
    H, W, _ = arr_u8.shape
    bgr = cv2.cvtColor(arr_u8, cv2.COLOR_RGB2BGR)
    a = arr_u8.astype(np.float32)
    bg_c = np.median(np.concatenate([a[3:24, 3:24].reshape(-1, 3), a[3:24, W - 24:W - 3].reshape(-1, 3)]), axis=0)
    bg_lum = float(bg_c.mean())
    mask = np.full((H, W), cv2.GC_PR_BGD, np.uint8)
    yy, xx = np.mgrid[0:H, 0:W]
    # 确定背景：顶边与上 50% 两侧外条
    bg_sure = (yy < H * 0.035) | ((yy < H * 0.50) & ((xx < W * 0.035) | (xx > W * 0.965)))
    mask[bg_sure] = cv2.GC_BGD
    # 概率前景：躯干梯形（y>0.52H，宽度随高度展开）
    t_y = np.clip((yy - H * 0.52) / (H * 0.48), 0, 1)
    half_w = W * (0.30 + 0.20 * t_y)
    body_poly = (yy >= H * 0.52) & (np.abs(xx - W * 0.5) < half_w)
    mask[body_poly] = cv2.GC_PR_FGD
    # 深色头发先验环：比背景暗 35 以上且在头冠外椭圆内
    hair_ring = (((xx - W * 0.5) / (W * 0.285)) ** 2 + ((yy - H * 0.30) / (H * 0.28)) ** 2 < 1.0) & (a.mean(axis=2) < bg_lum - 32)
    mask[hair_ring] = cv2.GC_PR_FGD
    # 确定前景：内头脸核心椭圆（覆盖脸、耳、内层头发，保证皮肤绝不被当背景）
    core = ((xx - W * 0.5) / (W * 0.175)) ** 2 + ((yy - H * 0.32) / (H * 0.175)) ** 2 < 1.0
    mask[core] = cv2.GC_FGD
    # 躯干核心确定前景（防浅色衬衫被误判）
    trunk_core = (yy > H * 0.68) & (np.abs(xx - W * 0.5) < W * 0.22)
    mask[trunk_core] = cv2.GC_FGD

    bgdModel = np.zeros((1, 65), np.float64)
    fgdModel = np.zeros((1, 65), np.float64)
    try:
        cv2.grabCut(bgr, mask, None, bgdModel, fgdModel, 6, cv2.GC_INIT_WITH_MASK)
        fg = (mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)
    except Exception:
        fg = core | body_poly | hair_ring
    # 连通域清理：保留含核心头/底中躯干的连通块
    lbl, nlab = ndimage.label(fg)
    keep = np.zeros_like(fg)
    for li in range(1, nlab + 1):
        comp = (lbl == li)
        if comp.sum() < 100:
            continue
        if comp[core].sum() > 50 or comp[H - 8:, int(W * 0.3):int(W * 0.7)].any():
            keep |= comp
    if keep.sum() < H * W * 0.15:
        keep = core | body_poly
    # 只填小孔洞（≤180 px²，避免衣服上的纽扣小孔），保留外部大背景连通
    holes = ndimage.binary_fill_holes(keep) & (~keep)
    hl, hn = ndimage.label(holes)
    for li in range(1, hn + 1):
        hc = (hl == li)
        if hc.sum() <= 180:
            keep |= hc
    keep = ndimage.binary_closing(keep, structure=np.ones((3, 3)), iterations=1)
    # 收边 0.8px 后柔边，保持发丝体积不缩水
    alpha_f = keep.astype(np.float32)
    alpha = ndimage.gaussian_filter(alpha_f, sigma=0.85)
    alpha = np.clip((alpha - 0.25) / 0.55, 0, 1)
    return alpha.astype(np.float32), bg_c


def build_oil_bg_model():
    """只从 72 张油画的顶部纯边带（y<7%H）与上两侧纯边带（y<42%H 且外侧 11%W）采样背景，绝不混入人物像素。"""
    rads = np.linspace(0, 1.35, 55)
    bins = [[] for _ in range(len(rads) - 1)]
    files = []
    for rid in OIL_ROOTS_72:
        p = os.path.join(SRC_DIR, rid + '.jpg')
        if os.path.exists(p):
            files.append(p)
    for p in files:   # 全部 72 张一起统计更准
        im = Image.open(p).convert('RGB')
        arr = np.asarray(im, dtype=np.uint8)
        H, W, _ = arr.shape
        yy, xx = np.mgrid[0:H, 0:W]
        bgm = (yy < H * 0.065) | ((yy < H * 0.42) & ((xx < W * 0.10) | (xx > W * 0.90)))
        # 排除个别戴眼镜/高发型顶边异常：用亮度中位数门控（背景亮度在 25~125 区间）
        lum = arr.mean(axis=2)
        bgm &= (lum > 22) & (lum < 135)
        rn = np.sqrt(((xx - W * 0.5) / (W * 0.72)) ** 2 + ((yy - H * 0.28) / (H * 0.72)) ** 2)
        for bi in range(len(bins)):
            sel = bgm & (rn >= rads[bi]) & (rn < rads[bi + 1])
            if sel.sum() >= 30:
                bins[bi].append(np.median(arr[sel], axis=0))
    curve = np.zeros((len(rads) - 1, 3), dtype=np.float32)
    last_good = np.array([95.0, 106.0, 110.0], dtype=np.float32)
    for bi in range(len(bins)):
        if bins[bi]:
            curve[bi] = np.median(np.array(bins[bi]), axis=0)
            last_good = curve[bi]
        else:
            curve[bi] = last_good
    centers = (rads[:-1] + rads[1:]) * 0.5
    return centers, curve


def render_bg(H, W, centers, curve, seed):
    yy, xx = np.mgrid[0:H, 0:W]
    rn = np.sqrt(((xx - W * 0.5) / (W * 0.72)) ** 2 + ((yy - H * 0.28) / (H * 0.72)) ** 2)
    bg = np.zeros((H, W, 3), dtype=np.float32)
    for ch in range(3):
        bg[:, :, ch] = np.interp(rn, centers, curve[:, ch])
    rng = np.random.default_rng(seed)
    low = rng.normal(0, 1, (H // 8 + 2, W // 8 + 2)).astype(np.float32)
    low_im = Image.fromarray(np.clip(low * 25 + 128, 0, 255).astype(np.uint8)).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(14))
    low_arr = (np.asarray(low_im, dtype=np.float32) - 128.0) / 25.0
    bg += low_arr[:, :, None] * 3.2   # 手绘底布明暗呼吸感
    return bg


def convert_one(src_path, bg_centers, bg_curve, out_path, seed):
    im = Image.open(src_path).convert('RGB')
    arr_u8 = np.asarray(im, dtype=np.uint8)
    H, W, _ = arr_u8.shape
    a = arr_u8.astype(np.float32) / 255.0
    alpha, bg_c = segment_person(arr_u8)
    # 边缘自适应油画滤波：平涂皮肤给笔触块面，眉眼/眼镜/发际边缘保留原图细节
    k1 = kuwahara(a, 3)
    k2 = kuwahara(k1, 2)
    lum = a.mean(axis=2)
    gx = ndimage.sobel(lum, axis=1); gy = ndimage.sobel(lum, axis=0)
    grad = np.sqrt(gx * gx + gy * gy)
    edge_w = np.clip((grad - 0.03) / 0.12, 0.0, 1.0)
    edge_w = ndimage.gaussian_filter(edge_w, sigma=0.8)[:, :, None]
    # 平坦区 80% 油画笔触，强边缘区 25% 油画 + 75% 原细节
    painterly = k2 * 0.85 + k1 * 0.15
    mix_p = 0.80 - 0.56 * edge_w
    body = painterly * mix_p + a * (1.0 - mix_p)
    # 轻亮度反锐化增强眉眼结构与油画明暗对比
    lum2 = body.mean(axis=2)
    blur_l = ndimage.gaussian_filter(lum2, sigma=1.3)
    sharp = np.clip(lum2 + 0.38 * (lum2 - blur_l), 0, 1) - lum2
    body = np.clip(body + sharp[:, :, None], 0, 1)
    # 白平衡与饱和度校准（去照片数码黄/灰味，向油画低饱和暖肤靠）
    mean = body.mean(axis=2, keepdims=True)
    body = mean + (body - mean) * 0.88
    # S 曲线提升人物立体感
    body = np.clip((body - 0.5) * 1.11 + 0.5, 0, 1)
    # 左上 45° 柔光塑形（眼位与鼻梁高光偏左上）
    yy, xx = np.mgrid[0:H, 0:W]
    light = 1.0 + 0.085 * ((0.42 - xx / W) * 1.3 + (0.34 - yy / H) * 1.1)
    body = np.clip(body * light[:, :, None], 0, 1)
    bg = render_bg(H, W, bg_centers, bg_curve, seed) / 255.0
    comp = body * alpha[:, :, None] + bg * (1.0 - alpha[:, :, None])
    # 画布肌理（极细颗粒，1.4% 幅度）
    grain = np.random.default_rng(seed + 17).normal(0, 0.0055, (H, W, 1)).astype(np.float32)
    comp = np.clip(comp + grain, 0, 1)
    out_im = Image.fromarray((comp * 255).astype(np.uint8), 'RGB')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    out_im.save(out_path, 'JPEG', quality=93, subsampling=0)
    return bg_c


def make_sheet(samples, out_jpg, title_note=''):
    cell_w, cell_h = 200, 290
    cols = len(samples)
    sheet = Image.new('RGB', (cols * cell_w, 3 * (cell_h + 18) + 20), (28, 32, 38))
    from PIL import ImageDraw
    dr = ImageDraw.Draw(sheet)
    for ci, rid in enumerate(samples):
        orig_p = os.path.join(SRC_DIR, rid + '.jpg')
        oil_p = os.path.join(OUT_DIR, rid + '.jpg')
        o = Image.open(orig_p).resize((188, 251))
        n = Image.open(oil_p).resize((188, 251))
        sheet.paste(o, (ci * cell_w + 6, 22))
        sheet.paste(n, (ci * cell_w + 6, 22 + cell_h + 18))
        # 第三排：与基准油画 f01/m01 按列轮换对照质感（同一列重复放 m01 参考也可，改放左右拼合近看）
        ref_id = 'f02' if int(''.join(ch for ch in rid if ch.isdigit())) % 2 == 0 else 'm04'
        rf = Image.open(os.path.join(SRC_DIR, ref_id + '.jpg')).resize((92, 123))
        ref2 = Image.open(os.path.join(SRC_DIR, 'm01' if rid.startswith('m') else 'f03') + '.jpg').resize((92, 123))
        sheet.paste(rf, (ci * cell_w + 6, 22 + 2 * (cell_h + 18)))
        sheet.paste(ref2, (ci * cell_w + 102, 22 + 2 * (cell_h + 18)))
        dr.text((ci * cell_w + 8, 5), rid + ' orig', fill=(235, 235, 235))
        dr.text((ci * cell_w + 8, 22 + cell_h + 22), rid + ' oil-v2', fill=(235, 235, 235))
    sheet.save(out_jpg, 'JPEG', quality=90)
    print('sheet saved', out_jpg)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--sample', action='store_true')
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()
    c0 = os.path.join(ROOT, '_dev', 'portrait_oil_centers.npy')
    c1 = os.path.join(ROOT, '_dev', 'portrait_oil_curve.npy')
    if os.path.exists(c0) and os.path.exists(c1):
        centers = np.load(c0); curve = np.load(c1)
    else:
        centers, curve = build_oil_bg_model()
        np.save(c0, centers); np.save(c1, curve)
        print('bg model fitted, center color=', curve[2], 'corner color=', curve[-3])
    if args.sample or not args.all:
        smp = ['k01', 'k05', 'k06', 'm15', 'm19', 'm21']
        for i, rid in enumerate(smp):
            convert_one(os.path.join(SRC_DIR, rid + '.jpg'), centers, curve,
                        os.path.join(OUT_DIR, rid + '.jpg'), 500 + i)
        make_sheet(smp, os.path.join(ROOT, '_dev', '视听审计', 'oil_sample_compare.jpg'))
    if args.all:
        import time
        t0 = time.time()
        for i, rid in enumerate(CONVERT_IDS):
            convert_one(os.path.join(SRC_DIR, rid + '.jpg'), centers, curve,
                        os.path.join(OUT_DIR, rid + '.jpg'), 800 + i * 7)
        # 生成 48 张全量联络图（8 列 × 6 行，300x400 缩略 148x197）
        cw, ch = 156, 222
        sheet = Image.new('RGB', (8 * cw, 6 * ch + 20), (28, 32, 38))
        from PIL import ImageDraw
        dr = ImageDraw.Draw(sheet)
        for i, rid in enumerate(CONVERT_IDS):
            r, c = divmod(i, 8)
            im = Image.open(os.path.join(OUT_DIR, rid + '.jpg')).resize((148, 197), Image.LANCZOS)
            x = c * cw + 4; y = r * ch + 20
            sheet.paste(im, (x, y))
            dr.text((x + 2, y - 16), rid, fill=(230, 230, 230))
        out_s = os.path.join(ROOT, '_dev', '视听审计', 'oil_all48_sheet.jpg')
        sheet.save(out_s, 'JPEG', quality=88)
        print('48 converted in %.1fs -> %s' % (time.time() - t0, OUT_DIR))
