/* Mapa starých adries (Webnode) → nový web. Vstup: zoznam starých adries (sitemap + Search Console),
   výstup: build/presmerovania.json (pravidlá pre build) + CSV na kontrolu.
   Použitie: node build/presmerovania.cjs <stare.txt> [gsc_stranky.json] [vystup.csv] */
const fs = require("fs"), path = require("path"), katalog = require("./katalog.cjs");
const D = katalog(), P = D.P, ROOT = katalog.ROOT;
const [, , stareF, gscF, csvF] = process.argv;
const stats = {};
if (gscF && fs.existsSync(gscF)) for (const r of JSON.parse(fs.readFileSync(gscF, "utf8")).pages) {
  const u = r.keys[0].replace(/^https?:\/\/[^/]+/, ""); stats[u] = [r.clicks, r.impressions];
}
const old = new Set(fs.readFileSync(stareF, "utf8").split(/\r?\n/).map(s => s.trim()).filter(Boolean));
Object.keys(stats).forEach(u => old.add(u));

const SEC_PATH = { gastro: "kucharske-odevy", pracovne: "pracovne-odevy", obuv: "pracovna-obuv", doplnky: "doplnky" };
const catPaths = new Set([...Object.keys(D.cats).filter(k => !/^zdrav-/.test(k)), ...Object.values(SEC_PATH)]);
const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const toks = s => norm(s).split(/[^a-z0-9]+/).filter(t => t.length > 1);
const STOP = new Set(["panska", "pansky", "panske", "damska", "damsky", "damske", "pracovna", "pracovne", "pracovny", "obuv", "bunda", "nohavice", "na", "do", "cierna", "cierne", "cierny", "biela", "biele", "biely", "s1", "s1p", "s2", "s3", "o1", "o2", "esd", "src", "fo", "sn", "slapky", "papuce", "white", "black", "mix", "gray", "grey", "zimna", "zimny", "kratka", "dlha"]);
/* index produktov podľa slov z id a názvu */
const idx = D.products.map(p => ({ p, t: new Set([...toks(p.id), ...toks(p.name), ...toks(p.brand || ""), ...toks(p.code || "")]) }));
function best(slug) {
  const st = toks(slug), key = st.filter(t => !STOP.has(t));
  let top = null;
  for (const e of idx) {
    const hit = st.filter(t => e.t.has(t)).length, khit = key.filter(t => e.t.has(t)).length;
    if (!khit) continue;
    const sc = (khit * 2 + hit) / (key.length * 2 + st.length) + (e.p.price ? .02 : 0);
    if (!top || sc > top.sc) top = { p: e.p, sc };
  }
  return top;
}
/* keď produkt nenájdeme, aspoň kategória podľa slov v adrese */
const CAT_HINT = [[/(^|-)s[1-7]/, "s1-s1p-s3-ocelovou-vystuzou"], [/(^|-)o[12]($|-)/, "o1-o2-bez-ocelovej-spice"], [/(^|-)d?amske-(slapk|papuc)/, "zeny"],
  [/slapk|papuc|sandal|nazuv|obuv|topank|poltop|clog|cizm|gumak/, "pracovna-obuv"], [/okuliar/, "ochrana-oci"], [/zaster/, "zastery-a-plaste"], [/ponoz/, "doplnky-k-obuvi"], [/rukavic/, "rukavice"], [/vesta/, "vesty"], [/bunda|bundoblu/, "bundy"], [/mikin/, "mikiny"], [/trick|polokos|kosel/, "tricka-kosele-polokosele"], [/kuchar.*nohav|nohav.*kuchar/, "kucharske-nohavice"], [/nohav|monterk/, "nohavice"], [/rondon|bluz/, "rondony-a-bluze"]];
const FIXED = {
  "/kontakt/": ["predajna/", "stránka"], "/terms-and-conditions/": ["obchodne-podmienky/", "stránka"],
  "/reklamacia-tovaru/": ["obchodne-podmienky/#reklamacie", "stránka"], "/kopia-reklamacia-tovaru-1/": ["obchodne-podmienky/#vratenie", "stránka"],
  "/pravidla-ochrany-sukromia/": ["obchodne-podmienky/#udaje", "stránka"], "/velkostne-tabulky/": ["obchodne-podmienky/", "stránka – zatiaľ, kým nebude vlastná stránka veľkostí"],
  "/cart/": ["kosik/", "stránka"], "/gastro-odevy/": ["kucharske-odevy/", "kategória"], "/muzi/": ["muzi/", "rovnaká"], "/zeny/": ["zeny/", "rovnaká"],
  /* stránka 1 starého výpisu gastro mala v Search Console hlavne dopyty „dámske biele nohavice“ */
  "/kucharske-odevy/p-1mdgxote/1/": ["biele-nohavice/", "výber podľa dopytov"],
};
/* ručne overené náprotivky, kde podobnosť názvu nestačí */
const MANUAL = { "road-grand-winter": "p/canis-2310-004/", "universe-meteor-s3-s-tvrdenim-plastom-a-kevlarom": "p/canis-2118-131/", "stone-marble-s2-obuv-s-hladkou-kozou": "p/canis-2117-001/", "ponozky-otatara": "p/cerva-03160039/",
  "pracovne-kucharske-nohavicve": "p/pracovne-kucharske-nohavice-cierne/", "bern-2885-sn-s1-esd": "p/vm-2885-s1/", "ponozky": "doplnky-k-obuvi/", "kucharske-nohavice-pepito": "p/kucharske-nohavice-pruzok/",
  /* vypredané papuče Batz: na stránku značky, nie na všetky dámske produkty (hľadajú „batz papuče“) */
  "amske-slapky-rea-white-mix": "znacka/batz/", "batz-bori-damske-papuce-v-zlatej-mix-farbe": "znacka/batz/", "damske-papuce-elena-black": "znacka/batz/", "damske-slapky-evelin-mix-gray": "znacka/batz/", "damske-slapky-fc02t-white": "znacka/batz/", "damske-slapky-fc04-white": "znacka/batz/", "damske-slapky-fc06-white": "znacka/batz/", "damske-slapky-fc10-white": "znacka/batz/", "damske-slapky-nlk-white-rainbow": "znacka/batz/", "damske-slapky-olga-white": "znacka/batz/" };
