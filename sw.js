// Service Worker: cacheia o "esqueleto" do app (HTML/CSS/JS/ícones) pra
// abrir instantaneamente e funcionar offline, e guarda em cache separado
// as respostas da PokeAPI/sprites/cries conforme vão sendo usadas — assim
// Pokémon já vistos continuam acessíveis sem internet.
//
// Bump a versão do cache (vX) sempre que a lista de arquivos do app mudar,
// pra forçar os clientes antigos a buscar tudo de novo.
const SHELL_CACHE = 'pokedex-shell-v11';
const DATA_CACHE = 'pokedex-data-v1';

const SHELL_FILES = [
    './',
    './index.html',
    './manifest.json',
    './css/styles.css',
    './css/theme.css',
    './css/screens.css',
    './css/details.css',
    './css/battle.css',
    './css/quiz.css',
    './css/achievements.css',
    './css/hall-of-fame.css',
    './css/collection.css',
    './css/compare.css',
    './css/play.css',
    './css/capture.css',
    './css/daily.css',
    './js/utils.js',
    './js/icons.js',
    './js/i18n.js',
    './js/pager.js',
    './js/type-colors.js',
    './js/pokemon-filters.js',
    './js/achievements.js',
    './js/theme.js',
    './js/script.js',
    './js/pokemon-details.js',
    './js/battle.js',
    './js/teams.js',
    './js/play.js',
    './js/team-analysis.js',
    './js/campaign.js',
    './js/capture.js',
    './js/duel.js',
    './js/hall-of-fame.js',
    './js/quiz.js',
    './js/collection.js',
    './js/compare.js',
    './js/daily.js',
    './js/navigation.js',
    './js/pwa-register.js',
    './favicons/favicon-16x16.png',
    './images/icons/icon-192.png',
    './images/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => cache.addAll(SHELL_FILES))
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys
                    .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
                    .map((key) => caches.delete(key)),
            ))
            .then(() => self.clients.claim()),
    );
});

const isSameOrigin = (url) => url.origin === self.location.origin;

// App shell: cache primeiro (rápido e funciona offline), atualiza em
// segundo plano quando a rede está disponível.
const handleShellRequest = async (event) => {
    const { request } = event;
    const cached = await caches.match(request);
    const networkFetch = fetch(request).then((response) => {
        if (response && response.status === 200) {
            // a cópia tem que sair antes de a página começar a ler a resposta
            const copy = response.clone();
            event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy)));
        }
        return response;
    });

    if (cached) {
        event.waitUntil(networkFetch.catch(() => {}));
        return cached;
    }
    return networkFetch;
};

const storeData = (request, response) => caches.open(DATA_CACHE)
    .then((cache) => cache.put(request, response));

const matchData = (request) => caches.match(request, { cacheName: DATA_CACHE, ignoreVary: true });

// Imagens e sons de outro site chegam sem CORS e a resposta vem "opaca": não dá
// pra saber se deu certo nem vale a pena guardar. Por isso a cópia é pedida com
// CORS, que os sprites e gritos da PokeAPI aceitam.
const corsCopy = (url, options) => fetch(url, { mode: 'cors', credentials: 'omit', ...options });

// O som costuma ser pedido em pedaços (206), que não dá pra guardar. Busca o
// arquivo inteiro à parte, uma vez, sem passar pelo cache do navegador (que
// já tem só os pedaços e às vezes não completa o resto).
const keepWholeFile = async (request) => {
    if (await matchData(request)) return;
    const response = await corsCopy(request.url, { cache: 'no-store' });
    if (response.status === 200) await storeData(request, response);
};

// Dados externos (PokeAPI, sprites, cries): tenta a rede primeiro (dado
// sempre fresco), cai pro cache se estiver offline ou a API falhar.
const handleDataRequest = async (event) => {
    const { request } = event;
    const isImage = request.destination === 'image' && request.mode === 'no-cors';
    try {
        // sem CORS no outro lado, a imagem ainda carrega do jeito normal
        const response = isImage
            ? await corsCopy(request.url).catch(() => fetch(request))
            : await fetch(request);
        if (response.status === 200) {
            event.waitUntil(storeData(request, response.clone()));
        } else if (request.destination === 'audio' || request.destination === 'video') {
            event.waitUntil(keepWholeFile(request).catch(() => {}));
        }
        return response;
    } catch (error) {
        const cached = await matchData(request);
        if (cached) return cached;
        throw error;
    }
};

self.addEventListener('fetch', (event) => {
    const { request } = event;
    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    if (isSameOrigin(url)) {
        event.respondWith(handleShellRequest(event));
    } else {
        event.respondWith(handleDataRequest(event));
    }
});
