// Pokémon do dia: o mesmo para todo mundo em cada data, adivinhado com pistas
// a cada tentativa. Sem servidor: o número sai da própria data.

const DAILY_KEY = 'pokedexDaily';
const DAILY_STREAK_KEY = 'pokedexDailyStreak';
const DAILY_TRIES = 6;
const SILHOUETTE_AFTER = 3;
const CRY_AFTER = 5;

const dailyScreen = document.getElementById('dailyScreen');
const dailyStatus = document.getElementById('dailyStatus');
const dailyStage = document.getElementById('dailyStage');
const dailyCry = document.getElementById('dailyCry');
const dailyForm = document.getElementById('dailyForm');
const dailyInput = document.getElementById('dailyInput');
const dailyList = document.getElementById('dailyList');
const dailySubmit = dailyForm.querySelector('button');
const dailyMessage = document.getElementById('dailyMessage');
const dailyError = document.getElementById('dailyError');
const dailyGuesses = document.getElementById('dailyGuesses');
const dailyResult = document.getElementById('dailyResult');
const dailyStreak = document.getElementById('dailyStreak');
const dailyNext = document.getElementById('dailyNext');
const dailyShare = document.getElementById('dailyShare');
const dailyCopyMessage = document.getElementById('dailyCopyMessage');

let daily = null; // { key, answer } depois de carregado
let dailyToday = null; // data da tela
let dailyRequest = 0;
let dailyMessageKey = '';
let dailyView = 'result'; // com o jogo terminado: 'result' ou 'guesses'
const dailyTabs = document.getElementById('dailyTabs');
const dailyViewTabs = {
    result: document.getElementById('dailyTabResult'),
    guesses: document.getElementById('dailyTabGuesses'),
};
createPager(dailyGuesses);

const pad = (n) => String(n).padStart(2, '0');

// Data local, não UTC: o desafio vira à meia-noite de quem joga.
const dayKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const dateFromKey = (key, offset = 0) => {
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day + offset);
};

