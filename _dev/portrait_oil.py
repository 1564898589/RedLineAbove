# -*- coding: utf-8 -*-
"""将 48 张照片风肖像（k01-k08 三档 + m15-m22 三档）离线统一为油画笔触风（v5 整幅零抠像版）。

2026-12-24 修复记录：旧版 grabCut/色差抠图换底导致银灰发头顶被当背景挖掉一层、或肩部西装与发丝边缘撕裂白圈。
现固定为整幅零分割、零换底油画化：不改动任何像素几何轮廓，从根源杜绝少头发、背景撕裂与白圈。

用法：py -3.12 _dev/portrait_oil.py --all
"""
import os, argparse, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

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
    """v3 分割：二维二次曲面拟合局部背景 + 色差/纹理双判据 + 外边框连通域背景 + 头冠硬保护区。
    修复灰白发亮度接近背景时被 grabCut 当背景挖掉导致头顶少一层头发的问题。"""
    H, W, _ = arr_u8.shape
    a = arr_u8.astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    bmask = (((xx < W * 0.065) | (xx > W * 0.935)) & (yy < H * 0.50)) | \
            ((yy < H * 0.024) & ((xx < W * 0.22) | (xx > W * 0.78)))
    lum_all = a.mean(axis=2)
    lum_b = float(np.median(lum_all[bmask]))
    bmask &= (lum_all > lum_b - 45.0)
    u = ((xx[bmask] / W) - 0.5) * 2.0
    v = ((yy[bmask] / H) - 0.26) * 2.0
    A = np.stack([np.ones_like(u), u, v, u * u, v * v, u * v], axis=1)
    ua = ((xx / W) - 0.5) * 2.0
    va = ((yy / H) - 0.26) * 2.0
    Af = np.stack([np.ones_like(ua.ravel()), ua.ravel(), va.ravel(),
                   (ua * ua).ravel(), (va * va).ravel(), (ua * va).ravel()], axis=1)
    bg_field = np.zeros((H, W, 3), dtype=np.float32)
    res_list = []
    for ch in range(3):
        vals = a[:, :, ch][bmask]
        coef, _, _, _ = np.linalg.lstsq(A, vals, rcond=None)
        res_list.append(np.abs(vals - (A @ coef)))
        bg_field[:, :, ch] = (Af @ coef).reshape(H, W).astype(np.float32)
    mad = float(np.median(np.concatenate(res_list)))
    dE_thr = min(26.0, max(17.0, mad * 5.0))
    bg_c = np.median(a[bmask], axis=0)

    dE = np.sqrt(((a - bg_field) ** 2).sum(axis=2))
    gray = a.mean(axis=2)
    m1 = ndimage.uniform_filter(gray, size=7)
    m2 = ndimage.uniform_filter(gray * gray, size=7)
    std = np.sqrt(np.maximum(0.0, m2 - m1 * m1))
    bg_like = ((dE < dE_thr) & (std < 4.5)) | (dE < 11.0)
    lbl, _ = ndimage.label(bg_like, structure=np.ones((3, 3), bool))
    bl = np.unique(np.concatenate([lbl[0, :], lbl[-1, :], lbl[:, 0], lbl[:, -1]]))
    bl = bl[bl > 0]
    bg_ext = np.isin(lbl, bl)
    fg_raw = ~bg_ext

    keep_lbl, nk = ndimage.label(fg_raw, structure=np.ones((3, 3), bool))
    keep = np.zeros_like(fg_raw)
    body_seed = np.zeros_like(fg_raw)
    body_seed[int(H * 0.78):int(H * 0.92), int(W * 0.38):int(W * 0.62)] = True
    min_size = int(H * W * 0.0012)
    core_ids = np.unique(keep_lbl[int(H * 0.20):int(H * 0.45), int(W * 0.40):int(W * 0.60)])
    for li in range(1, nk + 1):
        comp = keep_lbl == li
        if comp.sum() < min_size:
            continue
        if comp[body_seed].any() or (li in core_ids):
            keep |= comp
    if keep.sum() < H * W * 0.12:
        keep = fg_raw

    dome = (((xx - W * 0.5) / (W * 0.245)) ** 2 + ((yy - H * 0.285) / (H * 0.255)) ** 2) <= 1.0
    pure_bg_in_dome = (dE < 12.0) & (std < 3.4)
    keep |= (dome & (~pure_bg_in_dome))
    keep = ndimage.binary_opening(keep, structure=np.ones((3, 3)), iterations=1)
    keep = ndimage.binary_closing(keep, structure=np.ones((5, 5)), iterations=1)
    ml, mn = ndimage.label(keep, structure=np.ones((3, 3), bool))
    if mn > 0:
        sizes = ndimage.sum(keep, ml, index=np.arange(1, mn + 1))
        keep = (ml == (1 + int(np.argmax(sizes))))
    keep = ndimage.binary_fill_holes(keep)

    alpha_f = keep.astype(np.float32)
    alpha = ndimage.gaussian_filter(alpha_f, sigma=0.95)
    alpha = np.clip((alpha - 0.42) / 0.30, 0, 1)
    return alpha.astype(np.float32), bg_c


