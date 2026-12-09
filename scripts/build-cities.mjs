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
// Wikimedia limits shared cloud IPs harder than home browsers: one request at a time per host,
// and wait and retry on 429/503. Failures are counted per host and printed, so a silent gap shows up.
const realFetch = globalThis.fetch, stats = {}, lanes = {};
const wait = ms => new Promise(r => setTimeout(r, ms));
globalThis.fetch = (url, opts = {}) => {
  const host = new URL(url).host, isWiki = /wiki(pedia|data|media)\.org$/.test(host);
  const go = async () => {
    for (let i = 0; i < 5; i++) {
      let r;
      try { r = await realFetch(url, { ...opts, headers: { ...(opts.headers || {}), "User-Agent": "TravelPlannerPrebuild/1.0 (open-source trip planner; monthly batch job)", "Api-User-Agent": "TravelPlannerPrebuild/1.0" } }); }
      catch (e) { if (opts.signal?.aborted) throw e; (stats[host] ??= {}).neterr = (stats[host].neterr || 0) + 1; await wait(3000 * (i + 1)); continue; }
      (stats[host] ??= {})[r.status] = (stats[host][r.status] || 0) + 1;
      if (isWiki && (r.status === 429 || r.status >= 500) && i < 4) { await wait((+r.headers.get("retry-after") || 5) * 1000 * (i + 1)); continue; }
      return r;
    }
    return realFetch(url, opts);
  };
  if (!isWiki) return go();
  const p = (lanes[host] || Promise.resolve()).then(go, go);
  lanes[host] = p.then(() => wait(150), () => wait(150));
  return p;
};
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
  console.log("  requests by host and status:", JSON.stringify(stats)); for (const k in stats) delete stats[k];
  await new Promise(r => setTimeout(r, process.env.NO_WAIT ? 0 : 5000)); // be gentle with the public servers
}
if (failed === PRESETS.length - 1) process.exit(1);
