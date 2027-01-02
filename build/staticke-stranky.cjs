/* Ostrý web DAMI zo šablón v2: každý produkt a kategória dostane vlastnú adresu s obsahom priamo v HTML
   (titulok, popis, h1, cena, vlastnosti, odkazy, štruktúrované dáta), plus sitemap, robots, 404 a presmerovania starých adries.
   Prototyp v2 na GitHub Pages ostáva bez zmeny (bez DAMI_LIVE beží na ?p= a ?c=).

   Použitie: node build/staticke-stranky.cjs [--site https://damiodevy.sk] [--api https://dami-shop-pi.vercel.app] [--out dist] [--noindex] [--limit 50]
   --noindex  náhľad: všetky stránky noindex + robots.txt zakáže prechádzanie (kým nebeží ostrá doména)
   --limit N  len prvých N produktov (rýchly test) */
const fs = require("fs"), path = require("path"), katalog = require("./katalog.cjs");
const ROOT = katalog.ROOT, V2 = path.join(ROOT, "v2");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const SITE = arg("--site", "https://damiodevy.sk").replace(/\/$/, "");
const OUT = path.resolve(ROOT, arg("--out", "dist"));
const NOINDEX = process.argv.includes("--noindex");
/* server objednávok (dami-shop, POST /api/objednavky); bez neho košík objednávku nikam nepošle */
const API = arg("--api", "https://dami-shop-pi.vercel.app").replace(/\/$/, "");
/* verejný kľúč Packety (client.packeta.com → Nastavenia) pre výber výdajného miesta; --karta 1 = platba kartou (server má STRIPE_SECRET_KEY) */
const PACKETA = arg("--packeta", process.env.DAMI_PACKETA_KEY || ""), KARTA = arg("--karta", "") === "1";
const LIMIT = +arg("--limit", 0);
const TODAY = new Date().toISOString().slice(0, 10);

const D = katalog(), P = D.P;
/* fotky produktov: JPG z assets/p majú webp dvojča (build/obrazky.py) → v katalógu aj na stránkach použiť webp */
const jpg2webp = v => Array.isArray(v) ? v.map(jpg2webp) : typeof v === "string" && /assets\/p\/[^/]+\.jpg$/.test(v)
  && fs.existsSync(path.join(__dirname, "..", v.slice(v.indexOf("assets/p/")).replace(/\.jpg$/, ".webp"))) ? v.replace(/\.jpg$/, ".webp") : v;
let webpP = 0;
D.products.forEach(p => { const a = JSON.stringify(p.img); p.img = jpg2webp(p.img || []); (p.colors || []).forEach(c => { c.img = jpg2webp(c.img || []); if (c.big) c.big = jpg2webp(c.big); }); if (JSON.stringify(p.img) !== a) webpP++; });
console.log("fotky produktov ako webp: " + webpP);
/* vlastné texty k najhľadanejším produktom: titulok, popis pre Google, úvodný odsek, súvisiace produkty */
const TEXTY_P = JSON.parse(fs.readFileSync(path.join(__dirname, "texty-produktov.json"), "utf8"));
/* admin (web_obsah produkt.seo) má prednosť pred súborom; prázdne pole v admine = ostáva text zo súboru */
const TEXTY_P_SUBOR = JSON.parse(JSON.stringify(TEXTY_P));
const OB = D.OBSAH || {}, plne = o => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => Array.isArray(v) ? v.length : v != null && String(v).trim() !== ""));
for (const [id, o] of Object.entries(OB.produkt || {})) if (o.seo && P[id]) TEXTY_P[id] = { ...(TEXTY_P[id] || {}), ...plne(o.seo) };
for (const [id, t] of Object.entries(TEXTY_P)) { const p = P[id]; if (!p) { if (id[0] !== "_") console.warn("texty-produktov: neznámy produkt " + id); continue; }
  if (t.uvod) p.lead = t.uvod; if (t.suvisiace) p.rel = t.suvisiace.filter(r => P[r]); }
/* trieda ochrany obuvi (EN ISO 20345 bezpečnostná S…, EN ISO 20347 pracovná O…) z názvu, inak z popisu dodávateľa
   → filter „Trieda ochrany“ v kategóriách obuvi a podstránky /bezpecnostna-obuv-s3/ ap. (S1PS/S1PL = S1P, S3S/S3L = S3, S7S/S7L = S7) */
const TR_RE = /(?<![A-Z0-9])(S1PL|S1PS|S1P|S1|S2|S3L|S3S|S3|S4|S5|S6|S7L|S7S|S7|SB|O1|O2|O3|O4|O5|O6|O7|OB)(?![0-9])/g;
const TR_FAM = { S1PL: "S1P", S1PS: "S1P", S3L: "S3", S3S: "S3", S7L: "S7", S7S: "S7" };
const TRIEDY_STR = [["bezpecnostna-obuv-s1", "s1-s1p-s3-ocelovou-vystuzou", "S1"], ["bezpecnostna-obuv-s1p", "s1-s1p-s3-ocelovou-vystuzou", "S1P"],
  ["bezpecnostna-obuv-s3", "s1-s1p-s3-ocelovou-vystuzou", "S3"], ["pracovna-obuv-o1", "o1-o2-bez-ocelovej-spice", "O1"],
  ["pracovna-obuv-o2", "o1-o2-bez-ocelovej-spice", "O2"], ["esd-obuv", "obuv", "ESD"]];
const trMa = (p, t) => t === "ESD" ? !!p.esd : (p.tr || []).includes(t);
const trNazov = t => t === "ESD" ? "ESD obuv" : (t[0] === "S" ? "Bezpečnostná obuv " : "Pracovná obuv ") + t;
const triedy = s => [...new Set([...String(s || "").replace(/\b(S[137]P?) (PL|PS|L|S)(?![A-Za-z])/g, "$1$2").matchAll(TR_RE)].map(m => TR_FAM[m[1]] || m[1]))];
/* Červa má v slovenskom feede časť popisov po česky: preklad česká veta → slovenská (build/preklady-cerva.json).
   Prekladá sa pri zostavení, takže nový import feedu preklad nezmaže; zmenenú vetu treba doplniť do súboru. */
