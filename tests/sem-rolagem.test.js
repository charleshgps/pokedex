// Cada tela cabe inteira na janela: sem rolar e sem controle escondido.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const { startServer, launchBrowser, fits } = require('./support/harness');

const SIZES = [[360, 640], [390, 700], [1280, 600], [1366, 650]];
const NADA_SOBRA = { sobraV: 0, sobraH: 0, cobertos: [] };

const check = async (page, label) => assert.deepStrictEqual(await fits(page), NADA_SOBRA, label);

// 50 vitórias, o máximo que o Hall da Fama guarda
const HALL = Array.from({ length: 50 }, (_, i) => ({
    id: i + 1, name: 'charizard-mega-x', sprite: '', opponentName: 'crabominable', date: '2026-12-13T12:00:00.000Z',
}));

// o que está à vista numa lista, pelo índice de cada item
const visible = (page, selector) => page.$$eval(selector, (items) => items.flatMap((el, i) => (el.checkVisibility() ? [i] : [])));

// passa por todas as páginas e conta quantas vezes cada item apareceu
const walk = async (page, screen, selector) => {
    const seen = [];
    for (;;) {
        seen.push(...await visible(page, selector));
        const next = page.locator(`${screen} .pager-next`);
        if (!(await next.isVisible()) || await next.isDisabled()) return seen.sort((a, b) => a - b);
        await next.click();
    }
};

const range = (n) => Array.from({ length: n }, (_, i) => i);

