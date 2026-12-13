// Painel de detalhes extras da tela da Pokédex: favoritos, descrição
// (Pokédex entry), fraquezas/resistências de tipo e cadeia evolutiva.
// script.js chama renderPokemonDetails(data) sempre que um Pokémon carrega
// com sucesso (e clearPokemonDetails() quando dá "not found").

const FAVORITES_KEY = 'pokedexFavorites';
let favorites = readJSON(FAVORITES_KEY, []); // [{ id, name, sprite }]

const btnFavorite = document.getElementById('btnFavorite');
const pokemonDescriptionEl = document.getElementById('pokemonDescription');
const extraTabs = document.querySelectorAll('.extra-tab');
const extraPanels = {
    status: document.getElementById('extraPanelStatus'),
    about: document.getElementById('extraPanelAbout'),
    weaknesses: document.getElementById('extraPanelWeaknesses'),
    evolution: document.getElementById('extraPanelEvolution'),
    favorites: document.getElementById('extraPanelFavorites'),
};

const RAW_SPRITE_BASE = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

const isFavorite = (id) => favorites.some((fav) => fav.id === id);

const setFavoriteButtonState = (data) => {
    if (!btnFavorite) return;
    const fav = !!data && isFavorite(data.id);
    btnFavorite.setAttribute('aria-pressed', String(fav));
    const key = fav ? 'pokedex.favoriteRemove' : 'pokedex.favoriteAdd';
    // atualiza a chave também, pra applyI18n não voltar o título errado
    btnFavorite.dataset.i18nTitle = key;
    btnFavorite.title = t(key);
    btnFavorite.setAttribute('aria-label', t(key));
    btnFavorite.disabled = !data;
};

// a mesma grade entre um desenho e outro: assim a paginação lembra a página
let favoritesPager = null;

const renderFavoritesPanel = () => {
    const panel = extraPanels.favorites;
    if (!panel) return;
    if (favorites.length === 0) {
        favoritesPager?.destroy();
        favoritesPager = null;
        panel.innerHTML = `<p class="empty-note">${t('pokedex.favoritesEmpty')}</p>`;
        return;
    }
    if (!favoritesPager) {
        panel.innerHTML = '<div class="favorites-grid"></div>';
        favoritesPager = createPager(panel.firstElementChild);
    }
    panel.querySelector('.favorites-grid').innerHTML = favorites.map((fav) => `
        <button type="button" class="favorite-item" data-id="${fav.id}" title="${capitalize(fav.name)}">
            <img src="${fav.sprite || ''}" alt="${fav.name}">
            <span>#${fav.id} ${capitalize(fav.name)}</span>
        </button>
    `).join('');
    panel.querySelectorAll('.favorite-item').forEach((btn) => {
        btn.addEventListener('click', () => renderPokemon(Number(btn.dataset.id)));
    });
};

// Favoritos salvos antes guardavam o nome da forma ("deoxys-normal").
const shortenSavedNames = async () => {
    if (!favorites.some((fav) => fav.name.includes('-'))) return;
    const renamed = await withSpeciesNames(favorites);
    // aplica por número: a lista pode ter mudado enquanto os nomes chegavam
    const names = new Map(renamed.map((fav) => [fav.id, fav.name]));
    favorites = favorites.map((fav) => ({ ...fav, name: names.get(fav.id) || fav.name }));
    writeJSON(FAVORITES_KEY, favorites);
    renderFavoritesPanel();
};

const toggleFavorite = (data) => {
    if (!data) return;
    if (isFavorite(data.id)) {
        favorites = favorites.filter((fav) => fav.id !== data.id);
    } else {
        favorites.push({ id: data.id, name: data.name, sprite: data.sprites.front_default });
        unlockAchievement('favorite_first');
        if (favorites.length >= 10) unlockAchievement('favorite_10');
    }
    writeJSON(FAVORITES_KEY, favorites);
    setFavoriteButtonState(data);
    renderFavoritesPanel();
};

if (btnFavorite) {
    btnFavorite.addEventListener('click', () => {
        if (currentPokemonData) toggleFavorite(currentPokemonData);
    });
}

// --- Abas ---

const activateTab = (tabName) => {
    extraTabs.forEach((tab) => tab.classList.toggle('active', tab.dataset.tab === tabName));
    Object.entries(extraPanels).forEach(([name, panel]) => {
        if (panel) panel.classList.toggle('active', name === tabName);
    });
};