const PREKLAD = JSON.parse(fs.readFileSync(path.join(__dirname, "preklady-cerva.json"), "utf8"));
const prelozT = t => (t || []).map(x => PREKLAD[x] || x);
const citajDetail = p => { if (!p.detail) return null; try { const d = JSON.parse(fs.readFileSync(path.join(ROOT, p.detail.replace(/^\.\.\//, "")), "utf8")); d.t = prelozT(d.t); return d; } catch { return null; } };
const popisTxt = p => { let t = [].concat(p.desc || []).join(" ");
  const d = citajDetail(p); if (d) t += " " + d.t.join(" ");
  return t; };
for (const p of D.products) if (p.sec.includes("obuv")) {
  let t = triedy(p.name); const pop = t.length ? "" : popisTxt(p); if (!t.length) t = triedy(pop).slice(0, 1);
  if (t.length) p.tr = t; if (/(?<![A-Z])ESD(?![A-Z])/.test(p.name + " " + pop)) p.esd = 1; }
const SEC_PATH = { gastro: "kucharske-odevy", pracovne: "pracovne-odevy", obuv: "pracovna-obuv", doplnky: "doplnky" };
const ROOT_SEC = Object.fromEntries(Object.entries(SEC_PATH).map(([k, v]) => [v, k]));
const STATIC = { index: "", predajna: "predajna/", "pre-firmy": "pre-firmy/", vyroba: "vlastna-vyroba/", znacky: "znacky/", kosik: "kosik/", podmienky: "obchodne-podmienky/", odstupenie: "odstupenie-od-zmluvy/", zdravotnictvo: "zdravotnictvo/", velkosti: "velkostne-tabulky/" };

/* ---------- pomocníci ---------- */
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const eur = n => n.toFixed(2).replace(".", ",") + " €";
const abs = u => SITE + "/" + u.replace(/^\/+/, "");
const imgPath = s => /^https?:/.test(s) ? s : s.startsWith("v2/") ? s.slice(3) : s;
const imgAbs = s => /^https?:/.test(s) ? s : abs(imgPath(s));
const cut = (s, n) => s.length <= n ? s : s.slice(0, s.lastIndexOf(" ", n - 1) > n * .6 ? s.lastIndexOf(" ", n - 1) : n - 1).replace(/[,;:–-]\s*$/, "") + "…";
const catPath = k => k === "zdravotnictvo" ? "zdravotnictvo/" : k === "all" ? "produkty/" : (SEC_PATH[k] || k) + "/";
const prodPath = id => `p/${encodeURIComponent(id)}/`;
const inSec = (p, s) => p.sec.includes(s);
const sectionOf = k => Object.entries(D.sections).find(([, v]) => v.root === k || v.subs.includes(k))?.[0];
const ld = o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;
const write = (rel, s) => { const f = path.join(OUT, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

/* odkazy prototypu (*.html, ?c=) → čisté adresy; použije sa na HTML aj JS */
/* podkategórie zdravotníctva majú vlastné vstupné stránky (výbery nižšie); ostatné zdrav-* ostávajú ako filter na zdravotnictvo/ */
const ZDRAV_VYB = { "zdrav-bluzy": "zdravotnicke-bluzy", "zdrav-nohavice": "zdravotnicke-nohavice", "zdrav-obuv": "zdravotnicka-obuv" };
function links(s) {
  return s
    .replace(/kategoria\.html\?c=all&/g, "produkty/?").replace(/kategoria\.html\?c=all\b/g, "produkty/")
    .replace(/kategoria\.html\?c=oblubene/g, "oblubene/")
    .replace(/kategoria\.html\?c=(zdrav-[a-z0-9-]+)/g, (_, k) => ZDRAV_VYB[k] ? ZDRAV_VYB[k] + "/" : "zdravotnictvo/?k=" + k)
    .replace(/kategoria\.html\?c=([a-z0-9-]+)(&?)/g, (_, k, a) => (SEC_PATH[k] || k) + "/" + (a ? "?" : ""))
    .replace(/\b(predajna|pre-firmy|vyroba|znacky|kosik|podmienky|odstupenie|zdravotnictvo|velkosti)\.html/g, (_, k) => STATIC[k])
    .replace(/(["'`=(])index\.html/g, "$1./")
    /* odkaz na stránku, ktorá je len na ostrom webe (výbery, nadmerné veľkosti): v prototype vedie na náhradu v href */
    .replace(/href="[^"]*" data-live="([^"]*)"/g, 'href="$1"');
}
/* cesty o úroveň vyššie (v2 → koreň webu) */
const up = s => s.replace(/(["'(])\.\.\/(assets|data)\//g, "$1$2/");

/* ---------- šablóny: veľké vložené skripty presunieme do súborov, aby 4 500 stránok nebolo ťažkých ---------- */
const tpl = {};
const extracted = {};
for (const f of fs.readdirSync(V2).filter(f => f.endsWith(".html"))) {
  let s = fs.readFileSync(path.join(V2, f), "utf8"), n = 0;
  const name = f.replace(".html", "");
  if (name === "produkt" || name === "kategoria") s = s.replace(/<script>\r?\n([\s\S]*?)<\/script>/g, (m, code) => {
    if (code.length < 3000) return m;
    const js = `js/${name}-stranka${n ? "-" + n : ""}.js`; n++;
    extracted[js] = links(up(code));
    const v = require("crypto").createHash("md5").update(code).digest("hex").slice(0, 8);
    return `<script src="${js}?v=${v}"></script>`;
  });
  tpl[name] = links(up(s));
}

/* ---------- ľahký katalóg pre ostrý web ----------
   Všetky stránky dostanú jeden súbor data/katalog.js bez popisov, galérií farieb a veľkých fotiek (tie má len produktová stránka
   priamo v HTML, ostatné si ich dočítajú z data/p/<id>.json). Ceny variantov sú zapísané úsporne (pole podľa p.sizes). */
const EXTRA = ["desc", "lead", "big", "srcUrl", "sizeChart"];
const extras = {}, lite = [];
for (const p of D.products) {
  const x = {}, q = { ...p };
  for (const k of EXTRA) { if (p[k] != null && !(Array.isArray(p[k]) && !p[k].length)) x[k] = p[k]; delete q[k]; }
  delete q.desc; delete q.gen; delete q.seoAdmin; delete q.popisAdmin; if (!q.was) delete q.was; /* popis má produktová stránka, gen sa nepoužíva, was=0 je to isté ako bez zľavy */
  const ci = p.colors.map(c => c.img && c.img.length ? c.img : null); if (ci.some(Boolean)) x.ci = ci;
  q.colors = p.colors.map(c => { const { img, vr, ...r } = c; if (!vr) return r;
    const vals = Object.values(vr); if (vals.some(v => !v[0])) return { ...r, vr };
    const v = p.sizes.map(sz => vr[sz] ? (vr[sz][1] ? vr[sz][0] : -vr[sz][0]) : null);
    return { ...r, v: v.length > 1 && v.every(x => x !== null && x === v[0]) ? v[0] : v }; }); /* rovnaká cena a sklad pri všetkých veľkostiach = jedno číslo */
  if (Object.keys(x).length) { q.__x = 1; extras[p.id] = x; }
  lite.push(q);
}
const liteData = { ...Object.fromEntries(Object.entries(D).filter(([k]) => k !== "P" && k !== "products")), products: lite, __v2: false };
const DECODE = `(function(D){D.products.forEach(function(p){if(!p.desc)p.desc=[];if(p.was==null)p.was=0;p.colors.forEach(function(c){if(typeof c.v==="number"){var y=c.v;c.v=p.sizes.map(function(){return y})}if(c.v){c.vr={};c.v.forEach(function(x,i){if(x!==null)c.vr[p.sizes[i]]=[Math.abs(x),x>0?1:0]});delete c.v}})})})(window.DAMI_DATA);`;
const katalogJs = `window.DAMI_DATA=JSON.parse(${JSON.stringify(JSON.stringify(liteData))});${DECODE}\n`;
const KAT_V = require("crypto").createHash("md5").update(katalogJs).digest("hex").slice(0, 8);
/* v šablónach nahradí všetky skripty katalógu jedným */
const oneCatalog = s => s.replace(/<script src="data\/(catalog[a-z-]*|feed-loader|nazvy)\.js[^"]*"><\/script>\r?\n?/g, (m, n) => n === "catalog" ? `<script src="data/katalog.js?v=${KAT_V}"></script>\n` : "");

/* úvodná stránka, menu a kontakty z adminu → window.DAMI_OBSAH (index.html, dami.js); bez nich platia hodnoty v kóde */
const OBSAH_JS = (() => { const u = (OB.uvod || {}).hlavna, m = (OB.menu || {}).hlavne, f = (OB.firma || {}).kontakt;
  const o = { ...(u ? { uvod: u } : {}), ...(m ? { menu: m } : {}), ...(f ? { firma: plne(f) } : {}) }; return Object.keys(o).length ? o : null; })();
/* hlavička stránky: titulok, popis, base, kanonická adresa, robots, OG, prepínače pre JS */
function page(name, { title, desc, url, robots = "index,follow", flags = {}, head = "", body = null, og = {} }) {
  let s = oneCatalog(tpl[name]);
  const rb = NOINDEX ? "noindex,nofollow" : robots;
  const js = Object.entries({ DAMI_LIVE: 1, DAMI_PAGE: name, ...(API ? { DAMI_API: API } : {}), ...(PACKETA ? { DAMI_PACKETA_KEY: PACKETA } : {}), ...(KARTA ? { DAMI_KARTA: 1 } : {}), ...(OBSAH_JS ? { DAMI_OBSAH: OBSAH_JS } : {}), ...flags }).map(([k, v]) => `window.${k}=${JSON.stringify(v)};`).join("");
  const meta = [
    `<base href="/">`, `<link rel="icon" href="/img/hand-red.svg" type="image/svg+xml">`,
    `<script>${js}</script>`,
    url != null ? `<link rel="canonical" href="${esc(abs(url))}">` : "",
    `<meta name="robots" content="${rb}">`,
    `<meta property="og:site_name" content="DAMI pracovné odevy">`, `<meta property="og:locale" content="sk_SK">`,
    `<meta property="og:type" content="${og.type || "website"}">`, `<meta property="og:title" content="${esc(og.title || title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`, url != null ? `<meta property="og:url" content="${esc(abs(url))}">` : "",
    og.image ? `<meta property="og:image" content="${esc(og.image)}">` : "",
  ].filter(Boolean).join("\n");
  s = s.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<meta name="robots"[^>]*>\n?/, "")
    .replace(/(<meta name="viewport"[^>]*>)/, `$1\n${meta}`)
    .replace("</head>", head + "\n</head>");
  if (body) s = body(s);
  /* zoznam kategórií priamo v HTML: menu a pätičku skladá až skript, takto Google nájde odkazy na kategórie už v surovom HTML;
     so zapnutým JavaScriptom je skrytý (nahrádza ho bežné menu), bez neho slúži ako menu */
  s = s.replace("<script>DAMI.mountFooter()</script>", siteNav() + "\n<script>DAMI.mountFooter()</script>");
  return s;
}
let SITE_NAV = null;
function siteNav() {
  if (SITE_NAV) return SITE_NAV;
  const a = (h, t) => `<a href="${h}">${esc(t)}</a>`;
  const sek = Object.entries(D.sections).map(([k, sct]) => a(k === "zdravotnictvo" ? "zdravotnictvo/" : catPath(k), sct.name));
  const kat = Object.keys(D.cats).filter(k => !k.startsWith("zdrav-") && !ROOT_SEC[k] && !D.sections[k] && D.cats[k].products.length).map(k => a(k + "/", D.cats[k].name));
  const vyb = VYBERY.map(v => a(v[0] + "/", v[2]));
  const ine = [["nadmerne-velkosti/", "Nadmerné veľkosti"], ["damske-pracovne-odevy/", "Dámske pracovné odevy"], ["znacky/", "Značky"], ["predajna/", "Predajňa Piešťany"], ["pre-firmy/", "Pre firmy"], ["vlastna-vyroba/", "Vlastná výroba"], ["velkostne-tabulky/", "Tabuľky veľkostí"], ["obchodne-podmienky/", "Obchodné podmienky"], ["odstupenie-od-zmluvy/", "Odstúpenie od zmluvy"]].map(([h, t]) => a(h, t));
  return SITE_NAV = `<style>.ssr-kat{display:none}</style><noscript><style>.ssr-kat{display:block;padding:24px;line-height:2}.ssr-kat a{margin-right:14px}</style></noscript>
<nav class="ssr-kat" aria-label="Všetky kategórie"><p>${sek.join(" ")}</p><p>${kat.join(" ")}</p><p>${vyb.join(" ")}</p><p>${ine.join(" ")}</p></nav>`;
}
const crumbsLd = items => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, u], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(u) })) });
const SSR_CSS = `<style>.ssr{opacity:0}</style><noscript><style>.ssr{opacity:1}</style></noscript>`;

/* ---------- produkty ---------- */
const roots = Object.values(D.sections).map(s => s.root);
const SHIP = { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: 3.9, currency: "EUR" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "SK" },
  deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 2, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 3, unitCode: "DAY" } } };
const RETURNS = { "@type": "MerchantReturnPolicy", applicableCountry: "SK", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 14,
  returnMethod: ["https://schema.org/ReturnByMail", "https://schema.org/ReturnInStore"], returnFees: "https://schema.org/ReturnFeesCustomerResponsibility" };
/* ako Google spozná, že „DAMI“ sme my: alternatívne názvy + oficiálne profily (Google firemný profil, Facebook).
   Instagram DAMI nemá; Heureka profil obchodu doplniť po schválení obchodu. */
const DAMI_NAZVY = ["DAMI", "DAMI Piešťany", "DAMI pracovné odevy Piešťany", "Dami pracovné odevy"];
const DAMI_PROFILY = ["https://www.google.com/maps/place/DAMI+Pracovn%C3%A9+odevy/@48.5862924,17.8173406,17z/data=!4m6!3m5!1s0x476b548abc574b81:0x52fc9a7877705c2c", "https://www.facebook.com/DAMIpracovneodevy/"];
const SELLER = { "@type": "Organization", name: "DAMI pracovné odevy", url: abs("") };

function bullets(p) {
  let t = [];
  t = p.popisAdmin ? [] : citajDetail(p)?.t || [];
  if (!t.length) t = p.desc.flatMap(d => d.split(/\n+/)).map(l => l.replace(/^[\s\-–•·*]+/, "").replace(/\s+/g, " ").trim())
    .filter(l => l.length > 2 && !/^(dokumenty|vlastnosti|popis|parametre|detaily|materiál)/i.test(l) && l.toLowerCase() !== p.name.toLowerCase());
  return t;
}
function prodCat(p) { return p.cats.find(k => D.cats[k] && !roots.includes(k) && !k.startsWith("zdrav-")) || p.cats.find(k => D.cats[k]) || ""; }
function crumbsOf(p) {
  const sec = p.sec[0], cat = prodCat(p), c = [["Domov", ""]];
  if (sec && D.sections[sec]) c.push([D.sections[sec].name, catPath(sec)]);
  if (cat && D.cats[cat] && !roots.includes(cat)) c.push([D.cats[cat].name, cat.startsWith("zdrav-") ? (ZDRAV_VYB[cat] ? ZDRAV_VYB[cat] + "/" : "zdravotnictvo/") : catPath(cat)]);
  /* obuv so stránkou triedy (S1, S1P, S3, O1, O2): medzistupeň v omrvinkách = odkaz z každej topánky na stránku jej triedy */
  const tr = TRIEDY_STR.find(([, k, t]) => k === cat && (p.tr || []).includes(t));
  if (tr) c.push([trNazov(tr[2]), tr[0] + "/"]);
  return c;
}
const sizesTxt = p => p.sizes.length > 6 ? `${p.sizes[0]} – ${p.sizes[p.sizes.length - 1]}` : p.sizes.join(", ");
const colorsOf = p => p.colors.map(c => c.n).filter(Boolean);

/* automatický titulok: ak názov neobsahuje typ produktu, doplní ho podľa kategórie (Google aj človek hneď vie, čo to je);
   rozpíše najčastejšie skratky z názvov dodávateľov; koncovka „| DAMI pracovné odevy“ len ak sa zmestí */
const TYP = { /* len kategórie, kde názvy dodávateľov často nemajú typ (kódy 3M, Ansell, JSP, Sundström…); pri oblečení by typ z kategórie klamal */
  "rukavice": [/rukav/i, "pracovné rukavice"], "s1-s1p-s3-ocelovou-vystuzou": [/bezpečn/i, "bezpečnostná obuv"],
  "o1-o2-bez-ocelovej-spice": [/pracovn|bezpečn/i, "pracovná obuv"], "ochrana-dychania": [/respir|mask|filt|dýcha|dýchan/i, "ochrana dýchania"],
  "ochrana-oci": [/okuliar|okular|štít|zorník|kukl/i, "ochrana očí"], "ochrana-sluchu": [/sluch|slúch|zátk|chránič/i, "ochrana sluchu"],
  "ochrana-hlavy": [/prilb|čiap|šilt|kukl/i, "ochrana hlavy"], "praca-vo-vyskach": [/pád|postroj|lanyard|lano|karabín|výšk/i, "práca vo výškach"],
  "kombinezy": [/kombin|overal/i, "kombinéza"],
};
/* názov už hovorí, čo to je → typ z kategórie nepridávať (kategórie dodávateľov nie sú vždy presné) */
const OBUV_SLOVO = /obuv|topán|poltop|členk|sandál|šľap|šlap|papuč|čižm|mokasín/i;
const TYP_SLOVO = new RegExp(OBUV_SLOVO.source + "|rukav|rukávn|gumák|nohav|teplák|šortk|kraťas|montérk|monterk|overal|kombin|bund|pilotk|parka|blúz|plášť|vest|mikin|trič|triko|košeľ|tielk|spodk|trenír|boxer|ponož|čiap|šilt|šatk|klob|kukl|prilb|okuliar|štít|zorník|mask|respir|filt|slúch|sluch|zátk|postroj|lano|lanyard|karabín|zácht|zástera|pončo|nákoleník|chránič|traky|opasok|vložk|návlek", "i");
const SKRATKY = [[/\bresp\.\s*(?=FFP)/gi, "respirátor "], [/\bokul\.\s*/gi, "okuliare "], [/\bruk\.\s*/gi, "rukavice "], [/\brukavcie\b/gi, "rukavice"], [/\bpoltop\.(?=\s|$)/gi, "poltopánka"], [/\bholeň\.\s*obuv/gi, "holeňová obuv"],
  [/\bslúch\.(?=\s|$)/gi, "slúchadlá"], [/\bokular\.\s*/gi, "okuliare "], [/\bnáprs\.\s*nohavice/gi, "nohavice s náprsenkou"], [/\bvložky do top\.\s*/gi, "vložky do topánok "],
  /* ďalšie skratky z názvov dodávateľa (Cerva): len do titulku, zobrazovaný názov ostáva */
  ...[["náprs\\.\\s*noh\\.", "nohavice s náprsenkou "], ["nohavice\\s+náprs\\.", "nohavice s náprsenkou "], ["s\\s+náprs\\.", "s náprsenkou "],
    ["nohav\\.", "nohavice "], ["noh\\.(?=\\s|$|,)", "nohavice"], ["respir\\.", "respirátor "], ["resp\\.", "respirátor "],
    ["bez\\s+ven(?:til|t)?\\.", "bez ventilu "], ["s\\s+ventil\\.", "s ventilom "], ["(?<=FFP\\dD?\\s?)vent\\.", "s ventilom "],
    ["skl\\.", "skladací "], ["tvar\\.", "tvarovaný "], ["poloholeň\\.", "poloholeňová "], ["sluch\\.", "chrániče sluchu "],
    ["protiřez\\.", "protiporezové "], ["protiporez\\.", "protiporezové "], ["dl\\.\\s*r\\.", "dlhý rukáv"], ["dl\\.(?=\\s*rukáv)", "dlhý"],
    ["nepudr\\.", "nepúdrované "], ["nepud\\.", "nepúdrované "], ["pudr\\.", "púdrované "], ["nitril\\.", "nitrilové "],
    ["jednoraz\\.", "jednorazové "], ["jednor\\.", "jednorazové "], ["celomáč\\.", "celomáčané "], ["polomáč\\.", "polomáčané "], ["máč\\.", "máčané "],
    ["celokož\\.", "celokožené "], ["samonav\\.", "samonavíjací "], ["zachyt\\.", "zachytávač "], ["dielektr\\.", "dielektrické "],
    ["(?:úplet|úpet)\\.\\s*manž\\.?", "úpletová manžeta"], ["bez\\s+manž\\.", "bez manžety"], ["manž\\.", "manžeta"], ["rukav\\.", "rukavice "], ["zdrav\\.", "zdravotnícka "],
    ["vent\\.", "s ventilom "], ["polom\\.(?=\\s)", "polomáčané"], ["oboustr\\.", "obojstranná "], ["neprem(?:ok)?\\.", "nepremokavé "],
    ["pán\\.", "pánsky "], ["bezp\\.$", "bezpečnostná"], ["zvar\\.", "zváračská "], ["dioptr\\.", "dioptrické "], ["ošet\\.", "ošetrujúci "], ["náhr\\.\\s*filtr\\b", "náhradný filter"]]
    .map(([a, b]) => [new RegExp("(?<!\\p{L})" + a, "giu"), b])];
function autoTitle(p) {
  let n = p.name.replace(/\s+/g, " ").trim();
  for (const [re, to] of SKRATKY) n = n.replace(re, to);
  n = n.replace(/\s+/g, " ").trim();
  n = n[0].toUpperCase() + n.slice(1);
  const c = prodCat(p), T = TYP[c], parts = [n];
  const obuvKat = c === "s1-s1p-s3-ocelovou-vystuzou" || c === "o1-o2-bez-ocelovej-spice";
  if (T && !T[0].test(n) && (!TYP_SLOVO.test(n) || (obuvKat && OBUV_SLOVO.test(n)))) parts.push(T[1]);
  const brandIn = p.brand && n.toLowerCase().includes(p.brand.toLowerCase());
  const base = parts.join(" – ");
  const withBrand = p.brand && !brandIn && (base + " – " + p.brand + " | DAMI").length <= 62 ? base + " – " + p.brand : base;
  return withBrand + ((withBrand + " | DAMI pracovné odevy").length <= 62 ? " | DAMI pracovné odevy" : " | DAMI");
}

/* rovnaký automatický titulok pri viacerých produktoch (rôzne farby či veľkosti balenia) → doplniť kód produktu */
let TIT_N = null;
function autoTitleU(p) {
  if (!TIT_N) { TIT_N = {}; for (const q of D.products) if (!TEXTY_P[q.id]) { const t = autoTitle(q); TIT_N[t] = (TIT_N[t] || 0) + 1; } }
  const t = autoTitle(p);
  return TIT_N[t] > 1 && p.code ? t.replace(/ \| DAMI/, ` (${p.code}) | DAMI`) : t;
}

const x = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gid = s => s.length <= 50 ? s : s.slice(0, 41) + "-" + require("crypto").createHash("md5").update(s).digest("hex").slice(0, 8);
/* EAN (gtin) zo surových feedov dodávateľov: python tools/ean_mapa.py → tools/raw/google/ean.json (súkromné, mimo repa) */
const EAN = (() => { try { const f = path.join(ROOT, "tools/raw/google/ean.json"); return JSON.parse(fs.readFileSync(fs.existsSync(f) ? f : path.join(__dirname, ".ean.json"), "utf8")); } catch { console.warn("feed: chýba tools/raw/google/ean.json (python tools/ean_mapa.py), feed bude bez EAN"); return {}; } })();
const eanPlatny = e => { if (!/^(\d{8}|\d{12,14})$/.test(e || "")) return false; const d = [...e].map(Number).reverse(); /* kontrolná číslica GS1 */
  return (10 - d.slice(1).reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0) % 10) % 10 === d[0]; };
const eanOf = (p, c, sz) => { const e = eanRaw(p, c, sz); return eanPlatny(e) ? e : undefined; };
const eanRaw = (p, c, sz) => { const code = String(p.code || ""), s = sz || "uni";
  if (p.src === "malfini") return EAN[["malfini", code, (c?.n || "").trim().toLowerCase(), s].join("|")];
  if (p.src === "vm") return EAN[["vm", code.toLowerCase(), "", s].join("|")];
  if (p.src === "cerva") return EAN[["cerva", code.slice(0, 8), c?.k || "", s].join("|")];
  if (p.src === "canis") return EAN[["canis", code.slice(0, 8), c?.k || code.slice(9, 12), s].join("|")]; };
/* varianty produktu (farba × veľkosť) s vlastnou cenou a skladom – spoločné pre feed aj štruktúrované dáta stránky */
const variantsOf = p => { const vars = [];
  p.colors.forEach((c, ci) => Object.entries(c.vr || {}).forEach(([sz, v]) => vars.push({ ci, c, sz, price: v[0], stock: !!v[1] })));
  if (!vars.length) (p.sizes.length ? p.sizes : [""]).forEach(sz => vars.push({ ci: p.colors.length === 1 ? 0 : -1, c: p.colors[0], sz, price: p.price, stock: true }));
  return vars; };
const variantQ = (p, v) => [v.ci >= 0 && p.colors.length > 1 ? "farba=" + v.ci : "", v.sz && p.sizes.length > 1 ? "vel=" + encodeURIComponent(v.sz) : ""].filter(Boolean).join("&");
/* rovnaký EAN pri viacerých variantoch (chyba v dátach dodávateľa) Google zamietne – vtedy ho nedáme nikde */
const EAN_N = {}; for (const p of D.products) if (p.price) for (const v of variantsOf(p)) if (v.price) { const e = eanOf(p, v.c, v.sz); if (e) EAN_N[e] = (EAN_N[e] || 0) + 1; }
const eanOk = (p, v) => { const e = eanOf(p, v.c, v.sz); return e && EAN_N[e] === 1 ? e : undefined; };

/* do ktorých výberových stránok produkt patrí (biele nohavice, polokošele, nadmerné veľkosti…) – odkazy z produktu na ne */
let VYB_OF = null;
const vyberyOf = p => {
  if (!VYB_OF) { VYB_OF = new Map(); const addV = (ps, o, n) => ps.forEach(x => { if (!VYB_OF.has(x.id)) VYB_OF.set(x.id, []); VYB_OF.get(x.id).push([o, n]); });
    for (const [o, k, n, , pred] of VYBERY) addV(catList(k).filter(pred), o + "/", n);
    addV(catList("pracovne").filter(x => x.sizes.some(VELKA)), "nadmerne-velkosti/", "Nadmerné veľkosti"); }
  return (VYB_OF.get(p.id) || []).slice(0, 4); };
/* automatický meta popis produktu bez vlastného textu: názov a cena, začiatok popisu skrátený na celú vetu alebo čiarku
   tak, aby sa vždy zmestil záver (veľkosti, predajňa, doprava); prvé písmeno veľké, bez „.,“ z odrážok dodávateľa */
function autoDesc(p, priceT, t) {
  const head = p.name + (priceT ? (priceT.startsWith("od ") ? " " : " za ") + priceT : "") + ".", shop = "Predajňa v Piešťanoch, doprava 3,90 €.";
  let lead = t.slice(0, 3).join(", ").replace(/\s*\.\s*,/g, ",").replace(/\s+/g, " ").replace(/[.,;:\s]+$/, "").trim();
  lead = lead ? lead[0].toUpperCase() + lead.slice(1) : "";
  const fit = tail => {
    const b = 158 - head.length - tail.length - 2;
    if (!lead || b < 25) return "";
    if (lead.length <= b - 1) return lead + ".";
    const s = lead.slice(0, b - 1);
    let i = s.lastIndexOf(". "); if (i > 20) return s.slice(0, i + 1);
    i = s.lastIndexOf(", "); if (i > 20) return s.slice(0, i) + ".";
    i = s.lastIndexOf(" "); return i > 20 ? s.slice(0, i).replace(/[,;:–-]$/, "") + "…" : "";
  };
  let tail = [p.sizes.length > 1 ? `Veľkosti ${sizesTxt(p)}.` : "", shop].filter(Boolean).join(" "), l = fit(tail);
  if (!l && p.sizes.length > 1) { tail = shop; l = fit(tail); }
  return cut([head, l, tail].filter(Boolean).join(" "), 160);
}
function productPage(p) {
  const url = prodPath(p.id), t = bullets(p), cr = crumbsOf(p), cols = colorsOf(p);
  const vrs = p.colors.flatMap(c => Object.values(c.vr || {}));
  const stock = !vrs.length || vrs.some(v => v[1]);
  const priceT = p.price ? (p.priceMax > p.price ? "od " : "") + eur(p.price) : "";
  const TP = TEXTY_P[p.id];
  const title = TP?.title || autoTitleU(p);
  const desc = TP?.desc ? cut(TP.desc, 160) : autoDesc(p, priceT, t);
  const imgs = p.img.slice(0, 5).map(imgAbs);
  const offer = { url: abs(url), priceCurrency: "EUR", availability: stock ? "https://schema.org/InStock" : "https://schema.org/BackOrder", itemCondition: "https://schema.org/NewCondition", seller: SELLER };
  const ldDesc = cut([p.lead, ...t].filter(Boolean).join(" ").replace(/\s+/g, " ") || p.name, 4900);
  const ldBrand = p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}, ldCat = prodCat(p) ? { category: D.cats[prodCat(p)]?.name } : {};
  /* rôzne ceny podľa veľkosti: ProductGroup s variantmi (každý vlastná cena, sklad, EAN), lebo AggregateOffer Google pri produktových výsledkoch nepodporuje;
     najviac 100 variantov (prednostne skladom), aby stránka nenarástla */
  let prodLd = null;
  if (p.price && p.priceMax > p.price) {
    const vs = variantsOf(p).filter(v => v.price).sort((a, b) => b.stock - a.stock).slice(0, 100);
    const multiC = p.colors.length > 1, multiS = p.sizes.length > 1;
    prodLd = { "@context": "https://schema.org", "@type": "ProductGroup", name: p.name, url: abs(url), image: imgs, description: ldDesc, productGroupID: p.code || p.id, ...ldBrand, ...ldCat,
      variesBy: [multiC && "https://schema.org/color", multiS && "https://schema.org/size"].filter(Boolean),
      hasVariant: vs.map(v => { const q = variantQ(p, v), e = eanOk(p, v), cn = v.c?.n || "";
        return { "@type": "Product", name: [p.name, multiC && cn, multiS && v.sz && v.sz !== "uni" ? "veľ. " + v.sz : ""].filter(Boolean).join(", "), sku: gid([p.id, v.ci >= 0 ? v.ci : "", v.sz].filter(s => s !== "").join("-")),
          ...(e ? { gtin: e } : {}), ...(cn ? { color: cn } : {}), ...(v.sz && v.sz !== "uni" ? { size: v.sz } : {}),
          offers: { "@type": "Offer", url: abs(url) + (q ? "?" + q : ""), price: v.price, priceCurrency: "EUR", availability: v.stock ? "https://schema.org/InStock" : "https://schema.org/BackOrder",
            itemCondition: "https://schema.org/NewCondition", shippingDetails: SHIP, hasMerchantReturnPolicy: RETURNS } }; }) };
  } else if (p.price) {
    const vs = variantsOf(p).filter(v => v.price), e = vs.length === 1 ? eanOk(p, vs[0]) : undefined;
    prodLd = { "@context": "https://schema.org", "@type": "Product", name: p.name, image: imgs, description: ldDesc, sku: p.code || p.id, ...(e ? { gtin: e } : {}), ...ldBrand, ...ldCat,
      ...(cols.length ? { color: cols.slice(0, 10).join(", ") } : {}), ...(p.sizes.length ? { size: sizesTxt(p) } : {}),
      offers: { "@type": "Offer", price: p.price, ...offer, shippingDetails: SHIP, hasMerchantReturnPolicy: RETURNS } };
  }
  const ssr = `<div class="wrap ssr">
<nav aria-label="Kde sa nachádzaš">${cr.map(([n, u]) => `<a href="${u || "./"}">${esc(n)}</a>`).join(" › ")}</nav>
<h1>${esc(p.name)}</h1>
${p.lead ? `<p>${esc(p.lead)}</p>` : ""}
${p.img[0] ? `<img src="${esc(imgPath(p.img[0]))}" alt="${esc(p.name)}" width="600" height="600">` : ""}
<p>${priceT ? "Cena " + esc(priceT) + " s DPH" : "Cena na dopyt"}${p.brand ? " · " + esc(p.brand) : ""}</p>
${t.length ? `<ul>${t.slice(0, 12).map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
${p.sizes.length ? `<p>Veľkosti: ${esc(p.sizes.join(", "))}</p>` : ""}${cols.length ? `<p>Farby: ${esc(cols.join(", "))}</p>` : ""}
${vyberyOf(p).length ? `<p>Nájdete aj v: ${vyberyOf(p).map(([o, n]) => `<a href="${o}">${esc(n)}</a>`).join(", ")}</p>` : ""}
${p.rel?.length ? `<p>Súvisiace: ${p.rel.map(r => `<a href="${prodPath(r)}">${esc(P[r].name)}</a>`).join(", ")}</p>` : ""}
</div>`;
  return page("produkt", {
    title, desc, url, flags: { DAMI_PID: p.id, ...(vyberyOf(p).length ? { DAMI_VYB: vyberyOf(p) } : {}), ...(extras[p.id] ? { DAMI_FULL: { id: p.id, ...extras[p.id] } } : {}) }, og: { type: "product", title: p.name, image: imgs[0] },
    head: SSR_CSS + (prodLd ? ld(prodLd) : "") + ld(crumbsLd([...cr, [p.name, url]])),
    body: s => s.replace("<main data-page></main>", `<main data-page>${ssr}</main>`),
  });
}

/* ---------- kategórie ---------- */
/* názvy sekcií podľa toho, ako ich ľudia hľadajú (zhodné s nadpisom na stránke) */
const TEXTY = JSON.parse(fs.readFileSync(path.join(__dirname, "texty-kategorii.json"), "utf8"));
const TEXTY_SUBOR = JSON.parse(JSON.stringify(TEXTY));
/* SEO texty stránok z adminu (web_obsah stranka, kľúč = adresa bez lomiek, „domov“ = hlavná stránka) */
for (const [k, o] of Object.entries(OB.stranka || {})) { if (k === "domov" || Object.values(STATIC).includes(k + "/")) continue;
  const t = { ...(TEXTY[k] || {}), ...plne(o) }; if (t.title && t.desc) TEXTY[k] = { h2: "", text: [], ...t }; }
const SEC_NAME = { gastro: "Gastro a kuchárske oblečenie", pracovne: "Pracovné odevy", obuv: "Pracovná a bezpečnostná obuv", doplnky: "Doplnky a ochranné pomôcky" };
function catList(key) {
  if (D.sections[key]) return D.products.filter(p => inSec(p, key));
  if (key === "all") return D.products;
  return (D.cats[key]?.products || []).map(id => P[id]).filter(Boolean);
}
/* „od X €“ v titulkoch a popisoch: z tovaru, ktorý má dodávateľ na sklade (doprodaj s nulovým skladom by ukazoval nereálnu cenu);
   vlastné produkty bez údajov o sklade sa berú ako dostupné */
const naSklade = p => { const vr = (p.colors || []).flatMap(c => Object.values(c.vr || {})); return !vr.length || vr.some(v => v[1] > 0); };
const minCena = ps => { const a = ps.filter(naSklade), b = a.length ? a : ps; return b.length ? Math.min(...b.map(p => p.price)) : 0; };
/* nadmerné veľkosti odevov: 4XL a viac, číselné 68 – 82 (pri CXS je 64 – 66 ešte 3XL; detské 110 – 170 cm sa nepočítajú) */
const VELKA = s => /^(3XL\/)?[4-8]XL\b/i.test(s) || /^XXXXX?L$/i.test(s) || (+s >= 68 && +s <= 82);
const VELKE_KAT = new Set(["pracovne", "pracovne-odevy", "nohavice", "do-pasa", "na-traky", "bundy", "zimne-bundy", "sotshellove-bundy", "tricka-kosele-polokosele", "mikiny", "kratasy", "bluzy", "vesty", "reflexne-odevy"]);
/* výbery: vstupné stránky na hľadania, ktoré nepokrýva jedna kategória (dáta zo Search Console); produkty vyberá podmienka nižšie */
const VYBERY = [
  ["damske-pracovne-odevy", "pracovne", "Dámske pracovné odevy", "– nohavice, montérky, bundy, tričká a mikiny v dámskom strihu",
    p => /dámsk|damsk|\bwomen|\blady|\bladies/i.test(p.name)],
  ["biele-nohavice", "all", "Biele nohavice", "– kuchárske, zdravotnícke aj pracovné",
    p => p.cats.some(k => /nohavice|do-pasa|na-traky/.test(k)) && !/sukň|legín|tepl|blúz|bluz|rondon|tričk|polo/i.test(p.name) && (/biel/i.test(p.name) || /^(biela|biely|white)$/i.test(p.colors?.[0]?.n || ""))],
  ["pruzkovane-nohavice", "kucharske-nohavice", "Prúžkované kuchárske nohavice", "– pepito a prúžok, na gumu aj do pása",
    p => p.cats.includes("kucharske-nohavice") && (/prúžk|pruzk|pepito/i.test(p.name) || /^pepito$/i.test(p.colors?.[0]?.n || ""))],
  ["nohavice-na-gumu", "all", "Nohavice na gumu", "– kuchárske a zdravotnícke, dámske aj pánske",
    p => (p.sec.includes("gastro") || p.sec.includes("zdravotnictvo")) && (p.cats.some(k => /nohavice/.test(k)) || /nohavic/i.test(p.name)) && !/sukň|blúz|rondon|set|\+/i.test(p.name)
      && (/gum/i.test(p.name) || /gum[ao]u? v páse|na gumu|elastick[ýé]m? pás|pás (je )?(na|s) gum|gumou v páse|do gumy|v páse guma|guma v (zadnej časti|páse)/i.test(popisTxt(p)))],
  ["polokosele-s-dlhym-rukavom", "tricka-kosele-polokosele", "Polokošele s dlhým rukávom", "– pánske, dámske aj výstražné",
    p => /polo/i.test(p.name) && /dlh|dl\.\s?r|\bLS\b/i.test(p.name)],
  ["akcie", "all", "Akcie a zľavy", "– oblečenie a obuv so zníženou cenou",
    p => p.price > 0 && p.was > p.price],
  ["zateplene-vesty", "vesty", "Zateplené a zimné vesty", "– pánske aj dámske, prešívané, softshellové a fleecové",
    p => /zateplen|zimn|prešív|presiv|hybrid|softshell|fleece|podšit|kožuš/i.test(p.name + " " + (p.desc || "").slice(0, 300))],
  ["polokosele", "tricka-kosele-polokosele", "Polokošele", "– pánske, dámske, detské aj výstražné",
    p => /polokoše|polo tričko/i.test(p.name) && !/mikin/i.test(p.name)],
  ["zdravotnicke-bluzy", "zdravotnictvo", "Zdravotnícke blúzy", "– lekárske blúzy, plášte, tuniky a tričká, dámske aj pánske",
    p => p.cats.includes("zdrav-bluzy")],
  ["zdravotnicke-nohavice", "zdravotnictvo", "Zdravotnícke nohavice", "– biele aj farebné, dámske aj pánske, na gumu aj 3/4",
    p => p.cats.includes("zdrav-nohavice")],
  ["zdravotnicka-obuv", "zdravotnictvo", "Zdravotnícka obuv", "– biele šľapky, nazúvaky, sandále aj poltopánky",
    p => p.cats.includes("zdrav-obuv")],
  ["damske-polokosele", "tricka-kosele-polokosele", "Dámske polokošele", "– v užšom dámskom strihu, s krátkym aj dlhým rukávom",
    p => /polokoše|polo tričko/i.test(p.name) && /d[aá]msk|lady|women/i.test(p.name) && !/mikin/i.test(p.name)],
];
const SUVIS = { "kucharske-nohavice": ["nohavice-na-gumu", "biele-nohavice", "pruzkovane-nohavice"], "zdrav-nohavice": ["nohavice-na-gumu", "biele-nohavice"], nohavice: ["biele-nohavice"],
  "tricka-polokosele": ["polokosele", "damske-polokosele", "polokosele-s-dlhym-rukavom"], vesty: ["zateplene-vesty"] };
/* časté otázky pod textom kategórie (texty-kategorii.json → faq: [[otázka, odpoveď]]); posledná otázka o doprave a vrátení je spoločná,
   fakty z obchodných podmienok (osobný odber zadarmo, Packeta 3,90 €, na adresu 6,90 €, nad 60 € zadarmo, vrátenie do 14 dní) */
const FAQ_DOPRAVA = ["Koľko stojí doprava a dá sa tovar vrátiť?", "Osobný odber v predajni v Piešťanoch je zadarmo. Packeta na výdajné miesto alebo do Z-BOXu stojí 3,90 €, na adresu 6,90 €, pri nákupe nad 60 € je doprava zadarmo. Tovar kúpený cez e-shop môžete vrátiť do 14 dní bez udania dôvodu, podrobnosti sú v [obchodných podmienkach](obchodne-podmienky/)."];
const faqHtml = (T, fill) => !T?.faq?.length ? "" : `<div class="kfaq"><h2>Časté otázky</h2>${[...T.faq, FAQ_DOPRAVA].map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${mdLink(esc(fill(a)))}</p></details>`).join("")}</div>`;
const velkeOdkaz = (key, filt) => {
  if (filt) return "";
  const l = [...(VELKE_KAT.has(key) ? [["nadmerne-velkosti", "Nadmerné veľkosti 4XL až 7XL"], ["damske-pracovne-odevy", "Dámske pracovné odevy"]] : []),
    ...(SUVIS[key] || []).map(o => [o, VYBERY.find(v => v[0] === o)[2]])];
  return l.length ? `<p class="ktext__tr">Pozrite aj: ${l.map(([o, t]) => `<a href="${o}/">${esc(t)}</a>`).join(", ")}</p>` : "";
};

/* hlavná fotka hlavičky kategórie (LCP): rovnaký výber ako v kategoria.html (najlacnejší vlastný produkt s čistou fotkou),
   aby ju prehliadač začal sťahovať hneď a nečakal na katalóg; sekcie majú pevnú grafiku, „všetky produkty“ hlavičku bez fotky */
const CLEAN_MAP = (() => { const w = {}; try { require("vm").runInNewContext(fs.readFileSync(path.join(V2, "js/packshots.js"), "utf8"), { window: w }); } catch {} return w.DAMI_CLEAN || {}; })();
const cleanOf = p => CLEAN_MAP[p.id] != null ? p.img[CLEAN_MAP[p.id]] : null;
function heroPreload(key, sec, pred) {
  const isSec = !!D.sections[key];
  if (key === "all" || !sec || (isSec && !pred)) return "";
  const own = p => !p.id.includes("zdravotnick") || sec === "zdravotnictvo";
  const ps0 = D.products.filter(p => inSec(p, sec) && (!pred || pred(p)) && (isSec || p.cats.includes(key)) && p.price > 0 && own(p)).sort((x, y) => x.price - y.price);
  const ps = ps0.some(naSklade) ? ps0.filter(naSklade) : ps0;
  const pr = ps.find(cleanOf) || ps[0]; if (!pr) return "";
  return `<link rel="preload" as="image" href="${esc(imgPath(cleanOf(pr) || pr.img[0]))}" fetchpriority="high">`;
}

/* v textoch kategórií odkaz zápisom [text](adresa/) – len interné adresy z malých písmen, číslic a pomlčiek */
const mdLink = h => h.replace(/\[([^\]]+)\]\(([a-z0-9][a-z0-9\-\/]*)\)/g, (m, t, u) => `<a href="${u}">${t}</a>`);
function catPage(key, out, { name, robots, trieda, velke, vyber } = {}) {
  const list = catList(key).filter(p => (!trieda || trMa(p, trieda)) && (!velke || p.sizes.some(VELKA)) && (!vyber || vyber.pred(p))), priced = list.filter(p => p.price);
  const nm = name || (trieda && trNazov(trieda)) || SEC_NAME[key] || D.cats[key]?.name || key;
  const min = minCena(priced);
  const bc = new Map(); list.forEach(p => p.brand && bc.set(p.brand, (bc.get(p.brand) || 0) + 1));
  const brands = [...bc].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
  const T = TEXTY[out.replace(/\/$/, "")], fill = t => t.replace(/\{n\}/g, list.length).replace(/\{od\}/g, min ? eur(min) : "").replace(/\{znacky\}/g, brands.slice(0, 3).join(", "));
  const title = T ? fill(T.title) : `${nm} | DAMI pracovné odevy Piešťany`;
  const desc = T ? cut(fill(T.desc), 160) : cut(`${nm}: ${list.length} produktov${min ? " od " + eur(min) : ""}${brands.length ? ", značky " + brands.join(", ") : ""}. Vyskúšanie v predajni v Piešťanoch, doprava 3,90 €.`, 158);
  const sec = D.sections[key] ? key : sectionOf(key);
  const cr = [["Domov", ""]]; if (sec && sec !== key) cr.push([D.sections[sec].name, catPath(sec)]);
  const filt = trieda || velke || vyber;
  if (filt && sec && sec !== key) cr.push([D.cats[key].name, key + "/"]); if (filt && sec === key) cr.push([D.sections[sec].name, catPath(sec)]); cr.push([nm, out]);
  const top = list.slice(0, 48);
  const itemLd = { "@context": "https://schema.org", "@type": "ItemList", numberOfItems: list.length, itemListElement: top.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(prodPath(p.id)), name: p.name })) };
  const h1 = (!filt && !D.sections[key] && T && T.h1) || nm; /* H1 s hľadaným výrazom („Pracovné nohavice na traky“), názov v menu ostáva krátky */
  const hero = `<div class="ssr"><h1>${esc(h1)}</h1><p>${list.length} produktov${min ? " od " + esc(eur(min)) : ""}</p></div>`;
  /* v HTML odkazy na všetky produkty podkategórie (ďalšie strany sa načítavajú skriptom, Google by sa k nim nedostal);
     sekcie a „všetky produkty“ len prvých 48, ich produkty majú odkaz z podkategórie */
  const maStranku = k => catKeys.some(([x]) => x === k) && !D.sections[k];
  const vsetky = key === "all" || key === "oblubene" ? top
    : D.sections[key] ? [...new Set([...top, ...list.filter(p => !p.cats.some(maStranku))])] : list;
  const grid = vsetky.map(p => `<a class="ssr" href="${prodPath(p.id)}">${esc(p.name)}${p.price ? " – " + esc((p.priceMax > p.price ? "od " : "") + eur(p.price)) : ""}</a>`).join("\n");
  return page("kategoria", {
    title, desc, url: out, robots, flags: { DAMI_CAT: key, ...(h1 !== nm ? { DAMI_H1: h1 } : {}), ...(trieda ? { DAMI_TRIEDA: trieda } : {}), ...(velke ? { DAMI_VELKE: 1 } : {}), ...(vyber ? { DAMI_VYBER: { n: nm, t: vyber.tail, ids: list.map(p => p.id) } } : {}) }, og: { image: top[0]?.img[0] ? imgAbs(top[0].img[0]) : "" },
    head: heroPreload(key, sec, filt ? p => (!trieda || trMa(p, trieda)) && (!velke || p.sizes.some(VELKA)) && (!vyber || vyber.pred(p)) : null) + SSR_CSS + ld(crumbsLd(cr)) + (key === "all" && !vyber ? "" : ld(itemLd)),
    body: s => s.replace('<section class="wrap khd" data-hero></section>', `<section class="wrap khd" data-hero>${hero}</section>`)
      .replace('<div class="pgrid kgrid" data-grid></div>', `<div class="pgrid kgrid" data-grid>${grid}</div>`)
      .replace(/(\s*<div class="wrap"><a class="kstrip")/, T && T.text && T.text.length ? `\n  <section class="wrap ktext"><h2>${esc(T.h2)}</h2>${T.text.map(p => `<p>${mdLink(esc(fill(p)))}</p>`).join("")}${T.tab ? `<table class="ktab"><thead><tr>${T.tab.head.map(h => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${T.tab.rows.map(r => `<tr>${r.map((c, i) => i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`).join("")}</tr>`).join("")}</tbody></table>${T.tab.pozn ? `<p class="ktab__n">${mdLink(esc(T.tab.pozn))}</p>` : ""}` : ""}${trOdkazy(key, trieda)}${velkeOdkaz(key, filt)}${faqHtml(T, fill)}</section>$1` : "$1"),
  });
}

/* ---------- výstup ---------- */
/* vyprázdni výstup (samotný priečinok nechá – môže v ňom bežať lokálny server) */
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT).filter(f => f !== ".vercel")) fs.rmSync(path.join(OUT, f), { recursive: true, force: true });
/* súbory: css, js, img z v2 do koreňa; assets a dáta katalógu */
const copy = (from, to, filter) => fs.cpSync(path.join(ROOT, from), path.join(OUT, to), { recursive: true, filter });
copy("v2/css", "css"); copy("v2/img", "img");
copy("v2/js", "js");
for (const [f, code] of Object.entries(extracted)) write(f, code);
for (const f of fs.readdirSync(path.join(OUT, "js")).filter(f => f.endsWith(".js"))) {
  const p = path.join(OUT, "js", f); fs.writeFileSync(p, links(up(fs.readFileSync(p, "utf8"))));
}
for (const d of ["css", "img", "gen", "p", "social", "u"]) if (fs.existsSync(path.join(ROOT, "assets", d))) copy("assets/" + d, "assets/" + d);
copy("data", "data", src => !/\.(py|md|csv|txt)$/i.test(src) && !/[\\/](catalog[a-z-]*|feed-loader|nazvy)\.js$/.test(src) && !/[\\/]catalog(\.backup)?\.json$/.test(src));
write("data/katalog.js", katalogJs);
{ let n = 0; for (const p of D.products) { if (!p.detail) continue; const f = path.join(OUT, p.detail.replace(/^\.\.\//, "")); if (!fs.existsSync(f)) continue;
    const d = JSON.parse(fs.readFileSync(f, "utf8")), t = prelozT(d.t); if (t.some((x, i) => x !== d.t[i])) { d.t = t; fs.writeFileSync(f, JSON.stringify(d)); n++; } }
  console.log("preložené popisy Červy:", n); }
for (const [id, x] of Object.entries(extras)) write(`data/p/${id}.json`, JSON.stringify(x));
/* cenník pre server objednávok (dami-shop) – už s akciami z adminu, aby košík účtoval to isté, čo ukazuje web
   (rovnaký tvar ako tools/katalog_dump.cjs ceny) */
{ const items = {};
  for (const p of D.products) { const it = { n: p.name, b: p.brand || "", p: p.price || 0, s: p.sizes || [], img: p.img[0] || "" };
    if (p.colors && p.colors[0] && p.colors[0].vr) it.c = Object.fromEntries(p.colors.map(c => [c.n || "", c.vr])); else it.f = (p.colors || []).map(c => c.n).filter(Boolean);
    items[p.id] = it; }
  const alias = {}; for (const [a, b] of Object.entries(D.alias || {})) if (!items[a] && items[b]) alias[a] = b;
  write("data/ceny.json", JSON.stringify({ gen: new Date().toISOString(), items, alias })); }
/* pre admin: hodnoty z feedov pred úpravami, zoznam kategórií a čo je práve zverejnené */
write("data/admin/zaklad.json", JSON.stringify({ gen: new Date().toISOString(), p: D.ZAKLAD,
  ...D.ZAKLAD_KAT }));
write("data/admin/popisy.json", JSON.stringify(D.ZAKLAD_POPIS));
/* pôvodné SEO texty zo súborov (build/texty-*.json, <title> šablón) – admin ich ukáže, kým ich Danco neprepíše */
write("data/admin/texty.json", JSON.stringify({ produkty: Object.fromEntries(Object.entries(TEXTY_P_SUBOR).filter(([k]) => k[0] !== "_")),
  kategorie: Object.fromEntries(Object.entries(TEXTY_SUBOR).filter(([k]) => k[0] !== "_")),
  stranky: Object.fromEntries(Object.entries(STATIC).filter(([n]) => tpl[n]).map(([n, o]) => [n === "index" ? "domov" : o.replace(/\/$/, ""), {
    nazov: n, title: ((tpl[n].match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "").replace(/&amp;/g, "&"), desc: ((tpl[n].match(/<meta name="description" content="([^"]*)"/) || [])[1] || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"') }])) }));
write("data/obsah-verzia.json", JSON.stringify({ gen: new Date().toISOString(), verzia: OB.verzia || null, ...(D.OBSAH_STAT || {}) }));

const sitemap = [];
const add = (u, pr, imgs) => sitemap.push([u, pr, imgs]);

/* statické stránky */
for (const [name, out] of Object.entries(STATIC)) {
  const s0 = tpl[name]; if (!s0) continue;
  const SO = (OB.stranka || {})[name === "index" ? "domov" : out.replace(/\/$/, "")] || {};
  const title = SO.title ? esc(SO.title) : (s0.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "DAMI pracovné odevy";
  const desc = SO.desc ? esc(SO.desc) : (s0.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  const noidx = /<meta name="robots" content="noindex/.test(s0) || name === "kosik";
  let html = page(name, { title: title.replace(/&amp;/g, "&"), desc: desc.replace(/&amp;/g, "&").replace(/&quot;/g, '"'), url: out, robots: noidx ? "noindex,follow" : "index,follow" });
  /* predajňa: do schémy obchodu doplniť adresu stránky a fotku (s doménou ostrého webu) */
  /* domov: schéma firmy (logo do výsledkov Google, prepojenie s firemným profilom) a obrázok pre zdieľanie */
  if (name === "index") html = html.replace("</head>", ld({ "@context": "https://schema.org", "@type": "Organization", "@id": abs("#firma"), name: "DAMI pracovné odevy", alternateName: DAMI_NAZVY, legalName: "Adriána Piknová – DAMI",
    url: abs(""), logo: abs("img/logo-dami-512.png"), image: abs("img/predajna-ext-wide.webp"), telephone: "+421902482244", email: "damiobchod@gmail.com", vatID: "SK1020115734", taxID: "1020115734",
    address: { "@type": "PostalAddress", streetAddress: "Gaštanová 6396", postalCode: "921 01", addressLocality: "Piešťany", addressCountry: "SK" },
    sameAs: DAMI_PROFILY,
    hasMerchantReturnPolicy: RETURNS /* podmienky vrátenia aj na úrovni firmy (Google ich berie pre celý e-shop) */ })
    + `<meta property="og:image" content="${abs("img/predajna-ext-wide.webp")}">\n</head>`);
  /* zdravotníctvo: zoznam produktov už v HTML (ako pri kategóriách), inak by blúzy a šaty z tejto sekcie nemali odkaz zo žiadnej stránky */
  if (name === "zdravotnictvo") {
    const zl = D.products.filter(p => p.sec.includes("zdravotnictvo"));
    html = html.replace("</head>", SSR_CSS + ld({ "@context": "https://schema.org", "@type": "ItemList", numberOfItems: zl.length,
      itemListElement: zl.slice(0, 30).map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(prodPath(p.id)), name: p.name })) }) + "\n</head>")
      .replace('<div class="pgrid kgrid" data-grid></div>', `<div class="pgrid kgrid" data-grid>${zl.map(p => `<a class="ssr" href="${prodPath(p.id)}">${esc(p.name)}${p.price ? " – " + esc((p.priceMax > p.price ? "od " : "") + eur(p.price)) : ""}</a>`).join("\n")}</div>`);
  }
  /* tabuľky veľkostí: vložiť už do HTML (Google ich vidí bez skriptu), dáta z v2/js/velkosti.js */
  if (name === "velkosti") {
    const win = {}; require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "v2/js/velkosti.js"), "utf8"), { window: win });
    html = html.replace(/<div data-sz="(\w+)\.(\w+)"><\/div>/g, (m, a, b) => { const t = win.DAMI_SIZES?.[a]?.[b]; if (!t) return m;
      return `<div data-sz="${a}.${b}"><div class="sztab-wrap"><table class="sztab-t"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map((c, i) => `<td${i ? "" : ' class="sz"'}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="sztab-note">${esc(t.note)}</p></div>`; });
  }
  if (name === "predajna") html = html.replace('"@type":"ClothingStore",', `"@type":"ClothingStore","@id":"${abs("#predajna")}","url":"${abs(out)}","image":"${abs("img/predajna-ext-wide.webp")}","alternateName":${JSON.stringify(DAMI_NAZVY)},"parentOrganization":{"@id":"${abs("#firma")}"},`);
  write(out + "index.html", html);
  if (!noidx) add(out, name === "index" ? "1.0" : "0.6");
}

/* podstránky obuvi podľa triedy ochrany (filter kategórie s vlastnou adresou, titulkom a textom) */

function trOdkazy(key, trieda) {
  if (key !== "obuv" && !trieda && !TRIEDY_STR.some(([, k]) => k === key)) return "";
  const sub = key === "obuv" || trieda ? TRIEDY_STR : TRIEDY_STR.filter(([, k]) => k === key || k === "obuv");
  return `<p class="ktext__tr">Podľa triedy ochrany: ${sub.map(([o, k, t]) => t === trieda ? `<b>${esc(trNazov(t))}</b>` : `<a href="${o}/">${esc(trNazov(t))}</a>`).join(", ")}</p>`;
}

/* kategórie: sekcie pod starými adresami, podkategórie pod vlastnými (zdravotníctvo má jednu stránku s filtrami) */
const catKeys = [];
for (const [k, s] of Object.entries(D.sections)) if (k !== "zdravotnictvo") catKeys.push([k, catPath(k)]);
for (const k of Object.keys(D.cats)) if (!k.startsWith("zdrav-") && !ROOT_SEC[k] && D.cats[k].products.length) catKeys.push([k, k + "/"]);
for (const [k, out] of catKeys) { write(out + "index.html", catPage(k, out)); add(out, D.sections[k] ? "0.9" : "0.8"); }
for (const [o, k, t] of TRIEDY_STR) { write(o + "/index.html", catPage(k, o + "/", { trieda: t })); add(o + "/", "0.8"); }
write("nadmerne-velkosti/index.html", catPage("pracovne", "nadmerne-velkosti/", { velke: true, name: "Pracovné odevy v nadmerných veľkostiach" })); add("nadmerne-velkosti/", "0.8");
for (const [o, k, name, tail, pred] of VYBERY) { if (!catList(k).some(pred)) { console.log("výber bez produktov, stránka sa nevytvorí:", o); continue; } write(o + "/index.html", catPage(k, o + "/", { name, vyber: { pred, tail } })); add(o + "/", "0.7"); }
write("produkty/index.html", catPage("all", "produkty/", { name: "Všetky produkty", robots: "noindex,follow" }));
write("oblubene/index.html", catPage("oblubene", "oblubene/", { name: "Obľúbené", robots: "noindex,follow" }));

/* značky: vlastná stránka pre každú značku s aspoň 5 produktmi */
const brandSlug = b => b.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const byBrand = new Map(); D.products.forEach(p => p.brand && byBrand.set(p.brand, [...(byBrand.get(p.brand) || []), p]));
const brandList = [...byBrand].filter(([, l]) => l.length >= 5).sort((a, b) => b[1].length - a[1].length);
for (const [b, list] of brandList) {
  const out = `znacka/${brandSlug(b)}/`, priced = list.filter(p => p.price), min = minCena(priced);
  const cc = new Map(); list.forEach(p => { const c = p.cats.find(k => D.cats[k] && !roots.includes(k) && !/^(muzi|zeny)$/.test(k)); if (c) cc.set(c, (cc.get(c) || 0) + 1); });
  const topC = [...cc].sort((a, c) => c[1] - a[1]).slice(0, 3).map(([c]) => { const n = D.cats[c]?.name || c; return n.charAt(0).toLowerCase() + n.slice(1); });
  const TB = TEXTY._znacky?.[b], fillB = t => t.replace(/\{n\}/g, list.length).replace(/\{od\}/g, min ? eur(min) : "");
  const title = TB ? fillB(TB.title) : `${b}${topC.length ? " – " + topC.slice(0, 2).join(", ") : ""} | DAMI Piešťany`;
  const desc = TB ? cut(fillB(TB.desc), 160) : cut(`${b} v DAMI: ${list.length} produktov${min ? " od " + eur(min) : ""}${topC.length ? " – " + topC.join(", ") : ""}. Predajňa v Piešťanoch, doprava 3,90 €.`, 158);
  const top = list.slice(0, 48);
  const html = page("kategoria", {
    title, desc, url: out, flags: { DAMI_CAT: "all", DAMI_BRAND: b }, og: { image: top[0]?.img[0] ? imgAbs(top[0].img[0]) : "" },
    head: SSR_CSS + ld(crumbsLd([["Domov", ""], ["Značky", "znacky/"], [b, out]])) + ld({ "@context": "https://schema.org", "@type": "ItemList", numberOfItems: list.length, itemListElement: top.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(prodPath(p.id)), name: p.name })) }),
    body: s => s.replace('<section class="wrap khd" data-hero></section>', `<section class="wrap khd" data-hero><div class="ssr"><h1>${esc(b)}</h1><p>${list.length} produktov</p></div></section>`)
      .replace('<div class="pgrid kgrid" data-grid></div>', `<div class="pgrid kgrid" data-grid>${top.map(p => `<a class="ssr" href="${prodPath(p.id)}">${esc(p.name)}</a>`).join("\n")}</div>`)
      .replace(/(\s*<div class="wrap"><a class="kstrip")/, TB?.text ? `\n  <section class="wrap ktext"><h2>${esc(TB.h2)}</h2>${TB.text.map(p => `<p>${esc(fillB(p))}</p>`).join("")}</section>$1` : "$1"),
  });
  write(out + "index.html", html); add(out, "0.6");
}
/* na stránke Značky odkazy na všetky stránky značiek */
{
  const f = path.join(OUT, "znacky/index.html");
  const links = `<section class="wrap ktext ballx"><h2>Všetky značky v našej ponuke</h2><p>${brandList.map(([b, l]) => `<a href="znacka/${brandSlug(b)}/">${esc(b)}</a> <small>(${l.length})</small>`).join(" · ")}</p></section>`;
  fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace(/(\s*<\/main>)/, "\n" + links + "$1"));
}