def convert_one(src_path, out_path, seed):
    im = Image.open(src_path).convert('RGB')
    arr = np.asarray(im, dtype=np.float32) / 255.0
    H, W, _ = arr.shape
    k1 = kuwahara(arr, 3)
    k2 = kuwahara(k1, 2)
    lum = arr.mean(axis=2)
    gx = ndimage.sobel(lum, axis=1)
    gy = ndimage.sobel(lum, axis=0)
    grad = np.sqrt(gx * gx + gy * gy)
    edge_w = np.clip((grad - 0.03) / 0.12, 0.0, 1.0)
    edge_w = ndimage.gaussian_filter(edge_w, sigma=0.8)[:, :, None]
    painterly = k2 * 0.85 + k1 * 0.15
    mix_p = 0.80 - 0.56 * edge_w
    body = painterly * mix_p + arr * (1.0 - mix_p)

    lum2 = body.mean(axis=2)
    blur_l = ndimage.gaussian_filter(lum2, sigma=1.3)
    sharp = np.clip(lum2 + 0.36 * (lum2 - blur_l), 0, 1) - lum2
    body = np.clip(body + sharp[:, :, None], 0, 1)

    mean = body.mean(axis=2, keepdims=True)
    body = mean + (body - mean) * 0.86
    body = np.clip((body - 0.5) * 1.10 + 0.5, 0, 1)

    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rn = np.sqrt(((xx - W * 0.5) / (W * 0.62)) ** 2 + ((yy - H * 0.30) / (H * 0.60)) ** 2)
    cool_w = (np.clip((rn - 0.85) / 0.55, 0.0, 1.0) ** 1.5) * 0.42
    cool_tint = np.array([0.62, 0.68, 0.73], dtype=np.float32) * (0.75 + 0.5 * lum2[:, :, None])
    body = body * (1.0 - cool_w[:, :, None]) + cool_tint * cool_w[:, :, None]

    light = 1.0 + 0.08 * ((0.42 - xx / W) * 1.3 + (0.34 - yy / H) * 1.1)
    body = np.clip(body * light[:, :, None], 0, 1)
    grain = np.random.default_rng(seed).normal(0, 0.005, (H, W, 1)).astype(np.float32)
    out = np.clip(body + grain, 0, 1)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    Image.fromarray((out * 255).astype(np.uint8), 'RGB').save(out_path, 'JPEG', quality=94, subsampling=0)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--all', action='store_true')
    args = ap.parse_args()
    t0 = time.time()
    for i, rid in enumerate(CONVERT_IDS):
        convert_one(os.path.join(SRC_DIR, rid + '.jpg'),
                    os.path.join(OUT_DIR, rid + '.jpg'), 800 + i * 7)
    cw, ch = 156, 222
    sheet = Image.new('RGB', (8 * cw, 6 * ch + 20), (28, 32, 38))
    dr = ImageDraw.Draw(sheet)
    for i, rid in enumerate(CONVERT_IDS):
        r, c = divmod(i, 8)
        im = Image.open(os.path.join(OUT_DIR, rid + '.jpg')).resize((148, 197), Image.LANCZOS)
        x = c * cw + 4; y = r * ch + 20
        sheet.paste(im, (x, y))
        dr.text((x + 2, y - 16), rid, fill=(230, 230, 230))
    out_s = os.path.join(ROOT, '_dev', '视听审计', 'oil_all48_sheet.jpg')
    sheet.save(out_s, 'JPEG', quality=90)
    print('48 whole-image oil portraits rendered in %.1fs -> %s' % (time.time() - t0, OUT_DIR))
