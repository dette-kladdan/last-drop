// =============================================================
//  LAST DROP – SPELET
//  Värden finns i config.js, kartan i karta.js, bilderna i assets/.
// =============================================================
(() => {
  'use strict';
  const C = window.CONFIG;
  let KARTA = window.KARTA;
  let flykt = false;     // true = flyktbanan upp till nästa planet (flykt.js) i stället för grottan
  const T = 16;          // rutstorlek i pixlar
  const SKEPP_R = 6;     // raketens kollisionsradie

  const canvas = document.getElementById('spel');
  const ctx = canvas.getContext('2d');
  const $ = id => document.getElementById(id);

  // ---------------------------------------------------------
  //  BILDER (byt ut filerna i assets/ – samma namn och storlek)
  // ---------------------------------------------------------
  const BILDER = {
    ship: 'ship', flame: 'flame', wall: 'wall', bg: 'cave_bg',
    wallTiles: 'wall_tiles', wallInner: 'wall_inner',
    r: 'rock_soft', R: 'rock_hard', X: 'rock_super', Y: 'rock_ultra', Q: 'rock_core', K: 'rock_deep', b: 'ore_blue', g: 'ore_green', p: 'ore_purple',
    B: 'pad_base', D: 'pad_drop',
    grus: 'gravel', bla: 'crystal_blue', gron: 'crystal_green', lila: 'crystal_purple',
    bat: 'bat', drone: 'drone', turret: 'turret', stalactite: 'stalactite', block: 'block', lava: 'lava',
    chest: 'chest', bin: 'bin', meteor: 'meteor', boss: 'boss',
    orbB: 'orb_blue', orbG: 'orb_green', orbP: 'orb_purple',   // kristallkloten som svävar
    junk: 'junk',   // skräp på golven, fem bilder bredvid varandra
  };
  // Varje biom har egna väggar, innerhörn och bakgrund
  C.biomer.forEach((b, i) => {
    BILDER['vt' + i] = 'wall_tiles' + b.bilder;
    BILDER['vi' + i] = 'wall_inner' + b.bilder;
    BILDER['bg' + i] = 'cave_bg' + b.bilder;
    BILDER['vs' + i] = 'wall_slopes' + b.bilder;
  });
  const RESERVFARG = {
    ship: '#ddd', flame: '#f90', wall: '#4b4159', bg: '#1b2030', wallTiles: '#4b4159', wallInner: '#4b4159', r: '#7a5a40', R: '#6b6070',
    X: '#5a3a48', Y: '#3a5a78', Q: '#8a3020', K: '#5a2a6a', b: '#48a8f8', g: '#58d070', p: '#b060f0', B: '#f8d848', D: '#58d070',
    grus: '#9a7454', bla: '#48a8f8', gron: '#58d070', lila: '#b060f0', chest: '#c89a20',
    orbB: '#48a8f8', orbG: '#58d070', orbP: '#b060f0',
  };
  const img = {};
  function laddaBilder() {
    return Promise.all(Object.entries(BILDER).map(([k, fil]) => new Promise(klar => {
      const i = new Image();
      i.onload = () => { img[k] = i; klar(); };
      i.onerror = () => { img[k] = null; console.warn('Saknar bild: assets/' + fil + '.png'); klar(); };
      i.src = 'assets/' + fil + '.png';
    })));
  }
  function rita(nyckel, x, y) {
    const i = img[nyckel];
    if (i) ctx.drawImage(i, Math.round(x), Math.round(y));
    else { ctx.fillStyle = RESERVFARG[nyckel] || '#f0f'; ctx.fillRect(Math.round(x), Math.round(y), T, T); }
  }
  // Rita en bildruta ur ett ark (t.ex. fladdermusens vingslag)
  function ritaRuta(nyckel, ruta, x, y) {
    const i = img[nyckel];
    if (i) ctx.drawImage(i, ruta * T, 0, T, T, Math.round(x), Math.round(y), T, T);
    else { ctx.fillStyle = '#f0f'; ctx.fillRect(Math.round(x) + 4, Math.round(y) + 4, 8, 8); }
  }

  // ---------------------------------------------------------
  //  SPARAT (pengar och upptäckta drop zones)
  // ---------------------------------------------------------
  const SPARNYCKEL = 'lastdrop_v1';
  const spar = { pengar: 0, zoner: [] };
  try { Object.assign(spar, JSON.parse(localStorage.getItem(SPARNYCKEL)) || {}); } catch (e) { /* inget sparat */ }
  function spara() { try { localStorage.setItem(SPARNYCKEL, JSON.stringify(spar)); } catch (e) { /* ok */ } }
  if (!spar.nivaer) spar.nivaer = {};
  // Diamanter, diamantträdet och uppdragen (quests)
  function nyUppdragSpar() { return { aktiva: [], fram: {}, klara: [] }; }
  if (typeof spar.diamanter !== 'number') spar.diamanter = 0;
  if (!spar.dNivaer) spar.dNivaer = {};
  if (!spar.uppdrag) spar.uppdrag = nyUppdragSpar();
  // Gamla sparfiler (innan CLAIM fanns): klara uppdrag där diamanterna redan betalats tas bort
  spar.uppdrag.aktiva = spar.uppdrag.aktiva.filter(a => !a.klar || a.claim);
  if (spar.uppdrag.huvudKlar && spar.uppdrag.huvudClaimad === undefined) spar.uppdrag.huvudClaimad = true;

  // ---------------------------------------------------------
  //  SKILLTRÄDET – uppgraderingar ändrar värdena i CONFIG
  // ---------------------------------------------------------
  const BAS = JSON.parse(JSON.stringify(window.CONFIG));   // startraketens värden
  const hamta = (o, s) => s.split('.').reduce((a, k) => a[k], o);
  function satt(o, s, v) { const d = s.split('.'), sist = d.pop(); d.reduce((a, k) => a[k], o)[sist] = v; }
  const nivaAv = id => spar.nivaer[id] || 0;
  const DT = C.diamantTrad;
  const dNivaAv = id => spar.dNivaer[id] || 0;
  function tillampaUppgraderingar() {
    for (const g of DT.grenar) satt(C, g.stat, hamta(BAS, g.stat));
    for (const u of C.uppgraderingar) {
      const n = Math.min(nivaAv(u.id), u.nivaer.length);
      satt(C, u.stat, n ? u.nivaer[n - 1][1] : hamta(BAS, u.stat));
    }
    // Diamantträdet: små permanenta bonusar ovanpå det vanliga skillträdet
    for (const g of DT.grenar) {
      const n = dNivaAv(g.id);
      if (!n) continue;
      const v = hamta(C, g.stat);
      satt(C, g.stat, g.plus ? v + g.plus * n : v * (1 + (g.procent || 0) / 100 * n));
    }
  }
  tillampaUppgraderingar();

  // ---------------------------------------------------------
  //  UPPDRAG (quests) – ger diamanter
  // ---------------------------------------------------------
  const UPP = C.uppdrag.lista;
  const uppdragAv = id => UPP.find(u => u.id === id);
  const harVapen = () => Object.values(C.vapen).some(v => v.niva > 0);
  function uppdragOppet(u) {
    const k = u.kraver || {};
    if (k.vapen && !harVapen()) return false;
    if (k.laser && C.laserNiva < k.laser) return false;
    return true;
  }
  // Fyller lediga platser med nästa uppdrag i listan. taBortKlara = de avbockade försvinner (görs när en runda startar)
  function fyllUppdrag(taBortKlara) {
    const s = spar.uppdrag;
    s.aktiva = s.aktiva.filter(a => uppdragAv(a.id) && !(taBortKlara && a.klar));
    for (const u of UPP) {
      if (s.aktiva.length >= C.uppdrag.aktiva) break;
      if (s.klara.includes(u.id) || s.aktiva.some(a => a.id === u.id) || !uppdragOppet(u)) continue;
      s.aktiva.push({ id: u.id, klar: false });
    }
    // kistorna är fasta, så ett nytt kistuppdrag börjar på antalet kistor man redan har tagit
    if (spar.kistorTagna && spar.kistorTagna.length) uppdragFram('kista', null, spar.kistorTagna.length, true);
    spara();
  }
  // Något hände som kan räknas till ett uppdrag. max = värdet är ett djup (det största räknas), annars läggs n till.
  function uppdragFram(typ, sort, n = 1, max) {
    if (flykt || !n) return;
    const s = spar.uppdrag;
    let andrat = false;
    for (const a of s.aktiva) {
      const u = uppdragAv(a.id);
      if (a.klar || !u || u.typ !== typ) continue;
      if (u.sort && u.sort !== 'alla' && u.sort !== sort) continue;
      const fore = s.fram[u.id] || 0;
      const efter = max ? Math.max(fore, n) : fore + n;
      if (efter === fore) continue;
      s.fram[u.id] = efter; andrat = true;
      if (efter >= u.antal) {
        // Klart! Diamanterna får man när man trycker CLAIM i listan (Dette)
        a.klar = true; a.claim = true; s.klara.push(u.id);
        toast('Quest complete! Claim it for ' + u.diamant + ' ◆');
        ljud.leverans();
      }
    }
    if (andrat) spara();
  }
  const SORTNAMN = { bla: 'blue crystals', gron: 'green crystals', lila: 'purple crystals', alla: 'crystals' };
  const FIENDENAMN = { flad: 'bats', torn: 'turrets', dron: 'drones', alla: 'enemies' };
  function uppdragText(u) {
    if (u.typ === 'lever') return 'Deliver ' + u.antal + ' ' + SORTNAMN[u.sort || 'alla'];
    if (u.typ === 'doda') return 'Destroy ' + u.antal + ' ' + FIENDENAMN[u.sort || 'alla'];
    if (u.typ === 'djup') return 'Reach ' + u.antal + ' m depth';
    if (u.typ === 'kista') return 'Drop ' + u.antal + (u.antal === 1 ? ' chest' : ' chests') + ' in a bin';
    if (u.typ === 'hacka') return 'Mine ' + u.antal + ' crystal blocks';
    return '?';
  }
  // Listan med de aktiva uppdragen (visas i menyn, efter rundan och på pauskartan)
  function uppdragHtml() {
    const s = spar.uppdrag;
    const rader = s.aktiva.map(a => {
      const u = uppdragAv(a.id); if (!u) return '';
      const f = Math.min(s.fram[u.id] || 0, u.antal);
      const fram = u.typ === 'djup' ? f + '/' + u.antal + ' m' : f + '/' + u.antal;
      const hoger = a.klar ? `<button class="claimKnapp" data-claim="${u.id}">CLAIM ◆${u.diamant}</button>` : `${fram} <b class="diamant">◆${u.diamant}</b>`;
      return `<div class="uppdrag${a.klar ? ' klar' : ''}"><span>${a.klar ? '✔' : '□'} ${uppdragText(u)}</span><span>${hoger}</span></div>`;
    }).join('');
    const h = C.uppdrag.huvud, hk = !!s.huvudKlar, hc = !!s.huvudClaimad;
    let hHoger = `GOAL <b class="diamant">◆${h && h.diamant}</b>`;
    if (hk && !hc) hHoger = `<button class="claimKnapp" data-claim="huvud">CLAIM ◆${h.diamant}</button>`;
    else if (hc) hHoger = 'DONE';
    const huvud = h ? `<div class="uppdrag huvud${hk ? ' klar' : ''}"><span>${hk ? '✔' : '★'} ${h.text}</span><span>${hHoger}</span></div>` : '';
    return `<div class="uppdragRubrik">QUESTS <span class="diamant">◆ ${spar.diamanter}</span></div>` + huvud + (rader || '<div class="uppdrag">All quests done!</div>');
  }
  function visaUppdrag() {
    document.querySelectorAll('.uppdragLista').forEach(e => { e.innerHTML = uppdragHtml(); });
  }
  // CLAIM: man får diamanterna, och nästa uppdrag tar platsen direkt
  function claima(id) {
    const s = spar.uppdrag;
    let d = 0;
    if (id === 'huvud') {
      if (!s.huvudKlar || s.huvudClaimad) return;
      s.huvudClaimad = true; d = C.uppdrag.huvud.diamant;
    } else {
      const a = s.aktiva.find(x => x.id === id && x.klar);
      if (!a) return;
      s.aktiva = s.aktiva.filter(x => x !== a);
      d = uppdragAv(id).diamant;
    }
    spar.diamanter += d;
    fyllUppdrag(false);
    ljud.start(); ljud.ny(); ljud.leverans();
    toast('+' + d + ' ◆ diamonds!');
    visaUppdrag();
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.claimKnapp');
    if (b) claima(b.dataset.claim);
  });

  // ---------------------------------------------------------
  //  DIAMANTTRÄDET – permanenta små uppgraderingar
  // ---------------------------------------------------------
  const dPris = n => DT.prisStart + DT.prisOkning * n;
  let dtradFran = 'meny';
  function visaDtrad(fran) {
    if (fran) dtradFran = fran;
    $('dtradDiamanter').textContent = spar.diamanter;
    const yta = $('dtradYta');
    yta.innerHTML = '';
    for (const g of DT.grenar) {
      const n = dNivaAv(g.id);
      const b = document.createElement('button');
      b.className = 'nod';
      let pris;
      if (n >= DT.maxNiva) { pris = 'MAX'; b.classList.add('max'); }
      else {
        const p = dPris(n);
        pris = '◆ ' + p;
        b.classList.add(spar.diamanter >= p ? 'kan' : 'dyr');
        b.addEventListener('click', () => {
          if (spar.diamanter < p) { ljud.tom(); return; }
          spar.diamanter -= p; spar.dNivaer[g.id] = n + 1; spara();
          tillampaUppgraderingar(); ljud.leverans(); visaDtrad();
        });
      }
      b.innerHTML = `<div class="namn">${g.namn}</div><div class="pips">Lv ${n}</div><div class="info">${g.text}</div><div class="pris">${pris}</div>`;
      yta.appendChild(b);
    }
    $('dtrad').classList.remove('dold');
    $('meny').classList.add('dold');
    $('slut').classList.add('dold');
  }
  function stangDtrad() {
    $('dtrad').classList.add('dold');
    if (dtradFran === 'slut') { visaUppdrag(); $('slut').classList.remove('dold'); }
    else visaMeny();
  }

  const GRENAR = ['ENGINE', 'FUEL & CARGO', 'HULL', 'MINING', 'LIGHT', 'WEAPONS'];
  let tradFran = 'meny';
  function visaTrad(fran) {
    if (fran) tradFran = fran;
    const yta = $('tradYta');
    yta.innerHTML = '';
    $('tradMynt').textContent = spar.pengar;
    // Trädet växer nerifrån och upp (Dette): grenarnas namn längst ner, första rutan i varje gren
    // ovanför namnet, och den nya raketen högst upp. Rad 1 = raketen, sedan rad (rader-1) ... 0, sist namnen.
    const knappar = {};
    const rader = Math.max(...C.uppgraderingar.map(u => u.rad)) + 1;
    const gridRad = rad => rader - rad + 1;
    GRENAR.forEach((g, i) => {
      const d = document.createElement('div');
      d.className = 'grenRubrik'; d.textContent = g;
      d.style.gridColumn = i + 1; d.style.gridRow = rader + 2;
      yta.appendChild(d);
    });
    for (const u of C.uppgraderingar) {
      const n = nivaAv(u.id), max = u.nivaer.length;
      const foralder = u.kraver && C.uppgraderingar.find(x => x.id === u.kraver);
      const last = foralder && nivaAv(u.kraver) < 1;
      const b = document.createElement('button');
      b.className = 'nod';
      b.style.gridColumn = u.kol + 1; b.style.gridRow = gridRad(u.rad);
      const pips = '■'.repeat(n) + '□'.repeat(max - n);
      let pris;
      if (n >= max) { pris = 'MAX'; b.classList.add('max'); }
      else if (last) { pris = 'Requires ' + foralder.namn; b.classList.add('last'); }
      else {
        const p = u.nivaer[n][0];
        pris = p + ' coins';
        b.classList.add(spar.pengar >= p ? 'kan' : 'dyr');
        b.addEventListener('click', () => kop(u));
      }
      b.innerHTML = `<div class="namn">${u.namn}</div><div class="pips">${pips}</div><div class="info">${u.text}</div><div class="pris">${pris}</div>`;
      yta.appendChild(b);
      knappar[u.id] = b;
    }
    // Ny raket högst upp (toppen av trädet)
    const r = C.nyRaket;
    const klar = r.kraver.every(id => nivaAv(id) >= 1);
    const rb = document.createElement('button');
    rb.className = 'nod raket' + (klar ? '' : ' last');
    rb.style.gridRow = 1;
    const namnen = r.kraver.map(id => C.uppgraderingar.find(x => x.id === id).namn).join(', ');
    // Köpt raket = knappen skjuter upp en på flyktbanan
    let rpris;
    if (spar.raket) { rpris = 'Bought! Start at the base and fly up'; rb.classList.add('max'); }
    else if (klar) {
      rpris = r.pris + ' coins';
      rb.classList.add(spar.pengar >= r.pris ? 'kan' : 'dyr');
      rb.addEventListener('click', () => {
        if (spar.pengar < r.pris) { ljud.tom(); return; }
        spar.pengar -= r.pris; spar.raket = true; spara();
        ljud.leverans(); toast(r.namn + ' is ready! Start at the base and fly up.');
        visaTrad(tradFran);
      });
    } else rpris = 'Requires ' + namnen;
    rb.innerHTML = `<div class="namn">${r.namn}</div><div class="info">${r.text}</div><div class="pris">${rpris}</div>`;
    yta.appendChild(rb);
    knappar._raket = rb;

    // Streck mellan rutorna (Dette: inga streck rakt över andra rutor).
    // Rutor direkt ovanför varandra får ett rakt streck. Hoppar strecket över en ruta går det istället
    // i mellanrummet bredvid kolumnen, och streck till raketen samlas längs en "buss" precis under raketen.
    requestAnimationFrame(() => {
      const ram = yta.getBoundingClientRect();
      const R = el => { const q = el.getBoundingClientRect(); return { l: q.left - ram.left, r: q.right - ram.left, t: q.top - ram.top, b: q.bottom - ram.top, cx: (q.left + q.right) / 2 - ram.left, cy: (q.top + q.bottom) / 2 - ram.top }; };
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const vag = (pts, farg) => {
        const l = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        l.setAttribute('points', pts.map(p => p.join(',')).join(' '));
        l.setAttribute('fill', 'none'); l.setAttribute('stroke', farg); l.setAttribute('stroke-width', 3);
        l.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(l);
      };
      // kolumnernas kanter, och x för mellanrummet g (g = 0 vänster om första kolumnen, g = k+1 höger om kolumn k)
      const kolL = [], kolR = [];
      for (const u of C.uppgraderingar) { const q = R(knappar[u.id]); kolL[u.kol] = Math.min(kolL[u.kol] ?? 1e9, q.l); kolR[u.kol] = Math.max(kolR[u.kol] ?? -1e9, q.r); }
      const nk = GRENAR.length;
      const gapX = g => g <= 0 ? kolL[0] - 6 : g >= nk ? kolR[nk - 1] + 6 : (kolR[g - 1] + kolL[g]) / 2;
      // två streck får inte gå i samma mellanrum på samma höjd: då tar det andra mellanrummet på andra sidan
      const upptagna = [];
      const valjGap = (kol, y1, y2) => {
        const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
        for (const g of [kol + 1, kol]) if (!upptagna.some(x => x.g === g && x.lo < hi && lo < x.hi)) { upptagna.push({ g, lo, hi }); return g; }
        return kol + 1;
      };
      const sida = (q, g, kol) => g > kol ? q.r : q.l;
      for (const u of C.uppgraderingar) if (u.kraver) {
        const fu = C.uppgraderingar.find(x => x.id === u.kraver);
        const a = R(knappar[fu.id]), b = R(knappar[u.id]), farg = nivaAv(fu.id) ? '#58d070' : '#4a4460';
        if (fu.kol === u.kol && Math.abs(fu.rad - u.rad) === 1) vag([[a.cx, a.t], [b.cx, b.b]], farg);
        else {
          const g = valjGap(u.kol, a.cy, b.cy), x = gapX(g);
          vag([[sida(a, g, fu.kol), a.cy], [x, a.cy], [x, b.cy], [sida(b, g, u.kol), b.cy]], farg);
        }
      }
      const rr = R(rb);
      const toppRad = Math.min(...C.uppgraderingar.map(u => R(knappar[u.id]).t));
      const buss = (rr.b + toppRad) / 2;
      for (const id of r.kraver) {
        const u = C.uppgraderingar.find(x => x.id === id), a = R(knappar[id]), farg = nivaAv(id) ? '#d04040' : '#4a4460';
        if (u.rad === rader - 1 && a.cx > rr.l && a.cx < rr.r) { vag([[a.cx, a.t], [a.cx, rr.b]], farg); continue; }
        const g = valjGap(u.kol, a.cy, buss), x = gapX(g);
        const tx = Math.max(rr.l + 12, Math.min(rr.r - 12, x));
        vag([[sida(a, g, u.kol), a.cy], [x, a.cy], [x, buss], [tx, buss], [tx, rr.b]], farg);
      }
      yta.prepend(svg);
    });

    $('trad').classList.remove('dold');
    $('meny').classList.add('dold');
    $('slut').classList.add('dold');
  }
  function kop(u) {
    const n = nivaAv(u.id);
    if (n >= u.nivaer.length) return;
    const p = u.nivaer[n][0];
    if (spar.pengar < p) { ljud.tom(); return; }
    spar.pengar -= p;
    spar.nivaer[u.id] = n + 1;
    spara();
    tillampaUppgraderingar();
    ljud.leverans();
    visaTrad();
  }
  function stangTrad() {
    $('trad').classList.add('dold');
    if (tradFran === 'slut') $('slut').classList.remove('dold');
    else visaMeny();
  }

  // ---------------------------------------------------------
  //  VÄRLDEN
  // ---------------------------------------------------------
  const FAST = new Set('#rRXYQKbgpBD');
  const HACKBAR = new Set('rRXYQKbgp');
  let W = 0, H = 0, grid = [], liv = [], ytRad = 0;
  let bas = null, zoner = [];
  let klot = [], kristallAnkare = [];   // kristallkloten som svävar (se KRISTALLKLOT nedan)

  function byggVarld() {
    KARTA = flykt ? window.FLYKT : window.KARTA;
    H = KARTA.length;
    W = Math.max(...KARTA.map(r => r.length));
    const forstaBerg = flykt ? 0 : KARTA.findIndex(r => r.includes('#'));
    ytRad = KARTA.findIndex(r => r.includes('.'));
    if (ytRad < 0) ytRad = H;   // flyktbanan har ingen grotta: allt räknas som ute i ljuset
    grid = []; liv = []; kristallAnkare = [];
    for (let y = 0; y < H; y++) {
      const fyll = y < forstaBerg ? ' ' : '#';
      const rad = [], lrad = [];
      for (let x = 0; x < W; x++) {
        let ch = KARTA[y][x] ?? fyll;
        // b, g och p i kartan = ett kristallklot som svävar på den rutan (byggKlot). Själva rutan är luft.
        if (ch === 'b' || ch === 'g' || ch === 'p') {
          kristallAnkare.push({ x, y, typ: ch });
          ch = '.';
        }
        rad.push(ch);
        lrad.push(HACKBAR.has(ch) ? C.stenar[ch].liv : 0);
      }
      grid.push(rad); liv.push(lrad);
    }
    // Hål man redan har hackat i spärrarna är kvar
    if (!flykt) for (const k of spar.hal || []) {
      const [x, y] = k.split(',').map(Number);
      if (grid[y] && 'XYQK'.includes(grid[y][x])) { grid[y][x] = '.'; liv[y][x] = 0; }
    }
    byggVarelser();
    // Hitta landningsplattor
    bas = null; zoner = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const ch = grid[y][x];
        if ((ch === 'B' || ch === 'D') && (x === 0 || grid[y][x - 1] !== ch)) {
          let x2 = x;
          while (x2 + 1 < W && grid[y][x2 + 1] === ch) x2++;
          const p = { typ: ch, x0: x, x1: x2, y, cx: (x + x2 + 1) / 2 * T, topp: y * T };
          if (ch === 'B') { if (!bas) bas = p; }
          else { p.id = zoner.length; zoner.push(p); }
        }
      }
    }
    if (!flykt) flyttaZonNummer();
    // Varje platta får en låda bredvid sig, där man släpper skattkistor
    korgar = [];
    for (const p of [bas, ...zoner]) {
      if (!p || flykt) continue;
      const fast = (x, y) => FAST.has(grid[y]?.[x] ?? '#');
      hitta: for (const x of [p.x1 + 2, p.x0 - 2, p.x1 + 1, p.x0 - 1, p.x1 + 3, p.x0 - 3]) {
        for (const ty of [p.y - 1, p.y, p.y - 2]) {
          // lådan står på marken bredvid plattan: luft där den står, fast mark under, luft ovanför
          const under = grid[ty + 1]?.[x];
          if (!fast(x, ty) && !fast(x, ty - 1) && fast(x, ty + 1) && under !== 'B' && under !== 'D') {
            korgar.push({ tx: x, ty, platta: p });
            plattRutor.add(x + ',' + (ty + 1));
            break hitta;
          }
        }
      }
    }
    rensaSned();   // kartan och de raka rutorna är klara: räkna backarna på nytt
    byggKlot();
    byggSkrap();
  }
  let korgar = [];
  // Drop zonerna numreras uppifrån och ner, så nya zoner i kartan flyttar numren. Hittade zoner och startpunkten
  // sparas som nummer, så de räknas om efter var zonerna ligger (Dette: man ska inte tappa det man hittat).
  // GAMLA_ZONER = kartan innan kristallkloten och de nya områdena (december 2026), för sparfiler från då.
  const GAMLA_ZONER = ['54,47', '20,54', '20,85', '51,92', '16,107', '57,112', '25,134', '26,150', '47,170', '49,195'];
  function flyttaZonNummer() {
    const nu = zoner.map(z => z.x0 + ',' + z.y);
    const forr = spar.zonKarta || GAMLA_ZONER;
    if (forr.join(';') !== nu.join(';')) {
      const nyttNr = id => nu.indexOf(forr[id]);
      spar.zoner = (spar.zoner || []).map(nyttNr).filter(i => i >= 0);
      if (typeof spar.start === 'number' && spar.start >= 0) {
        const n = nyttNr(spar.start);
        if (n >= 0) spar.start = n; else delete spar.start;
        valdStart = typeof spar.start === 'number' ? spar.start : -1;
      }
    }
    if (forr.join(';') !== nu.join(';') || !spar.zonKarta) { spar.zonKarta = nu; spara(); }
  }

  // ---------------------------------------------------------
  //  KRISTALLKLOT (Dette, december 2026): kristallerna svävar fritt i luften,
  //  så högt över marken att man måste hovra för att nå dem med lasern
  // ---------------------------------------------------------
  const KLOT_BILD = { b: 'orbB', g: 'orbG', p: 'orbP' };
  const KLOT_FARG = { b: [46, 134, 255], g: [126, 214, 28], p: [224, 64, 200] };   // klarblå, lime, magenta (som bilderna)
  // Hur långt lasern kan nå som mest (fullt uppgraderad Laser Range), plus marginal
  function klotMinAvstand() {
    const u = C.uppgraderingar.find(x => x.id === 'rackvidd');
    const max = Math.max(C.laserRackvidd, ...(u ? u.nivaer.map(n => n[1]) : []));
    return max + C.klot.marginal;
  }
  // Får ett klot sväva mitt i den här rutan? Luft runt omkring, och ingen mark inom laserns räckvidd.
  function klotPlats(tx, ty, minD) {
    if (ty <= ytRad + 1) return false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const c = ruta(tx + dx, ty + dy);
      if (FAST.has(c) || c === 'L' || c === ' ') return false;
    }
    const cx = tx * T + T / 2, cy = ty * T + T / 2, n = Math.ceil(minD / T) + 1;
    for (let fy = ty - 1; fy <= ty + n + 1; fy++) for (let fx = tx - n; fx <= tx + n; fx++) {
      // mark = fast ruta med luft ovanför: där kan raketen stå (mitten cirka 7 pixlar över ytan)
      if (!arFast(fx, fy) || arFast(fx, fy - 1) || ruta(fx, fy - 1) === 'L') continue;
      const sx = Math.max(fx * T + 2, Math.min(fx * T + T - 2, cx)), sy = fy * T - 7;
      if (Math.hypot(cx - sx, cy - sy) < minD) return false;
    }
    // inte för nära landningsplattorna
    for (const p of [bas, ...zoner]) if (p && Math.abs(p.cx - cx) < 4 * T && Math.abs(p.topp - cy) < 5 * T) return false;
    return true;
  }
  function byggKlot() {
    klot = [];
    if (flykt) return;
    const minD = klotMinAvstand(), avst = C.klot.avstand || 3;
    const ledig = (x, y, a = avst) => { for (const o of klot) if (Math.abs(o.tx - x) < a && Math.abs(o.ty - y) < a) return false; return true; };
    const nytt = (tx, ty, typ) => {
      const st = C.stenar[typ];
      klot.push({ tx, ty, typ, bx: tx * T + T / 2, by: ty * T + T / 2, x: tx * T + T / 2, y: ty * T + T / 2,
        fas: rutHash(tx, ty, 77) * 6.28, liv: st.liv, max: st.liv, r: C.klot.radie, skakT: 0 });
    };
    // 1. De fasta kloten högst upp i kartan (blå klot nära starten, så första rundan alltid går att klara):
    //    på sin ruta, eller närmaste lediga plats i luften om rutan inte duger (sök genom grottan, inte genom berget).
    //    Djupare b/g/p i karta.js används inte av spelet längre (bara av balanssimuleringen), kloten där slumpas.
    let missade = 0;
    for (const a of kristallAnkare) {
      if (a.y > ytRad + C.klot.fastaRader) continue;
      const sett = new Set([a.x + ',' + a.y]), ko = [[a.x, a.y, 0]];
      let hittad = null;
      while (ko.length) {
        const [x, y, d] = ko.shift();
        if (klotPlats(x, y, minD) && ledig(x, y, 3)) { hittad = [x, y]; break; }   // de fasta får ligga tätare
        if (d >= C.klot.sokRadie) continue;
        for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
          const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
          if (sett.has(k) || arFast(nx, ny) || ruta(nx, ny) === 'L') continue;
          sett.add(k); ko.push([nx, ny, d + 1]);
        }
      }
      a.plats = hittad;
      if (hittad) nytt(hittad[0], hittad[1], a.typ); else missade++;
    }
    // 2. Resten slumpas varje runda (Dette): olika platser och lite olika antal, färgen efter djupet
    //    (mest blå högt upp, mest lila längst ner, men lite av varje överallt)
    //    Inga slumpade klot nära platsen där rundan börjar (Dette): minst klot.startAvstand rutor bort.
    const sp = startPlatta(), sx = sp.cx / T, sy = sp.topp / T, sa = C.klot.startAvstand || 0;
    const perBiom = C.biomer.map(() => []);
    for (let ty = ytRad + C.klot.fastaRader + 1; ty < H; ty++) for (let tx = 0; tx < W; tx++)
      if (klotPlats(tx, ty, minD) && Math.hypot(tx + 0.5 - sx, ty + 0.5 - sy) >= sa) perBiom[Math.min(perBiom.length - 1, biomVid(tx, ty))].push([tx, ty]);
    perBiom.forEach((platser, b) => {
      const [lo, hi] = C.klot.antal[Math.min(b, C.klot.antal.length - 1)];
      const mal = lo + Math.floor(Math.random() * (hi - lo + 1));
      const [pb, pg] = C.klot.farger[Math.min(b, C.klot.farger.length - 1)];
      for (let i = 0, forsok = 0; i < mal && platser.length && forsok < 400; forsok++) {
        const [tx, ty] = platser[Math.floor(Math.random() * platser.length)];
        if (!ledig(tx, ty)) continue;
        const r = Math.random() * 100;
        nytt(tx, ty, r < pb ? 'b' : r < pb + pg ? 'g' : 'p');
        i++;
      }
    });
    if (missade && window.LD) console.log('Kristallklot: ' + missade + ' kristaller i kartan hittade ingen plats i luften');
  }
  // ---------------------------------------------------------
  //  SKRÄP PÅ GOLVEN, bara för stämningen (Dette, december 2026): skelett, tunnor, skyltar, raketvrak och lådor.
  //  Ren dekor (man krockar inte), samma ställen varje runda, bara lite grann per biom. Bilderna: assets/junk.png.
  // ---------------------------------------------------------
  let skrap = [];
  function byggSkrap() {
    skrap = [];
    if (flykt || !C.skrap) return;
    const perBiom = C.biomer.map(() => []);
    for (let ty = ytRad + 2; ty < H - 1; ty++) for (let tx = 1; tx < W - 1; tx++) {
      // plant golv tre rutor brett, luft ovanför, inga backar
      if (ruta(tx, ty) !== '.' || ruta(tx, ty - 1) !== '.') continue;
      if (!arFast(tx - 1, ty + 1) || !arFast(tx, ty + 1) || !arFast(tx + 1, ty + 1)) continue;
      if (ruta(tx, ty + 1) !== '#' || snedInfo(tx - 1, ty + 1) || snedInfo(tx, ty + 1) || snedInfo(tx + 1, ty + 1)) continue;
      if (arFast(tx - 1, ty) || arFast(tx + 1, ty)) continue;
      if ([bas, ...zoner].some(p => p && Math.abs(p.cx - (tx * T + 8)) < 5 * T && Math.abs(p.topp - ty * T) < 4 * T)) continue;
      perBiom[Math.min(perBiom.length - 1, biomVid(tx, ty))].push([tx, ty]);
    }
    perBiom.forEach(lista => {
      lista.sort((a, b) => rutHash(a[0], a[1], 91) - rutHash(b[0], b[1], 91));
      const valda = [];
      for (const [tx, ty] of lista) {
        if (valda.length >= C.skrap.perBiom) break;
        if (valda.some(([x, y]) => Math.abs(x - tx) + Math.abs(y - ty) < C.skrap.avstand)) continue;
        valda.push([tx, ty]);
        skrap.push({ x: tx * T, y: ty * T, typ: Math.floor(rutHash(tx, ty, 92) * 5), spegel: rutHash(tx, ty, 93) < 0.5 });
      }
    });
  }
  function ritaSkrap() {
    if (!img.junk) return;
    const kx = kamera.x, ky = kamera.y, cw = canvas.width, ch = canvas.height;
    for (const s of skrap) {
      if (s.x < kx - 20 || s.x > kx + cw + 20 || s.y < ky - 20 || s.y > ky + ch + 20) continue;
      if (s.spegel) {
        ctx.save(); ctx.translate(s.x + 16, s.y); ctx.scale(-1, 1);
        ctx.drawImage(img.junk, s.typ * 16, 0, 16, 16, 0, 0, 16, 16);
        ctx.restore();
      } else ctx.drawImage(img.junk, s.typ * 16, 0, 16, 16, s.x, s.y, 16, 16);
    }
  }
  function uppdateraKlot(dt) {
    const g = C.klot.gung, dr = C.klot.drift;
    for (const o of klot) {
      o.skakT = Math.max(0, o.skakT - dt);
      const skak = o.skakT > 0 ? slump(-0.8, 0.8) : 0;
      o.x = o.bx + Math.sin(tid * 0.5 + o.fas) * dr + skak;
      o.y = o.by + Math.sin(tid * 1.1 + o.fas * 2) * g;
    }
  }
  // Raketen krockar med kloten som med en vägg (Dette): studsar, och för hårt kostar bränsle som en väggkrock
  function kolliderKlot() {
    let krock = 0;
    for (const o of klot) {
      const dx = skepp.x - o.x, dy = skepp.y - o.y;
      if (Math.abs(dx) > 20 || Math.abs(dy) > 20) continue;
      const d = Math.hypot(dx, dy), min = SKEPP_R + o.r;
      if (d >= min || d < 0.01) continue;
      const nx = dx / d, ny = dy / d;
      skepp.x = o.x + nx * min; skepp.y = o.y + ny * min;
      const vn = skepp.vx * nx + skepp.vy * ny;
      if (vn < 0) {
        krock = Math.max(krock, -vn);
        const studs = -vn > 15 ? C.klot.studs : 0.1;
        skepp.vx -= (1 + studs) * vn * nx; skepp.vy -= (1 + studs) * vn * ny;
        o.skakT = 0.2;
      }
    }
    return krock;
  }
  function brytKlot(o) {
    klot = klot.filter(k => k !== o);
    uppdragFram('hacka');
    const st = C.stenar[o.typ];
    for (const typ of TYPER) {
      const n = antalAv(st[typ]);
      for (let i = 0; i < n; i++) plock.push({ x: o.x + slump(-4, 4), y: o.y + slump(-4, 4), vx: slump(-40, 40), vy: slump(-60, 10), typ, t: 0 });
    }
    const [r, g, b] = KLOT_FARG[o.typ];
    for (let i = 0; i < 24; i++) {
      partiklar.push({ x: o.x + slump(-6, 6), y: o.y + slump(-6, 6), vx: slump(-90, 90), vy: slump(-90, 40), liv: slump(0.3, 0.9),
        farg: i % 3 ? '#5a4e62' : 'rgb(' + r + ',' + g + ',' + b + ')', s: Math.random() < 0.4 ? 2 : 1 });
    }
    // gnistor åt alla håll och en liten skakning, så det känns när klotet spricker
    for (let i = 0; i < 12; i++) {
      const v = slump(0, 6.28), f = slump(60, 130);
      partiklar.push({ x: o.x, y: o.y, vx: Math.cos(v) * f, vy: Math.sin(v) * f, liv: slump(0.15, 0.35), farg: i % 2 ? '#ffffff' : '#fff0a0', s: 1 });
    }
    skak = Math.max(skak, 3);
    ljud.klotSmall();
  }
  function ritaKlot() {
    const kx = kamera.x, ky = kamera.y, cw = canvas.width, ch = canvas.height;
    for (const o of klot) {
      if (o.x < kx - 20 || o.x > kx + cw + 20 || o.y < ky - 20 || o.y > ky + ch + 20) continue;
      const px = Math.round(o.x - 8), py = Math.round(o.y - 9);
      rita(KLOT_BILD[o.typ], px, py);
      // sprickor när lasern har hackat på det
      const f = 1 - o.liv / o.max;
      if (f > 0.01) {
        ctx.fillStyle = '#120d1f';
        const n = Math.floor(f * SPRICKA.length);
        for (let i = 0; i < n; i++) ctx.fillRect(px + SPRICKA[i][0], py + 4 + Math.min(11, SPRICKA[i][1]), 1, 1);
      }
    }
  }
  // Kistan levereras genom att man släpper den i lådan. Plattor som saknar låda tar emot kistan vid landning.
  const harKorg = p => korgar.some(k => k.platta === p);
  // Vilket biom en ruta tillhör (gränsen är lite ojämn så den inte blir spikrak)
  function biomVid(tx, ty) {
    const j = Math.round(Math.sin(tx * 0.45) * 1.5 + Math.sin(tx * 0.17 + 1) * 1.5);
    const d = ty - ytRad + j;
    let b = 0;
    for (let i = 0; i < C.biomer.length; i++) if (d >= C.biomer[i].franDjup) b = i;
    return b;
  }
  // Hur mörkt det är på en plats: ökar med djupet, plus några extra mörka fickor
  function morkerVid(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    const d = ty - ytRad;
    if (d < 0) return 0;                        // ute i friska luften
    const bi = biomVid(tx, ty), b = C.biomer[bi], nasta = C.biomer[bi + 1];
    const langd = nasta ? nasta.franDjup - b.franDjup : 50;
    const andel = Math.max(0, Math.min(1, (d - b.franDjup) / langd));
    let m = b.morker + ((b.morkerTill ?? b.morker) - b.morker) * andel;
    const flack = Math.max(0, Math.sin(tx * 0.21 + 1.3) * Math.sin(ty * 0.17 + 0.4) - 0.3) / 0.7;
    m += flack * (C.morkaFlackar || 0);
    if (d < 4) m *= d / 4;                      // mjuk övergång vid grottöppningen
    return Math.min(0.97, m);
  }
  function vidGrotta(x, y) {
    const luft = (xx, yy) => (KARTA[yy] || '')[xx] === '.';
    return luft(x + 1, y) || luft(x - 1, y) || luft(x, y + 1) || luft(x, y - 1);
  }
  function ruta(x, y) {
    if (y < 0 && x >= 0 && x < W) return ' ';  // himmel ovanför kartan
    if (x < 0 || y < 0 || x >= W || y >= H) return '#';
    return grid[y][x];
  }
  const arFast = (x, y) => FAST.has(ruta(x, y));
  const fastVidPixel = (px, py) => {
    const tx = Math.floor(px / T), ty = Math.floor(py / T);
    if (!arFast(tx, ty)) return false;
    const s = snedInfo(tx, ty);
    return !s || snedSida(s, px - tx * T, py - ty * T) <= 0;
  };

  // ---- Sneda väggar (45 grader) ----
  // En bergruta (#) som har luft åt två håll som möts i ett hörn blir en backe i stället för ett trappsteg.
  // Nyckeln är vilka sidor som är öppna (upp 1, höger 2, ner 4, vänster 8).
  // n = riktningen ut mot luften, p = en punkt på den sneda linjen (i rutans hörn), bild = ruta i wall_slopes.png
  const R2 = Math.SQRT1_2;
  const SNED = {
    3:  { n: [R2, -R2],  p: [0, 0], bild: 0 },   // luft uppe och höger: backe ner åt höger
    9:  { n: [-R2, -R2], p: [T, 0], bild: 1 },   // luft uppe och vänster
    6:  { n: [R2, R2],   p: [T, 0], bild: 2 },   // luft nere och höger (tak)
    12: { n: [-R2, R2],  p: [0, 0], bild: 3 },   // luft nere och vänster (tak)
  };
  // Flacka backar över två rutor (ett trappsteg som är två rutor brett och en ruta högt).
  // A = rutan i backens låga ände, B = rutan bredvid. p ligger på samma linje men räknat i respektive ruta.
  const S5 = 1 / Math.sqrt(5);
  const FLACK = [   // [riktning till B, golv -1 / tak 1, A, B]
    [1, -1, { n: [-S5, -2 * S5], p: [0, T], bild: 4 }, { n: [-S5, -2 * S5], p: [-T, T], bild: 5 }],       // golv som stiger åt höger
    [-1, -1, { n: [S5, -2 * S5], p: [T, T], bild: 6 }, { n: [S5, -2 * S5], p: [2 * T, T], bild: 7 }],     // golv som stiger åt vänster
    [1, 1, { n: [-S5, 2 * S5], p: [0, 0], bild: 8 }, { n: [-S5, 2 * S5], p: [-T, 0], bild: 9 }],          // tak åt höger
    [-1, 1, { n: [S5, 2 * S5], p: [T, 0], bild: 10 }, { n: [S5, 2 * S5], p: [2 * T, 0], bild: 11 }],      // tak åt vänster
  ];
  const luftRutan = (x, y) => !FAST.has(ruta(x, y));
  let plattRutor = new Set();   // bergrutor som alltid ska vara raka (ovanför stalaktiter och fladdermöss, under torn och lådor)
  const kanSned = (tx, ty) => ruta(tx, ty) === '#' && !plattRutor.has(tx + ',' + ty);
  const bergMask = (tx, ty) => (luftRutan(tx, ty - 1) ? 1 : 0) | (luftRutan(tx + 1, ty) ? 2 : 0) | (luftRutan(tx, ty + 1) ? 4 : 0) | (luftRutan(tx - 1, ty) ? 8 : 0);
  // Är (tx, ty) rutan A i en flack backe åt hållet dx (golv dy = -1, tak dy = 1)?
  function flackA(tx, ty, dx, dy) {
    const bx = tx + dx;
    if (!kanSned(tx, ty) || !kanSned(bx, ty)) return false;
    const upp = dy < 0 ? 1 : 4, bort = dx > 0 ? 8 : 2;
    if (bergMask(tx, ty) !== (upp | bort) || bergMask(bx, ty) !== upp) return false;
    // nästa trappsteg ska vara exakt en ruta högt
    return arFast(tx + 2 * dx, ty + dy) && luftRutan(tx + 2 * dx, ty + 2 * dy);
  }
  // Svaret sparas per ruta och rensas när kartan ändras (en sten bryts)
  let snedMinne = new Map();
  const rensaSned = () => { snedMinne = new Map(); };
  function snedInfo(tx, ty) {
    if (!C.snedaVaggar) return null;
    const nyckel = tx + ty * 4096;
    if (snedMinne.has(nyckel)) return snedMinne.get(nyckel);
    let s = null;
    if (kanSned(tx, ty)) {
      if (C.flackaVaggar) {
        for (const [dx, dy, a, b] of FLACK) {
          if (flackA(tx, ty, dx, dy)) { s = a; break; }
          if (flackA(tx - dx, ty, dx, dy)) { s = b; break; }
        }
      }
      if (!s) s = SNED[bergMask(tx, ty)] || null;
    }
    snedMinne.set(nyckel, s);
    return s;
  }
  // Den fasta delen (eller luftdelen) av en sned ruta som en månghörning (rutan klippt längs linjen), i rutans pixlar
  function klippRuta(s, tecken) {
    const h = [[0, 0], [T, 0], [T, T], [0, T]], ut = [];
    for (let i = 0; i < 4; i++) {
      const a = h[i], b = h[(i + 1) % 4], sa = tecken * snedSida(s, a[0], a[1]), sb = tecken * snedSida(s, b[0], b[1]);
      if (sa <= 0.01) ut.push(a);
      if ((sa < -0.01 && sb > 0.01) || (sa > 0.01 && sb < -0.01)) { const t = sa / (sa - sb); ut.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return ut;
  }
  const snedForm = s => s.form || (s.form = klippRuta(s, 1));
  const luftForm = s => s.luft || (s.luft = klippRuta(s, -1));
  // Avstånd från den sneda linjen (pixlar i rutan). Positivt = ute i luften, negativt = inne i berget.
  const snedSida = (s, lx, ly) => (lx - s.p[0]) * s.n[0] + (ly - s.p[1]) * s.n[1];
  // Var en boll (mitt x, y, radie r) går in i en fast ruta. Svarar { nx, ny, in } eller null.
  function kontakt(x, y, r, tx, ty) {
    const s = snedInfo(tx, ty);
    const x0 = tx * T, y0 = ty * T;
    if (!s) {
      const qx = Math.max(x0, Math.min(x, x0 + T)), qy = Math.max(y0, Math.min(y, y0 + T));
      const dx = x - qx, dy = y - qy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) return null;
      const d = Math.sqrt(d2);
      if (d < 0.0001) return { nx: 0, ny: -1, in: r };
      return { nx: dx / d, ny: dy / d, in: r - d };
    }
    const lx = x - x0, ly = y - y0, sida = snedSida(s, lx, ly);
    if (lx >= 0 && lx <= T && ly >= 0 && ly <= T && sida <= 0) return { nx: s.n[0], ny: s.n[1], in: r - sida };   // mitten inne i berget
    // närmaste punkt på den fasta delens kanter
    const hörn = snedForm(s);
    let bast = null, bastD = Infinity;
    for (let i = 0; i < hörn.length; i++) {
      const a = hörn[i], b = hörn[(i + 1) % hörn.length];
      const [qx, qy] = narmastePunkt(lx, ly, a[0], a[1], b[0], b[1]);
      const d = Math.hypot(lx - qx, ly - qy);
      if (d < bastD) { bastD = d; bast = [qx, qy]; }
    }
    if (bastD >= r) return null;
    if (bastD < 0.0001) return { nx: s.n[0], ny: s.n[1], in: r };
    return { nx: (lx - bast[0]) / bastD, ny: (ly - bast[1]) / bastD, in: r - bastD };
  }
  function plattaVid(tx, ty) {
    if (bas && ty === bas.y && tx >= bas.x0 && tx <= bas.x1) return bas;
    return zoner.find(z => z.y === ty && tx >= z.x0 && tx <= z.x1) || null;
  }
  const djup = py => Math.max(0, Math.floor(py / T) - ytRad);

  // ---------------------------------------------------------
  //  STYRNING – tangentbord + knappar på skärmen (mus eller touch)
  // ---------------------------------------------------------
  const input = { v: false, h: false, gas: false };
  const TANGENTER = {
    ArrowLeft: 'v', KeyA: 'v',
    ArrowRight: 'h', KeyD: 'h',
    ArrowUp: 'gas', KeyW: 'gas', Space: 'gas',
  };
  addEventListener('keydown', e => {
    if (TANGENTER[e.code]) { input[TANGENTER[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Enter') {
      if (lage === 'meny') startRunda();
      else if (lage === 'slut') startRunda();
    }
    if (e.code === 'Escape' && lage === 'slut') visaMeny();
    if (e.code === 'ArrowDown' || e.code === 'KeyS') slappKista();
  });
  $('knappSlapp').addEventListener('pointerdown', e => { e.preventDefault(); slappKista(); });
  addEventListener('keyup', e => { if (TANGENTER[e.code]) input[TANGENTER[e.code]] = false; });
  addEventListener('blur', () => { input.v = input.h = input.gas = false; });
  document.querySelectorAll('[data-knapp]').forEach(knapp => {
    const k = knapp.dataset.knapp;
    const av = () => { input[k] = false; knapp.classList.remove('nere'); };
    knapp.addEventListener('pointerdown', e => {
      e.preventDefault();
      input[k] = true; knapp.classList.add('nere');
      try { knapp.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      ljud.start();
    });
    knapp.addEventListener('pointerup', av);
    knapp.addEventListener('pointercancel', av);
    knapp.addEventListener('lostpointercapture', av);
  });
  addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------
  //  LJUD (8-bitspip skapade i koden)
  // ---------------------------------------------------------
  // Inställningar (volym och developer mode). De sparas för sig, så att "Reset all progress" inte nollställer dem.
  const INST_NYCKEL = 'lastdrop_inst';
  const inst = Object.assign({ musik: C.musik ?? 0.5, effekter: 1, dev: false },
    (() => { try { return JSON.parse(localStorage.getItem(INST_NYCKEL)) || {}; } catch (e) { return {}; } })());
  const sparaInst = () => { try { localStorage.setItem(INST_NYCKEL, JSON.stringify(inst)); } catch (e) {} };

  const ljud = (() => {
    let ac = null, motorGain = null, motorPa = false, effektGain = null;
    function start() {
      if (!C.ljud) return;
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          const motor = ac.createOscillator();
          motor.type = 'sawtooth'; motor.frequency.value = 48;
          const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 280;
          // alla ljudeffekter går genom effektGain, så att volymen kan ställas i inställningarna
          effektGain = ac.createGain(); effektGain.gain.value = inst.effekter;
          effektGain.connect(ac.destination);
          motorGain = ac.createGain(); motorGain.gain.value = 0;
          motor.connect(filter).connect(motorGain).connect(effektGain);
          motor.start();
        }
        if (ac.state === 'suspended') ac.resume();
        startaMusik();
      } catch (e) { ac = null; }
    }

    // ---- Musik: en liten chiptune-slinga per biom, gjord i kod (ingen ljudfil behövs) ----
    // ackord: tre toner i halvtoner över grundtonen. arp: vilken ton i ackordet som spelas varje åttondel
    // (0-2 = ackordets toner, 3 = grundtonen en oktav upp, -1 = paus). bas: 1 = bastonen slås an.
    const MUSIK = [
      // Stengrottan: lugn, lite nyfiken (a-moll)
      { tempo: 84, rot: 220, typ: 'triangle', eko: 0.2, vol: 0.5,
        ackord: [[0, 3, 7], [8, 12, 15], [10, 14, 17], [7, 11, 14]],
        bas: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0], basTyp: 'square',
        arp: [0, 1, 2, 1, 3, 2, 1, 2, 0, 1, 2, 3, 2, 1, -1, -1] },
      // Isgrottan: långsamma klockor med eko (e-moll)
      { tempo: 66, rot: 330, typ: 'sine', eko: 0.5, vol: 0.6,
        ackord: [[0, 3, 7], [5, 8, 12], [3, 7, 10], [-2, 2, 5]],
        bas: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], basTyp: 'triangle',
        arp: [3, -1, 2, -1, 1, -1, 0, -1, 2, -1, 3, -1, 1, -1, -1, -1] },
      // Mörkret: en låg drone och glesa, kusliga toner
      { tempo: 50, rot: 196, typ: 'sine', eko: 0.6, vol: 0.55, drone: true,
        ackord: [[0, 1, 6], [0, 3, 6], [-1, 2, 6], [0, 1, 7]],
        bas: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], basTyp: 'triangle',
        arp: [-1, -1, 2, -1, -1, -1, -1, -1, -1, 1, -1, -1, -1, -1, 0, -1] },
      // Lavagrottan: drivande bas, mörk och het (e-frygisk)
      { tempo: 104, rot: 165, typ: 'square', eko: 0.15, vol: 0.4,
        ackord: [[0, 1, 7], [0, 3, 7], [1, 5, 8], [0, 1, 7]],
        bas: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1], basTyp: 'sawtooth',
        arp: [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 2, -1, 3, 1, -1, -1] },
      // Flyktbanan: hjältemodig och snabb (C-dur)
      { tempo: 116, rot: 262, typ: 'square', eko: 0.2, vol: 0.4,
        ackord: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]],
        bas: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1], basTyp: 'triangle',
        arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 3, -1] },
    ];
    let musikGain = null, ekoSand = null, musikT = 0, musikSteg = 0, musikNr = 0, musikSnabb = 1, musikTimer = null;
    function startaMusik() {
      if (!ac || musikGain) return;
      musikGain = ac.createGain(); musikGain.gain.value = inst.musik * 0.12;
      musikGain.connect(ac.destination);
      // eko: en fördröjning som matar tillbaka i sig själv
      const delay = ac.createDelay(1); delay.delayTime.value = 0.36;
      const aterkoppling = ac.createGain(); aterkoppling.gain.value = 0.38;
      ekoSand = ac.createGain(); ekoSand.gain.value = 0.2;
      ekoSand.connect(delay); delay.connect(aterkoppling).connect(delay); delay.connect(musikGain);
      musikT = ac.currentTime + 0.1;
      musikTimer = setInterval(spelaMusik, 50);
    }
    function not(frek, t, len, typ, vol) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = typ; o.frequency.setValueAtTime(frek, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(musikGain); g.connect(ekoSand);
      o.start(t); o.stop(t + len + 0.05);
    }
    function spelaMusik() {
      if (!ac || !musikGain) return;
      if (musikT < ac.currentTime - 0.1) musikT = ac.currentTime + 0.05;   // fliken var dold: börja om i takt
      while (musikT < ac.currentTime + 0.25) {
        const m = MUSIK[musikNr] || MUSIK[0];
        const steg = musikSteg % 16, takt = Math.floor(musikSteg / 16) % 4;
        const ackord = m.ackord[takt], hz = s => m.rot * Math.pow(2, s / 12);
        const atton = 60 / (m.tempo * musikSnabb) / 2;
        ekoSand.gain.setValueAtTime(m.eko, musikT);
        if (m.bas[steg]) {
          if (m.drone) not(hz(ackord[0] - 24), musikT, atton * 16, m.basTyp, 0.5 * m.vol);
          else not(hz(ackord[0] - 24), musikT, atton * 1.8, m.basTyp, 0.35 * m.vol);
        }
        const a = m.arp[steg];
        if (a >= 0) not(a === 3 ? hz(ackord[0] + 12) : hz(ackord[a]), musikT, atton * (m.eko > 0.4 ? 3 : 1.4), m.typ, 0.3 * m.vol);
        musikT += atton; musikSteg++;
      }
    }
    function ton(frek, tid, typ = 'square', vol = 0.05, till = 0, fordrojning = 0) {
      if (!ac) return;
      const t = ac.currentTime + fordrojning;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = typ; o.frequency.setValueAtTime(frek, t);
      if (till) o.frequency.exponentialRampToValueAtTime(till, t + tid);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + tid);
      o.connect(g).connect(effektGain);
      o.start(t); o.stop(t + tid + 0.02);
    }
    function brus(tid, vol) {
      if (!ac) return;
      const n = Math.floor(ac.sampleRate * tid);
      const buf = ac.createBuffer(1, n, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const s = ac.createBufferSource(); s.buffer = buf;
      const g = ac.createGain(); g.gain.value = vol;
      s.connect(g).connect(effektGain); s.start();
    }
    return {
      start,
      // inställningarna har ändrats: ställ in volymen på musiken och effekterna
      volym() {
        if (musikGain) musikGain.gain.setTargetAtTime(inst.musik * 0.12, ac.currentTime, 0.05);
        if (effektGain) effektGain.gain.setTargetAtTime(inst.effekter, ac.currentTime, 0.05);
      },
      motor(pa) {
        if (!motorGain || pa === motorPa) return;
        motorPa = pa;
        motorGain.gain.setTargetAtTime(pa ? 0.06 : 0, ac.currentTime, 0.03);
      },
      laser() { ton(1100 + Math.random() * 400, 0.03, 'square', 0.015); },
      bryt() { brus(0.15, 0.12); ton(180, 0.12, 'square', 0.04, 60); },
      // kristallklot: små knackar när lasern träffar, och en rejäl smäll med klingande kristaller när det spricker
      knack() { brus(0.03, 0.05); ton(260 + Math.random() * 80, 0.04, 'square', 0.025, 140); },
      klotSmall() { brus(0.3, 0.22); ton(140, 0.25, 'square', 0.06, 40); [1320, 1760, 2350].forEach((f, i) => ton(f, 0.1, 'square', 0.025, f * 1.2, 0.05 + i * 0.05)); },
      plock(typ) {
        if (typ === 'grus') ton(660, 0.06, 'square', 0.035);
        else ton(typ === 'bla' ? 990 : 1320, 0.12, 'square', 0.04, typ === 'bla' ? 1480 : 1980);
      },
      duns() { brus(0.1, 0.2); ton(90, 0.12, 'triangle', 0.1, 50); },
      krasch() { brus(0.7, 0.35); ton(200, 0.6, 'sawtooth', 0.1, 30); },
      leverans() { [523, 659, 784, 1047].forEach((f, i) => ton(f, 0.14, 'square', 0.045, 0, i * 0.09)); },
      ny() { [784, 1175].forEach((f, i) => ton(f, 0.1, 'square', 0.045, 0, i * 0.08)); },
      tom() { ton(220, 0.25, 'square', 0.05, 110); },
      pang() { ton(900, 0.05, 'square', 0.025, 450); },
      bom() { brus(0.15, 0.1); ton(160, 0.18, 'square', 0.05, 60); },
      fiendeSkott() { ton(320, 0.12, 'sawtooth', 0.03, 160); },
      pip() { ton(1400, 0.05, 'square', 0.02, 2000); },
      rassel() { brus(0.4, 0.06); },
      dod() { brus(0.2, 0.12); ton(500, 0.2, 'square', 0.04, 80); },
      fras() { brus(0.08, 0.05); },
      // vilken slinga som spelas (biomets nummer, 4 = flyktbanan) och om den ska gå fortare (lite bränsle kvar)
      musik(nr, snabb) {
        if (nr !== musikNr) { musikNr = nr; musikSteg = 0; }
        musikSnabb = snabb ? 1.3 : 1;
      },
      // nytt område: en liten fanfar (längre första gången)
      omrade(forsta) {
        const toner = forsta ? [392, 523, 659, 784, 1047] : [523, 784];
        toner.forEach((f, i) => ton(f, 0.22, 'triangle', 0.06, 0, i * 0.11));
        if (forsta) ton(1047, 0.6, 'square', 0.025, 0, toner.length * 0.11);
      },
    };
  })();

  // ---------------------------------------------------------
  //  SPELLÄGE
  // ---------------------------------------------------------
  let lage = 'laddar';    // 'meny', 'spel', 'exploderar', 'slut'
  const skepp = { x: 0, y: 0, vx: 0, vy: 0, a: 0, trasig: false };
  let bransle = 0, skick = 100, last = { grus: 0, bla: 0, gron: 0, lila: 0 };
  let gasar = false, mark = false, paPlatta = null;
  let luftTid = 0, viloTid = 0, tomTid = 0, explTid = 0;
  let laserMal = null, laserLjudT = 0, hardTextT = 0, fulltTextT = 0;
  let plock = [], partiklar = [], texter = [];
  let kistor = [], krok = null, krokPaus = 0;   // kistor som ligger på marken, och den som hänger i repet
  let korgBetalt = 0, korgTipsT = 0;            // mynt för kistor som släppts i lådor den här rundan
  const KISTA_R = 5;
  const kamera = { x: 0, y: 0 };
  let skak = 0;
  let rodBlink = 0;   // röd blink i skärmkanten när raketen tar skada
  let valdStart = typeof spar.start === 'number' ? spar.start : -1;   // -1 = basen, annars drop zonens nummer
  // Där man senast landade blir startpunkten nästa runda (Dette), så man slipper välja den på kartan varje gång
  function sattStart(id) {
    if (flykt || (valdStart === id && spar.start === id)) return;
    valdStart = id; spar.start = id; spara();
  }
  let djupastBiom = 0, morkNu = 0, morkHel = 0;
  let skylt = null;   // skylten som visas när man kommer till ett nytt biom
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const stamning = { ton: [0, 0, 0], mork: [3, 2, 8], styrka: 0 };   // biomets färgton just nu (glider mjukt)

  const TYPER = ['grus', 'bla', 'gron', 'lila'];
  const antal = () => TYPER.reduce((s, t) => s + last[t], 0);
  const lastVarde = () => TYPER.reduce((s, t) => s + last[t] * (C.varde[t] || 0), 0);
  const slump = (a, b) => a + Math.random() * (b - a);
  const antalAv = v => Math.floor(v || 0) + (Math.random() < (v || 0) % 1 ? 1 : 0);
  function vinkelNorm(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function startPlatta() {
    if (valdStart >= 0 && spar.zoner.includes(valdStart) && zoner[valdStart]) return zoner[valdStart];
    return bas || zoner[0] || { cx: W * T / 2, topp: T * 4 };
  }
  function placeraPa(p) {
    skepp.x = p.cx; skepp.y = p.topp - SKEPP_R;
    skepp.vx = skepp.vy = 0; skepp.a = 0; skepp.trasig = false;
  }

  // ---- Helskärm (döljer adressfältet i mobilen) ----
  function helskarm(paTvang) {
    const el = document.documentElement;
    if (document.fullscreenElement) {
      if (paTvang === undefined) document.exitFullscreen().catch(() => {});
      return;
    }
    if (!el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' })
      .then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); })
      .catch(() => {});
  }
  const arMobil = matchMedia('(pointer: coarse)').matches;
  // (helskärmsknappen är borttagen, Dette december 2026: appen startar redan i helskärm, och i mobilens
  //  webbläsare går spelet över i helskärm av sig självt när rundan startar)

  // ---- EXIT: stänger appen ----
  // En installerad app (eller en flik man öppnat själv) får stänga sig. Går det inte visas ett tips istället.
  const arApp = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  $('exitKnapp').classList.toggle('dold', !(arApp || arMobil));
  $('exitKnapp').addEventListener('click', () => {
    spara(); sparaSett();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    window.close();
    setTimeout(() => toast('Close the game from your phone\'s app switcher'), 300);
  });

  // ---- Världskartan ----
  // Varje ruta man har sett (inom lampans sken) sparas. Kartan visar bara de rutorna, resten är svart.
  let sett = null;
  function settInit() {
    if (sett && sett.length === W * H) return;
    sett = new Uint8Array(W * H);
    const s = spar.sett || '';   // sparat som hex: varje tecken = 4 rutor
    for (let i = 0; i < s.length && i * 4 < sett.length; i++) {
      const v = parseInt(s[i], 16);
      for (let b = 0; b < 4; b++) if (v & (1 << b)) sett[i * 4 + b] = 1;
    }
    for (let i = 0; i < Math.min(ytRad, H) * W; i++) sett[i] = 1;   // ytan syns alltid
  }
  function sparaSett() {
    if (!sett || flykt) return;
    let s = '';
    for (let i = 0; i < sett.length; i += 4) s += (sett[i] | sett[i + 1] << 1 | sett[i + 2] << 2 | sett[i + 3] << 3).toString(16);
    spar.sett = s; spara();
  }
  // Hur långt lampan når just nu (ju mörkare stället är, desto kortare)
  const lampRadie = () => C.lampa * Math.max(0.3, 1 + C.lampaKrymper * (0.25 - morkNu));
  function markeraSett() {
    if (flykt) return;   // flyktbanan finns inte på världskartan
    settInit();
    const r = Math.max(C.karta.minSikt, lampRadie()) / T, cx = skepp.x / T, cy = skepp.y / T;
    for (let ty = Math.floor(cy - r); ty <= Math.ceil(cy + r); ty++) {
      if (ty < 0 || ty >= H) continue;
      for (let tx = Math.floor(cx - r); tx <= Math.ceil(cx + r); tx++) {
        if (tx < 0 || tx >= W) continue;
        if ((tx + 0.5 - cx) ** 2 + (ty + 0.5 - cy) ** 2 <= r * r) sett[ty * W + tx] = 1;
      }
    }
  }
  const KARTFARG = ['#2a3048', '#35507a', '#2c2440', '#4a2420'];   // grottluft per biom
  // Ritar det utforskade på en kartbild (en pixel per ruta). Används av pauskartan och startkartan i menyn.
  function ritaKartBild(k) {
    settInit();
    k.width = W; k.height = H;
    const g = k.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      if (!sett[ty * W + tx] && !(inst.dev && inst.helaKartan)) continue;
      const c = ruta(tx, ty);
      let f = null;
      if (c === ' ') f = '#120d1f';
      else if (c === 'L') f = '#e8601c';
      else if (c === 'B') f = '#f8d848';
      else if (c === 'D') f = spar.zoner.includes(zoner.find(z => z.y === ty && tx >= z.x0 && tx <= z.x1)?.id) ? '#58f070' : '#3a8a48';
      // Spärrarna syns tydligt (Dette, 17 december 2026): starkt rosa när lasern är för svag, svagt lila när man kan borra igenom
      else if (C.stenar[c] && 'XYQK'.includes(c)) f = C.stenar[c].laser > C.laserNiva ? '#ff3c8c' : '#7a5a8a';
      else if (FAST.has(c)) f = ty < ytRad + 1 ? '#6a5a50' : '#5a4a4c';
      else f = KARTFARG[Math.min(3, biomVid(tx, ty))];
      g.fillStyle = f; g.fillRect(tx, ty, 1, 1);
    }
    // Developer mode: kistor som är kvar syns som orange rutor på kartan (Dette, 17 december 2026)
    if (inst.dev) {
      g.fillStyle = '#ffa020';
      for (const c of [...kistor, ...(krok ? [krok] : [])]) g.fillRect(Math.floor(c.x / T) - 1, Math.floor(c.y / T) - 1, 3, 3);
    }
  }
  function visaKarta() {
    if (lage !== 'spel' || flykt) return;
    lage = 'karta';
    input.v = input.h = input.gas = false;
    sparaSett();
    visaUppdrag();
    ritaKartBild($('kartBild'));
    const p = $('kartPrick');
    p.style.left = (skepp.x / (W * T) * 100) + '%';
    p.style.top = (skepp.y / (H * T) * 100) + '%';
    $('kartDjup').textContent = 'Depth: ' + djup(skepp.y) + ' m';
    visaKartDev();
    $('karta').classList.remove('dold');
    $('kontroller').classList.add('dold');
    // kartan är större än skärmen: scrolla så att raketen hamnar i mitten
    const ram = $('kartRam'), sc = $('kartScroll');
    ram.style.width = W * C.karta.skala + 'px'; ram.style.height = H * C.karta.skala + 'px';
    sc.scrollTop = skepp.y / T * C.karta.skala - sc.clientHeight / 2;
  }
  function stangKarta() {
    if (lage !== 'karta') return;
    lage = 'spel';
    forra = performance.now();   // ingen stor tidshoppa efter pausen
    $('karta').classList.add('dold');
    $('kontroller').classList.remove('dold');
  }
  $('kartKnapp').addEventListener('click', visaKarta);
  $('kartStang').addEventListener('click', stangKarta);
  // EXIT (Dette, 17 december 2026): avslutar rundan och går till menyn. Lasten försvinner, men kartan och hålen
  // i spärrarna sparas. Första trycket frågar "Are you sure?", andra trycket (inom 3 sekunder) avslutar.
  let exitFraga = 0;
  $('kartExit').addEventListener('click', () => {
    const k = $('kartExit');
    if (performance.now() > exitFraga) {
      exitFraga = performance.now() + 3000;
      k.textContent = 'SURE? CARGO IS LOST';
      setTimeout(() => { k.textContent = 'EXIT'; }, 3000);
      return;
    }
    exitFraga = 0; k.textContent = 'EXIT';
    if (lage !== 'karta') return;
    sparaSett();
    $('karta').classList.add('dold');
    visaMeny();
  });
  addEventListener('keydown', e => {
    if (e.code === 'KeyM' || e.code === 'KeyP') { if (lage === 'karta') stangKarta(); else visaKarta(); }
  });

  // ---- Energi och reklam ----
  const energiNu = () => Math.min(typeof spar.energi === 'number' ? spar.energi : C.energiMax, C.energiMax);
  // Energin laddas upp över tid (1 per energi.minuterPer minuter), även medan spelet är stängt
  function laddaEnergi() {
    if (!C.energi.pa || !C.energi.minuterPer) return;
    const nu = Date.now(), ms = C.energi.minuterPer * 60000, e = energiNu();
    if (typeof spar.energiTid !== 'number' || e >= C.energiMax) { spar.energiTid = nu; return; }
    const n = Math.floor((nu - spar.energiTid) / ms);
    if (n <= 0) return;
    spar.energi = Math.min(C.energiMax, e + n);
    spar.energiTid = spar.energi >= C.energiMax ? nu : spar.energiTid + n * ms;
    spara();
  }
  function visaEnergi() {
    laddaEnergi();
    // hur länge det är kvar till nästa energi (Dette: syns även i menyn, men bara när energin inte är full)
    const laddar = C.energi.pa && C.energi.minuterPer && energiNu() < C.energiMax;
    let klocka = '';
    if (laddar) {
      const kvar = Math.max(0, Math.ceil((spar.energiTid + C.energi.minuterPer * 60000 - Date.now()) / 1000));
      klocka = Math.floor(kvar / 60) + ':' + String(kvar % 60).padStart(2, '0');
    }
    // Dette: klockan står som en liten text under "Energy", inte på samma rad
    const t = C.energi.pa ? 'Energy: ' + energiNu() + '/' + C.energiMax : '';
    document.querySelectorAll('.energiText').forEach(e => { e.textContent = t; });
    document.querySelectorAll('.energiKlocka').forEach(e => { e.textContent = laddar ? '+1 in ' + klocka : ''; });
    const n = $('energiNasta');
    if (n) n.textContent = laddar ? '+1 energy every ' + C.energi.minuterPer + ' min · next in ' + klocka : '';
  }
  // klockan tickar i menyerna
  setInterval(() => { if (lage !== 'spel' && lage !== 'karta' && lage !== 'exploderar') visaEnergi(); }, 1000);
  // Låtsasreklam: en svart ruta som räknar ner, sedan får man belöningen
  function visaReklam(belonning) {
    let kvar = C.reklam.langd;
    $('reklamNed').textContent = kvar;
    $('reklam').classList.remove('dold');
    const klocka = setInterval(() => {
      kvar--; $('reklamNed').textContent = kvar;
      if (kvar <= 0) { clearInterval(klocka); $('reklam').classList.add('dold'); spar.reklamer = (spar.reklamer || 0) + 1; spara(); belonning(); }   // reklamer räknas för developer mode
    }, 1000);
  }
  $('energiReklam').addEventListener('click', () => visaReklam(() => {
    spar.energi = C.energiMax; spara(); visaEnergi();
    $('energiSlut').classList.add('dold');
    toast('Energy refilled!');
    startRunda();
  }));
  $('energiTillbaka').addEventListener('click', () => { $('energiSlut').classList.add('dold'); visaMeny(); });

  function startRunda() {
    // Varje runda kostar energi. Är den slut visas rutan med reklamknappen i stället.
    if (C.energi.pa) {
      laddaEnergi();
      if (energiNu() < C.energi.perRunda) {
        $('energiKostnad').textContent = C.energi.perRunda; visaEnergi();
        $('energiSlut').classList.remove('dold');
        $('meny').classList.add('dold'); $('slut').classList.add('dold'); $('trad').classList.add('dold');
        lage = 'energi';
        return;
      }
      if (energiNu() >= C.energiMax) spar.energiTid = Date.now();   // uppladdningen börjar när tanken inte längre är full
      spar.energi = energiNu() - C.energi.perRunda; spara();
    }
    ljud.start();
    if (arMobil) helskarm(true);
    fyllUppdrag(false);   // klara uppdrag ligger kvar tills man trycker CLAIM
    byggVarld();
    placeraPa(startPlatta());
    if (spar.raket && !spar.flyktKlar && startPlatta() === bas) toast('Fly up to leave the planet!');
    bransle = C.bransleMax; skick = 100; last = { grus: 0, bla: 0, gron: 0, lila: 0 };
    luftTid = viloTid = tomTid = 0;
    plock = []; partiklar = []; texter = [];
    kistor = []; krok = null; krokPaus = 0; korgBetalt = 0; korgTipsT = 0;
    // Testkista på marken till höger om grottöppningen (stängs av med testKista: false i config.js)
    if (C.kista.testKista && !flykt) {
      const rad = grid[ytRad], hoger = rad.lastIndexOf('.') + 4;
      if (hoger > 3 && hoger < W) kistor.push({ x: hoger * T + 8, y: ytRad * T - KISTA_R, vx: 0, vy: 0, varde: C.kista.varde[0], skick: 100, t: 1 });
    }
    if (!flykt) stroKistor();
    laserMal = null; odadlig = 0; vapenT = {};
    djupastBiom = biomVid(Math.floor(skepp.x / T), Math.floor(skepp.y / T));
    morkNu = morkerVid(skepp.x, skepp.y);
    uppdateraKamera(0, true);
    lage = 'spel';
    $('trad').classList.add('dold');
    $('meny').classList.add('dold');
    $('slut').classList.add('dold');
    $('hud').classList.remove('dold');
    $('kontroller').classList.remove('dold');
  }

  function visaMeny() {
    lage = 'meny';
    flykt = false;
    byggVarld();
    placeraPa(startPlatta());
    uppdateraKamera(0, true);
    $('menyPengar').textContent = spar.pengar;
    visaEnergi();
    fyllUppdrag(false); visaUppdrag();
    // Startpunkterna visas på världskartan: basen och alla drop zones man hittat
    const val = [{ id: -1, text: 'Base', kort: 'BASE', p: bas }];
    spar.zoner.slice().sort((a, b) => a - b).forEach(id => {
      if (zoner[id]) val.push({ id, text: 'Drop zone ' + (id + 1) + ' · ' + djup(zoner[id].topp) + ' m', kort: djup(zoner[id].topp) + ' m', p: zoner[id] });
    });
    if (!val.some(v => v.id === valdStart)) valdStart = -1;
    ritaKartBild($('startBild'));
    const ram = $('startRam'), s = C.karta.skala;
    ram.style.width = W * s + 'px'; ram.style.height = H * s + 'px';
    ram.querySelectorAll('.startPunkt').forEach(b => b.remove());
    let vald = null;
    val.forEach(v => {
      const b = document.createElement('button');
      b.className = 'startPunkt' + (v.id === valdStart ? ' vald' : '');
      b.textContent = v.id === valdStart ? '▼ ' + v.kort : v.kort;
      b.style.left = v.p.cx / T * s + 'px'; b.style.top = v.p.y * s + 'px';
      b.addEventListener('click', () => { sattStart(v.id); visaMeny(); });
      ram.appendChild(b);
      if (v.id === valdStart) vald = v;
    });
    $('startNamn').textContent = 'Start: ' + vald.text;
    $('meny').classList.remove('dold');
    // scrolla så att den valda startpunkten syns mitt i kartan
    const sc = $('startScroll');
    sc.scrollTop = vald.p.y * s - sc.clientHeight / 2;
    $('slut').classList.add('dold');
    $('hud').classList.add('dold');
    $('kontroller').classList.add('dold');
  }

  function slut(rubrik, html) {
    lage = 'slut';
    input.v = input.h = input.gas = false;
    $('slutRubrik').textContent = rubrik;
    // Misslyckades uppskjutningen kan man försöka igen direkt
    if (flykt && rubrik !== 'ESCAPED!') html += '<button id="flyktIgen" class="reklamKnapp">▲ TRY AGAIN FROM THE BASE</button>';
    $('slutText').innerHTML = html;
    const igen = $('flyktIgen');
    if (igen) igen.addEventListener('click', startFlykt);
    visaEnergi();
    visaUppdrag();
    sparaSett();
    $('slut').classList.remove('dold');
    $('hud').classList.add('dold');
    $('kontroller').classList.add('dold');
  }

  // ---- Flyktbanan till nästa planet ----
  // Försök igen: en vanlig runda från basen (därifrån flyger man upp till banan)
  function startFlykt() { flykt = false; valdStart = -1; startRunda(); }
  // Flyger man upp över kanten från basen (med den nya raketen köpt) kommer man till flyktbanan
  function tillFlykt() {
    flykt = true;
    const vx = skepp.vx * 0.3;
    byggVarld();
    kistor = []; krok = null; plock = []; laserMal = null; odadlig = 0;
    skepp.x = bas.cx; skepp.y = bas.topp - 3 * T; skepp.vx = vx; skepp.vy = -40;
    morkNu = 0; uppdateraKamera(0, true);
    toast('Fly up and out to reach the new planet!');
    ljud.ny();
  }
  function flyktKlar() {
    spar.flyktKlar = true;
    // Huvuduppdraget klart
    if (C.uppdrag.huvud && !spar.uppdrag.huvudKlar) { spar.uppdrag.huvudKlar = true; spar.uppdrag.huvudClaimad = false; toast('Main quest complete! Claim your ' + C.uppdrag.huvud.diamant + ' ◆'); }
    spara();
    ljud.ny(); ljud.leverans();
    slut('ESCAPED!', `<p>You made it off the planet in your ${C.nyRaket.namn}!</p><p>The next planet is coming soon.</p>`);
  }

  const kistVarde = () => krok ? Math.round(krok.varde * krok.skick / 100) : 0;
  function leverera() {
    const varde = lastVarde();
    // kistan räknas bara vid landning om plattan saknar låda (annars ska den släppas i lådan)
    const kistaLandad = krok && !harKorg(paPlatta);
    const kista = kistaLandad ? kistVarde() : 0;
    const betalt = Math.round(varde * skick / 100) + kista;
    if (kistaLandad) kistaTagen(krok);
    spar.pengar += betalt; spara();
    ljud.leverans();
    // Uppdrag: lämnade kristaller (och kistan om den landades)
    for (const t of ['bla', 'gron', 'lila']) uppdragFram('lever', t, last[t]);
    if (kistaLandad) uppdragFram('kista', null, kistorTagna().length, true);   // kistuppdragen räknar alla tagna kistor
    const rad = (namn, n, v) => n ? `<tr><td>${namn}</td><td>${n}x</td><td>${n * v}</td></tr>` : '';
    slut(betalt + korgBetalt > 0 ? 'Delivered!' : 'Landed safely', `
      <table>
        ${rad('Gravel', last.grus, C.varde.grus)}
        ${rad('Blue crystals', last.bla, C.varde.bla)}
        ${rad('Green crystals', last.gron, C.varde.gron)}
        ${rad('Purple crystals', last.lila, C.varde.lila)}
        ${antal() ? `<tr class="linje"><td>Cargo condition</td><td></td><td>${Math.round(skick)} %</td></tr>` : ''}
        ${kistaLandad ? `<tr><td>Treasure chest (${Math.round(krok.skick)} %)</td><td>1x</td><td>${kista}</td></tr>` : ''}
        ${korgBetalt ? `<tr><td>Chests in the bin</td><td></td><td>${korgBetalt} (paid)</td></tr>` : ''}
        <tr class="summa"><td>Paid</td><td></td><td>+${betalt} coins</td></tr>
      </table>
      <p>Total: <b id="slutTotal">${spar.pengar}</b> coins</p>
      ${betalt + korgBetalt > 0 ? `<button id="dubblaKnapp" class="reklamKnapp">▶ WATCH AD: DOUBLE IT (+${betalt + korgBetalt})</button>` : ''}`);
    // Reklam för dubbla belöningen (en gång per runda)
    const extra = betalt + korgBetalt, knapp = $('dubblaKnapp');
    if (knapp) knapp.addEventListener('click', () => {
      knapp.disabled = true;
      visaReklam(() => {
        spar.pengar += extra; spara();
        $('slutTotal').textContent = spar.pengar;
        knapp.textContent = 'Doubled! +' + extra;
        ljud.leverans();
      });
    });
  }

  function krasch() {
    skepp.trasig = true;
    if (krok) { kistor.push(krok); krok = null; }   // kistan faller av och blir kvar
    lage = 'exploderar'; explTid = 1.3;
    skak = 8; ljud.krasch();
    for (let i = 0; i < 50; i++) {
      const v = slump(20, 140), a = slump(0, Math.PI * 2);
      partiklar.push({ x: skepp.x, y: skepp.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
        liv: slump(0.5, 1.3), farg: ['#f8d848', '#f08c30', '#d04040', '#8a8fa0', '#e8e8f0'][i % 5], s: Math.random() < 0.3 ? 2 : 1 });
    }
    // Lasten sprids ut som skräp
    for (let i = 0; i < Math.min(antal(), 12); i++) {
      partiklar.push({ x: skepp.x, y: skepp.y, vx: slump(-80, 80), vy: slump(-120, -20), liv: 1.2, farg: '#48a8f8', s: 2 });
    }
  }

  function traff(fart) {
    const s = fart - C.krockGrans;
    // krockar kostar bränsle, och det syns tydligt hur mycket (Dette)
    const forlust = Math.min(bransle, C.krockMin + s * C.bransleKrock);
    bransle -= forlust;
    if (forlust >= 0.5) text(skepp.x, skepp.y - 12, '-' + Math.round(forlust) + ' fuel', '#ff6b6b');
    if (antal() > 0) {
      const fore = skick;
      skick = Math.max(0, skick - s * C.lastSkadaKrock);
      const tapp = Math.ceil(fore - skick);
      if (tapp > 0) text(skepp.x, skepp.y - 22, '-' + tapp + '% cargo', '#ff9a9a');
    }
    skak = Math.min(7, 2 + s * 0.1);
    rodBlink = Math.min(0.35, 0.15 + s * 0.004);
    ljud.duns();
    for (let i = 0; i < 6; i++) partiklar.push({ x: skepp.x, y: skepp.y + SKEPP_R, vx: slump(-50, 50), vy: slump(-60, -10), liv: 0.4, farg: '#ffd080', s: 1 });
  }

  function text(x, y, txt, farg) { texter.push({ x, y, txt, farg, liv: 1.2 }); }

  let toastTimer = 0;
  function toast(txt) {
    const t = $('toast');
    t.textContent = txt; t.classList.add('visa');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('visa'), 2800);
  }

  // ---------------------------------------------------------
  //  UPPDATERING VARJE BILDRUTA
  // ---------------------------------------------------------
  function uppdatera(dt) {
    if (lage === 'exploderar') {
      explTid -= dt;
      if (explTid <= 0) slut('CRASHED!', '<p>Your ship was destroyed and the cargo is lost.</p>');
      return;
    }
    if (lage !== 'spel') return;

    markeraSett();   // världskartan fylls i där lampan lyser
    // Flyktbanan: kommer man upp över toppen har man lämnat planeten
    if (flykt && skepp.y < 2 * T) return flyktKlar();
    const harBransle = bransle > 0;
    uppdateraKlot(dt);
    // Står raketen på marken (eller en backe) går den inte att vrida. Man får lyfta först.
    // Undantag (Dette): har den landat upp och ner eller på sidan går den att vrida, annars sitter man fast.
    if (harBransle && (!mark || Math.abs(skepp.a) > C.vridPaMarkVinkel)) {
      if (input.v) skepp.a -= C.svangfart * dt;
      if (input.h) skepp.a += C.svangfart * dt;
    }
    skepp.a = vinkelNorm(skepp.a);
    gasar = input.gas && harBransle;
    if (harBransle) bransle -= C.bransleTomgang * dt + (gasar ? C.bransleGas * dt : 0);

    // Fysik i små steg så att raketen inte flyger igenom väggar
    const steg = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steg;
    let maxKrock = 0, kistKrock = 0;
    mark = false; paPlatta = null;
    let markN = null;
    for (let i = 0; i < steg; i++) {
      skepp.vy += C.gravitation * h;
      if (gasar) {
        skepp.vx += Math.sin(skepp.a) * C.motorkraft * h;
        skepp.vy -= Math.cos(skepp.a) * C.motorkraft * h;
      }
      const d = Math.max(0, 1 - C.luftmotstand * h);
      skepp.vx *= d; skepp.vy *= d;
      const fart = Math.hypot(skepp.vx, skepp.vy);
      if (fart > C.maxFart) { skepp.vx *= C.maxFart / fart; skepp.vy *= C.maxFart / fart; }
      skepp.x += skepp.vx * h;
      skepp.y += skepp.vy * h;
      // Med nya raketen köpt: upp över kanten = vidare till flyktbanan
      if (!flykt && spar.raket && skepp.y < -2 * T) { tillFlykt(); break; }
      // Mjukt tak högst upp (ingen krasch, man bara stannar)
      const tak = -3 * T;
      if (skepp.y < tak) { skepp.y = tak; if (skepp.vy < 0) skepp.vy = 0; }
      const k = kollidera();
      if (k.krock > maxKrock) maxKrock = k.krock;
      const kk = kolliderKlot();   // kristallkloten är hinder (Dette)
      if (kk > maxKrock) maxKrock = kk;
      if (k.mark) { mark = true; if (k.ny !== undefined) markN = [k.nx, k.ny]; }
      if (k.platta) paPlatta = k.platta;
      if (krok) kistKrock = Math.max(kistKrock, repSteg(h));
    }
    if (krok) efterRep(kistKrock);

    // Står raketen snett på en fot tippar den över tills båda fötterna står på marken (lutar sig efter backen)
    const markVinkel = markN ? Math.atan2(markN[0], -markN[1]) : 0;
    if (mark && !gasar) {
      const skillnad = vinkelNorm(markVinkel - skepp.a), max = C.tippFart * dt;
      if (Math.abs(skillnad) < 1.4) skepp.a += Math.max(-max, Math.min(max, skillnad));
    }
    // upprätt = står rätt mot marken (på en backe räknas backens lutning som rakt)
    const uppratt = Math.min(Math.abs(skepp.a), Math.abs(vinkelNorm(skepp.a - markVinkel))) < C.landningMaxVinkel;
    // På en platta är landningen snällare (Dette): hårdare och lite snettare går bra, även med tom tank
    const pl = C.plattaLandning || { fart: 1, vinkel: 1 };
    const plattVinkelOk = paPlatta && Math.min(Math.abs(skepp.a), Math.abs(vinkelNorm(skepp.a - markVinkel))) < C.landningMaxVinkel * pl.vinkel;
    const okPlatta = plattVinkelOk && maxKrock <= C.landningMaxFart * pl.fart;
    if (maxKrock > C.kraschFart && !okPlatta) return krasch();
    // Tom tank (Dette): minsta nudd mot en vägg eller något annat spränger raketen.
    // Undantag: en landning på en landningsplatta räknas ändå (räddning i sista sekunden).
    if (!harBransle && maxKrock > C.tomTankKrock) {
      if (!okPlatta) return krasch();
    }
    if (maxKrock > C.krockGrans) {
      const mjukLandning = okPlatta || (mark && uppratt && maxKrock <= C.landningMaxFart);
      if (!mjukLandning) {
        traff(maxKrock);
        if (bransle <= 0) return krasch();   // krocken tog sista droppen
      }
    }
    if (!mark) luftTid += dt;
    const harLyft = luftTid > 0.6;

    // Upptäck drop zones
    for (const z of zoner) {
      if (!spar.zoner.includes(z.id) && Math.hypot(z.cx - skepp.x, z.topp - skepp.y) < 5 * T) {
        spar.zoner.push(z.id); spara();
        toast('New drop zone found! You can start here next run.');
        ljud.ny();
      }
    }

    // Landning på platta = lämna bytet
    const fartNu = Math.hypot(skepp.vx, skepp.vy);
    const vilarPaPlatta = paPlatta && (uppratt || plattVinkelOk) && fartNu < 10;
    if (vilarPaPlatta) {
      viloTid += dt;
      // har man landat här blir det startpunkten nästa runda
      if (viloTid > 0.4 && harLyft) sattStart(paPlatta === bas ? -1 : spar.zoner.includes(paPlatta.id) ? paPlatta.id : valdStart);
      const kistaRaknas = krok && !harKorg(paPlatta);
      // Landar man avslutas rundan, även med tomt lastrum (Dette). Hänger en kista i kroken ska den släppas i lådan först.
      if (viloTid > 0.4 && harLyft && !(krok && !kistaRaknas)) return leverera();
      if (viloTid > 0.4 && krok && !kistaRaknas && (korgTipsT -= dt) <= 0) {
        text(skepp.x, skepp.y - 16, 'Drop the chest in the bin!', '#f8d848');
        korgTipsT = 3;
      }
    } else viloTid = 0;

    // Gruvlasern (av när man står på en platta)
    if (!vilarPaPlatta) laser(dt); else laserMal = null;

    // Lava bränner och studsar upp raketen
    if (iLava()) {
      skadaSkepp(C.lava.bransleSkada, C.lava.lastSkada);
      skepp.vy = Math.min(skepp.vy, -70);
      if (Math.random() < 0.5) gnistor(skepp.x, skepp.y + 4, 4, '#ff7a20');
      if (lage !== 'spel') return;   // lavan tog sista droppen
    }

    // Uppdrag: djupaste punkten. Räknas bara med bränsle kvar, så att man inte klarar det genom att falla ner död (Dette)
    if (bransle > 0) uppdragFram('djup', null, djup(skepp.y), true);

    // Nytt biom?
    const b = biomVid(Math.floor(skepp.x / T), Math.floor(skepp.y / T));
    if (b > djupastBiom) {
      djupastBiom = b;
      // Stor skylt mitt på skärmen. Första gången någonsin står det NEW AREA DISCOVERED.
      spar.biomSett = spar.biomSett || [0];
      const forsta = !spar.biomSett.includes(b);
      if (forsta) { spar.biomSett.push(b); spara(); }
      skylt = { b, forsta, djup: djup(skepp.y), t: 0, langd: (C.biomSkylt || 3.5) * (forsta ? 1.3 : 1) };
      ljud.omrade(forsta);
    }

    // Bränslet slut
    if (bransle <= 0) {
      if (harBransle) { ljud.tom(); text(skepp.x, skepp.y - 14, 'Out of fuel!', '#ff6b6b'); }
      bransle = 0;
      if (mark && fartNu < 6) {
        tomTid += dt;
        if (tomTid > 1.2) return slut('Out of fuel', '<p>Your ship is stranded and the cargo is lost.</p>');
      } else tomTid = 0;
    }

    uppdateraPlock(dt);
    uppdateraKistor(dt);
  }

  function kollidera() {
    const r = SKEPP_R;
    const res = { krock: 0, mark: false, platta: null };
    const x0 = Math.floor((skepp.x - r) / T), x1 = Math.floor((skepp.x + r) / T);
    const y0 = Math.floor((skepp.y - r) / T), y1 = Math.floor((skepp.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = ruta(tx, ty);
        if (!FAST.has(ch)) continue;
        const kt = kontakt(skepp.x, skepp.y, r, tx, ty);
        if (!kt) continue;
        const nx = kt.nx, ny = kt.ny;
        skepp.x += nx * kt.in; skepp.y += ny * kt.in;
        const vn = skepp.vx * nx + skepp.vy * ny;
        if (vn < 0) {
          const krock = -vn;
          if (krock > res.krock) res.krock = krock;
          const studs = krock > 25 ? 0.25 : 0;
          skepp.vx -= (1 + studs) * vn * nx;
          skepp.vy -= (1 + studs) * vn * ny;
          // friktion längs ytan
          const tx_ = -ny, ty_ = nx;
          const vt = skepp.vx * tx_ + skepp.vy * ty_;
          skepp.vx -= vt * 0.02 * tx_;
          skepp.vy -= vt * 0.02 * ty_;
        }
        if (ny < -0.7) {
          res.mark = true;
          if (res.ny === undefined || ny < res.ny) { res.nx = nx; res.ny = ny; }   // markens lutning
          if (ch === 'B' || ch === 'D') res.platta = plattaVid(tx, ty);
        }
      }
    }
    // Glidblock (rörliga, fasta)
    for (const b of faror) {
      if (b.typ !== 'block') continue;
      const nx0 = Math.max(b.x, Math.min(skepp.x, b.x + b.w));
      const ny0 = Math.max(b.y, Math.min(skepp.y, b.y + b.h));
      const dx = skepp.x - nx0, dy = skepp.y - ny0, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      let d = Math.sqrt(d2), nx, ny;
      if (d < 0.0001) { nx = 0; ny = -1; d = 0; } else { nx = dx / d; ny = dy / d; }
      skepp.x += nx * (r - d); skepp.y += ny * (r - d);
      const vn = (skepp.vx - b.vx) * nx + skepp.vy * ny;
      if (vn < 0) {
        res.krock = Math.max(res.krock, -vn);
        skepp.vx -= vn * nx; skepp.vy -= vn * ny;
      }
      if (ny < -0.7) { res.mark = true; skepp.x += b.vx * (1 / 120); }
    }
    return res;
  }

  // =========================================================
  //  FIENDER, HINDER OCH KANON
  // =========================================================
  let fiender = [], faror = [], skott = [];
  let odadlig = 0, vapenT = {};

  // Fri sikt mellan två punkter (inga fasta rutor emellan)
  function syns(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6);
    for (let i = 1; i < n; i++) {
      if (fastVidPixel(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)) return false;
    }
    return true;
  }
  const luftRuta = (x, y) => !FAST.has(ruta(x, y));
  function spann(tx, ty, dx, dy, max) {   // hur många luftrutor i en riktning
    let n = 0;
    while (n < max && luftRuta(tx + dx * (n + 1), ty + dy * (n + 1))) n++;
    return n;
  }

  // Fienderna hamnar på nya ställen varje runda (Dette, 17 december 2026). Lika många per biom som i kartan,
  // men på slumpade platser där de passar: fladdermöss under ett plant tak, torn på ett plant golv och drönare
  // mitt i luften. Inte nära plattor, lava eller varandra. Ställs in under fiendeSlump i config.js.
  function slumpaFiender(lista) {
    const fs = C.fiendeSlump;
    if (!fs || !fs.pa) return;
    const luft = (x, y) => ruta(x, y) === '.';
    const plant = (x, y) => FAST.has(ruta(x, y)) && !snedInfo(x, y);
    const passar = {
      F: (x, y) => luft(x, y) && plant(x, y - 1) && luft(x, y + 1) && luft(x, y + 2),
      T: (x, y) => luft(x, y) && plant(x, y + 1) && luft(x, y - 1),
      S: (x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!luft(x + a, y + b)) return false; return true; },
    };
    // plattor och lava att hålla avstånd till
    const nara = (x, y, lst, d) => lst.some(([a, b]) => Math.abs(a - x) < d && Math.abs(b - y) < d);
    const naraKarta = new Uint8Array(W * H), d0 = fs.plattAvstand;   // 1 = för nära en platta eller lava
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ('BDL'.includes(ruta(x, y)))
      for (let b = Math.max(0, y - d0 + 1); b < Math.min(H, y + d0); b++) for (let a = Math.max(0, x - d0 + 1); a < Math.min(W, x + d0); a++) naraKarta[b * W + a] = 1;
    const tagna = lista.filter(e => !'FTS'.includes(e.ch)).map(e => [e.x, e.y]);   // taggar, lasrar m.m. står kvar
    // alla platser som passar, per sort och biom (räknas en gång per runda)
    const platser = {};
    for (let y = ytRad + Math.max(3, fs.fritt || 0); y < H - 1; y++) for (let x = 1; x < W - 1; x++) for (const ch of 'FTS') {
      if (naraKarta[y * W + x] || !passar[ch](x, y)) continue;
      (platser[ch + biomVid(x, y)] = platser[ch + biomVid(x, y)] || []).push([x, y]);
    }
    for (const e of lista) {
      if (!'FTS'.includes(e.ch)) continue;
      const lst = platser[e.ch + biomVid(e.x, e.y)] || [];
      let ny = null;
      for (let f = 0; f < 60 && !ny && lst.length; f++) {
        const [x, y] = lst[Math.floor(Math.random() * lst.length)];
        if (!nara(x, y, tagna, fs.avstand)) ny = [x, y];
      }
      if (ny) { e.x = ny[0]; e.y = ny[1]; }   // hittas ingen plats står den kvar där kartan säger
      tagna.push([e.x, e.y]);
    }
  }
  function byggVarelser() {
    fiender = []; faror = []; skott = [];
    const lista = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = grid[y][x];
      if ('FTSVzZUMOW'.includes(ch)) { lista.push({ ch, x, y }); grid[y][x] = flykt ? ' ' : '.'; liv[y][x] = 0; }
    }
    if (!flykt) {
      slumpaFiender(lista);
      // närmast basen ska det inte finnas några fiender alls (Dette), även de som inte gick att flytta
      const fri = ytRad + ((C.fiendeSlump && C.fiendeSlump.fritt) || 0);
      for (let i = lista.length - 1; i >= 0; i--) if ('FTS'.includes(lista[i].ch) && lista[i].y < fri) lista.splice(i, 1);
    }
    // Saker som hänger i taket eller står på golvet ska ha en rak yta, inte en sned backe
    plattRutor = new Set();
    for (const { ch, x, y } of lista) {
      if (ch === 'F') plattRutor.add(x + ',' + (y - 1));
      if (ch === 'T') plattRutor.add(x + ',' + (y + 1));
    }
    for (const { ch, x, y } of lista) {
      const cx = x * T + T / 2, cy = y * T + T / 2;
      // Fienderna blir tuffare ju djupare biomet är
      const bi = biomVid(x, y), nv = C.fiendeNiva[Math.min(bi, C.fiendeNiva.length - 1)];
      const ny = (typ, grund, extra) => Object.assign({ typ, bi, nv, liv: grund.liv * nv.liv, max: grund.liv * nv.liv, traffT: 0, t: Math.random() * 6 }, extra);
      if (ch === 'F') fiender.push(ny('flad', C.fladdermus, { x: cx, y: y * T + 5, hx: cx, hy: y * T + 5, vx: 0, vy: 0, lage: 'sover', stun: 0 }));
      if (ch === 'T') fiender.push(ny('torn', C.torn, { x: cx, y: y * T + 12, cd: slump(0.5, 2), vinkel: -Math.PI / 2 }));
      if (ch === 'S') fiender.push(ny('dron', C.dronare, { x: cx, y: cy, hx: cx, hy: cy, vx: 0, vy: 0, lage: 'vakt', cd: slump(0.5, 1.5), sida: Math.random() < 0.5 ? 1 : -1 }));
      // Hänger stalaktiten under en sned backe blir den högre upptill, så den går upp i berget
      if (ch === 'V') faror.push({ typ: 'ras', x: cx, y: y * T + 8, vy: 0, lage: 'hanger', t: 0, hog: !!snedInfo(x, y - 1) });
      if (ch === 'z' || ch === 'Z') {
        const v = spann(x, y, -1, 0, 30), h = spann(x, y, 1, 0, 30);
        const u = spann(x, y, 0, -1, 30), n = spann(x, y, 0, 1, 30);
        const schakt = (v + h) <= (u + n);  // smalare åt sidan = lodrätt schakt
        if (ch === 'z') {
          // Blinkande barriär tvärs över gången
          if (schakt) faror.push({ typ: 'blink', x0: (x - v) * T, y0: cy, x1: (x + h + 1) * T, y1: cy, t: Math.random() * 3 });
          else faror.push({ typ: 'blink', x0: cx, y0: (y - u) * T, x1: cx, y1: (y + n + 1) * T, t: Math.random() * 3 });
        } else {
          // Svepande stråle längs gången, rör sig fram och tillbaka tvärs över
          // x0..y1 (strålens ändar) räknas om varje bildruta, men får ett startvärde så att ljuset aldrig får ogiltiga tal
          const start = { x0: cx, y0: cy, x1: cx, y1: cy };
          if (schakt) faror.push({ typ: 'svep', lodrat: true, ox: cx, oy: cy, pos: cx, min: (x - v + 1) * T + 4, max: (x + h) * T - 4, dir: 1, ...start });
          else faror.push({ typ: 'svep', lodrat: false, ox: cx, oy: cy, pos: cy, min: (y - u + 1) * T + 4, max: (y + n) * T - 4, dir: 1, ...start });
        }
      }
      // Bossen i flyktbanan, och kraftfältet som stänger utgången högst upp tills den är död
      if (ch === 'W') {
        const cb = C.flykt.boss;
        fiender.push({ typ: 'boss', bi: 3, nv: { skada: 1, fart: 1, skottFarg: '#ff50c0' }, liv: cb.liv, max: cb.liv, radie: cb.radie,
          traffT: 0, t: 0, x: cx, y: cy, hx: W * T / 2, hy: cy, cd: 2, salvor: 0, vaken: false });
        faror.push({ typ: 'falt', y: 3 * T });   // rad 3 = första raden med väggar i flykt.js
      }
      // Meteoritbana: meteoriter flyger tvärs över hela raden, åt varannat håll
      if (ch === 'O') {
        const cf = C.flykt, n = cf.meteorPerBana, dir = faror.filter(f => f.typ === 'meteor').length / n % 2 ? -1 : 1;
        for (let i = 0; i < n; i++) faror.push({ typ: 'meteor', y: cy + slump(-3, 3), dir, fas: (i + Math.random() * 0.5) / n, x: -99, rot: Math.random() * 6 });
      }
      if (ch === 'M') {
        const v = spann(x, y, -1, 0, 30), h = spann(x, y, 1, 0, 30);
        const w = (v + h + 1) >= 5 ? 2 * T : T;
        // i flyktbanan är glidblocken elektriska: de blixtrar och skadar vid minsta beröring (Dette)
        faror.push({ typ: 'block', x: x * T, y: y * T, w, h: T, min: (x - v) * T, max: (x + h + 1) * T - w, vx: C.glidblock.fart, el: !!(flykt && C.flykt.elBlock) });
      }
      // Roterande laser (Dette): en stråle som snurrar runt mitten av rummet. Man får tajma sig förbi.
      if (ch === 'U') {
        const v = spann(x, y, -1, 0, 30), h = spann(x, y, 1, 0, 30);
        const ox = ((x - v) + (x + h + 1)) * T / 2;   // mitt i rummet i sidled
        faror.push({ typ: 'snurr', ox, oy: cy, vinkel: 0, x0: ox, y0: cy, x1: ox, y1: cy });
      }
    }
    // Lysmaskar (Dette): ofarliga små ljus som flyger runt i grottan. Lite olika varje runda.
    lysmaskar = [];
    if (!flykt) for (let y = ytRad + 3; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (grid[y][x] !== '.' || grid[y - 1][x] !== '.' || grid[y + 1][x] !== '.') continue;
      const bi = biomVid(x, y), b = C.biomer[bi];
      if (Math.random() >= (b.lysmaskar || 0)) continue;
      // de håller ihop i små svärmar på 1–3
      const n = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const hx = x * T + 8 + slump(-6, 6), hy = y * T + 8 + slump(-6, 6);
        lysmaskar.push({ x: hx, y: hy, hx, hy, bi, farg: b.lysFarg || '#d8f060', fas: Math.random() * 20, fx: slump(0.4, 0.9), fy: slump(0.5, 1.1), skramd: 0, sx: 0, sy: 0 });
      }
    }
  }
  let lysmaskar = [];
  // Hur starkt en lysmask lyser just nu (0..1). Olika rytm i olika biom.
  function maskSken(m) {
    const t = tid + m.fas;
    if (m.bi === 0) return Math.max(0.15, Math.pow(Math.max(0, Math.sin(t * 1.7)), 3));   // eldflugor: blinkar
    if (m.bi === 1) return 0.55 + 0.25 * Math.sin(t * 0.9);                                // isfjärilar: lugnt sken
    if (m.bi === 2) return 0.6 + 0.4 * Math.sin(t * 2.4);                                  // mörkret: pulserar
    return 0.6 + 0.4 * Math.random();                                                     // lavan: fladdrar som glöd
  }
  function uppdateraLysmaskar(dt) {
    const kx = kamera.x + canvas.width / 2, ky = kamera.y + canvas.height / 2;
    const fartBi = [1, 0.6, 0.8, 1.8];
    for (const m of lysmaskar) {
      if (Math.abs(m.x - kx) > canvas.width + 100 || Math.abs(m.y - ky) > canvas.height + 100) continue;   // långt borta: står still
      const t = tid * (fartBi[m.bi] || 1) + m.fas;
      // flyger runt sitt hem i slingor
      let mx = m.hx + Math.sin(t * m.fx) * 22 + Math.sin(t * 2.3) * 4;
      let my = m.hy + Math.sin(t * m.fy + 1) * 12 + Math.cos(t * 1.7) * 3;
      // blir skrämd av raketen och fladdrar undan en bit
      const dx = m.x - skepp.x, dy = m.y - skepp.y, d = Math.hypot(dx, dy) || 1;
      if (d < 34 && !skepp.trasig) { m.sx += dx / d * 120 * dt; m.sy += dy / d * 120 * dt; }
      m.sx *= Math.max(0, 1 - dt * 0.6); m.sy *= Math.max(0, 1 - dt * 0.6);
      const lim = 40, sl = Math.hypot(m.sx, m.sy);
      if (sl > lim) { m.sx *= lim / sl; m.sy *= lim / sl; }
      mx += m.sx; my += m.sy;
      const nx = m.x + (mx - m.x) * Math.min(1, dt * 3), ny = m.y + (my - m.y) * Math.min(1, dt * 3);
      // flyger aldrig in i berget
      if (!arFast(Math.floor(nx / T), Math.floor(ny / T))) { m.x = nx; m.y = ny; }
      else { m.sx *= -0.5; m.sy *= -0.5; }
    }
  }

  // ---- Skada på raketen från fiender och hinder ----
  function skadaSkepp(bs, ls, kx, ky) {
    if (odadlig > 0 || lage !== 'spel') return;
    odadlig = C.odadligTid;
    bransle = Math.max(0, bransle - bs);
    if (antal() > 0) {
      const fore = skick;
      skick = Math.max(0, skick - ls);
      text(skepp.x, skepp.y - 22, '-' + Math.ceil(fore - skick) + '% cargo', '#ff9a9a');
    }
    text(skepp.x, skepp.y - 12, '-' + Math.round(bs) + ' fuel', '#ff6b6b');
    skak = 4; rodBlink = 0.3; ljud.duns();
    if (kx !== undefined) {
      const d = Math.hypot(skepp.x - kx, skepp.y - ky) || 1;
      skepp.vx += (skepp.x - kx) / d * 70;
      skepp.vy += (skepp.y - ky) / d * 70;
    }
    // Tar träffen sista droppen bränsle (eller var tanken redan tom) sprängs raketen (Dette)
    if (bransle <= 0) krasch();
  }

  function uppdateraVarelser(dt) {
    odadlig = Math.max(0, odadlig - dt);
    const aktiv = lage === 'spel';

    // ---- Fiender ----
    for (const f of fiender) {
      if (f.dod) continue;
      f.traffT = Math.max(0, f.traffT - dt);
      const dx = skepp.x - f.x, dy = skepp.y - f.y, d = Math.hypot(dx, dy) || 1;
      const nv = f.nv;
      f.t += dt;
      if (f.typ === 'flad') {
        const cf = C.fladdermus, fart = cf.fart * nv.fart;
        if (f.lage === 'sover') {
          if (aktiv && d < cf.vaknaAvstand && syns(f.x, f.y, skepp.x, skepp.y)) { f.lage = 'jagar'; ljud.pip(); }
          continue;
        }
        let mx, my;
        if (f.lage === 'jagar') {
          mx = dx / d; my = dy / d;
          if (d > 220 || !aktiv) f.lage = 'hem';
        } else {
          const hx = f.hx - f.x, hy = f.hy - f.y, hd = Math.hypot(hx, hy) || 1;
          mx = hx / hd; my = hy / hd;
          if (hd < 4) { f.lage = 'sover'; f.x = f.hx; f.y = f.hy; f.vx = f.vy = 0; continue; }
          if (aktiv && d < cf.vaknaAvstand * 0.8) f.lage = 'jagar';
        }
        if (f.stun > 0) f.stun -= dt;
        else { f.vx += mx * fart * 3 * dt; f.vy += my * fart * 3 * dt; }
        f.vy += Math.sin(f.t * 9) * 40 * dt;
        flytta(f, fart, dt);
        // Krock: raketen tar skada, fladdermusen studsar undan (den dör inte av krocken)
        if (aktiv && d < 10 && f.stun <= 0) {
          skadaSkepp(cf.bransleSkada * nv.skada, cf.lastSkada * nv.skada, f.x, f.y);
          f.vx = -dx / d * 90; f.vy = -dy / d * 90; f.stun = 1;
        }
      } else if (f.typ === 'torn') {
        const ct = C.torn;
        f.cd -= dt;
        if (aktiv && d < ct.skjutAvstand && syns(f.x, f.y - 4, skepp.x, skepp.y)) {
          f.vinkel = Math.atan2(dy, dx);
          if (f.cd <= 0) {
            f.cd = ct.intervall / nv.fart;
            fiendeSkjut(f.x + Math.cos(f.vinkel) * 7, f.y - 4 + Math.sin(f.vinkel) * 7, f.vinkel, ct.skottFart * (nv.skottFart ?? nv.fart), nv.tornSkott, ct, nv);
          }
        }
      } else if (f.typ === 'dron') {
        // Drönaren svävar på avstånd, cirklar runt raketen och skjuter
        const cd_ = C.dronare, fart = cd_.fart * nv.fart;
        if (f.lage === 'vakt') {
          f.vx = Math.cos(f.t * 1.3) * 10; f.vy = Math.sin(f.t * 2.1) * 8;
          flytta(f, fart, dt);
          if (aktiv && d < cd_.vaknaAvstand && syns(f.x, f.y, skepp.x, skepp.y)) { f.lage = 'jagar'; ljud.pip(); }
          continue;
        }
        if (!aktiv || d > 260) { f.lage = 'vakt'; continue; }
        const onskat = cd_.avstand;
        const ut = d < onskat ? -1 : 1;                 // närmare eller längre bort
        const mx = dx / d * ut + (-dy / d) * f.sida * 0.8;
        const my = dy / d * ut + (dx / d) * f.sida * 0.8;
        f.vx += mx * fart * 2.5 * dt; f.vy += my * fart * 2.5 * dt;
        if (Math.random() < dt * 0.4) f.sida *= -1;
        flytta(f, fart, dt);
        f.cd -= dt;
        if (f.cd <= 0 && d < cd_.skjutAvstand && syns(f.x, f.y, skepp.x, skepp.y)) {
          f.cd = cd_.intervall / nv.fart;
          fiendeSkjut(f.x, f.y, Math.atan2(dy, dx), cd_.skottFart * (nv.skottFart ?? nv.fart), 1, cd_, nv);
        }
        if (aktiv && d < 10) { skadaSkepp(cd_.bransleSkada * nv.skada, cd_.lastSkada * nv.skada, f.x, f.y); f.vx = -dx / d * 80; f.vy = -dy / d * 80; }
      } else if (f.typ === 'boss') {
        // Väktaren: vaknar när raketen kommer in i rummet, svänger fram och tillbaka och skjuter salvor
        const cb = C.flykt.boss;
        if (!f.vaken) {
          if (aktiv && d < 150) { f.vaken = true; ljud.pip(); toast('GUARDIAN: destroy it to open the way out!'); }
          continue;
        }
        const arg = f.liv < f.max / 2;   // under halva livet blir den argare och snabbare
        const fart = cb.fart * (arg ? 1.5 : 1);
        f.fas = (f.fas || 0) + dt * fart;
        f.x = f.hx + Math.sin(f.fas) * (W * T / 2 - 4 * T);
        f.y = f.hy + Math.sin(f.fas * 2.3) * 10;
        f.cd -= dt;
        if (aktiv && f.cd <= 0) {
          f.cd = cb.intervall / (arg ? 1.3 : 1);
          f.salvor++;
          fiendeSkjut(f.x, f.y + 8, Math.atan2(dy, dx), cb.skottFart, cb.antalSkott, cb, f.nv);
          if (arg && f.salvor % 2 === 0) {
            for (let i = 0; i < cb.ringSkott; i++) {
              const a = i / cb.ringSkott * Math.PI * 2 + f.fas;
              skott.push({ x: f.x, y: f.y, vx: Math.cos(a) * cb.skottFart * 0.8, vy: Math.sin(a) * cb.skottFart * 0.8, fran: 'fiende', liv: 4, storlek: 2, farg: '#ff50c0', bs: cb.bransleSkada, ls: cb.lastSkada });
            }
          }
        }
        if (aktiv && d < f.radie + SKEPP_R) skadaSkepp(cb.bransleSkada, cb.lastSkada, f.x, f.y);
      }
    }

    // ---- Raketens kanon: skjuter automatiskt på närmaste fiende ----
    // Varje köpt vapen har en egen klocka. Inga vapen = man får fly.
    for (const [nyckel, v] of Object.entries(C.vapen)) {
      if (!v.niva) continue;
      const n = Math.min(v.niva, v.intervall.length) - 1;
      vapenT[nyckel] = (vapenT[nyckel] || 0) - dt;
      if (!aktiv || bransle <= 0 || vapenT[nyckel] > 0) continue;
      let mal = null, bast = v.rackvidd;
      for (const f of fiender) {
        if (f.dod) continue;
        const d = Math.hypot(f.x - skepp.x, f.y - skepp.y);
        if (d < bast && syns(skepp.x, skepp.y, f.x, f.y)) { bast = d; mal = f; }
      }
      if (!mal) continue;
      const a = Math.atan2(mal.y - skepp.y, mal.x - skepp.x);
      const antalSkott = v.antal ? v.antal[n] : 1;
      for (let i = 0; i < antalSkott; i++) {
        const va = antalSkott > 1 ? a + (i / (antalSkott - 1) - 0.5) * v.spridning : a;
        skott.push({ x: skepp.x, y: skepp.y, vx: Math.cos(va) * v.skottFart, vy: Math.sin(va) * v.skottFart, fran: 'skepp', liv: 0.9, skada: v.skada[n], storlek: v.storlek, farg: v.farg });
      }
      vapenT[nyckel] = v.intervall[n];
      if (nyckel === 'kanon') ljud.bom(); else ljud.pang();
    }

    // ---- Skott ----
    for (const s of skott) {
      s.liv -= dt; s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.liv <= 0) { s.borta = true; continue; }
      if (fastVidPixel(s.x, s.y)) { s.borta = true; gnistor(s.x, s.y, 3, s.fran === 'skepp' ? '#ffe080' : '#ff8040'); continue; }
      if (s.fran === 'skepp') {
        for (const f of fiender) {
          if (f.dod || Math.hypot(f.x - s.x, f.y - s.y) > (f.radie || 6) + s.storlek) continue;
          s.borta = true; f.liv -= s.skada; f.traffT = 0.15;
          if (f.typ === 'flad') { f.lage = 'jagar'; const k = C.fladdermus.knuff ?? 0.2; f.vx += s.vx * k; f.vy += s.vy * k; }   // knuff = hur mycket ett skott trycker dem bakåt
          if (f.liv <= 0) dodaFiende(f);
          break;
        }
      } else if (aktiv && Math.hypot(skepp.x - s.x, skepp.y - s.y) < SKEPP_R + 2) {
        s.borta = true;
        skadaSkepp(s.bs, s.ls, s.x - s.vx * 0.05, s.y - s.vy * 0.05);
      }
    }
    skott = skott.filter(s => !s.borta);

    // ---- Hinder ----
    for (const h of faror) {
      if (h.typ === 'ras') {
        if (h.lage === 'hanger') {
          // lossnar bara när raketen är nära under (Dette: inga taggar från jättehögt som man inte hinner väja för)
          const rs = C.rasSten;
          if (aktiv && Math.abs(skepp.x - h.x) < 22 && skepp.y > h.y && skepp.y - h.y < rs.avstand * T && syns(h.x, h.y + 9, skepp.x, skepp.y)) { h.lage = 'skakar'; h.t = rs.varning; ljud.rassel(); }
        } else if (h.lage === 'skakar') {
          // varning: taggen darrar och grus rasar från taket innan den släpper
          if (Math.random() < dt * 25) partiklar.push({ x: h.x + slump(-6, 6), y: h.y - 6, vx: slump(-8, 8), vy: slump(10, 40), liv: slump(0.3, 0.6), farg: Math.random() < 0.5 ? '#6a5a50' : '#8a7868', s: 1 });
          h.t -= dt; if (h.t <= 0) h.lage = 'faller';
        } else if (h.lage === 'faller') {
          h.vy = Math.min(C.rasSten.maxFart, h.vy + (C.rasSten.acc || 420) * dt); h.y += h.vy * dt;
          if (aktiv && Math.hypot(skepp.x - h.x, skepp.y - h.y) < 11) {
            skadaSkepp(C.rasSten.bransleSkada, C.rasSten.lastSkada, h.x, h.y - 10);
            krossa(h);
          } else if (fastVidPixel(h.x, h.y + 7) || ruta(Math.floor(h.x / T), Math.floor((h.y + 7) / T)) === 'L') krossa(h);
        }
      } else if (h.typ === 'meteor') {
        // Flyger runt-runt tvärs över banan (lite utanför kanterna så den hinner försvinna)
        const cf = C.flykt, bredd = W * T + 64;
        h.fas = (h.fas + cf.meteorFart * dt / bredd) % 1;
        h.x = h.dir > 0 ? h.fas * bredd - 32 : W * T + 32 - h.fas * bredd;
        h.rot += h.dir * dt * 3;
        if (Math.random() < dt * 30) partiklar.push({ x: h.x - h.dir * 6, y: h.y + slump(-3, 3), vx: -h.dir * slump(10, 40), vy: slump(-8, 8), liv: slump(0.2, 0.5), farg: ['#f8d848', '#f08c30', '#d04040'][Math.floor(Math.random() * 3)], s: 1 });
        if (aktiv && Math.hypot(skepp.x - h.x, skepp.y - h.y) < cf.meteorStorlek + SKEPP_R) {
          skadaSkepp(cf.bransleSkada, cf.lastSkada, h.x, h.y);
        }
      } else if (h.typ === 'blink') {
        const cb = C.laserBlink, period = cb.pa + cb.av;
        h.t = (h.t + dt) % period;
        h.pa = h.t < cb.pa;
        h.varning = !h.pa && h.t > period - 0.45;
        if (h.pa && aktiv && avstandTillLinje(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1) < SKEPP_R + 1) {
          skadaSkepp(cb.bransleSkada, cb.lastSkada, ...narmastePunkt(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1));
        }
      } else if (h.typ === 'svep') {
        h.pos += h.dir * C.laserSvep.fart * dt;
        if (h.pos > h.max) { h.pos = h.max; h.dir = -1; }
        if (h.pos < h.min) { h.pos = h.min; h.dir = 1; }
        // Strålens längd anpassas efter taket/golvet där den är just nu (max 4 rutor åt varje håll)
        if (h.lodrat) {
          const tx = Math.floor(h.pos / T), ty = Math.floor(h.oy / T);
          h.x0 = h.x1 = h.pos;
          h.y0 = (ty - spann(tx, ty, 0, -1, 4)) * T; h.y1 = (ty + spann(tx, ty, 0, 1, 4) + 1) * T;
        } else {
          const tx = Math.floor(h.ox / T), ty = Math.floor(h.pos / T);
          h.y0 = h.y1 = h.pos;
          h.x0 = (tx - spann(tx, ty, -1, 0, 4)) * T; h.x1 = (tx + spann(tx, ty, 1, 0, 4) + 1) * T;
        }
        if (aktiv && avstandTillLinje(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1) < SKEPP_R + 1) {
          skadaSkepp(C.laserSvep.bransleSkada, C.laserSvep.lastSkada, ...narmastePunkt(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1));
        }
      } else if (h.typ === 'falt') {
        // Kraftfältet går inte att flyga igenom: raketen studsar ner igen
        if (skepp.y - SKEPP_R < h.y + 3) {
          skepp.y = h.y + 3 + SKEPP_R; skepp.vy = Math.max(skepp.vy, 40);
          if (Math.random() < 0.5) gnistor(skepp.x, h.y + 2, 3, '#80f0ff');
        }
      } else if (h.typ === 'block') {
        h.x += h.vx * dt;
        if (h.x > h.max) { h.x = h.max; h.vx = -Math.abs(h.vx); }
        if (h.x < h.min) { h.x = h.min; h.vx = Math.abs(h.vx); }
        if (h.el && aktiv) {
          // elektriskt block: nuddar man det blir man skadad, hur försiktigt man än flyger
          const nx = Math.max(h.x, Math.min(skepp.x, h.x + h.w)), ny = Math.max(h.y, Math.min(skepp.y, h.y + h.h));
          if (Math.hypot(skepp.x - nx, skepp.y - ny) < SKEPP_R + 1.5) {
            skadaSkepp(C.flykt.elBlock.bransleSkada, C.flykt.elBlock.lastSkada, nx, ny);
            if (Math.random() < 0.5) gnistor(nx, ny, 3, '#b8f4ff');
          }
        }
      } else if (h.typ === 'snurr') {
        const cs = C.laserSnurr;
        h.vinkel += cs.fart * dt;
        const dx = Math.cos(h.vinkel), dy = Math.sin(h.vinkel);
        // strålen går lika långt åt båda hållen, men stannar vid berget
        const ut = s => { let l = 0; while (l < cs.langd && !fastVidPixel(h.ox + dx * s * (l + 2), h.oy + dy * s * (l + 2))) l += 2; return l; };
        const a = ut(1), b = ut(-1);
        h.x0 = h.ox + dx * a; h.y0 = h.oy + dy * a; h.x1 = h.ox - dx * b; h.y1 = h.oy - dy * b;
        if (aktiv && avstandTillLinje(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1) < SKEPP_R + 1) {
          skadaSkepp(cs.bransleSkada, cs.lastSkada, ...narmastePunkt(skepp.x, skepp.y, h.x0, h.y0, h.x1, h.y1));
        }
      }
    }
    faror = faror.filter(h => h.lage !== 'borta');
  }

  // Flytta en flygande fiende med fartgräns och studs mot väggar
  function flytta(f, fart, dt) {
    const s = Math.hypot(f.vx, f.vy);
    if (s > fart) { f.vx *= fart / s; f.vy *= fart / s; }
    const nx = f.x + f.vx * dt; if (fastVidPixel(nx, f.y)) f.vx *= -0.5; else f.x = nx;
    const ny = f.y + f.vy * dt; if (fastVidPixel(f.x, ny)) f.vy *= -0.5; else f.y = ny;
  }
  // Fiendeskott: ett eller flera i en solfjäder
  function fiendeSkjut(x, y, a, fart, antalSkott, grund, nv) {
    for (let i = 0; i < antalSkott; i++) {
      const va = antalSkott > 1 ? a + (i / (antalSkott - 1) - 0.5) * 0.6 : a;
      skott.push({ x, y, vx: Math.cos(va) * fart, vy: Math.sin(va) * fart, fran: 'fiende', liv: 6, storlek: 2, farg: nv.skottFarg || '#ff7a30',
        bs: grund.bransleSkada * nv.skada, ls: grund.lastSkada * nv.skada });
    }
    ljud.fiendeSkott();
  }

  function krossa(h) {
    h.lage = 'borta';
    ljud.bryt();
    for (let i = 0; i < 10; i++) partiklar.push({ x: h.x + slump(-5, 5), y: h.y + slump(-6, 4), vx: slump(-60, 60), vy: slump(-90, -10), liv: slump(0.3, 0.7), farg: Math.random() < 0.5 ? '#7a5a40' : '#4a3628', s: 2 });
  }
  function dodaFiende(f) {
    f.dod = true;
    ljud.dod();
    if (f.typ === 'boss') {
      // Stor explosion, och kraftfältet över utgången försvinner
      ljud.krasch(); skak = 10;
      for (let i = 0; i < 80; i++) {
        const v = slump(30, 180), a = slump(0, Math.PI * 2);
        partiklar.push({ x: f.x + slump(-8, 8), y: f.y + slump(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, liv: slump(0.6, 1.6), farg: ['#f8d848', '#f08c30', '#d04040', '#ff50c0', '#c8cce0'][i % 5], s: Math.random() < 0.4 ? 2 : 1 });
      }
      for (const h of faror) if (h.typ === 'falt') h.lage = 'borta';
      toast('The Guardian is destroyed! Fly out!');
      return;
    }
    uppdragFram('doda', f.typ);
    for (let i = 0; i < 16; i++) partiklar.push({ x: f.x, y: f.y, vx: slump(-80, 80), vy: slump(-100, 10), liv: slump(0.3, 0.8), farg: f.typ === 'flad' ? (i % 2 ? '#7a4a9a' : '#ff3050') : (i % 2 ? '#8a8fa0' : '#ff3050'), s: Math.random() < 0.4 ? 2 : 1 });
    // Byte från fiender (tuffare fiender längre ner ger finare byte)
    const byte = { flad: C.fladdermus.byte, torn: C.torn.byte, dron: C.dronare.byte }[f.typ];
    const typ = ['bla', 'gron', 'lila', 'lila'][Math.min(f.bi, 3)];
    for (let i = 0; i < antalAv(byte); i++) plock.push({ x: f.x, y: f.y - 6, vx: slump(-30, 30), vy: -60, typ, t: 0 });
  }
  // Skattkistor ligger på fasta platser (kista.fasta i config.js) och går bara att ta en gång (Dette, 17 december 2026).
  // Kistor som redan lämnats står i spar.kistorTagna. Tappas en kista ligger den på sin plats igen nästa runda.
  const kistorTagna = () => spar.kistorTagna || (spar.kistorTagna = []);
  function kistaTagen(k) {
    if (k && k.id != null && !kistorTagna().includes(k.id)) kistorTagna().push(k.id);
  }
  // Närmaste plana golv inom 3 rutor (inte längre, så att kistan inte hamnar på andra sidan en spärr).
  // Finns inget ligger den kvar på sin plats, även i en backe (den ligger still tills kroken tar den).
  function golvUnder(tx, ty) {
    const ok = (x, y) => ruta(x, y) === '.' && ruta(x, y - 1) === '.' && FAST.has(ruta(x, y + 1)) && !snedInfo(x, y + 1);
    for (let r = 0; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (const dx of [0, -r, r, ...Array.from({ length: Math.max(0, 2 * r - 1) }, (_, i) => i - r + 1)]) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && ok(tx + dx, ty + dy)) return [tx + dx, ty + dy];
    }
    return [tx, ty];
  }
  function stroKistor() {
    (C.kista.fasta || []).forEach(([tx, ty, varde], id) => {
      if (kistorTagna().includes(id)) return;
      const [gx, gy] = golvUnder(tx, ty);
      kistor.push({ id, x: gx * T + 8, y: gy * T + T - KISTA_R, vx: 0, vy: 0, varde, skick: 100, t: 1, vilar: true });
    });
  }
  // Kistans värde: mer ju djupare, men slumpat inom kista.slump, så man vet inte vad den är värd förrän den lämnas (Dette)
  function kistVardeSlump(bi) {
    const ck = C.kista, [lo, hi] = ck.slump || [1, 1];
    return Math.round(ck.varde[Math.min(bi, ck.varde.length - 1)] * slump(lo, hi));
  }
  function nyKista(x, y, bi) {
    const varde = kistVardeSlump(bi);
    kistor.push({ x, y: y - 4, vx: slump(-20, 20), vy: -70, varde, skick: 100, t: 0 });
  }
  function gnistor(x, y, n, farg) {
    for (let i = 0; i < n; i++) partiklar.push({ x, y, vx: slump(-50, 50), vy: slump(-60, 10), liv: 0.25, farg, s: 1 });
  }
  function narmastePunkt(px, py, x0, y0, x1, y1) {
    const vx = x1 - x0, vy = y1 - y0, l2 = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / l2));
    return [x0 + vx * t, y0 + vy * t];
  }
  function avstandTillLinje(px, py, x0, y0, x1, y1) {
    const [qx, qy] = narmastePunkt(px, py, x0, y0, x1, y1);
    return Math.hypot(px - qx, py - qy);
  }
  // Lava under raketen?
  function iLava() {
    for (const [ox, oy] of [[0, 0], [0, SKEPP_R], [-SKEPP_R, 0], [SKEPP_R, 0]]) {
      if (ruta(Math.floor((skepp.x + ox) / T), Math.floor((skepp.y + oy) / T)) === 'L') return true;
    }
    return false;
  }

  // ---- Gruvlaser ----
  function fritt(x0, y0, x1, y1, tx, ty) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let i = 1; i < n; i++) {
      const cx = Math.floor((x0 + (x1 - x0) * i / n) / T);
      const cy = Math.floor((y0 + (y1 - y0) * i / n) / T);
      if (cx === tx && cy === ty) return true;
      if (arFast(cx, cy)) return false;
    }
    return true;
  }
  // Var kristallen syns: den sticker ut från berget, så lasern siktar dit och bitarna hoppar ut där
  function siktPunkt(tx, ty) {
    const cx = tx * T + T / 2, cy = ty * T + T / 2;
    if (!'bgp'.includes(ruta(tx, ty))) return [cx, cy];
    const sida = KRISTALL_SIDOR.find(([dx, dy]) => oppen(tx + dx, ty + dy));
    return sida ? [cx + sida[0] * 10, cy + sida[1] * 10] : [cx, cy];
  }
  function laser(dt) {
    laserMal = null;
    hardTextT -= dt;
    if (bransle <= 0) return;
    const rv = C.laserRackvidd;
    const x0 = Math.floor((skepp.x - rv) / T), x1 = Math.floor((skepp.x + rv) / T);
    const y0 = Math.floor((skepp.y - rv) / T), y1 = Math.floor((skepp.y + rv) / T);
    let bast = null, bastD = Infinity, forHard = null;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = ruta(tx, ty);
        if (!HACKBAR.has(ch)) continue;
        const [cx, cy] = siktPunkt(tx, ty);
        const d = Math.hypot(cx - skepp.x, cy - skepp.y);
        if (d > rv || !fritt(skepp.x, skepp.y, cx, cy, tx, ty)) continue;
        if (C.stenar[ch].laser > C.laserNiva) { forHard = { cx, cy, niva: C.stenar[ch].laser }; continue; }
        if (d < bastD) { bastD = d; bast = { tx, ty, cx, cy }; }
      }
    }
    // Kristallkloten i luften
    for (const o of klot) {
      const d = Math.hypot(o.x - skepp.x, o.y - skepp.y);
      if (d > rv || d >= bastD || !fritt(skepp.x, skepp.y, o.x, o.y, -99, -99)) continue;
      bastD = d; bast = { klot: o, cx: o.x, cy: o.y };
    }
    if (!bast) {
      if (forHard && hardTextT <= 0) {
        text(forHard.cx, forHard.cy - 10, 'Too hard! Needs Laser Mk ' + ['I', 'II', 'III', 'IV', 'V'][forHard.niva - 1], '#ffb040');
        hardTextT = 2.5;
      }
      return;
    }
    laserMal = bast;
    if (bast.klot) {
      // träffkänsla (Dette): klotet darrar, flisor i klotets färg yr, och det knackar lite då och då
      const o = bast.klot;
      o.liv -= C.laserStyrka * dt;
      o.skakT = Math.max(o.skakT, 0.06);
      o.knackT = (o.knackT || 0) - dt;
      if (o.knackT <= 0) {
        o.knackT = 0.22 + Math.random() * 0.12;
        ljud.knack();
        const [r, g, b] = KLOT_FARG[o.typ];
        for (let i = 0; i < 3; i++) partiklar.push({ x: o.x + slump(-4, 4), y: o.y + slump(-4, 4), vx: slump(-50, 50), vy: slump(-60, 10), liv: slump(0.2, 0.45),
          farg: i ? '#6a5e72' : 'rgb(' + r + ',' + g + ',' + b + ')', s: 1 });
      }
    }
    else liv[bast.ty][bast.tx] -= C.laserStyrka * dt;
    bransle -= C.bransleLaser * dt;
    if (Math.random() < 0.6) {
      partiklar.push({ x: bast.cx + slump(-4, 4), y: bast.cy + slump(-4, 4), vx: slump(-40, 40), vy: slump(-50, 10), liv: 0.3, farg: Math.random() < 0.5 ? '#ffe080' : '#ff7090', s: 1 });
    }
    laserLjudT -= dt;
    if (laserLjudT <= 0) { ljud.laser(); laserLjudT = 0.07; }
    if (bast.klot) { if (bast.klot.liv <= 0) { brytKlot(bast.klot); laserMal = null; } }
    else if (liv[bast.ty][bast.tx] <= 0) bryt(bast.tx, bast.ty);
  }

  function bryt(tx, ty) {
    const ch = grid[ty][tx];
    const st = C.stenar[ch];
    const [cx, cy] = siktPunkt(tx, ty);   // innan rutan blir luft
    grid[ty][tx] = ty > ytRad ? '.' : ' ';
    rensaSned();
    liv[ty][tx] = 0;
    // Spärrstenar (X, Y, Q, K) som man hackat bort förblir borta i alla kommande rundor
    if ('XYQK'.includes(ch) && !flykt) {
      spar.hal = spar.hal || [];
      if (!spar.hal.includes(tx + ',' + ty)) { spar.hal.push(tx + ',' + ty); spara(); }
    }
    if ('bgp'.includes(ch)) uppdragFram('hacka');
    for (const typ of TYPER) {
      const n = antalAv(st[typ]);
      for (let i = 0; i < n; i++) {
        plock.push({ x: cx + slump(-4, 4), y: cy + slump(-4, 4), vx: slump(-40, 40), vy: slump(-70, -10), typ, t: 0 });
      }
    }
    for (let i = 0; i < 12; i++) {
      partiklar.push({ x: cx + slump(-6, 6), y: cy + slump(-6, 6), vx: slump(-60, 60), vy: slump(-80, 0), liv: slump(0.3, 0.7), farg: RESERVFARG[ch], s: Math.random() < 0.4 ? 2 : 1 });
    }
    ljud.bryt();
  }

  // ---- Byte som ligger och flyger ----
  function uppdateraPlock(dt) {
    const plats = antal() < C.lastrum;
    fulltTextT -= dt;
    for (const p of plock) {
      p.t += dt;
      const dx = skepp.x - p.x, dy = skepp.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < C.magnetRackvidd && p.t > 0.25) {
        if (plats) {
          p.vx += dx / d * 700 * dt; p.vy += dy / d * 700 * dt;
          p.vx *= 0.9; p.vy *= 0.9;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (d < 8) {
            p.borta = true;
            last[p.typ]++;
            text(p.x, p.y - 6, '+' + C.varde[p.typ], { grus: '#e0c090', bla: '#8fd0ff', gron: '#a0f0b0', lila: '#e0a0ff' }[p.typ]);
            ljud.plock(p.typ);
          }
          continue;
        } else if (fulltTextT <= 0) {
          text(skepp.x, skepp.y - 14, 'Cargo hold full!', '#ffb040');
          fulltTextT = 2;
        }
      }
      if (ruta(Math.floor(p.x / T), Math.floor(p.y / T)) === 'L') {   // föll i lavan
        p.borta = true; gnistor(p.x, p.y, 5, '#ff7a20'); continue;
      }
      p.vy += C.gravitation * 1.5 * dt;
      const nx = p.x + p.vx * dt;
      if (fastVidPixel(nx, p.y)) p.vx *= -0.4; else p.x = nx;
      const ny = p.y + p.vy * dt;
      if (fastVidPixel(p.x, ny + 3)) {
        p.vy *= -0.3; p.vx *= 0.8;
        if (Math.abs(p.vy) < 5) p.vy = 0;
      } else p.y = ny;
    }
    plock = plock.filter(p => !p.borta);
  }

  // ---- Skattkistor och kroken ----
  // Kistan är en liten boll som krockar med väggarna. Svarar med hur hårt den slog i.
  function kistKollidera(k) {
    const r = KISTA_R, cfg = C.kista;
    let krock = 0;
    const x0 = Math.floor((k.x - r) / T), x1 = Math.floor((k.x + r) / T);
    const y0 = Math.floor((k.y - r) / T), y1 = Math.floor((k.y + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!FAST.has(ruta(tx, ty))) continue;
      const kt = kontakt(k.x, k.y, r, tx, ty);
      if (!kt) continue;
      const nx = kt.nx, ny = kt.ny;
      k.x += nx * kt.in; k.y += ny * kt.in;
      const vn = k.vx * nx + k.vy * ny;
      if (vn < 0) {
        krock = Math.max(krock, -vn);
        const studs = -vn > 20 ? cfg.studs : 0;
        k.vx -= (1 + studs) * vn * nx; k.vy -= (1 + studs) * vn * ny;
        // friktion längs ytan, så att kistan inte glider iväg för evigt
        const tx_ = -ny, ty_ = nx, vt = k.vx * tx_ + k.vy * ty_;
        k.vx -= vt * 0.05 * tx_; k.vy -= vt * 0.05 * ty_;
      }
    }
    return krock;
  }
  function kistLava(k) { return ruta(Math.floor(k.x / T), Math.floor((k.y + KISTA_R) / T)) === 'L'; }

  // Ett litet fysiksteg för kistan i repet. Repet är slakt tills det sträcks,
  // då drar det i både kistan och raketen (det är det som ger pendelrörelsen).
  function repSteg(h) {
    const k = krok, cfg = C.kista;
    k.vy += C.gravitation * h;
    const d_ = Math.max(0, 1 - cfg.luftmotstand * h);
    k.vx *= d_; k.vy *= d_;
    k.x += k.vx * h; k.y += k.vy * h;
    const krock = kistKollidera(k);
    const dx = k.x - skepp.x, dy = k.y - skepp.y, d = Math.hypot(dx, dy);
    if (d > cfg.repLangd && d > 0.001) {
      const nx = dx / d, ny = dy / d, over = d - cfg.repLangd;
      const andel = cfg.vikt / (1 + cfg.vikt);          // så mycket av ryckningen raketen får ta
      k.x -= nx * over * (1 - andel); k.y -= ny * over * (1 - andel);
      skepp.x += nx * over * andel; skepp.y += ny * over * andel;
      const vr = (k.vx - skepp.vx) * nx + (k.vy - skepp.vy) * ny;
      if (vr > 0) {
        k.vx -= nx * vr * (1 - andel); k.vy -= ny * vr * (1 - andel);
        skepp.vx += nx * vr * andel; skepp.vy += ny * vr * andel;
      }
    }
    return krock;
  }
  // Efter fysiken: skada kistan, bränn den i lavan eller slit av repet om den fastnat
  function efterRep(krock) {
    const k = krok, cfg = C.kista;
    if (krock > cfg.krockGrans) {
      const fore = k.skick;
      k.skick = Math.max(0, k.skick - Math.min(cfg.maxSkada, (krock - cfg.krockGrans) * cfg.skada));
      const tapp = Math.ceil(fore - k.skick);
      if (tapp > 0) text(k.x, k.y - 10, '-' + tapp + '% chest', '#ffb040');
      ljud.duns();
      gnistor(k.x, k.y, 4, '#c89a20');
    }
    if (k.skick <= 0 || kistLava(k)) {
      text(k.x, k.y - 10, k.skick <= 0 ? 'Chest smashed!' : 'Chest burned!', '#ff6b6b');
      for (let i = 0; i < 14; i++) partiklar.push({ x: k.x, y: k.y, vx: slump(-70, 70), vy: slump(-90, 0), liv: slump(0.4, 0.9), farg: i % 3 ? '#7a4a2a' : '#f8d848', s: 2 });
      ljud.bryt();
      krok = null;
      return;
    }
    if (Math.hypot(k.x - skepp.x, k.y - skepp.y) > cfg.repLangd * cfg.sprickLangd) {
      text(skepp.x, skepp.y - 14, 'Rope snapped!', '#ff6b6b');
      ljud.duns();
      k.t = 0; kistor.push(k); krok = null; krokPaus = 1.5;
    }
  }
  // Släpp kistan (knappen DROP, eller pil ner / S på tangentbordet)
  function slappKista() {
    if (!krok || lage !== 'spel') return;
    text(skepp.x, skepp.y - 14, 'Released!', '#f8d848');
    ljud.duns();
    krok.t = 0; kistor.push(krok); krok = null;
    krokPaus = C.kista.slappPaus;
  }
  // Kistor som ligger på marken. Kroken fastnar själv när man flyger nära.
  // Nuddar kistan en låda? (räcker att kanten nuddar, även när den hänger i repet)
  const iKorg = k => korgar.some(g => Math.abs(k.x - (g.tx * T + 8)) < 7 + KISTA_R && Math.abs(k.y - (g.ty * T + 8)) < 7 + KISTA_R);
  function levereraKista(k) {
    const betalt = Math.round(k.varde * k.skick / 100);
    spar.pengar += betalt; spara(); korgBetalt += betalt;
    k.borta = true; kistaTagen(k); spara();   // lämnad kista kommer aldrig tillbaka
    uppdragFram('kista', null, kistorTagna().length, true);   // kistuppdragen räknar alla tagna kistor
    if (k === krok) { krok = null; krokPaus = 1; }
    text(k.x, k.y - 14, '+' + betalt + ' coins!', '#f8d848');
    toast('Chest delivered! +' + betalt + ' coins');
    ljud.leverans();
    for (let i = 0; i < 16; i++) partiklar.push({ x: k.x, y: k.y - 4, vx: slump(-50, 50), vy: slump(-110, -30), liv: slump(0.4, 0.9), farg: i % 2 ? '#f8d848' : '#fff3a0', s: 1 });
  }
  function uppdateraKistor(dt) {
    krokPaus -= dt;
    if (krok && iKorg(krok)) levereraKista(krok);
    const steg = Math.max(1, Math.ceil(dt * 120)), h = dt / steg;
    for (const k of kistor) {
      k.t += dt;
      // en orörd kista ligger stilla på sin plats (annars rullar den iväg i backarna innan man kommer dit)
      if (!k.vilar) for (let i = 0; i < steg; i++) {
        k.vy += C.gravitation * 1.5 * h;
        k.x += k.vx * h; k.y += k.vy * h;
        kistKollidera(k);
      }
      if (kistLava(k)) { k.borta = true; gnistor(k.x, k.y, 8, '#ff7a20'); continue; }
      // Hamnade kistan i en låda? Då får man betalt direkt.
      if (k.t > 0.2 && iKorg(k)) { levereraKista(k); continue; }
      if (!krok && krokPaus <= 0 && k.t > 0.5 && bransle > 0 &&
          Math.hypot(k.x - skepp.x, k.y - skepp.y) < C.kista.krokAvstand + SKEPP_R &&
          syns(skepp.x, skepp.y, k.x, k.y)) {
        krok = k; k.vilar = false;
        text(skepp.x, skepp.y - 14, 'Hooked! ' + k.varde + ' coins', '#f8d848');
        ljud.ny();
      }
    }
    kistor = kistor.filter(k => !k.borta && k !== krok);
  }

  function uppdateraEffekter(dt) {
    uppdateraLysmaskar(dt);
    if (skylt) { skylt.t += dt; if (skylt.t > skylt.langd) skylt = null; }
    // Stämningen (färgton och mörkrets färg) glider mjukt över när man byter biom
    const bi = Math.floor(skepp.y / T) > ytRad ? biomVid(Math.floor(skepp.x / T), Math.floor(skepp.y / T)) : 0;
    const b = C.biomer[bi], k = Math.min(1, dt * 1.2);
    const tonMal = hexRgb(b.ton || '#000000'), morkMal = (b.morkFarg || '3,2,8').split(',').map(Number);
    for (let i = 0; i < 3; i++) { stamning.ton[i] += (tonMal[i] - stamning.ton[i]) * k; stamning.mork[i] += (morkMal[i] - stamning.mork[i]) * k; }
    stamning.styrka += ((b.tonStyrka || 0) - stamning.styrka) * k;
    for (const p of partiklar) {
      p.vy += 160 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.liv -= dt;
    }
    partiklar = partiklar.filter(p => p.liv > 0);
    for (const t of texter) { t.y -= 18 * dt; t.liv -= dt; }
    texter = texter.filter(t => t.liv > 0);
    skak = Math.max(0, skak - dt * 20);
  }

  function uppdateraKamera(dt, direkt) {
    const mx = skepp.x - canvas.width / 2, my = skepp.y - canvas.height / 2;
    const k = direkt ? 1 : Math.min(1, dt * C.kameraMjukhet);
    kamera.x += (mx - kamera.x) * k;
    kamera.y += (my - kamera.y) * k;
    const maxX = W * T - canvas.width, maxY = H * T - canvas.height;
    kamera.x = maxX < 0 ? maxX / 2 : Math.max(0, Math.min(maxX, kamera.x));
    const minY = -4 * T; // lite himmel ovanför kartan så raketen inte hamnar bakom mätarna
    kamera.y = maxY < minY ? maxY / 2 : Math.max(minY, Math.min(maxY, kamera.y));
  }

  // ---------------------------------------------------------
  //  RITA
  // ---------------------------------------------------------
  // ---- Autotiling för väggar ----
  // wall_tiles.png är 4x4 bitar. Bitens nummer = N1 + Ö2 + S4 + V8 (de sidor som är öppna mot grottan).
  // wall_inner.png är 4 innerhörn: 0 = NÖ, 1 = SÖ, 2 = SV, 3 = NV.
  const VAGG = new Set('#bgp');               // rutor som ritas som berg (kristallerna sitter i berget)
  const MURAD = new Set('#bgpXYQK');           // rutor som räknas som "inte öppet" för kanterna
  const oppen = (x, y) => !MURAD.has(ruta(x, y));
  function vaggMask(tx, ty) {
    return (oppen(tx, ty - 1) ? 1 : 0) | (oppen(tx + 1, ty) ? 2 : 0) | (oppen(tx, ty + 1) ? 4 : 0) | (oppen(tx - 1, ty) ? 8 : 0);
  }
  // ---- Parallax (Dette): bakgrunden glider långsammare än väggarna så att det känns djupt ----
  // f = hur fort ett lager glider jämfört med väggarna (1 = lika fort, 0.5 = halva farten).
  // styrka 0 i config.js stänger av allt, och då ligger bakgrunden still i världen som förut.
  function parallaxF(namn) {
    const p = C.parallax;
    if (!p || !p.styrka || p[namn] === undefined) return 1;
    return 1 - p.styrka * (1 - p[namn]);
  }
  // Hur långt ett lager ska flyttas i världen för att glida med farten f (avrundat, så pixlarna blir skarpa)
  const lagerFlytt = f => [Math.round(kamera.x * (1 - f)), Math.round(kamera.y * (1 - f))];
  // Rutor där grottbakgrunden syns: luft, lava och väggbitar med avrundade hörn mot luften
  function visarBg(c, tx, ty) {
    if (c === '.' || c === 'L') return true;
    if (!VAGG.has(c) || !vaggMask(tx, ty)) return false;
    return [ruta(tx, ty - 1), ruta(tx + 1, ty), ruta(tx, ty + 1), ruta(tx - 1, ty)].some(g => g === '.' || g === 'L');
  }
  // Berg långt bort på ytan (två rader, den bakre glider långsammast)
  function bergHojd(x, n) {
    return (Math.sin(x * 0.011 + n * 3) * 0.5 + Math.sin(x * 0.027 + n * 7) * 0.3 + Math.sin(x * 0.061 + n) * 0.2) * 0.5 + 0.5;
  }
  // Snabb version (Dette: FPS:en sjönk med första parallaxen). Bakväggen ritas som vanliga bildrutor över hela
  // skärmen utan klippning. Himlen ritas sedan ovanpå där den ska synas, och väggarna ritas ovanpå allt.
  function ritaBakgrundsLager(x0, x1, y0, y1) {
    const cw = canvas.width, ch = canvas.height;
    const markY = (ytRad + 1) * T, topp = ytRad * T;
    // 1. Grottans bakvägg (glider med parallax)
    const [ox, oy] = lagerFlytt(parallaxF('bakgrund'));
    const bx0 = Math.floor((kamera.x - ox) / T) - 1, bx1 = Math.ceil((kamera.x + cw - ox) / T) + 1;
    const by0 = Math.floor((kamera.y - oy) / T) - 1, by1 = Math.ceil((kamera.y + ch - oy) / T) + 1;
    for (let ty = by0; ty <= by1; ty++) {
      const py = ty * T + oy;
      if (py + T <= topp) continue;   // helt uppe på himlen
      for (let tx = bx0; tx <= bx1; tx++) {
        const px = tx * T + ox;
        const b = biomVid(Math.floor((px + 8) / T), Math.floor((py + 8) / T));
        const i = img['bg' + b] || img.bg;
        if (i) ctx.drawImage(i, px, py); else { ctx.fillStyle = '#1b2030'; ctx.fillRect(px, py, T, T); }
        bgMonster(tx, ty, px, py);   // småsten och sprickor
      }
    }
    // 2. Skuggor av pelare och klippor mellan bakväggen och väggarna
    ritaSkuggor();
    // 3. Mjuk övergång från himlen ner i grottan vid öppningen
    const fade = C.oppningFade * T;
    if (fade > 0 && kamera.y < topp + fade) {
      const g = ctx.createLinearGradient(0, topp, 0, topp + fade);
      g.addColorStop(0, 'rgba(18,13,31,1)'); g.addColorStop(1, 'rgba(18,13,31,0)');
      ctx.fillStyle = g; ctx.fillRect(kamera.x - T, topp, cw + 2 * T, fade);
    }
    // 4. Himlen: på ytans rader syns ingen grottbakgrund (utom där grottan börjar), bara stjärnor och berg
    if (kamera.y < markY + T) {
      for (let ty = y0; ty <= Math.min(y1, ytRad); ty++) for (let tx = x0; tx <= x1; tx++) {
        const c = ruta(tx, ty);
        if (visarBg(c, tx, ty)) continue;
        ctx.fillStyle = '#120d1f'; ctx.fillRect(tx * T, ty * T, T, T);
      }
      // Stjärnorna sitter fast på skärmen precis som månen (Dette, 17 december 2026): de är oändligt långt bort,
      // så de följer inte med när man flyger. De syns bara där himlen syns (marken glider över dem).
      for (let gy = 0; gy * T < canvas.height; gy++) for (let gx = 0; gx * T < cw; gx++) {
        if ((gx * 73 + gy * 151 + gx * gy * 7) % 13 !== 0) continue;
        const sx = Math.round(kamera.x) + gx * T + (gx * 7) % 16, sy = Math.round(kamera.y) + gy * T + (gy * 5) % 16;
        const tx = Math.floor(sx / T), ty = Math.floor(sy / T);
        if (ty > ytRad || ruta(tx, ty) !== ' ' || visarBg(' ', tx, ty)) continue;
        // stjärnorna blinkar lite (Dette)
        const blink = Math.sin(tid * (1.3 + (gx % 5) * 0.4) + gx * 1.7 + gy * 2.3);
        ctx.fillStyle = blink > 0.75 ? '#e8e4ff' : (gx + gy) % 3 ? '#5a5080' : '#a098d0';
        const px = Math.round(sx), py = Math.round(sy);
        ctx.fillRect(px, py, 1, 1);
        if (blink > 0.93 && (gx + gy) % 3 === 0) {   // de ljusaste får ett litet kors när de blinkar
          ctx.fillStyle = 'rgba(232,228,255,0.6)';
          ctx.fillRect(px - 1, py, 1, 1); ctx.fillRect(px + 1, py, 1, 1); ctx.fillRect(px, py - 1, 1, 1); ctx.fillRect(px, py + 1, 1, 1);
        }
      }
      if (!flykt) ritaMane(markY);
    }
    // 5. Berg i fjärran vid ytan (marken ritas ovanpå)
    if (!flykt && kamera.y < markY + T) {
      [['bergBak', 0, '#1f1932', 7], ['berg', 1, '#18132a', 4.5]].forEach(([namn, n, farg, hojd]) => {
        const f = parallaxF(namn), ox = Math.round(kamera.x * (1 - f));
        ctx.fillStyle = farg;
        for (let sx = 0; sx < cw + 4; sx += 2) {
          const wx = kamera.x + sx;
          const h = Math.round(bergHojd(wx - ox, n) * hojd * T / 2) * 2 + 8;
          ctx.fillRect(wx, markY - h, 2, h);
        }
      });
    }
  }
  // Månen på himlen ovanför ytan (Dette): stor och pixlad med kratrar, glider långsamt (parallax). Värden: mane i config.js.
  const MANE_KRATRAR = [[-5, -4, 3.2], [4, 3, 2.4], [-2, 6, 1.8], [6, -5, 1.6], [-7, 3, 1.4], [1, -1, 1.2]];
  function ritaMane(markY) {
    const m = C.mane;
    if (!m) return;
    const cw = canvas.width, R = m.radie, P = 2;   // P = pixelstorlek
    const cx = Math.round((kamera.x + cw * m.x - kamera.x * m.parallax) / P) * P;
    // Månen sitter nästan fast på skärmen (Dette, december 2026): skarmY = höjden på skärmen (0 = överst),
    // och den glider bara lite (parallax) när kameran rör sig upp och ner. Marken skymmer den när man åker ner.
    const cy = Math.round((kamera.y + canvas.height * m.skarmY + (ytRad * T - kamera.y - canvas.height * 0.6) * m.parallax) / P) * P;
    if (cy - R * 2 > markY || cx + R * 3 < kamera.x || cx - R * 3 > kamera.x + cw) return;
    // svagt sken runt månen
    const g = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, R * 3);
    g.addColorStop(0, 'rgba(220,215,190,' + m.sken + ')'); g.addColorStop(1, 'rgba(220,215,190,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - R * 3, cy - R * 3, R * 6, Math.min(R * 6, markY - (cy - R * 3)));
    for (let y = -R; y < R; y += P) for (let x = -R; x < R; x += P) {
      const px = x + P / 2, py = y + P / 2, d = Math.hypot(px, py);
      if (d > R || cy + y >= markY) continue;
      let farg = '#e6e0c6';
      if (px + py * 0.6 > R * 0.55) farg = '#b8b096';             // skugga nere till höger
      if (px + py * 0.6 < -R * 0.6) farg = '#fbf7e4';             // glans uppe till vänster
      for (const [kx, ky, kr] of MANE_KRATRAR) {
        const kd = Math.hypot(px - kx * R / 14, py - ky * R / 14), rr = kr * R / 14;
        if (kd < rr) { farg = kd < rr - 1.5 ? '#a8a088' : '#cfc8ac'; break; }
      }
      if (d > R - P) farg = farg === '#fbf7e4' ? '#e6e0c6' : '#9c9580';   // mörkare kant
      ctx.fillStyle = farg; ctx.fillRect(cx + x, cy + y, P, P);
    }
  }
  // Mörka siluetter av pelare och stenblock som glider lite långsammare än väggarna
  function ritaSkuggor() {
    const p = C.parallax;
    if (!p || !p.styrka || !p.skuggor || flykt) return;
    const f = parallaxF('skuggor'), [ox, oy] = lagerFlytt(f), S = 48;
    const cx0 = Math.floor((kamera.x - ox) / S) - 1, cx1 = Math.ceil((kamera.x + canvas.width - ox) / S) + 1;
    const cy0 = Math.floor((kamera.y - oy) / S) - 1, cy1 = Math.ceil((kamera.y + canvas.height - oy) / S) + 1;
    ctx.fillStyle = 'rgba(0,0,0,' + (p.skuggMorker || 0.3) + ')';
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      const r = rutHash(cx, cy, 40);
      if (r > 0.16) continue;
      const x = cx * S + ox + Math.floor(rutHash(cx, cy, 41) * 30), y = cy * S + oy + Math.floor(rutHash(cx, cy, 42) * 20);
      if (Math.floor(y / T) <= ytRad + 1) continue;
      if (r < 0.08) {
        // en pelare: smal kropp med spetsar uppåt och nedåt
        const w = 8 + Math.floor(rutHash(cx, cy, 43) * 4) * 2, h = 32 + Math.floor(rutHash(cx, cy, 44) * 30);
        ctx.fillRect(x, y, w, h);
        ctx.fillRect(x + 2, y - 4, w - 4, 4); ctx.fillRect(x + 4, y - 8, w - 8, 4);
        ctx.fillRect(x + 2, y + h, w - 4, 4); ctx.fillRect(x + 4, y + h + 4, w - 8, 4);
      } else {
        // ett stenblock: brett och lågt med avrundad topp
        const w = 18 + Math.floor(rutHash(cx, cy, 45) * 16), h = 8 + Math.floor(rutHash(cx, cy, 46) * 6);
        ctx.fillRect(x, y + 3, w, h);
        ctx.fillRect(x + 3, y, w - 6, 3);
      }
    }
  }
  // Ett "slumptal" som alltid blir samma för samma ruta, så mönstret ligger still i världen
  function rutHash(tx, ty, n) {
    let h = (tx * 374761393 + ty * 668265263 + n * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // Småsten, gropar och sprickor i bakgrundsväggen, olika i varje ruta
  // tx, ty = rutan i bakgrundens rutnät (bestämmer mönstret), px, py = var den ritas (bakgrunden kan glida, parallax)
  function bgMonster(tx, ty, px, py) {
    const cfg = C.bakgrund;
    if (!cfg || Math.floor(py / T) <= ytRad) return;
    if (rutHash(tx, ty, 1) < cfg.stenar) {
      // en sten: mörk skugga under, ljus kant ovanpå
      const x = px + Math.floor(rutHash(tx, ty, 2) * 12), y = py + Math.floor(rutHash(tx, ty, 3) * 12);
      const w = 2 + Math.floor(rutHash(tx, ty, 4) * 3), h = 1 + Math.floor(rutHash(tx, ty, 5) * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + 1, w, h + 1);
      ctx.fillStyle = 'rgba(200,210,235,0.22)'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(230,235,255,0.3)'; ctx.fillRect(x, y, w - 1, 1);
    }
    if (rutHash(tx, ty, 6) < cfg.stenar * 0.6) {
      // ett litet ljust korn
      ctx.fillStyle = 'rgba(210,220,245,0.2)';
      ctx.fillRect(px + Math.floor(rutHash(tx, ty, 7) * 15), py + Math.floor(rutHash(tx, ty, 8) * 15), 1, 1);
    }
    if (rutHash(tx, ty, 9) < cfg.sprickor) {
      // en spricka snett över rutan
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      let x = px + 3 + Math.floor(rutHash(tx, ty, 10) * 8), y = py + 3 + Math.floor(rutHash(tx, ty, 11) * 6);
      const ut = rutHash(tx, ty, 12) < 0.5 ? 1 : -1;
      for (let i = 0; i < 5; i++) { ctx.fillRect(x, y, 1, 1); y++; if (i % 2) x += ut; }
    }
  }
  // Dammkorn som svävar sakta i luften. De ligger fast i världen, så de glider förbi när man flyger.
  function ritaDamm() {
    const cfg = C.bakgrund;
    if (!cfg || !cfg.damm) return;
    const R = 24;   // ett korn per ruta om 24x24 pixlar (ungefär)
    // Dammet ligger närmast och glider lite fortare än väggarna (parallax)
    const [ox, oy] = lagerFlytt(parallaxF('damm'));
    const x0 = Math.floor((kamera.x - ox) / R) - 1, x1 = Math.ceil((kamera.x + canvas.width - ox) / R) + 1;
    const y0 = Math.floor((kamera.y - oy) / R) - 1, y1 = Math.ceil((kamera.y + canvas.height - oy) / R) + 1;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (rutHash(cx, cy, 20) >= cfg.damm) continue;
      const fas = rutHash(cx, cy, 21) * 6.28;
      const x = cx * R + ox + rutHash(cx, cy, 22) * R + Math.sin(tid * 0.4 + fas) * 4;
      const y = cy * R + oy + rutHash(cx, cy, 23) * R + Math.cos(tid * 0.3 + fas) * 3;
      if (y < (ytRad + 1) * T || FAST.has(ruta(Math.floor(x / T), Math.floor(y / T)))) continue;
      const luft = C.biomer[biomVid(Math.floor(x / T), Math.floor(y / T))].luft || 'damm';
      if (luft !== 'damm') continue;   // de andra sorterna ritas i ritaLuft
      ctx.fillStyle = rutHash(cx, cy, 24) < 0.3 ? 'rgba(235,235,255,0.55)' : 'rgba(190,195,220,0.35)';
      ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }
  // Det som svävar i luften och är biomets eget: snö som faller, sporer och glöd som stiger.
  // Sporer och glöd lyser själva och ritas ovanpå mörkret (efter = true), snön syns bara i lampans sken.
  function ritaLuft(efter) {
    const cfg = C.bakgrund;
    if (!cfg || !cfg.damm || flykt) return;
    const R = 20, F = 4;   // F = hur många rutor en partikel faller/stiger innan den börjar om
    const x0 = Math.floor(kamera.x / R) - 1, x1 = Math.ceil((kamera.x + canvas.width) / R) + 1;
    const y0 = Math.floor(kamera.y / R) - 1, y1 = Math.ceil((kamera.y + canvas.height) / R) + 1;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const bx = Math.floor((cx * R + R / 2) / T), by = Math.floor((cy * R + R / 2) / T);
      if (by <= ytRad + 1) continue;
      const luft = C.biomer[biomVid(bx, by)].luft;
      if (!luft || luft === 'damm') continue;
      const lyser = luft === 'sporer' || luft === 'glod';
      if (lyser !== efter) continue;
      const tathet = luft === 'sno' ? cfg.damm * 1.2 : luft === 'sporer' ? cfg.damm * 0.45 : cfg.damm * 0.4;
      if (rutHash(cx, cy, 40) >= tathet) continue;
      const fas = rutHash(cx, cy, 41), fart = luft === 'sno' ? 9 : luft === 'sporer' ? -4 : -14;
      // var i sin bana partikeln är (0..1); den tonar in i början och ut i slutet
      const f = ((tid * Math.abs(fart) / (R * F) + fas) % 1 + 1) % 1;
      const ny = fart > 0 ? f : 1 - f;
      const svaj = luft === 'sno' ? Math.sin(tid * 1.3 + fas * 9) * 5 : Math.sin(tid * 2 + fas * 9) * 2;
      const x = cx * R + rutHash(cx, cy, 42) * R + svaj;
      const y = cy * R + ny * R * F - R * F / 2;
      if (FAST.has(ruta(Math.floor(x / T), Math.floor(y / T)))) continue;
      const a = Math.sin(f * Math.PI);
      if (luft === 'sno') {
        ctx.fillStyle = 'rgba(225,245,255,' + (0.65 * a).toFixed(2) + ')';
        const s = rutHash(cx, cy, 43) < 0.3 ? 2 : 1;
        ctx.fillRect(Math.round(x), Math.round(y), s, s);
      } else if (luft === 'sporer') {
        const pulse = 0.6 + 0.4 * Math.sin(tid * 3 + fas * 20);
        const farg = rutHash(cx, cy, 44) < 0.5 ? '200,110,255' : '110,255,200';
        ctx.fillStyle = 'rgba(' + farg + ',' + (0.55 * a * pulse).toFixed(2) + ')';
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      } else {
        // glöd: fladdrar, gul i början och röd när den slocknar
        const flimmer = 0.6 + 0.4 * Math.random();
        const farg = f < 0.4 ? '255,220,120' : f < 0.75 ? '255,140,40' : '220,60,20';
        ctx.fillStyle = 'rgba(' + farg + ',' + (0.85 * a * flimmer).toFixed(2) + ')';
        ctx.fillRect(Math.round(x), Math.round(y), 1, rutHash(cx, cy, 45) < 0.3 ? 2 : 1);
      }
    }
  }

  // ---- Dekor på väggarna: varje biom har sitt eget (mossa, istappar, lysande svampar, glödande magma) ----
  // Golv = bergruta med luft ovanför, tak = bergruta med luft under. Samma ställen varje gång.
  function dekorVid(tx, ty) {
    if (flykt || ty <= ytRad + 1 || ruta(tx, ty) !== '#' || snedInfo(tx, ty)) return null;
    const golv = ruta(tx, ty - 1) === '.' && !snedInfo(tx, ty - 1);
    const tak = ruta(tx, ty + 1) === '.' && !snedInfo(tx, ty + 1);
    if (!golv && !tak) return null;
    const typ = C.biomer[biomVid(tx, ty)].dekor;
    if (!typ) return null;
    const h = rutHash(tx, ty, 50);
    const chans = { mossa: [0.4, 0.3], istappar: [0.25, 0.6], svampar: [0.35, 0.2], magma: [0.45, 0.15] }[typ] || [0, 0];
    if (golv && h < chans[0]) return { typ, golv: true, h };
    if (tak && rutHash(tx, ty, 51) < chans[1]) return { typ, golv: false, h: rutHash(tx, ty, 52) };
    return null;
  }
  // Var dekoren lyser (svampar och magma), för mörkret
  function dekorLjus(d, tx, ty) {
    if (d.typ === 'svampar' && d.golv) return [tx * T + 4 + Math.floor(d.h * 8), ty * T - 4, 15, 0.55 + 0.2 * Math.sin(tid * 1.6 + d.h * 30)];
    if (d.typ === 'svampar') return [tx * T + 3 + Math.floor(d.h * 10), ty * T + T + 7, 10, 0.45];
    if (d.typ === 'magma') return [tx * T + 8, d.golv ? ty * T : ty * T + T, 13, 0.45 + 0.15 * Math.random()];
    return null;
  }
  function ritaDekor(d, tx, ty) {
    const px = tx * T, py = ty * T, h = d.h, px_ = (x, y, w, hh, f) => { ctx.fillStyle = f; ctx.fillRect(px + x, y, w, hh); };
    if (d.typ === 'mossa') {
      if (d.golv) {
        // grästovor och mossa som växer upp ur golvet
        for (let i = 0; i < 4; i++) {
          const x = 2 + Math.floor(rutHash(tx, ty, 60 + i) * 12), hh = 1 + Math.floor(rutHash(tx, ty, 64 + i) * 3);
          px_(x, py - hh, 1, hh, i % 2 ? '#6a9a3a' : '#8ab848');
        }
        px_(3 + Math.floor(h * 6), py - 1, 4, 1, '#5a8a30');
      } else {
        // rötter som hänger ner från taket
        for (let i = 0; i < 2; i++) {
          const x = 2 + Math.floor(rutHash(tx, ty, 70 + i) * 12), l = 3 + Math.floor(rutHash(tx, ty, 72 + i) * 6);
          px_(x, py + T, 1, l, '#6a4a30');
          px_(x + (i ? 1 : -1), py + T + l - 2, 1, 2, '#5a3a24');
        }
      }
    } else if (d.typ === 'istappar') {
      if (!d.golv) {
        // istappar: smala spetsar med en vit glans till vänster
        for (let i = 0; i < 2; i++) {
          if (i && rutHash(tx, ty, 80) < 0.4) break;
          const x = 2 + Math.floor(rutHash(tx, ty, 81 + i) * 11), l = 4 + Math.floor(rutHash(tx, ty, 83 + i) * 7);
          for (let r = 0; r < l; r++) {
            const w = r < l * 0.35 ? 3 : r < l * 0.75 ? 2 : 1;
            px_(x + (3 - w >> 1), py + T + r, w, 1, '#9ad8f8');
            px_(x + (3 - w >> 1), py + T + r, 1, 1, r < l - 1 ? '#e8faff' : '#c8f0ff');
          }
        }
      } else {
        // små iskristaller på golvet
        const x = 3 + Math.floor(h * 9);
        px_(x, py - 3, 1, 3, '#c8f0ff'); px_(x + 1, py - 2, 1, 2, '#88c8f0'); px_(x - 1, py - 2, 1, 2, '#e8faff');
      }
    } else if (d.typ === 'svampar') {
      if (d.golv) {
        // lysande svamp: ljus fot och en hatt som skimrar i cyan eller rosa
        const x = 2 + Math.floor(h * 8), stor = rutHash(tx, ty, 90) < 0.5, pulse = 0.75 + 0.25 * Math.sin(tid * 1.6 + h * 30);
        const hatt = rutHash(tx, ty, 91) < 0.5 ? [80, 240, 210] : [255, 120, 220];
        const fg = 'rgba(' + hatt.join(',') + ',' + pulse.toFixed(2) + ')';
        px_(x + 2, py - 3, 1, 3, '#d8d0e8');
        px_(x, py - 5, 5, 2, fg); px_(x + 1, py - 6, 3, 1, fg);
        px_(x + 1, py - 5, 1, 1, '#ffffff');
        if (stor) { px_(x + 6, py - 2, 1, 2, '#d8d0e8'); px_(x + 5, py - 3, 3, 1, fg); }
      } else {
        // lysande rankor från taket med en droppe i spetsen
        const x = 3 + Math.floor(h * 10), l = 4 + Math.floor(rutHash(tx, ty, 92) * 6);
        px_(x, py + T, 1, l, '#5a3a7a');
        px_(x, py + T + l, 1, 2, 'rgba(240,140,255,' + (0.7 + 0.3 * Math.sin(tid * 2 + h * 9)).toFixed(2) + ')');
      }
    } else if (d.typ === 'magma') {
      // glödande sprickor i ytan som fladdrar
      const fl = 0.65 + 0.35 * Math.sin(tid * 4 + h * 40) * Math.random();
      if (d.golv) {
        const x = 2 + Math.floor(h * 8), w = 3 + Math.floor(rutHash(tx, ty, 95) * 5);
        px_(x, py + 1, w, 1, 'rgba(255,120,30,' + fl.toFixed(2) + ')');
        px_(x + 1, py + 2, Math.max(1, w - 3), 1, 'rgba(255,200,80,' + (fl * 0.8).toFixed(2) + ')');
        if (rutHash(tx, ty, 96) < 0.5) px_(x + w - 1, py + 3, 1, 2, 'rgba(255,90,20,' + (fl * 0.7).toFixed(2) + ')');
      } else {
        // en glödande droppe som hänger i taket
        const x = 4 + Math.floor(h * 8);
        px_(x, py + T, 2, 1, 'rgba(255,120,30,' + fl.toFixed(2) + ')');
        px_(x, py + T + 1, 1, 1 + Math.floor((Math.sin(tid * 1.2 + h * 20) + 1) * 1.5), 'rgba(255,190,70,' + fl.toFixed(2) + ')');
      }
    }
  }
  function ritaAllDekor() {
    const x0 = Math.floor(kamera.x / T) - 1, x1 = Math.ceil((kamera.x + canvas.width) / T) + 1;
    const y0 = Math.floor(kamera.y / T) - 1, y1 = Math.ceil((kamera.y + canvas.height) / T) + 1;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const d = dekorVid(tx, ty);
      if (d) ritaDekor(d, tx, ty);
    }
  }
  // Färgtonen som gör att varje biom känns som ett eget ställe (läggs över berg och bakgrund, inte över raketen)
  function ritaTon() {
    const s = stamning.styrka * morkHel;
    if (s < 0.01) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = Math.min(1, s * 1.6);
    ctx.fillStyle = 'rgb(' + stamning.ton.map(Math.round).join(',') + ')';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = Math.min(1, s * 1.2);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  // Sådant som lyser själv och syns även i mörkret: lysmaskar, kristallernas skimmer och fiendernas skott
  function ritaLysande() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // lysmaskar: ett mjukt sken och en ljus kärna
    const kx = kamera.x, ky = kamera.y, cw = canvas.width, ch = canvas.height;
    for (const m of lysmaskar) {
      if (m.x < kx - 20 || m.x > kx + cw + 20 || m.y < ky - 20 || m.y > ky + ch + 20) continue;
      const s = maskSken(m), [r, g, b] = hexRgb(m.farg);
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, 10);
      grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.4 * s).toFixed(2) + ')');
      grad.addColorStop(0.35, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.12 * s).toFixed(2) + ')');
      grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      ctx.fillStyle = grad; ctx.fillRect(m.x - 10, m.y - 10, 20, 20);
      const mx = Math.round(m.x), my = Math.round(m.y);
      ctx.fillStyle = 'rgba(' + r + ',' + g + ',' + b + ',' + Math.min(1, 0.4 + s).toFixed(2) + ')';
      ctx.fillRect(mx - 1, my, 3, 1); ctx.fillRect(mx, my - 1, 1, 3);
      if (s > 0.5) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(1, (s - 0.5) * 2).toFixed(2) + ')'; ctx.fillRect(mx, my, 1, 1); }
    }
    // kristallerna skimrar: ett svagt färgat sken som andas, och små gnistor som tänds och släcks
    if (C.kristallSken) {
      for (const o of klot) {
        if (o.x < kx - 20 || o.x > kx + cw + 20 || o.y < ky - 20 || o.y > ky + ch + 20) continue;
        const tx = o.tx, ty = o.ty, x = o.x, y = o.y - 2, h = o.fas / 6.28, [r, g, b] = KLOT_FARG[o.typ];
        const andas = 0.6 + 0.4 * Math.sin(tid * 1.7 + o.fas * 5);
        // glöden i klotets egen färg (Dette): blått, grönt eller lila sken, svagt så mörkret blir kvar
        const gl = C.klot.glod || { radie: C.kristallSken, styrka: 0.12 };
        const rad = gl.radie * (0.85 + 0.15 * andas);
        const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
        grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + (gl.styrka * andas).toFixed(2) + ')');
        grad.addColorStop(0.45, 'rgba(' + r + ',' + g + ',' + b + ',' + (gl.styrka * 0.4 * andas).toFixed(2) + ')');
        grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
        ctx.fillStyle = grad; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
        // gnistor: korta blixtar på olika ställen på kristallen
        for (let i = 0; i < 2; i++) {
          const s = Math.sin(tid * (2.1 + i * 0.7) + h * 50 + i * 3);
          if (s < 0.82) continue;
          const a = (s - 0.82) / 0.18, gx = Math.round(x + (rutHash(tx, ty, 56 + i) - 0.5) * 8), gy = Math.round(y + (rutHash(tx, ty, 58 + i) - 0.5) * 8);
          ctx.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
          ctx.fillRect(gx, gy, 1, 1);
          if (a > 0.5) { ctx.fillRect(gx - 1, gy, 3, 1); ctx.fillRect(gx, gy - 1, 1, 3); }
        }
      }
    }
    // alla skott lyser med ett färgat sken (Dette: så att man ser dem i mörkret). Skeppets skott har större sken.
    for (const s of skott) {
      const egen = s.fran === 'skepp';
      const [r, g, b] = hexRgb(s.farg && s.farg.length === 7 ? s.farg : (egen ? '#80f0ff' : '#ff7a30')), rad = egen ? (C.skeppSkottSken || 22) * 0.6 : (C.skottSken || 9);
      const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, rad);
      grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0.55)');
      grad.addColorStop(0.4, 'rgba(' + r + ',' + g + ',' + b + ',0.2)');
      grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
      ctx.fillStyle = grad; ctx.fillRect(s.x - rad, s.y - rad, rad * 2, rad * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(s.x - 0.5), Math.round(s.y - 0.5), 1, 1);
    }
    ctx.restore();
    ritaLuft(true);
  }
  // En liten röd pil som pekar nedåt (varning för fallande taggar)
  function ritaVarningsPil(x, y) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#ff3030';
    ctx.fillRect(x - 2, y - 10, 4, 8);
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 6 + i, y - 2 + i, 12 - i * 2, 1);
  }
  // Pilen sitter i överkanten av skärmen, rakt ovanför en tagg som har lossnat men inte syns än (Dette, 17 december 2026)
  function ritaTaggVarningar() {
    if (Math.floor(tid * 8) % 2) return;   // blinkar
    for (const h of faror) {
      if (h.typ !== 'ras' || h.lage === 'hanger') continue;
      const sx = h.x - kamera.x;
      if (h.y + 8 > kamera.y || sx < 0 || sx > canvas.width) continue;   // taggen syns redan, eller är långt åt sidan
      ritaVarningsPil(sx, 14);
    }
  }
  // Skylten mitt på skärmen när man kommer till ett nytt biom
  function ritaSkylt() {
    if (!skylt) return;
    const b = C.biomer[skylt.b], t = skylt.t, L = skylt.langd;
    const a = Math.min(1, t / 0.4, (L - t) / 0.8);
    if (a <= 0) return;
    const cw = canvas.width, ch = canvas.height, y = Math.round(ch * 0.3);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = a;
    // mörkt band bakom texten
    const bandH = skylt.forsta ? 46 : 36;
    const g = ctx.createLinearGradient(0, 0, cw, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.2, 'rgba(0,0,0,0.65)'); g.addColorStop(0.8, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - bandH / 2, cw, bandH);
    // tunna linjer i biomets färg som växer ut från mitten
    const bred = Math.min(cw * 0.7, 260) * Math.min(1, t / 0.6);
    ctx.fillStyle = b.lysFarg || '#f8d848';
    ctx.fillRect(Math.round(cw / 2 - bred / 2), y - bandH / 2, Math.round(bred), 1);
    ctx.fillRect(Math.round(cw / 2 - bred / 2), y + bandH / 2 - 1, Math.round(bred), 1);
    ctx.textAlign = 'center';
    let ry = y - (skylt.forsta ? 9 : 4);
    if (skylt.forsta) {
      ctx.font = 'bold 7px "Courier New", monospace';
      ctx.fillStyle = '#f8d848'; ctx.fillText('NEW AREA DISCOVERED', cw / 2, ry - 6);
    }
    // namnet glesas ut bokstav för bokstav
    ctx.font = 'bold 14px "Courier New", monospace';
    const namn = b.namn.toUpperCase().split('').join(' ');
    ctx.fillStyle = '#000'; ctx.fillText(namn, cw / 2 + 1, ry + 6);
    ctx.fillStyle = b.lysFarg || '#fff'; ctx.fillText(namn, cw / 2, ry + 5);
    ctx.font = '7px "Courier New", monospace';
    ctx.fillStyle = '#d0d0e0'; ctx.fillText((b.text ? b.text + '  ·  ' : '') + skylt.djup + ' m', cw / 2, ry + 15);
    ctx.restore();
  }
  function ritaVagg(m, tx, ty, px, py, b) {
    const ark = img['vt' + b] || img.wallTiles;
    if (!ark) { rita('wall', px, py); return; }
    // Sned backe?
    const sned = snedInfo(tx, ty), snedArk = img['vs' + b];
    if (sned && snedArk) { ctx.drawImage(snedArk, sned.bild * T, 0, T, T, px, py, T, T); return; }
    ctx.drawImage(ark, (m % 4) * T, Math.floor(m / 4) * T, T, T, px, py, T, T);
    const inre = img['vi' + b] || img.wallInner;
    if (!inre) return;
    const N = oppen(tx, ty - 1), O = oppen(tx + 1, ty), S = oppen(tx, ty + 1), V = oppen(tx - 1, ty);
    // innerhörn behövs inte där grannen är en backe (då går backen jämnt vidare)
    const sn = (x, y) => !!snedInfo(x, y);
    const horn = [
      [!N && !O && oppen(tx + 1, ty - 1) && !sn(tx, ty - 1) && !sn(tx + 1, ty), 0],
      [!S && !O && oppen(tx + 1, ty + 1) && !sn(tx, ty + 1) && !sn(tx + 1, ty), 1],
      [!S && !V && oppen(tx - 1, ty + 1) && !sn(tx, ty + 1) && !sn(tx - 1, ty), 2],
      [!N && !V && oppen(tx - 1, ty - 1) && !sn(tx, ty - 1) && !sn(tx - 1, ty), 3],
    ];
    for (const [visa, i] of horn) if (visa) ctx.drawImage(inre, i * T, 0, T, T, px, py, T, T);
  }
  // Kristallerna sitter utanpå berget och växer ut från ytan: uppåt från golvet, neråt från taket, åt sidan från väggar.
  // De ritas efter alla rutor (annars skulle rutan bredvid måla över dem).
  let kristallKo = [];
  const KRISTALL_SIDOR = [   // vilken sida som är öppen: [dx, dy, vinkel]
    [0, -1, 0], [0, 1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2],
  ];
  function ritaKristaller() {
    for (const k of kristallKo) {
      const sida = KRISTALL_SIDOR.find(([dx, dy]) => oppen(k.tx + dx, k.ty + dy));
      if (!sida) { rita(k.c, k.px, k.py); continue; }   // helt inne i berget
      const [dx, dy, vinkel] = sida;
      ctx.save();
      // foten sitter 3 pixlar in i berget, mitt på den öppna sidan
      ctx.translate(k.px + 8 + dx * 5, k.py + 8 + dy * 5);
      ctx.rotate(vinkel);
      if (rutHash(k.tx, k.ty, 30) < 0.5) ctx.scale(-1, 1);   // spegelvänd ibland så de inte ser likadana ut
      rita(k.c, -8, -13);
      ctx.restore();
    }
    kristallKo = [];
  }
  function ritaSprickor(c, tx, ty, px, py, kristall) {
    if (kristall) kristallKo.push({ c, tx, ty, px, py });
    if (!HACKBAR.has(c)) return;
    const max = C.stenar[c].liv, f = 1 - liv[ty][tx] / max;
    if (f <= 0.01) return;
    ctx.fillStyle = 'rgba(0,0,0,' + (0.1 + 0.4 * f) + ')';
    ctx.fillRect(px, py, T, T);
    ctx.fillStyle = '#120d1f';
    const n = Math.floor(f * SPRICKA.length);
    for (let i = 0; i < n; i++) ctx.fillRect(px + SPRICKA[i][0], py + SPRICKA[i][1], 1, 1);
  }

  function livMatare(x, y, w, andel, farg) {
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = '#120d1f'; ctx.fillRect(x - 1, y - 1, w + 2, 4);
    ctx.fillStyle = farg; ctx.fillRect(x, y, Math.max(0, Math.round(w * andel)), 2);
  }
  // Elektriskt glidblock: blått sken runt kanten och små blixtar som slår ut åt olika håll
  function ritaElBlock(h) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.random();
    ctx.strokeStyle = '#50e0ff'; ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(h.x) - 0.5, Math.round(h.y) - 0.5, h.w + 1, h.h + 1);
    ctx.globalAlpha = 1;
    const n = Math.random() < 0.6 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      // startpunkt på blockets kant, sedan en hackig linje utåt
      const sida = Math.floor(Math.random() * 4);
      let x = sida < 2 ? h.x + Math.random() * h.w : (sida === 2 ? h.x : h.x + h.w);
      let y = sida >= 2 ? h.y + Math.random() * h.h : (sida === 0 ? h.y : h.y + h.h);
      const ux = sida === 2 ? -1 : sida === 3 ? 1 : 0, uy = sida === 0 ? -1 : sida === 1 ? 1 : 0;
      ctx.strokeStyle = Math.random() < 0.5 ? '#ffffff' : '#b8f4ff';
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 3; s++) {
        x += ux * slump(1, 3) + (uy ? slump(-2.5, 2.5) : 0);
        y += uy * slump(1, 3) + (ux ? slump(-2.5, 2.5) : 0);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  function ritaLaserStrale(h) {
    const pa = h.typ === 'svep' || h.typ === 'snurr' || h.pa;
    // små sändare i ändarna (den roterande lasern har ett nav i mitten istället, det ritas efter strålen)
    ctx.fillStyle = '#555a6e';
    if (h.typ !== 'snurr') {
      ctx.fillRect(Math.round(h.x0) - 2, Math.round(h.y0) - 2, 4, 4);
      ctx.fillRect(Math.round(h.x1) - 2, Math.round(h.y1) - 2, 4, 4);
    }
    if (!pa && !h.varning) return;
    const tjock = pa ? 2 : 1;
    ctx.strokeStyle = pa ? 'rgba(255,40,80,0.35)' : 'rgba(255,40,80,0.5)';
    ctx.lineWidth = pa ? 5 : 1;
    if (pa) { ctx.beginPath(); ctx.moveTo(h.x0, h.y0); ctx.lineTo(h.x1, h.y1); ctx.stroke(); }
    if (!pa && Math.floor(tid * 16) % 2) return;  // varning: tunn blinkande linje
    ctx.strokeStyle = pa ? (Math.random() < 0.5 ? '#ff5070' : '#ffc0d0') : '#ff5070';
    ctx.lineWidth = tjock;
    ctx.beginPath(); ctx.moveTo(h.x0, h.y0); ctx.lineTo(h.x1, h.y1); ctx.stroke();
  }

  // ---- Mörker: en svart hinna med hål där det lyser ----
  const morkCanvas = document.createElement('canvas');
  const mctx = morkCanvas.getContext('2d');
  function ljushal(x, y, r, styrka) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !(r > 0)) return;   // ett trasigt värde får aldrig stoppa spelet
    const g = mctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,' + styrka + ')');
    g.addColorStop(0.6, 'rgba(0,0,0,' + styrka * 0.75 + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    mctx.fillStyle = g;
    mctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function ritaMorker() {
    const cw = canvas.width, ch = canvas.height;
    const kx = Math.round(kamera.x), ky = Math.round(kamera.y);
    // Grottan under ytan är alltid svart, även sedd ovanifrån från basen (Dette). Bara ytan är ljus.
    const ytGrans = (ytRad + 1) * T - ky, ytFade = (C.ytMorkerFade ?? 2) * T;
    if (morkHel < 0.02 && ytGrans >= ch) return;
    if (morkCanvas.width !== cw || morkCanvas.height !== ch) { morkCanvas.width = cw; morkCanvas.height = ch; }
    mctx.globalCompositeOperation = 'source-over';
    mctx.clearRect(0, 0, cw, ch);
    // Helt svart i grottan. Bara lampan (och lava, lasrar, skott, drop zones) lyser.
    const rgb = 'rgba(' + stamning.mork.map(Math.round).join(',') + ',';   // mörkret har en aning av biomets färg
    if (morkHel >= 0.98 || ytGrans + ytFade <= 0) {
      mctx.fillStyle = rgb + Math.max(morkHel, ytGrans + ytFade <= 0 ? 1 : 0) + ')';
      mctx.fillRect(0, 0, cw, ch);
    } else {
      // uppe vid ytan: himlen ljus, och under markytan tonar det snabbt över i helt svart
      const g = mctx.createLinearGradient(0, ytGrans, 0, ytGrans + ytFade);
      g.addColorStop(0, rgb + morkHel + ')');
      g.addColorStop(1, rgb + '1)');
      mctx.fillStyle = g;
      mctx.fillRect(0, 0, cw, ch);
    }
    mctx.globalCompositeOperation = 'destination-out';
    // Ju mörkare stället är, desto kortare når lampan
    const radie = lampRadie();
    if (!skepp.trasig) {
      // Lampan: ljus kärna som tonar ut mjukt en bra bit utanför
      const lx = skepp.x - kx, ly = skepp.y - ky, ytter = radie * C.lampaSken;
      const g = mctx.createRadialGradient(lx, ly, 0, lx, ly, ytter);
      // Liten kärna med fullt ljus, sedan en lång jämn toning ut mot mörkret
      const k = Math.min(0.5, C.lampaKarna / ytter);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;                     // 0 = kärnans kant, 1 = yttersta skenet
        g.addColorStop(k + (1 - k) * t, 'rgba(0,0,0,' + Math.pow(1 - t, C.lampaToning ?? 1.8).toFixed(3) + ')');
      }
      mctx.fillStyle = g;
      mctx.fillRect(lx - ytter, ly - ytter, ytter * 2, ytter * 2);
    } else {
      // Explosionen lyser upp grottan: ett stort flimrande sken som tonar ut, och gnistorna lyser själva
      const f = Math.max(0, lage === 'exploderar' ? explTid / 1.3 : 0);
      if (f > 0) {
        const r = (C.explosionSken * (0.35 + 0.65 * f)) * (0.9 + Math.random() * 0.2);
        ljushal(skepp.x - kx, skepp.y - ky, r, Math.min(1, 0.5 + f));
      }
      for (const p of partiklar) if (p.liv > 0.2) ljushal(p.x - kx, p.y - ky, 7, 0.45);
    }
    // Lava lyser själv
    const eget = C.egetLjus ?? 1;   // hur mycket lysmaskar, kristaller, svampar och magma lyser upp omgivningen
    const x0 = Math.floor(kx / T) - 1, x1 = Math.ceil((kx + cw) / T) + 1;
    const y0 = Math.floor(ky / T) - 1, y1 = Math.ceil((ky + ch) / T) + 1;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const c = ruta(tx, ty);
      if (c === 'L') ljushal(tx * T + 8 - kx, ty * T + 8 - ky, 22, 0.8);
      else if (c === '#' && eget > 0) {
        // lysande svampar och glödande magma lyser upp sin omgivning
        const d = dekorVid(tx, ty), l = d && dekorLjus(d, tx, ty);
        if (l) ljushal(l[0] - kx, l[1] - ky, l[2] * (0.5 + 0.5 * eget), l[3] * eget);
      }
    }
    // kristallkloten lyser pyttelite och skimrar
    if (C.kristallSken && eget > 0) for (const o of klot) {
      const x = o.x - kx, y = o.y - ky;
      if (x < -30 || y < -30 || x > cw + 30 || y > ch + 30) continue;
      const andas = 0.6 + 0.4 * Math.sin(tid * 1.7 + o.fas * 5);
      ljushal(x, y - 2, C.kristallSken * (0.85 + 0.15 * andas), (0.12 + 0.13 * andas) * eget);
    }
    // lysmaskarna lyser upp runt sig
    if (eget > 0) for (const m of lysmaskar) {
      const x = m.x - kx, y = m.y - ky;
      if (x < -30 || y < -30 || x > cw + 30 || y > ch + 30) continue;
      const s = maskSken(m);
      if (s > 0.1) ljushal(x, y, (10 + 10 * s) * (0.5 + 0.5 * eget), 0.5 * s * eget);
    }
    for (const h of faror) {
      if (h.el) ljushal(h.x + h.w / 2 - kx, h.y + h.h / 2 - ky, 22, 0.35 + 0.25 * Math.random());
      if ((h.typ === 'blink' && h.pa) || h.typ === 'svep' || h.typ === 'snurr') ljushal((h.x0 + h.x1) / 2 - kx, (h.y0 + h.y1) / 2 - ky, 24, 0.5);
    }
    // skeppets skott lyser upp omgivningen (Dette, 17 december 2026): skeppSkottSken i config.js
    for (const s of skott) ljushal(s.x - kx, s.y - ky, s.fran === 'skepp' ? (C.skeppSkottSken || 22) : (C.skottSken || 9) * 0.7, s.fran === 'skepp' ? 0.75 : 0.55);
    // fladdermössen lyser svagt så att man ser dem komma (Dette, 17 december 2026): fladdermus.sken i config.js
    for (const f of fiender) if (f.typ === 'flad' && !f.dod) ljushal(f.x - kx, f.y - ky, C.fladdermus.sken || 14, f.lage === 'sover' ? 0.3 : 0.55);
    for (const z of zoner) ljushal(z.cx - kx, z.topp - ky, 26, 0.6);   // drop zones har lampor
    for (const g of korgar) ljushal(g.tx * T + 8 - kx, g.ty * T + 6 - ky, 20, 0.7);   // lådorna lyser också
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(morkCanvas, 0, 0);
    ctx.restore();
  }

  const SPRICKA = [[3, 3], [4, 4], [5, 4], [6, 5], [7, 6], [8, 6], [9, 7], [10, 8], [11, 9], [12, 9], [8, 10], [7, 11], [6, 12], [11, 5], [12, 4], [4, 11]];
  function ritaUppPilar(cx, topp) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      // pilarna vandrar uppåt och tonar ut
      const f = (tid * 0.8 + i / 3) % 1, y = topp - 28 - f * 48;
      ctx.globalAlpha = Math.sin(f * Math.PI);
      ctx.fillStyle = '#f8d848';
      for (let k = 0; k < 6; k++) {   // ett pixligt ^
        ctx.fillRect(Math.round(cx - 6 + k), Math.round(y + 6 - k), 2, 2);
        ctx.fillRect(Math.round(cx + 4 - k), Math.round(y + 6 - k), 2, 2);
      }
    }
    ctx.globalAlpha = Math.floor(tid * 2) % 2 ? 1 : 0.6;
    ctx.font = 'bold 8px "Courier New", monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = '#000'; ctx.fillText('FLY UP TO LEAVE THE PLANET', Math.round(cx) + 1, Math.round(topp - 86) + 1);
    ctx.fillStyle = '#f8d848'; ctx.fillText('FLY UP TO LEAVE THE PLANET', Math.round(cx), Math.round(topp - 86));
    ctx.restore();
  }
  function rendera() {
    const cw = canvas.width, ch = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#120d1f';
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    const sx = (Math.random() - 0.5) * skak * 2, sy = (Math.random() - 0.5) * skak * 2;
    ctx.translate(-Math.round(kamera.x + sx), -Math.round(kamera.y + sy));

    const x0 = Math.floor(kamera.x / T) - 1, x1 = Math.ceil((kamera.x + cw) / T) + 1;
    const y0 = Math.floor(kamera.y / T) - 1, y1 = Math.ceil((kamera.y + ch) / T) + 1;
    ritaBakgrundsLager(x0, x1, y0, y1);   // himmel, berg och grottbakgrund (med parallax)
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const c = ruta(tx, ty);
        const px = tx * T, py = ty * T;
        if (c === ' ' || c === '.') continue;   // redan ritat i ritaBakgrundsLager
        else if (c === 'L') {
          ritaRuta('lava', Math.floor(tid * 3 + tx) % 2, px, py);
        } else if (VAGG.has(c)) {
          // Autotiling: välj väggbit efter vilka sidor som är öppna mot grottan
          const b = biomVid(tx, ty);
          const m = vaggMask(tx, ty);
          ritaVagg(m, tx, ty, px, py, b);
          if (c !== '#') ritaSprickor(c, tx, ty, px, py, true);
        } else {
          rita(c, px, py);
          ritaSprickor(c, tx, ty, px, py, false);
        }
      }
    }
    ritaTon();          // biomets färgton över berg och bakgrund
    ritaKristaller();
    ritaAllDekor();     // mossa, istappar, svampar, magma
    ritaSkrap();        // skräp på golven (bara stämning)
    ritaKlot();         // kristallkloten som svävar
    // Lådorna bredvid plattorna (pilen guppar lite så man ser dem)
    for (const g of korgar) rita('bin', g.tx * T, g.ty * T + (Math.sin(tid * 3) > 0.6 ? -1 : 0));
    // Nya raketen köpt: blinkande pilar över basen som visar att man ska flyga uppåt
    if (spar.raket && !flykt && bas && (lage === 'spel' || lage === 'meny')) ritaUppPilar(bas.cx, bas.topp);

    ritaDamm();
    ritaLuft(false);   // snö (syns bara i lampans sken)

    // Byte
    for (const p of plock) rita(p.typ, p.x - 8, p.y - 8);
    for (const k of kistor) rita('chest', k.x - 8, k.y - 9);

    // Repet och kistan som hänger i kroken
    if (krok && !skepp.trasig) {
      const k = krok, dx = k.x - skepp.x, dy = k.y - skepp.y, d = Math.hypot(dx, dy) || 1;
      // kistan vänder ringen mot raketen när repet är sträckt
      const vinkel = d > C.kista.repLangd * 0.85 ? Math.atan2(-dx, dy) : 0;
      const rx = k.x - Math.sin(-vinkel) * 6, ry = k.y - Math.cos(vinkel) * 6;   // ringen på locket
      const sx0 = skepp.x - Math.sin(skepp.a) * 4, sy0 = skepp.y + Math.cos(skepp.a) * 4;   // kroken under raketen
      // slakt rep hänger ner i en båge
      const hang = Math.sqrt(Math.max(0, C.kista.repLangd * C.kista.repLangd - d * d)) * 0.5;
      ctx.strokeStyle = '#c8a878'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.quadraticCurveTo((sx0 + rx) / 2, (sy0 + ry) / 2 + hang, rx, ry);
      ctx.stroke();
      ctx.save();
      ctx.translate(Math.round(k.x), Math.round(k.y));
      ctx.rotate(vinkel);
      rita('chest', -8, -9);
      ctx.restore();
      if (k.skick < 100) livMatare(k.x - 6, k.y + 7, 12, k.skick / 100, '#f8d848');
    }

    // Hinder
    for (const h of faror) {
      if (h.typ === 'ras') {
        const sk = h.lage === 'skakar' ? slump(-1, 1) : 0;
        // förlängd topp under en backe: stenen fortsätter upp i backens luftdel (men inte över kullerstenarna)
        if (h.hog && img.stalactite) {
          const tx = Math.floor(h.x / T), ty = Math.floor((h.y - 8) / T) - 1, s = snedInfo(tx, ty);
          ctx.save();
          ctx.beginPath();
          if (s && h.lage === 'hanger') {
            const luft = luftForm(s);
            luft.forEach(([a, b], i) => i ? ctx.lineTo(tx * T + a, ty * T + b) : ctx.moveTo(tx * T + a, ty * T + b));
            ctx.closePath();
          } else ctx.rect(h.x - 8 + sk, h.y - 18, 16, 10);
          ctx.clip();
          ctx.drawImage(img.stalactite, 0, 2, 16, 1, Math.round(h.x - 8 + sk), Math.round(h.y - 18), 16, 10);
          ctx.restore();
        }
        rita('stalactite', h.x - 8 + sk, h.y - 8);
      } else if (h.typ === 'block') {
        for (let x = 0; x < h.w; x += T) rita('block', h.x + x, h.y);
        if (h.el) ritaElBlock(h);
      } else if (h.typ === 'blink' || h.typ === 'svep') {
        ritaLaserStrale(h);
      } else if (h.typ === 'snurr') {
        ritaLaserStrale(h);
        // navet som strålen snurrar runt
        const ox = Math.round(h.ox), oy = Math.round(h.oy);
        ctx.fillStyle = '#3a3e50'; ctx.fillRect(ox - 4, oy - 3, 8, 6); ctx.fillRect(ox - 3, oy - 4, 6, 8);
        ctx.fillStyle = '#7a8098'; ctx.fillRect(ox - 3, oy - 3, 5, 1); ctx.fillRect(ox - 3, oy - 3, 1, 5);
        ctx.fillStyle = Math.floor(tid * 6) % 2 ? '#ff5070' : '#ffc0d0'; ctx.fillRect(ox - 1, oy - 1, 2, 2);
      } else if (h.typ === 'falt') {
        // kraftfältet över utgången: flimrande blå linjer mellan väggarna
        const x0 = 2 * T, x1 = W * T - 2 * T;
        ctx.globalAlpha = 0.25 + Math.random() * 0.15;
        ctx.fillStyle = '#50e0ff'; ctx.fillRect(x0, h.y - 3, x1 - x0, 8);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = Math.random() < 0.5 ? '#b8f4ff' : '#50e0ff';
        ctx.fillRect(x0, h.y, x1 - x0, 1); ctx.fillRect(x0, h.y + 3, x1 - x0, 1);
        ctx.globalAlpha = 1;
      } else if (h.typ === 'meteor') {
        // glöd bakom meteoriten, sedan själva stenen som snurrar
        ctx.fillStyle = 'rgba(240,140,48,0.35)';
        ctx.beginPath(); ctx.ellipse(h.x - h.dir * 7, h.y, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.save(); ctx.translate(Math.round(h.x), Math.round(h.y)); ctx.rotate(Math.round(h.rot * 4) / 4);
        rita('meteor', -8, -8);
        ctx.restore();
      }
    }

    // Fiender
    for (const f of fiender) {
      if (f.dod) continue;
      if (f.traffT > 0) ctx.globalAlpha = 0.5;
      if (f.nv.filter) ctx.filter = f.nv.filter;   // djupare fiender har annan färg
      if (f.typ === 'boss') {
        // glöd bakom väktaren, själva maskinen, och en stor livmätare ovanför
        const arg = f.liv < f.max / 2;
        ctx.globalAlpha = (f.traffT > 0 ? 0.5 : 0.25) + Math.sin(tid * 6) * 0.1;
        ctx.fillStyle = arg ? '#ff3050' : '#ff50c0';
        ctx.beginPath(); ctx.arc(f.x, f.y, 20, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = f.traffT > 0 ? 0.6 : 1;
        if (img.boss) ctx.drawImage(img.boss, Math.round(f.x - 16), Math.round(f.y - 16));
        else { ctx.fillStyle = '#5a5a78'; ctx.beginPath(); ctx.arc(f.x, f.y, 13, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
        if (f.vaken) livMatare(f.x - 18, f.y - 24, 36, f.liv / f.max, '#ff4a4a');
        continue;
      }
      if (f.typ === 'flad') {
        const ruta_ = f.lage === 'sover' ? 1 : Math.floor(f.t * 10) % 2;
        ritaRuta('bat', ruta_, f.x - 8, f.y - 8);
        // Röda glödande ögon så att fladdermusen syns bättre i mörkret (Dette, 17 december 2026)
        if (f.lage !== 'sover') {
          ctx.fillStyle = '#ff4060';
          ctx.fillRect(Math.round(f.x - 2), Math.round(f.y - 2), 1, 1);
          ctx.fillRect(Math.round(f.x + 1), Math.round(f.y - 2), 1, 1);
        }
      } else if (f.typ === 'dron') {
        ritaRuta('drone', Math.floor(f.t * 8) % 2, f.x - 8, f.y - 8);
      } else {
        // pipan pekar mot raketen
        ctx.strokeStyle = '#1a1423'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(f.x, f.y - 4); ctx.lineTo(f.x + Math.cos(f.vinkel) * 8, f.y - 4 + Math.sin(f.vinkel) * 8); ctx.stroke();
        ctx.strokeStyle = '#8a8fa0'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(f.x, f.y - 4); ctx.lineTo(f.x + Math.cos(f.vinkel) * 8, f.y - 4 + Math.sin(f.vinkel) * 8); ctx.stroke();
        rita('turret', f.x - 8, f.y - 12);
      }
      ctx.filter = 'none';
      ctx.globalAlpha = 1;
      if (f.liv < f.max) livMatare(f.x - 6, f.y - 12, 12, f.liv / f.max, '#ff4a4a');
    }

    // Skott
    for (const s of skott) {
      const st = s.storlek || 2, hx = Math.round(s.x - st / 2), hy = Math.round(s.y - st / 2);
      if (s.fran !== 'skepp') { ctx.globalAlpha = 0.4; ctx.fillStyle = s.farg; ctx.fillRect(hx - 1, hy - 1, st + 2, st + 2); ctx.globalAlpha = 1; }
      ctx.fillStyle = s.farg || '#fff3a0';
      ctx.fillRect(hx, hy, st, st);
    }

    // Livmätare på stenen som hackas
    if (laserMal && lage === 'spel') {
      const o = laserMal.klot, c = o ? null : ruta(laserMal.tx, laserMal.ty);
      if (o) { laserMal.cx = o.x; laserMal.cy = o.y; livMatare(o.x - 7, o.y - 16, 14, o.liv / o.max, '#58d070'); }
      else if (HACKBAR.has(c)) livMatare(laserMal.cx - 7, laserMal.cy - 13, 14, liv[laserMal.ty][laserMal.tx] / C.stenar[c].liv, '#58d070');
    }

    // Laserstråle
    if (laserMal && lage === 'spel') {
      ctx.strokeStyle = Math.random() < 0.5 ? '#ff5070' : '#ffd0e0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(skepp.x) + 0.5, Math.round(skepp.y) + 0.5);
      ctx.lineTo(laserMal.cx + slump(-2, 2), laserMal.cy + slump(-2, 2));
      ctx.stroke();
    }

    // Raketen (blinkar en stund efter en träff)
    if (!skepp.trasig && !(odadlig > 0 && Math.floor(odadlig * 12) % 2 === 0)) {
      ctx.save();
      ctx.translate(Math.round(skepp.x), Math.round(skepp.y));
      ctx.rotate(skepp.a);
      if (gasar && lage === 'spel') {
        ctx.save();
        ctx.translate(0, 5);
        ctx.scale(1, slump(0.7, 1.3));
        rita('flame', -8, 0);
        ctx.restore();
      }
      rita('ship', -8, -8);
      ctx.restore();
    }

    // Partiklar
    for (const p of partiklar) {
      ctx.fillStyle = p.farg;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
    }

    // Mörker (lampan lyser upp runt raketen)
    ritaMorker();
    ritaLysande();   // lysmaskar, kristallskimmer, fiendeskott, sporer och glöd syns även i mörkret

    // Flytande text
    ctx.font = '8px monospace';
    ctx.textAlign = 'center';
    for (const t of texter) {
      ctx.globalAlpha = Math.min(1, t.liv * 2);
      ctx.fillStyle = '#000';
      ctx.fillText(t.txt, Math.round(t.x) + 1, Math.round(t.y) + 1);
      ctx.fillStyle = t.farg;
      ctx.fillText(t.txt, Math.round(t.x), Math.round(t.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    ritaTaggVarningar();
    ritaSkylt();
    // röd blink i kanten när man krockar eller blir träffad
    if (rodBlink > 0) {
      const cw = canvas.width, ch = canvas.height, a = Math.min(1, rodBlink / 0.3);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      const g = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
      g.addColorStop(0, 'rgba(255,30,30,0)'); g.addColorStop(1, 'rgba(255,30,30,' + (0.45 * a).toFixed(2) + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, cw, ch);
      ctx.restore();
    }
  }

  function uppdateraHud() {
    $('kartKnapp').classList.toggle('dold', lage !== 'spel' || flykt);
    $('devInfo').classList.toggle('dold', !inst.dev || lage !== 'spel');
    if (lage !== 'spel') { $('bransleVarning').classList.add('dold'); return; }
    const b = bransle / C.bransleMax;
    const bEl = $('bransle');
    bEl.style.width = (b * 100) + '%';
    bEl.classList.toggle('lag', b < 0.25);
    $('skick').style.width = (antal() > 0 ? skick : 100) + '%';
    $('lastText').textContent = antal() + '/' + C.lastrum + ' · ' + Math.round(lastVarde() * skick / 100) + ' coins' + (krok ? ' + chest ?' : '');   // kistans värde är hemligt tills den lämnas
    $('djup').textContent = djup(skepp.y) + ' m';
    $('knappSlapp').classList.toggle('dold', !krok);
    // Lite bränsle kvar: blinka rött (snabbare när det nästan är slut)
    const andelKvar = bransle / C.bransleMax;
    $('bransleVarning').classList.toggle('dold', lage !== 'spel' || andelKvar > C.bransleVarning);
    $('bransleVarning').classList.toggle('kritisk', andelKvar < C.bransleVarning / 2);
    $('hudPengar').textContent = spar.pengar;
    // Developer mode: var raketen är (ruta i kartan, pixel och biom)
    if (inst.dev) $('devInfo').innerHTML = fpsText() + ' · ' + speltidText() + '<br>' + platsText(skepp.x, skepp.y) + '<br>px ' + Math.round(skepp.x) + ', ' + Math.round(skepp.y);
  }
  // "X 34  Y 120 · 87 m · Ice Caverns": rutan i kartan (kolumn och rad), djupet och biomet
  function platsText(x, y) {
    const tx = Math.floor(x / T), ty = Math.floor(y / T);
    const omr = flykt ? 'Escape course' : ty <= ytRad ? 'Surface' : (C.biomer[biomVid(tx, ty)]?.namn || '');
    return 'X ' + tx + '  Y ' + ty + ' · ' + djup(y) + ' m · ' + omr;
  }

  // ---- Inställningar: volym och developer mode ----
  function visaInst() {
    $('instMusik').value = Math.round(inst.musik * 100);
    $('instEffekter').value = Math.round(inst.effekter * 100);
    $('instDev').checked = !!inst.dev;
    $('instHelaKartan').checked = !!inst.helaKartan;
    $('devDel').classList.toggle('dold', !inst.devSyns);
    instText();
    $('installningar').classList.remove('dold');
  }
  // Hemligt (Dette): developer mode syns först när man tryckt 3 gånger snabbt i övre högra hörnet av SETTINGS.
  // Tre tryck till döljer den igen.
  if (inst.devSyns === undefined) inst.devSyns = !!inst.dev;   // den som redan hade developer mode på ser den direkt
  let hornTryck = [];
  $('devHorn').addEventListener('click', () => {
    const nu = Date.now();
    hornTryck = hornTryck.filter(t => nu - t < 1500).concat(nu);
    if (hornTryck.length < 3) return;
    hornTryck = [];
    inst.devSyns = !inst.devSyns;
    if (!inst.devSyns) { inst.dev = false; $('instDev').checked = false; instText(); visaTestKnappar(); }   // dold = avstängd
    sparaInst();
    $('devDel').classList.toggle('dold', !inst.devSyns);
    ljud.pip();
    toast(inst.devSyns ? 'Developer options unlocked' : 'Developer options hidden');
  });
  // Fuskknapparna syns bara när developer mode är på (och testKnappar i config.js inte är avstängt)
  function visaTestKnappar() {
    const syns = !!(C.testKnappar && inst.dev);
    $('testKnappar').classList.toggle('dold', !syns);
    $('testKnappar2').classList.toggle('dold', !syns);
  }
  function instText() {
    $('instMusikV').textContent = Math.round(inst.musik * 100) + '%';
    $('instEffekterV').textContent = Math.round(inst.effekter * 100) + '%';
    $('devInfo').classList.toggle('dold', !inst.dev || lage !== 'spel');
    $('helaKartanRad').classList.toggle('dold', !inst.dev);
  }
  $('instMusik').addEventListener('input', e => { inst.musik = e.target.value / 100; ljud.start(); ljud.volym(); instText(); sparaInst(); });
  $('instEffekter').addEventListener('input', e => { inst.effekter = e.target.value / 100; ljud.start(); ljud.volym(); ljud.pip(); instText(); sparaInst(); });
  $('instDev').addEventListener('change', e => { inst.dev = e.target.checked; instText(); sparaInst(); visaTestKnappar(); });
  // Developer mode (Dette): visa hela världskartan. Det man faktiskt utforskat sparas som vanligt.
  $('instHelaKartan').addEventListener('change', e => { inst.helaKartan = e.target.checked; sparaInst(); });
  $('instKnapp').addEventListener('click', visaInst);
  $('kartInst').addEventListener('click', visaInst);
  $('instTillbaka').addEventListener('click', () => {
    $('installningar').classList.add('dold'); visaKartDev();
    ritaKartBild($('startBild'));
    if (lage === 'karta') ritaKartBild($('kartBild'));
  });
  // Developer mode på pauskartan: raketens plats, och tryck på kartan för att se platsen där
  function visaKartDev(text) {
    $('kartDev').classList.toggle('dold', !inst.dev);
    if (inst.dev) $('kartDev').textContent = text || ('You: ' + platsText(skepp.x, skepp.y) + '  (tap the map to check a spot)');
  }
  $('kartRam').addEventListener('click', e => {
    if (!inst.dev) return;
    const r = $('kartRam').getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W * T, y = (e.clientY - r.top) / r.height * H * T;
    visaKartDev('Tapped: ' + platsText(x, y) + '  ·  You: X ' + Math.floor(skepp.x / T) + '  Y ' + Math.floor(skepp.y / T));
  });

  // ---------------------------------------------------------
  //  SKÄRMSTORLEK OCH HUVUDLOOP
  // ---------------------------------------------------------
  function storlek() {
    const kort = Math.min(innerWidth, innerHeight);
    const skala = Math.max(1, kort / (C.rutorKortsida * T));
    canvas.width = Math.ceil(innerWidth / skala);
    canvas.height = Math.ceil(innerHeight / skala);
    if (W) uppdateraKamera(0, true);
  }
  addEventListener('resize', storlek);

  let forra = performance.now();
  let tid = 0;
  // FPS-mätare (syns i Developer mode): bildrutor per sekund och hur många millisekunder ritningen tar
  const fps = { start: performance.now(), n: 0, ms: 0, varde: 0, ritMs: 0 };
  function matFps(nu, ritMs) {
    fps.n++; fps.ms += ritMs;
    if (nu - fps.start >= 500) {
      fps.varde = Math.round(fps.n * 1000 / (nu - fps.start));
      fps.ritMs = fps.ms / fps.n;
      fps.start = nu; fps.n = 0; fps.ms = 0;
    }
  }
  function fpsText() {
    const farg = fps.varde < 30 ? '#ff5050' : fps.varde < 50 ? '#f8d848' : '#58f070';
    return `<span style="color:${farg}">${fps.varde} FPS</span> · draw ${fps.ritMs.toFixed(1)} ms`;
  }
  // Speltimer (Dette, december 2026): total aktiv speltid, bara när man flyger (inte menyer, karta eller paus).
  // Syns i developer mode och sparas i spar.speltid (sekunder), ungefär var 10:e sekund.
  let speltidSparad = 0;
  function rakneSpeltid(dt) {
    if (lage !== 'spel' || document.hidden) return;
    spar.speltid = (spar.speltid || 0) + dt;
    if ((speltidSparad += dt) >= 10) { speltidSparad = 0; spara(); }
  }
  function speltidText() {
    const s = Math.floor(spar.speltid || 0);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sek = s % 60;
    return `played ${h}:${String(m).padStart(2, '0')}:${String(sek).padStart(2, '0')} · ads ${spar.reklamer || 0}`;
  }
  function loop(nu) {
    const dt = Math.min(0.05, (nu - forra) / 1000);
    forra = nu;
    tid += dt;
    rakneSpeltid(dt);
    if (rodBlink > 0) rodBlink -= dt;
    // Mörkret tonar mjukt in/ut efter biomet raketen är i
    const mal = morkerVid(skepp.x, skepp.y);
    morkNu += (mal - morkNu) * Math.min(1, dt * 1.5);
    // Svart runt lampan så fort man är nere i grottan (ljust ute på ytan)
    const d = Math.floor(skepp.y / T) - ytRad;
    const helMal = d < 0 ? 0 : Math.min(1, d / 4 + 0.25);
    morkHel += (helMal - morkHel) * Math.min(1, dt * 2);
    // Pausat med kartan uppe: inget rör sig
    if (lage !== 'karta') {
      uppdatera(dt);
      if (lage !== 'laddar') uppdateraVarelser(dt);
      uppdateraEffekter(dt);
    }
    uppdateraKamera(dt, false);
    const ritStart = performance.now();
    rendera();
    matFps(nu, performance.now() - ritStart);
    uppdateraHud();
    ljud.motor(lage === 'spel' && gasar);
    // musiken följer biomet raketen är i (och går fortare när bränslet håller på att ta slut)
    const musikBiom = flykt ? 4 : (lage === 'spel' || lage === 'karta') && Math.floor(skepp.y / T) > ytRad ? biomVid(Math.floor(skepp.x / T), Math.floor(skepp.y / T)) : 0;
    ljud.musik(musikBiom, lage === 'spel' && bransle / C.bransleMax < C.bransleVarning);
    requestAnimationFrame(loop);
  }

  $('startKnapp').addEventListener('click', () => { flykt = false; startRunda(); });
  $('igenKnapp').addEventListener('click', () => { flykt = false; startRunda(); });  $('menyKnapp').addEventListener('click', visaMeny);
  $('tradKnapp').addEventListener('click', () => visaTrad('meny'));
  $('tradKnapp2').addEventListener('click', () => visaTrad('slut'));
  $('tradTillbakaUppe').addEventListener('click', stangTrad);
  $('dtradKnapp').addEventListener('click', () => visaDtrad('meny'));
  $('dtradKnapp2').addEventListener('click', () => visaDtrad('slut'));
  $('dtradTillbakaUppe').addEventListener('click', stangDtrad);
  $('nollstallKnapp').addEventListener('click', () => {
    if (!confirm('Start over from scratch? All coins, diamonds, upgrades, quests and drop zones will be lost.')) return;
    spar.diamanter = 0; spar.dNivaer = {}; spar.uppdrag = nyUppdragSpar();
    spar.pengar = 0; spar.nivaer = {}; spar.zoner = []; delete spar.energi; delete spar.sett; delete spar.raket; delete spar.flyktKlar; delete spar.hal; sett = null; spara();
    tillampaUppgraderingar(); valdStart = -1; delete spar.start; visaTrad();
  });

  // TESTKNAPPAR: syns bara i developer mode (stängs av helt med testKnappar: false i config.js)
  visaTestKnappar();
  $('fuskKnapp').addEventListener('click', () => { spar.pengar += 1000; spara(); visaTrad(); });
  $('fuskEnergi').addEventListener('click', () => { spar.energi = C.energiMax; spara(); visaEnergi(); toast('Energy refilled'); });
  $('fuskDiamant').addEventListener('click', () => { spar.diamanter += 10; spara(); visaDtrad(); });
  $('aterstallSkills').addEventListener('click', () => {
    // Börja om från början (Dette): alla uppgraderingar, mynt, diamanter och uppdrag försvinner.
    // Drop zones, kartan och hålen i spärrarna finns kvar (de nollställs med "Reset all progress").
    delete spar.raket; delete spar.flyktKlar;
    spar.pengar = 0; spar.nivaer = {}; spar.speltid = 0; spar.reklamer = 0; spar.kistorTagna = [];   // speltimern och reklamräknaren börjar om också
    spar.diamanter = 0; spar.dNivaer = {}; spar.uppdrag = nyUppdragSpar();
    spara();
    tillampaUppgraderingar(); fyllUppdrag(false); visaTrad();
    toast('Skills, coins, diamonds and quests reset');
  });

  // Testläge: lägg till ?debug i adressen för att kunna flytta raketen från konsolen
  if (new URLSearchParams(location.search).has('debug')) {
    window.LD = { skepp, ruta, get W() { return W; }, get H() { return H; }, get ytRad() { return ytRad; }, get bas() { return bas; }, get zoner() { return zoner; }, get mork() { return morkNu; }, get fiender() { return fiender; }, get klot() { return klot; }, get ankare() { return kristallAnkare; }, get skrap() { return skrap; }, get lage() { return lage; }, get faror() { return faror; },
      klotPlatser() { const m = klotMinAvstand(), ut = []; for (let y = ytRad + 2; y < H; y++) for (let x = 0; x < W; x++) if (klotPlats(x, y, m)) ut.push([x, y]); return ut; }, get faror() { return faror; }, fyll() { bransle = C.bransleMax; }, tom() { bransle = 0; }, get bransle() { return bransle; }, get fps() { return fps; },
      pengar(n) { spar.pengar += n; spara(); },
      nollstall() { spar.nivaer = {}; spara(); tillampaUppgraderingar(); },
      kista(bi = 1) { nyKista(skepp.x + 20, skepp.y - 10, bi); },
      get krok() { return krok; }, get kistor() { return kistor; }, get korgar() { return korgar; }, get spar() { return spar; }, sned: snedInfo, kontakt, snedForm, get sett() { return sett; }, get lage() { return lage; },
      hopp(tx, ty) { skepp.x = tx * T + 8; skepp.y = ty * T + 8; skepp.vx = skepp.vy = 0; kamera.x = skepp.x - canvas.width / 2; kamera.y = skepp.y - canvas.height / 2; } };
  }

  storlek();
  laddaBilder().then(() => {
    visaMeny();
    requestAnimationFrame(loop);
  });
})();
