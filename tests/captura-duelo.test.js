const { suite } = require('./support/harness');
const { F, M, setTeams, start, turn, hp, log } = require('./support/battle');

suite('Captura e duelo', (test) => {
const wildReady=(p)=>p.waitForFunction(()=>wild && !wild.spent && team2.roster.length===1,null,{timeout:30000});
const toCapture=async(p,U,t1=[F('a',['normal'],{hp:200,spd:99})],opt={})=>{ await p.goto(U+'#batalha'); await p.evaluate(()=>team1.ready); await p.click('#battleModeCapture'); await wildReady(p);
  await p.evaluate(([a,o])=>{ const mk=(f,i)=>({name:f.name,id:f.id??(i+1),sprite:'',types:f.types,stats:{hp:f.hp,atk:80,def:80,satk:80,sdef:80,spd:f.spd},moves:f.moves,maxHp:f.hp*3,currentHp:f.hp*3});
    team1.roster=a.map(mk); team1.activeIndex=0; renderFighterCard(battleSides[0].card,team1.roster[0]); renderRosterStrip(battleSides[0].strip,team1);
    const w={name:o.name||'bicho',id:o.id||133,types:['normal'],hp:o.hp||100,spd:10,moves:[{name:'Mordida',power:40,type:'normal',damageClass:'physical'}]};
    team2.roster=[mk(w,0)]; renderFighterCard(battleSides[1].card,team2.roster[0]); renderRosterStrip(battleSides[1].strip,team2); wild.rate=o.rate??255; updateFightButtonState(); },[t1,opt]); };
const go=async(p)=>{ await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])',{timeout:20000}); };
const ball=async(p,roll)=>{ await p.evaluate((r)=>{Math.random=()=>r},roll); await turn(p,'#playBall'); };
const duel=async(p,U,a,b)=>{ await setTeams(p,U,a,b); await p.click('#battleStyleDuel'); await p.click('#fightButton'); await p.waitForSelector('#playPanel .move-btn:not([disabled])',{timeout:20000}); };
const pass=async(p)=>{ await p.click('#duelReady'); await p.waitForSelector('#playPanel .move-btn:not([disabled])'); };
const round=async(p,s1='#playPanel .move-btn >> nth=0',s2='#playPanel .move-btn >> nth=0')=>{ await p.click(s1); await pass(p); await turn(p,s2); };

  test('captura: o lado do selvagem é identificado', async ({p,eq,U}) => {
    await toCapture(p,U); const side=()=>p.textContent('.side-two .side-name'); eq(await side(),'Selvagem','rótulo'); await go(p); eq([/selvagem apareceu/.test(await log(p)),/Time 2/.test(await log(p))],[true,false],'registro');
    await p.evaluate(()=>setLang('en')); eq(await side(),'Wild','en'); await p.click('#playForfeit'); await p.click('#battleModeFree'); eq(await side(),'Team 2','livre'); });
  test('captura: selvagem aparece, não é salvo nem visto, e o time 2 volta', async ({p,w,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(2,'onix'); await p.click('#battleModeCapture'); await wildReady(p);
    eq(await p.isVisible('#fighter2Input'),false,'controles'); eq(await p.isVisible('#capturePanel'),true,'painel'); eq(await p.isVisible('#battleStyleAuto'),false,'sem estilo'); eq(await p.isVisible('#level-hard'),true,'dificuldade');
    eq(await p.evaluate(()=>[readJSON('pokedexTeams',{}).team2,readJSON('pokedexViewedIds',[])]),[[95],[]],'salvo/visto');
    await p.click('#battleModeFree'); await w(()=>team2.roster[0]?.name==='onix'); eq(await p.isVisible('#capturePanel'),false,'saiu'); });
  test('captura: sair para campanha concluída devolve o time 2', async ({p,w,eq,add,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexCampaignStage','5')); await p.goto(U+'#batalha'); await add(2,'onix'); await p.click('#battleModeCapture'); await wildReady(p); await p.click('#battleModeCampaign'); await w(()=>team2.roster[0]?.name==='onix'); });
  test('captura: trocar de modo durante a carga não invade o time 2', async ({p,eq,add,roster,U}) => {
    await p.goto(U+'#batalha'); await add(2,'onix'); await p.route('**/pokemon-species/**', async r=>{ await new Promise(s=>setTimeout(s,2500)); r.continue().catch(()=>{}); });
    await p.click('#battleModeCapture'); await p.waitForTimeout(500); await p.click('#battleModeFree'); await p.waitForTimeout(6000); eq(await roster(2),['onix'],'time 2'); });
  test('captura: selvagem que não carrega avisa e permite tentar de novo', async ({p,w,eq,add,U}) => {
    await p.goto(U+'#batalha'); await add(1,'pikachu'); await p.route('**/pokemon-species/**',r=>r.abort()); await p.click('#battleModeCapture'); await w(()=>/Não foi possível/.test(document.getElementById('fighter2Card').textContent));
    eq(await p.isDisabled('#fightButton'),true,'desabilitada'); await p.unroute('**/pokemon-species/**'); await p.click('#captureSearch'); await wildReady(p); eq(await p.isDisabled('#fightButton'),false,'recupera'); });
  test('captura: geração escolhida limita o selvagem', async ({p,eq,U}) => {
    await p.goto(U+'#batalha'); await p.click('#battleModeCapture'); await wildReady(p); await p.selectOption('#captureGen','2'); await p.click('#captureSearch'); await wildReady(p);
    const id=await p.evaluate(()=>team2.roster[0].id); eq(id>=152&&id<=251,true,'id '+id); });
  test('captura: chance sobe com menos vida e some no difícil', async ({p,eq,U}) => {
    await toCapture(p,U); eq(await p.evaluate(()=>[captureChance({currentHp:300,maxHp:300},255),captureChance({currentHp:0,maxHp:300},255),captureChance({currentHp:300,maxHp:300},3)].map(x=>Math.round(x*100))),[33,100,9],'fórmula');
    await go(p); eq((await p.textContent('#playBall')).includes('33%'),true,'mostra'); eq((await p.textContent('#playBall')).includes('10'),true,'bolas');
    await p.click('#playForfeit'); await p.click('#captureSearch'); await wildReady(p); await p.click('#level-hard'); await go(p); eq((await p.textContent('#playBall')).includes('%'),false,'esconde'); });
  test('captura: bola que falha gasta bola e turno; que acerta captura', async ({p,eq,U}) => {
    await toCapture(p,U); await go(p); await ball(p,0.99); eq(await p.evaluate(()=>[play.balls,team1.roster[0].currentHp<600,team2.roster[0].currentHp]),[9,true,300],'falha');
    await ball(p,0.01); eq(await p.isVisible('#playPanel'),false,'fim'); eq(await p.evaluate(()=>[readJSON('pokedexCaptured',[]),readJSON('pokedexViewedIds',[]),readJSON('pokedexAchievements',[]).includes('first_capture'),readJSON('pokedexBattleWins',0),readJSON('pokedexHallOfFame',[]).length]),[[133],[133],true,0,0],'registro');
    eq(await p.isDisabled('#fightButton'),true,'não reluta');
    await p.evaluate(()=>navigate('collection')); eq(await p.locator('.dex-cell.captured[data-id="133"]').count(),1,'marca'); eq((await p.textContent('#collectionCaptured')).includes('1'),true,'contador'); });
  test('captura: 10 capturas desbloqueiam conquista e não repetem id', async ({p,eq,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexCaptured','[1,2,3,4,5,6,7,8,9]')); await toCapture(p,U); await go(p); await ball(p,0.01);
    eq(await p.evaluate(()=>[readJSON('pokedexCaptured',[]).length,readJSON('pokedexAchievements',[]).includes('capture_10')]),[10,true],'dez'); });
  test('captura: bolas acabam e ele escapa', async ({p,eq,U}) => {
    await toCapture(p,U); await go(p); await p.evaluate(()=>{play.balls=1}); await ball(p,0.99); eq(await p.isVisible('#playPanel'),false,'fim'); eq(/escapou/.test(await log(p)),true,'log'); eq(await p.evaluate(()=>readJSON('pokedexCaptured',[])),[],'nada'); });
  test('captura: selvagem desmaiado ou fuga não capturam', async ({p,eq,U}) => {
    await toCapture(p,U,undefined,{hp:1}); await go(p); await turn(p); eq(/desmaiou/.test(await log(p)),true,'desmaio'); eq(await p.isDisabled('#fightButton'),true,'não reluta');
    await p.click('#captureSearch'); await wildReady(p); await go(p); eq((await p.textContent('#playForfeit')).trim(),'Fugir','rótulo'); await p.click('#playForfeit'); eq(await p.evaluate(()=>readJSON('pokedexCaptured',[])),[],'nada'); });
  test('captura: sem tabela de tipos a bola não é gasta', async ({p,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.abort()); await toCapture(p,U); await go(p); await ball(p,0.01); eq(await p.evaluate(()=>[play.balls,readJSON('pokedexCaptured',[])]),[10,[]],'intacto'); });
  // duelo
  test('duelo: só no modo livre', async ({p,eq,U}) => {
    await p.goto(U+'#batalha'); await p.click('#battleStyleDuel'); eq(await p.isVisible('#difficultyRow'),false,'sem dificuldade'); await p.click('#battleModeCampaign');
    eq([await p.isVisible('#battleStyleDuel'),await p.getAttribute('#battleStylePlay','aria-pressed')],[false,'true'],'campanha'); await p.click('#battleModeFree'); eq(await p.getAttribute('#battleStyleDuel','aria-pressed'),'true','volta'); });
  test('duelo: escolha secreta com tela de passagem', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'],{hp:200,moves:[M('SegredoUm','normal',40)]})],[F('b',['normal'],{hp:200,moves:[M('SegredoDois','normal',40)]})]);
    eq([/Jogador 1/.test(await p.textContent('#playPanel')),/SegredoUm/.test(await p.textContent('#playPanel'))],[true,true],'vez 1');
    await p.click('#playPanel .move-btn'); eq(await p.locator('#playPanel .move-btn').count(),0,'sem golpes'); eq(/Passe o aparelho.*Jogador 2/.test(await p.textContent('#playPanel')),true,'passagem'); eq(/Segredo/.test((await p.textContent('#playPanel'))+(await log(p))),false,'secreto');
    await pass(p); eq([/Jogador 2/.test(await p.textContent('#playPanel')),/SegredoDois/.test(await p.textContent('#playPanel')),/SegredoUm/.test(await p.textContent('#playPanel'))],[true,true,false],'vez 2');
    eq(await hp(p),[[600],[600]],'nada ainda'); await turn(p); const h=await hp(p); eq([h[0][0]<600,h[1][0]<600],[true,true],'resolve'); eq(/Jogador 1/.test(await p.textContent('#playPanel')),true,'novo turno'); });
  test('duelo: troca acontece antes do ataque', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'],{hp:200,spd:99})],[F('b',['normal'],{hp:200}),F('c',['normal'],{hp:200})]); await round(p,undefined,'#playPanel .switch-btn >> nth=0'); const h=await hp(p); eq([h[0][0],h[1][0],h[1][1]<600],[600,600,true],'hp '+JSON.stringify(h)); });
  test('duelo: quem desmaia escolhe o próximo de graça', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'],{hp:200,spd:99})],[F('b',['normal'],{hp:1}),F('c',['normal'],{hp:200})]); await round(p);
    eq(/Jogador 2.*desmaiou/.test(await p.textContent('#playPanel')),true,'aviso'); await p.click('#playPanel .switch-btn'); eq(/Jogador 1/.test(await p.textContent('#playPanel')),true,'turno'); eq(await hp(p),[[600],[0,600]],'grátis'); });
  test('duelo: vitória entra no Hall mas não nas conquistas', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'],{hp:200,spd:99})],[F('b',['normal'],{hp:1})]); await round(p); eq(await p.isVisible('#playPanel'),false,'fim');
    eq(await p.evaluate(()=>[readJSON('pokedexHallOfFame',[]).length,readJSON('pokedexBattleWins',0),readJSON('pokedexAchievements',[]).includes('first_battle')]),[1,0,false],'registro'); });
  test('duelo: desistir na vez dá a vitória ao outro', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'])],[F('b',['normal'])]); await p.click('#playPanel .move-btn'); await pass(p); await p.click('#playForfeit'); eq(/Time 1 venceu/.test(await log(p)),true,'vence 1'); });
  test('duelo: sem tabela de tipos o turno não é gasto', async ({p,eq,U}) => {
    await p.route('**/api/v2/type/**',r=>r.abort()); await duel(p,U,[F('a',['fire'],{hp:200})],[F('b',['water'],{hp:200})]); await round(p); eq(await hp(p),[[600],[600]],'hp'); eq(/Jogador 1/.test(await p.textContent('#playPanel')),true,'recomeça');
    await p.unroute('**/api/v2/type/**'); await round(p); eq((await hp(p))[0][0]<600,true,'recupera'); });
  test('duelo: idioma acompanha na tela de passagem', async ({p,eq,U}) => {
    await duel(p,U,[F('a',['normal'])],[F('b',['normal'])]); await p.click('#playPanel .move-btn'); await p.evaluate(()=>setLang('en')); eq(/Pass the device.*Player 2/.test(await p.textContent('#playPanel')),true,'en'); });
});
