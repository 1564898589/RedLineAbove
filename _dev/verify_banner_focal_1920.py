# -*- coding: utf-8 -*-
"""在最终 1920×1080 超分场景图上复核 8 条精选 CSS 焦点规则的人脸安全数（尺度归一检测，输出准确 JSON）。"""
import os, json, cv2
import numpy as np

CURATED = {
    "elderly.jpg": 52.5, "ev-flood.jpg": 87.5, "ev-forum.jpg": 53.0, "gov-town.jpg": 53.0,
    "press-hall.jpg": 33.0, "service-hall.jpg": 71.0, "transit-hub.jpg": 47.5, "university.jpg": 49.0,
}
W_B, H_B = 746.0, 226.0
IMG_AR = 16.0 / 9.0
F = H_B / (W_B / IMG_AR)
OFF = 1.0 - F


def iou(a, b):
    ix = max(0.0, min(a[2], b[2]) - max(a[0], b[0]))
    iy = max(0.0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = ix * iy
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / ua if ua > 0 else 0.0


def detect(img_path):
    im = cv2.imread(img_path)
    H, W = im.shape[:2]
    assert (W, H) == (1920, 1080), "unexpected size %r on %s" % ((W, H), img_path)
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    min_det = max(16, int(round(24 * W / 1280.0)))
    min_keep = max(16, int(round(28 * W / 1280.0)))
    c_front = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, "haarcascade_frontalface_default.xml"))
    c_prof = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, "haarcascade_profileface.xml"))
    boxes = []
    for det, flip in ((c_front, False), (c_prof, False), (c_prof, True)):
        gg = cv2.flip(g, 1) if flip else g
        fs = det.detectMultiScale(gg, scaleFactor=1.1, minNeighbors=4, minSize=(min_det, min_det))
        for (x, y, w, h) in fs:
            if flip:
                x = W - (x + w)
            if w < min_keep or h < min_keep:
                continue
            boxes.append([float(x) / W, float(y) / H, float(x + w) / W, float(y + h) / H, float(w * h) / (W * H), float(w) / W * W_B])
    boxes.sort(key=lambda b: -b[4])
    keep = []
    for b in boxes:
        if not any(iou(b[:4], k[:4]) > 0.35 for k in keep):
            keep.append(b)
    return keep


def count_safe(faces, pos_y, min_w_css=0.0):
    top = pos_y * OFF
    bot = top + F
    s = 0
    for b in faces:
        if b[5] < min_w_css:
            continue
        if b[1] >= top - 0.012 and b[3] <= bot + 0.03:
            s += 1
    return s


def main():
    import subprocess
    files = sorted([x.strip() for x in subprocess.check_output(
        ["git", "diff", "--name-only", "f84ab3d~1", "f84ab3d", "--", "assets/scenes"],
        text=True, encoding="utf-8").splitlines() if x.strip().endswith(".jpg")])
    items = []
    tot_f = tot_b = tot_a = tot_big = tot_big_b = tot_big_a = 0
    for p in files:
        name = os.path.basename(p)
        fs = detect(p)
        y_pct = CURATED.get(name, 26.0)
        py = y_pct / 100.0
        sb = count_safe(fs, 0.26)
        sa = count_safe(fs, py)
        bb = count_safe(fs, 0.26, 40.0)
        ba = count_safe(fs, py, 40.0)
        assert sa >= sb, "rule regressed safety on %s: %d -> %d" % (name, sb, sa)
        tot_f += len(fs); tot_b += sb; tot_a += sa
        tot_big += sum(1 for b in fs if b[5] >= 40.0); tot_big_b += bb; tot_big_a += ba
        items.append({"file": p, "faces": len(fs), "facesGe40px": sum(1 for b in fs if b[5] >= 40.0),
                      "safeAt26": sb, "safeApplied": sa, "safeBigAt26": bb, "safeBigApplied": ba, "appliedY": y_pct})
    curated_items = [it for it in items if os.path.basename(it["file"]) in CURATED]
    out = {
        "baseResolution": "1920x1080",
        "curatedRules": CURATED,
        "mediaQuery": "@media (min-width:761px)",
        "officeStaffKeptAt26": True,
        "totalImages": len(items),
        "allFaces": {"count": tot_f, "safeAt26": tot_b, "safeAfter": tot_a, "pctAt26": round(tot_b * 100.0 / max(1, tot_f), 1), "pctAfter": round(tot_a * 100.0 / max(1, tot_f), 1)},
        "principalFacesGe40px": {"count": tot_big, "safeAt26": tot_big_b, "safeAfter": tot_big_a, "pctAt26": round(tot_big_b * 100.0 / max(1, tot_big), 1), "pctAfter": round(tot_big_a * 100.0 / max(1, tot_big), 1)},
        "curated8Summary": {
            "faces": sum(it["faces"] for it in curated_items),
            "safeAt26": sum(it["safeAt26"] for it in curated_items),
            "safeAfter": sum(it["safeApplied"] for it in curated_items),
        },
        "items": items,
    }
    with open("_dev/视听审计/banner_focal_curated.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print("FOCAL 1920 OK", json.dumps({k: v for k, v in out.items() if k != "items"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
