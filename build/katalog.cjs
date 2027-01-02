/* Načíta katalóg webu (data/*.js) v Node rovnako ako prehliadač. Spoločné pre build skripty. */
const fs = require("fs"), path = require("path"), obsah = require("./obsah.cjs");
const ROOT = path.dirname(__dirname);
module.exports = function katalog() {
  const g = { document: { currentScript: null } }; g.window = g;
  const ctx = require("vm").createContext(g);
  for (const f of ["catalog.js", "catalog-extra.js", "catalog-malfini.js", "feed-loader.js", "catalog-vm.js", "catalog-cerva.js", "catalog-canis.js", "nazvy.js"]) {
    const p = path.join(ROOT, "data", f);
    if (fs.existsSync(p)) require("vm").runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f });
  }
  const D = g.DAMI_DATA;
  /* úpravy z adminu (data/obsah.json); základ pred nimi si pamätá D.ZAKLAD pre admin */
  const O = obsah.nacitaj(); D.ZAKLAD = obsah.zaklad(D); D.ZAKLAD_POPIS = obsah.zakladPopisy(D); D.ZAKLAD_KAT = { cats: Object.fromEntries(Object.entries(D.cats).map(([k, c]) => [k, c.name])), sec: Object.fromEntries(Object.entries(D.sections).map(([k, x]) => [k, { n: x.name, subs: [...(x.subs || [])] }])) }; obsah.aplikuj(D, O);
  D.P = Object.fromEntries(D.products.map(p => [p.id, p]));
  return D;
};
module.exports.ROOT = ROOT;
