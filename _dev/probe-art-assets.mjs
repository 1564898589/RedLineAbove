// 美术资产包验收：A2 省域类型 26 张 / A3 V9 事件现场 14 张 / A4 回忆录旧照 9 张
// 用法：先起静态服（默认 8770，可用 HX_BASE 覆盖），node _dev/cdp.mjs _dev/probe-art-assets.mjs
import fs from "node:fs";
import path from "node:path";
const BASE = process.env.HX_BASE || "http://127.0.0.1:8770/index.html";

export default async function (page) {
  const out = [];
  const ok = (name, cond, extra) => {
    out.push((cond ? "OK   " : "FAIL ") + name + (extra !== undefined ? " · " + JSON.stringify(extra) : ""));
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  await page.goto(BASE);
  await page.eval("localStorage.clear()");
  await page.goto(BASE);
  await page.waitFor("document.querySelector('.start')");

  const st = await page.eval("HX.assets.selfTest()");
  ok("registry selfTest", st.ok, st);

  // source:"svg" 的首都矢量图（包 4，0.21.0）不落文件，不参与文件核对
  const lib = await page.eval("HX.assets.LIB.filter(function(x){return x.source!=='svg';}).map(function(x){return x.id;})");
  const dir = path.resolve("assets/scenes");
  // story-*.jpg 为外部交付的 8 类事件剧情插画，由 HX.extArt 自动探测接入，不进 HX_SCENE_LIB 注册表
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".jpg") && !/^story-/.test(f)).map((f) => f.replace(/\.jpg$/, "")) : [];
  const missing = lib.filter((id) => files.indexOf(id) < 0);
  const extra = files.filter((id) => lib.indexOf(id) < 0);
  ok("scene files match registry", missing.length === 0 && extra.length === 0, { missing, extra });

  const traits = ["metro", "coastalmfg", "porttrade", "logi", "tech", "heavy", "energy", "agri", "eco", "tourism", "outflow", "rich", "transfer"];
  const themeKeys = ["office", "meeting", "field", "village", "factory", "disaster", "home", "night", "funeral", "reunion", "memory", "policy", "town", "street"];
  const newIds = [];
  traits.forEach((t) => { newIds.push("prov-" + t + "-a", "prov-" + t + "-b"); });
  themeKeys.forEach((t) => newIds.push("v9-ev-" + t));
  for (let i = 1; i <= 9; i++) newIds.push("mem-ch" + i);
  const notInLib = newIds.filter((id) => lib.indexOf(id) < 0);
  ok("26+14+9=49 new ids registered", newIds.length === 49 && notInLib.length === 0, { n: newIds.length, notInLib });

  const dims = await page.eval(`(function(){
    var ids = ${JSON.stringify(newIds)};
    var bad = ids.filter(function (id) { var x = HX.assets.byId(id); return !x || x.w !== 1280 || x.h !== 720; });
    return { bad: bad, n: ids.length };
  })()`);
  ok("49 new entries registered 1280x720", dims.bad.length === 0, dims);

  const map = await page.eval("HX.assets.V9_SCENE");
  const mapBad = themeKeys.filter((t) => map[t] !== "v9-ev-" + t);
  ok("V9_SCENE covers 14 themes", mapBad.length === 0, { mapBad });

  const sb = await page.eval(`(function(){
    var h = HX.assets.storyBanner({ _v9: { theme: "night", cat: "深夜" } });
    var fb = HX.assets.storyScene({ _v9: { theme: "nope" } });
    return { night: /assets\\/scenes\\/v9-ev-night\\.jpg/.test(h), fb: fb };
  })()`);
  ok("storyBanner theme→photo", sb.night && sb.fb === "ev-policy", sb);

  const mm = await page.eval(`(function(){
    var okn = 0, bad = [];
    for (var i = 1; i <= 9; i++) {
      var h = HX.assets.memoirImg(i);
      if (h.indexOf("assets/scenes/mem-ch" + i + ".jpg") >= 0) okn++; else bad.push(i);
    }
    return { okn: okn, bad: bad, non: HX.assets.memoirImg(99) };
  })()`);
  ok("memoirImg 1..9", mm.okn === 9 && mm.non === "", mm);

  /* 真实加载：把 49 张新图全部塞进 DOM 等 onload */
  const load = await page.eval(`(function(){
    var ids = ${JSON.stringify(newIds)};
    return new Promise(function (res) {
      var box = document.createElement("div");
      box.style.cssText = "position:absolute;left:-9999px;top:0;width:10px;height:10px;overflow:hidden";
      document.body.appendChild(box);
      var left = ids.length, bad = [];
      ids.forEach(function (id) {
        var im = document.createElement("img");
        im.onload = function () { if (!(im.naturalWidth > 0)) bad.push(id); if (--left === 0) res({ n: ids.length, bad: bad }); };
        im.onerror = function () { bad.push(id); if (--left === 0) res({ n: ids.length, bad: bad }); };
        im.src = "assets/scenes/" + id + ".jpg";
        box.appendChild(im);
      });
      setTimeout(function () { res({ n: ids.length, bad: bad, timeout: true }); }, 15000);
    });
  })()`);
  ok("49 new images load over HTTP", load.bad.length === 0 && !load.timeout, load);

  ok("no console errors", page.errors.length === 0, page.errors.slice(0, 5));

  console.log(out.join("\n"));
  const fails = out.filter((x) => x.indexOf("FAIL") === 0).length;
  console.log("ARTASSETS", fails === 0 ? "ALL OK" : fails + " FAIL", "(" + out.length + ")");
  return fails === 0;
}
