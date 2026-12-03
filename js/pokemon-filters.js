// Dados e helpers pra filtrar Pokémon por tipo, geração e categoria
// (lendário/mítico/comum) no modo Batalha. Compartilhado entre battle.js
// e qualquer outra tela que queira montar um combo box filtrado.

// `labelKey` aponta pra uma chave do dicionário de i18n.js (carregado antes
// deste arquivo) em vez de um texto fixo, pra a lista de gerações também
// virar inglês quando o idioma é trocado.
const GENERATIONS = [
    { id: 1, labelKey: 'battle.gen1' },
    { id: 2, labelKey: 'battle.gen2' },
    { id: 3, labelKey: 'battle.gen3' },
    { id: 4, labelKey: 'battle.gen4' },
    { id: 5, labelKey: 'battle.gen5' },
    { id: 6, labelKey: 'battle.gen6' },
    { id: 7, labelKey: 'battle.gen7' },
    { id: 8, labelKey: 'battle.gen8' },
    { id: 9, labelKey: 'battle.gen9' },
];

// Lendários e míticos "de espécie" (sem contar formas regionais/mega/gmax,
// que herdam a categoria da espécie base). Não é um dado que a PokeAPI
// exponha em lote, então a lista é mantida à mão.
const LEGENDARY_POKEMON = new Set([
    'articuno', 'zapdos', 'moltres', 'mewtwo',
    'raikou', 'entei', 'suicune', 'lugia', 'ho-oh',
    'regirock', 'regice', 'registeel', 'latias', 'latios', 'kyogre', 'groudon', 'rayquaza',
    'uxie', 'mesprit', 'azelf', 'dialga', 'palkia', 'heatran', 'regigigas', 'giratina', 'cresselia',
    'cobalion', 'terrakion', 'virizion', 'tornadus', 'thundurus', 'reshiram', 'zekrom', 'landorus', 'kyurem',
    'xerneas', 'yveltal', 'zygarde',
    'type-null', 'tapu-koko', 'tapu-lele', 'tapu-bulu', 'tapu-fini',
    'cosmog', 'cosmoem', 'solgaleo', 'lunala', 'necrozma',
    'zacian', 'zamazenta', 'eternatus', 'kubfu', 'urshifu', 'regieleki', 'regidrago', 'glastrier', 'spectrier', 'calyrex',
    'wo-chien', 'chien-pao', 'ting-lu', 'chi-yu', 'koraidon', 'miraidon', 'okidogi', 'munkidori', 'fezandipiti', 'ogerpon', 'terapagos',
]);

const MYTHICAL_POKEMON = new Set([
    'mew', 'celebi', 'jirachi', 'deoxys',
    'phione', 'manaphy', 'darkrai', 'shaymin', 'arceus',
    'victini', 'keldeo', 'meloetta', 'genesect',
    'diancie', 'hoopa', 'volcanion',
    'magearna', 'marshadow', 'zeraora', 'meltan', 'melmetal',
    'zarude', 'pecharunt',
]);

// idFromUrl vem de utils.js (compartilhado com os módulos novos).

let allPokemonListPromise = null;
// Lista completa (nome + id) usada quando nenhum filtro de tipo/geração
// está ativo. É pesada (~1000 itens), então só é buscada sob demanda e
// fica em cache pro resto da sessão.
const getAllPokemonList = () => {
    if (!allPokemonListPromise) {
        allPokemonListPromise = fetch('https://pokeapi.co/api/v2/pokemon?limit=1025')
            .then((res) => res.json())
            .then((data) => data.results.map((p) => ({ name: p.name, id: idFromUrl(p.url) })))
            .catch(() => {
                allPokemonListPromise = null; // falha não fica em cache: dá pra tentar de novo
                return [];
            });
    }
    return allPokemonListPromise;
};

const typeListCache = {};
const getTypeList = async (type) => {
    if (!typeListCache[type]) {
        typeListCache[type] = fetch(`https://pokeapi.co/api/v2/type/${type}`)
            .then((res) => res.json())
            .then((data) => data.pokemon.map((p) => ({ name: p.pokemon.name, id: idFromUrl(p.pokemon.url) })))
            .catch(() => []);
    }
    return typeListCache[type];
};

const genListCache = {};
const getGenerationList = async (genId) => {
    if (!genListCache[genId]) {
        genListCache[genId] = fetch(`https://pokeapi.co/api/v2/generation/${genId}`)
            .then((res) => res.json())
            .then((data) => data.pokemon_species.map((p) => ({ name: p.name, id: idFromUrl(p.url) })))
            .catch(() => []);
    }
    return genListCache[genId];
};

// Espécies (nome + número). O número da espécie é o mesmo do Pokémon, mas o
// nome nem sempre: a espécie "deoxys" é o Pokémon "deoxys-normal".
let speciesPromise = null;
const getSpeciesList = () => {
    if (!speciesPromise) {
        speciesPromise = fetchJSON('https://pokeapi.co/api/v2/pokemon-species?limit=1025').then((data) => {
            if (!data) {
                speciesPromise = null; // falha não fica em cache
                return [];
            }
            return data.results.map((s) => ({ name: s.name, id: idFromUrl(s.url) }));
        });
    }
    return speciesPromise;
};

// Troca uma lista de números de espécie pelos Pokémon correspondentes, com o
// nome que a PokeAPI aceita.
const pokemonWithIds = async (ids) => {
    const wanted = new Set(ids);
    return (await getAllPokemonList()).filter((p) => wanted.has(p.id));
};

const getCategoryList = async (category) => {
    const species = await getSpeciesList();
    if (species.length === 0) return [];
    const matches = {
        legendary: (name) => LEGENDARY_POKEMON.has(name),
        mythical: (name) => MYTHICAL_POKEMON.has(name),
        normal: (name) => !LEGENDARY_POKEMON.has(name) && !MYTHICAL_POKEMON.has(name),
    }[category];
    return pokemonWithIds(species.filter((s) => matches(s.name)).map((s) => s.id));
};

// Cruza os filtros ativos (tipo + geração + categoria) e devolve a lista
// de candidatos { name, id } que atende a todos eles ao mesmo tempo.
// Sem nenhum filtro, devolve a lista completa (pra alimentar sugestões e
// o botão aleatório com qualquer Pokémon).
const getFilteredCandidates = async ({ type, gen, category } = {}) => {
    const lists = [];

    if (type) lists.push(await getTypeList(type));
    if (gen) lists.push(await pokemonWithIds((await getGenerationList(gen)).map((s) => s.id)));
    if (category) lists.push(await getCategoryList(category));

    if (lists.length === 0) return getAllPokemonList();

    // cruza pelo número, que não muda de uma lista pra outra
    const others = lists.slice(1).map((list) => new Set(list.map((p) => p.id)));
    return lists[0]
        .filter((p) => others.every((ids) => ids.has(p.id)))
        .sort((x, y) => x.name.localeCompare(y.name));
};
