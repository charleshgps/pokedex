const { suite } = require('./support/harness');

// Alguns Pokémon têm formas: a espécie "deoxys" é o Pokémon "deoxys-normal".
suite('Nomes de Pokémon com formas', (test) => {
test('a Pokédex encontra pelo nome da espécie e mostra o nome curto', async ({ p, name_, U }) => {
    await p.goto(U + '#pokedex/25'); await name_('pikachu');
    await p.fill('.input_search', 'Deoxys'); await p.press('.input_search', 'Enter'); await name_('deoxys');
    await p.fill('.input_search', 'giratina-altered'); await p.press('.input_search', 'Enter'); await name_('giratina'); });
test('um nome que não existe continua não encontrado', async ({ p, w, name_, U }) => {
    await p.goto(U + '#pokedex/25'); await name_('pikachu');
    await p.fill('.input_search', 'naoexiste'); await p.press('.input_search', 'Enter');
    await w(() => document.querySelector('.pokemon-stage.not-found')); });
test('a batalha aceita o nome da espécie', async ({ p, add, roster, eq, U }) => {
    await p.goto(U + '#batalha'); await add(1, 'deoxys'); await add(1, 'Giratina'); await add(1, 'charizard-mega-x');
    eq(await roster(1), ['deoxys', 'giratina', 'charizard-mega-x'], 'time'); });
test('comparar aceita o nome da espécie', async ({ p, w, eq, U }) => {
    await p.goto(U + '#comparar/shaymin/deoxys');
    await w(() => document.querySelectorAll('.compare-name').length === 2);
    eq(await p.$$eval('.compare-name', (e) => e.map((x) => x.textContent)), ['Shaymin', 'Deoxys'], 'nomes'); });
test('listas e sugestões usam o nome curto e mantêm as formas especiais', async ({ p, eq, U }) => {
    await p.goto(U + '#batalha');
    const r = await p.evaluate(async () => {
        const names = async (filters) => (await getFilteredCandidates(filters)).map((c) => c.name);
        const all = await names({});
        const psychic = await names({ type: 'psychic' });
        const fire = await names({ type: 'fire' });
        return [all.includes('deoxys'), all.includes('deoxys-normal'), psychic.includes('deoxys'), psychic.includes('deoxys-normal'), fire.includes('charizard-mega-x')];
    });
    eq(r, [true, false, true, false, true], 'listas'); });
test('o quiz aceita o nome curto como resposta', async ({ p, w, eq, U }) => {
    await p.goto(U);
    await p.evaluate(() => { Math.random = () => (386 - 0.5) / MAX_QUIZ_POKEMON; });
    await p.click('#goQuiz'); await w(() => currentAnswer);
    await p.fill('#quizInput', 'deoxys'); await p.press('#quizInput', 'Enter');
    eq(await p.textContent('#quizScore'), '1', 'ponto'); });
test('favorito salvo com o nome antigo aparece com o nome curto', async ({ p, w, eq, U }) => {
    await p.addInitScript(() => localStorage.setItem('pokedexFavorites', '[{"id":386,"name":"deoxys-normal","sprite":""}]'));
    await p.goto(U + '#pokedex/25'); await p.click('[data-tab=favorites]'); await w(() => document.querySelector('.favorite-item'));
    await w(() => document.querySelector('.favorite-item span').textContent === '#386 Deoxys'); });
});
