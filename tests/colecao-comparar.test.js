const { suite } = require('./support/harness');

suite('Coleção e comparar', (test) => {
  // coleção
  test('abrir o app no menu não marca nada como visto', async ({p,w,eq,U}) => {
    await p.goto(U); await w(()=>document.querySelector('.pokemon_name').textContent==='bulbasaur'); eq(await p.evaluate(()=>readJSON('pokedexViewedIds',[])),[],'vistos'); });
  test('abrir a Pokédex marca o Pokémon mostrado', async ({p,w,eq,U}) => {
    await p.goto(U); await w(()=>document.querySelector('.pokemon_name').textContent==='bulbasaur'); await p.click('#goPokedex'); eq(await p.evaluate(()=>readJSON('pokedexViewedIds',[])),[1],'vistos'); });
  test('coleção mostra vistos com nome e não vistos em silhueta sem nome', async ({p,w,eq,screen,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexViewedIds','[1,3]'));
    await p.goto(U); await p.click('#goCollection'); eq(await p.evaluate(()=>location.hash),'#colecao','hash');
    await w(()=>document.querySelector('.dex-cell.seen .dex-name')?.textContent==='Bulbasaur');
    eq(await p.locator('.dex-cell').count(),151,'encaixes'); eq(await p.locator('.dex-cell.seen').count(),2,'vistos');
    eq((await p.textContent('#collectionTotal')).includes('2'),true,'total');
    eq(/ivysaur/i.test(await p.innerHTML('#collectionScreen')),false,'nome de não visto vazou');
    eq(await p.$eval('.dex-cell.unseen img',e=>getComputedStyle(e).filter),'brightness(0)','silhueta');
    await p.locator('.dex-cell.unseen').first().click(); eq(await screen(),'collectionScreen','não clicável');
    await p.click('.dex-cell.seen[data-id="3"]'); await w(()=>document.querySelector('.pokemon_name').textContent==='venusaur');
    eq(await p.evaluate(()=>location.hash),'#pokedex/3','abre'); await p.goBack(); eq(await screen(),'collectionScreen','voltar'); });
  test('aba de geração troca o intervalo', async ({p,eq,U}) => {
    await p.goto(U+'#colecao'); await p.click('#collectionGenTabs >> text=Johto'); eq(await p.locator('.dex-cell').count(),100,'johto');
    eq(await p.locator('.dex-cell').first().getAttribute('data-id'),'152','primeiro'); });
  test('vistos corrompidos não quebram o app', async ({p,eq,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexViewedIds','{"a":1}'));
    await p.goto(U+'#colecao'); eq(await p.locator('.dex-cell').count(),151,'encaixes'); eq(await p.locator('.dex-cell.seen').count(),0,'vistos'); });
  test('falha nos nomes oferece tentar de novo', async ({p,w,eq,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexViewedIds','[4]'));
    await p.route('**/api/v2/pokemon-species?limit=1025', r=>r.abort()); await p.goto(U+'#colecao'); await w(()=>!document.getElementById('collectionError').hidden);
    eq(await p.locator('.dex-cell.seen').count(),1,'segue mostrando');
    await p.unroute('**/api/v2/pokemon-species?limit=1025'); await p.click('#collectionRetry'); await w(()=>document.querySelector('.dex-name')?.textContent==='Charmander');
    eq(await p.isVisible('#collectionError'),false,'erro some'); });
  test('coleção acompanha o idioma', async ({p,eq,U}) => {
    await p.goto(U+'#colecao'); const a=await p.textContent('#collectionTotal'); await p.evaluate(()=>setLang('en')); eq(/seen/.test(await p.textContent('#collectionTotal')) && a!==await p.textContent('#collectionTotal'),true,'en'); });
  // comparar
  test('botão Comparar abre com o Pokémon atual', async ({p,w,eq,name_,U}) => {
    await p.goto(U+'#pokedex/25'); await name_('pikachu'); await p.click('#btnCompare'); eq(await p.evaluate(()=>location.hash),'#comparar/25','hash');
    await w(()=>document.querySelector('#compareSide0 .compare-name')?.textContent==='Pikachu'); });
  test('dois lados: totais, destaque e vantagem de tipo', async ({p,w,eq,U}) => {
    await p.goto(U+'#comparar/25/95'); await w(()=>document.querySelector('#compareAdvantage p'));
    eq(await p.$$eval('.compare-total .compare-value',e=>e.map(x=>x.textContent)),['320','385'],'totais');
    eq(await p.$$eval('.compare-row[data-stat="spd"] .compare-value',e=>e.map(x=>[x.textContent,x.classList.contains('win')])),[['90',true],['70',false]],'velocidade');
    const t=await p.$$eval('#compareAdvantage p',e=>e.map(x=>x.textContent));
    eq([t[0].includes('×0'),t[1].includes('×2')],[true,true],'vantagem '+t.join(' | ')); });
  test('busca atualiza o link sem encher o histórico; não encontrado preserva o outro', async ({p,w,eq,U}) => {
    await p.goto(U+'#comparar/25'); await w(()=>document.querySelector('#compareSide0 .compare-name')); const len=await p.evaluate(()=>history.length);
    await p.fill('#compareInput1','Onix'); await p.press('#compareInput1','Enter'); await w(()=>location.hash==='#comparar/25/95'); eq(await p.evaluate(()=>history.length),len,'histórico');
    await p.fill('#compareInput1','zzzz'); await p.press('#compareInput1','Enter'); await w(()=>/Não encontrado/.test(document.getElementById('compareSide1').textContent));
    eq(await p.textContent('#compareSide0 .compare-name'),'Pikachu','outro lado'); eq(await p.evaluate(()=>location.hash),'#comparar/25','hash'); });
  test('endereço com lixo avisa sem quebrar', async ({p,w,eq,U}) => {
    await p.goto(U+'#comparar/%3Cx%3E/999999'); await w(()=>[0,1].every(i=>/Não encontrado/.test(document.getElementById('compareSide'+i).textContent))); });
  test('duas buscas seguidas: vale a última', async ({p,w,eq,U}) => {
    await p.route('**/api/v2/pokemon/pikachu', async r=>{ await new Promise(s=>setTimeout(s,2500)); r.continue(); });
    await p.goto(U+'#comparar'); await p.fill('#compareInput0','pikachu'); await p.press('#compareInput0','Enter'); await p.fill('#compareInput0','onix'); await p.press('#compareInput0','Enter');
    await p.waitForTimeout(5000); eq(await p.textContent('#compareSide0 .compare-name'),'Onix','nome'); });
  test('comparar não marca como visto e acompanha o idioma', async ({p,w,eq,U}) => {
    await p.goto(U+'#comparar/25/95'); await w(()=>document.querySelector('#compareAdvantage p')); eq(await p.evaluate(()=>readJSON('pokedexViewedIds',[])),[],'vistos');
    await p.evaluate(()=>setLang('en')); await w(()=>/Speed/.test(document.getElementById('compareStats').textContent) && /Electric/.test(document.getElementById('compareSide0').textContent) && /no effect/i.test(document.getElementById('compareAdvantage').textContent)); });
});
