# -*- coding: utf-8 -*-
"""
0.93.49 场景图 Real-ESRGAN 神经超分管线（realesr-general-x4v3 / SRVGGNetCompact）
- 源：git 历史 f84ab3d~1 的原始 640×360 图（避免在已插值 1280×720 上二次放大）
- 模型：RealESRGAN general x4v3 ONNX（动态输入宽高，640×360 整幅单次推理直出 2560×1440，零切片接缝）
- 推理：onnxruntime-directml（RTX 4070 GPU，失败自动回退 CPU）；逐张原地内存复用 + gc
- 收敛：Lanczos 超采样降回 1920×1080 Full HD（4:3 超采样抗锯齿）+ 轻度锐化，JPEG quality=92 subsampling=0
- 用法：--sample 出小样对比图（不写 assets）；--all 全量 102 张并写回 assets/scenes/ 与清单 JSON
"""
import os, sys, io, json, time, gc, hashlib, tempfile, subprocess
import numpy as np
import onnxruntime as ort
import cv2
from PIL import Image, ImageDraw, ImageFilter

MODEL_PATH = os.path.join(tempfile.gettempdir(), "hx_sr_models", "realesr-general-x4v3.onnx")
EXPECTED_SHA = "bf44aff5d58baa77945f3c090e790e4847d45ee84e28a391b90966e7e48a5b0a"
BASE_COMMIT = "f84ab3d~1"
LAST_SR_COMMIT = "f84ab3d"
OUT_W, OUT_H = 1920, 1080


def sha256_of(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while True:
            b = f.read(1024 * 1024)
            if not b:
                break
            h.update(b)
    return h.hexdigest()


def list_targets():
    out = subprocess.check_output(
        ["git", "diff", "--name-only", LAST_SR_COMMIT + "~1", LAST_SR_COMMIT, "--", "assets/scenes"],
        text=True, encoding="utf-8"
    )
    return sorted([x.strip() for x in out.splitlines() if x.strip().endswith(".jpg")])


def git_orig_bytes(rel):
    return subprocess.check_output(["git", "show", BASE_COMMIT + ":" + rel])


def make_session():
    so = ort.SessionOptions()
    so.log_severity_level = 3
    so.intra_op_num_threads = 8
    sess = ort.InferenceSession(MODEL_PATH, sess_options=so, providers=["DmlExecutionProvider", "CPUExecutionProvider"])
    print("providers:", sess.get_providers(), flush=True)
    return sess


def sr_image(sess, pil_img):
    orig = np.asarray(pil_img.convert("RGB"), dtype=np.uint8)  # 360×640×3
    H, W = orig.shape[:2]
    # 补齐到 4 的倍数（SRVGG pixel-unshuffle 因子 4），本例 360/640 已满足
    Hp, Wp = (H + 3) // 4 * 4, (W + 3) // 4 * 4
    if (Hp, Wp) != (H, W):
        x = np.zeros((Hp, Wp, 3), dtype=np.float32)
        x[:H, :W] = orig
    else:
        x = orig.astype(np.float32)
    x *= (1.0 / 255.0)
    x = np.ascontiguousarray(x.transpose(2, 0, 1)[None], dtype=np.float32)  # (1,3,Hp,Wp)
    out = sess.run(None, {sess.get_inputs()[0].name: x})[0][0]  # (3,4Hp,4Wp) float32
    del x
    np.clip(out, 0.0, 1.0, out=out)
    out *= 255.0
    u8 = out.astype(np.uint8)  # (3, 4H, 4W)
    del out
    rgb = np.transpose(u8, (1, 2, 0))[:H * 4, :W * 4, :]
    del u8
    full = Image.fromarray(rgb, "RGB")
    del rgb
    out_im = full.resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)
    out_im = out_im.filter(ImageFilter.UnsharpMask(radius=1.0, percent=24, threshold=3))
    return out_im, full


