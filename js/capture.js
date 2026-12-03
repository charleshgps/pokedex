// Captura: um Pokémon selvagem ocupa o lugar do Time 2 (sem tocar no time
// salvo). Enfraqueça-o e jogue a Pokébola. O turno em si é o de play.js.

const BALLS_PER_ENCOUNTER = 10;

const captureGen = document.getElementById('captureGen');
const captureSearch = document.getElementById('captureSearch');
const captureCount = document.getElementById('captureCount');

let wild = null; // { rate, spent } do selvagem em campo
let wildMessage = ''; // chave do aviso enquanto não há selvagem

const captureReady = () => Boolean(wild && !wild.spent);

// Cresce quanto menos vida o selvagem tem; taxa baixa (raros) dificulta.
const captureChance = (fighter, rate) =>
    (1 - (2 / 3) * (fighter.currentHp / fighter.maxHp)) * (0.25 + (0.75 * rate) / 255);

const renderCapturePanel = () => {
    captureCount.textContent = t('capture.count', { n: capturedIds.length });
    const selected = captureGen.value;
    captureGen.innerHTML = [`<option value="">${t('capture.anyGen')}</option>`]
        .concat(GENERATIONS.map((gen) => `<option value="${gen.id}">${t(gen.labelKey)}</option>`))
        .join('');
    captureGen.value = selected;
    if (battleMode === 'capture' && wildMessage) {
        fighter2Card.innerHTML = `<p class="fighter-placeholder">${t(wildMessage)}</p>`;
    }
};

const loadWild = async (gen) => {
    const list = gen ? await getGenerationList(gen) : await getAllPokemonList();
    if (list.length === 0) {
        if (gen) delete genListCache[gen]; // falha não fica em cache
        return null;
    }
    // pelo número: nas listas por geração o nome é o da espécie, não o do Pokémon
    const pick = list[Math.floor(Math.random() * list.length)];
    const [fighter, species] = await Promise.all([
        fetchFighter(pick.id),
        fetchJSON(`https://pokeapi.co/api/v2/pokemon-species/${pick.id}`),
    ]);
    return fighter && species ? { fighter, rate: species.capture_rate } : null;
};

const findWild = async () => {
    if (battleInProgress || battleMode !== 'capture') return;
    const version = invalidateTeam(team2);
    team2.roster = [];
    team2.activeIndex = 0;
    wild = null;
    wildMessage = 'capture.searching';
    renderCapturePanel();
    fighter2Card.style.removeProperty('--type');
    roster2Strip.innerHTML = '';
    updateFightButtonState();

    const found = await loadWild(captureGen.value).catch(() => null);
    if (version !== team2.version) return; // mudou de modo ou pediu outro

    if (!found) {
        wildMessage = 'capture.loadError';
        renderCapturePanel();
        return;
    }
    wildMessage = '';
    wild = { rate: found.rate, spent: false };
    team2.roster = [found.fighter];
    renderFighterCard(fighter2Card, found.fighter);
    renderRosterStrip(roster2Strip, team2);
    battleLog.innerHTML = '';
    logMessage(t('capture.appeared', { name: capitalize(found.fighter.name) }));
    updateFightButtonState();
};

const leaveCapture = () => {
    wild = null;
    wildMessage = '';
};

// outcome: captured, fled, escaped, fainted ou defeated
const finishCapture = (outcome) => {
    const target = getActive(play.foe.team);
    play = null;
    battleScreenEl.classList.remove('playing');
    battleInProgress = false;
    wild.spent = true; // cada encontro vale uma vez só
    if (outcome === 'captured') {
        markCaptured(target.id);
        spawnConfetti();
    }
    logMessage(t(`capture.${outcome}`, { name: capitalize(target.name) }));
    renderPlayPanel();
    renderCapturePanel();
    updateFightButtonState();
};

// Joga uma bola. Devolve true quando o encontro acabou.
const throwBall = () => {
    const target = getActive(play.foe.team);
    play.balls -= 1;
    if (Math.random() < captureChance(target, wild.rate)) {
        finishCapture('captured');
        return true;
    }
    logMessage(t('capture.broke', { name: capitalize(target.name), n: play.balls }));
    if (play.balls === 0) {
        finishCapture('escaped');
        return true;
    }
    return false;
};

const ballButton = () => {
    const chance = difficulty === 'hard' || !play.typesReady
        ? ''
        : `, ${Math.round(captureChance(getActive(play.foe.team), wild.rate) * 100)}%`;
    return `
        <button type="button" class="key key-yellow ball-btn" id="playBall">
            <span class="ball-mark" aria-hidden="true"></span>
            <span>${t('capture.ball')}</span>
            <span class="ball-info">${t('capture.left', { n: play.balls })}${chance}</span>
        </button>`;
};

captureSearch.addEventListener('click', findWild);

document.addEventListener('pokedex:teamsReset', findWild);
document.addEventListener('pokedex:langChange', renderCapturePanel);

renderCapturePanel();
