// Analisar time: quais tipos de ataque pegam mais membros fracos do que
// resistentes, e que tipos ajudariam a cobrir isso. Considera só os tipos.

const teamAnalysis = document.getElementById('teamAnalysis');
let analysisPager = null;
const analyzeButtons = [document.getElementById('analyze1'), document.getElementById('analyze2')];
let analyzedSide = null; // 0, 1 ou nenhum
let analysisRequest = 0;

// null quando a tabela de tipos não pôde ser carregada.
const analyzeRoster = async (roster) => {
    const allTypes = Object.keys(TYPE_COLORS);
    const loaded = await Promise.all(allTypes.map(getTypeDamageRelations));
    if (loaded.some((relations) => !relations)) return null;
    const against = (attack, types) => multiplierFrom(loaded[allTypes.indexOf(attack)], types);

    const threats = allTypes
        .map((type) => ({
            type,
            weak: roster.filter((f) => against(type, f.types) > 1).length,
            resist: roster.filter((f) => against(type, f.types) < 1).length,
        }))
        .filter((entry) => entry.weak > entry.resist)
        .sort((a, b) => (b.weak - b.resist) - (a.weak - a.resist) || b.weak - a.weak);

    // um tipo ajuda quando resiste às ameaças, e atrapalha quando é fraco a elas
    const score = (candidate) => threats.reduce((total, { type, weak }) => {
        const multiplier = against(type, [candidate]);
        if (multiplier < 1) return total + weak;
        return multiplier > 1 ? total - weak : total;
    }, 0);
    const suggestions = allTypes
        .map((type) => ({ type, score: score(type) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((entry) => entry.type);

    return { threats, suggestions };
};

const typeLabel = (type) => `
    <span class="weakness-item">
        <span class="weakness-chip" style="background:${getTypeGradient(type)}" aria-hidden="true">${getTypeEnergySVG(type)}</span>
        ${getTypeName(type)}
    </span>`;

const renderAnalysis = async () => {
    const request = ++analysisRequest;
    analyzeButtons.forEach((button, index) => button.setAttribute('aria-expanded', String(index === analyzedSide)));
    teamAnalysis.hidden = analyzedSide === null;
    // ocupa o lugar da arena enquanto aberta
    battleRoot.classList.toggle('analyzing', analyzedSide !== null);
    if (analyzedSide === null) return;

    const { team } = battleSides[analyzedSide];
    const title = `<h3>${t('team.title', { label: t(`battle.team${analyzedSide + 1}Label`) })}</h3>`;
    const close = `<button type="button" class="key key-small" id="analysisClose">‹ ${t('team.close')}</button>`;
    const show = (body) => {
        teamAnalysis.innerHTML = close + title + body;
        const list = teamAnalysis.querySelector('.threat-list');
        analysisPager?.destroy();
        analysisPager = list ? createPager(list) : null;
    };

    if (team.roster.length === 0) {
        show(`<p>${t('team.empty')}</p>`);
        return;
    }
    show(`<p>${t('common.loading')}</p>`);
    const result = await analyzeRoster(team.roster);
    if (request !== analysisRequest) return;

    if (!result) {
        show(`<p>${t('team.error')}</p><button type="button" class="key key-small" id="analysisRetry">${t('collection.retry')}</button>`);
        return;
    }
    if (result.threats.length === 0) {
        show(`<p>${t('team.none')}</p>`);
        return;
    }
    const rows = result.threats.map(({ type, weak, resist }) => `
        <li class="threat-row" data-type="${type}">${typeLabel(type)}<span>${t('team.counts', { weak, resist })}</span></li>`).join('');
    const suggestions = result.suggestions.length === 0 ? '' : `
        <div class="suggestions">
            <span>${t('team.suggest')}</span>
            ${result.suggestions.map((type) => `<span class="suggestion" data-type="${type}">${typeLabel(type)}</span>`).join('')}
        </div>`;
    show(`<ul class="threat-list fill">${rows}</ul>${suggestions}`);
};

analyzeButtons.forEach((button, index) => button.addEventListener('click', () => {
    analyzedSide = analyzedSide === index ? null : index;
    renderAnalysis();
}));

const closeAnalysis = () => {
    analyzedSide = null;
    renderAnalysis();
};

teamAnalysis.addEventListener('click', (event) => {
    if (event.target.closest('#analysisClose')) closeAnalysis();
    if (event.target.closest('#analysisRetry')) renderAnalysis();
});

// o painel acompanha mudanças no time mostrado
battleSides.forEach((side, index) => {
    new MutationObserver(() => {
        if (analyzedSide === index && !battleInProgress) renderAnalysis();
    }).observe(side.strip, { childList: true });
});

document.addEventListener('pokedex:langChange', renderAnalysis);