extraTabs.forEach((tab) => {
    tab.addEventListener('click', () => activateTab(tab.dataset.tab));
});

// Em tela estreita os atributos moram na aba Status; na larga, ficam fixos.
const statsList = document.querySelector('.stats');
const wideScreen = window.matchMedia('(min-width: 900px)');
const placeStats = () => {
    if (wideScreen.matches) {
        document.getElementById('pokedexExtra').before(statsList);
        if (extraPanels.status.classList.contains('active')) activateTab('about');
    } else {
        extraPanels.status.append(statsList);
    }
};
wideScreen.addEventListener('change', placeStats);
placeStats();

// --- Descrição (Pokédex entry) ---
// A PokeAPI não tem flavor text em pt-BR (só nome de golpes/espécies em
// alguns idiomas europeus/asiáticos), então a descrição sempre aparece em
// inglês — só o texto ao redor dela (título da aba, "carregando" etc.)
// acompanha o idioma escolhido.

const renderDescription = (species) => {
    if (!pokemonDescriptionEl) return;
    const entry = species && species.flavor_text_entries.find((e) => e.language.name === 'en');
    const genus = species && species.genera.find((g) => g.language.name === 'en');
    if (!entry) {
        pokemonDescriptionEl.textContent = t('pokedex.noDescription');
        return;
    }
    const cleanText = entry.flavor_text.replace(/[\n\f\r]+/g, ' ');
    pokemonDescriptionEl.innerHTML = `${genus ? `<strong>${genus.genus}</strong><br>` : ''}${cleanText}`;
};

// --- Fraquezas / resistências ---
// Pra cada tipo do Pokémon, o próprio endpoint /type já traz quem causa
// x2 (double_damage_from), x0.5 (half_damage_from) e x0 (no_damage_from)
// nele — daí só precisamos buscar 1 ou 2 tipos (não os 18) e multiplicar.

const typeDamageRelationsCache = {};
const getTypeDamageRelations = async (type) => {
    if (!typeDamageRelationsCache[type]) {
        const data = await fetchJSON(`https://pokeapi.co/api/v2/type/${type}`);
        // só grava o que deu certo: uma falha atrasada não apaga um sucesso
        if (data) typeDamageRelationsCache[type] = data.damage_relations;
    }
    return typeDamageRelationsCache[type] || null;
};

const renderWeaknesses = async (types, requestId) => {
    const panel = extraPanels.weaknesses;
    if (!panel) return;
    panel.innerHTML = `<p class="empty-note">${t('common.loading')}</p>`;

    const multipliers = {};
    Object.keys(TYPE_COLORS).forEach((type) => { multipliers[type] = 1; });

    const relationsList = await Promise.all(types.map(getTypeDamageRelations));
    if (requestId !== detailsRequestId) return; // um Pokémon mais novo já foi carregado

    // com um tipo faltando a tabela sairia errada
    if (relationsList.some((relations) => !relations)) {
        panel.innerHTML = `
            <p class="empty-note">${t('pokedex.weaknessError')}</p>
            <button type="button" class="key key-small" id="weaknessRetry">${t('collection.retry')}</button>`;
        panel.querySelector('#weaknessRetry').addEventListener('click', () => renderWeaknesses(types, requestId));
        return;
    }

    relationsList.forEach((relations) => {
        relations.double_damage_from.forEach((rel) => { multipliers[rel.name] *= 2; });
        relations.half_damage_from.forEach((rel) => { multipliers[rel.name] *= 0.5; });
        relations.no_damage_from.forEach((rel) => { multipliers[rel.name] *= 0; });
    });

    const group = (predicate) => Object.entries(multipliers)
        .filter(([, mult]) => predicate(mult))
        .map(([type]) => type)
        .sort((a, b) => getTypeName(a).localeCompare(getTypeName(b)));

    // o nome vem escrito ao lado, então o símbolo é só decoração
    const renderChip = (type) => `
        <span class="weakness-item">
            <span class="weakness-chip" style="background:${getTypeGradient(type)}" aria-hidden="true">${getTypeEnergySVG(type)}</span>
            ${getTypeName(type)}
        </span>`;

    if (requestId !== detailsRequestId) return; // um Pokémon mais novo já foi carregado

    const weak = group((mult) => mult >= 2);
    const resist = group((mult) => mult > 0 && mult < 1);
    const immune = group((mult) => mult === 0);

    if (weak.length === 0 && resist.length === 0 && immune.length === 0) {
        panel.innerHTML = `<p class="empty-note">${t('pokedex.noWeaknesses')}</p>`;
        return;
    }

    const section = (labelKey, list) => (list.length === 0 ? '' : `
        <div class="weakness-group">
            <p class="weakness-label">${t(labelKey)}</p>
            <div class="weakness-row">${list.map(renderChip).join('')}</div>
        </div>`);

    panel.innerHTML = section('pokedex.weak', weak) + section('pokedex.resist', resist) + section('pokedex.immune', immune);
};

