// =============================================================
//  SERVICE WORKER: gör att spelet går att spela utan internet.
//  Första gången spelet öppnas sparas alla filer i telefonen.
//  Med nät hämtas alltid den nyaste versionen (och sparas),
//  utan nät används den sparade kopian.
//  Lägger du till en ny bild eller fil: skriv in den i FILER nedan.
// =============================================================
const VERSION = '2026-12-17 14:11';   // skrivs av publicera.ps1, så att telefonen märker att det finns en ny version
const CACHE = 'lastdrop';
const FILER = [
  './', 'index.html', 'manifest.json', 'version.js', 'config.js', 'karta.js', 'flykt.js', 'spel.js',
  ...['bat', 'bin', 'block', 'boss', 'cave_bg', 'cave_bg_is', 'cave_bg_lava', 'cave_bg_morker', 'chest',
    'crystal_blue', 'crystal_green', 'crystal_purple', 'drone', 'flame', 'gravel', 'lava', 'meteor',
    'ore_blue', 'ore_green', 'ore_purple', 'orb_blue', 'orb_green', 'orb_purple', 'junk','pad_base', 'pad_drop', 'rock_core', 'rock_deep', 'rock_hard',
    'rock_soft', 'rock_super', 'rock_ultra', 'ship', 'stalactite', 'turret', 'wall', 'wall_inner',
    'wall_inner_is', 'wall_inner_lava', 'wall_inner_morker', 'wall_slopes', 'wall_slopes_is',
    'wall_slopes_lava', 'wall_slopes_morker', 'wall_tiles', 'wall_tiles_is', 'wall_tiles_lava',
    'wall_tiles_morker', 'icon_192', 'icon_512'].map(n => 'assets/' + n + '.png'),
];

self.addEventListener('install', e => {
  // en fil som saknas får inte stoppa resten
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILER.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const egen = new URL(e.request.url).origin === location.origin;
  // Egna filer: fråga alltid servern om det finns en nyare version (GitHub och telefonen sparar annars
  // filerna i 10 minuter, så uppdateringar kom inte fram, Dette december 2026)
  e.respondWith(
    (egen ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request))
      .then(svar => {
        if (svar.ok && egen) {
          const kopia = svar.clone();
          caches.open(CACHE).then(c => c.put(e.request, kopia));
        }
        return svar;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