/* produkty */
const prods = LIMIT ? D.products.slice(0, LIMIT) : D.products;
for (const p of prods) { write(prodPath(p.id) + "index.html", productPage(p)); add(prodPath(p.id), "0.7", p.img.slice(0, 3).map(imgAbs)); }

/* staré adresy prototypu (produkt.html?p=, kategoria.html?c=) presmerujeme na nové */
const fallback = (code) => `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Presmerovanie | DAMI</title>
<script>(()=>{const q=new URLSearchParams(location.search),h=location.hash;${code}})();</script></head><body><p><a href="/">DAMI pracovné odevy</a></p></body></html>`;
write("produkt.html", fallback(`const id=q.get("p");q.delete("p");const r=q.toString();location.replace(id?"/p/"+encodeURIComponent(id)+"/"+(r?"?"+r:"")+h:"/");`));
const SEC_JS = JSON.stringify(SEC_PATH);
write("kategoria.html", fallback(`const S=${SEC_JS},c=q.get("c")||"all";q.delete("c");const r=q.toString();const p=c==="all"?"produkty":c==="zdravotnictvo"?"zdravotnictvo":/^zdrav-/.test(c)?"zdravotnictvo":S[c]||c;location.replace("/"+p+"/"+(/^zdrav-/.test(c)?"?k="+c:r?"?"+r:"")+(h||(/^zdrav/.test(c)?"#vsetko":"")));`));

