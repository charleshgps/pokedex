const { suite } = require('./support/harness');
const { F, M, setTeams, start, turn, hp, log } = require('./support/battle');

// o nome da espécie nem sempre é o nome do Pokémon (deoxys x deoxys-normal): o app usa o curto
const randomPicks = async ({ p, w, roster, eq, U }, filters, species) => {
    await p.goto(U + '#batalha');
    await p.click('#filtersToggle1');
    for (const [field, value] of Object.entries(filters)) await p.selectOption(`#fighter1${field}`, value);
    await p.evaluate(async (species) => {
        const list = await getFilteredCandidates(currentFilters(battleSides[0]));
        const index = list.findIndex((c) => c.name === species || c.name.startsWith(`${species}-`));
        if (index < 0) throw new Error(`${species} fora da lista`);
        Math.random = () => (index + 0.5) / list.length;
    }, species);
    await p.click('#fighter1Random');
    await w(() => document.querySelectorAll('#roster1Strip img').length === 1);
    eq((await roster(1))[0].startsWith(species), true, 'sorteado');
};

suite('Batalha jogável e análise do time', (test) => {
  test('padrão é automática; escolhas ficam salvas', async ({p,eq,U}) => {
    await p.goto(U+'#batalha'); eq(await p.getAttribute('#battleStyleAuto','aria-pressed'),'true','auto'); eq(await p.isVisible('#difficultyRow'),false,'escondida');
    await p.click('#battleStylePlay'); eq(await p.getAttribute('#level-medium','aria-pressed'),'true','médio'); await p.click('#level-hard'); await p.reload();
    eq([await p.getAttribute('#battleStylePlay','aria-pressed'),await p.getAttribute('#level-hard','aria-pressed')],['true','true'],'salvas'); });
  test('dificuldade salva inválida cai em médio', async ({p,eq,U}) => {
    await p.addInitScript(()=>{localStorage.setItem('pokedexDifficulty','"impossivel"');localStorage.setItem('pokedexBattleStyle','"play"')}); await p.goto(U+'#batalha'); eq(await p.getAttribute('#level-medium','aria-pressed'),'true','médio'); });
  test('automática continua funcionando', async ({p,w,eq,U}) => {
    await setTeams(p,U,[F('forte',['fire'],{hp:100})],[F('fraco',['water'],{hp:1})]); await p.click('#fightButton'); await w(()=>/venceu/.test(document.getElementById('battleLog').textContent)); eq(await p.isVisible('#playPanel'),false,'sem painel'); });
  test('eu jogo: golpe causa dano nos dois lados e controles de montagem somem', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'],{moves:[M('Um','normal',40),M('Dois','fire',40),M('Tres','water',40),M('Quatro','grass',40)]})],[F('b',['water'])]); await start(p);
    eq(await p.locator('#playPanel .move-btn').count(),4,'golpes'); eq(await p.isVisible('#fighter1Input'),false,'busca'); eq(await p.isVisible('#fightButton'),false,'lutar'); eq(await p.isDisabled('#level-hard'),true,'travada');
    await turn(p); const h=await hp(p); eq([h[0][0]<300,h[1][0]<300],[true,true],'dano '+JSON.stringify(h)); eq(await p.isVisible('#playPanel'),true,'segue'); });
  test('aviso de efeito aparece no fácil e some no difícil', async ({p,eq,U}) => {
    const a=[F('a',['fire'],{moves:[M('Agua','water',40),M('Raio','electric',40),M('Chama','fire',40)]})], b=[F('b',['fire','ground'])];
    await setTeams(p,U,a,b); await start(p,'easy'); const t=await p.$$eval('#playPanel .move-btn',e=>e.map(x=>x.querySelector('.move-hint')?.textContent||''));
    eq([t[0].includes('forte'),t[1].includes('sem efeito'),t[2].includes('fraco')],[true,true,true],'dicas '+t);
    await p.click('#playForfeit'); await p.click('#level-hard'); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])'); eq(await p.locator('#playPanel .move-hint').count(),0,'difícil'); });
  test('troca gasta o turno e quem entra leva o golpe', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'],{spd:99}),F('reserva',['fire'])],[F('b',['water'])]); await start(p); await turn(p,'#playPanel .switch-btn >> nth=0');
    const h=await hp(p); eq([h[0][0],h[0][1]<300,h[1][0]],[300,true,300],'hp '+JSON.stringify(h)); eq(await p.evaluate(()=>team1.activeIndex),1,'ativo'); });
  test('desmaio pede a próxima escolha sem gastar turno', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'],{hp:1,spd:1}),F('reserva',['fire'])],[F('b',['water'],{spd:99})]); await start(p); await turn(p);
    eq(await p.locator('#playPanel .move-btn').count(),0,'sem golpes'); eq((await p.textContent('#playPanel')).includes('desmaiou'),true,'aviso');
    await turn(p,'#playPanel .switch-btn >> nth=0'); const h=await hp(p); eq([h[0][1],h[1][0]],[300,300],'grátis'); eq(await p.locator('#playPanel .move-btn').count(),1,'golpes voltam'); });
  test('vitória conta para Hall e conquistas', async ({p,w,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'],{spd:99})],[F('b',['water'],{hp:1})]); await start(p); await turn(p);
    eq(await p.isVisible('#playPanel'),false,'fechou'); eq(await p.evaluate(()=>[readJSON('pokedexBattleWins',0),readJSON('pokedexHallOfFame',[]).length]),[1,1],'registro'); eq(await p.isVisible('#fightButton'),true,'lutar volta'); eq(await p.isDisabled('#level-hard'),false,'destrava'); });
  test('desistir é derrota e não conta', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'])],[F('b',['water'])]); await start(p); await p.click('#playForfeit');
    eq(await p.isVisible('#playPanel'),false,'fechou'); eq(/desistiu/.test(await log(p)) && /Time 2 venceu/.test(await log(p)),true,'log'); eq(await p.evaluate(()=>[readJSON('pokedexBattleWins',0),readJSON('pokedexHallOfFame',[]).length]),[0,0],'registro'); });
  test('golpe do adversário: difícil usa o mais forte', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['normal'],{hp:200})],[F('b',['normal'],{moves:[M('Forte','normal',90),M('Leve','normal',10)]})]); await start(p,'hard'); await p.evaluate(()=>{Math.random=()=>0.99}); await turn(p);
    eq([/Forte/.test(await log(p)),/Leve/.test(await log(p))],[true,false],'golpe'); });
  test('golpe do adversário: fácil sorteia, médio costuma usar o forte', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['normal'],{hp:200})],[F('b',['normal'],{moves:[M('Forte','normal',90),M('Leve','normal',10)]})]); await start(p,'easy'); await p.evaluate(()=>{Math.random=()=>0.99}); await turn(p);
    eq(/Leve/.test(await log(p)),true,'fácil'); await p.click('#playForfeit'); await p.click('#level-medium'); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])');
    await p.evaluate(()=>{Math.random=()=>0.1}); await turn(p); eq(/Forte/.test(await log(p)),true,'médio'); });
  test('difícil troca quando está em desvantagem; médio não', async ({p,eq,U}) => {
    const a=[F('a',['water'],{moves:[M('Jato','water',40)],hp:200})], b=[F('fogo',['fire'],{hp:200}),F('planta',['grass'],{hp:200})];
    await setTeams(p,U,a,b); await start(p,'medium'); await turn(p); eq(await p.evaluate(()=>team2.activeIndex),0,'médio'); await p.click('#playForfeit');
    await setTeams(p,U,a,b); await p.click('#level-hard'); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])'); await turn(p);
    eq(await p.evaluate(()=>team2.activeIndex),1,'difícil'); const h=await hp(p); eq([h[0][0],h[1][1]<600],[600,true],'troca gasta o turno dele '+JSON.stringify(h)); });
  test('sem tabela de tipos o turno não é gasto', async ({p,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.abort()); await setTeams(p,U,[F('a',['fire'])],[F('b',['water'])]); await p.click('#battleStylePlay'); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])',{timeout:20000});
    await turn(p); eq(await hp(p),[[300],[300]],'hp'); eq(/tabela de tipos/.test(await log(p)),true,'aviso');
    await p.unroute('**/api/v2/type/**'); await turn(p); eq((await hp(p))[1][0]<300,true,'recupera'); });
  test('sem tabela de tipos a automática não trava', async ({p,w,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.abort()); await setTeams(p,U,[F('a',['fire'])],[F('b',['water'])]); await p.click('#fightButton'); await w(()=>/tabela de tipos/.test(document.getElementById('battleLog').textContent)); await w(()=>!document.getElementById('fightButton').disabled); });
  test('toques repetidos valem um turno só', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'],{hp:200})],[F('b',['water'],{hp:200})]); await start(p); await p.evaluate(()=>{const b=document.querySelector('#playPanel .move-btn'); b.click(); b.click(); playTurn({type:'move',index:0});}); await p.waitForTimeout(3500);
    eq(((await log(p)).match(/usou/g)||[]).length,2,'ataques'); });
  test('sair da tela e voltar mantém a luta; idioma acompanha', async ({p,eq,U}) => {
    await setTeams(p,U,[F('a',['fire'])],[F('b',['water'])]); await start(p); await p.evaluate(()=>navigate('menu')); await p.evaluate(()=>navigate('battle'));
    eq(await p.isVisible('#playPanel .move-btn'),true,'segue'); await p.evaluate(()=>setLang('en')); eq([/Forfeit/.test(await p.textContent('#playPanel')),/What will/.test(await p.textContent('#playPanel'))],[true,true],'en'); });
  test('campanha: vitória jogada avança e reiniciar é ignorado na luta', async ({p,w,eq,U}) => {
    await p.goto(U+'#batalha'); await p.click('#battleModeCampaign'); await w(()=>team2.roster.length===3);
    await setTeams(p,U,[F('a',['fire'],{spd:99})],[F('b',['grass'],{hp:1})]); await start(p); await p.evaluate(()=>document.getElementById('campaignRestart').click()); eq(await p.evaluate(()=>team2.roster[0].name),'b','ignorado');
    await turn(p); eq(await p.evaluate(()=>readJSON('pokedexCampaignStage',0)),1,'estágio'); });
  // análise
  test('análise lista ameaças e sugere tipos', async ({p,w,eq,U}) => {
    await setTeams(p,U,[F('a',['fire']),F('c',['fire'])],[F('b',['water'])]); await p.click('#analyze1'); await w(()=>document.querySelector('#teamAnalysis .threat-row'));
    eq((await p.$$eval('#teamAnalysis .threat-row',e=>e.map(x=>x.dataset.type))).sort(),['ground','rock','water'],'ameaças'); eq((await p.textContent('#teamAnalysis .threat-row[data-type="water"]')).replace(/\s+/g,' ').includes('Fracos: 2, resistem: 0'),true,'contagem');
    const s=await p.$$eval('#teamAnalysis .suggestion',e=>e.map(x=>x.dataset.type)); eq([s[0],s.length<=3],['grass',true],'sugestões '+s);
    await p.evaluate(()=>setLang('en')); await w(()=>/Water/.test(document.getElementById('teamAnalysis').textContent));
    await p.click('#analysisClose'); eq(await p.isVisible('#teamAnalysis'),false,'fecha'); });
  test('análise: time vazio, atualização e sem ameaças', async ({p,w,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.fulfill({json:{damage_relations:{double_damage_to:[],half_damage_to:[],no_damage_to:[],double_damage_from:[],half_damage_from:[],no_damage_from:[]}}}));
    await p.goto(U+'#batalha'); await p.click('#analyze1'); await w(()=>/Monte o time/.test(document.getElementById('teamAnalysis').textContent));
    await setTeams(p,U,[F('a',['normal'])],[F('b',['water'])]); await w(()=>/Nenhum tipo de ataque/.test(document.getElementById('teamAnalysis').textContent)); });
  test('análise: falha oferece tentar de novo', async ({p,w,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.abort()); await setTeams(p,U,[F('a',['fire'])],[F('b',['water'])]); await p.click('#analyze1'); await w(()=>document.querySelector('#analysisRetry'));
    await p.unroute('**/api/v2/type/**'); await p.click('#analysisRetry'); await w(()=>document.querySelector('#teamAnalysis .threat-row')); });
test('aleatório por geração carrega quem tem formas (Deoxys)', async (ctx) => {
    await randomPicks(ctx, { Gen: '3' }, 'deoxys'); });
test('aleatório entre lendários carrega quem tem formas (Giratina)', async (ctx) => {
    await randomPicks(ctx, { Category: 'legendary' }, 'giratina'); });
test('aleatório entre míticos carrega quem tem formas (Shaymin)', async (ctx) => {
    await randomPicks(ctx, { Category: 'mythical' }, 'shaymin'); });
test('filtros combinados e categoria comum tratam quem tem formas', async ({ p, eq, U }) => {
    await p.goto(U + '#batalha');
    const r = await p.evaluate(async () => {
        const has = async (filters, id) => (await getFilteredCandidates(filters)).some((c) => c.name === id);
        return [
            await has({ type: 'ghost', gen: '4' }, 'giratina'),
            await has({ type: 'dragon', category: 'legendary' }, 'giratina'),
            await has({ category: 'normal' }, 'giratina'),
            await has({ category: 'normal' }, 'toxtricity'),
            await has({ type: 'fire' }, 'charizard-mega-x'),
        ];
    });
    eq(r, [true, true, false, true, true], 'listas'); });
});
