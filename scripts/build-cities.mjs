// Prebuilds the open-data packs for the preset cities, so they open instantly and do not depend on
// busy public Overpass servers. Runs in GitHub Actions (see .github/workflows/cities.yml).
// It reuses the exact data code from src/app.html, so the site and the prebuilt files always match.
import fs from "node:fs";
const html = fs.readFileSync(new URL("../src/app.html", import.meta.url), "utf8");
const grab = re => { const m = html.match(re); if (!m) throw new Error("not found: " + re); return m[0]; };
const code = [
  grab(/^const LINE_COLORS=.*$/m),
  grab(/^const CUISINES=.*$/m),
  grab(/^function km\(.*$/m),
  html.slice(html.indexOf("/* ================= WORLD"), html.indexOf("const CityDB=")),
].join("\n");
// tiny stand-ins for browser things the data code touches
globalThis.DOMParser = class { parseFromString(h) { return { body: { textContent: h.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">") } }; } };
const realFetch = globalThis.fetch;
globalThis.fetch = (url, opts = {}) => realFetch(url, { ...opts, headers: { ...(opts.headers || {}), "User-Agent": "travel-planner-prebuild/1.0" } });
const mod = new Function("PLACES", "AREAS", `${code}\nreturn {PRESETS, fetchCity, CITY_V};`);
const { PRESETS, fetchCity, CITY_V } = mod([], {});
fs.mkdirSync(new URL("../cities/", import.meta.url), { recursive: true });
let failed = 0;
for (const city of PRESETS.filter(c => !c.verified)) {
  const t = Date.now();
  try {
    const pack = await fetchCity(city, () => {});
    fs.writeFileSync(new URL(`../cities/${city.id}.json`, import.meta.url), JSON.stringify({ ...pack, id: city.id }));
    console.log(`${city.en}: ${pack.places.length} places, ${pack.places.filter(p => p.img).length} photos, ${Math.round((Date.now() - t) / 1000)}s, v${CITY_V}`);
  } catch (e) { failed++; console.log(`${city.en}: FAILED ${e.message}`); }
  await new Promise(r => setTimeout(r, process.env.NO_WAIT ? 0 : 5000)); // be gentle with the public servers
}
if (failed === PRESETS.length - 1) process.exit(1);
