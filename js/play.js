// "Eu jogo": a pessoa controla o Time 1, turno a turno, e o computador o
// Time 2, conforme a dificuldade. O motor (dano, fim de luta) é o de battle.js.

const BATTLE_STYLE_KEY = 'pokedexBattleStyle';
const DIFFICULTY_KEY = 'pokedexDifficulty';
const STYLES = ['auto', 'play'];
const LEVELS = ['easy', 'medium', 'hard'];
const MEDIUM_BEST_CHANCE = 0.75;
const TURN_PAUSE = 700;

const readChoice = (key, options, fallback) => {
    const saved = readJSON(key, fallback);
    return options.includes(saved) ? saved : fallback;
};

let battleStyle = readChoice(BATTLE_STYLE_KEY, STYLES, 'auto');
let difficulty = readChoice(DIFFICULTY_KEY, LEVELS, 'medium');
let play = null; // luta jogada em andamento

const battleScreenEl = document.getElementById('battleScreen');
const playPanel = document.getElementById('playPanel');
const difficultyRow = document.getElementById('difficultyRow');
const difficultyDesc = document.getElementById('difficultyDesc');
const styleButtons = { auto: document.getElementById('battleStyleAuto'), play: document.getElementById('battleStylePlay') };
const levelButtons = Object.fromEntries(LEVELS.map((level) => [level, document.getElementById(`level-${level}`)]));

const refreshBattleSetup = () => {
    const mark = (button, active) => {
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
        button.disabled = battleInProgress; // não muda no meio da luta
    };
    STYLES.forEach((style) => mark(styleButtons[style], style === battleStyle));
    LEVELS.forEach((level) => mark(levelButtons[level], level === difficulty));
    difficultyRow.hidden = battleStyle !== 'play';
    difficultyDesc.textContent = t(`battle.${difficulty}Desc`);
};

STYLES.forEach((style) => styleButtons[style].addEventListener('click', () => {
    battleStyle = style;
    writeJSON(BATTLE_STYLE_KEY, style);
    refreshBattleSetup();
}));

LEVELS.forEach((level) => levelButtons[level].addEventListener('click', () => {
    difficulty = level;
    writeJSON(DIFFICULTY_KEY, level);
    refreshBattleSetup();
}));

// Carrega de uma vez as relações de todos os tipos em campo; assim o turno ou
// acontece inteiro ou nem começa.
const loadBattleTypes = async () => {
    const fighters = [...team1.roster, ...team2.roster];
    const types = new Set(fighters.flatMap((f) => [...f.types, ...movesOf(f).map((m) => m.type)]));
    const relations = await Promise.all([...types].map(getTypeDamageRelations));
    return relations.every(Boolean);
};

const effectOf = (moveType, defenderTypes) => multiplierFrom(typeDamageRelationsCache[moveType], defenderTypes);

// Dano esperado, sem sorte nem crítico: é o que o adversário usa pra escolher.
const expectedDamage = (attacker, defender, move) => {
    const special = move.damageClass === 'special';
    const ratio = (special ? attacker.stats.satk : attacker.stats.atk) / (special ? defender.stats.sdef : defender.stats.def);
    const multiplier = effectOf(move.type, defender.types);
    if (multiplier === 0) return move.power * ratio * 0.5; // golpe de desespero
    return move.power * ratio * multiplier * (attacker.types.includes(move.type) ? 1.5 : 1);
};

const chooseFoeAction = () => {
    const foe = getActive(play.foe.team);
    const you = getActive(play.you.team);

    if (difficulty === 'hard' && !play.foeJustSwitched) {
        const threatTo = (fighter) => Math.max(...you.types.map((type) => effectOf(type, fighter.types)));
        const current = threatTo(foe);
        if (current > 1) {
            const better = play.foe.team.roster
                .map((fighter, index) => ({ fighter, index }))
                .filter(({ fighter }) => fighter !== foe && fighter.currentHp > 0 && threatTo(fighter) < current)
                .sort((a, b) => threatTo(a.fighter) - threatTo(b.fighter))[0];
            if (better) {
                play.foeJustSwitched = true; // não troca dois turnos seguidos
                return { type: 'switch', index: better.index };
            }
        }
    }
    play.foeJustSwitched = false;

    const moves = movesOf(foe);
    const best = moves.reduce((a, b) => (expectedDamage(foe, you, b) > expectedDamage(foe, you, a) ? b : a));
    const useBest = difficulty === 'hard' || (difficulty === 'medium' && Math.random() < MEDIUM_BEST_CHANCE);
    return { type: 'move', move: useBest ? best : pickMove(foe) };
};

const moveButton = (move, index, foe) => {
    let hint = '';
    if (difficulty !== 'hard' && play.typesReady) {
        const multiplier = effectOf(move.type, foe.types);
        let key = '';
        if (multiplier === 0) key = 'play.immune';
        else if (multiplier > 1) key = 'play.strong';
        else if (multiplier < 1) key = 'play.weak';
        if (key) hint = `<span class="move-hint">${t(key)}</span>`;
    }
    return `
        <button type="button" class="key key-plain move-btn" data-index="${index}" style="--type:${getTypeColor(move.type)}">
            <span class="type-badge" aria-hidden="true" style="background:${getTypeGradient(move.type)}">${getTypeEnergySVG(move.type)}</span>
            <span class="move-text">
                <span class="move-name">${move.name}</span>
                <span class="move-info">${getTypeName(move.type)}, ${move.power}</span>
                ${hint}
            </span>
        </button>`;
};

