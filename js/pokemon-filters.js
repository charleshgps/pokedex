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

// Espécies (nome + número). O número da espécie é o mesmo do Pokémon na forma
// padrão, mas o nome nem sempre: a espécie "deoxys" é o Pokémon
// "deoxys-normal". O app mostra e aceita o nome da espécie.
let speciesPromise = null;
const getSpeciesList = () => {
    if (!speciesPromise) {
        speciesPromise = fetchJSON('https://pokeapi.co/api/v2/pokemon-species?limit=1025').then((data) => {
            if (!data) {
                speciesPromise = null; // falha não fica em cache: dá pra tentar de novo
                return [];
            }
            return data.results.map((s) => ({ name: s.name, id: idFromUrl(s.url) }));
        });
    }
    return speciesPromise;
};

// Lista completa (nome + id), usada quando nenhum filtro está ativo e na
// coleção. É pesada (~1000 itens), então só é buscada sob demanda.
const getAllPokemonList = () => getSpeciesList();

// Troca o nome das formas padrão pelo da espécie. Formas especiais (mega,
// regionais) têm número acima de 1025 e ficam com o nome completo.
const withSpeciesNames = async (list) => {
    const names = new Map((await getSpeciesList()).map((s) => [s.id, s.name]));
    return list.map((p) => ({ ...p, name: names.get(p.id) || p.name }));
};

const asShortName = (data) => (data.id <= 1025 && data.species ? { ...data, name: data.species.name } : data);

// Busca um Pokémon pelo número, pelo nome dele ou pelo nome da espécie.
// Devolve null se não achar.
const fetchPokemonData = async (query) => {
    const key = String(query).trim().toLowerCase();
    if (!key) return null;
    let data = await fetchJSON(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(key)}`);
    if (!data) {
        const species = (await getSpeciesList()).find((s) => s.name === key);
        if (species) data = await fetchJSON(`https://pokeapi.co/api/v2/pokemon/${species.id}`);
    }
    return data ? asShortName(data) : null;
};

// Busca uma lista uma vez só por chave. Falha não fica em cache.
const cachedList = (cache, key, url, toList) => {
    if (!cache[key]) {
        cache[key] = fetchJSON(url).then((data) => {
            if (data) return toList(data);
            delete cache[key];
            return [];
        });
    }
    return cache[key];
};

const typeListCache = {};
const getTypeList = (type) => cachedList(typeListCache, type, `https://pokeapi.co/api/v2/type/${type}`,
    (data) => data.pokemon.map((p) => ({ name: p.pokemon.name, id: idFromUrl(p.pokemon.url) })));

const genListCache = {};
const getGenerationList = (genId) => cachedList(genListCache, genId, `https://pokeapi.co/api/v2/generation/${genId}`,
    (data) => data.pokemon_species.map((p) => ({ name: p.name, id: idFromUrl(p.url) })));

const getCategoryList = async (category) => {
    const matches = {
        legendary: (name) => LEGENDARY_POKEMON.has(name),
        mythical: (name) => MYTHICAL_POKEMON.has(name),
        normal: (name) => !LEGENDARY_POKEMON.has(name) && !MYTHICAL_POKEMON.has(name),
    }[category];
    return (await getSpeciesList()).filter((s) => matches(s.name));
};

// Cruza os filtros ativos (tipo + geração + categoria) e devolve a lista
// de candidatos { name, id } que atende a todos eles ao mesmo tempo.
// Sem nenhum filtro, devolve a lista completa (pra alimentar sugestões e
// o botão aleatório com qualquer Pokémon).
const getFilteredCandidates = async ({ type, gen, category } = {}) => {
    const lists = [];

    if (type) lists.push(await withSpeciesNames(await getTypeList(type)));
    if (gen) lists.push(await getGenerationList(gen));
    if (category) lists.push(await getCategoryList(category));

    if (lists.length === 0) return getAllPokemonList();

    // cruza pelo número, que não muda de uma lista pra outra
    const others = lists.slice(1).map((list) => new Set(list.map((p) => p.id)));
    return lists[0]
        .filter((p) => others.every((ids) => ids.has(p.id)))
        .sort((x, y) => x.name.localeCompare(y.name));
};