/* 404: šablóna produktu bez produktu ukáže „nenašli sme“ s odkazmi na kolekcie */
write("404.html", page("produkt", { title: "Stránku sme nenašli | DAMI pracovné odevy", desc: "Táto adresa neexistuje alebo sa zmenila.", url: null, robots: "noindex,follow", flags: { DAMI_PID: "-" } }));

/* sitemap + robots */
/* lastmod len pri skutočnej zmene obsahu: odtlačok stránky (bez verzií skriptov) sa porovná s posledným zostavením
   v tools/raw/seo/sitemap-lastmod.json (súkromné, mimo repa); Google dátum „vždy dnes“ ignoruje */
const LM_F = path.join(ROOT, `tools/raw/seo/sitemap-lastmod${NOINDEX ? "-nahlad" : ""}.json`); /* náhľad má iné HTML (noindex), vlastná evidencia */
const LM = (() => { try { return JSON.parse(fs.readFileSync(LM_F, "utf8")); } catch { return {}; } })();
const otlacok = u => { try { return require("crypto").createHash("md5").update(fs.readFileSync(path.join(OUT, u, "index.html"), "utf8").replace(/\?v=[0-9a-z]+/g, "")).digest("hex").slice(0, 12); } catch { return ""; } };
const lmNew = {};
for (const [u] of sitemap) { const h = otlacok(u), old = LM[u]; lmNew[u] = old && old[0] === h ? old : [h, TODAY]; }
if (!LIMIT) { fs.mkdirSync(path.dirname(LM_F), { recursive: true }); fs.writeFileSync(LM_F, JSON.stringify(lmNew)); }
write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${sitemap.map(([u, pr, imgs]) => `<url><loc>${esc(abs(u))}</loc><lastmod>${lmNew[u][1]}</lastmod><priority>${pr}</priority>${(imgs || []).filter(Boolean).map(i => `<image:image><image:loc>${esc(i)}</image:loc></image:image>`).join("")}</url>`).join("\n")}\n</urlset>\n`);
write("robots.txt", NOINDEX ? "User-agent: *\nDisallow: /\n" : `User-agent: *\nAllow: /\nDisallow: /kosik/\nDisallow: /oblubene/\nDisallow: /produkt.html\nDisallow: /kategoria.html\n\nSitemap: ${SITE}/sitemap.xml\n`);

/* presmerovania: staré adresy webu (build/presmerovania.json) + adresy prototypu */
const red = JSON.parse(fs.readFileSync(path.join(__dirname, "presmerovania.json"), "utf8"));
/* stará adresa, ktorá má znova vlastnú stránku (napr. /velkostne-tabulky/), sa nepresmeruje */
const vlastne = new Set(Object.values(STATIC).map(o => "/" + o));
/* ďalšie domény → hlavná damiodevy.sk (cesta ostáva, staré adresy sa potom presmerujú pravidlami nižšie);
   dami-pracovne-odevy.sk začne fungovať, až keď jej DNS vo Webnode nasmerujeme na Vercel */
const HLAVNA = "damiodevy.sk", DALSIE = ["www.damiodevy.sk", "odevydami.sk", "www.odevydami.sk", "usporapiestany.sk", "www.usporapiestany.sk", "dami-pracovne-odevy.sk", "www.dami-pracovne-odevy.sk"];
const rules = [...DALSIE.map(h => ({ source: "/:path*", has: [{ type: "host", value: h }], destination: `https://${HLAVNA}/:path*`, permanent: true })),
  ...red.pravidla.filter(r => !vlastne.has(r.z)).map(r => ({ source: r.z, destination: r.na, permanent: true })),
  ...Object.entries(STATIC).filter(([k]) => k !== "index").map(([k, v]) => ({ source: `/${k}.html`, destination: "/" + v, permanent: true })),
  { source: "/index.html", destination: "/", permanent: true },
  /* admin obchodu beží na dami-shop (admin.damiodevy.sk) */
  { source: "/admin", destination: "https://admin.damiodevy.sk/admin", permanent: false },
  { source: "/admin/", destination: "https://admin.damiodevy.sk/admin", permanent: false },
  { source: "/admin/:path*", destination: "https://admin.damiodevy.sk/admin/:path*", permanent: false },
  /* stránkovanie kategórií starého webu: /kategoria/p-xxxx/2/ */
  { source: "/:kat/(p-[^/]+)/(.*)", destination: "/:kat/", permanent: true }];
