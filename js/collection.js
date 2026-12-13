// Minha coleção: todos os Pokémon, uma geração por vez. Os já vistos na
// Pokédex aparecem com nome; os outros, só em silhueta.

const COLLECTION_REGIONS = [
    { name: 'Kanto', from: 1, to: 151 },
    { name: 'Johto', from: 152, to: 251 },
    { name: 'Hoenn', from: 252, to: 386 },
    { name: 'Sinnoh', from: 387, to: 493 },
    { name: 'Unova', from: 494, to: 649 },
    { name: 'Kalos', from: 650, to: 721 },
    { name: 'Alola', from: 722, to: 809 },
    { name: 'Galar', from: 810, to: 905 },
    { name: 'Paldea', from: 906, to: 1025 },
];

// capturados na Captura (ver capture.js)
const CAPTURED_KEY = 'pokedexCaptured';
let capturedIds = readJSON(CAPTURED_KEY, []);
if (!Array.isArray(capturedIds)) capturedIds = [];

const markCaptured = (id) => {
    if (!capturedIds.includes(id)) {
        capturedIds.push(id);
        writeJSON(CAPTURED_KEY, capturedIds);
    }
    trackViewed(id);
    unlockAchievement('first_capture');
    if (capturedIds.length >= 10) unlockAchievement('capture_10');
};

const collectionCaptured = document.getElementById('collectionCaptured');
const collectionTotal = document.getElementById('collectionTotal');
const collectionGenName = document.getElementById('collectionGenName');
const collectionGenCount = document.getElementById('collectionGenCount');
const collectionGrid = document.getElementById('collectionGrid');
const collectionError = document.getElementById('collectionError');

const collectionPager = createPager(collectionGrid);
let collectionRegion = 0;
let collectionNames = new Map();
let collectionRequest = 0;

const spriteById = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;

const dexNumber = (id) => `#${String(id).padStart(3, '0')}`;

// Quem não foi visto não pode ter o nome em lugar nenhum (nem em alt/title).
const collectionCell = (id, seen) => {
    if (!seen) {
        return `
            <div class="dex-cell unseen" data-id="${id}" role="img" aria-label="${dexNumber(id)} ${t('collection.unseen')}">
                <img src="${spriteById(id)}" alt="" loading="lazy">
                <span>${dexNumber(id)}</span>
            </div>`;
    }
    const name = capitalize(collectionNames.get(id) || '');
    const captured = capturedIds.includes(id);
    const mark = captured ? `<span class="ball-mark" role="img" aria-label="${t('capture.mark')}"></span>` : '';
    return `
        <button type="button" class="dex-cell seen${captured ? ' captured' : ''}" data-id="${id}">
            ${mark}
            <img src="${spriteById(id)}" alt="" loading="lazy">
            <span>${dexNumber(id)}</span>
            <span class="dex-name">${name}</span>
        </button>`;
};

const drawCollection = () => {
    const seen = new Set(viewedIds);
    const region = COLLECTION_REGIONS[collectionRegion];
    const ids = Array.from({ length: region.to - region.from + 1 }, (_, i) => region.from + i);

    collectionTotal.textContent = t('collection.total', { seen: seen.size, total: MAX_POKEMON });
    collectionCaptured.textContent = t('capture.count', { n: capturedIds.length });
    collectionGenCount.textContent = t('collection.region', {
        region: region.name,
        seen: ids.filter((id) => seen.has(id)).length,
        total: ids.length,
    });
    collectionGenName.textContent = region.name;
    collectionGrid.innerHTML = ids.map((id) => collectionCell(id, seen.has(id))).join('');
};

const renderCollectionScreen = async () => {
    const request = ++collectionRequest;
    collectionError.hidden = true;
    drawCollection();
    if (collectionNames.size > 0) return;

    const list = await getAllPokemonList();
    if (request !== collectionRequest) return;
    if (list.length === 0) {
        collectionError.hidden = false;
        return;
    }
    collectionNames = new Map(list.map((p) => [p.id, p.name]));
    drawCollection();
};

// as setas dão a volta: depois de Paldea vem Kanto
const turnRegion = (step) => {
    collectionRegion = (collectionRegion + step + COLLECTION_REGIONS.length) % COLLECTION_REGIONS.length;
    drawCollection();
    collectionPager.first();
};
document.getElementById('collectionPrevGen').addEventListener('click', () => turnRegion(-1));
document.getElementById('collectionNextGen').addEventListener('click', () => turnRegion(1));

collectionGrid.addEventListener('click', (event) => {
    const cell = event.target.closest('.dex-cell.seen');
    if (cell) openRoute(`pokedex/${cell.dataset.id}`);
});

document.getElementById('collectionRetry').addEventListener('click', renderCollectionScreen);
document.addEventListener('pokedex:langChange', drawCollection);
