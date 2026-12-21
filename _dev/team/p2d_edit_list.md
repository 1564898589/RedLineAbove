# P2d 家族数据层 · 逐行改动清单（审计智能体产出，执行以本文件为准）

> 基准：0.70.0 工作副本（含 0.70.0 未提交 P2c 与顺位册回执 UI）。行号会偏移，手改一律用**锚片段**定位。

## 0. 前置
- `git diff` 里 cohortEnsure 的两行 guard 已存在，勿重复加。
- `kinOf` 原有 `r` 流的调用次序（101903/101904/101906/101907/101913-16/101921-23/101932-33）**一处不能改**；新字段一律用独立骰子 `rk=rng(id+"|kinres|"+seed)`。

## A. 改动点

### A1 在 `function ensureKinStore(G)` 之前插入辅助块
```js
  /* ---------- P2d 家族数据层（0.71.0）----------
     子女从"一句话"长成"一个人"：出生年、门第、天资各记一格，年龄一律由
     出生年派生。家底另起一条骰子（id+"|kinres|"+seed）—— 老的那条 r 一个
     数都不许动，动了长局四十年的种子底账就全换了。 */
  function kinNowY(G) { return ((G && G.startYear) || 2000) + (((G && G.year) || 1) - 1); }
  function kinChief(n) {
    try {
      var t = String(n.title || ""), T = W_TITLES[n.tier] || {};
      return (T.chiefs || []).indexOf(t) >= 0 || /总书记|主席|总理|委员长|议长/.test(t);
    } catch (e) { return false; }
  }
  function kinRes(n) {
    var lv = fin(n.level, 0), edu = 0;
    try { var ix = (typeof EDU !== "undefined") ? EDU.indexOf(String(n.edu || "")) : -1; if (ix > 0) edu = Math.min(1, ix / 3); } catch (e) {}
    var v = 0.55 * Math.min(1, lv / 5) + (kinChief(n) ? 0.2 : 0) + 0.15 * edu + 0.10 * ((n.terms || []).length >= 3 ? 1 : 0);
    return Math.round(clamp(v, 0, 1) * 100) / 100;
  }
  function famRow(name) {
    for (var i = 0; i < COHORT_FAM.length; i++) if (COHORT_FAM[i].n === name) return COHORT_FAM[i];
    return COHORT_FAM[COHORT_FAM.length - 1];
  }
  function kinFamName(rk, n, res) {
    var lv = fin(n.level, 0), t = String(n.title || ""), pool;
    if (lv >= 3 || /书记|省长|市长|部长|总理|主席/.test(t)) pool = [COHORT_FAM[0], COHORT_FAM[1], COHORT_FAM[2]];
    else if (lv >= 2) pool = [COHORT_FAM[1], COHORT_FAM[2], COHORT_FAM[4], COHORT_FAM[5]];
    else if (lv <= 0) pool = [COHORT_FAM[3], COHORT_FAM[3], COHORT_FAM[2], COHORT_FAM[4]];
    else pool = [COHORT_FAM[0], COHORT_FAM[2], COHORT_FAM[3], COHORT_FAM[4], COHORT_FAM[5]];
    if (fin(res, 0) >= 0.7) pool = pool.concat([COHORT_FAM[0], COHORT_FAM[1]]);
    return pool[Math.floor(rk() * pool.length) % pool.length].n;
  }
  function kinAgeKids(k, now) {
    if (!k || !k.children || now < fin(k.y, now)) return;
    k.y = now;
    k.children.forEach(function (c) {
      var a = now - fin(c.bornY, now - fin(c.age, 0));
      if (a > fin(c.age, 0) && a <= 110) c.age = a;
    });
  }
  function kinUpgradeOne(k, pid, G) {
    if (!k || k.v === 2) return k;
    var now = kinNowY(G);
    k.v = 2;
    if (k.res == null) k.res = 0.6;
    if (k.y == null) k.y = now;
    var rk = rng(pid + "|kinres|" + ((G && G.seed) || 0));
    (k.children || []).forEach(function (c, ci) {
      if (c.nid == null) c.nid = pid + "|k" + ci;
      if (c.bornY == null) c.bornY = now - Math.max(0, +c.age || 0);
      if (c.fam == null) c.fam = kinFamName(rk, { level: fin(k.level, 2) }, fin(k.res, 0.6));
      if (c.pot == null) c.pot = Math.round(clamp(40 + famRow(c.fam).pot + fin(k.res, 0) * 22 + (rk() * 18 - 9), 5, 96));
    });
    return k;
  }
  function kinUpgradeAll(store, G) {
    Object.keys(store).forEach(function (pid) { try { kinUpgradeOne(store[pid], pid, G); } catch (e) {} });
  }
  function kinPrune(store) {
    var keys = Object.keys(store);
    if (keys.length <= 600) return;
    var byId = {}, npcs = (curG() && curG().world && curG().world.npcs) || [];
    npcs.forEach(function (n) { if (n && n.id) byId[n.id] = n; });
    var w = {};
    keys.forEach(function (pid) {
      var n = byId[pid] || {};
      w[pid] = fin(n.level, 0) * 3 + (n.close ? 2 : 0) + Math.min(4, (n.terms || []).length) + fin(store[pid].res, 0);
    });
    keys.sort(function (a, b) { return (w[b] || 0) - (w[a] || 0); });
    keys.slice(520).forEach(function (pid) { delete store[pid]; });
  }
```