const vercel = { trailingSlash: true, redirects: rules,
  headers: [
    { source: "/data/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=3600" }] },
    { source: "/(img|assets)/(.*)", headers: [{ key: "Cache-Control", value: "public, max-age=604800" }] },
    ...(NOINDEX ? [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }] : []),
  ] };
write("vercel.json", JSON.stringify(vercel, null, 1));
/* Vercel s napojeným GitHubom (projekt dami-eshop-nahlad) zostavuje web sám pri každom pushi a po „Zverejniť“ v admine.
   Konfiguráciu číta z koreňa repa pred zostavením → rovnaké presmerovania zapíšeme aj tam (súbor je v gite, po zmene pravidiel commitnúť). */
if (!process.env.VERCEL && OUT === path.join(ROOT, "dist") && !LIMIT)
  fs.writeFileSync(path.join(ROOT, "vercel.json"), JSON.stringify({ $schema: "https://openapi.vercel.sh/vercel.json",
    buildCommand: "node build/admin-obsah.cjs && node build/staticke-stranky.cjs" + (NOINDEX ? " --noindex" : ""), outputDirectory: "dist", installCommand: "", framework: null, ...vercel }, null, 1) + "\n");
write(".vercelignore", ".env*\n.vercel\n");
write("_redirects", rules.filter(r => !r.has && !r.source.includes("(")).map(r => `${r.source} ${r.destination} 301`).join("\n") + "\n");

