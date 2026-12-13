// Passeia por todas as telas em celular e computador, nos dois temas e idiomas,
// e confere que nada rola, nem de lado nem para baixo. Com SCREENSHOTS=<pasta> salva
// uma imagem de cada passo.
const path = require('path');
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const { startServer, launchBrowser } = require('./support/harness');

const RUNS = [
    ['celular 360 claro pt', 360, 640, 'light', 'pt'],
    ['celular 390 escuro en', 390, 844, 'dark', 'en'],
    ['computador claro pt', 1280, 900, 'light', 'pt'],
    ['computador escuro en', 1280, 900, 'dark', 'en'],
];

describe('Todas as telas', { concurrency: 4 }, () => {
    let app;
    let browser;
    before(async () => { app = await startServer(); browser = await launchBrowser(); });
    after(async () => { await browser.close(); app.close(); });

    for (const [label, w, h, theme, lang] of RUNS) {
        test(label, { timeout: 240000 }, async () => {
    const ctx = await browser.newContext({ viewport:{width:w,height:h}, serviceWorkers:'block' });
    const page = await ctx.newPage();
    const errors = []; const failures = []; const ok = (n,c) => { if (!c) failures.push(n); };
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(([t,l]) => { if (!sessionStorage.x) { localStorage.setItem('pokedexTheme', JSON.stringify(t)); localStorage.setItem('pokedexLang', JSON.stringify(l)); sessionStorage.x=1; } }, [theme,lang]);
    const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 30000 });
    const snap = async n => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) ok(n+' overflow '+over, false);
      // espera o leiaute assentar antes de medir a altura
      await page.waitForTimeout(400);
      const down = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      if (down > 0) ok(n+' rola '+down, false);
      if (!process.env.SCREENSHOTS) return;
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(process.env.SCREENSHOTS, `${label}-${n}.png`), fullPage: true });
    };
    const quiet = () => page.evaluate(() => document.querySelectorAll('.achievement-toast').forEach((e) => e.remove()));
    await page.goto(app.url); await page.waitForTimeout(3500); await quiet(); await snap('menu');
    // tema e idioma
    await page.click('#themeToggle'); ok('tema alterna', await page.getAttribute('html','data-theme') !== theme); await page.click('#themeToggle');
    const before = await page.textContent('#goBattle'); await page.click('#langToggle');
    ok('idioma alterna e mantém ícone', await page.textContent('#goBattle') !== before && await page.locator('#goBattle svg').count()===1); await page.click('#langToggle');
    // pokedex
    await page.click('#goPokedex'); await page.fill('.input_search','eevee'); await page.press('.input_search','Enter');
    await wait(() => document.querySelector('.pokemon_name').textContent==='eevee' && document.querySelectorAll('.evolution-node').length>3);
    await quiet(); await page.click('#btnFavorite'); ok('favorita', await page.getAttribute('#btnFavorite','aria-pressed')==='true');
    await page.evaluate(() => setLang(currentLang === 'en' ? 'pt' : 'en')); await page.waitForTimeout(1500); ok('favorito sobrevive à troca de idioma', await page.getAttribute('#btnFavorite','aria-pressed')==='true' && await page.locator('#btnFavorite svg').count()===1); await page.evaluate(() => setLang(currentLang === 'en' ? 'pt' : 'en')); await page.waitForTimeout(1500);
    await quiet(); await snap('dex-about');
    for (const t of ['weaknesses','evolution','favorites']) { await page.click(`[data-tab=${t}]`); await page.waitForTimeout(900); await snap('dex-'+t); }
    await page.click('.btn-sound'); ok('mudo desativa volume', await page.isDisabled('#soundVolume')); await page.click('.btn-sound');
    await page.fill('.input_search','zzzz'); await page.press('.input_search','Enter');
    await wait(() => document.querySelector('.pokemon-stage.not-found')); ok('não encontrado limpa stats', await page.textContent('.hp')==='' && await page.isDisabled('#btnFavorite'));
    await page.evaluate(() => setLang(currentLang === 'en' ? 'pt' : 'en')); const nf = await page.textContent('.pokemon_name'); await page.evaluate(() => setLang(currentLang === 'en' ? 'pt' : 'en')); ok('mensagem traduz', nf !== await page.textContent('.pokemon_name'));
    await snap('dex-notfound');
    await page.click('#pokedexScreen [data-back]');
    // batalha
    await page.click('#goBattle'); await snap('battle-empty');
    for (const [i,n] of [[1,'mewtwo'],[1,'crabominable'],[2,'magikarp'],[2,'caterpie']]) { if (await page.isVisible(`#teamTab${i}`)) await page.click(`#teamTab${i}`); const c = await page.locator(`#roster${i}Strip img`).count(); await page.fill(`#fighter${i}Input`,n); await page.press(`#fighter${i}Input`,'Enter'); await wait(([i,c]) => document.querySelectorAll(`#roster${i}Strip img`).length>c, [i,c]); }
    if (await page.isVisible('#teamTab1')) await page.click('#teamTab1');
    await page.click('#filtersToggle1'); await page.selectOption('#fighter1Type','fire'); await page.selectOption('#fighter1Gen','1'); await page.click('#fighter1Random');
    await wait(() => document.querySelectorAll('#roster1Strip img').length===3); ok('aleatório com filtro', true);
    await page.click('#fightButton'); await page.waitForTimeout(2500); await quiet(); await snap('battle');
    await wait(() => !document.getElementById('fightButton').disabled && /venceu|won/.test(document.getElementById('battleLog').textContent)).catch(e=>ok('batalha terminou',false));
    await page.click('#resetTeamsButton'); ok('reset limpa', await page.locator('#roster1Strip img').count()===0);
    await page.click('#battleModeCampaign'); await wait(() => document.querySelectorAll('#roster2Strip img').length===3); ok('campanha esconde controles do time 2', !(await page.isVisible('#fighter2Input')) && !(await page.isVisible('#fighter2Type'))); await quiet(); await snap('campaign');
    await page.click('#battleModeFree'); ok('livre esconde painel', !(await page.isVisible('#campaignPanel')));
    await page.click('#battleScreen [data-back]');
    await page.click('#goHallOfFame'); ok('hall tem entrada', await page.locator('.hof-card').count()>0); await quiet(); await snap('hof');
    await page.click('#hallOfFameClear'); ok('hall limpa', await page.locator('.hof-card').count()===0); await snap('hof-empty');
    await page.click('#hallOfFameScreen [data-back]');
    // quiz
    await page.click('#goQuiz'); await wait(() => currentAnswer && quizImage.complete); ok('ícone de som oculto no visual', !(await page.isVisible('#quizSoundIcon'))); await snap('quiz');
    await page.fill('#quizInput', await page.evaluate(() => currentAnswer)); await page.press('#quizInput','Enter');
    ok('acerto conta', await page.textContent('#quizScore')==='1'); await quiet(); await snap('quiz-right');
    await page.click('#quizModeSound'); await wait(() => currentAnswer); ok('modo som', await page.isVisible('#quizSoundIcon') && await page.isVisible('#quizReplayCry')); await snap('quiz-sound');
    await page.click('#quizModeTimed'); ok('intro contrarrelógio', await page.isVisible('#quizTimedIntro') && !(await page.isVisible('#quizInput'))); await snap('quiz-intro');
    await page.click('#quizStartTimed'); await wait(() => currentAnswer); await snap('quiz-timed');
    await page.evaluate(() => { timedTimeLeft = 1; }); await wait(() => !quizTimedSummary.hidden); await snap('quiz-summary');
    await page.click('#quizScreen [data-back]');
    await page.click('#goAchievements'); ok('18 conquistas', await page.locator('.achievement-card').count()===18); await quiet(); await snap('ach');
    assert.deepStrictEqual(failures, [], 'verificações que falharam');
    assert.deepStrictEqual(errors, [], 'erros de JavaScript');
    await ctx.close();
        });
    }
});

test('o app abre sem internet depois de instalado', { timeout: 120000 }, async () => {
    const app = await startServer();
    const browser = await launchBrowser();
    try {
        const ctx = await browser.newContext();
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(app.url);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.waitForTimeout(3000);
        await ctx.setOffline(true);
        app.close();
        await page.reload();
        await page.waitForTimeout(1500);
        assert.strictEqual(await page.locator('#goBattle svg').count(), 1, 'menu com ícones');
        assert.deepStrictEqual(errors, []);
    } finally {
        await browser.close();
    }
});

// todo arquivo que a página usa precisa estar na lista do cache offline
test('o service worker guarda todos os arquivos da página', () => {
    const fs = require('fs');
    const root = path.join(__dirname, '..');
    const worker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const cached = [...worker.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
    const used = [...html.matchAll(/(?:src|href)="\.\/([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    assert.deepStrictEqual(used.filter((f) => !cached.includes(f)), [], 'fora do cache');
    assert.deepStrictEqual(cached.filter((f) => !fs.existsSync(path.join(root, f))), [], 'listado e inexistente');
});