// --- Cadeia evolutiva ---
// Achata a árvore de evolução (que pode ramificar, ex: Eevee) em "estágios"
// renderizados lado a lado, com setas entre eles.

const flattenEvolutionChain = (node, stage, stages) => {
    if (!stages[stage]) stages[stage] = [];
    stages[stage].push(node.species);
    node.evolves_to.forEach((next) => flattenEvolutionChain(next, stage + 1, stages));
};

const renderEvolution = async (species, requestId) => {
    const panel = extraPanels.evolution;
    if (!panel) return;
    panel.innerHTML = `<p class="empty-note">${t('common.loading')}</p>`;

    const chainData = species && await fetchJSON(species.evolution_chain.url);
    if (requestId !== detailsRequestId) return; // um Pokémon mais novo já foi carregado
    if (!chainData) {
        panel.innerHTML = `<p class="empty-note">${t('pokedex.noEvolution')}</p>`;
        return;
    }

    const stages = {};
    flattenEvolutionChain(chainData.chain, 0, stages);
    const stageKeys = Object.keys(stages).sort((a, b) => Number(a) - Number(b));

    if (stageKeys.length <= 1) {
        panel.innerHTML = `<p class="empty-note">${t('pokedex.noEvolution')}</p>`;
        return;
    }

    const renderNode = (sp) => {
        const id = idFromUrl(sp.url);
        return `
            <button type="button" class="evolution-node" data-id="${id}" title="${capitalize(sp.name)}">
                <img src="${RAW_SPRITE_BASE}/${id}.png" alt="${sp.name}" loading="lazy">
                <span>${capitalize(sp.name)}</span>
            </button>`;
    };

    panel.innerHTML = stageKeys.map((key, index) => `
        <div class="evolution-stage">${stages[key].map(renderNode).join('')}</div>
        ${index < stageKeys.length - 1 ? `<span class="evolution-arrow">${getIcon('right')}</span>` : ''}
    `).join('');

    panel.querySelectorAll('.evolution-node').forEach((btn) => {
        btn.addEventListener('click', () => renderPokemon(Number(btn.dataset.id)));
    });
};

// --- Entrada principal ---

let detailsRequestId = 0;

const renderPokemonDetails = async (data) => {
    const requestId = ++detailsRequestId;
    setFavoriteButtonState(data);
    if (pokemonDescriptionEl) pokemonDescriptionEl.textContent = t('common.loading');
    if (extraPanels.evolution) extraPanels.evolution.innerHTML = `<p class="empty-note">${t('common.loading')}</p>`;

    renderWeaknesses(data.types.map((entry) => entry.type.name), requestId);

    const species = await fetchJSON(data.species.url);
    if (requestId !== detailsRequestId) return; // um Pokémon mais novo já foi carregado

    renderDescription(species);
    renderEvolution(species, requestId);
};

const clearPokemonDetails = () => {
    detailsRequestId += 1; // invalida qualquer fetch de detalhes em andamento
    setFavoriteButtonState(null);
    if (pokemonDescriptionEl) pokemonDescriptionEl.textContent = '';
    if (extraPanels.weaknesses) extraPanels.weaknesses.innerHTML = '';
    if (extraPanels.evolution) extraPanels.evolution.innerHTML = '';
};

renderFavoritesPanel();
shortenSavedNames();
document.addEventListener('pokedex:langChange', () => {
    setFavoriteButtonState(currentPokemonData);
    renderFavoritesPanel();
    if (currentPokemonData) renderPokemonDetails(currentPokemonData);
});
