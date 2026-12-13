// Cada tela cabe inteira na janela: sem rolar e sem controle escondido.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const { startServer, launchBrowser, fits } = require('./support/harness');

const SIZES = [[360, 640], [390, 700], [1280, 600], [1366, 650]];
const NADA_SOBRA = { sobraV: 0, sobraH: 0, cobertos: [] };

const check = async (page, label) => assert.deepStrictEqual(await fits(page), NADA_SOBRA, label);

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
});