### A2 `kinOf` 早返回改惰性升级
`if (store[id]) return store[id];` →
```js
    var had = store[id];
    if (had) { if (had.v !== 2) kinUpgradeOne(had, id, G); kinAgeKids(had, kinNowY(G)); return had; }
```

### A3 `var r=…; var surn=surnameOf(n);` 后加
```js
    var rk = rng(id + "|kinres|" + ((G && G.seed) || 0));   /* 家底一条新的骰子，r 流不动 */
    var now = kinNowY(G), res = kinRes(n);
    var base = { v: 2, res: res, y: now };
```

### A4 `kids.sort(…)` 与 `base.children = kids;` 之间
```js
      kids.forEach(function (c, ki) {
        c.nid = id + "|k" + ki;
        c.bornY = now - Math.max(0, +c.age || 0);
        c.fam = kinFamName(rk, n, res);
        c.pot = Math.round(clamp(40 + famRow(c.fam).pot + res * 22 + (rk() * 18 - 9), 5, 96));
        c.p = (typeof kinProvKey === "function") ? kinProvKey(n) : "";
      });
```

### A5 裁剪块整段替换
```js
    try {
      kinUpgradeAll(store, G);   /* 先升级存量，再裁剪 —— 顺序反了会砍掉带新字段的那几条 */
      store[id] = base;
      kinPrune(store);
    } catch (e) {}
```

### A6 `function traitText(n)` 之前插入
```js
  function kinDeath(n, G) {
    if (!n) return null;
    G = G || curG();
    var id = nid(n); if (!id) return null;
    var store = ensureKinStore(G); if (!store || !store[id]) return null;
    var k = kinUpgradeOne(store[id], id, G), now = kinNowY(G);
    if (!k.children || !k.children.length) return k;
    k.children.forEach(function (c) {
      if (!c.hist) c.hist = [];
      c.hist.unshift({ y: now, t: "父母过世" });
      if (c.hist.length > 4) c.hist.length = 4;
    });
    try { HX.story.pushChron("death", "旧事", n.name + "去世", n.name + "走了，膝下" + k.children.length + "个子女。", { who: id }); } catch (e) {}
    try {
      var s = HX.story.ensure(G); if (!s.obits) s.obits = [];
      s.obits.push({ y: now, id: id, name: n.name || "", lv: fin(n.level, 0) });
      if (s.obits.length > 60) s.obits.splice(0, s.obits.length - 60);
    } catch (e) {}
    try { hxAnnalsLine("echo", n.name + "去世，生前任" + (n.title || "干部")); } catch (e) {}
    return k;
  }
  function migrate(G) {
    G = G || curG(); var store = ensureKinStore(G); if (!store) return 0;
    var n = 0;
    Object.keys(store).forEach(function (pid) { if (store[pid] && store[pid].v !== 2) { kinUpgradeOne(store[pid], pid, G); n++; } });
    return n;
  }
```

