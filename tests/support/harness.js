// Sobe o app num servidor local, abre o navegador e dá a cada teste uma página
// limpa com alguns atalhos. Falha também se a página lançar erro de JavaScript.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const { chromium } = require('playwright-core');

const ROOT = path.join(__dirname, '..', '..');
const CONTENT_TYPES = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json',
};

const startServer = () => new Promise((resolve) => {
    const server = http.createServer((req, res) => {
        let file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
        if (file.endsWith(path.sep)) file += 'index.html';
        fs.readFile(file, (error, content) => {
            if (error) {
                res.writeHead(404);
                res.end();
                return;
            }
            res.writeHead(200, { 'Content-Type': CONTENT_TYPES[path.extname(file)] || 'application/octet-stream' });
            res.end(content);
        });
    });
    server.listen(0, () => resolve({
        url: `http://localhost:${server.address().port}/`,
        close: () => {
            server.close();
            server.closeAllConnections();
        },
    }));
});

// Usa o Chrome instalado. BROWSER_CHANNEL=msedge, por exemplo, troca.
const launchBrowser = () => chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });

// Quanto a página passa da janela e quais controles visíveis não dá pra tocar.
const fits = (page) => page.evaluate(async () => {
    document.querySelectorAll('.achievement-toast').forEach((toast) => toast.remove());
    // espera a animação de entrada e os redimensionamentos
    await new Promise((done) => setTimeout(done, 350));
    const root = document.documentElement;
    const cobertos = [...document.querySelectorAll('.screen.active :is(button, input, select)')]
        .filter((el) => el.checkVisibility())
        .filter((el) => {
            const box = el.getBoundingClientRect();
            const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return !(hit && el.contains(hit));
        })
        .map((el) => el.id || el.textContent.trim() || el.className);
    // caixas cujo conteúdo não cabe nelas (vazando ou cortado)
    const cortados = [...document.querySelectorAll('.screen.active :is(.device, .fighter-card)')]
        .filter((el) => el.checkVisibility() && el.scrollHeight - el.clientHeight > 4)
        .map((el) => el.id || el.className);
    // o texto do nome e da vida não pode ficar debaixo dos símbolos de tipo
    for (const card of document.querySelectorAll('.screen.active .fighter-card')) {
        const badges = [...card.querySelectorAll('.type-badge')].filter((el) => el.checkVisibility());
        const sprite = card.querySelector('.fighter-sprite');
        if (sprite?.checkVisibility()) {
            const s = sprite.getBoundingClientRect();
            if (badges.map((badge) => badge.getBoundingClientRect()).some((b) =>
                s.left < b.right - 1 && s.right > b.left + 1 && s.top < b.bottom - 1 && s.bottom > b.top + 1)) cobertos.push('tipo sobre o desenho');
        }
        for (const text of card.querySelectorAll('.fighter-name, .hp-text')) {
            if (!text.checkVisibility()) continue;
            const range = document.createRange();
            range.selectNodeContents(text);
            const lines = [...range.getClientRects()];
            const hit = badges.map((badge) => badge.getBoundingClientRect()).some((b) => lines.some((l) =>
                l.left < b.right - 1 && l.right > b.left + 1 && l.top < b.bottom - 1 && l.bottom > b.top + 1));
            if (hit) cobertos.push(`tipo sobre ${text.textContent.trim()}`);
        }
    }
    return { sobraV: root.scrollHeight - innerHeight, sobraH: root.scrollWidth - innerWidth, cobertos, cortados };
});

const helpersFor = (p, U) => {
    const w = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 25000 });
    const eq = (actual, expected, message) => assert.deepStrictEqual(
        JSON.parse(JSON.stringify(actual ?? null)),
        JSON.parse(JSON.stringify(expected ?? null)),
        message,
    );
    return {
        p,
        U,
        w,
        eq,
        screen: () => p.evaluate(() => document.querySelector('.screen.active').id),
        name_: (name) => w((n) => document.querySelector('.pokemon_name').textContent === n, name),
        add: async (team, name) => {
            // no celular só um time fica à vista por vez
            if (await p.isVisible(`#teamTab${team}`)) await p.click(`#teamTab${team}`);
            const count = await p.locator(`#roster${team}Strip img`).count();
            await p.fill(`#fighter${team}Input`, name);
            await p.press(`#fighter${team}Input`, 'Enter');
            await w(([i, c]) => document.querySelectorAll(`#roster${i}Strip img`).length > c, [team, count]);
        },
        roster: (team) => p.$$eval(`#roster${team}Strip img`, (images) => images.map((image) => image.alt)),
    };
};

const suite = (title, register) => describe(title, { concurrency: 4 }, () => {
    let app;
    let browser;
    before(async () => {
        app = await startServer();
        browser = await launchBrowser();
    });
    after(async () => {
        await browser.close();
        app.close();
    });

    register((name, body) => test(name, { timeout: 120000 }, async () => {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
        try {
            const page = await context.newPage();
            page.setDefaultTimeout(15000);
            const errors = [];
            page.on('pageerror', (error) => errors.push(error.message));
            await body(helpersFor(page, app.url));
            assert.deepStrictEqual(errors, [], 'erros de JavaScript');
        } finally {
            await context.close();
        }
    }));
});

module.exports = { suite, startServer, launchBrowser, fits };