/* ---------- feed pre Google Nákupy (Merchant Center): každá farba × veľkosť = položka s vlastnou cenou ----------
   odkaz ?farba=<poradie>&vel=<veľkosť> na stránke rovno vyberie variant, takže cena na stránke sedí s feedom */
let items = [], nItems = 0, nEan = 0; const eanUse = [];
const detailOf = citajDetail;
for (const p of D.products) {
  if (!p.price) continue;
  const det = detailOf(p), t = det?.t?.length ? det.t : bullets(p);
  const descr = cut(([p.lead, t.map(s => s.replace(/[.\s]+$/, "")).join(". ")].filter(Boolean).join(" ") || p.name).replace(/\s+/g, " "), 4900);
  const type = crumbsOf(p).slice(1).map(c => c[0]).join(" > ");
  const base = imgAbs(p.img[0] || "");
  const colorImgs = c => { const ix = det?.c?.[c.k]; const src = det?.b?.length ? det.b : det?.g || []; return Array.isArray(ix) ? ix.map(i => src[i]).filter(Boolean) : []; };
  const vars = variantsOf(p);
  const group = vars.length > 1;
  for (const v of vars) {
    if (!v.price) continue;
    const cn = v.c?.n || "", imgs = v.c ? colorImgs(v.c) : [];
    const q = variantQ(p, v);
    const title = cut([p.name, cn && !p.name.toLowerCase().includes(cn.toLowerCase()) ? cn.toLowerCase() : "", v.sz && v.sz !== "uni" ? "veľ. " + v.sz : ""].filter(Boolean).join(", "), 150);
    const img = imgs[0] || base; if (!img) continue;
    items.push(`<item><g:id>${x(gid([p.id, v.ci >= 0 ? v.ci : "", v.sz].filter(s => s !== "").join("-")))}</g:id>${group ? `<g:item_group_id>${x(gid(p.id))}</g:item_group_id>` : ""}
<g:title>${x(title)}</g:title><g:description>${x(descr)}</g:description><g:link>${x(abs(prodPath(p.id)) + (q ? "?" + q : ""))}</g:link>
<g:image_link>${x(img)}</g:image_link>${(imgs.length ? imgs.slice(1, 6) : p.img.slice(1, 6).map(imgAbs)).map(i => `<g:additional_image_link>${x(i)}</g:additional_image_link>`).join("")}
<g:availability>${v.stock ? "in_stock" : "out_of_stock"}</g:availability><g:price>${v.price.toFixed(2)} EUR</g:price><g:condition>new</g:condition>
${p.brand ? `<g:brand>${x(p.brand)}</g:brand>` : `<g:brand>DAMI</g:brand>`}${(() => { const e = eanOf(p, v.c, v.sz); if (e) eanUse.push(e); return e ? `<g:gtin>${e}</g:gtin>` : ""; })()}${p.code ? `<g:mpn>${x(p.code)}</g:mpn>` : ""}${!p.code && !eanOf(p, v.c, v.sz) ? "<g:identifier_exists>no</g:identifier_exists>" : ""}
${cn ? `<g:color>${x(cn)}</g:color>` : ""}${v.sz && v.sz !== "uni" ? `<g:size>${x(v.sz)}</g:size>` : ""}${type ? `<g:product_type>${x(type)}</g:product_type>` : ""}
<g:shipping><g:country>SK</g:country><g:price>3.90 EUR</g:price></g:shipping></item>`);
  }
}
/* rovnaký EAN pri viacerých variantoch (chyba v dátach dodávateľa) Google zamietne – vtedy ho nedáme nikde */
const eanN = {}; eanUse.forEach(e => eanN[e] = (eanN[e] || 0) + 1);
items = items.map(it => it.replace(/<g:gtin>(\d+)<\/g:gtin>/, (m, e) => eanN[e] > 1 ? "" : (nEan++, m)));
nItems = items.length;
write("feed/google-nakupy.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>DAMI pracovné odevy</title><link>${abs("")}</link><description>Pracovné, gastro a zdravotnícke odevy a obuv</description>\n${items.join("\n")}\n</channel></rss>\n`);
items = null;

/* ---------- feed pre Heureka.sk: rovnaké varianty ako pre Google, formát SHOP/SHOPITEM ----------
   len tovar skladom (u nás alebo u dodávateľa); DELIVERY_DATE = horná hranica dodacej lehoty (ako na stránke produktu).
   Kategórie podľa stromu Heureky (heureka.sk/direct/xml-export/shops/heureka-sekce.xml). Doprava = pravidlá košíka (dami-shop pravidla.ts).
   Heureka: jeden dopravca len raz na produkt a pri viacerých službách tú, čo vozí domov → len PACKETA_DOMOV (výdajné miesta sa nastavia v administrácii Heureky). */
const HK = "Heureka.sk | ", HOP = "Dielňa, stavba, záhrada | Dielňa | Ochranné pomôcky | ", HPO = HOP + "Pracovné odevy | ";
const heurekaCat = p => {
  const c = p.cats, n = (p.name || "").toLowerCase(), has = k => c.includes(k);
  if (has("kucharske-nohavice")) return HPO + "Gastro odevy | Kuchárske nohavice";
  if (has("rondony-a-bluze") || has("kucharske-odevy") && /rondon|blúz|bluz/.test(n)) return HPO + "Gastro odevy | Kuchárske rondony";
  if (has("doplnky-k-obuvi")) return /ponož/.test(n) ? "Oblečenie, obuv a doplnky | Pánske oblečenie | Pánske ponožky" : /šnúr/.test(n) ? "Oblečenie, obuv a doplnky | Obuv | Doplnky k obuvi | Šnúrky" : "Oblečenie, obuv a doplnky | Obuv | Doplnky k obuvi | Vložky do topánok";
  if (c.some(k => /obuv|gumaky|s1-s1p|o1-o2/.test(k))) return HOP + "Pracovná obuv";
  if (has("rukavice")) return HPO + "Pracovné rukavice";
  if (has("ochrana-sluchu")) return HOP + "Ochranné slúchadlá";
  if (has("ochrana-oci")) return /štít|stit/.test(n) ? HOP + "Ochranné štíty" : HOP + "Ochranné okuliare";
  if (has("ochrana-hlavy")) return HOP + "Pracovné prilby";
  if (has("ochrana-dychania")) return "Zdravie | Ochrana dýchacích ciest | Respirátory";
  if (has("prva-pomoc")) return "Zdravie | Zdravotnícke potreby | Lekárničky";
  if (has("kombinezy") || /overal|kombinéz/.test(n)) return HPO + "Ochranné obleky a overaly";
  if (has("capice-siltovky") || has("capice")) return HPO + "Pracovné čiapky a šatky";
  if (/tričk|tricko|polokošeľ/.test(n)) return HPO + "Pracovné tričká";
  if (has("praca-vo-vyskach") || has("ochranne-pomocky")) return HOP.replace(/ \| $/, "");
  return HPO + "Ostatné pracovné odevy";
};
const leadDays = p => { const b = (p.brand || "").toLowerCase(), s = p.src || "";
  if (/batz|giblor/.test(b)) return 28; if (s === "cerva" || /artra|^dami/.test(b)) return 14; if (/^(canis|vm|malfini)$/.test(s) || /ardon|cxs|j[aä]ger/.test(b)) return 10; return 3; };
const hid = s => { const t = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^0-9A-Za-z_-]+/g, "-").replace(/^-|-$/g, "");
  return t.length <= 36 ? t : t.slice(0, 27) + "-" + require("crypto").createHash("md5").update(s).digest("hex").slice(0, 8); };