const renderPlayPanel = () => {
    playPanel.hidden = !play;
    if (!play) {
        playPanel.innerHTML = '';
        return;
    }
    const you = getActive(play.you.team);
    const foe = getActive(play.foe.team);
    playPanel.classList.toggle('play-busy', play.busy);

    const bench = play.you.team.roster
        .map((fighter, index) => ({ fighter, index }))
        .filter(({ fighter }) => fighter !== you && fighter.currentHp > 0);

    playPanel.innerHTML = `
        <p class="play-prompt">${t(play.mustChoose ? 'play.mustChoose' : 'play.prompt', { name: capitalize(you.name) })}</p>
        ${play.mustChoose ? '' : `<div class="move-grid">${movesOf(you).map((move, i) => moveButton(move, i, foe)).join('')}</div>`}
        ${bench.length === 0 ? '' : `
            <div class="switch-row">
                <span>${t('play.switch')}</span>
                ${bench.map(({ fighter, index }) => `
                    <button type="button" class="key key-plain key-small switch-btn" data-index="${index}" aria-label="${t('play.switchTo', { name: capitalize(fighter.name) })}">
                        <img src="${fighter.sprite || ''}" alt=""> ${capitalize(fighter.name)}
                    </button>`).join('')}
            </div>`}
        <button type="button" class="key key-small" id="playForfeit">${t('play.forfeit')}</button>`;

    if (play.busy) playPanel.querySelectorAll('button').forEach((button) => { button.disabled = true; });
};

const sendOut = (side, index) => {
    side.team.activeIndex = index;
    const fighter = getActive(side.team);
    renderFighterCard(side.card, fighter);
    renderRosterStrip(side.strip, side.team);
    logMessage(t('battle.log.switch', { label: side.label, name: capitalize(fighter.name) }));
};

const finishPlay = (winner, loser) => {
    const youWon = winner === play.you;
    play = null;
    battleScreenEl.classList.remove('playing');
    renderPlayPanel();
    endBattle(winner, loser, { record: youWon });
};

const playTurn = async (action) => {
    if (!play || play.busy) return;

    if (play.mustChoose) { // entrar no lugar de quem desmaiou não gasta turno
        if (action.type !== 'switch') return;
        play.mustChoose = false;
        sendOut(play.you, action.index);
        renderPlayPanel();
        return;
    }

    play.busy = true;
    renderPlayPanel();
    play.typesReady = await loadBattleTypes();
    if (!play.typesReady) {
        logMessage(t('battle.log.typeError'));
        play.busy = false;
        renderPlayPanel();
        return;
    }

    const { you, foe } = play;
    // o adversário decide antes de ver a sua troca
    const foeAction = chooseFoeAction();
    const yourMove = action.type === 'move' ? movesOf(getActive(you.team))[action.index] : null;
    if (action.type === 'switch') sendOut(you, action.index);
    if (foeAction.type === 'switch') sendOut(foe, foeAction.index);

    const attacks = [];
    if (yourMove) attacks.push({ side: you, target: foe, move: yourMove });
    if (foeAction.type === 'move') attacks.push({ side: foe, target: you, move: foeAction.move });
    attacks.sort((a, b) => getActive(b.side.team).stats.spd - getActive(a.side.team).stats.spd);

    for (const { side, target, move } of attacks) {
        if (getActive(side.team).currentHp <= 0 || getActive(target.team).currentHp <= 0) continue;
        await executeAttack(side, target, move);
        await sleep(TURN_PAUSE);
    }

    if (!advanceIfFainted(foe)) {
        finishPlay(you, foe);
        return;
    }
    if (getActive(you.team).currentHp <= 0) {
        if (!you.team.roster.some((f) => f.currentHp > 0)) {
            finishPlay(foe, you);
            return;
        }
        play.mustChoose = true;
    }
    play.busy = false;
    renderPlayPanel();
};

const startPlayBattle = async () => {
    if (battleInProgress || team1.roster.length === 0 || team2.roster.length === 0) return;
    const { sideA, sideB } = prepareBattle();
    play = { you: sideA, foe: sideB, busy: true, mustChoose: false, typesReady: false, foeJustSwitched: false };
    battleScreenEl.classList.add('playing');
    renderPlayPanel();
    battleArena.scrollIntoView({ block: 'start' });

    play.typesReady = await loadBattleTypes();
    if (!play.typesReady) logMessage(t('battle.log.typeError'));
    play.busy = false;
    renderPlayPanel();
};

playPanel.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button || !play || play.busy) return;
    if (button.id === 'playForfeit') {
        logMessage(t('play.forfeitLog'));
        finishPlay(play.foe, play.you);
        return;
    }
    const type = button.classList.contains('move-btn') ? 'move' : 'switch';
    playTurn({ type, index: Number(button.dataset.index) });
});

document.addEventListener('pokedex:langChange', () => {
    refreshBattleSetup();
    if (!play) return;
    play.you.label = t('battle.team1Label');
    play.foe.label = t('battle.team2Label');
    renderPlayPanel();
});

refreshBattleSetup();
