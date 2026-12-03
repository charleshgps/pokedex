const { suite } = require('./support/harness');

suite('Navegação, tipos e times salvos', (test) => {
  test('voltar retorna ao menu e avançar volta à tela', async ({p,screen,eq,U}) => {
    await p.goto(U); await p.click('#goBattle'); eq(await p.evaluate(()=>location.hash), '#batalha', 'hash');
    await p.goBack(); eq(await screen(), 'menuScreen', 'voltar'); await p.goForward(); eq(await screen(), 'battleScreen', 'avançar'); });
  test('todas as telas têm endereço que abre direto', async ({p,screen,eq,U}) => {
    for (const [h,id] of [['#batalha','battleScreen'],['#quiz','quizScreen'],['#conquistas','achievementsScreen'],['#hall','hallOfFameScreen'],['#pokedex','pokedexScreen'],['#nada','menuScreen']]) {
      await p.goto('about:blank'); await p.goto(U+h); eq(await screen(), id, h); } });
  test('link de Pokémon abre direto nele', async ({p,screen,eq,name_,U}) => {
    await p.goto(U+'#pokedex/25'); eq(await screen(),'pokedexScreen','tela'); await name_('pikachu'); });
  test('próximo atualiza o endereço sem encher o histórico', async ({p,screen,eq,name_,U}) => {
    await p.goto(U); await p.click('#goPokedex'); await name_('bulbasaur'); eq(await p.evaluate(()=>location.hash),'#pokedex/1','ao entrar');
    const len = await p.evaluate(()=>history.length); await p.click('.btn-next'); await name_('ivysaur'); await p.click('.btn-next'); await name_('venusaur');
    eq(await p.evaluate(()=>location.hash),'#pokedex/3','hash'); eq(await p.evaluate(()=>history.length), len, 'histórico');
    await p.goBack(); eq(await screen(),'menuScreen','voltar'); await p.goForward(); await name_('venusaur'); });
  test('Pokémon carregado fora da Pokédex não muda o endereço', async ({p,w,eq,U}) => {
    await p.goto(U); await w(()=>document.querySelector('.pokemon_name').textContent==='bulbasaur'); eq(await p.evaluate(()=>location.hash),'','menu'); });
  test('botão Menu leva ao menu', async ({p,screen,eq,U}) => {
    await p.goto(U+'#quiz'); await p.click('#quizScreen [data-back]'); eq(await screen(),'menuScreen','tela'); eq(await p.evaluate(()=>location.hash),'','hash'); });
  test('tipos traduzidos no filtro, símbolos e fraquezas', async ({p,w,eq,name_,add,U}) => {
    await p.goto(U+'#pokedex/6'); await name_('charizard');
    eq(await p.getAttribute('.pokemon_type0','title'),'Fogo','símbolo');
    await p.click('[data-tab=weaknesses]'); await w(()=>document.querySelector('#extraPanelWeaknesses .weakness-item'));
    const txt = await p.textContent('#extraPanelWeaknesses'); if (!/Pedra/.test(txt) || !/Água/.test(txt)) throw new Error('nomes ausentes nas fraquezas');
    eq(await p.$eval('#fighter1Type option[value=fire]', e=>e.textContent),'Fogo','filtro');
    await p.goto(U+'#batalha'); await add(1,'pikachu'); eq(await p.getAttribute('#fighter1Card .type-badge','title'),'Elétrico','card');
    await p.evaluate(()=>setLang('en'));
    eq(await p.$eval('#fighter1Type option[value=fire]', e=>e.textContent),'Fire','filtro en');
    eq(await p.getAttribute('#fighter1Card .type-badge','title'),'Electric','card en');
    eq(await p.getAttribute('#fighter1Card .type-badge','aria-label'),'Electric','aria en');
    await w(()=>document.querySelector('.pokemon_type0').title==='Fire'); });
  test('times voltam ao reabrir, na ordem e com vida cheia', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu'); await add(1,'eevee'); await add(2,'onix');
    await p.reload(); await w(()=>document.querySelectorAll('#roster1Strip img').length===2 && document.querySelectorAll('#roster2Strip img').length===1);
    eq(await roster(1),['pikachu','eevee'],'time 1'); eq(await roster(2),['onix'],'time 2');
    eq(await p.textContent('#fighter1Card .hp-text'),'105 / 105 HP','vida'); eq(await p.isEnabled('#fightButton'),true,'lutar'); });
  test('reiniciar times apaga o salvo', async ({p,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu'); await p.click('#resetTeamsButton'); await p.reload(); await p.waitForTimeout(2500); eq(await roster(1),[],'time 1'); });
  test('campanha não substitui o Time 2 salvo', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(2,'onix'); await p.click('#battleModeCampaign'); await w(()=>document.querySelectorAll('#roster2Strip img').length===3);
    await p.click('#battleModeFree'); await w(()=>document.querySelectorAll('#roster2Strip img').length===1); eq(await roster(2),['onix'],'ao voltar ao livre');
    await p.click('#battleModeCampaign'); await w(()=>document.querySelectorAll('#roster2Strip img').length===3); await p.reload();
    await w(()=>document.querySelectorAll('#roster2Strip img').length===1); eq(await roster(2),['onix'],'ao reabrir'); });
  test('sair da campanha no meio da carga não mistura os times', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(2,'onix'); await p.click('#battleModeCampaign'); await p.click('#battleModeFree'); await p.waitForTimeout(6000); eq(await roster(2),['onix'],'time 2'); });
  test('Pokémon que não carrega continua salvo', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu'); await add(1,'eevee');
    await p.route('**/api/v2/pokemon/133', r=>r.abort()); await p.reload(); await w(()=>document.querySelectorAll('#roster1Strip img').length===1);
    await add(1,'onix'); await p.unroute('**/api/v2/pokemon/133'); await p.reload(); await w(()=>document.querySelectorAll('#roster1Strip img').length===3);
    eq(await roster(1),['pikachu','eevee','onix'],'time 1'); });
  test('adicionar durante a restauração não perde ninguém', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu');
    await p.route('**/api/v2/pokemon/25', async r=>{ await new Promise(s=>setTimeout(s,2500)); r.continue(); });
    await p.reload(); await p.fill('#fighter1Input','onix'); await p.press('#fighter1Input','Enter');
    await w(()=>document.querySelectorAll('#roster1Strip img').length===2); eq(await roster(1),['pikachu','onix'],'ordem'); });
  test('trocar de modo durante a luta é ignorado', async ({p,w,eq,add,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu'); await add(2,'onix'); await p.click('#fightButton');
    await p.click('#battleModeCampaign'); eq(await p.isVisible('#campaignPanel'), false, 'painel');
    await w(()=>/venceu/.test(document.getElementById('battleLog').textContent)); });
});
