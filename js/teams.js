// Times salvos no aparelho. Guarda só o número de cada Pokémon; os dados são
// buscados de novo na primeira visita à tela de batalha, com a vida cheia.
// O adversário da campanha não passa por aqui, então não apaga o Time 2.

const TEAMS_KEY = 'pokedexTeams';
const storedTeams = readJSON(TEAMS_KEY, {});
const savedTeams = {
    team1: Array.isArray(storedTeams.team1) ? storedTeams.team1 : [],
    team2: Array.isArray(storedTeams.team2) ? storedTeams.team2 : [],
};
let teamsRestored = false;

const persistTeams = () => writeJSON(TEAMS_KEY, savedTeams);

// Descarta qualquer carga em andamento pra esse time: quem estava buscando
// compara a versão antes de gravar o resultado.
const invalidateTeam = (team) => {
    team.version += 1;
    team.ready = Promise.resolve();
    return team.version;
};

const rememberFighter = (team, id) => {
    const list = savedTeams[team.key];
    // Time salvo cheio mas com vaga na tela: sai o primeiro que não carregou.
    if (list.length >= MAX_TEAM_SIZE) {
        const missing = list.findIndex((savedId) => !team.roster.some((f) => f.id === savedId));
        list.splice(Math.max(0, missing), 1);
    }
    list.push(id);
    persistTeams();
};

const forgetTeams = () => {
    savedTeams.team1 = [];
    savedTeams.team2 = [];
    persistTeams();
};

const showTeam = (side) => {
    const active = getActive(side.team);
    if (active) {
        renderFighterCard(side.card, active);
    } else {
        side.card.innerHTML = `<p class="fighter-placeholder" data-i18n="battle.placeholder">${t('battle.placeholder')}</p>`;
        side.card.style.removeProperty('--type');
    }
    renderRosterStrip(side.strip, side.team);
    updateFightButtonState();
};

const restoreTeam = (side) => {
    const { team } = side;
    const version = invalidateTeam(team);
    const ids = [...savedTeams[team.key]];
    team.roster = [];
    team.activeIndex = 0;
    showTeam(side);
    if (ids.length === 0) return;

    side.card.innerHTML = `<p class="fighter-placeholder">${t('battle.loadingFighter')}</p>`;
    team.ready = (async () => {
        // quem falhar (sem internet, por exemplo) fica salvo pra próxima vez
        const fighters = await Promise.all(ids.map((id) => fetchFighter(id).catch(() => null)));
        if (version !== team.version) return;
        team.roster = fighters.filter(Boolean);
        showTeam(side);
    })();
};

const restoreSavedTeams = () => {
    if (teamsRestored) return;
    teamsRestored = true;
    battleSides.forEach(restoreTeam);
};
