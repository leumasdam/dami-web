/* Načíta katalóg webu (data/*.js) v Node rovnako ako prehliadač. Spoločné pre build skripty. */
const fs = require("fs"), path = require("path");
const ROOT = path.dirname(__dirname);
module.exports = function katalog() {
  const g = { document: { currentScript: null } }; g.window = g;
  const ctx = require("vm").createContext(g);
  for (const f of ["catalog.js", "catalog-extra.js", "catalog-malfini.js", "feed-loader.js", "catalog-vm.js", "catalog-cerva.js", "catalog-canis.js", "nazvy.js"]) {
    const p = path.join(ROOT, "data", f);
    if (fs.existsSync(p)) require("vm").runInContext(fs.readFileSync(p, "utf8"), ctx, { filename: f });
  }
  const D = g.DAMI_DATA; D.P = Object.fromEntries(D.products.map(p => [p.id, p]));
  return D;
};
module.exports.ROOT = ROOT;