### A7 `HX.dossier` 导出加 `kinDeath`/`migrate`，`v:2`

### A8 `cohortCareerPick` 读 `c.res`（闸 `res>0` 保证老样本逐位不变）
在 `var pot=fin(c.pot,50);` 后加 `var res=clamp(fin(c.res,0),0,1);`；权重表构建内加：
```js
    if(res>0){ if(o.k==="公务")w*=1+0.35*res; else if(o.k==="农业")w*=1-0.3*res; }
```

### A9 `cohortEdu(fam,pot,res)` 第三参
```js
  if(res!==undefined&&res!==null)pot+=Math.round(clamp(fin(res,0),0,1)*12);
```

### A10 `npcDie` 挂钩（try 包裹，out 为空表时也落账）
```js
  try{
    if(typeof HX!=="undefined"&&HX.dossier&&HX.dossier.kinDeath
      &&(fin(p.level,0)>=2||p.close||(p.terms||[]).length>=4))HX.dossier.kinDeath(p);
  }catch(eK){}
```

### A11 `cohortEnsure` 补 `famCadres=[]`、`famSeq=0`

### A12 `cohortCadreTake` 之后插入：`kinProvKey`、`famCadreTake`、`famRoute`、`famTickYear`、`famHire`
（完整代码见通知原文；`kinProvKey` 内空 for 占位勿抄。）
要点：子女出仕只落 `W.famCadres`（`{nid,y,p,name,fam,pot,res,edu,bg,home,src}`），**不** `makePerson`、**不** `push npcs`、**不** `++world.seq`、**不** 进 `W.cadres`；cap 160。

### A13 `fillWorldVacancies` 里插 fam 段（town 补位前）+ 循环首句 `if(famTookT[freeT[fi]])continue;`
`usedTf` 要把 `famCadres[].seat.title` 并进去防同职重人；用 continue 保 `fi` 编号；TIER_ORDER 那支不改。

### A14 `livingTickYear` 里 `cohortTick()` 之后：`try{if(typeof famTickYear==="function")famTickYear();}catch(eFam){}`
（不放 cohortTick 内，否则 probe-v14cohort 的 ISO/`years===2` 会飘。）

### A15 `migrateSaveData` 末尾：`if(HX.dossier&&HX.dossier.migrate)try{HX.dossier.migrate(G);}catch(e){}`

## B. 关键裁决
- 子女 `fam` 存 **COHORT_FAM 的 `n` 全名**（40687/40673/40670 全名匹配）。
- 子女 **绝不进 `W.cadres`**（字段名 id/sex/trait 与 nid/gender 冲突，且 shift 顺序敏感）。
- `cohortHire` 不能复用给子女（造 NPC + 吃 world.seq 会改世界编号流）。
- `seatHolder` 只扫 npcs → fam 段自己把 seat.title 并入 usedTf。
- `W.famCadres` 在 `world` 里 ⇒ checkSaveShape 不看，老档由 migrate 补。

## C. 探针影响
- v14cohort 全保（fam 走独立入口；SIZE 不破）。
- v14career 全保（`res>0` 闸 + 新局 famCadres 空 ⇒ 段跳过、rf 不抽）。
- v9dossier（惰性升级仍确定）、v14audit、npclife、migrate、perf 均保。
- **longrun 风险最高**：只要长跑中有人物卡打开（kinOf 造家）→ 22 年后 famCadres 出仕 → 补位序列变 → 重定种子。跑前 `grep` 确认 longrun 不调 `kinOf/dossierHtml`；会调就按规则双口径重跑。
- 新增断言建议：①高层 `kinOf().children[0]` 有 `nid/bornY/fam/pot` 且 `absYear()-bornY===age`；②老档 `{v:1}` 读档后 `v===2` 且 `name/age` 原样。

## D. 存档体积
子女人均 +73 字符、520 条 kin 人均 1.5 子女 ≈ +57K；res/y ≈ +10K；famCadres 常见 3K、最坏 30K。合计 **+65K～95K**（整档 2.5–4M 的 +2%～4%），无无界增长；`all<4MB`、`coh<150K`、`share<=15%` 余量充分。