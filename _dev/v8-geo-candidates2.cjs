// 在一个国家几何里按经纬框挑出候选陆块，打印各岛面积/点数/外包框
const fs = require("fs");
const gj = JSON.parse(fs.readFileSync("_dev/geo_src/ne_50m_admin_0_countries.geojson", "utf8"));
const targets = [
  { iso: "IDN", name: "Sulawesi及周边", box: [118.5, -6.0, 126.0, 2.0] },
  { iso: "IDN", name: "Java及周边", box: [105.0, -9.0, 116.0, -5.5] },
  { iso: "JPN", name: "Hokkaido", box: [139.0, 41.0, 146.5, 45.8] },
  { iso: "JPN", name: "Kyushu", box: [128.0, 30.8, 132.5, 34.2] },
  { iso: "JPN", name: "Honshu", box: [130.5, 33.8, 142.2, 41.7] },
  { iso: "ISL", name: "Iceland", box: [-25, 62.8, -12.8, 67.0] },
  { iso: "IRL", name: "Ireland", box: [-11, 51, -5.5, 55.6] },
  { iso: "NZL", name: "NZ北岛", box: [172.5, -42, 179, -34] },
];
function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
for (const t of targets) {
  const f = gj.features.find(x => x.properties.ADM0_A3 === t.iso);
  if (!f) { console.log(t.name, "country not found"); continue; }
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  console.log("\n=== " + t.name + " (" + t.iso + ")");
  const hits = [];
  for (const poly of polys) {
    const r = poly[0];
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cy = r.reduce((s, p) => s + p[1], 0) / r.length;
    if (cx >= t.box[0] && cx <= t.box[2] && cy >= t.box[1] && cy <= t.box[3]) hits.push({ km2: Math.round(ringArea(r) * 12300), pts: r.length, c: [+cx.toFixed(2), +cy.toFixed(2)] });
  }
  hits.sort((a, b) => b.km2 - a.km2);
  console.log(hits.slice(0, 14).map(h => `${h.km2}km2 pts${h.pts} @${h.c.join(",")}`).join("\n"));
  console.log("count:", hits.length);
}
