/* DAMI — porovnanie produktov.
   Tlačidlo „Porovnať“ na stránke produktu ([data-cmp="id"]), ikona v hlavičke s počtom a okno s tabuľkou
   (najviac 4 produkty) s návrhmi podobných produktov. Zoznam sa pamätá v prehliadači (localStorage „dami-cmp“).
   Parametre v tabuľke sa čítajú z popisu produktu (riadky „Kľúč hodnota“), nič sa nedomýšľa. */
(function () {
  const { D, P, ico, esc, prodUrl, priceTxt, brandLabel, toast, store } = DAMI;
  const MAX = 4, KEY = "dami-cmp";
  const ids = () => store.get(KEY, []).filter(id => P[id]);
  const save = list => { store.set(KEY, list); sync(); };
  const has = id => ids().includes(id);

  /* ---------- parametre z popisu ---------- */
  const lines = p => p.desc.flatMap(d => String(d).split(/\n+/)).map(l => l.trim());
  const spec = (p, keys) => {
    for (const l of lines(p)) {
      const low = l.toLowerCase();
      for (const k of keys) {
        const kk = k.toLowerCase();
        if ((low.startsWith(kk + " ") || low.startsWith(kk + ":")) && l.length < 220) return l.slice(k.length).replace(/^[:\s]+/, "");
      }
    }
    return "";
  };
  const ROWS = [
    ["Materiál", p => esc(spec(p, ["Materiálové zloženie", "Vrchný materiál", "Materiál", "Zloženie"]))],
    ["Gramáž", p => esc(spec(p, ["Gramáž"]))],
    ["Určenie", p => esc(spec(p, ["Rozdelenie"]))],
    ["Veľkosti", p => p.sizes.length ? esc(p.sizes.length > 1 ? `${p.sizes[0]} – ${p.sizes.at(-1)}` : p.sizes[0]) : ""],
    ["Farby", p => { const cs = p.colors.filter(c => c.n); return cs.length ? `<span class="cmp__sw">${cs.slice(0, 8).map(c => `<i title="${esc(c.n)}" style="background:${c.sw || (c.h.length > 1 ? `linear-gradient(135deg,${c.h[0]} 50%,${c.h[1]} 50%)` : c.h[0]) || "#d9d6d0"}"></i>`).join("")}${cs.length > 8 ? `<small>+${cs.length - 8}</small>` : ""}</span>` : ""; }],
    ["Pranie", p => esc(spec(p, ["Pranie na"]))],
    ["Normy", p => esc(spec(p, ["Normy", "Norma", "Certifikáty"]))],
    ["Prevedenie", p => esc(spec(p, ["Prevedenie", "Typ obuvi", "Podošva"]))],
    ["Logo na odev", p => esc(spec(p, ["Typ aplikácie"]))],
  ];

  /* podobné produkty: rovnaká podkategória ako prvý porovnávaný, najprv rovnaká značka a určenie */
  function suggest(list) {
    const base = list[0];
    if (!base || list.length >= MAX) return [];
    const roots = Object.values(D.sections).map(s => s.root);
    const cat = base.cats.find(k => D.cats[k] && !roots.includes(k));
    const have = new Set(list.map(p => p.id));
    const pool = (cat ? D.cats[cat].products.map(id => P[id]) : D.products.filter(p => p.sec[0] === base.sec[0]))
      .filter(p => p && !have.has(p.id) && p.price > 0 && p.img.length);
    const g = spec(base, ["Rozdelenie"]), kind = p => p.name.split(" ")[0].toLowerCase();
    /* najviac váži rovnaký druh (polokošeľa k polokošeli), potom značka a určenie */
    return [...new Set(pool)].map(p => [p, (kind(p) === kind(base) ? 4 : 0) + (p.brand === base.brand ? 2 : 0) + (g && spec(p, ["Rozdelenie"]) === g ? 1 : 0)])
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]);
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
    const sug = suggest(list);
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
      ${sug.length ? `<div class="cmp__add"><h3>${list.length > 1 ? "Pridať ďalší" : "S čím ho porovnať"}</h3><div class="cmp__sug">${sug.map(p => `<button class="cmp__s" data-cmp-add="${esc(p.id)}"><img src="${p.img[0]}" alt="" loading="lazy"><span><b>${esc(p.name)}</b><em>${priceTxt(p)}</em></span></button>`).join("")}</div></div>` : ""}
      <div class="cmp__ft"><span>${list.length} z ${MAX} produktov</span><button class="cmp__clear" data-cmp-clear>Vymazať porovnanie</button></div>`
      : `<p class="cmp__empty">Zatiaľ nič neporovnávaš. Na stránke produktu klikni na „Porovnať“ a produkt sa pridá sem.</p>`;
  }
  function open() { ensure(); render(); if (!dlg.open) dlg.showModal(); Promise.all(ids().map(id => DAMI.loadDetail(P[id]))).then(render); }
  function add(id) {
    const list = ids();
    if (list.includes(id)) return true;
    if (list.length >= MAX) { toast(`Porovnať sa dajú najviac ${MAX} produkty`); return false; }
    save([...list, id]);
    return true;
  }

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
    const t = e.target.closest("[data-cmp],[data-open-cmp],[data-cmp-rm],[data-cmp-add],[data-cmp-clear],[data-cmp-close]");
    if (!t) return;
    if (t.dataset.cmp) { add(t.dataset.cmp); open(); }
    else if (t.matches("[data-open-cmp]")) open();
    else if (t.dataset.cmpRm) { save(ids().filter(id => id !== t.dataset.cmpRm)); render(); }
    else if (t.dataset.cmpAdd) { add(t.dataset.cmpAdd); render(); DAMI.loadDetail(P[t.dataset.cmpAdd]).then(render); }
    else if (t.matches("[data-cmp-clear]")) { save([]); render(); }
    else if (t.matches("[data-cmp-close]")) dlg?.close();
  });
  addEventListener("pageshow", e => { if (e.persisted) sync(); });
  sync();
  if (location.hash === "#porovnanie") open();  /* odkaz, ktorý rovno otvorí porovnanie */
  DAMI.compare = { open, add, ids };
})();