/* obuv sa nesmie presmerovať na odev a naopak */
const SHOE = /slapk|papuc|sandal|nazuv|obuv|topank|poltop|clog|cizm|gumak|(^|-)[so][1-7]/;
const sameKind = (slug, p) => SHOE.test(norm(slug)) === (p.sec.includes("obuv") || p.cats.some(c => /obuv|muzi|zeny|gumaky/.test(c)));
const rules = [], report = [];
for (const u of [...old].sort()) {
  const [c, i] = stats[u] || [0, 0];
  const pathOnly = u.split("?")[0];
  let to = null, typ = "", ist = "";
  const seg = pathOnly.split("/").filter(Boolean);
  if (pathOnly === "/") { typ = "rovnaká"; }
  else if (FIXED[pathOnly]) { [to, typ] = FIXED[pathOnly]; if (typ === "rovnaká") to = null; }
  else if (seg[0] === "p" && seg[1]) {
    const s = seg[1];
    if (P[s]) typ = "rovnaká";
    else if (MANUAL[s]) { to = MANUAL[s]; typ = "produkt (ručne)"; }
    else if (D.alias[s] && P[D.alias[s]]) { to = `p/${D.alias[s]}/`; typ = "produkt (známy náprotivok)"; }
    else {
      const b = best(s);
      if (MANUAL[s]) { to = MANUAL[s]; typ = "produkt (ručne)"; }
      else if (b && b.sc >= .6 && sameKind(s, b.p)) { to = `p/${b.p.id}/`; typ = "produkt (podobný názov)"; ist = b.sc.toFixed(2) + " · " + b.p.name; }
      else { const h = CAT_HINT.find(([re]) => re.test(norm(s))); to = (h ? h[1] : "pracovne-odevy") + "/"; typ = "kategória (produkt už nie je)"; ist = b ? "najbližší: " + b.p.name + " " + b.sc.toFixed(2) : ""; }
    }
  } else if (catPaths.has(seg[0]) && seg.length === 1) typ = "rovnaká";
  else if (seg.length >= 2 && /^p-/.test(seg[1])) { typ = "stránkovanie kategórie (pravidlo)"; to = (FIXED["/" + seg[0] + "/"] ? FIXED["/" + seg[0] + "/"][0] : seg[0] + "/"); }
  else { to = ""; typ = "NEZNÁMA – doplniť ručne"; }
  if (to) rules.push({ z: pathOnly, na: "/" + to });
  report.push([u, to === null ? "(bez zmeny)" : "/" + to, typ, ist, c, i]);
}
/* pravidlá: presné adresy + jedno pravidlo na stránkovanie kategórií */
/* presné adresy vrátane známeho stránkovania (bez ?collection=…); ďalšie stránkovanie chytí vzor */
const exact = [...new Map(rules.map(r => [r.z.replace(/([^/])$/, "$1/"), { z: r.z.replace(/([^/])$/, "$1/"), na: r.na }])).values()];
const out = { vytvorene: new Date().toISOString().slice(0, 10), pravidla: exact, vzory: [{ z: "/:kat/(p-[^/]+)/(.*)", na: "/:kat/" }] };
fs.writeFileSync(path.join(ROOT, "build", "presmerovania.json"), JSON.stringify(out, null, 1));
if (csvF) fs.writeFileSync(csvF, "﻿stará adresa;nová adresa;typ;poznámka;kliky 16 mes.;zobrazenia 16 mes.\n" + report.map(r => r.map(x => String(x).replace(/;/g, ",")).join(";")).join("\n"));
const by = {}; report.forEach(r => by[r[2]] = (by[r[2]] || 0) + 1);
console.log("adries", report.length, JSON.stringify(by, null, 1));
console.log("presných pravidiel", exact.length);
report.filter(r => /podobný|ručne|kategória \(|NEZNÁMA/.test(r[2])).sort((a, b) => b[5] - a[5]).forEach(r => console.log(r[5], r[0], "→", r[1], "|", r[3]));
