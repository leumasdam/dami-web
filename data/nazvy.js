/* Opravené názvy produktov zo starého webu (podľa toho, ako ich ľudia hľadajú v Google). Načítava sa po katalógoch, pred dami.js. */
(function () {
  var N = {
    "damske-nohavice-na-gumu": "Dámske biele nohavice na gumu",
    "kucharske-nohavice-biele": "Biele kuchárske nohavice na gumu",
    "pracovne-kucharske-nohavice-cierne": "Čierne kuchárske nohavice na gumu",
    "kucharske-nohavice-pruzok": "Prúžkované kuchárske nohavice pepito, na gumu",
    "kucharske-nohavice-hruby-pruzok": "Kuchárske nohavice s hrubým prúžkom, na gumu",
    "kucharske-nohavice-predlzene-cierne": "Čierne kuchárske nohavice na gumu, predĺžené",
    "kucharske-nohavice-predlzene-pruzok": "Prúžkované kuchárske nohavice pepito, predĺžené",
    "zastera-do-pasa-cierna-siroka": "Čierna zástera do pása, široká",
    "zastera-do-pasa-cierna": "Čierna zástera do pása",
    "zastera-do-pasa-cierna-kratka-s-vreckom": "Čierna zástera do pása, krátka s vreckom",
    "zastera-do-pasa-biela-siroka": "Biela zástera do pása, široká",
    "zastera-do-pasa-biela": "Biela zástera do pása",
    "zastera-do-pasa-pepito-siroka": "Prúžkovaná zástera pepito do pása, široká",
    "zastera-na-krk-biela-kratka": "Biela zástera na krk, krátka",
    "zastera-na-krk-biela-dlha": "Biela zástera na krk, dlhá",
    "zastera-nakrk-cierna-kratka": "Čierna zástera na krk, krátka",
    "zastera-na-krk-cierna-dlha": "Čierna zástera na krk, dlhá",
    "zastera-na-krk-pepito-kratka": "Prúžkovaná zástera pepito na krk, krátka",
    "zastera-na-krk-pepito-dlha": "Prúžkovaná zástera pepito na krk, dlhá",
    "kucharsky-rondon-biely-c733-kratky-rukav-a-cvoky": "Kuchársky rondon biely C733, krátky rukáv a cvoky",
    "kucharsky-rondon-cierny-c733-kratky-rukav-a-cvoky": "Kuchársky rondon čierny C733, krátky rukáv a cvoky",
    "d": "Kuchársky rondon čierny C833, dlhý rukáv a cvoky",
    "kucharsky-rondon-biely-c833-dlhy-rukav-a-cvoky": "Kuchársky rondon biely C833, dlhý rukáv a cvoky",
    "kucharsky-rondon-c738-meshair-pro-sivy": "Kuchársky rondon C738 MeshAir Pro, sivý",
    "kucharsky-rondon-c738-meshair-pro-biely": "Kuchársky rondon C738 MeshAir Pro, biely",
    "rondon-s-dlhym-rukavom-somerset-chefs": "Kuchársky rondon C834, gombíky a dlhý rukáv",
    "orion-david-pracovne-kratasy": "ORION DAVID pracovné kraťasy",
    "desman-bunda": "Bunda CXS FLINT, pánska, čierno-sivá",
    "klobucik-classic-304": "Klobúčik CLASSIC, unisex",
    "vlozka-do-obuvi-zateplena-s-hlinikovou-foliou-strihacia-vel-36-46": "Vložka do obuvi zateplená s hliníkovou fóliou, strihacia, veľ. 36–46"
  };
  var D = window.DAMI_DATA; if (!D) return;
  D.products.forEach(function (p) { if (N[p.id]) p.name = N[p.id]; });
})();