let hItems = []; const hEan = {};
for (const p of D.products) {
  if (!p.price) continue;
  const det = detailOf(p), t = det?.t?.length ? det.t : bullets(p);
  const descr = cut(([p.lead, t.map(s => s.replace(/[.\s]+$/, "")).join(". ")].filter(Boolean).join(" ") || p.name).replace(/\s+/g, " "), 4900);
  const cat = HK + heurekaCat(p), days = leadDays(p), base = imgAbs(p.img[0] || "");
  const colorImgs = c => { const ix = det?.c?.[c.k]; const src = det?.b?.length ? det.b : det?.g || []; return Array.isArray(ix) ? ix.map(i => src[i]).filter(Boolean) : []; };
  const vars = variantsOf(p), group = vars.length > 1;
  for (const v of vars) {
    if (!v.price || !v.stock) continue;
    const cn = v.c?.n || "", imgs = v.c ? colorImgs(v.c) : [], q = variantQ(p, v);
    const img = imgs[0] || base; if (!img) continue;
    const name = [p.name, cn && !p.name.toLowerCase().includes(cn.toLowerCase()) ? cn.toLowerCase() : "", v.sz && v.sz !== "uni" ? "veľ. " + v.sz : ""].filter(Boolean).join(", ");
    const e = eanOf(p, v.c, v.sz); if (e) hEan[e] = (hEan[e] || 0) + 1;
    const ship = v.price >= 60 ? 0 : null;
    hItems.push(`<SHOPITEM><ITEM_ID>${x(hid([p.id, v.ci >= 0 ? v.ci : "", v.sz].filter(s => s !== "").join("-")))}</ITEM_ID>${group ? `<ITEMGROUP_ID>${x(hid(p.id))}</ITEMGROUP_ID>` : ""}
<PRODUCTNAME>${x(cut(name, 200))}</PRODUCTNAME><PRODUCT>${x(cut(name, 200))}</PRODUCT><DESCRIPTION>${x(descr)}</DESCRIPTION>
<URL>${x(abs(prodPath(p.id)) + (q ? "?" + q : ""))}</URL><IMGURL>${x(img)}</IMGURL>${(imgs.length ? imgs.slice(1, 6) : p.img.slice(1, 6).map(imgAbs)).map(i => `<IMGURL_ALTERNATIVE>${x(i)}</IMGURL_ALTERNATIVE>`).join("")}
<PRICE_VAT>${v.price.toFixed(2)}</PRICE_VAT><MANUFACTURER>${x(p.brand || "DAMI")}</MANUFACTURER><CATEGORYTEXT>${x(cat)}</CATEGORYTEXT>${e ? `<EAN>${e}</EAN>` : ""}${p.code ? `<PRODUCTNO>${x(p.code)}</PRODUCTNO>` : ""}
${cn ? `<PARAM><PARAM_NAME>Farba</PARAM_NAME><VAL>${x(cn)}</VAL></PARAM>` : ""}${v.sz && v.sz !== "uni" ? `<PARAM><PARAM_NAME>Veľkosť</PARAM_NAME><VAL>${x(v.sz)}</VAL></PARAM>` : ""}
<DELIVERY_DATE>${days}</DELIVERY_DATE><DELIVERY><DELIVERY_ID>PACKETA_DOMOV</DELIVERY_ID><DELIVERY_PRICE>${ship ?? "6.90"}</DELIVERY_PRICE><DELIVERY_PRICE_COD>${ship === 0 ? "1.20" : "8.10"}</DELIVERY_PRICE_COD></DELIVERY></SHOPITEM>`);
  }
}
hItems = hItems.map(it => it.replace(/<EAN>(\d+)<\/EAN>/, (m, e) => hEan[e] > 1 ? "" : m));
write("feed/heureka.xml", `<?xml version="1.0" encoding="utf-8"?>\n<SHOP>\n${hItems.join("\n")}\n</SHOP>\n`);
console.log(`feed Heureka: ${hItems.length} položiek skladom`); hItems = null;

console.log(`feed Google Nákupy: ${nItems} položiek, s EAN ${nEan} | katalóg ${(katalogJs.length / 1024).toFixed(0)} kB, doplnky ${Object.keys(extras).length} súborov`);
console.log(`hotovo → ${path.relative(ROOT, OUT)} | ${prods.length} produktov, ${catKeys.length} kategórií, sitemap ${sitemap.length} adries, presmerovaní ${rules.length}${NOINDEX ? " | NÁHĽAD noindex" : ""}`);