describe('Sem rolagem', { concurrency: 4 }, () => {
    let app;
    let browser;
    before(async () => { app = await startServer(); browser = await launchBrowser(); });
    after(async () => { await browser.close(); app.close(); });

    // Uma página nova por caso, já com o que ele precisar no localStorage.
    const scenario = (name, body, { sizes = SIZES, storage = {} } = {}) => {
        for (const [width, height] of sizes) {
            test(`${name} ${width}x${height}`, { timeout: 120000 }, async () => {
                const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
                try {
                    const page = await context.newPage();
                    page.setDefaultTimeout(20000);
                    const errors = [];
                    page.on('pageerror', (error) => errors.push(error.message));
                    await page.addInitScript((items) => {
                        if (sessionStorage.seeded) return;
                        Object.entries(items).forEach(([key, value]) => localStorage.setItem(key, JSON.stringify(value)));
                        sessionStorage.seeded = 1;
                    }, storage);
                    await body({ page, url: app.url, width, height });
                    assert.deepStrictEqual(errors, [], 'erros de JavaScript');
                } finally {
                    await context.close();
                }
            });
        }
    };

    scenario('menu', async ({ page, url }) => {
        await page.goto(url);
        await check(page, 'menu');
    });

    scenario('conquistas', async ({ page, url }) => {
        await page.goto(`${url}#conquistas`);
        await check(page, 'conquistas');
        assert.strictEqual(await page.locator('.achievement-card').count(), 18);
        assert.deepStrictEqual(await walk(page, '#achievementsScreen', '.achievement-card'), range(18), 'cada uma uma vez');
        await check(page, 'última página');
    });

    scenario('hall', async ({ page, url }) => {
        await page.goto(`${url}#hall`);
        await check(page, 'hall');
        const next = page.locator('#hallOfFameScreen .pager-next');
        await next.click();
        await next.click();
        await page.click('#hallOfFameClear');
        await check(page, 'hall vazio');
        assert.strictEqual(await page.isVisible('#hallOfFameScreen .pager'), false, 'sem botões');
        assert.strictEqual(await page.isVisible('#hallOfFameGrid .empty-note'), true);
    }, { storage: { pokedexHallOfFame: HALL } });

    scenario('barra do navegador some', async ({ page, url }) => {
        await page.goto(`${url}#hall`);
        await check(page, 'antes');
        await page.locator('#hallOfFameScreen .pager-next').click();
        const [first] = await visible(page, '.hof-card');
        await page.setViewportSize({ width: 390, height: 700 });
        await check(page, 'depois');
        assert.ok((await visible(page, '.hof-card')).includes(first), 'continua onde estava');
    }, { sizes: [[390, 640]], storage: { pokedexHallOfFame: HALL } });

    const openCollection = async (page, url) => {
        await page.goto(`${url}#colecao`);
        await page.waitForSelector('.dex-name');
    };

    scenario('coleção', async ({ page, url }) => {
        await openCollection(page, url);
        await check(page, 'kanto');
        await page.click('#collectionNextGen');
        await check(page, 'johto');
        assert.strictEqual(await page.textContent('#collectionGenName'), 'Johto');
        assert.strictEqual(await page.locator('.dex-cell').count(), 100);
        assert.ok((await page.textContent('#collectionScreen .pager-status')).startsWith('1 /'), 'região nova começa na 1');
        await page.click('#collectionPrevGen');
        await page.click('#collectionPrevGen');
        assert.strictEqual(await page.textContent('#collectionGenName'), 'Paldea', 'dá a volta');
        await check(page, 'paldea');
    }, { storage: { pokedexViewedIds: range(151).map((i) => i + 1) } });

    scenario('coleção redimensionada na última página', async ({ page, url }) => {
        await openCollection(page, url);
        const next = page.locator('#collectionScreen .pager-next');
        while (!(await next.isDisabled())) await next.click();
        await page.setViewportSize({ width: 1280, height: 600 });
        await check(page, 'depois de redimensionar');
        assert.ok((await visible(page, '.dex-cell')).length > 0, 'página não fica vazia');
    }, { sizes: [[360, 640]], storage: { pokedexViewedIds: [1, 122, 151] } });

    const POOL = ['pikachu', 'onix', 'eevee', 'mew', 'ditto', 'abra', 'snorlax', 'gengar'];

    scenario('pokémon do dia', async ({ page, url }) => {
        await page.clock.setFixedTime(new Date('2026-12-03T12:00:00'));
        await page.goto(`${url}#dia`);
        await page.waitForSelector('#dailyInput:not([disabled])');
        await check(page, 'sem palpites');
        const answer = await page.evaluate(async () => (await getSpeciesList()).find((s) => s.id === dailyId(dayKey())).name);
        const wrong = POOL.filter((name) => name !== answer).slice(0, 6);
        const guess = async (name) => {
            const before = await page.locator('#dailyGuesses li').count();
            await page.fill('#dailyInput', name);
            await page.press('#dailyInput', 'Enter');
            await page.waitForFunction((n) => document.querySelectorAll('#dailyGuesses li').length > n, before);
        };
        for (const name of wrong.slice(0, 5)) await guess(name);
        await page.fill('#dailyInput', 'naoexiste');
        await page.press('#dailyInput', 'Enter');
        await page.waitForFunction(() => document.getElementById('dailyMessage').textContent);
        await check(page, '5 erros e aviso');
        assert.deepStrictEqual(await walk(page, '#dailyScreen', '#dailyGuesses li'), range(5), 'todos os palpites');
        await guess(wrong[5]);
        await page.click('#dailyCopy');
        await check(page, 'resultado');
        await page.click('#dailyTabGuesses');
        await check(page, 'palpites no fim');
        assert.strictEqual(await page.isVisible('#dailyResult'), false);
        await page.click('#dailyTabResult');
        assert.strictEqual(await page.isVisible('#dailyScreen .pager'), false, 'sem botões de página no resultado');
    });

    const SCORES = range(5).map((i) => ({ score: 20 - i, date: '2026-12-13T12:00:00.000Z' }));

    scenario('quiz', async ({ page, url }) => {
        await page.goto(`${url}#quiz`);
        const ready = () => page.waitForFunction(() => currentAnswer && quizImage.complete);
        await ready();
        await check(page, 'visual');
        await page.fill('#quizInput', 'errado');
        await page.press('#quizInput', 'Enter');
        await check(page, 'respondido');
        await page.click('#quizModeSound');
        await ready();
        await check(page, 'som');
        await page.click('#quizModeTimed');
        await check(page, 'contrarrelógio: começo');
        await page.click('#quizStartTimed');
        await ready();
        await check(page, 'contrarrelógio: jogando');
        await page.evaluate(() => { timedTimeLeft = 1; });
        await page.waitForFunction(() => !quizTimedSummary.hidden);
        await check(page, 'contrarrelógio: fim');
    }, { storage: { pokedexQuizTimedLeaderboard: SCORES } });

    scenario('comparar', async ({ page, url }) => {
        await page.goto(`${url}#comparar/1006/1025`);
        await page.waitForSelector('#compareAdvantage p', { state: 'attached' });
        await check(page, 'atributos');
        assert.strictEqual(await page.isVisible('#compareStats'), true);
        assert.strictEqual(await page.isVisible('#compareAdvantage'), false);
        await page.click('#compareTabAdvantage');
        await check(page, 'vantagem');
        assert.strictEqual(await page.isVisible('#compareAdvantage'), true);
    });
});
