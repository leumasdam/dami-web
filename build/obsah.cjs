/* Úpravy z adminu (dami-shop → web_obsah) nad katalógom z feedov. Súbor data/obsah.json stiahne build/admin-obsah.cjs.
   Základ (produkty, ceny, sklad) ostáva z feedov; admin mení len to, čo v ňom Danco upravil:
   produkt  { nazov, popis, fotky: {"": [..], "0": [..farba 0..]}, cena, zlava, od, do, skryt, stitok, top, seo: {title, desc, uvod} }
   akcia    { nazov, znacka, kategoria, produkty: [id], zlava, od, do, aktivna }   → zľava % na všetky zodpovedajúce produkty
   kategoria{ nazov, seo: {title, desc, h2, text: [..]} }
   uvod / menu / firma → idú do stránok ako window.DAMI_OBSAH (index.html, dami.js) */
const fs = require("fs"), path = require("path");
const ROOT = path.dirname(__dirname), FILE = path.join(ROOT, "data", "obsah.json");

function nacitaj() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return null; } }

/* dnešok v Bratislave (YYYY-MM-DD) – akcia platí od/do vrátane */
const dnes = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bratislava" });
const platne = (o, d) => (!o.od || o.od <= d) && (!o.do || o.do >= d);
const r2 = n => Math.round(n * 100) / 100;
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/* základné hodnoty pred úpravami – admin ich ukazuje ako „pôvodné z feedu“ */
function zaklad(D) {
  const out = {};
  for (const p of D.products) out[p.id] = { n: p.name, b: p.brand || "", p: p.price || 0, w: p.was || 0, i: (p.img || []).slice(0, 8),
    c: p.cats || [], s: p.sec || [], f: (p.colors || []).map(c => c.n || ""), fi: (p.colors || []).map(c => (c.img || []).slice(0, 8)), d: !!p.detail };
  return out;
}
/* pôvodné popisy (z feedu alebo z detailu dodávateľa) – admin ich predvyplní do poľa Popis */
function zakladPopisy(D) {
  const out = {};
  for (const p of D.products) { let t = [].concat(p.desc || []);
    if (p.detail) try { t = JSON.parse(fs.readFileSync(path.join(ROOT, p.detail.replace(/^\.\.\//, "")), "utf8")).t || t; } catch {}
    if (t.length) out[p.id] = t.join("\n"); }
  return out;
}

/* Červa a pod. majú popis a galériu v samostatnom JSON (p.detail), ktorý si prehliadač dočíta a prepíše ním p.desc aj fotky farieb.
   Keď admin mení popis alebo fotky, detail sa „rozbalí“ sem do katalógu (rovnako ako dami.js loadDetail) a odkaz na neho sa zruší. */
function rozbalDetail(p) {
  if (!p.detail) return;
  let d; try { d = JSON.parse(fs.readFileSync(path.join(ROOT, p.detail.replace(/^\.\.\//, "")), "utf8")); } catch { d = {}; }
  if (d.t) p.desc = d.t;
  if (d.g && d.g.length) { const all = d.g.map((_, j) => j), own = new Set(Object.values(d.c || {}).flat()), shared = all.filter(j => !own.has(j));
    p.colors.forEach(c => { const k = d.c ? d.c[c.k] : undefined, order = (k == null ? (shared.length ? shared : all) : [].concat(k, shared)).slice(0, 8);
      c.img = order.map(j => d.g[j]); c.big = order.map(j => (d.b || [])[j]).filter(Boolean); if (!c.big.length) delete c.big; }); }
  p.detail = null;
}

/* nová cena: pevná (cena) alebo zľava v % (zlava) – na všetky varianty; pôvodná cena ide do „predtým“ */
function zlacni(p, { cena, zlava }) {
  const f = cena ? null : 1 - zlava / 100, old = p.price;
  /* zľava v % sa zaokrúhli na celé desiatky centov (14,36 → 14,40), pevná cena ostane presne */
  const nova = x => cena ? r2(cena) : Math.round(x * f * 10) / 10;
  (p.colors || []).forEach(c => { if (c.vr) for (const k of Object.keys(c.vr)) c.vr[k] = [nova(c.vr[k][0]), c.vr[k][1]]; });
  if (old) { const n = nova(old); if (n < old) p.was = Math.max(p.was || 0, old); else if (p.was && p.was <= n) p.was = 0; p.price = n; }
  p.akcia = cena ? null : zlava;
}

function aplikuj(D, O) {
  if (!O) return D;
  const d = dnes(), P = Object.fromEntries(D.products.map(p => [p.id, p]));
  const skryte = new Set(), zlacnene = new Set(), top = new Set();
  for (const [id, o] of Object.entries(O.produkt || {})) {
    const p = P[id]; if (!p) continue;
    if (o.skryt) { skryte.add(id); continue; }
    if (o.nazov) p.name = o.nazov;
    const foto = o.fotky || {}, maFoto = Object.values(foto).some(a => a && a.length);
    if (o.popis || maFoto) rozbalDetail(p);
    if (o.popis) { p.desc = String(o.popis).split(/\n+/).map(s => s.trim()).filter(Boolean); p.popisAdmin = 1; }
    if (foto[""] && foto[""].length) p.img = foto[""].slice();
    for (const [k, a] of Object.entries(foto)) if (k !== "" && a && a.length && p.colors[+k]) { p.colors[+k].img = a.slice(); delete p.colors[+k].big; }
    if (o.seo) p.seoAdmin = o.seo;
    if (o.stitok) p.tag = String(o.stitok).slice(0, 24);
    if (o.top) top.add(id);
    if ((o.cena > 0 || o.zlava > 0) && platne(o, d)) { zlacni(p, { cena: +o.cena || 0, zlava: +o.zlava || 0 }); zlacnene.add(id); }
  }
  /* hromadné akcie (značka, kategória, vybrané produkty); produkt s vlastnou cenou z adminu sa nemení druhýkrát */
  for (const a of Object.values(O.akcia || {})) {
    if (a.aktivna === false || !(a.zlava > 0) || !platne(a, d)) continue;
    const ids = new Set(a.produkty || []), zn = norm(a.znacka), kat = a.kategoria;
    for (const p of D.products) {
      if (zlacnene.has(p.id) || skryte.has(p.id)) continue;
      const ok = ids.size ? ids.has(p.id) : (!zn || norm(p.brand) === zn) && (!kat || p.cats.includes(kat) || p.sec.includes(kat)) && (zn || kat);
      if (ok) { zlacni(p, { zlava: +a.zlava }); zlacnene.add(p.id); }
    }
  }
  if (skryte.size) {
    D.products = D.products.filter(p => !skryte.has(p.id));
    for (const c of Object.values(D.cats)) if (c.products) c.products = c.products.filter(id => !skryte.has(id));
  }
  /* topované produkty idú na začiatok výpisov (kategórie, značky, vyhľadávanie) – v poradí ako v katalógu */
  if (top.size) {
    const hore = (arr, f) => [...arr.filter(x => top.has(f(x))), ...arr.filter(x => !top.has(f(x)))];
    D.products = hore(D.products, p => p.id);
    for (const c of Object.values(D.cats)) if (c.products) c.products = hore(c.products, id => id);
  }
  for (const [k, o] of Object.entries(O.kategoria || {})) {
    if (o.nazov && D.cats[k]) D.cats[k].name = o.nazov;
    if (o.nazov && D.sections[k]) D.sections[k].name = o.nazov;
  }
  /* menu: poradie a skrytie podkategórií v sekcii (rozbaľovacie menu aj dlaždice na stránke sekcie) */
  const sek = ((O.menu || {}).hlavne || {}).sekcie || {};
  for (const [k, o] of Object.entries(sek)) { const s = D.sections[k]; if (!s || !Array.isArray(s.subs)) continue;
    const skr = new Set(o.skryte || []), por = (o.poradie || []).filter(c => s.subs.includes(c));
    s.subs = [...por, ...s.subs.filter(c => !por.includes(c))].filter(c => !skr.has(c)); }
  D.OBSAH = O;
  D.OBSAH_STAT = { skryte: skryte.size, zlacnene: zlacnene.size, top: top.size };
  return D;
}

module.exports = { nacitaj, aplikuj, zaklad, zakladPopisy, FILE };
