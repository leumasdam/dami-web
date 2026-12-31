/* DAMI — tabuľky veľkostí výrobcov (prepísané z ich oficiálnych tabuliek, 28. 12. 2026):
   CANIS: canis.sk/tabulka-velkosti (obrázky tabuliek tel. rozmerov, rukavíc a obuvi)
   ČERVA: cerva.com/sk/sk/k-stiahnutiu/a/p-55#sizes
   MALFINI má tabuľku pri každom produkte vo feede (PDF, p.sizeChart), VM Footwear má tabuľku len ako obrázok (odkaz v produkt.html), ARDON z ardon.cz/velikostni-tabulky.
   DAMI.sizeTable(p) vráti HTML tabuľky pre produkt alebo "" (vtedy sa ukáže len zoznam veľkostí). */
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const T = (head, rows, note) => ({ head, rows, note });

  /* CANIS: písmenová veľkosť = dve číselné (S = 44 a 46 …), rozmery v cm */
  const CANIS = {
    panske: T(["Veľkosť", "Číslo", "Obvod hrude", "Obvod pása", "Obvod bokov", "Obvod krku"], [
      ["S", "44", "84–88", "74–78", "88–92", "37"], ["S", "46", "88–92", "78–82", "92–96", "38"],
      ["M", "48", "92–96", "82–86", "96–100", "39"], ["M", "50", "96–100", "86–90", "100–104", "40"],
      ["L", "52", "100–104", "90–94", "104–108", "41"], ["L", "54", "104–108", "94–98", "108–112", "42"],
      ["XL", "56", "108–112", "98–102", "112–116", "43"], ["XL", "58", "112–116", "102–107", "116–120", "44"],
      ["2XL", "60", "116–120", "107–112", "120–124", "45"], ["2XL", "62", "120–124", "112–117", "124–128", "46"],
      ["3XL", "64", "124–128", "117–122", "128–132", "47"], ["3XL", "66", "128–132", "122–127", "132–136", "48"],
      ["4XL", "68", "132–136", "127–132", "136–140", "49"], ["4XL", "70", "136–140", "132–137", "140–144", "50"],
      ["5XL", "72", "140–144", "137–142", "144–148", "51"], ["5XL", "74", "144–148", "142–147", "148–152", "52"],
      ["6XL", "76", "148–152", "147–152", "152–156", "53"], ["6XL", "78", "152–156", "152–157", "156–160", "54"],
      ["7XL", "80", "156–160", "157–162", "160–164", "55"], ["7XL", "82", "160–164", "162–167", "164–168", "56"],
    ], "Pánske telesné rozmery v cm pre výšku 170, 182 a 194 cm. Tabuľka výrobcu CANIS (CXS)."),
    damske: T(["Veľkosť", "Číslo", "Obvod hrude", "Obvod pása", "Obvod bokov"], [
      ["XS", "34", "76–80", "60–64", "82–86"], ["XS", "36", "80–84", "64–68", "86–90"],
      ["S", "38", "84–88", "68–72", "90–94"], ["S", "40", "88–92", "72–76", "94–98"],
      ["M", "42", "92–96", "76–80", "98–102"], ["M", "44", "96–100", "80–84", "102–106"],
      ["L", "46", "100–104", "84–88", "106–110"], ["L", "48", "104–108", "88–92", "110–114"],
      ["XL", "50", "108–112", "92–96", "114–118"], ["XL", "52", "112–116", "96–100", "118–122"],
      ["2XL", "54", "116–120", "100–104", "122–126"], ["2XL", "56", "120–124", "104–108", "126–130"],
      ["3XL", "58", "124–128", "108–112", "130–134"], ["3XL", "60", "128–132", "112–116", "134–138"],
      ["4XL", "62", "132–136", "116–120", "138–142"], ["4XL", "64", "136–140", "120–124", "142–146"],
    ], "Dámske telesné rozmery v cm pre výšku 170 cm. Tabuľka výrobcu CANIS (CXS)."),
    obuv: T(["Veľkosť EU", "Veľkosť UK", "Dĺžka vnútornej stielky"], [
      ["34", "2", "22,9 cm"], ["35", "3", "23,1 cm"], ["36", "3,5", "23,6 cm"], ["37", "4", "24,2 cm"], ["38", "5", "24,9 cm"],
      ["39", "6", "25,5 cm"], ["40", "6,5", "26,1 cm"], ["41", "7", "26,8 cm"], ["42", "8", "27,5 cm"], ["43", "9", "28,2 cm"],
      ["44", "9,5", "28,8 cm"], ["45", "10", "29,5 cm"], ["46", "11", "30,1 cm"], ["47", "12", "30,9 cm"], ["48", "13", "31,5 cm"],
      ["49", "14", "32,1 cm"], ["50", "15", "32,4 cm"],
    ], "Všeobecné dĺžky stielok CANIS, pri konkrétnom modeli sa môžu líšiť o 0,5 až 1 cm."),
    rukavice: T(["Veľkosť", "Písmenom", "Obvod ruky", "Dĺžka ruky"], [
      ["5", "XXS", "127 mm", "do 160 mm"], ["6", "XS", "152 mm", "160 mm"], ["7", "S", "178 mm", "171 mm"], ["8", "M", "203 mm", "182 mm"],
      ["9", "L", "229 mm", "192 mm"], ["10", "XL", "254 mm", "204 mm"], ["11", "2XL", "279 mm", "215 mm"], ["12", "3XL", "304 mm", "226 mm"],
    ], "Obvod ruky meriate okolo dlane pod prstami, bez palca. Tabuľka výrobcu CANIS (CXS)."),
  };

  /* ČERVA: číselné veľkosti EU / DE / CERVA, rozmery v cm */
  const CERVA = {
    panske: T(["Veľkosť", "Výška", "Obvod hrude", "Obvod pása", "Obvod bokov", "Vnútorná dĺžka nohavíc"], [
      ["40", "158–164", "78–82", "68–70", "81–85", "76"], ["42", "164–170", "82–86", "70–74", "85–88", "78"],
      ["44", "170–176", "86–90", "74–78", "89–92", "79"], ["46", "170–176", "90–94", "78–82", "93–96", "80"],
      ["48", "176–182", "94–98", "82–86", "97–100", "81"], ["50", "176–182", "98–102", "86–90", "101–104", "82"],
      ["52", "182–188", "102–106", "90–94", "105–108", "83"], ["54", "182–188", "106–110", "94–98", "109–112", "84"],
      ["56", "188–194", "110–114", "98–102", "113–117", "85"], ["58", "188–194", "114–118", "102–106", "118–122", "86"],
      ["60", "188–194", "118–123", "106–111", "122–128", "87"], ["62", "188–194", "123–129", "111–117", "128–136", "88"],
      ["64", "188–194", "129–135", "117–123", "136–142", "89"], ["66", "194–198", "135–141", "123–129", "142–148", "89"],
      ["68", "194–198", "141–147", "129–135", "148–154", "89"], ["70", "194–198", "147–153", "135–141", "154–160", "89"],
      ["72", "194–198", "153–159", "141–147", "160–166", "89"],
    ], "Pánske oblečenie, telesné rozmery v cm. Tabuľka výrobcu ČERVA."),
    damske: T(["Veľkosť", "Výška", "Obvod hrude", "Obvod pása", "Obvod bokov", "Vnútorná dĺžka nohavíc"], [
      ["32", "154–158", "74–78", "58–62", "82–86", "78"], ["34", "158–162", "78–82", "62–66", "86–90", "79"],
      ["36", "158–162", "82–86", "66–70", "90–94", "79"], ["38", "162–166", "86–90", "70–74", "94–98", "80"],
      ["40", "162–166", "90–94", "74–78", "98–102", "80"], ["42", "166–170", "94–98", "78–82", "102–106", "81"],
      ["44", "166–170", "98–102", "82–86", "106–110", "82"], ["46", "170–174", "102–107", "86–91", "110–115", "83"],
      ["48", "174–178", "107–113", "91–97", "115–120", "84"], ["50", "178–182", "113–119", "97–103", "120–125", "85"],
      ["52", "178–182", "119–125", "103–109", "125–130", "85"], ["54", "178–182", "125–131", "109–115", "130–136", "85"],
      ["56", "178–182", "131–137", "115–121", "136–142", "85"], ["58", "178–182", "137–143", "121–127", "142–148", "85"],
      ["60", "178–182", "143–149", "127–133", "148–154", "85"], ["62", "178–182", "149–155", "133–139", "154–160", "85"],
      ["64", "178–182", "155–161", "139–145", "160–166", "85"],
    ], "Dámske oblečenie, telesné rozmery v cm. Tabuľka výrobcu ČERVA."),
    obuv: T(["Veľkosť EU", "Veľkosť UK", "Dĺžka chodidla"], [
      ["34", "2", "215 mm"], ["35", "3", "220 mm"], ["36", "3,5", "225 mm"], ["37", "4", "230 mm"], ["37,5", "4,5", "235 mm"],
      ["38", "5", "240 mm"], ["38,5", "5,5", "245 mm"], ["39", "6", "250 mm"], ["40", "6,5", "255 mm"], ["41", "7", "260 mm"],
      ["41,5", "7,5", "265 mm"], ["42", "8", "270 mm"], ["42,5", "8,5", "275 mm"], ["43", "9", "280 mm"], ["44", "9,5", "285 mm"],
      ["45", "10", "290 mm"], ["46", "11", "295 mm"], ["47", "12", "300 mm"], ["47,5", "12,5", "305 mm"], ["48", "13", "310 mm"],
      ["49", "14", "320 mm"], ["50", "15", "330 mm"],
    ], "Dĺžka chodidla, nie topánky. Tabuľka výrobcu ČERVA."),
    rukavice: T(["Veľkosť", "Písmenom", "Obvod dlane", "Farba manžety bezšvových rukavíc"], [
      ["5", "2XS", "127 mm", "svetlomodrá"], ["6", "XS", "152 mm", "ružová"], ["7", "S", "178 mm", "biela"], ["8", "M", "203 mm", "zelená"],
      ["9", "L", "229 mm", "sivá"], ["10", "XL", "254 mm", "žltá"], ["11", "2XL", "279 mm", "hnedá"], ["12", "3XL", "304 mm", "čierna"],
      ["13", "4XL", "329 mm", "fialová"],
    ], "Obvod dlane meriate pod prstami, bez palca. Tabuľka výrobcu ČERVA."),
  };

  /* ARDON: telesné rozmery v cm z ardon.cz/velikostni-tabulky (PDF veltabmuzi a veltabzeny, 29. 12. 2026); obuv má tabuľku len pri modeli */
  const ARDON = {
    panske: T(["Veľkosť", "Obvod hrude", "Obvod pása", "Golier košele"], [
      ["XXS", "79–84", "67–72", "33/34"], ["XS", "85–90", "73–78", "35/36"], ["S", "91–96", "79–84", "37/38"], ["M", "97–102", "85–90", "39/40"],
      ["L", "103–108", "91–96", "41/42"], ["XL", "109–114", "97–104", "43/44"], ["2XL", "115–120", "105–111", "45/46"], ["3XL", "121–126", "112–118", "47/48"],
      ["4XL", "127–132", "119–125", "49/50"], ["5XL", "133–138", "126–132", "51/52"], ["6XL", "139–144", "133–139", "53/54"], ["7XL", "145–150", "140–146", "55/56"],
    ], "Pánske tričká, mikiny, bundy a blúzy, telesné rozmery v cm. Tabuľka výrobcu ARDON."),
    damske: T(["Veľkosť", "Obvod hrude"], [
      ["XS", "78–83"], ["S", "84–89"], ["M", "90–95"], ["L", "96–101"], ["XL", "102–107"], ["2XL", "108–113"], ["3XL", "114–119"], ["4XL", "120–125"],
    ], "Dámske tričká, mikiny a bundy, telesné rozmery v cm. Tabuľka výrobcu ARDON."),
    nohavice: T(["Veľkosť", "Obvod pása", "Obvod sedu", "Vnútorná dĺžka nohavíc"], [
      ["40", "67–70", "79–82", "80"], ["42", "71–74", "83–86", "80"], ["44", "75–78", "87–90", "80"], ["46", "79–82", "91–94", "80"],
      ["48", "83–86", "95–98", "80"], ["50", "87–90", "99–102", "80"], ["52", "91–94", "103–106", "80"], ["54", "95–98", "107–110", "80"],
      ["56", "99–103", "111–114", "80"], ["58", "104–108", "115–118", "80"], ["60", "109–113", "119–122", "80"], ["62", "114–118", "123–126", "80"],
      ["64", "119–123", "127–130", "80"], ["66", "124–128", "131–134", "80"], ["68", "129–132", "135–140", "80"], ["70", "133–136", "140–145", "80"],
      ["S", "77–85", "89–97", ""], ["M", "86–93", "98–105", ""], ["L", "94–102", "106–113", ""], ["XL", "103–111", "114–121", ""], ["2XL", "112–122", "122–129", ""], ["3XL", "123–131", "130–137", ""],
    ], "Pánske nohavice, telesné rozmery v cm, bežná dĺžka pre výšku 176–182 cm. Tabuľka výrobcu ARDON."),
    nohaviceD: T(["Veľkosť", "Obvod pása", "Obvod sedu", "Vnútorná dĺžka nohavíc"], [
      ["34", "62–65", "88–91", "80"], ["36", "66–69", "92–95", "80"], ["38", "70–73", "96–99", "80"], ["40", "74–77", "100–103", "80"],
      ["42", "78–81", "104–107", "80"], ["44", "82–85", "108–111", "80"], ["46", "86–89", "112–115", "80"], ["48", "90–93", "116–119", "80"],
      ["50", "94–97", "120–123", "80"], ["52", "98–101", "124–127", "80"], ["54", "102–105", "128–131", "80"], ["56", "106–109", "132–135", "80"],
      ["58", "110–113", "136–139", "80"], ["60", "114–117", "140–143", "80"], ["62", "118–121", "144–147", "80"], ["64", "122–125", "148–151", "80"],
    ], "Dámske nohavice, telesné rozmery v cm, bežná dĺžka pre výšku 164–172 cm. Tabuľka výrobcu ARDON."),
  };
  function ardon(p) {
    const n = (p.name || "").toLowerCase(), cats = p.cats || [];
    if ((p.sec || []).includes("obuv") || /obuv|šľapk|poltop|čižm|sandál/.test(n) || cats.includes("rukavice") || /rukavic|čiapk|ponož/.test(n)) return null;
    const lady = /dámsk|lady|women/.test(n) || (p.sizes || []).some(s => s === "34" || s === "36");  /* pánske nohavice začínajú od 40 */
    if (/nohavic|kraťas|šortk/.test(n) || cats.some(k => /nohavice|kratasy|do-pasa|na-traky/.test(k))) return lady ? ARDON.nohaviceD : ARDON.nohavice;
    return lady ? ARDON.damske : ARDON.panske;
  }

  function pick(p) {
    if ((p.brand || "").toUpperCase() === "ARDON") return ardon(p);
    const cats = p.cats || [], n = (p.name || "").toLowerCase(), b = (p.brand || "").toUpperCase();
    const set = p.src === "canis" || (!p.src && b === "CXS") ? CANIS : p.src === "cerva" ? CERVA : null;
    if (!set) return null;
    if (cats.includes("rukavice") || /rukavic/.test(n)) return set.rukavice;
    if ((p.sec || []).includes("obuv") && !cats.includes("doplnky-k-obuvi")) return /ponož|stielk|šnúr|návlek/.test(n) ? null : set.obuv;
    if (!/(nohavic|bund|blúz|tričk|mikin|vest|kombinéz|košeľ|polokoš|plášť|kraťas|rondon|tunik|overal|zástera s)/.test(n) && !cats.some(k => /nohavice|bundy|bluzy|tricka|mikiny|vesty|kombinezy|kratasy|rondony|zdrav-/.test(k))) return null;
    return /dámsk|dámy|lady|women/.test(n) ? set.damske : set.panske;
  }

  /* MALFINI: tabuľka a nákres z PDF výrobcu ku každému produktu (data/velkosti-malfini.js, vyrába tools/malfini_velkosti.py) */
  function malfini(p) {
    const m = (window.DAMI_SZ_MALFINI || {})[p.code];
    if (!m) return "";
    const own = new Set((p.sizes || []).map(String));
    const html = m.t.map(t => {
      let cols = t.sizes.map((s, i) => i).filter(i => own.has(t.sizes[i]));
      if (cols.length < 2) cols = t.sizes.map((s, i) => i);
      const head = ["Veľkosť", ...t.rows.map(r => r[0])];
      return `<div class="sztab-wrap"><table class="sztab-t"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${cols.map(i => `<tr><td class="sz">${esc(t.sizes[i])}</td>${t.rows.map(r => `<td>${esc(r[i + 1])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }).join("");
    const shoe = m.t[0].shoe;
    return html + (m.img ? `<figure class="sztab-fig"><img src="${m.img}" alt="Nákres: kde sa merajú rozmery ${esc(p.name)}" loading="lazy"></figure>` : "")
      + `<p class="sztab-note">${shoe ? "Dĺžka chodidla v milimetroch podľa tabuľky výrobcu." : "Rozmery hotového odevu v cm podľa nákresu výrobcu, tolerancia ± 5 %. Porovnajte ich s kúskom, ktorý vám sedí."} Ak ste medzi dvoma veľkosťami, vyberte väčšiu.</p>`;
  }

  /* zvýrazní riadky, ktoré produkt naozaj má (S, 52, 42 …) */
  function sizeTable(p) {
    if (p.src === "malfini") return malfini(p);
    const t = pick(p);
    if (!t || !p.sizes || !p.sizes.length || p.sizes[0] === "uni") return "";
    const own = new Set(p.sizes.map(s => String(s).replace(".", ",").replace(/^0(?=\d)/, "")));
    const rows = t.rows.filter(r => own.has(r[0]) || own.has(r[1]));
    if (rows.length < 2) return "";
    return `<div class="sztab-wrap"><table class="sztab-t"><thead><tr>${t.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? "" : ' class="sz"'}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="sztab-note">${esc(t.note)} Ak ste medzi dvoma veľkosťami, vyberte väčšiu.</p>`;
  }
  window.DAMI_SIZES = { sizeTable, CANIS, CERVA, ARDON };
})();
