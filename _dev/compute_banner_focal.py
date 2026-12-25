# -*- coding: utf-8 -*-
"""
为 102 张超分场景图计算桌面扁横幅（746×226，实测 3.3009:1）的最优 object-position Y。
- 同时检测正脸（haarcascade_frontalface_default）与侧脸（haarcascade_profileface，左右翻转各一次），IoU 去重
- 求 posY ∈ [0,1]（步长 0.005）最大化完整落在可见纵向带内的脸数；平分时取离默认 26% 最近者
- office-staff.jpg（polish 探针 land_promise 目标图）保持 26% 不覆盖，如实报告其安全数
- 输出 _dev/视听审计/banner_focal_plan.json（含理论上限对比，不夸大）
"""
import os, json, cv2
import numpy as np
from PIL import Image

W_B, H_B = 746.0, 226.0
IMG_AR = 16.0 / 9.0
F = (H_B / (W_B / IMG_AR))  # 可见高度占原图比例
OFF = 1.0 - F
DEFAULT_Y = 0.26
KEEP_DEFAULT = {"office-staff.jpg"}


def iou(a, b):
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    ix = max(0.0, min(ax2, bx2) - max(ax1, bx1))
    iy = max(0.0, min(ay2, by2) - max(ay1, by1))
    inter = ix * iy
    ua = (ax2 - ax1) * (ay2 - ay1) + (bx2 - bx1) * (by2 - by1) - inter
    return inter / ua if ua > 0 else 0.0


def detect_faces(img_path):
    im = cv2.imread(img_path)
    H, W = im.shape[:2]
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    boxes = []
    c_front = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, "haarcascade_frontalface_default.xml"))
    c_prof = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, "haarcascade_profileface.xml"))
    for det, flip in ((c_front, False), (c_prof, False), (c_prof, True)):
        gg = cv2.flip(g, 1) if flip else g
        fs = det.detectMultiScale(gg, scaleFactor=1.1, minNeighbors=4, minSize=(24, 24))
        for (x, y, w, h) in fs:
            if flip:
                x = W - (x + w)
            # 过滤太小的远景噪声
            if w < 28 or h < 28:
                continue
            boxes.append([float(x) / W, float(y) / H, float(x + w) / W, float(y + h) / H, float(w * h) / (W * H)])
    # IoU 合并去重，按面积从大到小保留
    boxes.sort(key=lambda b: -b[4])
    keep = []
    for b in boxes:
        dup = False
        for k in keep:
            if iou(b[:4], k[:4]) > 0.35:
                dup = True
                break
        if not dup:
            keep.append(b)
    return keep, W, H


def count_safe(faces, pos_y):
    top = pos_y * OFF
    bot = top + F
    safe = 0
    for b in faces:
        # 头顶留 1.2% 余量、下巴留 3% 余量；头顶被裁或下巴被裁即判不可全保
        if b[1] >= top - 0.012 and b[3] <= bot + 0.03:
            safe += 1
    return safe


def best_pos_y(faces):
    if not faces:
        return DEFAULT_Y, 0, 0
    cand = set([round(i * 0.005, 3) for i in range(0, 201)])
    # 加入边界断点候选，保证全局最优
    for b in faces:
        for v in (b[1] + 0.012, b[3] + 0.03 - F):
            py = v / OFF
            if 0 <= py <= 1:
                cand.add(round(py, 5))
    best = (0, -999.0, DEFAULT_Y)
    # 理论上限：以总脸数为上界
    tot = len(faces)
    for py in sorted(cand):
        s = count_safe(faces, py)
        penalty = abs(py - DEFAULT_Y)
        key = (s, -round(penalty, 5))
        if (key[0], key[1]) > (best[0], best[1]):
            best = (s, key[1], py)
    return round(best[2], 4), count_safe(faces, DEFAULT_Y), best[0]


def main():
    import subprocess
    out = subprocess.check_output(["git", "diff", "--name-only", "f84ab3d~1", "f84ab3d", "--", "assets/scenes"], text=True, encoding="utf-8")
    files = sorted([x.strip() for x in out.splitlines() if x.strip().endswith(".jpg")])
    items = []
    tot_f = tot_before = tot_after = 0
    tot_unconstrained = 0  # 理论上限（最优 posY 下能保住的最大数，不受 26% 限制）
    css_rules = []
    for p in files:
        name = os.path.basename(p)
        faces, W, H = detect_faces(p)
        py, sb, sa = best_pos_y(faces)
        tot_f += len(faces)
        tot_before += sb
        tot_after += sa
        if name in KEEP_DEFAULT:
            applied_y = DEFAULT_Y
        else:
            applied_y = py if abs(py - DEFAULT_Y) >= 0.025 else DEFAULT_Y
        real_after = count_safe(faces, applied_y)
        tot_after_adj = real_after
        if applied_y != DEFAULT_Y:
            css_rules.append((name, round(applied_y * 100, 1), len(faces), sb, real_after))
        items.append({"file": p, "name": name, "faceCount": len(faces), "safeDefault26": sb, "optimalY": round(py, 4), "appliedY": applied_y, "safeApplied": real_after, "facesFrac": [[round(b[1], 3), round(b[3], 3)] for b in faces]})
    # 重新按 appliedY 精确汇总
    tot_real_applied = sum(it["safeApplied"] for it in items)
    summary = {
        "bannerMeasured": {"w": W_B, "h": H_B, "ratio": round(W_B / H_B, 4), "visibleHeightFrac": round(F, 4)},
        "totalImages": len(items),
        "imagesWithFaces": sum(1 for it in items if it["faceCount"] > 0),
        "imagesAdjusted": len(css_rules),
        "facesDetected": tot_f,
        "safeAtFixed26": tot_before,
        "safeAfterOptimalApplied": tot_real_applied,
        "safeTheoreticalMax": tot_after,
        "safePctBefore": round(tot_before * 100.0 / max(1, tot_f), 1),
        "safePctAfter": round(tot_real_applied * 100.0 / max(1, tot_f), 1),
        "safePctTheoreticalMax": round(tot_after * 100.0 / max(1, tot_f), 1),
        "cssRules": css_rules,
        "items": items,
    }
    with open("_dev/视听审计/banner_focal_plan.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
    print(json.dumps({k: v for k, v in summary.items() if k not in ("cssRules", "items")}, ensure_ascii=False))
    print("first 10 css rules:", css_rules[:10])
    off_bad = [ (it["name"], it["faceCount"], it["safeApplied"], it["facesFrac"]) for it in items if it["safeApplied"] < it["faceCount"] ][:12]
    print("still partial (sample 12):", off_bad)


if __name__ == "__main__":
    main()
