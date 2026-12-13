// Comparar dois Pokémon: atributos espelhados e vantagem de tipo.
// Endereço: #comparar/25/95 (lado vazio vira "-"). Não conta como "visto".

const COMPARE_STATS = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd'];
const compareStats = document.getElementById('compareStats');
const compareAdvantage = document.getElementById('compareAdvantage');

// query: o que foi pedido; data: resposta da API; request descarta atrasadas.
const compareSides = [0, 1].map((index) => ({
    card: document.getElementById(`compareSide${index}`),
    input: document.getElementById(`compareInput${index}`),
    form: document.getElementById(`compareForm${index}`),
    query: null,
    data: null,
    failed: false,
    loading: false,
    request: 0,
}));
let advantageRequest = 0;

// Atributos ou Vantagem: um de cada vez, pra caber na janela.
const compareResults = document.getElementById('compareResults');
const compareTabs = document.getElementById('compareTabs');
const compareViewTabs = {
    stats: document.getElementById('compareTabStats'),
    advantage: document.getElementById('compareTabAdvantage'),
};
const showCompareView = (view) => {
    compareResults.dataset.view = view;
    Object.entries(compareViewTabs).forEach(([name, tab]) => tab.classList.toggle('active', name === view));
};
Object.entries(compareViewTabs).forEach(([name, tab]) => tab.addEventListener('click', () => showCompareView(name)));

const syncCompareUrl = () => {
    if (activeScreen !== 'compare') return;
    const ids = compareSides.map((side) => {
        if (side.data) return side.data.id;
        return side.loading ? side.query : '-';
    });
    while (ids.length && ids[ids.length - 1] === '-') ids.pop();
    history.replaceState(null, '', buildUrl([SCREEN_HASHES.compare, ...ids].join('/')));
};

const drawSide = (side) => {
    const { data } = side;
    if (!data) {
        let key = 'compare.choose';
        if (side.loading) key = 'common.loading';
        else if (side.failed) key = 'compare.notFound';
        side.card.innerHTML = `<p class="fighter-placeholder">${t(key)}</p>`;
        side.card.style.removeProperty('--type');
        return;
    }
    const types = data.types.map((entry) => entry.type.name);
    side.card.style.setProperty('--type', getTypeColor(types[0]));
    side.card.innerHTML = `
        <img src="${data.sprites.front_default || ''}" alt="" class="fighter-sprite">
        <p class="fighter-name compare-name">${capitalize(data.name)}</p>
        <div class="compare-types">${types.map((type) => `
            <span class="compare-type">
                <span class="type-badge" aria-hidden="true" style="background:${getTypeGradient(type)}">${getTypeEnergySVG(type)}</span>
                ${getTypeName(type)}
            </span>`).join('')}
        </div>`;
};

const drawStats = () => {
    const [a, b] = compareSides.map((side) => side.data);
    compareStats.hidden = !a && !b;
    const valuesOf = (data) => (data ? data.stats.map((s) => s.base_stat) : null);
    const left = valuesOf(a);
    const right = valuesOf(b);

    const row = (key, label, x, y, max) => {
        const both = x !== null && y !== null;
        const value = (v, other) => `<span class="compare-value${both && v > other ? ' win' : ''}">${v === null ? '–' : v}</span>`;
        const bar = (v) => (max ? `<span class="compare-bar" style="--value:${(v || 0) / max}"></span>` : '<span></span>');
        return `
            <div class="compare-row${max ? '' : ' compare-total'}" data-stat="${key}">
                ${value(x, y)}${bar(x)}<span class="compare-label">${label}</span>${bar(y)}${value(y, x)}
            </div>`;
    };
    const sum = (values) => (values ? values.reduce((acc, v) => acc + v, 0) : null);

    compareStats.innerHTML = COMPARE_STATS
        .map((key, i) => row(key, t(`stat.${key}`), left ? left[i] : null, right ? right[i] : null, 255))
        .join('') + row('total', t('compare.total'), sum(left), sum(right), 0);
};

// Melhor multiplicador entre os tipos do atacante contra todos os do
// defensor. null quando as relações de tipo não puderam ser buscadas.
const bestMultiplier = async (attackerTypes, defenderTypes) => {
    const relations = await Promise.all(attackerTypes.map(getTypeDamageRelations));
    if (relations.some((r) => !r)) return null;
    const has = (list, type) => list.some((entry) => entry.name === type);
    return Math.max(...relations.map((r) => defenderTypes.reduce((mult, type) => {
        if (has(r.no_damage_to, type)) return 0;
        if (has(r.double_damage_to, type)) return mult * 2;
        if (has(r.half_damage_to, type)) return mult * 0.5;
        return mult;
    }, 1)));
};

const effectKey = (mult) => {
    if (mult === 0) return 'compare.immune';
    if (mult < 1) return 'compare.weak';
    return mult > 1 ? 'compare.strong' : 'compare.normal';
};

const drawAdvantage = async () => {
    const request = ++advantageRequest;
    const [a, b] = compareSides.map((side) => side.data);
    compareAdvantage.hidden = !(a && b);
    compareTabs.hidden = !(a && b);
    if (!(a && b)) showCompareView('stats');
    compareAdvantage.innerHTML = '';
    if (!a || !b) return;

    const typesOf = (data) => data.types.map((entry) => entry.type.name);
    const pairs = [[a, b], [b, a]];
    const results = await Promise.all(pairs.map(([x, y]) => bestMultiplier(typesOf(x), typesOf(y))));
    if (request !== advantageRequest) return;

    if (results.includes(null)) {
        compareAdvantage.innerHTML = `<p>${t('compare.advantageError')}</p>`;
        return;
    }
    compareAdvantage.innerHTML = pairs.map(([x, y], i) => `<p>${t('compare.advantage', {
        attacker: capitalize(x.name),
        defender: capitalize(y.name),
        effect: t(effectKey(results[i])),
        mult: results[i],
    })}</p>`).join('');
};

const drawCompare = () => {
    compareSides.forEach(drawSide);
    drawStats();
    drawAdvantage();
};

const clearSide = (side) => {
    side.request += 1;
    Object.assign(side, { query: null, data: null, failed: false, loading: false });
};

const loadSide = async (side, text) => {
    const query = String(text).trim().toLowerCase().replace(/\s+/g, '-');
    clearSide(side);
    const { request } = side;
    side.query = query;
    // só letras, números e hífen vão pro endereço da API
    const valid = /^[a-z0-9-]+$/.test(query);
    side.loading = valid;
    drawCompare();

    const data = valid ? await fetchPokemonData(query) : null;
    if (request !== side.request) return; // uma busca mais nova tomou o lugar
    Object.assign(side, { data, loading: false, failed: !data });
    if (data) side.input.value = '';
    drawCompare();
    syncCompareUrl();
};

const enterCompare = (params) => {
    if (params.length === 0) { // sem nada no endereço: mantém o que estava
        drawCompare();
        syncCompareUrl();
        return;
    }
    compareSides.forEach((side, index) => {
        const wanted = params[index];
        if (!wanted || wanted === '-') {
            clearSide(side);
            return;
        }
        const same = side.data && (wanted === String(side.data.id) || wanted === side.data.name);
        if (!same) loadSide(side, wanted);
    });
    drawCompare();
};

compareSides.forEach((side) => {
    side.form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (side.input.value.trim()) loadSide(side, side.input.value);
    });
});

document.addEventListener('pokedex:langChange', drawCompare);
