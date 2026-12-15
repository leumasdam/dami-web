/* DAMI – načítanie produktov z feedov dodávateľov (data/catalog-<dodávateľ>.js) do spoločného katalógu.
   Dátové súbory držia produkty v úspornom tvare a volajú DAMI_ADD_FEED(nastavenie, nahradené, produkty).
   Výsledný tvar je rovnaký ako pri ostatných produktoch + pre varianty: colors[].vr = { veľkosť: [cena s DPH, skladom 0/1] }.
   Musí sa načítať po data/catalog.js a pred js/dami.js. */
window.DAMI_ADD_FEED = function (cfg, repl, items) {
  var D = window.DAMI_DATA;
  if (!D) return;
  D.__feeds = D.__feeds || {};
  if (D.__feeds[cfg.src]) return;
  /* nové podkategórie: [kľúč, názov, sekcia] */
  (cfg.cats || []).forEach(function (c) {
    if (!D.cats[c[0]]) D.cats[c[0]] = { name: c[1], products: [] };
    var s = D.sections[c[2]];
    if (s && s.subs.indexOf(c[0]) < 0) s.subs.push(c[0]);
  });
  /* staré položky, ktoré feed nahrádza (staré adresy vedú na nový produkt) */
  D.products = D.products.filter(function (p) { return !repl[p.id]; });
  Object.keys(D.cats).forEach(function (k) { D.cats[k].products = D.cats[k].products.filter(function (id) { return !repl[id]; }); });
  D.alias = Object.assign(D.alias || {}, repl);
  items.forEach(function (m) {
    var colors = m.col.map(function (c) {
      var vr = {};
      c.s.forEach(function (s) { vr[m.sizes[s[0]]] = [s[1], s[2]]; });
      var o = { n: c.n, h: c.h || [], k: c.k || "", vr: vr };
      if (c.n && !o.h.length) o.sw = "#d9d6d0";
      return o;
    });
    var p = { id: m.id, name: m.name, brand: m.brand, price: m.lo, priceMax: m.hi, was: 0, colors: colors, sizes: m.sizes,
      img: [cfg.img + (m.f || m.code + ".webp")], cats: m.cats, sec: m.sec, desc: m.desc || [], code: m.code, src: cfg.src, gen: cfg.gen };
    if (m.d) p.detail = cfg.foto + m.code + ".json";
    if (m.z) p.big = [m.z];
    D.products.push(p);
    p.cats.forEach(function (c) { if (D.cats[c]) D.cats[c].products.push(p.id); });
  });
  D.__feeds[cfg.src] = items.length;
};