def metrics_of(img):
    g = cv2.cvtColor(np.asarray(img.convert("RGB")), cv2.COLOR_RGB2GRAY)
    lap = float(cv2.Laplacian(g, cv2.CV_64F).var())
    gx = cv2.Sobel(g, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(g, cv2.CV_32F, 0, 1, ksize=3)
    grad = float(np.mean(np.sqrt(gx * gx + gy * gy)))
    return {"lapVar": round(lap, 2), "gradMag": round(grad, 3)}


_FACE = None


def face_check(img, visible_top=0.144, visible_bot=0.591):
    global _FACE
    if _FACE is None:
        _FACE = cv2.CascadeClassifier(os.path.join(cv2.data.haarcascades, "haarcascade_frontalface_default.xml"))
    g = cv2.cvtColor(np.asarray(img.convert("RGB")), cv2.COLOR_RGB2GRAY)
    msz = max(16, int(round(28 * img.size[0] / 1280.0)))
    faces = _FACE.detectMultiScale(g, scaleFactor=1.1, minNeighbors=4, minSize=(msz, msz))
    H = img.size[1]
    total = len(faces)
    ok = 0
    for (x, y, w, h) in faces:
        top = y / H
        bot = (y + h) / H
        if top >= visible_top - 0.01 and bot <= visible_bot + 0.04:
            ok += 1
    return {"faces": int(total), "facesSafe": int(ok)}


def main():
    t_start = time.time()
    sha = sha256_of(MODEL_PATH)
    assert sha == EXPECTED_SHA, "model sha mismatch: " + sha
    targets = list_targets()
    assert len(targets) == 102, "expected 102 scene files, got %d" % len(targets)
    sess = make_session()

    if "--sample" in sys.argv:
        wanted = ["ev-signing.jpg", "agri-park.jpg", "archive-room.jpg", "city-night.jpg"]
        pick = [p for p in targets if os.path.basename(p) in wanted]
        for p in targets:
            if len(pick) >= 4:
                break
            if p not in pick:
                pick.append(p)
        rows = []
        info = []
        for p in pick:
            orig = Image.open(io.BytesIO(git_orig_bytes(p))).convert("RGB")
            lan = orig.resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)
            sr, _full = sr_image(sess, orig)
            m_lan, m_sr = metrics_of(lan), metrics_of(sr)
            fc = face_check(sr)
            gain = round((m_sr["lapVar"] / max(1.0, m_lan["lapVar"]) - 1) * 100, 1)
            info.append({"file": p, "lanczos": m_lan, "sr": m_sr, "gainPct": gain, "faces": fc})
            thumb_l = lan.resize((640, 360), Image.Resampling.LANCZOS)
            thumb_s = sr.resize((640, 360), Image.Resampling.LANCZOS)
            # 取包含纹理/建筑/人物边缘的 1:1 局部对比块
            crop_l = lan.crop((660, 210, 1320, 540))
            crop_s = sr.crop((660, 210, 1320, 540))
            canvas = Image.new("RGB", (1280, 360 + 220 + 36), (246, 242, 232))
            canvas.paste(thumb_l, (0, 36))
            canvas.paste(thumb_s, (640, 36))
            canvas.paste(crop_l, (0, 396))
            canvas.paste(crop_s, (640, 396))
            d = ImageDraw.Draw(canvas)
            d.text((10, 10), os.path.basename(p) + "  Lanczos", fill=(30, 40, 50))
            d.text((650, 10), "Real-ESRGAN general-x4v3 full-frame -> 1920x1080  detail gain=%+.1f%%" % gain, fill=(150, 35, 25))
            rows.append(canvas)
            del orig, lan, sr, _full
            gc.collect()
        sheet = Image.new("RGB", (1280, sum(r.size[1] for r in rows)), (255, 255, 255))
        yy = 0
        for r in rows:
            sheet.paste(r, (0, yy))
            yy += r.size[1]
        out_p = "_dev/视听审计/sr_sample_compare.jpg"
        with open(out_p, "wb") as f:
            sheet.save(f, quality=92)
        with open("_dev/视听审计/sr_sample_metrics.json", "w", encoding="utf-8") as f:
            json.dump({"modelSha256": sha, "sample": info}, f, ensure_ascii=False, indent=2)
        print("SAMPLE OK", out_p, "bytes=", os.path.getsize(out_p), "elapsed=%.1fs" % (time.time() - t_start))
        for it in info:
            print(os.path.basename(it["file"]), "lapGain=%.1f%%" % it["gainPct"], it["faces"])
        return

    if "--all" in sys.argv:
        bak_dir = os.path.join(tempfile.gettempdir(), "hx_sr_lanczos_backup")
        os.makedirs(bak_dir, exist_ok=True)
        report = []
        gains = []
        tot_faces, tot_safe = 0, 0
        for i, p in enumerate(targets):
            bak_p = os.path.join(bak_dir, os.path.basename(p))
            if not os.path.exists(bak_p):
                with open(p, "rb") as f:
                    open(bak_p, "wb").write(f.read())
            orig = Image.open(io.BytesIO(git_orig_bytes(p))).convert("RGB")
            lan = orig.resize((OUT_W, OUT_H), Image.Resampling.LANCZOS)
            sr, _full = sr_image(sess, orig)
            m_lan, m_sr = metrics_of(lan), metrics_of(sr)
            fc = face_check(sr)
            buf = io.BytesIO()
            sr.save(buf, format="JPEG", quality=92, subsampling=0)
            data = buf.getvalue()
            with open(p, "wb") as f:
                f.write(data)
                f.flush()
            # 立即验证落盘可读且尺寸正确
            with Image.open(p) as chk:
                assert chk.size == (OUT_W, OUT_H), "bad size on write: " + p
            del orig, lan, sr, _full
            gc.collect()
            gain = round((m_sr["lapVar"] / max(1.0, m_lan["lapVar"]) - 1) * 100, 1)
            gains.append(gain)
            tot_faces += fc["faces"]
            tot_safe += fc["facesSafe"]
            report.append({"path": p, "orig": "640x360(git " + BASE_COMMIT + ")", "out": "1920x1080", "bytes": len(data), "lanczosLapVar": m_lan["lapVar"], "srLapVar": m_sr["lapVar"], "lapVarGainPct": gain, "gradMagGainPct": round((m_sr["gradMag"] / max(0.1, m_lan["gradMag"]) - 1) * 100, 1), "faces": fc})
            if (i + 1) % 20 == 0 or i + 1 == len(targets):
                print("progress %d/%d elapsed=%.0fs avgGain=%.1f%%" % (i + 1, len(targets), time.time() - t_start, sum(gains) / len(gains)), flush=True)
        gains_s = sorted(gains)
        summary = {
            "model": "RealESRGAN general x4v3 (SRVGGNetCompact) ONNX full-frame 640x360->2560x1440 -> Lanczos 1920x1080",
            "modelSha256": sha,
            "license": "BSD-3-Clause (Real-ESRGAN upstream by Xintao Wang et al., Tencent ARC)",
            "modelDownloadUrl": "https://hf-mirror.com/JoPmt/Real_Esrgan_x2_Onnx_Tflite_Tfjs/resolve/main/ano_test/realesr-general-x4v3.onnx",
            "weightsInGit": False,
            "runtimeModelDependency": "none (offline baked JPG only)",
            "count": len(targets),
            "lapVarGainMeanPct": round(sum(gains) / len(gains), 1),
            "lapVarGainMedianPct": round(gains_s[len(gains) // 2], 1),
            "lapVarGainMinPct": round(min(gains), 1),
            "facesDetected": tot_faces,
            "facesInBannerSafeBand": tot_safe,
            "faceSafePct": round(tot_safe * 100.0 / max(1, tot_faces), 1),
            "elapsedSec": round(time.time() - t_start, 1),
            "items": report,
        }
        with open("_dev/视听审计/sr_scenes_manifest.json", "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)
        print("ALL OK", json.dumps({k: v for k, v in summary.items() if k != "items"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
