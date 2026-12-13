// Modo Campanha: uma sequência fixa de "arenas" pra desafiar com o time 1
// montado na tela de Batalha. Reaproveita toda a engine de luta existente
// em battle.js (fetchFighter, runBattle, endBattle) — só troca quem entra
// no time 2 e escuta o evento pokedex:battleEnd pra avançar de estágio.

const CAMPAIGN_STAGES = [
    { nameKey: 'campaign.stage1Name', team: ['bulbasaur', 'oddish', 'bellsprout'] },
    { nameKey: 'campaign.stage2Name', team: ['squirtle', 'poliwag', 'horsea'] },
    { nameKey: 'campaign.stage3Name', team: ['pikachu', 'magnemite', 'voltorb'] },
    { nameKey: 'campaign.stage4Name', team: ['charmander', 'growlithe', 'ponyta'] },
    { nameKey: 'campaign.stage5Name', team: ['gyarados', 'alakazam', 'gengar', 'dragonite'] },
];

const battleModeButtons = {
    free: document.getElementById('battleModeFree'),
    campaign: document.getElementById('battleModeCampaign'),
    capture: document.getElementById('battleModeCapture'),
};
const capturePanel = document.getElementById('capturePanel');
const sideTwoName = document.getElementById('sideTwoName');
const fighter2Controls = document.getElementById('fighter2Controls');
const fighter2ControlsFilters = document.getElementById('fighter2Controls-filters');
const campaignPanel = document.getElementById('campaignPanel');
const campaignStageLabel = document.getElementById('campaignStageLabel');
const campaignRestartButton = document.getElementById('campaignRestart');
const campaignRetryButton = document.getElementById('campaignRetry');

const CAMPAIGN_STAGE_KEY = 'pokedexCampaignStage';
let campaignStageIndex = readJSON(CAMPAIGN_STAGE_KEY, 0);

const isCampaignComplete = () => campaignStageIndex >= CAMPAIGN_STAGES.length;

const updateCampaignLabel = () => {
    if (!campaignStageLabel) return;
    if (isCampaignComplete()) {
        campaignStageLabel.textContent = t('campaign.champion');
        return;
    }
    const stage = CAMPAIGN_STAGES[campaignStageIndex];
    campaignStageLabel.textContent = t('campaign.stageLabel', {
        n: campaignStageIndex + 1,
        total: CAMPAIGN_STAGES.length,
        name: t(stage.nameKey),
    });
};

// Carrega o time fixo do estágio atual dentro do time 2, reaproveitando
// exatamente as mesmas funções de render que o picker usa ao adicionar um
// Pokémon manualmente.
const loadCampaignStage = async (index) => {
    const stage = CAMPAIGN_STAGES[index];
    if (!stage || battleInProgress) return;

    const version = invalidateTeam(team2);
    team2.roster = [];
    team2.activeIndex = 0;
    fighter2Card.innerHTML = `<p class="fighter-placeholder">${t('battle.loadingFighter')}</p>`;
    fighter2Card.style.removeProperty('--type');
    roster2Strip.innerHTML = '';
    updateFightButtonState();

    campaignRetryButton.hidden = true;
    const opponents = [];
    for (const name of stage.team) {
        const fighter = await fetchFighter(name).catch(() => null);
        if (version !== team2.version) return; // saiu da campanha ou recarregou
        if (fighter) opponents.push(fighter);
    }

    // a fase só vale contra o time inteiro
    if (opponents.length < stage.team.length) {
        fighter2Card.innerHTML = `<p class="fighter-placeholder" data-i18n="campaign.loadError">${t('campaign.loadError')}</p>`;
        campaignRetryButton.hidden = false;
        return;
    }

    team2.roster = opponents;
    renderFighterCard(fighter2Card, team2.roster[0]);
    renderRosterStrip(roster2Strip, team2);
    updateFightButtonState();
};

// Modos da batalha: Livre, Campanha e Captura. Fora do Livre o Time 2 é
// emprestado ao modo; o time salvo volta na saída.
const setBattleMode = (mode) => {
    if (battleInProgress) return; // trocar de adversário no meio da luta quebraria a luta
    const previous = battleMode;
    battleMode = mode;
    // na captura, com time pronto, já mostra o selvagem ao lado dele
    // a captura abre no selvagem, onde ficam a geração e a procura
    focusTeam(mode === 'capture' ? 2 : 1);
    Object.entries(battleModeButtons).forEach(([name, button]) => button.classList.toggle('active', name === mode));
    fighter2Controls.hidden = mode !== 'free';
    fighter2ControlsFilters.hidden = mode !== 'free';
    campaignPanel.hidden = mode !== 'campaign';
    capturePanel.hidden = mode !== 'capture';
    if (mode !== 'capture') leaveCapture();
    const sideKey = mode === 'capture' ? 'capture.wildLabel' : 'battle.team2Label';
    sideTwoName.dataset.i18n = sideKey;
    sideTwoName.textContent = t(sideKey);
    teamTabs[1].dataset.i18n = sideKey;
    teamTabs[1].textContent = t(sideKey);
    updateCampaignLabel();

    if (mode === 'campaign' && !isCampaignComplete()) loadCampaignStage(campaignStageIndex);
    else if (mode === 'capture') findWild();
    else if (previous !== 'free') restoreTeam(battleSides[1]); // devolve o Time 2 salvo
    updateFightButtonState();
};

Object.entries(battleModeButtons).forEach(([name, button]) => {
    button.addEventListener('click', () => setBattleMode(name));
});

campaignRetryButton.addEventListener('click', () => loadCampaignStage(campaignStageIndex));

if (campaignRestartButton) {
    campaignRestartButton.addEventListener('click', () => {
        if (battleInProgress) return;
        campaignStageIndex = 0;
        writeJSON(CAMPAIGN_STAGE_KEY, campaignStageIndex);
        updateCampaignLabel();
        loadCampaignStage(campaignStageIndex);
    });
}

document.addEventListener('pokedex:battleEnd', (event) => {
    if (battleMode !== 'campaign' || isCampaignComplete()) return;

    if (event.detail.winnerIsTeam1) {
        campaignStageIndex += 1;
        writeJSON(CAMPAIGN_STAGE_KEY, campaignStageIndex);
        logMessage(t('campaign.stageCleared'));
        updateCampaignLabel();
        if (isCampaignComplete()) {
            unlockAchievement('campaign_champion');
        } else {
            loadCampaignStage(campaignStageIndex);
        }
    } else {
        logMessage(t('campaign.defeated'));
        loadCampaignStage(campaignStageIndex); // não retrocede — deixa tentar de novo
    }
});

// Se o usuário resetar os times enquanto está na campanha, recarrega o
// estágio atual em vez de deixar o time 2 vazio.
document.addEventListener('pokedex:teamsReset', () => {
    if (battleMode === 'campaign' && !isCampaignComplete()) loadCampaignStage(campaignStageIndex);
});

document.addEventListener('pokedex:langChange', updateCampaignLabel);

updateCampaignLabel();
