// =============================================================
//  LAST DROP – INSTÄLLNINGAR
//  Ändra siffrorna här, spara filen och ladda om sidan (F5).
//  En ruta i spelet är 16 pixlar. Fart räknas i pixlar per sekund.
// =============================================================
window.CONFIG = {

  // ---- Raketen ----
  gravitation: 40,        // hur hårt raketen dras nedåt
  motorkraft: 62,         // hur hårt gasen trycker (gravitationen är 40, så startraketen orkar knappt)
  svangfart: 2.6,         // hur snabbt raketen svänger
  luftmotstand: 0.15,     // bromsar farten lite hela tiden
  maxFart: 120,           // högsta tillåtna fart

  // ---- Bränsle (är både tid och liv) ----
  // Startraketen är svag med flit. Bättre värden köps i skillträdet längre ner.
  bransleMax: 40,
  bransleTomgang: 0.35,   // går åt varje sekund, hela tiden (klockan)
  bransleGas: 0.9,        // extra per sekund när du gasar
  bransleLaser: 0.5,      // extra per sekund när gruvlasern hackar
  // Krockar kostar bränsle (Dette ville att det ska kosta mer, december 2026; förut 0.06 och ingen grundkostnad).
  // Kostnad = krockMin + (fart över krockGrans) × bransleKrock. En krock i fart 60 kostar då ungefär 8.
  bransleKrock: 0.15,     // bränsle som försvinner per fart-enhet vid krock
  krockMin: 2,            // grundkostnad för varje krock som gör skada
  bransleVarning: 0.3,    // LOW FUEL blinkar rött när så här stor del av tanken är kvar (0.3 = 30 %)

  // ---- Landning och krockar ----
  landningMaxFart: 35,    // så här fort får du landa utan skada (raketen upprätt)
  landningMaxVinkel: 0.45,// hur snett du får stå vid landning (0.45 ≈ 25 grader)
  // Snällare på plattorna (Dette, 17 december 2026): där får man landa så här många gånger hårdare och lite snettare,
  // även med tom tank. Så kraschar man inte på mållinjen.
  plattaLandning: { fart: 1.6, vinkel: 1.4 },
  tippFart: 3,
  // Lutar raketen mer än så här mycket när den står på marken (upp och ner eller på sidan) går den att vrida,
  // så att man inte sitter fast (Dette). I radianer: 1.05 = ungefär 60 grader.
  vridPaMarkVinkel: 1.05,
  explosionSken: 120,     // hur långt skenet från explosionen lyser upp grottan när raketen sprängs (pixlar)            // hur fort raketen tippar över så att båda fötterna står på backen
  krockGrans: 18,         // krockar långsammare än så gör ingen skada
  // Tom tank (Dette): nuddar raketen något hårdare än så här när bränslet är slut sprängs den.
  // Låg siffra = minsta nudd. En mjuk landning på en landningsplatta räknas ändå.
  tomTankKrock: 3,
  kraschFart: 95,         // över denna fart sprängs raketen
  lastSkadaKrock: 0.4,    // hur många procent lasten tappar per fart-enhet vid krock

  // ---- Lastrum ----
  lastrum: 12,            // hur många bitar (grus/kristaller) som får plats (Dette, december 2026: mer plats, förut 8)

  // ---- Gruvlaser ----
  laserNiva: 1,           // startlasern (Mk I) klarar spärren X, Mk II klarar Y osv.
  laserStyrka: 0.6,       // skada per sekund
  laserRackvidd: 30,      // hur långt bort lasern når (pixlar)
  magnetRackvidd: 20,     // hur nära byte måste vara för att sugas in

  // ---- Stenar ----
  // liv:   hur länge den måste hackas (sekunder med laserStyrka 1)
  // laser: vilken lasernivå som krävs
  // grus / bla / gron / lila: hur mycket som släpps. 1.5 betyder 1 st + 50 % chans på en till.
  stenar: {
    b: { namn: 'Blått kristallblock',  liv: 5,   laser: 1, grus: 0, bla: 2.5, gron: 0,   lila: 0 },
    g: { namn: 'Grönt kristallblock',  liv: 7,   laser: 1, grus: 0, bla: 0,   gron: 2.5, lila: 0 },
    p: { namn: 'Lila kristallblock',   liv: 9,   laser: 1, grus: 0, bla: 0,   gron: 0,   lila: 2.5 },
    // Spärrarna mellan biomerna. Man behöver bara borra ett hål (3 rutor) för att komma förbi.
    // De släpper kristaller per ruta, mer värt ju djupare (Dette, 17 december 2026)
    X: { namn: 'Superhård sten',       liv: 6,   laser: 1, grus: 3, bla: 2,   gron: 0,   lila: 0 },   // mellan Stone och Ice
    Y: { namn: 'Isberg',               liv: 8,   laser: 2, grus: 4, bla: 0,   gron: 1,   lila: 0 },   // mellan Ice och The Dark
    Q: { namn: 'Magmasten',            liv: 10,  laser: 3, grus: 5, bla: 0,   gron: 0,   lila: 1 },   // mellan The Dark och Lava
    K: { namn: 'Kärnsten',             liv: 9,   laser: 4, grus: 6, bla: 0,   gron: 0,   lila: 1.5 },   // spärren ner till The Core
    // Används inte i kartan just nu, men finns kvar om du vill ha dem:
    r: { namn: 'Jord',                 liv: 0.5, laser: 1, grus: 1, bla: 0,   gron: 0,   lila: 0 },
    R: { namn: 'Sten',                 liv: 1.2, laser: 1, grus: 2, bla: 0,   gron: 0,   lila: 0 },
  },

  // Vad bytet är värt i mynt
  // Dette, december 2026: djupare kristaller ska löna sig mycket mer, så att man inte bara farmar blå i början
  // (förut 4 / 7 / 11, och innan dess 6 / 10 / 15). Skillträdets priser höjdes samtidigt.
  varde: { grus: 1, bla: 4, gron: 12, lila: 30 },

  // Chans per vägg-ruta (som gränsar till grottan) att bli ett slumpat kristallblock varje runda.
  // Blå högt upp, gröna i mitten, lila längst ner. 0 = bara kristallerna i kartan.
  slumpKristaller: 0.008,   // används inte längre (kristallerna svävar som klot, se klot nedan)

  // ---- Kristallklot (Dette, december 2026) ----
  // Kristallerna svävar fritt i luften som stenklot med kristaller i. De ligger så högt över marken att
  // lasern inte når dem när man står på marken, inte ens med fullt uppgraderad Laser Range, så man måste hovra.
  // De översta kristallerna i kartan (b, g, p i karta.js, de blå nära starten) ligger fast. Alla andra slumpas
  // ut varje runda (Dette: färre klot, och på olika ställen varje gång).
  klot: {
    fastaRader: 10,       // b/g/p i karta.js högst så här många rader under ytan ligger fast (de blå nära starten)
    antal: [[8, 11], [7, 10], [7, 10], [8, 12]],   // hur många klot som slumpas ut per biom varje runda (minst, mest): Stone, Ice, The Dark, Lava
    farger: [[80, 18], [40, 45], [20, 40], [15, 30]], // procent blå och gröna per biom (resten lila)
    avstand: 5,           // minsta avstånd mellan två klot (rutor), så det inte blir trångt
    startAvstand: 12,     // inga slumpade klot närmare än så här många rutor från där rundan börjar (basen eller vald drop zone)
    glod: { radie: 16, styrka: 0.28 },   // kloten glöder svagt i sin egen färg i mörkret (0 = inget sken)
    radie: 6,             // hur stort klotet är när man krockar med det (pixlar)
    marginal: 10,         // extra avstånd utöver laserns längsta räckvidd, mellan marken och klotet (pixlar)
    gung: 2.5,            // hur mycket de gungar upp och ner (pixlar)
    drift: 2,             // hur mycket de glider åt sidan (pixlar)
    sokRadie: 14,         // hur långt (rutor) en kristall i kartan får flytta för att hitta en plats i luften
    studs: 0.35,          // hur mycket raketen studsar när den krockar med ett klot
  },

  // Skräp på golven bara för stämningen (Dette): skelett, tunnor, skyltar, raketvrak och lådor.
  // perBiom: hur många per biom (bara lite grann), avstand: minsta avstånd mellan två (rutor). skrap: null stänger av.
  skrap: { perBiom: 4, avstand: 14 },

  // ---- Biomer (utseende efter djup) ----
  // franDjup: från hur många meter (rutor) under marken biomet börjar.
  // vaggar/bakgrund: bildfiler i assets/ (wall_tiles..., wall_inner..., cave_bg...).
  // morker: 0 = fullt ljus, 1 = kolsvart (bara lampan lyser).
  //   morker = hur mörkt det är där biomet börjar, morkerTill = hur mörkt det hunnit bli där det slutar.
  // Stämning per biom (så att varje område känns som ett nytt ställe):
  //   text:       undertexten på skylten som visas när man kommer in
  //   ton:        färgton som läggs över grottan, och tonStyrka (0 = ingen, 0.4 = mycket)
  //   morkFarg:   färgen på mörkret (r,g,b), nästan svart men med en aning färg
  //   luft:       vad som svävar i luften: 'damm', 'sno' (snöflingor faller), 'sporer' (lysande sporer stiger), 'glod' (gnistor stiger)
  //   lysmaskar:  hur många ofarliga lysmaskar som flyger runt (andel av luftrutorna), och lysFarg deras färg
  //   dekor:      vad som växer på väggarna: 'mossa', 'istappar', 'svampar' (lysande), 'magma' (glödande sprickor)
  biomer: [
    { namn: 'Stone Caves',  franDjup: 0,   bilder: '',        morker: 0.25, morkerTill: 0.5,
      text: 'Where it all begins',  ton: '#c08040', tonStyrka: 0.08, morkFarg: '4,3,6',  luft: 'damm',   lysmaskar: 0.005, lysFarg: '#d8f060', dekor: 'mossa' },
    { namn: 'Ice Caverns', franDjup: 50,  bilder: '_is',     morker: 0.5,  morkerTill: 0.7,
      text: 'Cold and silent',      ton: '#60b0ff', tonStyrka: 0.22, morkFarg: '1,5,16', luft: 'sno',    lysmaskar: 0.004, lysFarg: '#b0f0ff', dekor: 'istappar' },
    { namn: 'The Dark',   franDjup: 80,  bilder: '_morker', morker: 0.97, morkerTill: 0.97,
      text: 'Your lamp is all you have', ton: '#9040e0', tonStyrka: 0.22, morkFarg: '6,1,12', luft: 'sporer', lysmaskar: 0.004, lysFarg: '#f080ff', dekor: 'svampar' },
    { namn: 'Lava Depths', franDjup: 104, bilder: '_lava',   morker: 0.65, morkerTill: 0.8,
      text: 'Mind the heat',        ton: '#ff5020', tonStyrka: 0.22, morkFarg: '14,3,1', luft: 'glod',   lysmaskar: 0.003, lysFarg: '#ffb040', dekor: 'magma' },
  ],
  // Kristallerna i väggarna lyser pyttelite (Dette, december 2026). 0 = inget sken.
  kristallSken: 8,
  // Hur mycket lysmaskar, kristaller, svampar och magma lyser upp omgivningen i mörkret (Dette: det lyste för mycket,
  // mörkerkänslan försvann). 1 = som förut, 0.4 = svagt, 0 = de lyser bara själva och lyser inte upp något runtom.
  egetLjus: 0.4,
  // Skylten när man kommer till ett nytt biom: hur länge den syns (sekunder)
  biomSkylt: 3.5,
  morkaFlackar: 0.3,      // extra mörker i vissa fickor av grottan (0 = av)

  // ---- Lampan (lyser upp mörka grottor, ska kunna uppgraderas) ----
  // Utanför lampan är det alltid helt svart nere i grottan.
  // Dette, december 2026: mörkare nere i grottan så att det lockar mer att uppgradera lampan.
  // Startlampan når ungefär 60 % så långt som förut, men fullt uppgraderad når den lika långt som förut.
  lampa: 30,              // hur långt lampan lyser (pixlar). Uppgraderas i skillträdet. (förut 40)
  lampaSken: 2.2,         // hur långt skenet tonar ut, gånger lampans storlek (ljuset når lampa × lampaSken pixlar) (förut 2.6)
  lampaKarna: 8,          // den lilla cirkeln mitt i som har fullt ljus (pixlar)
  lampaKrymper: 0.6,      // hur mycket kortare lampan når på mörka ställen (biomernas 'morker' ovan). 0 = lika långt överallt. (förut 0.5)
  lampaToning: 2.2,       // hur snabbt skenet tonar bort mot kanten. Högre = mörkare i utkanten av ljuset. (förut 1.8)

  // Trappsteg i grottväggarna blir 45-gradersbackar (false = raka trappsteg som förut)
  // ---- Världskartan (knappen MAP, eller M på tangentbordet) ----
  // minSikt = så här många pixlar runt raketen fylls i på kartan även om lampan är svag
  // skala = hur många pixlar en ruta blir på kartan
  karta: { minSikt: 56, skala: 4 },

  // ---- Flyktbanan till nästa planet (kartan finns i flykt.js) ----
  flykt: {
    // Glidblocken i flyktbanan är elektriska (Dette): de blixtrar och skadar vid minsta beröring. Ta bort raden så blir de vanliga.
    elBlock: { bransleSkada: 4, lastSkada: 8 },
    meteorFart: 120,      // meteoriternas fart tvärs över banan (pixlar/sekund)
    meteorPerBana: 3,     // hur många meteoriter som flyger på varje meteoritbana (O i flykt.js)
    meteorStorlek: 6,     // meteoritens träffradie i pixlar
    bransleSkada: 12,     // bränsle man tappar när en meteorit träffar
    lastSkada: 0,
    // Bossen (W i flykt.js) högst upp. Ett kraftfält stänger utgången tills den är död.
    boss: {
      liv: 180,           // hur mycket skada den tål (Dette, december 2026: 90 → 180, den dog på 4–11 s)
      radie: 13,          // hur stor den är när skott och krockar träffar
      fart: 0.6,          // hur fort den svänger fram och tillbaka över rummet
      intervall: 2.0,     // sekunder mellan salvorna
      antalSkott: 5,      // skott i varje salva (solfjäder mot raketen)
      ringSkott: 10,      // under halva livet skjuter den också en ring av skott åt alla håll
      skottFart: 42,      // skottens fart (Dette: 75 var för snabbt, man hann inte flytta sig)
      bransleSkada: 8,    // bränsle man tappar av ett skott eller en krock
      lastSkada: 0,
    },
  },

  // ---- Balans-simuleringen (verktyg/balans.html) ----
  // Så här spelar den "mänskliga" spelaren i simuleringen. Påverkar inte själva spelet.
  // Tre tänkta spelare (plus en perfekt). Förklaring av värdena:
  //   tidFaktor:      flyger så här mycket långsammare än en perfekt spelare (letar, tvekar, studsar)
  //   kraschChans:    chans per runda att krascha och tappa lasten
  //   lastSkick:      lasten är i snitt så här hel vid leverans
  //   rundPaus:       sekunder mellan rundorna (meny, skillträd)
  //   kistorPerRunda: skattkistor man hinner leverera per runda när man har vapen
  //   kistTid:        extra sekunder per kista
  //   traffar:        hur många gånger per minut man blir träffad i flyktbanan och av bossen
  //   sikte:          hur stor del av ens skott som träffar bossen
  balans: {
    reklamTid: 30,        // sekunder en riktig reklam tar (för spelare som tittar på reklam)
    profiler: {
      bra:    { namn: 'Bra spelare',    tidFaktor: 1.25, kraschChans: 0.06, lastSkick: 0.93, rundPaus: 20, kistorPerRunda: 0.6, kistTid: 18, traffar: 3,  sikte: 0.8 },
      vanlig: { namn: 'Vanlig spelare', tidFaktor: 1.6,  kraschChans: 0.15, lastSkick: 0.85, rundPaus: 30, kistorPerRunda: 0.4, kistTid: 25, traffar: 6,  sikte: 0.6 },
      dalig:  { namn: 'Dålig spelare',  tidFaktor: 2.2,  kraschChans: 0.3,  lastSkick: 0.7,  rundPaus: 40, kistorPerRunda: 0.2, kistTid: 35, traffar: 10, sikte: 0.45 },
    },
  },

  // ---- Energi och reklam ----
  // Varje runda kostar energi. När den är slut kan man titta på en reklam för att fylla på.
  // pa: false = inget energisystem alls (Dette ville först inte ha något, så det går att stänga av)
  // minuterPer: energin laddas upp av sig själv, 1 energi per så här många minuter (även när spelet är stängt).
  // Så kan man alltid spela utan reklam, bara långsammare.
  energi: { pa: true, perRunda: 5, minuterPer: 5 },
  energiMax: 30,          // startvärde, uppgraderas med Max Energy i skillträdet
  // Reklamen är en låtsasreklam tills spelet blir en app (då kopplas riktig reklam in här)
  reklam: { langd: 3 },   // sekunder som låtsasreklamen visas

  // TEST: knappar i skillträdet för +100 mynt och för att nollställa alla skills (false innan spelet släpps)
  testKnappar: true,
  snedaVaggar: true,
  // Trappsteg som är två rutor breda blir flacka backar (false = bara 45 grader)
  flackaVaggar: true,
  // Hur många rutor ner himlen tonar över i grottbakgrunden vid grottöppningen (0 = skarp kant)
  oppningFade: 3,
  ytMorkerFade: 2,       // hur många rutor under markytan det tar innan grottan är helt svart, sedd från ytan (Dette)
  // Månen på himlen vid ytan: x = andel av skärmbredden, y = rad, radie i pixlar, parallax = hur mycket den släpar efter, sken = glöd
  // skarmY = hur högt på skärmen månen sitter (0 = överst). parallax = hur mycket den glider när kameran rör sig (0 = står helt still)
  mane: { x: 0.74, skarmY: 0.16, radie: 14, parallax: 0, sken: 0.18 },   // Dette 17 dec: helt fast, som stjärnorna

  // Mönster i grottbakgrunden, så att man ser att man rör sig fast det är mörkt (0 = inget, 1 = överallt)
  bakgrund: {
    stenar: 0.7,          // små stenar och gropar i bakgrundsväggen
    sprickor: 0.25,       // sprickor
    damm: 0.6,            // dammkorn som svävar i luften och syns i lampans sken
  },
  // Parallax (Dette): lagren glider olika fort när man flyger, så det känns som att det finns djup.
  // Siffran = hur fort lagret glider jämfört med väggarna (1 = lika fort, 0.5 = halva farten, över 1 = fortare).
  // styrka: 0 = ingen parallax alls, 1 = som siffrorna nedan, 2 = dubbelt så mycket.
  parallax: {
    styrka: 1,
    bakgrund: 0.8,        // grottans bakvägg med småsten och sprickor (Dette: 0.5 såg konstigt ut, den flöt iväg)
    skuggor: 0.9,         // mörka siluetter av pelare och stenblock mellan bakväggen och väggarna (0 = inga skuggor)
    skuggMorker: 0.3,     // hur mörka skuggorna är (0–1)
    damm: 1.15,           // dammkornen ligger närmast och glider lite fortare
    bergBak: 0.08,        // bergen längst bort på ytan
    berg: 0.2,            // bergen närmare på ytan
  },

  // ---- Vapen (bara mot fiender, gruvlasern skadar inte fiender) ----
  // Startraketen har INGA vapen (niva: 0). Man köper dem i skillträdet. Alla köpta vapen skjuter
  // automatiskt på närmaste fiende. Listorna (intervall, skada, antal) gäller nivå 1, 2, 3.
  vapen: {
    puls:  { namn: 'Pulse Gun',    niva: 0, rackvidd: 85, skottFart: 260, intervall: [0.6, 0.45, 0.3], skada: [1, 1.5, 2],  storlek: 2, farg: '#fff3a0' },
    kanon: { namn: 'Heavy Cannon', niva: 0, rackvidd: 100, skottFart: 180, intervall: [1.6, 1.3, 1.0], skada: [5, 8, 12], storlek: 4, farg: '#ffb040' },
    sprid: { namn: 'Spread Shot',  niva: 0, rackvidd: 70, skottFart: 230, intervall: [1.2, 1.0, 0.8], skada: [1, 1.5, 2],  antal: [3, 4, 5], spridning: 0.55, storlek: 2, farg: '#80f0ff' },
  },

  // ---- Fiender ----
  // Fiender dör bara av vapen, aldrig av krockar. byte = hur många kristaller de släpper.
  // Dette, 17 december 2026: långsammare, tåligare och mer byte (förut liv 3, fart 38, byte 0.5). sken = ljuset runt dem i pixlar.
  // knuff = hur långt ett skott trycker dem bakåt (förut 0.2). Låg knuff: de stannar bara till och når fram ändå (Dette).
  fladdermus: { liv: 8, fart: 30, vaknaAvstand: 90, bransleSkada: 4, lastSkada: 8, byte: 2, sken: 14, knuff: 0.2 },   // knuff tillbaka till 0.2 (Dette: 0.04 blev för svårt)
  // skottFart sänkt (Dette: skotten var svåra att undvika). Torn 75 -> 50, drönare 90 -> 60.
  torn:       { liv: 6, skjutAvstand: 120, intervall: 2.2, skottFart: 40, bransleSkada: 5, lastSkada: 10, byte: 3.5 },   // Dette 17 dec: skott 50 -> 40, byte 2 -> 3.5
  dronare:    { liv: 5, fart: 50, vaknaAvstand: 110, avstand: 60, skjutAvstand: 110, intervall: 1.8, skottFart: 60, bransleSkada: 5, lastSkada: 10, byte: 2 },
  // Fiendeskotten lyser i mörkret (Dette). skottSken = hur stort skenet runt varje skott är i pixlar.
  // Fienderna slumpas till nya platser varje runda (Dette, december 2026). avstand = minst så många rutor mellan dem,
  // plattAvstand = minst så många rutor från plattor och lava. pa: false = de står där kartan säger.
  fiendeSlump: { pa: true, avstand: 5, plattAvstand: 8, fritt: 14 },   // fritt: inga fiender så här många rader under ytan (närmast basen, Dette)
  skottSken: 9,
  // Skeppets egna skott lyser upp omgivningen (Dette, december 2026). Hur stort ljuset runt varje skott är i pixlar.
  skeppSkottSken: 22,

  // Hur tuffa fienderna är i varje biom (samma ordning som biomer ovan), gånger värdena ovan.
  // tornSkott = hur många skott tornen skjuter åt gången. filter = färg på fienden.
  // skottFart = hur mycket snabbare skotten går (för sig, så att skotten inte blir lika snabba som fienderna)
  fiendeNiva: [
    { liv: 0.7, fart: 0.9,  skottFart: 1,    skada: 0.8, tornSkott: 1, filter: null,                                  skottFarg: '#ff7a30' },
    { liv: 2,   fart: 1.15, skottFart: 1.05, skada: 1.4, tornSkott: 1, filter: 'hue-rotate(170deg) saturate(1.4)',   skottFarg: '#80e0ff' },
    { liv: 3.5, fart: 1.3,  skottFart: 1.1,  skada: 1.9, tornSkott: 3, filter: 'hue-rotate(250deg) brightness(1.3)', skottFarg: '#d080ff' },
    { liv: 5,   fart: 1.45, skottFart: 1.15, skada: 2.5, tornSkott: 3, filter: 'hue-rotate(320deg) saturate(2)',     skottFarg: '#ff5030' },
  ],

  // ---- Hinder ----
  // avstand: hur långt under taggen (rutor) raketen ska vara för att den ska lossna (förut cirka 10,6)
  // varning: hur länge den darrar och rasar grus innan den släpper (sekunder), maxFart: högsta fallfart (förut obegränsad)
  // acc: hur fort den ökar farten. Dette, 17 december 2026: långsammare (förut varning 0.55, maxFart 200, acc 420) och en röd blinkande pil
  rasSten:     { bransleSkada: 6, lastSkada: 12, avstand: 7, varning: 0.8, maxFart: 120, acc: 260 },
  laserBlink:  { pa: 1.6, av: 1.6, bransleSkada: 5, lastSkada: 10 },
  laserSvep:   { fart: 28, bransleSkada: 5, lastSkada: 10 },
  // Roterande laser (U i kartan): fart = varv-hastighet (radianer per sekund, 6.3 = ett varv), langd = strålens längd åt varje håll i pixlar
  laserSnurr:  { fart: 1.1, langd: 54, bransleSkada: 5, lastSkada: 10 },
  glidblock:   { fart: 32 },
  lava:        { bransleSkada: 8, lastSkada: 12 },
  odadligTid:  0.8,       // sekunder man är skyddad efter en träff

  // Skattkistor ligger på fasta platser i grottan och går bara att ta en gång (Dette, 17 december 2026).
  // Flyg nära så fastnar kroken, sedan hänger kistan i ett rep under raketen och pendlar.
  // Släpp den i lådan vid en landningsplatta för att få betalt. Tappar man den eller kraschar
  // ligger den på sin plats igen nästa runda. Lämnade kistor sparas i spar.kistorTagna och kommer aldrig tillbaka.
  // fasta: [X, Y, mynt] i rutor (samma X/Y som i developer mode). Kistan ställs på golvet under rutan.
  // Värdet ökar med djupet och med vilken laser som krävs för att komma dit. Det syns först när kistan lämnas.
  // OBS: sista kistuppdraget (u27) ska vara lika många som det finns kistor här. Nya kistor läggs sist i listan.
  kista: {
    fasta: [
      [45, 20, 50],    // första kistan (Dette)
      [12, 26, 70],
      [3, 39, 80],     // (Dette)
      [31, 48, 110],
      [48, 63, 160],   // långt bort i Ice
      [37, 72, 220],   // bakom X
      [14, 80, 260],   // bakom X, gömd längst in
      [23, 93, 300],   // bakom X
      [61, 23, 260],   // sidovinge bakom Y högt upp
      [47, 46, 300],   // sidovinge bakom Y
      [50, 101, 380],  // bakom Y
      [12, 104, 400],  // bakom Y
      [61, 84, 450],   // sidovinge bakom Q
      [52, 117, 500],  // bakom Q
      [17, 125, 600],  // bakom Q
      [55, 136, 650],  // bakom Q
      [37, 173, 800],  // The Core
      [12, 189, 1000], // The Core, långt in
      [55, 192, 1000], // The Core, längst ner
      [40, 37, 100],   // Stone, en bit in åt höger (kista 20, läggs sist så att sparade kistnummer stämmer)
    ],
    varde: [30, 70, 140, 250],  // bara för testkistor (LD.kista): mynt per biom i snitt
    slump: [0.5, 1.8],    // värdet slumpas mellan halva och 1,8 gånger snittet. Man ser det först när kistan lämnas (Dette)
    repLangd: 30,         // repets längd i pixlar
    krokAvstand: 16,      // så nära måste man flyga för att kroken ska fastna
    vikt: 0.5,            // kistans tyngd jämfört med raketen (1 = lika tung). Tyngre = svårare att flyga
    luftmotstand: 0.25,
    studs: 0.3,           // hur mycket kistan studsar mot väggar
    krockGrans: 35,       // krockar hårdare än så här skadar kistan
    skada: 0.8,           // procent av kistans värde som försvinner per fartenhet över gränsen
    maxSkada: 40,         // som mest så här många procent per smäll (tre riktigt hårda smällar = trasig kista)
    slappPaus: 2,         // sekunder efter DROP innan kroken kan fastna igen
    testKista: false,     // TEST: true = en kista ligger på marken till höger om grottöppningen varje runda (avstängd, Dette december 2026)
    sprickLangd: 2,       // fastnar kistan och repet sträcks till så här många gånger sin längd går det av
  },

  // ---- Skillträdet (uppgraderingar) ----
  // Värdena längre upp i filen är STARTRAKETEN (nivå 0). Varje nivå här ersätter värdet.
  //   stat:   vilket värde som ändras (samma namn som ovan, 'vapen.intervall' = intervall inne i vapen)
  //   nivaer: [pris i mynt, nytt värde] för nivå 1, 2, 3 ...
  //   kraver: vilken uppgradering som måste ha minst nivå 1 först (null = öppen från start)
  //   kol/rad: var rutan står i trädet. namn/text är det spelaren ser (engelska).
  // Sena uppgraderingar billigare (Dette, december 2026, efter de slumpade kloten): det som kostade över 500 kostar nu 500 + hälften av resten.
  uppgraderingar: [
    // Motor
    { id: 'motor',   namn: 'Thrusters',      text: 'Stronger engine',        stat: 'motorkraft',  kol: 0, rad: 0, kraver: null,
      nivaer: [[25, 72], [110, 84], [360, 96], [750, 108], [1700, 120]] },
    { id: 'fart',    namn: 'Top Speed',      text: 'Higher max speed',       stat: 'maxFart',     kol: 0, rad: 1, kraver: 'motor',
      nivaer: [[80, 150], [310, 180], [720, 220]] },
    { id: 'sving',   namn: 'Gyro',           text: 'Turn faster',            stat: 'svangfart',   kol: 0, rad: 2, kraver: 'fart',
      nivaer: [[120, 3.0], [490, 3.4]] },
    // Tank och last
    { id: 'tank',    namn: 'Fuel Tank',      text: 'More fuel',              stat: 'bransleMax',  kol: 1, rad: 0, kraver: null,
      nivaer: [[18, 55], [80, 70], [270, 90], [560, 115], [1300, 140], [2550, 170]] },
    { id: 'eko',     namn: 'Efficient Burn', text: 'Thrust uses less fuel',  stat: 'bransleGas',  kol: 1, rad: 1, kraver: 'tank',
      nivaer: [[210, 0.8], [540, 0.7], [1400, 0.6]] },
    { id: 'lastrum', namn: 'Cargo Hold',     text: 'Carry more loot',        stat: 'lastrum',     kol: 1, rad: 2, kraver: 'tank',
      nivaer: [[60, 18], [220, 24], [590, 32], [1050, 44]] },
    { id: 'energi',  namn: 'Max Energy',     text: 'More runs before you need a refill', stat: 'energiMax', kol: 1, rad: 3, kraver: 'lastrum',
      nivaer: [[100, 35], [350, 40], [750, 50], [1700, 60]] },
    // Skrov
    { id: 'skrov',   namn: 'Hull Plating',   text: 'Cargo takes less damage', stat: 'lastSkadaKrock', kol: 2, rad: 0, kraver: null,
      nivaer: [[30, 0.32], [140, 0.25], [520, 0.18]] },
    { id: 'ben',     namn: 'Landing Gear',   text: 'Land harder safely',     stat: 'landningMaxFart', kol: 2, rad: 1, kraver: 'skrov',
      nivaer: [[70, 42], [280, 50], [680, 60]] },
    { id: 'tal',     namn: 'Crash Frame',    text: 'Survive harder hits',    stat: 'kraschFart',  kol: 2, rad: 2, kraver: 'ben',
      nivaer: [[250, 105], [680, 120], [1500, 140]] },
    { id: 'varme',   namn: 'Heat Shield',    text: 'Lava burns less',        stat: 'lava.bransleSkada', kol: 2, rad: 3, kraver: 'tal',
      nivaer: [[1000, 4], [2750, 1]] },
    // Gruvlaser
    { id: 'laser',   namn: 'Laser Power',    text: 'Mine faster',            stat: 'laserStyrka', kol: 3, rad: 0, kraver: null,
      nivaer: [[25, 0.8], [130, 1.0], [450, 1.3], [920, 1.7], [2250, 2.2]] },
    { id: 'magnet',  namn: 'Magnet',         text: 'Pull loot from further', stat: 'magnetRackvidd', kol: 3, rad: 1, kraver: 'laser',
      nivaer: [[70, 30], [310, 42]] },
    { id: 'rackvidd',namn: 'Laser Range',    text: 'Mine from further away', stat: 'laserRackvidd', kol: 3, rad: 2, kraver: 'laser',
      nivaer: [[100, 40], [420, 52]] },
    // Laser Mk II / III / IV: borrar igenom spärrarna Y, Q och K. X går med startlasern (Dette, 17 december 2026: alla krav en nivå lägre, Mk V togs bort)
    { id: 'laser2',  namn: 'Laser Mk',       text: 'Drill through hard rock gates', stat: 'laserNiva', kol: 3, rad: 3, kraver: 'rackvidd',
      nivaer: [[650, 2], [2250, 3], [3500, 4]] },   // Dette, december 2026: allt över 500 mynt i trädet kostar hälften så mycket över 500 (förut 800 / 4000 / 6500 / 8000)
    // Ljus
    { id: 'lampa',   namn: 'Lamp',           text: 'See further in the dark', stat: 'lampa',      kol: 4, rad: 0, kraver: null,
      nivaer: [[18, 40], [100, 54], [390, 72], [850, 96]] },   // större steg än förut (52/66/82/100), så att varje köp märks
    { id: 'sken',    namn: 'Wide Beam',      text: 'Light fades out further', stat: 'lampaSken',  kol: 4, rad: 1, kraver: 'lampa',
      nivaer: [[210, 2.8], [680, 3.6]] },                      // förut 3.2 / 3.9
    // Vapen (nivå 1 = köp vapnet, nivå 2 och 3 gör det bättre)
    { id: 'puls',    namn: 'Pulse Gun',      text: 'Fast auto-gun',          stat: 'vapen.puls.niva',  kol: 5, rad: 0, kraver: null,
      nivaer: [[60, 1], [350, 2], [850, 3]] },
    { id: 'kanon',   namn: 'Heavy Cannon',   text: 'Slow, hits very hard',   stat: 'vapen.kanon.niva', kol: 5, rad: 1, kraver: 'puls',
      nivaer: [[520, 1], [1500, 2], [3400, 3]] },
    { id: 'sprid',   namn: 'Spread Shot',    text: 'Fans out, hits several', stat: 'vapen.sprid.niva', kol: 5, rad: 2, kraver: 'puls',
      nivaer: [[750, 1], [1950, 2], [3950, 3]] },
  ],
  // Sista rutan i trädet: ny raket till en ny planet (kommer senare)
  nyRaket: { namn: 'Rocket Mk II', text: 'Fly to a new planet', pris: 5250, kraver: ['tal', 'laser2', 'kanon', 'eko', 'varme'] },

  // ---- Uppdrag (quests) och diamanter ----
  // Man har 'aktiva' uppdrag samtidigt. De kommer i listans ordning. Ett uppdrag som inte går att klara än
  // (kraver) hoppas över tills det går, och tar sedan nästa lediga plats.
  // Framstegen sparas mellan rundorna. När ett är klart blir det grönt med en CLAIM-knapp. Trycker man på den
  // får man diamanterna, och nästa uppdrag tar platsen direkt.
  //   typ:  'lever' = lämna kristaller (sort: 'bla', 'gron', 'lila' eller 'alla') på basen eller en drop zone
  //         'doda'  = döda fiender (sort: 'flad', 'torn', 'dron' eller 'alla')
  //         'djup'  = nå ett djup i meter (antal = meter)
  //         'kista' = lämna skattkistor i lådan
  //         'hacka' = hacka sönder kristallblock
  //   antal:   hur många (eller hur djupt)
  //   diamant: belöningen i diamanter. Långa uppdrag ger mer.
  //   kraver:  { vapen: true } = man måste ha köpt ett vapen, { laser: 2 } = minst Laser Mk II
  uppdrag: {
    aktiva: 3,
    // Huvuduppdraget står alltid överst, så att man vet vad målet är (Dette). Klaras när man tar sig ut ur flyktbanan.
    huvud: { text: 'Reach the next planet', diamant: 50 },
    lista: [
      { id: 'u1',  typ: 'lever', sort: 'bla',  antal: 6,   diamant: 3 },
      { id: 'u2',  typ: 'djup',               antal: 25,  diamant: 3 },
      { id: 'u3',  typ: 'hacka',              antal: 8,   diamant: 4 },
      { id: 'u4',  typ: 'lever', sort: 'bla',  antal: 30,  diamant: 6 },
      { id: 'u5',  typ: 'djup',               antal: 45,  diamant: 5 },
      { id: 'u6',  typ: 'kista',              antal: 1,   diamant: 4 },
      { id: 'u7',  typ: 'doda',  sort: 'flad', antal: 3,   diamant: 5,  kraver: { vapen: true } },
      { id: 'u8',  typ: 'lever', sort: 'gron', antal: 15,  diamant: 6 },
      { id: 'u9',  typ: 'hacka',              antal: 40,  diamant: 8 },
      { id: 'u10', typ: 'djup',               antal: 65,  diamant: 7,  kraver: { laser: 1 } },
      { id: 'u11', typ: 'doda',  sort: 'torn', antal: 5,   diamant: 7,  kraver: { vapen: true } },
      { id: 'u12', typ: 'kista',              antal: 5,   diamant: 9 },
      { id: 'u13', typ: 'lever', sort: 'alla', antal: 150, diamant: 14 },
      { id: 'u14', typ: 'lever', sort: 'gron', antal: 50,  diamant: 10 },
      { id: 'u15', typ: 'doda',  sort: 'alla', antal: 25,  diamant: 10, kraver: { vapen: true } },
      { id: 'u16', typ: 'djup',               antal: 90,  diamant: 10, kraver: { laser: 2 } },
      { id: 'u26', typ: 'kista',              antal: 10,  diamant: 11 },
      { id: 'u17', typ: 'lever', sort: 'lila', antal: 20,  diamant: 12, kraver: { laser: 2 } },
      { id: 'u18', typ: 'doda',  sort: 'dron', antal: 8,   diamant: 12, kraver: { vapen: true, laser: 2 } },
      { id: 'u19', typ: 'kista',              antal: 15,  diamant: 14 },
      { id: 'u20', typ: 'djup',               antal: 110, diamant: 14, kraver: { laser: 3 } },
      { id: 'u21', typ: 'lever', sort: 'lila', antal: 100, diamant: 22, kraver: { laser: 2 } },
      { id: 'u22', typ: 'hacka',              antal: 300, diamant: 22 },
      { id: 'u23', typ: 'doda',  sort: 'alla', antal: 100, diamant: 24, kraver: { vapen: true } },
      { id: 'u24', typ: 'djup',               antal: 155, diamant: 25, kraver: { laser: 4 } },
      { id: 'u27', typ: 'kista',              antal: 20,  diamant: 18 },   // alla kistor (kista.fasta)
      { id: 'u25', typ: 'lever', sort: 'alla', antal: 1000, diamant: 40 },
    ],
  },
  // Diamantträdet: ett eget skillträd som köps med diamanter (Dette, december 2026).
  // Uppgraderingarna är permanenta (följer med till nästa planet) och små med flit, bara marginellt bättre.
  // Spelaren ser bara leveln, inte siffrorna.
  //   procent: hur många procent bättre per level (gånger värdet från det vanliga skillträdet)
  //   plus:    eller ett fast tillägg per level (för heltal som lastrum och energi)
  // Pris: prisStart diamanter för level 1, och varje level i samma gren kostar prisOkning diamanter mer (5, 8, 11, 14, 17 ...).
  // Linjärt med flit (Dette): blir det för dyrt tappar man motivationen.
  diamantTrad: {
    prisStart: 5,
    prisOkning: 3,
    maxNiva: 10,
    grenar: [
      { id: 'dMotor',  namn: 'Rocket',      text: 'Slightly stronger engine', stat: 'motorkraft',       procent: 2 },
      { id: 'dLast',   namn: 'Cargo',       text: 'Slightly more cargo space', stat: 'lastrum',         plus: 1 },
      { id: 'dEnergi', namn: 'Energy',      text: 'Slightly more max energy', stat: 'energiMax',        plus: 1 },
      { id: 'dKrok',   namn: 'Hook',        text: 'Hook grabs from slightly further', stat: 'kista.krokAvstand', procent: 5 },
      { id: 'dFart',   namn: 'Speed',       text: 'Slightly faster flight',   stat: 'maxFart',          procent: 2 },
      { id: 'dTank',   namn: 'Fuel',        text: 'Slightly bigger fuel tank', stat: 'bransleMax',      procent: 2 },
      { id: 'dLaser',  namn: 'Laser',       text: 'Slightly faster mining',   stat: 'laserStyrka',      procent: 2 },
      { id: 'dLampa',  namn: 'Lamp',        text: 'Slightly brighter lamp',   stat: 'lampa',            procent: 2 },
    ],
  },

  // ---- Kamera och ljud ----
  rutorKortsida: 14,      // hur många rutor som syns på skärmens kortaste håll (högre = mer utzoomat)
  kameraMjukhet: 6,       // högre = kameran hänger med snabbare
  ljud: true,
  // Bakgrundsmusik (en slinga per biom, gjord i kod). 0 = ingen musik, 1 = full volym.
  musik: 0.5,
};
