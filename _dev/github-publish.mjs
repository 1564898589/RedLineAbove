#!/usr/bin/env node
// 一键发布到 GitHub（RedLineAbove）：创建仓库、推送 main 与 v1.0.0、开启 GitHub Pages、创建 Release。
// 需要环境变量 GITHUB_TOKEN（Fine-grained PAT：Administration/Contents/Pages 读写，或 classic repo + workflow 权限）。
// 用法：
//   GITHUB_TOKEN=xxx node _dev/github-publish.mjs
//   GITHUB_TOKEN=xxx node _dev/github-publish.mjs --owner 1564898589 --private
// 说明：不会把 token 写入 git remote 或任何文件；不带 token 时只打印待执行步骤并退出。
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = "RedLineAbove";
const BRANCH = "rebuild-v2";
const TAG = "v1.0.0";
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (k, d = "") => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const privateRepo = has("--private");

function git(args, opts = {}) {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }).trim();
}
function detectOwner() {
  if (opt("--owner")) return opt("--owner");
  try {
    const url = git(["remote", "get-url", "origin"]);
    const m = /github\.com[:/]([^/]+)\//.exec(url);
    if (m) return m[1];
  } catch (e) {}
  return "";
}
async function api(method, url, body) {
  const r = await fetch("https://api.github.com" + url, {
    method,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "redline-release-script",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const txt = await r.text();
  let j = null;
  try { j = txt ? JSON.parse(txt) : null; } catch (e) {}
  return { ok: r.ok, status: r.status, json: j, text: txt.slice(0, 300) };
}
function releaseBody() {
  try {
    const cl = fs.readFileSync(path.join(ROOT, "CHANGELOG.md"), "utf8").replace(/\r\n/g, "\n");
    const m = /## \[1\.0\.0\][^\n]*\n([\s\S]*?)(?=\n\[1\.0\.0\]:|$)/.exec(cl);
    if (m) return m[1].trim();
  } catch (e) {}
  return "《红线之上》1.0.0 正式发布。";
}

if (!token) {
  console.error("缺少 GITHUB_TOKEN：本机当前没有可用的 GitHub 写凭据，无法自动创建仓库或推送。");
  console.error("请设置带 repo 权限的 GitHub Personal Access Token 后重试，例如（Git Bash）：");
  console.error("  GITHUB_TOKEN=ghp_xxx node _dev/github-publish.mjs --owner <你的GitHub账号>");
  console.error("脚本会：创建 RedLineAbove 仓库 → 推送 " + BRANCH + " 到 main 与 " + TAG + " → 开启 Pages（main / root）→ 创建 Release。");
  process.exit(2);
}
const owner = detectOwner();
if (!owner) { console.error("无法确定 GitHub 账号，请加 --owner <账号>"); process.exit(2); }

(async () => {
  console.log("1/5 检查或创建仓库 " + owner + "/" + REPO + " ...");
  let r = await api("GET", `/repos/${owner}/${REPO}`);
  if (!r.ok) {
    r = await api("POST", "/user/repos", {
      name: REPO,
      private: privateRepo,
      description: "《红线之上》——架空仕途生涯模拟游戏（纯前端单文件，正式版 1.0.0）",
      homepage: `https://${owner}.github.io/${REPO}/`,
      has_issues: true,
      has_wiki: false,
      auto_init: false
    });
    if (!r.ok) { console.error("创建仓库失败 " + r.status + " " + String(r.text).split(token).join("***")); process.exit(1); }
    console.log("   已创建仓库：" + r.json.html_url);
  } else {
    console.log("   仓库已存在：" + (r.json && r.json.html_url));
  }
  const remoteUrl = `https://github.com/${owner}/${REPO}.git`;
  const mask = (x) => String(x || "").split(token).join("***").slice(0, 300);
  console.log("2/5 推送分支 " + BRANCH + " → main ...");
  try {
    git(["push", "--no-verify", remoteUrl, `${BRANCH}:refs/heads/main`], { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    console.error("推送分支失败：" + mask(e.stderr || e.message)); process.exit(1);
  }
  console.log("3/5 推送标签 " + TAG + " ...");
  try {
    git(["push", remoteUrl, `refs/tags/${TAG}:refs/tags/${TAG}`], { stdio: ["ignore", "pipe", "pipe"] });
  } catch (e) {
    console.error("推送标签失败：" + mask(e.stderr || e.message)); process.exit(1);
  }
  console.log("4/5 开启 GitHub Pages（main / root）...");
  r = await api("POST", `/repos/${owner}/${REPO}/pages`, { source: { branch: "main", path: "/" } });
  if (!r.ok) {
    r = await api("PUT", `/repos/${owner}/${REPO}/pages`, { source: { branch: "main", path: "/" } });
  }
  if (!r.ok) console.warn("   Pages 配置返回 " + r.status + "（可在仓库 Settings → Pages 手动选择 main / root）：" + r.text);
  else console.log("   Pages 已开启：https://" + owner + ".github.io/" + REPO + "/");
  console.log("5/5 创建 Release " + TAG + " ...");
  r = await api("GET", `/repos/${owner}/${REPO}/releases/tags/${TAG}`);
  if (!r.ok) {
    r = await api("POST", `/repos/${owner}/${REPO}/releases`, {
      tag_name: TAG,
      target_commitish: "main",
      name: "《红线之上》1.0.0 正式发布",
      body: releaseBody(),
      draft: false,
      prerelease: false
    });
  }
  if (!r.ok) console.warn("   Release 创建返回 " + r.status + "：" + r.text);
  else console.log("   Release：" + (r.json && r.json.html_url));
  console.log("完成：https://github.com/" + owner + "/" + REPO + " ｜ Pages：https://" + owner + ".github.io/" + REPO + "/");
})().catch((e) => { console.error("失败：" + e.message); process.exit(1); });
