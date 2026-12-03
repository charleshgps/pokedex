// Duelo para duas pessoas no mesmo aparelho: o Jogador 1 escolhe, passa o
// aparelho, o Jogador 2 escolhe e o turno é resolvido de uma vez.

const duelSides = () => [play.you, play.foe];

const renderDuelPanel = () => {
    if (play.phase === 'handoff') {
        // nada da escolha anterior fica na tela
        playPanel.innerHTML = `
            <p class="play-prompt handoff">${t('duel.handoff')}</p>
            <button type="button" class="key key-yellow" id="duelReady">${t('duel.ready')}</button>`;
        return;
    }
    const index = play.phase === 'replace' ? play.replacing : play.chooser;
    const sides = duelSides();
    const side = sides[index];
    const me = getActive(side.team);
    const replacing = play.phase === 'replace';

    playPanel.innerHTML = `
        <p class="play-prompt duel-side-${index + 1}">${t(replacing ? 'duel.mustChoose' : 'duel.prompt', { n: index + 1, name: capitalize(me.name) })}</p>
        ${replacing ? '' : movesHtml(side, sides[1 - index], play.typesReady)}
        ${benchHtml(side)}
        <button type="button" class="key key-small" id="playForfeit">${t('play.forfeit')}</button>`;
};

const finishDuel = (winner, loser) => {
    play = null;
    battleScreenEl.classList.remove('playing');
    renderPlayPanel();
    // vale pro Hall da Fama, mas não pra conquistas: dá pra jogar pelos dois lados
    endBattle(winner, loser, { achievements: false });
};

const newDuelRound = () => {
    play.phase = 'choose';
    play.chooser = 0;
    play.choices = [];
    play.busy = false;
    renderPlayPanel();
};

const resolveDuel = async () => {
    play.busy = true;
    renderPlayPanel();
    play.typesReady = await loadBattleTypes();
    if (!play.typesReady) {
        logMessage(t('battle.log.typeError'));
        newDuelRound();
        return;
    }

    const sides = duelSides();
    play.choices.forEach((choice, i) => {
        if (choice.type === 'switch') sendOut(sides[i], choice.index);
    });

    const speed = (attack) => getActive(attack.side.team).stats.spd;
    const attacks = play.choices
        .map((choice, i) => choice.type === 'move' && {
            side: sides[i],
            target: sides[1 - i],
            move: movesOf(getActive(sides[i].team))[choice.index],
        })
        .filter(Boolean)
        .sort((a, b) => speed(b) - speed(a) || Math.random() - 0.5);

    for (const { side, target, move } of attacks) {
        if (getActive(side.team).currentHp <= 0 || getActive(target.team).currentHp <= 0) continue;
        await executeAttack(side, target, move);
        await sleep(TURN_PAUSE);
    }

    const fallen = sides.findIndex((side) => getActive(side.team).currentHp <= 0);
    if (fallen === -1) {
        newDuelRound();
        return;
    }
    if (!sides[fallen].team.roster.some((f) => f.currentHp > 0)) {
        finishDuel(sides[1 - fallen], sides[fallen]);
        return;
    }
    play.phase = 'replace';
    play.replacing = fallen;
    play.busy = false;
    renderPlayPanel();
};

const duelClick = (button) => {
    if (button.id === 'duelReady') {
        play.phase = 'choose';
        play.chooser = 1;
        renderPlayPanel();
        return;
    }
    const index = play.phase === 'replace' ? play.replacing : play.chooser;
    const sides = duelSides();

    if (button.id === 'playForfeit') {
        logMessage(t('duel.forfeitLog', { n: index + 1 }));
        finishDuel(sides[1 - index], sides[index]);
        return;
    }
    const choice = {
        type: button.classList.contains('move-btn') ? 'move' : 'switch',
        index: Number(button.dataset.index),
    };
    if (play.phase === 'replace') { // entrar no lugar de quem caiu não gasta turno
        sendOut(sides[index], choice.index);
        newDuelRound();
        return;
    }
    play.choices[play.chooser] = choice;
    if (play.chooser === 0) {
        play.phase = 'handoff';
        renderPlayPanel();
        return;
    }
    resolveDuel();
};

const startDuel = async () => {
    if (battleInProgress || team1.roster.length === 0 || team2.roster.length === 0) return;
    const { sideA, sideB } = prepareBattle();
    play = { kind: 'duel', you: sideA, foe: sideB, busy: true, typesReady: false, phase: 'choose', chooser: 0, choices: [] };
    battleScreenEl.classList.add('playing');
    renderPlayPanel();
    battleArena.scrollIntoView({ block: 'start' });

    play.typesReady = await loadBattleTypes();
    if (!play.typesReady) logMessage(t('battle.log.typeError'));
    play.busy = false;
    renderPlayPanel();
};
