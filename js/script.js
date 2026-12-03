const pokemonType0 = document.querySelector('.pokemon_type0');
const pokemonType1 = document.querySelector('.pokemon_type1');
const pokemonName = document.querySelector('.pokemon_name');
const pokemonNumber = document.querySelector('.pokemon_number');
const pokemonImage = document.querySelector('.pokemon_image');
const pokemonHp = document.querySelector('.hp');
const pokemonAtk = document.querySelector('.atk');
const pokemonDef = document.querySelector('.def');
const pokemonSatk = document.querySelector('.satk');
const pokemonSdef = document.querySelector('.sdef');
const pokemonSpd = document.querySelector('.spd');

const form = document.querySelector('.form');
const input = document.querySelector('.input_search');
const buttonPrev = document.querySelector('.btn-prev');
const buttonNext = document.querySelector('.btn-next');
const buttonShiny = document.querySelector('.btn-shiny');
const buttonSound = document.querySelector('.btn-sound');
const soundVolume = document.querySelector('.sound-volume');
const pokedexScreen = document.getElementById('pokedexScreen');
const pokemonStage = document.querySelector('.pokemon-stage');
const buttonCompare = document.getElementById('btnCompare');

const MAX_POKEMON = 1025;

let searchPokemon = 1;
// Increments on every render call so a slow, stale response can be
// detected and discarded when a newer request has already started.
let requestId = 0;

// Guarda o último Pokémon carregado pra permitir alternar pro sprite shiny
// sem precisar buscar tudo de novo.
let currentPokemonData = null;
let isShiny = false;

let soundEnabled = readJSON('pokedexSound', true);
const renderSoundButton = () => {
    buttonSound.innerHTML = getIcon(soundEnabled ? 'soundOn' : 'soundOff');
    buttonSound.setAttribute('aria-pressed', String(soundEnabled));
};
renderSoundButton();

let cryVolume = readJSON('pokedexVolume', 50);
soundVolume.value = cryVolume;
soundVolume.disabled = !soundEnabled;

// Conquistas de exploração: lembra quais Pokémon já foram vistos.
const VIEWED_KEY = 'pokedexViewedIds';
let viewedIds = readJSON(VIEWED_KEY, []);
if (!Array.isArray(viewedIds)) viewedIds = [];

const trackViewed = (id) => {
    if (!viewedIds.includes(id)) {
        viewedIds.push(id);
        writeJSON(VIEWED_KEY, viewedIds);
    }
    unlockAchievement('first_view');
    if (viewedIds.length >= 10) unlockAchievement('explorer_10');
    if (viewedIds.length >= 50) unlockAchievement('explorer_50');
};

// Easter egg: ~1 em 100 vezes, o Pokémon já aparece shiny por sorte.
const SHINY_EASTER_EGG_CHANCE = 1 / 100;

const setShinyState = (shiny) => {
    isShiny = shiny;
    pokemonImage.src = getSpriteUrl(currentPokemonData, shiny);
    pokemonImage.classList.toggle('shiny-glow', shiny);
    buttonShiny.setAttribute('aria-pressed', String(shiny));
};

// O número vai no texto do visor e também em --value, que desenha a barra.
const statElements = [pokemonHp, pokemonAtk, pokemonDef, pokemonSatk, pokemonSdef, pokemonSpd];

const setStat = (el, value) => {
    el.textContent = value;
    el.closest('.stat').style.setProperty('--value', value || 0);
};

// Mensagens (carregando, não encontrado) guardam a chave pra acompanhar a
// troca de idioma; nomes de Pokémon não têm chave.
const showName = (text, messageKey) => {
    pokemonName.textContent = messageKey ? t(messageKey) : text;
    pokemonName.classList.toggle('is-message', !!messageKey);
    pokemonName.dataset.messageKey = messageKey || '';
};

document.addEventListener('pokedex:langChange', () => {
    const key = pokemonName.dataset.messageKey;
    if (key) showName('', key);
});

const applyTypeBadge = (el, type) => {
    el.innerHTML = getTypeEnergySVG(type);
    el.style.background = getTypeGradient(type);
    el.setAttribute('role', 'img');
    labelTypeBadge(el, type);
};

const getSpriteUrl = (data, shiny) => {
    const animated = data.sprites.versions['generation-v']['black-white'].animated;
    if (shiny) {
        return animated.front_shiny || data.sprites.front_shiny || data.sprites.front_default;
    }
    return animated.front_default || data.sprites.front_default;
};

