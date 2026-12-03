// O que o service worker guarda pra funcionar sem internet.
const { test } = require('node:test');
const assert = require('node:assert');
const { startServer, launchBrowser } = require('./support/harness');

const withApp = async (body) => {
    const app = await startServer();
    const browser = await launchBrowser();
    try {
        const context = await browser.newContext();
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(app.url);
        await page.evaluate(() => navigator.serviceWorker.ready);
        await page.waitForFunction(() => navigator.serviceWorker.controller);
        await page.reload(); // agora a página já nasce controlada
        await body({ page, context, app });
        assert.deepStrictEqual(errors, [], 'erros de JavaScript');
    } finally {
        await browser.close();
        app.close();
    }
};

// espera a resposta completa (200) aparecer em algum cache. É um laço com
// evaluate porque waitForFunction não espera função assíncrona.
const cached = async (page, part) => {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
        const found = await page.evaluate(async (part) => {
            for (const name of await caches.keys()) {
                const cache = await caches.open(name);
                for (const request of await cache.keys()) {
                    if (request.url.includes(part) && (await cache.match(request, { ignoreVary: true })).status === 200) return true;
                }
            }
            return false;
        }, part);
        if (found) return;
        await page.waitForTimeout(500);
    }
    assert.fail(`não foi guardado: ${part}`);
};

test('a imagem de um Pokémon já visto fica guardada e aparece sem internet', { timeout: 120000 }, () => withApp(async ({ page, context, app }) => {
    await page.goto(`${app.url}#pokedex/25`);
    await page.waitForFunction(() => document.querySelector('.pokemon_name').textContent === 'pikachu' && document.querySelector('.pokemon_image').naturalWidth > 0, null, { timeout: 30000 });
    const sprite = await page.evaluate(() => document.querySelector('.pokemon_image').src);
    await cached(page, sprite);
    await context.setOffline(true);
    app.close();
    await page.reload();
    await page.waitForFunction(() => document.querySelector('.pokemon_name').textContent === 'pikachu' && document.querySelector('.pokemon_image').naturalWidth > 0, null, { timeout: 30000 });
}));

test('o grito ouvido fica guardado', { timeout: 120000 }, () => withApp(async ({ page, app }) => {
    await page.goto(`${app.url}#pokedex/25`);
    await page.waitForFunction(() => document.querySelector('.pokemon_name').textContent === 'pikachu', null, { timeout: 30000 });
    await page.evaluate(() => { new Audio('https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/25.ogg').load(); });
    await cached(page, 'latest/25.ogg');
}));

test('um arquivo do site fora da lista também é guardado', { timeout: 120000 }, () => withApp(async ({ page }) => {
    await page.evaluate(async () => { await (await fetch('./LICENSE')).text(); });
    await cached(page, '/LICENSE');
}));
