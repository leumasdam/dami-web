/* DAMI — porovnanie produktov.
   Tlačidlo „Porovnať“ na stránke produktu ([data-cmp="id"]), ikona v hlavičke s počtom a okno s tabuľkou
   (najviac 4 produkty) s návrhmi podobných produktov. Zoznam sa pamätá v prehliadači (localStorage „dami-cmp“).
   Parametre v tabuľke sa čítajú z popisu produktu (riadky „Kľúč hodnota“), nič sa nedomýšľa. */
(function () {
  const { D, P, ico, esc, eur, prodUrl, priceTxt, brandLabel, toast, store } = DAMI;
  const MAX = 4, KEY = "dami-cmp";
  const ids = () => store.get(KEY, []).filter(id => P[id]);
  const save = list => { store.set(KEY, list); sync(); };
  const has = id => ids().includes(id);

  /* ---------- parametre z popisu ---------- */
  const lines = p => p.desc.flatMap(d => String(d).split(/\n+/)).map(l => l.trim());
  /* staré popisy majú niekedy viac parametrov v jednom riadku („160 g/m2 Značka CXS“) – hodnota končí pred ďalším kľúčom */
  const NEXT = /\s+(?=(?:Značka|Kategória|Rozdelenie|Gramáž|Materiálové zloženie|Vrchný materiál|Normy|Farebnosť|Veľkosť|Výrobca|Bezpečnostné informácie|Reflexné doplnky|Podšívka|Sezóna)(?:\s|:|$))/;
  const spec = (p, keys) => {
    for (const l of lines(p)) {
      for (const k of keys)
        if ((l.startsWith(k + " ") || l.startsWith(k + ":")) && l.length < 220) return l.slice(k.length).replace(/^[:\s]+/, "").split(NEXT)[0];
    }
    return "";
  };
  /* dlhé vety dodávateľa (zvršok, podošva) sa v tabuľke skrátia na začiatok, poznámky v zátvorke idú preč */
  const cut = (t, n = 110) => { if (t.endsWith(":")) return ""; const i = t.indexOf(" ("); if (i > 11 && !t.slice(0, i).endsWith(":")) t = t.slice(0, i); return t.length > n ? t.slice(0, n).replace(/[\s,;–-]+\S*$/, "") + "…" : t; };
  const gsm = p => { const m = (spec(p, ["Gramáž"]) || lines(p).join(" ")).match(/\b(\d{2,3})\s*g\s*\/\s*m\s*[²2]/); return m ? m[1] + " g/m²" : ""; };
  const inStock = p => p.colors.some(c => c.vr && Object.values(c.vr).some(v => v[1]));
  /* trieda ochrany obuvi z názvu („… S3 SR“, „O2 FO“), ak ju popis neuvádza zvlášť */
  const pclass = p => {
    const st = spec(p, ["Stupeň ochrany"]); if (st) return st;
    const pv = spec(p, ["Prevedenie"]).match(/^(?:S[1-7B]|O[1-7B])[A-Z]*(?: [A-Z]{2,4}\b)*/); if (pv) return pv[0];
    return (p.name.match(/(?:^|[\s(-])((?:S[1-7]|SB|O[1-7]|OB)[A-Z]{0,2})(?=$|[\s,)]|[A-Z]*$)/) || [])[1] || "";
  };
  const ROWS = [
    ["Dostupnosť", p => p.colors[0]?.vr ? (inStock(p) ? "Skladom u dodávateľa" : "Momentálne nie je skladom") : ""],
    ["Materiál", p => esc(cut(spec(p, ["Materiálové zloženie", "Vrchný materiál", "Materiál", "Zloženie", "Zvršok"])))],
    ["Gramáž", p => esc(gsm(p))],
    ["Podšívka", p => esc(cut(spec(p, ["Podšívka"])))],
    ["Trieda ochrany", p => esc(pclass(p))],
    ["Špica", p => esc(spec(p, ["Špica"]))],
    ["Podošva", p => esc(cut(spec(p, ["Podošva"])))],
    ["Máčanie", p => esc(spec(p, ["Máčanie"]))],
    ["Určenie", p => esc(spec(p, ["Rozdelenie"]))],
    ["Sezóna", p => esc(spec(p, ["Sezóna"]))],
    ["Strih", p => esc(spec(p, ["Strih"]))],
    ["Veľkosti", p => p.sizes.length && p.sizes[0] !== "uni" ? esc(p.sizes.length > 1 ? `${p.sizes[0]} – ${p.sizes.at(-1)}` : p.sizes[0]) : ""],
    ["Farby", p => { const cs = p.colors.filter(c => c.n); return cs.length ? `<span class="cmp__sw">${cs.slice(0, 8).map(c => `<i title="${esc(c.n)}" style="background:${c.sw || (c.h.length > 1 ? `linear-gradient(135deg,${c.h[0]} 50%,${c.h[1]} 50%)` : c.h[0]) || "#d9d6d0"}"></i>`).join("")}${cs.length > 8 ? `<small>+${cs.length - 8}</small>` : ""}</span>` : ""; }],
    ["Pranie", p => esc(spec(p, ["Pranie na"]))],
    ["Normy", p => esc(cut(spec(p, ["Normy", "Norma", "Certifikáty"])))],
    ["Typ obuvi", p => esc(spec(p, ["Typ obuvi"]))],
    ["Logo na odev", p => esc(spec(p, ["Typ aplikácie"]))],
  ];

  /* návrhy na pridanie: podobné prvému porovnávanému (rovnaký výber ako tabuľka pod produktom),
     keď ich je málo, doplnia sa ďalšími z tej istej podkategórie. Ukazuje sa ich SUG, „Ukázať ďalšie“ pridá ďalších SUG. */
  const SUG = 8;
  let sugN = SUG;
  function suggest(list, n = sugN) {
    const base = list[0];
    if (!base || list.length >= MAX) return [];
    const have = new Set(list.map(p => p.id));
    const out = similar(base, n + list.length).filter(p => !have.has(p.id)).slice(0, n);
    if (out.length < n) {
      const roots = Object.values(D.sections).map(s => s.root);
      const cat = base.cats.find(k => D.cats[k] && !roots.includes(k));
      const seen = new Set(out.map(p => p.id));
      for (const id of cat ? D.cats[cat].products : []) {
        const x = P[id];
        if (!x || have.has(x.id) || seen.has(x.id) || !(x.price > 0) || !x.img.length) continue;
        seen.add(x.id); out.push(x);
        if (out.length === n) break;
      }
    }
    return out;
  }

  /* ---------- okno ---------- */
  let dlg;
  function ensure() {
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.className = "cmp";
    dlg.setAttribute("aria-label", "Porovnanie produktov");
    dlg.innerHTML = `<div class="cmp__hd"><h2>Porovnanie produktov</h2><button class="cmp__x" data-cmp-close aria-label="Zavrieť">${ico("x")}</button></div><div class="cmp__bd" data-cmp-body></div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
    return dlg;
  }
  function render() {
    if (!dlg) return;
    const list = ids().map(id => P[id]);
    const rows = ROWS.map(([label, fn]) => [label, list.map(fn)]).filter(([, vals]) => vals.some(Boolean));
    const all = suggest(list, sugN + 1), sug = all.slice(0, sugN);
    dlg.querySelector("[data-cmp-body]").innerHTML = list.length ? `
      <div class="cmp__scroll"><table class="cmp__t" style="--n:${list.length}">
        <colgroup><col class="lab">${list.map(() => "<col>").join("")}</colgroup>
        <thead><tr><td></td>${list.map(p => `<th scope="col"><div class="cmp__p">
          <a class="cmp__img" href="${prodUrl(p.id)}"><img src="${p.img[0]}" alt=""></a>
          <button class="cmp__rm" data-cmp-rm="${esc(p.id)}" aria-label="Odstrániť z porovnania: ${esc(p.name)}">${ico("x")}</button>
          <span class="cmp__brand">${esc(brandLabel(p))}</span>
          <a class="cmp__name" href="${prodUrl(p.id)}">${esc(p.name)}</a>
          <span class="cmp__price">${priceTxt(p)}</span></div></th>`).join("")}</tr></thead>
        <tbody>${rows.map(([label, vals]) => `<tr class="${list.length > 1 && vals.every(v => v === vals[0]) ? "is-same" : ""}"><th scope="row">${label}</th>${vals.map(v => `<td>${v || "–"}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      ${sug.length ? `<div class="cmp__add"><h3>${list.length > 1 ? "Pridať ďalší" : "S čím ho porovnať"}</h3><div class="cmp__sug">${sug.map(p => `<button class="cmp__s" data-cmp-add="${esc(p.id)}"><img src="${p.img[0]}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><em>${priceTxt(p)}</em></span></button>`).join("")}</div>${all.length > sugN ? `<button class="cmp__more" data-cmp-more>Ukázať ďalšie</button>` : ""}</div>` : ""}
      <div class="cmp__ft"><span>${list.length} z ${MAX} produktov</span><button class="cmp__clear" data-cmp-clear>Vymazať porovnanie</button></div>`
      : `<p class="cmp__empty">Zatiaľ nič neporovnávaš. Na stránke produktu klikni na „Porovnať“ a produkt sa pridá sem.</p>`;
  }
  function open() { sugN = SUG; ensure(); render(); if (!dlg.open) dlg.showModal(); Promise.all(ids().map(id => DAMI.loadDetail(P[id]))).then(render); }
  function add(id) {
    const list = ids();
    if (list.includes(id)) return true;
    if (list.length >= MAX) { toast(`Porovnať sa dajú najviac ${MAX} produkty`); return false; }
    save([...list, id]);
    return true;
  }

  /* ---------- porovnanie s podobnými priamo pod produktom ([data-simc] v produkt.html) ----------
     Tento produkt + 3 podobné v jednej tabuľke. Podobné = rovnaký druh tovaru v tej istej podkategórii,
     pri obuvi rovnaká trieda ochrany, rovnaké určenie (pánske/dámske) a čo najbližšia cena. */
  const KINDS = [["tielko", /tielk/], ["tricko", /tričk/], ["polokosela", /polokoš/], ["kosela", /koše[ľl]/], ["mikina", /mikin|sveter|fleece/], ["bunda", /bund|kabát|parka/],
    ["vesta", /vest/], ["traky", /nohavice.*(trak|náprs|lacl)|(trak|lacl).*nohavice/], ["kratasy", /kraťas|šortk/], ["nohavice", /nohavic|montérk|legín/],
    ["bluza", /blúz|rond[óo]n|kabátik|tunik/], ["plast", /plášť/], ["zastera", /záster/], ["kombineza", /kombinéz|overal/], ["ciapka", /čiapk|šiltovk|klobú|čapic|kukl/],
    ["rukavice", /rukavic/], ["sandale", /sandál/], ["cizmy", /čižm|gumák/], ["clenkova", /členkov/], ["poltopanky", /poltopánk/], ["obuv", /obuv|topánk|tenisk|šľapk|papuč|sabot/],
    ["ponozky", /ponožk/], ["okuliare", /okuliar/], ["prilba", /prilb/], ["dychanie", /respirátor|rúšk|polomask|mask[ay]\b|filter/], ["sluch", /chránič|zátk|slúchadl/], ["stielka", /stielk|vložk/]];
  const kindOf = p => { const n = p.name.toLowerCase(); const k = KINDS.find(([, re]) => re.test(n)); return k ? k[0] : n.split(" ")[0]; };
  /* opisné slová z názvu („kombinované“, „zimná“, „softshellová“, „krátky rukáv“); názvy modelov písané veľkými sa nerátajú */
  const words = p => new Set(p.name.split(/[\s,./()-]+/).filter(w => w.length > 3 && w !== w.toUpperCase() && !/\d/.test(w)).map(w => w.toLowerCase().slice(0, 6)));
  const gender = p => { const n = p.name.toLowerCase(); return /dámsk|lady|women/.test(n) ? "d" : /pánsk|\bmen\b/.test(n) ? "p" : /detsk|kids/.test(n) ? "k" : ""; };
  function similar(p, n = 3) {
    const roots = Object.values(D.sections).map(s => s.root);
    let cats = p.cats.filter(k => D.cats[k] && !roots.includes(k) && k !== "muzi" && k !== "zeny");
    if (!cats.length) cats = p.cats.filter(k => D.cats[k]);
    const pool = new Map();
    cats.forEach(k => D.cats[k].products.forEach(id => { const x = P[id]; if (x && x.id !== p.id && x.price > 0 && x.img.length) pool.set(x.id, x); }));
    const k0 = kindOf(p), g0 = gender(p), c0 = pclass(p).slice(0, 2), w0 = words(p);
    /* najužšia spoločná podkategória váži najviac (kuchárske nohavice ku kuchárskym, nie k montérkam) */
    const main = [...cats].sort((a, b) => D.cats[a].products.length - D.cats[b].products.length)[0];
    const scored = [...pool.values()].filter(x => kindOf(x) === k0).map(x => {
      let s = x.cats.filter(k => cats.includes(k)).length + (x.cats.includes(main) ? 3 : 0);
      s += Math.min(2, [...words(x)].filter(w => w0.has(w)).length) * 1.5;
      if (c0) s += pclass(x).slice(0, 2) === c0 ? 3 : -2;
      const g = gender(x);
      if (g0) s += g === g0 ? 2 : g ? -3 : 0;
      else s -= g === "k" || g === "d" ? 3 : 0;  /* k tovaru bez určenia nedávame detské ani čisto dámske */
      if (p.price > 0) s -= Math.min(4, Math.abs(Math.log(x.price / p.price)) * 3);
      if (x.brand === p.brand) s += .5;
      if (x.colors[0]?.vr) s += inStock(x) ? 1.5 : 1;  /* tovar z feedu má sklad a ceny podľa veľkosti, je s čím porovnávať */
      return [x, s];
    }).sort((a, b) => b[1] - a[1]);
    /* ten istý model vedený zvlášť po veľkostiach („… 3XL“, „… 4XL-5XL“) sa berie raz */
    const model = x => x.name.toLowerCase().replace(/\b(\d?x{0,3}[sl]|\d?xs|m)\b/g, "").replace(/[\s,–-]+/g, " ").trim();
    const out = [], seen = new Set([model(p)]);
    for (const [x] of scored) { const key = model(x); if (seen.has(key)) continue; seen.add(key); out.push(x); if (out.length === n) break; }
    return out;
  }
  async function inline(el, p) {
    const sim = similar(p);
    if (sim.length < 2) return;
    const list = [p, ...sim];
    await Promise.all(sim.map(x => DAMI.loadDetail(x)));
    const rows = ROWS.filter(([label]) => label !== "Logo na odev").map(([label, fn]) => [label, list.map(fn)]).filter(([, vals]) => vals.filter(Boolean).length >= 2);
    if (rows.length < 2) return;
    const diff = x => { if (!(p.price > 0)) return ""; const d = Math.round((x.price - p.price) * 100) / 100; return !d ? "rovnaká cena" : Math.abs(d) < .1 ? "takmer rovnaká cena" : `o ${eur(Math.abs(d))} ${d < 0 ? "lacnejšie" : "drahšie"}`; };
    el.innerHTML = `<h2>Porovnaj s podobnými</h2>
      <div class="simc__scroll"><table class="simc__t" style="--n:${list.length}">
        <colgroup><col class="lab">${list.map(() => "<col>").join("")}</colgroup>
        <thead><tr><td></td>${list.map((x, i) => `<th scope="col"${i ? "" : ' class="is-me"'}><div class="simc__p">
          ${i ? `<a class="simc__img" href="${prodUrl(x.id)}"><img src="${x.img[0]}" alt="" loading="lazy"></a>` : `<span class="simc__img"><img src="${x.img[0]}" alt=""></span>`}
          <span class="simc__brand">${i ? esc(brandLabel(x)) : "Tento produkt"}</span>
          ${i ? `<a class="simc__name" href="${prodUrl(x.id)}">${esc(x.name)}</a>` : `<span class="simc__name">${esc(x.name)}</span>`}
          <span class="simc__price">${priceTxt(x)}</span>${i ? `<span class="simc__diff">${diff(x)}</span>` : ""}</div></th>`).join("")}</tr></thead>
        <tbody>${rows.map(([label, vals]) => `<tr${vals.every(v => v === vals[0]) ? ' class="is-same"' : ""}><th scope="row">${label}</th>${vals.map((v, i) => `<td${i ? "" : ' class="is-me"'}>${v || "–"}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <button class="simc__all" data-simc-all>${ico("cmp")}<span>Upraviť porovnanie</span></button>`;
    el.hidden = false;
    /* „Upraviť porovnanie“ presunie túto štvoricu do veľkého porovnania, kde sa dá meniť */
    el.querySelector("[data-simc-all]").addEventListener("click", () => { save(list.map(x => x.id)); open(); });
  }
  function mountInline() {
    const el = document.querySelector("[data-simc]");
    if (!el || el.dataset.done || !window.PROD) return;
    el.dataset.done = 1;
    inline(el, window.PROD);
  }
  document.addEventListener("dami:product", mountInline);

  /* ---------- hlavička a tlačidlá ---------- */
  function sync() {
    const n = ids().length;
    document.querySelectorAll("[data-cmp-count]").forEach(e => { e.textContent = n; e.hidden = !n; });
    document.querySelectorAll("[data-cmp]").forEach(b => {
      const on = has(b.dataset.cmp);
      b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on);
      b.innerHTML = `${ico("cmp")}<span>${on ? "V porovnaní" : "Porovnať"}</span>`;
    });
  }
  const cartBtn = document.querySelector(".hdr__tools .tool--cart");
  if (cartBtn && !document.querySelector(".tool--cmp"))
    cartBtn.insertAdjacentHTML("beforebegin", `<button class="tool tool--cmp" data-open-cmp aria-label="Porovnanie produktov">${ico("cmp")}<span class="tool__badge" data-cmp-count hidden>0</span></button>`);

  document.addEventListener("click", e => {
    const t = e.target.closest("[data-cmp],[data-open-cmp],[data-cmp-rm],[data-cmp-add],[data-cmp-clear],[data-cmp-close],[data-cmp-more]");
    if (!t) return;
    if (t.dataset.cmp) { add(t.dataset.cmp); open(); }
    else if (t.matches("[data-open-cmp]")) open();
    else if (t.dataset.cmpRm) { save(ids().filter(id => id !== t.dataset.cmpRm)); render(); }
    else if (t.dataset.cmpAdd) { add(t.dataset.cmpAdd); render(); DAMI.loadDetail(P[t.dataset.cmpAdd]).then(render); }
    else if (t.matches("[data-cmp-more]")) { sugN += SUG; render(); }
    else if (t.matches("[data-cmp-clear]")) { save([]); render(); }
    else if (t.matches("[data-cmp-close]")) dlg?.close();
  });
  addEventListener("pageshow", e => { if (e.persisted) sync(); });
  sync();
  mountInline();
  if (location.hash === "#porovnanie") open();  /* odkaz, ktorý rovno otvorí porovnanie */
  DAMI.compare = { open, add, ids };
})();
