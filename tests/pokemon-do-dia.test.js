const { suite } = require('./support/harness');

suite('Pokémon do dia', (test) => {
const DAY='2026-12-03T12:00:00';
const POOL=[['pikachu',25],['onix',95],['eevee',133],['mew',151],['ditto',132],['abra',63],['snorlax',143],['gengar',94]];
const ready=(p)=>p.waitForSelector('#dailyInput:not([disabled])',{timeout:25000});
const open=async(p,U,when=DAY)=>{ await p.clock.setFixedTime(new Date(when)); await p.goto(U+'#dia'); await ready(p); };
const answer=(p)=>p.evaluate(async()=>{ const id=dailyId(dayKey()); const l=await getSpeciesList(); return {id,name:l.find(s=>s.id===id).name}; });
const wrongs=async(p)=>{ const a=await answer(p); return POOL.filter(x=>x[1]!==a.id).map(x=>x[0]); };
const guess=async(p,n)=>{ await p.fill('#dailyInput',n); await p.press('#dailyInput','Enter'); await p.waitForFunction(()=>!document.getElementById('dailyScreen').dataset.busy,null,{timeout:25000}); };
const saved=(p)=>p.evaluate(()=>readJSON('pokedexDaily',null));
const txt=(p,s)=>p.textContent(s);
const lose=async(p,n=6)=>{ for(const x of (await wrongs(p)).slice(0,n)) await guess(p,x); };

  test('menu tem a tecla em largura total e a tela abre limpa', async ({p,eq,screen,U}) => {
    await p.clock.setFixedTime(new Date(DAY)); await p.goto(U); const a=await p.locator('#goDaily').boundingBox(), n=await p.locator('.menu-buttons').boundingBox(); eq(Math.abs(a.width-n.width)<2,true,'largura');
    await p.click('#goDaily'); eq(await screen(),'dailyScreen','tela'); eq(await p.evaluate(()=>location.hash),'#dia','hash'); await ready(p);
    eq((await txt(p,'#dailyStatus')).includes('Tentativa 1 de 6'),true,'status'); eq(await p.locator('#dailyStage img').count(),0,'sem silhueta'); eq(await p.isVisible('#dailyCry'),false,'sem grito'); eq(await p.isVisible('#dailyResult'),false,'sem fim'); });
  test('sorteio é estável, dentro do intervalo e varia por dia', async ({p,eq,U}) => {
    await open(p,U); const r=await p.evaluate(()=>{ const k=Array.from({length:60},(_,i)=>dayKey(new Date(2026,0,1+i))); const ids=k.map(dailyId); return [dayKey(), ids.every(i=>Number.isInteger(i)&&i>=1&&i<=1025), new Set(ids).size>50, dailyId('2026-12-03')===dailyId('2026-12-03')]; });
    eq(r,['2026-12-03',true,true,true],'sorteio'); });
  test('pistas comparam tipo, geração, altura e peso', async ({p,eq,U}) => {
    await open(p,U); const r=await p.evaluate(()=>{ const a={id:200,types:['fire','flying'],height:10,weight:100}; return [dailyClues({id:200,types:['flying','fire'],height:10,weight:100},a), dailyClues({id:1,types:['fire'],height:20,weight:50},a), dailyClues({id:900,types:['water'],height:5,weight:200},a)]; });
    eq(r,[{types:'✓',gen:'✓',height:'✓',weight:'✓'},{types:'◐',gen:'▲',height:'▼',weight:'▲'},{types:'✗',gen:'▼',height:'▲',weight:'▼'}],'pistas'); });
  test('chute válido mostra pistas; inexistente e repetido não gastam', async ({p,eq,U}) => {
    await open(p,U); const [a]=await wrongs(p); await guess(p,a.toUpperCase()); eq(await p.locator('#dailyGuesses li').count(),1,'linha'); eq(await p.locator('#dailyGuesses li .clue').count(),4,'células'); eq((await txt(p,'#dailyStatus')).includes('2 de 6'),true,'status');
    await guess(p,'naoexiste'); eq(/Não encontrei/.test(await txt(p,'#dailyMessage')),true,'inexistente'); await guess(p,a); eq(/já chutou/.test(await txt(p,'#dailyMessage')),true,'repetido'); eq((await saved(p)).guesses.length,1,'salvos'); });
  test('nome com ponto e espaço é aceito', async ({p,eq,U}) => {
    await open(p,U); await guess(p,'Mr. Mime'); eq((await saved(p)).guesses.map(g=>g.id),[122],'mr mime'); });
  test('silhueta depois de 3 erros e grito depois de 5, sem revelar o nome', async ({p,eq,U}) => {
    await open(p,U); const a=await answer(p), w=await wrongs(p); for(const x of w.slice(0,2)) await guess(p,x); eq(await p.locator('#dailyStage img').count(),0,'antes');
    await guess(p,w[2]); eq(await p.$eval('#dailyStage img',e=>getComputedStyle(e).filter),'brightness(0)','silhueta'); eq(await p.isVisible('#dailyCry'),false,'sem grito');
    await guess(p,w[3]); await guess(p,w[4]); eq(await p.isVisible('#dailyCry'),true,'grito');
    const visible=await p.$eval('#dailyScreen',e=>e.innerText+[...e.querySelectorAll('[alt],[aria-label],[title]')].map(x=>(x.alt||'')+(x.getAttribute('aria-label')||'')+x.title).join(' ')); eq(visible.toLowerCase().includes(a.name),false,'segredo'); });
  test('vitória revela, conta como visto, abre sequência e conquista', async ({p,eq,U}) => {
    await open(p,U); const a=await answer(p); await guess(p,a.name); eq((await txt(p,'#dailyStage')).toLowerCase().replace(/[ .]/g,'').includes(a.name.replace(/-/g,'').slice(0,4)),true,'revela');
    eq(await p.isVisible('#dailyForm'),false,'sem formulário'); eq(await p.isVisible('#dailyResult'),true,'fim'); eq((await txt(p,'#dailyStreak')).includes('1'),true,'sequência'); eq(/Próximo em 12h/.test(await txt(p,'#dailyNext')),true,'contagem '+await txt(p,'#dailyNext'));
    eq(await p.evaluate(()=>[readJSON('pokedexViewedIds',[]),readJSON('pokedexAchievements',[]).includes('daily_first')]),[[a.id],true],'registro'); });
  test('derrota revela, não conta como visto e zera a sequência', async ({p,eq,U}) => {
    await p.addInitScript(()=>{ if(!localStorage.getItem('pokedexDailyStreak')) localStorage.setItem('pokedexDailyStreak','{"count":4,"lastWin":"2026-12-02"}'); }); await open(p,U); await lose(p);
    eq(await p.isVisible('#dailyForm'),false,'fim'); eq((await saved(p)).result,'lost','resultado'); eq(await p.evaluate(()=>[readJSON('pokedexViewedIds',[]),readJSON('pokedexDailyStreak',{}).count]),[[],0],'registro'); });
  test('progresso sobrevive a recarregar', async ({p,eq,U}) => {
    await open(p,U); await lose(p,2); await p.reload(); await ready(p); eq(await p.locator('#dailyGuesses li').count(),2,'linhas'); eq((await txt(p,'#dailyStatus')).includes('3 de 6'),true,'status'); });
  test('sete dias seguidos', async ({p,eq,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexDailyStreak','{"count":6,"lastWin":"2026-12-02"}')); await open(p,U); await guess(p,(await answer(p)).name);
    eq(await p.evaluate(()=>[readJSON('pokedexDailyStreak',{}).count,readJSON('pokedexAchievements',[]).includes('daily_7')]),[7,true],'sete'); });
  test('pular um dia recomeça a sequência', async ({p,eq,U}) => {
    await p.addInitScript(()=>localStorage.setItem('pokedexDailyStreak','{"count":6,"lastWin":"2026-11-30"}')); await open(p,U); await guess(p,(await answer(p)).name); eq(await p.evaluate(()=>readJSON('pokedexDailyStreak',{}).count),1,'um'); });
  test('dia novo começa limpo', async ({p,eq,U}) => {
    await open(p,U); await lose(p,2); await p.evaluate(()=>navigate('menu')); await p.clock.setFixedTime(new Date('2026-12-04T09:00:00')); await p.evaluate(()=>navigate('daily')); await ready(p); eq(await p.locator('#dailyGuesses li').count(),0,'limpo'); });
  test('chute depois da meia-noite não cai no dia antigo', async ({p,eq,U}) => {
    await open(p,U,'2026-12-03T23:59:00'); const w=await wrongs(p); await guess(p,w[0]); await p.clock.setFixedTime(new Date('2026-12-04T00:01:00')); await guess(p,w[1]); await ready(p);
    eq(await p.locator('#dailyGuesses li').count(),0,'dia novo'); eq(/novo dia/i.test(await txt(p,'#dailyMessage')),true,'aviso'); });
  test('compartilhar copia o resumo sem a resposta', async ({p,eq,U}) => {
    await p.context().grantPermissions(['clipboard-read','clipboard-write']); await open(p,U); const a=await answer(p); await lose(p,1); await guess(p,a.name); await p.click('#dailyCopy');
    await p.waitForFunction(()=>/Copiado/.test(document.getElementById('dailyCopyMessage').textContent)); const t=(await p.evaluate(()=>navigator.clipboard.readText())).replace(/\r/g,'').split('\n');
    eq(t[0],'Pokémon do dia 03/12: 2/6','título'); eq(t.length,4,'linhas'); eq(/^[✓◐✗▲▼]{4}$/.test(t[1]),true,'símbolos'); eq(t[2],'✓✓✓✓','acerto'); eq(t[3],U+'#dia','link'); eq(t.join(' ').toLowerCase().includes(a.name),false,'segredo'); });
  test('sem área de transferência o texto fica na tela', async ({p,eq,U}) => {
    await p.addInitScript(()=>{ Object.defineProperty(navigator,'clipboard',{value:{writeText:()=>Promise.reject(new Error('negado'))}}); }); await open(p,U); await lose(p); await p.click('#dailyCopy');
    await p.waitForFunction(()=>/Copie o texto/.test(document.getElementById('dailyCopyMessage').textContent)); eq((await txt(p,'#dailyShare')).includes('X/6'),true,'texto'); });
  test('falha de rede avisa, não gasta e permite tentar de novo', async ({p,eq,U}) => {
    await p.route('**/api/v2/pokemon-species?**',r=>r.abort()); await p.clock.setFixedTime(new Date(DAY)); await p.goto(U+'#dia'); await p.waitForSelector('#dailyRetry'); await p.waitForFunction(()=>!document.getElementById('dailyError').hidden,null,{timeout:25000}); eq(await p.isDisabled('#dailyInput'),true,'bloqueado');
    await p.unroute('**/api/v2/pokemon-species?**'); await p.click('#dailyRetry'); await ready(p); const w=await wrongs(p);
    await p.route('**/api/v2/pokemon/*',r=>r.abort()); await guess(p,w[0]); eq(/Não foi possível/.test(await txt(p,'#dailyMessage')),true,'aviso'); eq(await p.locator('#dailyGuesses li').count(),0,'não gasta'); });
  test('armazenamento corrompido começa limpo', async ({p,eq,U}) => {
    await p.addInitScript(()=>{ localStorage.setItem('pokedexDaily','{"date":"2026-12-03","guesses":"x"}'); localStorage.setItem('pokedexDailyStreak','7'); }); await open(p,U); eq(await p.locator('#dailyGuesses li').count(),0,'limpo'); });
  test('idioma acompanha', async ({p,eq,U}) => {
    await open(p,U); await lose(p,1); await p.evaluate(()=>setLang('en')); eq([/Attempt 2 of 6/.test(await txt(p,'#dailyStatus')),/Height/.test(await txt(p,'#dailyGuesses'))],[true,true],'en'); });
});
