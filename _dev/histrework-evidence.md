# 0.93.1 六十年国史返工自测（2026-12-22）

独立验收状态为「待独立验收」。前版 ia-hist / ia-ux 的不通过记录继续保留。

- 8780 CDP，`index.html`，专项 `probe-histrework` 29/29。达到既定的存档、字段、UI 与渲染断言，脚本异常 0。
- 同版 `probe-histworld` 23/23。运行时从临时副本移除截图调用，断言原样保留，避免覆盖并行工作区截图。运行日志在 `_dev/_last.log`。
- 地区页证据 [桌面](histrework-desktop.png) · [390 像素](histrework-390.png)。390 像素断言通过。
- 专项复跑用 `HX_HIST_SCREENSHOTS=1`，由 `node _dev/cdp.mjs _dev/probe-histrework.mjs` 访问 8780。
- 开发期按要求只跑专项与基础回归。多种子、长局、压力和完整验收留待后续复验。
- 输入、缓存输入、输出、实际费用未取得。

```text
METRIC B1 · {"cpi":100,"realIncome":88017300,"nominal":88017300,"ledRes":88017300,"gdpWan":125739000}
METRIC C1 · {"bad":[],"badN":0,"natLed":72095,"natSum":72095,"rev":861987694}
METRIC A1 · {"fail":"","slot":3026007,"total":3026027,"z":326120,"q":1,"rev":2,"hasYears":false,"yrs":156123,"provs":1243626,"ents":360259}
METRIC A3 · {"fail":"","total":3581207,"histsimZ":329965,"last":2000,"n":61}
METRIC A5 · {"fail":"","total":4489367,"last":2004,"n":65}
METRIC D1 · {"uniqExp":7,"uniqDep":7,"uniqBud":7,"uniqIdx":7,"mcapNow":32291080}
SUMMARY probe-histrework 29/29
SUMMARY probe-histworld 23/23
```
