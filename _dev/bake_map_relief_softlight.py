# -*- coding: utf-8 -*-
"""
0.93.49 地图双向柔光浮雕层（assets/map/relief_softlight.jpg）可复现烘焙脚本：
- 数据源：index.html 内 GEO_BASE.hill.png（480×517 既有画师山体晕渲），4 倍双三次放大至 1920×2068（与地图 viewBox 同比例）
- 高度代理：平滑亮度场 Z（山脊亮、沟谷暗，与原晕渲明暗一致）；中心差分法线 + 西北主光(315°)/东北柔补光漫反射 + 局部山脊/谷地起伏
- 平地门控 MASK：低坡度且无局部起伏处 MASK→0，soft-light 源灰度严格收敛为 128（CSS soft-light 公式在 s=0.5 时数学恒等）
- 非线性映射 s = clip(0.5 + delta, 0.24, 0.76)：s>0.5 提亮受光坡与山脊，s<0.5 压暗背光坡与沟谷
- JPEG quality=96 subsampling=0 落盘后回读校验：平地像素 |gray-128|<=1 的占比与山脊/谷地均值写入统计 JSON
"""
import io, json, base64, hashlib
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT_W, OUT_H = 1920, 2068
OUT_PATH = "assets/map/relief_softlight.jpg"
STAT_PATH = "_dev/视听审计/relief_softlight_stats.json"


def main():
    s = io.open("index.html", "r", encoding="utf-8", newline="").read()
    idx = s.index("var GEO_BASE=") + len("var GEO_BASE=")
    d, _ = json.JSONDecoder().raw_decode(s, idx)
    raw_png = base64.b64decode(d["hill"]["png"].split(",", 1)[1])
    im = Image.open(io.BytesIO(raw_png)).convert("RGB")
    assert im.size == (480, 517), "unexpected hill base size: %r" % (im.size,)

    src = np.asarray(im, dtype=np.float32)
    lum = 0.299 * src[..., 0] + 0.587 * src[..., 1] + 0.114 * src[..., 2]
    Z0 = gaussian_filter(lum, 1.3)
    Z2 = np.array(Image.fromarray(Z0.astype(np.float32), mode="F").resize((OUT_W, OUT_H), Image.Resampling.BICUBIC), dtype=np.float32)

    gy, gx = np.gradient(gaussian_filter(Z2, 1.5))
    gmag = np.sqrt(gx * gx + gy * gy)
    p92 = float(np.percentile(gmag[gmag > 1e-3], 92)) if np.any(gmag > 1e-3) else 1.0
    gain = 0.38 / max(p92, 1e-3)
    sx, sy = gx * gain, gy * gain
    nx, ny, nz = -sx, -sy, np.ones_like(sx)
    nn = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / nn, ny / nn, nz / nn

    def light_from(lx, ly, lz):
        # 相对平地辐照度比：(n·l_hat)/(nz_flat·l_hat) = (nx*lx+ny*ly+nz*lz)/lz，平地 nz=1 时精确=1.0
        return np.maximum(0.0, (nx * lx + ny * ly + nz * lz) / lz)

    # 西北主光 + 东北柔补光；无坡度处 diff 精确=1.0
    diff = 0.86 * light_from(-0.66, -0.66, 0.56) + 0.14 * light_from(0.58, -0.40, 0.72)
    flat_diff = 1.0
    Zloc = Z2 - gaussian_filter(Z2, 34.0)
    zloc_s = Zloc / (float(np.percentile(np.abs(Zloc), 95)) + 1e-4)
    bg_l = gaussian_filter(Z2, 20.0)
    orig_dark = np.clip((bg_l - Z2) / (float(np.percentile(np.abs(bg_l - Z2), 95)) + 1e-4), 0.0, 1.0)

    slope_act = np.clip(np.sqrt(sx * sx + sy * sy) / 0.26, 0.0, 1.0)
    relief_act = np.clip(np.abs(zloc_s) * 0.85, 0.0, 1.0)
    MASK = np.clip(np.maximum(slope_act, relief_act) * 1.12, 0.0, 1.0)
    MASK = gaussian_filter(MASK, 2.2)
    MASK[MASK < 0.035] = 0.0

    slope_term = np.clip((diff - float(flat_diff)) * 2.4, -0.55, 0.55)
    ridge_term = np.clip(zloc_s, -1.1, 1.1) * 0.16
    valley_term = orig_dark * (-0.10)
    delta = (slope_term + ridge_term + valley_term) * MASK
    sv = np.clip(0.5 + delta, 0.24, 0.76)
    sv[MASK == 0.0] = 0.5  # 平地精确中性灰 0.5

    gray = np.clip(np.round(sv * 255.0), 0, 255).astype(np.uint8)
    rgb = np.stack([gray, gray, gray], axis=-1)
    out_im = Image.fromarray(rgb, "RGB")
    out_im.save(OUT_PATH, format="JPEG", quality=96, subsampling=0)

    back = np.asarray(Image.open(OUT_PATH).convert("L"), dtype=np.int32)
    flat = MASK < 0.01
    flat_id = float(np.mean(np.abs(back[flat] - 128) <= 1)) * 100.0
    ridge = sv > 0.53
    valley = sv < 0.47
    stats = {
        "srcHillSize": [480, 517],
        "outSize": [OUT_W, OUT_H],
        "bytes": len(open(OUT_PATH, "rb").read()),
        "sha256": hashlib.sha256(open(OUT_PATH, "rb").read()).hexdigest(),
        "flatNeutralWithin1Pct": round(flat_id, 2),
        "ridgeCount": int(np.sum(ridge)),
        "valleyCount": int(np.sum(valley)),
        "ridgeMeanGray": round(float(back[ridge].mean()), 2) if ridge.any() else 128.0,
        "valleyMeanGray": round(float(back[valley].mean()), 2) if valley.any() else 128.0,
        "sMin": round(float(sv.min()), 4),
        "sMax": round(float(sv.max()), 4),
    }
    with open(STAT_PATH, "w", encoding="utf-8") as f:
        json.dump(stats, f, ensure_ascii=False, indent=2)
    assert stats["flatNeutralWithin1Pct"] >= 98.0, "flat neutral identity too low: %r" % stats
    assert stats["ridgeMeanGray"] > 130.0 and stats["valleyMeanGray"] < 126.0, "ridge/valley polarity inverted: %r" % stats
    print("RELIEF SL OK", json.dumps(stats, ensure_ascii=False))


if __name__ == "__main__":
    main()
