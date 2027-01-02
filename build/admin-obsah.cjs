/* Stiahne úpravy z adminu (dami-shop GET /api/web-obsah) do data/obsah.json a fotky nahraté v admine do assets/u/,
   aby ich web mal na vlastnej adrese (rýchle, v cache, správne vo feedoch). Púšťa sa pred build/staticke-stranky.cjs.

   Použitie: node build/admin-obsah.cjs [--api https://dami-shop-pi.vercel.app]
   Na Verceli (VERCEL=1) je chyba spojenia fatálna: radšej nezverejniť nič, ako zverejniť web bez Dancových úprav.
   Lokálne sa pri chybe použije posledný stiahnutý data/obsah.json.
   BUILD_SECRET (env) = stiahne aj súkromné EAN kódy pre feedy (build/.ean.json), ak chýba tools/raw/google/ean.json. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.dirname(__dirname);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const API = arg("--api", process.env.DAMI_API || "https://dami-shop-pi.vercel.app").replace(/\/$/, "");
const FILE = path.join(ROOT, "data", "obsah.json"), UDIR = path.join(ROOT, "assets", "u");
const NA_VERCELI = !!process.env.VERCEL;

async function get(url, opt = {}) {
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(30000) }); if (r.ok) return r; throw new Error(url + " → HTTP " + r.status); }
    catch (e) { if (i === 2) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}

/* fotky zo Supabase Storage → assets/u/<hash>.<ext>; v obsahu nahradí adresu lokálnou cestou */
async function fotky(O) {
  fs.mkdirSync(UDIR, { recursive: true });
  const urls = new Set();
  JSON.stringify(O, (k, v) => { if (typeof v === "string" && /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\//.test(v)) urls.add(v); return v; });
  const map = {};
  await Promise.all([...urls].map(async u => {
    const ext = (u.split("?")[0].match(/\.(webp|jpe?g|png|gif|avif|svg)$/i) || [, "webp"])[1].toLowerCase();
    const f = crypto.createHash("md5").update(u).digest("hex").slice(0, 16) + "." + ext, p = path.join(UDIR, f);
    if (!fs.existsSync(p)) { const r = await get(u); fs.writeFileSync(p, Buffer.from(await r.arrayBuffer())); }
    map[u] = "assets/u/" + f;
  }));
  return JSON.parse(JSON.stringify(O), (k, v) => typeof v === "string" && map[v] ? map[v] : v);
}

(async () => {
  let O;
  try {
    O = await (await get(API + "/api/web-obsah", { cache: "no-store" })).json();
    if (!O || typeof O !== "object" || !O.gen) throw new Error("neplatná odpoveď servera");
    O = await fotky(O);
    fs.writeFileSync(FILE, JSON.stringify(O));
    const n = k => Object.keys(O[k] || {}).length;
    console.log(`obsah z adminu: produkty ${n("produkt")}, akcie ${n("akcia")}, kategórie ${n("kategoria")}, úvod ${n("uvod")}, menu ${n("menu")}, verzia ${O.verzia || "–"}`);
  } catch (e) {
    if (NA_VERCELI) { console.error("CHYBA: obsah z adminu sa nedá stiahnuť – web sa nezverejní.", e.message); process.exit(1); }
    console.warn("obsah z adminu sa nedá stiahnuť (" + e.message + "), použijem posledný data/obsah.json" + (fs.existsSync(FILE) ? "" : " – žiadny nie je, web bude bez úprav"));
  }
  const EAN_LOK = path.join(ROOT, "tools/raw/google/ean.json"), EAN_B = path.join(__dirname, ".ean.json");
  if (process.env.BUILD_SECRET && !fs.existsSync(EAN_LOK)) {
    try { const r = await get(API + "/api/web-obsah/ean", { headers: { authorization: "Bearer " + process.env.BUILD_SECRET } }); fs.writeFileSync(EAN_B, Buffer.from(await r.arrayBuffer())); console.log("EAN kódy pre feedy stiahnuté"); }
    catch (e) { console.warn("EAN kódy sa nedajú stiahnuť:", e.message); }
  }
})();
