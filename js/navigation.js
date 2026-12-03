// Controla a troca entre as telas: Menu, Pokédex, Batalha, Quiz,
// Conquistas e Hall da Fama.

const screens = {
    menu: document.getElementById('menuScreen'),
    pokedex: document.getElementById('pokedexScreen'),
    battle: document.getElementById('battleScreen'),
    quiz: document.getElementById('quizScreen'),
    achievements: document.getElementById('achievementsScreen'),
    hallOfFame: document.getElementById('hallOfFameScreen'),
    collection: document.getElementById('collectionScreen'),
    compare: document.getElementById('compareScreen'),
    daily: document.getElementById('dailyScreen'),
};

// Cada tela tem um endereço no hash, pra o "voltar" do navegador/celular
// funcionar e os links abrirem direto. A Pokédex ainda leva o número do
// Pokémon: #pokedex/25.
const SCREEN_HASHES = {
    menu: '',
    pokedex: 'pokedex',
    battle: 'batalha',
    quiz: 'quiz',
    achievements: 'conquistas',
    hallOfFame: 'hall',
    collection: 'colecao',
    compare: 'comparar',
    daily: 'dia',
};

let activeScreen = 'menu';

const parseRoute = () => {
    const [path, ...params] = location.hash.slice(1).split('/');
    const name = Object.keys(SCREEN_HASHES).find((key) => SCREEN_HASHES[key] === path) || 'menu';
    return { name, params };
};

const buildUrl = (hash) => (hash ? `#${hash}` : location.pathname + location.search);

// Troca o Pokémon do endereço sem criar entrada nova no histórico.
const syncPokedexUrl = () => {
    if (activeScreen !== 'pokedex' || !currentPokemonData) return;
    history.replaceState(null, '', buildUrl(`${SCREEN_HASHES.pokedex}/${currentPokemonData.id}`));
};

// O que cada tela precisa fazer ao ser aberta.
const onEnterScreen = {
    menu: () => showMenuSprite(),
    pokedex: ([param]) => {
        const wanted = pokemonFromHash();
        const current = currentPokemonData;
        if (param && wanted && (!current || (wanted !== String(current.id) && wanted !== current.name))) {
            renderPokemon(wanted);
        } else if (current) {
            // já estava carregado em segundo plano: agora foi visto
            trackViewed(current.id);
            syncPokedexUrl();
        }
    },
    collection: () => renderCollectionScreen(),
    compare: (params) => enterCompare(params),
    daily: () => enterDaily(),
    battle: () => restoreSavedTeams(),
    quiz: () => {
        if (quizMode === 'timed') {
            showTimedIntro();
        } else {
            loadQuizRound();
        }
    },
    achievements: () => renderAchievementsScreen(),
    hallOfFame: () => renderHallOfFameScreen(),
};

const showScreen = (name, params = []) => {
    const changed = name !== activeScreen;
    activeScreen = name;
    Object.entries(screens).forEach(([key, el]) => {
        el.classList.toggle('active', key === name);
    });
    if (changed) window.scrollTo(0, 0);
    // Sai da tela do Quiz com um contrarrelógio rodando em segundo plano:
    // pausa o timer em vez de deixar ele terminando escondido.
    if (name !== 'quiz' && typeof stopTimedCountdown === 'function') stopTimedCountdown();
    if (onEnterScreen[name]) onEnterScreen[name](params);
};

const applyRoute = () => {
    const { name, params } = parseRoute();
    showScreen(name, params);
};

// Abre um endereço criando entrada no histórico.
const openRoute = (hash) => {
    history.pushState(null, '', buildUrl(hash));
    applyRoute();
};

const navigate = (name) => openRoute(SCREEN_HASHES[name]);

document.getElementById('goPokedex').addEventListener('click', () => navigate('pokedex'));
document.getElementById('goBattle').addEventListener('click', () => navigate('battle'));
document.getElementById('goAchievements').addEventListener('click', () => navigate('achievements'));
document.getElementById('goHallOfFame').addEventListener('click', () => navigate('hallOfFame'));
document.getElementById('btnCompare').addEventListener('click', () => {
    if (currentPokemonData) openRoute(`${SCREEN_HASHES.compare}/${currentPokemonData.id}`);
});
document.getElementById('goDaily').addEventListener('click', () => navigate('daily'));
document.getElementById('goCollection').addEventListener('click', () => navigate('collection'));
document.getElementById('goQuiz').addEventListener('click', () => navigate('quiz'));

document.querySelectorAll('[data-back]').forEach((button) => {
    button.addEventListener('click', () => navigate('menu'));
});

window.addEventListener('popstate', applyRoute);

// Mascote da tela do menu: um sprite animado sorteado a cada visita.
const menuSprite = document.getElementById('menuSprite');
const showMenuSprite = () => {
    const id = 1 + Math.floor(Math.random() * 649); // só há GIFs até a 5ª geração
    menuSprite.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/${id}.gif`;
};
menuSprite.addEventListener('error', () => menuSprite.removeAttribute('src'));

applyRoute();