// Embaralha a data (FNV-1a com mistura final) pra dias vizinhos não darem
// Pokémon vizinhos.
const dailyId = (key) => {
    let hash = 2166136261;
    for (const char of `pokedex-${key}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
    hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
    hash ^= hash >>> 13;
    return ((hash >>> 0) % MAX_POKEMON) + 1;
};

const generationOf = (id) => COLLECTION_REGIONS.findIndex((region) => id >= region.from && id <= region.to) + 1;

const compareNumber = (guess, answer) => {
    if (guess === answer) return '✓';
    return answer > guess ? '▲' : '▼';
};

const dailyClues = (guess, answer) => {
    const shared = guess.types.filter((type) => answer.types.includes(type)).length;
    let types = shared > 0 ? '◐' : '✗';
    if (shared === answer.types.length && shared === guess.types.length) types = '✓';
    return {
        types,
        gen: compareNumber(generationOf(guess.id), generationOf(answer.id)),
        height: compareNumber(guess.height, answer.height),
        weight: compareNumber(guess.weight, answer.weight),
    };
};

const toSummary = (data) => ({
    id: data.id,
    types: data.types.map((entry) => entry.type.name),
    height: data.height,
    weight: data.weight,
    sprite: data.sprites.front_default,
    cry: data.cries && data.cries.latest,
});

const speciesName = (name) => name.split('-').map(capitalize).join(' ');

const readDailyState = (key) => {
    const saved = readJSON(DAILY_KEY, null);
    const valid = saved && saved.date === key && Array.isArray(saved.guesses)
        && saved.guesses.every((g) => g && Array.isArray(g.types));
    return valid ? saved : { date: key, guesses: [], result: null };
};

const readStreak = () => {
    const saved = readJSON(DAILY_STREAK_KEY, null);
    return saved && typeof saved.count === 'number' ? saved : { count: 0, lastWin: null };
};

// Só vale a sequência que chegou até ontem ou hoje.
const currentStreak = (key) => {
    const { count, lastWin } = readStreak();
    return lastWin === key || lastWin === dayKey(dateFromKey(key, -1)) ? count : 0;
};

const recordDailyResult = (key, won) => {
    if (!won) {
        writeJSON(DAILY_STREAK_KEY, { count: 0, lastWin: null });
        return;
    }
    const count = currentStreak(key) + 1;
    writeJSON(DAILY_STREAK_KEY, { count, lastWin: key });
    trackViewed(daily.answer.id);
    unlockAchievement('daily_first');
    if (count >= 7) unlockAchievement('daily_7');
};

const shareText = (state) => {
    const date = dateFromKey(state.date).toLocaleDateString(currentLang === 'en' ? 'en-US' : 'pt-BR', { day: '2-digit', month: '2-digit' });
    const score = `${state.result === 'won' ? state.guesses.length : 'X'}/${DAILY_TRIES}`;
    const rows = state.guesses.map((guess) => Object.values(dailyClues(guess, daily.answer)).join(''));
    return [t('daily.shareTitle', { date, score }), ...rows, `${location.origin}${location.pathname}#${SCREEN_HASHES.daily}`].join('\n');
};

const clueCell = (label, symbol, kind) => {
    const meaning = t(`daily.${kind}.${{ '✓': 'same', '◐': 'partial', '✗': 'none', '▲': 'up', '▼': 'down' }[symbol]}`);
    const tone = { '✓': 'hit', '◐': 'near' }[symbol] || 'miss';
    return `
        <span class="clue clue-${tone}" role="img" aria-label="${label}: ${meaning}" title="${meaning}">
            <span class="clue-label">${label}</span><span class="clue-symbol">${symbol}</span>
        </span>`;
};

const guessRow = (guess) => {
    const clues = dailyClues(guess, daily.answer);
    return `
        <li>
            <span class="guess-name">${guess.name}
                <span class="guess-types">${guess.types.map(getTypeName).join(', ')}</span>
            </span>
            <span class="clues">
                ${clueCell(t('daily.type'), clues.types, 'types')}
                ${clueCell(t('daily.gen'), clues.gen, 'number')}
                ${clueCell(t('daily.height'), clues.height, 'number')}
                ${clueCell(t('daily.weight'), clues.weight, 'number')}
            </span>
        </li>`;
};

const renderStage = (state) => {
    const wrong = state.guesses.length;
    if (daily && state.result) {
        dailyStage.innerHTML = `
            <img src="${daily.answer.sprite}" alt="">
            <p class="daily-answer">#${daily.answer.id} ${daily.answer.name}</p>`;
    } else if (daily && wrong >= SILHOUETTE_AFTER) {
        dailyStage.innerHTML = `<img src="${daily.answer.sprite}" alt="${t('daily.silhouette')}" class="daily-silhouette">`;
    } else {
        dailyStage.innerHTML = '<span class="daily-unknown" aria-hidden="true">?</span>';
    }
};

const renderCountdown = () => {
    const minutes = Math.ceil((dateFromKey(dailyToday, 1) - new Date()) / 60000);
    dailyNext.textContent = t('daily.next', { h: Math.floor(minutes / 60), m: Math.max(0, minutes % 60) });
};

const renderDaily = () => {
    if (!dailyToday) return;
    const state = readDailyState(dailyToday);
    const loaded = Boolean(daily);
    const over = loaded && Boolean(state.result);

    let status = t('daily.attempt', { n: Math.min(state.guesses.length + 1, DAILY_TRIES), total: DAILY_TRIES });
    if (over) status = t(`daily.${state.result}`);
    dailyStatus.textContent = status;

    renderStage(state);
    dailyCry.hidden = !(loaded && daily.answer.cry && (over || state.guesses.length >= CRY_AFTER));
    dailyForm.hidden = over;
    dailyInput.disabled = !loaded;
    dailySubmit.disabled = !loaded;
    dailyMessage.textContent = dailyMessageKey ? t(dailyMessageKey) : '';
    dailyGuesses.innerHTML = loaded ? state.guesses.map(guessRow).reverse().join('') : '';
    dailyTabs.hidden = !over;
    Object.entries(dailyViewTabs).forEach(([name, tab]) => tab.classList.toggle('active', name === dailyView));
    dailyGuesses.hidden = !loaded || state.guesses.length === 0 || (over && dailyView !== 'guesses');
    dailyResult.hidden = !over || dailyView !== 'result';
    dailyScreen.classList.toggle('daily-over', over);
    if (over) {
        dailyStreak.textContent = t('daily.streak', { n: currentStreak(dailyToday) });
        dailyShare.textContent = shareText(state);
        renderCountdown();
    }
};

const enterDaily = async () => {
    const key = dayKey();
    const request = ++dailyRequest;
    if (dailyToday !== key) {
        daily = null;
        dailyView = 'result';
        dailyCopyMessage.textContent = '';
        dailyInput.value = '';
    }
    dailyToday = key;
    dailyError.hidden = true;
    renderDaily();
    if (daily) return;

    const [species, data] = await Promise.all([
        getSpeciesList(),
        fetchJSON(`https://pokeapi.co/api/v2/pokemon/${dailyId(key)}`),
    ]);
    if (request !== dailyRequest) return;
    if (species.length === 0 || !data) {
        dailyError.hidden = false;
        return;
    }
    const answerName = species.find((s) => s.id === data.id).name;
    daily = { key, answer: { ...toSummary(data), name: speciesName(answerName) } };
    dailyList.innerHTML = species.map((s) => `<option value="${speciesName(s.name)}"></option>`).join('');
    renderDaily();
};

// Virou o dia com a tela aberta: carrega o desafio novo.
const rollOverIfNewDay = () => {
    if (dayKey() === dailyToday) return false;
    dailyMessageKey = 'daily.newDay';
    enterDaily();
    return true;
};

// "Mr. Mime", "farfetch'd" e "133" são todos aceitos.
const normalizeGuess = (text) => text.trim().toLowerCase()
    .replace(/♀/g, '-f').replace(/♂/g, '-m').replace(/é/g, 'e')
    .replace(/[.':%]/g, '').replace(/\s+/g, '-');

const submitGuess = async () => {
    if (!daily || dailyScreen.dataset.busy || rollOverIfNewDay()) return;
    const query = normalizeGuess(dailyInput.value);
    if (!query) return;

    const key = dailyToday;
    const species = await getSpeciesList();
    const changedDay = () => key !== dailyToday || !daily;
    if (changedDay()) return;
    const found = species.find((s) => normalizeGuess(s.name) === query || String(s.id) === query);
    const say = (messageKey) => {
        dailyMessageKey = messageKey;
        renderDaily();
    };
    if (!found) {
        say('daily.unknown');
        return;
    }
    if (readDailyState(key).guesses.some((g) => g.id === found.id)) {
        say('daily.repeated');
        return;
    }

    dailyScreen.dataset.busy = 'true';
    const data = await fetchJSON(`https://pokeapi.co/api/v2/pokemon/${found.id}`);
    delete dailyScreen.dataset.busy;
    if (rollOverIfNewDay() || changedDay()) return; // o chute era do desafio anterior
    if (!data) {
        say('daily.guessError');
        return;
    }

    const state = readDailyState(key); // relê: pode ter mudado em outra aba
    if (state.result) {
        say('');
        return;
    }
    state.guesses.push({ ...toSummary(data), name: speciesName(found.name) });
    if (found.id === daily.answer.id) state.result = 'won';
    else if (state.guesses.length >= DAILY_TRIES) state.result = 'lost';
    writeJSON(DAILY_KEY, state);
    if (state.result) recordDailyResult(key, state.result === 'won');
    dailyInput.value = '';
    say('');
};

Object.entries(dailyViewTabs).forEach(([name, tab]) => tab.addEventListener('click', () => {
    dailyView = name;
    renderDaily();
}));

dailyForm.addEventListener('submit', (event) => {
    event.preventDefault();
    submitGuess();
});

document.getElementById('dailyRetry').addEventListener('click', enterDaily);

dailyCry.addEventListener('click', () => {
    const audio = new Audio(daily.answer.cry);
    audio.volume = cryVolume / 100;
    audio.play().catch(() => {});
});

document.getElementById('dailyCopy').addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(dailyShare.textContent);
        dailyCopyMessage.textContent = t('daily.copied');
    } catch (error) {
        dailyCopyMessage.textContent = t('daily.copyManually');
    }
});

setInterval(() => {
    if (activeScreen !== 'daily' || rollOverIfNewDay()) return;
    if (!dailyResult.hidden) renderCountdown();
}, 30000);

document.addEventListener('pokedex:langChange', () => {
    dailyCopyMessage.textContent = '';
    renderDaily();
});
