#!/usr/bin/env node
// Minimal CDP driver using the Node 22+ built-in WebSocket (no npm deps).
// Usage: node _dev/cdp.mjs <script.mjs>
// The script module must export default async function(page) { ... }.
import { spawn } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const CHROME = process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9333 + Math.floor(Math.random() * 400);
const userDir = join(tmpdir(), "hxzs-cdp-" + Date.now());
const target = process.argv[2];
if (!target) { console.error("need script path"); process.exit(2); }

const chrome = spawn(CHROME, [
  "--headless=new",
  "--remote-debugging-port=" + PORT,
  "--user-data-dir=" + userDir,
  "--no-first-run", "--no-default-browser-check",
  "--window-size=1600,1000",
  "about:blank",
], { stdio: "ignore" });

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function getWsUrl() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await r.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch (e) { /* not up yet */ }
    await sleep(120);
  }
  throw new Error("chrome did not start");
}

let idc = 0;
const pending = new Map();
const listeners = new Map();
let ws;

function send(method, params = {}, sessionId) {
  const id = ++idc;
  return new Promise((res, rej) => {
    pending.set(id, { res, rej });
    ws.send(JSON.stringify({ id, method, params, sessionId }));
  });
}

function makePage(sessionId) {
  const page = {
    sessionId,
    send: (m, p) => send(m, p, sessionId),
    async goto(url) {
      await send("Page.navigate", { url }, sessionId);
      await page.waitFor(() => true, 50);
      await page.eval(`new Promise(r=>{if(document.readyState==='complete')r();else addEventListener('load',()=>r())})`);
    },
    async eval(expr) {
      const r = await send("Runtime.evaluate", {
        expression: `(async()=>{ return (${expr}); })()`,
        awaitPromise: true, returnByValue: true, userGesture: true,
      }, sessionId);
      if (r.exceptionDetails) {
        const d = r.exceptionDetails;
        throw new Error("eval failed: " + (d.exception && d.exception.description || d.text));
      }
      return r.result.value;
    },
    async waitFor(expr, timeout = 8000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) {
        const v = await page.eval(`!!(${expr})`).catch(() => false);
        if (v) return true;
        await sleep(60);
      }
      return false;
    },
    async shot(path) {
      const r = await send("Page.captureScreenshot", { format: "png" }, sessionId);
      writeFileSync(path, Buffer.from(r.data, "base64"));
      return path;
    },
    onEvent(name, fn) {
      if (!listeners.has(name)) listeners.set(name, []);
      listeners.get(name).push(fn);
    },
  };
  return page;
}

try {
  const url = await getWsUrl();
  ws = new WebSocket(url);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p.rej(new Error(msg.error.message + " " + JSON.stringify(msg.error)));
      else p.res(msg.result);
      return;
    }
    const key = msg.method;
    if (key && listeners.has(key)) listeners.get(key).forEach(fn => fn(msg.params, msg.sessionId));
  };
  const { targetInfos } = await send("Target.getTargets");
  const t = targetInfos.find(x => x.type === "page");
  const { sessionId } = await send("Target.attachToTarget", { targetId: t.targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Runtime.enable", {}, sessionId);
  const page = makePage(sessionId);
  const errors = [];
  const dialogs = [];
  /* 原生弹窗在 headless 里不会自己消失：游戏一调 confirm()/alert()，渲染进程就地阻塞、
     CPU 归零，探针看着像"卡死"，其实是在等一个永远不会来点确定的人。
     统一自动接受并记一笔；要拒绝的探针在自己页面里覆写 window.confirm。 */
  page.onEvent("Page.javascriptDialogOpening", (p) => {
    dialogs.push({ type: p.type, message: p.message });
    send("Page.handleJavaScriptDialog", { accept: true }, sessionId).catch(() => {});
  });
  page.dialogs = dialogs;
  page.onEvent("Runtime.exceptionThrown", (p) => {
    errors.push((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text);
  });
  page.onEvent("Runtime.consoleAPICalled", (p) => {
    if (p.type === "error") errors.push(p.args.map(a => a.value || a.description || "").join(" "));
  });
  page.errors = errors;
  const mod = await import(pathToFileURL(resolve(target)).href);
  await mod.default(page);
} catch (e) {
  console.error("DRIVER ERROR:", e.message);
  process.exitCode = 1;
} finally {
  chrome.kill();
  await sleep(200);
  try { rmSync(userDir, { recursive: true, force: true }); } catch (e) {}
}
