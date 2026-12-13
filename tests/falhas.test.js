// Rede lenta ou falhando, e ações que se atropelam.
const { suite } = require('./support/harness');
const { F, setTeams, start } = require('./support/battle');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const api = (pattern) => new RegExp(`/api/v2/${pattern}$`);
const slow = (p, pattern, ms) => p.route(api(pattern), async (route) => { await wait(ms); await route.continue().catch(() => {}); });
const names = (p, team) => p.evaluate((i) => [team1, team2][i - 1].roster.map((f) => f.name), team);
const send = (p, team, name) => p.evaluate(([i, n]) => {
    const input = document.getElementById(`fighter${i}Input`);
    input.value = n;
    input.form.requestSubmit();
}, [team, name]);

suite('Falhas de rede e corridas', (test) => {
test('Pokémon pedido durante a carga do time salvo não vai parar na campanha', async ({ p, w, eq, U }) => {
    await p.addInitScript(() => localStorage.setItem('pokedexTeams', '{"team1":[],"team2":[95]}'));
    await slow(p, 'pokemon/95', 7000);
    await p.goto(U + '#batalha'); await send(p, 2, 'eevee'); await p.click('#battleModeCampaign');
    await w(() => team2.roster.length === 3); await wait(9000);
    eq(await names(p, 2), ['bulbasaur', 'oddish', 'bellsprout'], 'adversário');
    eq(await p.evaluate(() => savedTeams.team2), [95], 'salvo'); });
test('Pokémon pedido durante a carga não volta depois de reiniciar', async ({ p, eq, U }) => {
    await p.addInitScript(() => { if (!sessionStorage.seeded) { localStorage.setItem('pokedexTeams', '{"team1":[],"team2":[95]}'); sessionStorage.seeded = 1; } });
    await slow(p, 'pokemon/95', 4000);
    await p.goto(U + '#batalha'); await send(p, 2, 'eevee'); await p.click('#resetTeamsButton'); await wait(8000);
    eq([await names(p, 2), await p.evaluate(() => savedTeams.team2)], [[], []], 'vazio'); });
test('Pokémon que chega com a luta começada não entra', async ({ p, eq, U }) => {
    await setTeams(p, U, [F('a', ['fire'])], [F('b', ['water'])]); await slow(p, 'pokemon/eevee', 4000);
    await send(p, 2, 'eevee'); await start(p); await wait(8000);
    eq(await names(p, 2), ['b'], 'time'); });
test('pedidos simultâneos não passam de seis no time', async ({ p, eq, U }) => {
    await setTeams(p, U, [F('a', ['fire'])], ['b', 'c', 'd', 'e', 'f'].map((n) => F(n, ['water'])));
    await slow(p, 'pokemon/(eevee|pidgey)', 3000);
    await send(p, 2, 'eevee'); await send(p, 2, 'pidgey'); await wait(8000);
    eq((await names(p, 2)).length, 6, 'tamanho'); });
test('campanha não libera a luta com o time adversário incompleto', async ({ p, w, eq, U }) => {
    await p.route(api('pokemon/(oddish|43)'), (r) => r.abort());
    await p.goto(U + '#batalha'); await p.click('#battleModeCampaign'); await p.waitForSelector('#campaignRetry', { state: 'visible' });
    eq([await names(p, 2), await p.isDisabled('#fightButton')], [[], true], 'bloqueada');
    eq(/Não foi possível carregar/.test(await p.textContent('#fighter2Card')), true, 'aviso');
    await p.unroute(api('pokemon/(oddish|43)')); await p.click('#campaignRetry'); await w(() => team2.roster.length === 3);
    eq(await p.isVisible('#campaignRetry'), false, 'some'); });
for (const [field, value, pattern] of [['Type', 'fire', 'type/fire'], ['Gen', '3', 'generation/3']]) {
    test(`filtro ${field} volta a funcionar depois de uma falha de rede`, async ({ p, w, U }) => {
        await p.goto(U + '#batalha'); await p.route(api(pattern), (r) => r.abort());
        await p.click('#filtersToggle1'); await p.selectOption(`#fighter1${field}`, value); await p.click('#fighter1Random');
        await w(() => /Nenhum/.test(document.getElementById('battleLog').textContent));
        await p.unroute(api(pattern)); await p.click('#fighter1Random');
        await w(() => document.querySelectorAll('#roster1Strip img').length === 1); });
}
test('sem os dados de tipo, Fraquezas avisa em vez de inventar', async ({ p, w, eq, name_, U }) => {
    await p.route(api('type/flying'), (r) => r.abort());
    await p.goto(U + '#pokedex/6'); await name_('charizard'); await p.click('[data-tab=weaknesses]');
    await p.waitForSelector('#weaknessRetry');
    eq(await p.locator('#extraPanelWeaknesses .weakness-item').count(), 0, 'sem tabela parcial');
    await p.unroute(api('type/flying')); await p.click('#weaknessRetry'); await w(() => document.querySelector('#extraPanelWeaknesses .weakness-item')); });
test('uma falha atrasada não apaga os dados de tipo já carregados', async ({ p, eq, name_, U }) => {
    await p.goto(U); await name_('bulbasaur');
    let calls = 0;
    await p.route(api('type/water'), async (r) => { calls += 1; if (calls === 1) return r.continue(); await wait(5000); return r.abort(); });
    eq(await p.evaluate(async () => { await Promise.all([getTypeDamageRelations('water'), getTypeDamageRelations('water')]); return Boolean(typeDamageRelationsCache.water); }), true, 'cache'); });
test('chute que atravessa a meia-noite é descartado', async ({ p, w, eq, U }) => {
    await p.clock.setFixedTime(new Date('2026-12-03T23:59:00')); await p.goto(U + '#dia'); await p.waitForSelector('#dailyInput:not([disabled])', { timeout: 25000 });
    const guess = await p.evaluate(async () => (await getSpeciesList()).find((s) => s.id !== dailyId(dayKey()) && s.id !== dailyId('2026-12-04')));
    await slow(p, `pokemon/${guess.id}`, 5000);
    await p.fill('#dailyInput', guess.name); await p.click('#dailyForm button');
    await p.clock.setFixedTime(new Date('2026-12-04T00:01:00')); await p.evaluate(() => { rollOverIfNewDay(); });
    await wait(8000); await w(() => !dailyScreen.dataset.busy);
    eq(await p.evaluate(() => readJSON('pokedexDaily', { guesses: [] }).guesses.length), 0, 'nada gravado');
    eq(await p.locator('#dailyGuesses li').count(), 0, 'dia novo limpo'); });
test('rodada antiga do quiz não substitui a nova', async ({ p, w, eq, name_, U }) => {
    await p.goto(U); await name_('bulbasaur');
    await p.evaluate(() => { const values = [0.1, 0.5]; Math.random = () => values.shift() ?? 0.5; });
    await slow(p, 'pokemon/103', 5000);
    await p.click('#goQuiz'); await p.click('#quizModeSound'); await w(() => currentAnswer);
    const answer = await p.evaluate(() => currentAnswer); await wait(8000);
    eq(await p.evaluate(() => currentAnswer), answer, 'resposta'); });
test('o grito do quiz não toca depois de sair da tela', async ({ p, eq, name_, U }) => {
    await p.addInitScript(() => { window.played = []; HTMLMediaElement.prototype.play = function play() { played.push(this.src); return Promise.resolve(); }; });
    await p.goto(U + '#quiz'); await p.waitForFunction(() => currentAnswer);
    await slow(p, 'pokemon/\\d+', 3000);
    await p.evaluate(() => { played.length = 0; }); await p.click('#quizModeSound'); await p.click('#quizScreen [data-back]'); await wait(6000);
    eq(await p.evaluate(() => played.filter((src) => /cries/.test(src))), [], 'silêncio'); });
test('Enter envia mesmo quando o navegador o engole no campo com sugestões', async ({ p, w, eq, U }) => {
    await p.goto(U + '#batalha');
    await p.evaluate(() => { document.getElementById('fighter1Input').addEventListener('keydown', (e) => e.preventDefault()); });
    await p.fill('#fighter1Input', 'pikachu'); await p.press('#fighter1Input', 'Enter');
    await w(() => team1.roster.length === 1); });
test('Enter normal envia uma vez só', async ({ p, w, eq, U }) => {
    await p.goto(U + '#batalha');
    await p.evaluate(() => { window.sent = 0; document.getElementById('fighter1Form').addEventListener('submit', () => { sent += 1; }); });
    await p.fill('#fighter1Input', 'pikachu'); await p.press('#fighter1Input', 'Enter');
    await w(() => team1.roster.length === 1); await wait(500);
    eq(await p.evaluate(() => sent), 1, 'envios'); });
});