const playCry = (data) => {
    if (!soundEnabled) return;
    const cryUrl = data.cries && data.cries.latest;
    if (!cryUrl) return;
    try {
        const audio = new Audio(cryUrl);
        audio.volume = cryVolume / 100;
        audio.play().catch(() => {});
    } catch (error) {
        // ignora falha de reprodução (política de autoplay, formato não suportado, etc.)
    }
};

const fetchPokemon = async (pokemon) => {
    const APIResponse = await fetch(`https://pokeapi.co/api/v2/pokemon/${pokemon}`);
    if (APIResponse.status == 200) {
        const data = await APIResponse.json();
        return data;
    }
}

const renderPokemon = async (pokemon) => {
    const currentRequest = ++requestId;
    showName('', 'pokedex.loadingName');
    pokemonNumber.textContent = '';
    pokedexScreen.classList.add('loading');
    pokemonStage.classList.remove('not-found');

    let data;
    try {
        data = await fetchPokemon(pokemon);
    } catch (error) {
        data = null;
    }

    // A newer request started while this one was in flight — ignore this result.
    if (currentRequest !== requestId) return;
    pokedexScreen.classList.remove('loading');

    if (data) {
        currentPokemonData = data;

        applyTypeBadge(pokemonType0, data.types[0].type.name);
        if (data.types[1]) {
            applyTypeBadge(pokemonType1, data.types[1].type.name);
            pokemonType1.style.display = '';
        } else {
            pokemonType1.innerHTML = '';
            pokemonType1.style.display = 'none';
        }
        pokemonStage.style.setProperty('--type', getTypeColor(data.types[0].type.name));
        pokemonType0.style.display = '';
        showName(data.name);
        pokemonNumber.textContent = `#${String(data.id).padStart(3, '0')}`;

        const foundShinyByLuck = Math.random() < SHINY_EASTER_EGG_CHANCE;
        setShinyState(foundShinyByLuck);
        pokemonImage.alt = data.name;
        statElements.forEach((el, index) => setStat(el, data.stats[index].base_stat));
        buttonCompare.disabled = false;
        input.value = '';
        searchPokemon = data.id
        playCry(data);
        // só conta como visto o que aparece com a Pokédex aberta
        if (pokedexScreen.classList.contains('active')) trackViewed(data.id);
        if (foundShinyByLuck) unlockAchievement('shiny_luck');
        if (typeof renderPokemonDetails === 'function') renderPokemonDetails(data);
        if (typeof syncPokedexUrl === 'function') syncPokedexUrl();
    } else {
        currentPokemonData = null;
        pokemonImage.src = '';
        pokemonImage.alt = '';
        pokemonImage.classList.remove('shiny-glow');
        buttonShiny.setAttribute('aria-pressed', 'false');
        pokemonType0.style.display = 'none';
        pokemonType1.style.display = 'none';
        pokemonStage.style.removeProperty('--type');
        pokemonStage.classList.add('not-found');
        statElements.forEach((el) => setStat(el, ''));
        buttonCompare.disabled = true;
        showName('', 'pokedex.notFound');
        if (typeof clearPokemonDetails === 'function') clearPokemonDetails();
    }
}

form.addEventListener('submit', (event) => {
    event.preventDefault();
    renderPokemon(input.value.trim().toLowerCase());
})

buttonPrev.addEventListener('click', () => {
    if (searchPokemon > 1) {
        searchPokemon -= 1
        renderPokemon(searchPokemon)
    }
})

buttonNext.addEventListener('click', () => {
    if (searchPokemon < MAX_POKEMON) {
        searchPokemon += 1
        renderPokemon(searchPokemon)
    }
})

buttonShiny.addEventListener('click', () => {
    if (!currentPokemonData) return;
    setShinyState(!isShiny);
    unlockAchievement('shiny_hunter');
})

buttonSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    renderSoundButton();
    soundVolume.disabled = !soundEnabled;
    writeJSON('pokedexSound', soundEnabled);
})

soundVolume.addEventListener('input', () => {
    cryVolume = Number(soundVolume.value);
    writeJSON('pokedexVolume', cryVolume);
})


renderPokemon(pokemonFromHash() || searchPokemon);
