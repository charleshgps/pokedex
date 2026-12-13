// Cada tela cabe inteira na janela: sem rolar e sem controle escondido.
const { describe, test, before, after } = require('node:test');
const assert = require('node:assert');
const { startServer, launchBrowser, fits } = require('./support/harness');

// inclui celular alto, tablet e computador com mais de 760 de altura
const SIZES = [[360, 640], [390, 700], [360, 800], [390, 844], [700, 800], [1280, 600], [1366, 650], [1280, 780], [1280, 890], [1280, 931]];
const NADA_SOBRA = { sobraV: 0, sobraH: 0, cobertos: [], cortados: [] };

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
        // nos menores, também sem a fonte da web (internet lenta ou primeira visita sem rede)
        const runs = [...sizes.map((size) => [...size, false]),
            ...sizes.filter(([w, h]) => (w === 360 && h === 640) || (w === 1280 && h === 600)).map((size) => [...size, true])];
        for (const [width, height, noFonts] of runs) {
            test(`${name} ${width}x${height}${noFonts ? ' sem a fonte' : ''}`, { timeout: 120000 }, async () => {
                const context = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' });
                try {
                    if (noFonts) await context.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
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

    scenario('pokédex: não encontrado sem favoritos', async ({ page, url }) => {
        await page.goto(`${url}#pokedex/133`);
        await page.waitForSelector('.evolution-node', { state: 'attached' });
        await page.click('[data-tab=favorites]');
        await page.fill('.input_search', 'zzzz');
        await page.press('.input_search', 'Enter');
        await page.waitForSelector('.pokemon-stage.not-found');
        await check(page, 'não encontrado');
        const spill = await page.evaluate(() => {
            const text = document.querySelector('.pokemon_data');
            const bottom = text.getBoundingClientRect().top + text.scrollHeight;
            return bottom - document.querySelector('#pokedexScreen .bezel').getBoundingClientRect().bottom;
        });
        assert.ok(spill <= 0, `mensagem passa ${spill}px da moldura`);
    });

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

    const FAVORITES = range(30).map((i) => ({
        id: i + 1,
        name: 'crabominable',
        sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${i + 1}.png`,
    }));

    // 133 tem a maior evolução; 376 (aço e psíquico) a maior lista de fraquezas
    for (const id of [133, 376]) {
        scenario(`pokédex ${id}`, async ({ page, url, width }) => {
            await page.goto(`${url}#pokedex/${id}`);
            await page.waitForSelector('.evolution-node', { state: 'attached' });
            await page.waitForSelector('.weakness-item', { state: 'attached' });
            await page.waitForFunction(() => document.querySelector('#pokemonDescription strong'));
            const wide = width >= 900;
            assert.strictEqual(await page.isVisible('[data-tab=status]'), !wide, 'aba Status só em tela estreita');
            assert.strictEqual(await page.isVisible('.stats'), wide, 'atributos sempre à vista em tela larga');
            for (const tab of ['about', 'weaknesses', 'evolution', 'favorites', ...(wide ? [] : ['status'])]) {
                await page.click(`[data-tab=${tab}]`);
                await check(page, tab);
                const stage = await page.locator('.pokemon-stage').boundingBox();
                assert.ok(stage.height >= 56, `${tab}: visor com ${stage.height}px`);
                if (tab === 'evolution' && id === 133) {
                    assert.strictEqual(await page.locator('.evolution-node:visible').count(), 9);
                }
                if (tab === 'favorites') {
                    assert.deepStrictEqual(await walk(page, '#pokedexScreen', '.favorite-item'), range(30), 'todos os favoritos');
                    await check(page, 'última página de favoritos');
                }
            }
            await page.fill('.input_search', 'zzzz');
            await page.press('.input_search', 'Enter');
            await page.waitForSelector('.pokemon-stage.not-found');
            await check(page, 'não encontrado');
            // a caixa pode encolher e o texto vazar dela: mede o texto
            const spill = await page.evaluate(() => {
                const text = document.querySelector('.pokemon_data');
                const bottom = text.getBoundingClientRect().top + text.scrollHeight;
                return bottom - document.querySelector('#pokedexScreen .bezel').getBoundingClientRect().bottom;
            });
            assert.ok(spill <= 0, `mensagem passa ${spill}px da moldura`);
        }, { storage: { pokedexFavorites: FAVORITES } });
    }

    const sprite = (id) => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
    const fighter = (id, name, types, hp = 100) => ({ id, name, types, hp, sprite: sprite(id) });
    const SIX = range(6).map(() => fighter(6, 'charizard-mega-x', ['fire', 'flying']));

    // times prontos, sem depender da busca
    const setRosters = (page, one, two) => page.evaluate(async ([a, b]) => {
        await team1.ready;
        await team2.ready;
        [[team1, a, 0], [team2, b, 1]].forEach(([team, list, n]) => {
            team.roster = list.map((f) => ({
                name: f.name, id: f.id, sprite: f.sprite, types: f.types,
                stats: { hp: f.hp, atk: 80, def: 80, satk: 80, sdef: 80, spd: 50 },
                moves: ['Lança-Chamas Devastador', 'Investida Trovão Selvagem', 'Garra do Dragão Ancião', 'Golpe Aéreo Cortante']
                    .map((name) => ({ name, power: 40, type: 'normal', damageClass: 'physical' })),
                maxHp: f.hp * 3, currentHp: f.hp * 3,
            }));
            team.activeIndex = 0;
            renderFighterCard(battleSides[n].card, team.roster[0]);
            renderRosterStrip(battleSides[n].strip, team);
        });
        updateFightButtonState();
    }, [one, two]);

    const tap = async (page, selector) => { if (await page.isVisible(selector)) await page.click(selector); };

    for (const lang of ['pt', 'en']) {
        scenario(`batalha: preparação (${lang})`, async ({ page, url }) => {
            await page.goto(`${url}#batalha`);
            await check(page, 'times vazios');
            await setRosters(page, SIX, SIX);
            await tap(page, '#teamTab1');
            await check(page, 'time 1 cheio');
            await tap(page, '#teamTab2');
            await check(page, 'time 2 cheio');
            await tap(page, '#teamTab1');
            await page.click('#filtersToggle1');
            await check(page, 'filtros abertos');
            assert.strictEqual(await page.isVisible('#fighter1Category'), true);
            await page.click('#filtersToggle1');
            await page.click('#analyze1');
            await page.waitForSelector('#teamAnalysis .threat-row');
            await check(page, 'análise');
            await page.click('#analysisClose');
            await page.click('#battleStylePlay');
            await page.click('#level-hard');
            await check(page, 'eu jogo, difícil');
        }, { storage: { pokedexLang: lang } });
    }

    scenario('batalha: depois da luta', async ({ page, url, width }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, [fighter(6, 'charizard-mega-x', ['fire'], 100)], [fighter(9, 'blastoise', ['water'], 1)]);
        await page.click('#fightButton');
        await page.waitForFunction(() => !document.getElementById('fightButton').disabled
            && /venceu/.test(document.getElementById('battleLog').textContent));
        await page.waitForTimeout(1800); // confete
        await check(page, 'arena');
        assert.strictEqual(await page.isVisible('#fighter1Card'), true);
        assert.strictEqual(await page.isVisible('#fighter2Card'), true, 'os dois lados à vista');
        if (width < 900) {
            assert.match(await page.textContent('#battleLastLine'), /venceu/);
            assert.strictEqual(await page.isVisible('#battleLog'), false, 'registro só na vista dele');
            await page.click('#battleViewLog');
        }
        await check(page, 'registro');
        assert.ok((await page.locator('#battleLog p:visible').count()) > 0);
        assert.match(await page.locator('#battleLog p:visible').last().textContent(), /venceu/, 'abre no fim');
    });

    scenario('batalha: campanha e captura', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await page.click('#battleModeCampaign');
        await page.waitForFunction(() => team2.roster.length === 3);
        await setRosters(page, SIX.map((f) => ({ ...f, name: 'charizard-mega-x' })), SIX);
        await page.click('#battleStylePlay');
        await check(page, 'campanha');
        await page.click('#battleModeCapture');
        await page.waitForFunction(() => wild && team2.roster.length === 1);
        await check(page, 'captura');
    });

    scenario('batalha: captura sem time', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await page.click('#battleModeCapture');
        await page.waitForFunction(() => wild && team2.roster.length === 1);
        await check(page, 'captura sem time');
    });

    // os dois lutadores à vista e o registro aberto no último lance
    const checkFight = async (page, label) => {
        await check(page, label);
        assert.strictEqual(await page.isVisible('#fighter1Card'), true, `${label}: seu lutador`);
        assert.strictEqual(await page.isVisible('#fighter2Card'), true, `${label}: adversário`);
        for (const id of ['#fighter1Random', '#filtersToggle1', '#fighter1Input']) {
            assert.strictEqual(await page.isVisible(id), false, `${label}: ${id} é da preparação`);
        }
        const lines = page.locator('#battleLog p:visible');
        assert.ok((await lines.count()) > 0, `${label}: registro`);
        const last = await page.evaluate(() => document.getElementById('battleLog').lastElementChild.textContent);
        assert.strictEqual(await lines.last().textContent(), last, `${label}: último lance`);
    };
    const idle = (page) => page.waitForFunction(() => document.getElementById('playPanel').hidden
        || !document.getElementById('playPanel').classList.contains('play-busy'));

    scenario('luta: eu jogo', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        await page.click('#battleStylePlay');
        await page.click('#level-easy');
        await page.click('#fightButton');
        await page.waitForSelector('#playPanel .move-btn:not([disabled])');
        await checkFight(page, 'golpes');
        for (let turn = 0; turn < 2; turn += 1) {
            await page.locator('#playPanel .move-btn').first().click();
            await idle(page);
        }
        await checkFight(page, 'depois de dois turnos');
        await page.evaluate(() => { play.mustChoose = true; renderPlayPanel(); });
        await checkFight(page, 'troca obrigatória');
    });

    scenario('luta: duelo', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        await page.click('#battleStyleDuel');
        await page.click('#fightButton');
        await page.waitForSelector('#playPanel .move-btn:not([disabled])');
        await checkFight(page, 'jogador 1');
        await page.locator('#playPanel .move-btn').first().click();
        await checkFight(page, 'passe o aparelho');
        await page.click('#duelReady');
        await checkFight(page, 'jogador 2');
    });

    scenario('luta: captura', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        await page.click('#battleModeCapture');
        await page.waitForFunction(() => wild && team2.roster.length === 1);
        await page.click('#fightButton');
        await page.waitForSelector('#playPanel .move-btn:not([disabled])');
        await checkFight(page, 'captura');
    });

    scenario('luta: com filtros e análise abertos', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        await tap(page, '#teamTab1');
        await page.click('#filtersToggle1');
        await page.click('#analyze1');
        await page.waitForSelector('#teamAnalysis .threat-row');
        await page.click('#fightButton');
        await page.waitForTimeout(2000);
        await check(page, 'luta automática');
        assert.strictEqual(await page.isVisible('#fighter1Card'), true);
        assert.strictEqual(await page.isVisible('#fighter2Card'), true);
        // no celular a luta automática mostra o último lance; na tela larga, o registro
        assert.strictEqual(await page.locator('#battleLastLine, #battleLog p').filter({ visible: true }).count() > 0, true);
    });

    // uma fonte ou imagem que chega depois muda a altura dos itens, não a da lista
    scenario('páginas refeitas quando os itens crescem', async ({ page, url }) => {
        await page.goto(`${url}#hall`);
        await page.waitForSelector('#hallOfFameScreen .pager-status');
        await page.waitForTimeout(800);
        const before = await page.textContent('#hallOfFameScreen .pager-status');
        await page.addStyleTag({ content: '.hof-card { padding-block: 40px; }' });
        await page.waitForTimeout(800);
        assert.notStrictEqual(await page.textContent('#hallOfFameScreen .pager-status'), before);
        await check(page, 'itens maiores');
        const spill = await page.evaluate(() => {
            const items = [...document.querySelectorAll('#hallOfFameScreen .hof-card')].filter((el) => !el.hidden);
            return Math.round(items.at(-1).getBoundingClientRect().bottom - items[0].parentElement.getBoundingClientRect().bottom);
        });
        assert.ok(spill <= 0, `item passa ${spill}px da lista`);
    }, { sizes: [[360, 800], [1280, 780]], storage: { pokedexHallOfFame: HALL } });

    // golpes de nome comprido e todos com aviso de efeito: o painel mais alto possível
    scenario('luta: captura no pior caso', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await page.click('#battleModeCapture');
        await page.waitForFunction(() => wild && team2.roster.length === 1);
        await setRosters(page, SIX.map((f) => ({ ...f, name: 'charizard-mega-x' })), [fighter(740, 'crabominable-mega-x', ['rock', 'steel'], 100)]);
        await page.click('#fightButton');
        await page.waitForSelector('#playPanel .move-btn:not([disabled])');
        await page.waitForTimeout(800);
        assert.strictEqual(await page.locator('#playPanel .move-btn:has-text("fraco")').count(), 4);
        await check(page, 'pior caso');
    }, { sizes: [[360, 640], [1280, 600], [1280, 931]] });

    for (const lang of ['pt', 'en']) {
        scenario(`luta: registro e tipos (${lang})`, async ({ page, url }) => {
            await page.goto(`${url}#batalha`);
            await setRosters(page, SIX, SIX);
            await page.click('#battleStylePlay');
            await page.click('#fightButton');
            await page.waitForSelector('#playPanel .move-btn:not([disabled])');
            await page.evaluate(() => logMessage(t('battle.log.attack', {
                attacker: 'Charizard-mega-x', move: 'Lança-Chamas Devastador', damage: 126, defender: 'Charizard-mega-x',
            }) + t('battle.log.crit') + t('battle.log.notVeryEffective')));
            await page.waitForTimeout(400);
            await check(page, 'lance longo');
            const spill = await page.evaluate(() => {
                const log = document.getElementById('battleLog');
                const lines = [...log.children].filter((line) => line.checkVisibility());
                return Math.round(lines.at(-1).getBoundingClientRect().bottom - log.getBoundingClientRect().bottom);
            });
            assert.ok(spill <= 0, `o lance passa ${spill}px do registro`);
            assert.strictEqual(await page.isVisible('#fighter2Card .type-badge >> nth=0'), true, 'tipo do adversário');
        }, { sizes: [[360, 640], [390, 844], [1280, 600]], storage: { pokedexLang: lang } });
    }

    // abaixo do suportado a página rola, mas nada pode ficar tampado
    scenario('tela pequena: a busca continua livre', async ({ page, url }) => {
        await page.goto(`${url}#pokedex/133`);
        await page.waitForSelector('.evolution-node', { state: 'attached' });
        await page.click('[data-tab=favorites]');
        await page.waitForTimeout(500);
        await page.locator('.input_search').scrollIntoViewIfNeeded();
        const free = await page.evaluate(() => {
            const input = document.querySelector('.input_search');
            const box = input.getBoundingClientRect();
            return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === input;
        });
        assert.strictEqual(free, true, 'busca tampada');
    }, { sizes: [[360, 600], [640, 360], [740, 360], [568, 320]], storage: { pokedexFavorites: FAVORITES } });

    // fora dos tamanhos suportados, mas uma janela comum: os cartões não podem ser cortados
    scenario('batalha em janela estreita', async ({ page, url }) => {
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        await check(page, 'preparação');
    }, { sizes: [[600, 700], [900, 600]] });

    const status = (page, screen) => page.textContent(`${screen} .pager-status`);

    scenario('favoritar não volta os favoritos para a página 1', async ({ page, url }) => {
        await page.goto(`${url}#pokedex/1`);
        await page.waitForSelector('.evolution-node', { state: 'attached' });
        await page.click('[data-tab=favorites]');
        const next = '#extraPanelFavorites .pager-next';
        await page.click(next);
        await page.click(next);
        const [before] = (await status(page, '#extraPanelFavorites')).split(' / ');
        assert.strictEqual(before, '3');
        await page.locator('#extraPanelFavorites .favorite-item:visible').first().click();
        await page.waitForTimeout(1500);
        assert.strictEqual((await status(page, '#extraPanelFavorites')).split(' / ')[0], '3', 'abrir um favorito');
        await page.click('#btnFavorite'); // tira o que acabou de abrir
        await page.waitForTimeout(500);
        assert.strictEqual((await status(page, '#extraPanelFavorites')).split(' / ')[0], '3', 'desfavoritar');
    }, { sizes: [[360, 640], [390, 844]], storage: { pokedexFavorites: FAVORITES } });

    scenario('teclado: o foco fica nos botões de página até a última', async ({ page, url }) => {
        await page.goto(`${url}#hall`);
        await page.waitForSelector('#hallOfFameScreen .pager-status');
        await page.waitForTimeout(800);
        const focused = () => page.evaluate(() => document.activeElement.className);
        const pages = Number((await status(page, '#hallOfFameScreen')).split(' / ')[1]);
        await page.focus('#hallOfFameScreen .pager-next');
        for (let i = 1; i < pages; i += 1) await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
        assert.match(await focused(), /pager-prev/);
        for (let i = 1; i < pages; i += 1) await page.keyboard.press('Enter');
        await page.waitForTimeout(300);
        assert.match(await focused(), /pager-next/);
    }, { sizes: [[390, 844], [1280, 780]], storage: { pokedexHallOfFame: HALL } });

    scenario('páginas com bastante item', async ({ page, url, width, height }) => {
        const count = async (hash, list) => {
            await page.goto(`${url}#${hash}`);
            await page.waitForSelector(`${list} + .pager:not([hidden])`);
            await page.waitForTimeout(800);
            return page.locator(`${list} > :visible`).count();
        };
        const cells = await count('colecao', '#collectionGrid');
        assert.ok(cells >= (height >= 800 ? 12 : 9), `coleção com ${cells} por página`);
        await check(page, 'coleção');
        const wins = await count('hall', '#hallOfFameGrid');
        assert.ok(wins >= 4, `hall com ${wins} por página (${width}x${height})`);
        await check(page, 'hall');
    }, { sizes: [[360, 640], [390, 640], [390, 844], [1280, 600]], storage: { pokedexHallOfFame: HALL } });

    scenario('menu: o desenho aparece inteiro', async ({ page, url }) => {
        await page.goto(url);
        await page.waitForFunction(() => document.getElementById('menuSprite').complete && document.getElementById('menuSprite').naturalWidth > 0);
        const spill = await page.evaluate(() => {
            const lcd = document.querySelector('.menu-lcd').getBoundingClientRect();
            const sprite = document.getElementById('menuSprite').getBoundingClientRect();
            return Math.round(sprite.bottom - (lcd.bottom - 3));
        });
        assert.ok(spill <= 0, `desenho cortado em ${spill}px`);
    }, { sizes: [[320, 568], [360, 640], [1280, 600], [1280, 931]] });

    // cada paginador vigia a própria lista: os trocados têm de parar
    scenario('paginadores antigos são desligados', async ({ page, url }) => {
        await page.addInitScript(() => {
            const live = new Set();
            const Native = ResizeObserver;
            window.liveObservers = () => live.size;
            window.ResizeObserver = class extends Native {
                observe(...args) { live.add(this); super.observe(...args); }
                disconnect() { live.delete(this); super.disconnect(); }
            };
        });
        await page.goto(`${url}#pokedex/1`);
        await page.waitForSelector('.evolution-node', { state: 'attached' });
        await page.click('#btnFavorite');
        await page.click('#btnFavorite');
        const before = await page.evaluate(() => liveObservers());
        for (let i = 0; i < 6; i += 1) await page.click('#btnFavorite');
        assert.strictEqual(await page.evaluate(() => liveObservers()), before, 'favoritos');
        await page.goto(`${url}#batalha`);
        await setRosters(page, SIX, SIX);
        const analyze = async () => {
            await page.click('#analyze1');
            await page.waitForSelector('#teamAnalysis .threat-row');
            await page.click('#analysisClose');
        };
        await analyze();
        const open = await page.evaluate(() => liveObservers());
        for (let i = 0; i < 3; i += 1) await analyze();
        assert.strictEqual(await page.evaluate(() => liveObservers()), open, 'análise');
    }, { sizes: [[390, 844]], storage: { pokedexFavorites: FAVORITES } });
});
