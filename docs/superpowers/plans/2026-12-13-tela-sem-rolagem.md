# Telas sem rolagem: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada tela da Pokédex cabe inteira na janela, sem rolar, no celular e no computador.

**Architecture:** A tela passa a ter a altura da janela e o aparelho vira uma coluna flexível. Um paginador único (`js/pager.js`) esconde com `hidden` os itens fora da página, sem tirá-los do DOM. Controles secundários vão para abas ou painéis.

**Tech Stack:** HTML, CSS e JavaScript sem build; testes com `node:test` e `playwright-core` (Chrome).

**Spec:** `docs/superpowers/specs/2026-12-13-tela-sem-rolagem-design.md`

## Global Constraints

- Suportado: celular em pé a partir de 360×640 e computador a partir de 1280×600.
- Abaixo disso a página pode rolar: `.screen { height: max(100dvh, 600px) }`.
- Proibido: rolagem interna, reduzir teclas ou fontes abaixo do tamanho atual, cortar conteúdo com `overflow: hidden`.
- Temas, idiomas, endereços (`#pokedex/25`) e chaves do `localStorage` não mudam.
- Todo texto novo entra em `js/i18n.js` em pt e en.
- Arquivo novo entra em `SHELL_FILES` do `sw.js`; `SHELL_CACHE` passa a `pokedex-shell-v11`.
- Ramo `tela-sem-rolagem`, um pull request. Não mesclar sem pedido.

## Review Focus

1. Girar o celular ou redimensionar na página 5 da Coleção: a página é ajustada ao novo total, nunca fica vazia (Tarefa 3).
2. Lista que encolhe (Limpar histórico na página 3): volta à página 1, sem botões (Tarefa 2).
3. Textos longos em inglês ou português e nomes como "Charizard Mega X" em 360 de largura: nada passa da borda (Tarefas 7 e 8).
4. Barra de endereço do celular aparecendo e sumindo (altura 640 → 700): recalcula sem pular para a página 1 (Tarefa 2).
5. Aviso de conquista sobre os botões de página ou de golpe: não bloqueia o toque (já tem `pointer-events: none`; conferido na Tarefa 2).

---

### Task 1: Base, medida de "cabe na tela" e Menu

**Files:**
- Create: `tests/sem-rolagem.test.js`
- Modify: `tests/support/harness.js`, `css/styles.css` (`.screen`, `.device`, `.device-top`, `.lens`), `css/screens.css` (menu)

**Interfaces:**
- Produces: `fits(page): Promise<{ sobraV: number, sobraH: number, cobertos: string[] }>`, exportado por `harness.js`; `SIZES = [[360,640],[390,700],[1280,600],[1366,650]]` e `check(page, label)` em `sem-rolagem.test.js`, que as tarefas seguintes estendem.
- Produces: `.device` é `flex: 1; min-height: 0; display: flex; flex-direction: column`; a classe `.fill` (`flex: 1; min-height: 0`) marca o filho que absorve a altura.

- [ ] **Step 1: Escrever o teste que falha.** `fits` remove `.achievement-toast` e devolve: `sobraV = scrollHeight - innerHeight`, `sobraH = scrollWidth - innerWidth`, e em `cobertos` o id ou texto de todo `button, input, select` visível da `.screen.active` cujo centro, via `elementFromPoint`, não seja ele mesmo nem um descendente. `check` afirma:

```js
assert.deepStrictEqual(await fits(page), { sobraV: 0, sobraH: 0, cobertos: [] }, label);
```

Primeiro caso: `menu`, em cada tamanho de `SIZES`.

- [ ] **Step 2:** `cd tests && node --test sem-rolagem.test.js` deve FALHAR com `sobraV` perto de 220.
- [ ] **Step 3: Implementar.** `.screen { height: max(100dvh, 600px); padding: 8px 12px 14px }`. Em `@media (max-height: 760px)`: `.lens` 40px, `.device { gap: 8px }`. O `.menu-lcd` vira `.fill` e o sprite usa `height: clamp(56px, 14vh, 112px)`; `.menu-btn` `min-height: clamp(56px, 10vh, 84px)`.
- [ ] **Step 4:** O mesmo comando deve PASSAR. `npm test` sem novas falhas.
- [ ] **Step 5:** `git commit -m "Ajusta a base e o menu para caber na janela"`

### Task 2: Paginador, Conquistas e Hall da Fama

**Files:**
- Create: `js/pager.js`
- Modify: `index.html` (script depois de `i18n.js`), `sw.js`, `js/i18n.js`, `js/achievements.js`, `js/hall-of-fame.js`, `css/styles.css` (`.pager`), `css/achievements.css`, `css/hall-of-fame.css`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Produces: `createPager(list: HTMLElement, { startAtEnd = false } = {}): { refresh(): void, first(): void }`. Insere `<nav class="pager">` logo depois de `list`, com `.pager-prev`, `.pager-status` ("2 / 7") e `.pager-next`.
- Chaves i18n: `pager.prev`, `pager.next` (rótulos acessíveis).

- [ ] **Step 1: Testes que falham.** Com `localStorage` cheio (50 entradas em `pokedexHallOfFame`):

```js
await check(page, 'conquistas'); await check(page, 'hall');
assert.strictEqual(await page.locator('.achievement-card').count(), 18);
// percorrendo com .pager-next, cada cartão fica visível exatamente uma vez
assert.strictEqual(vistos.size, 18);
// página 3 do Hall, depois "Limpar histórico"
assert.strictEqual(await page.isVisible('#hallOfFameScreen .pager'), false);
// página 2 em 390×640, depois setViewportSize 390×700
assert.ok(!(await status()).startsWith('1 /'));
```

- [ ] **Step 2:** `node --test sem-rolagem.test.js` deve FALHAR.
- [ ] **Step 3: Implementar o paginador.** Um `MutationObserver` (só `childList`) e um `ResizeObserver` na lista chamam `refresh`, então as funções de desenho existentes não mudam. A lista é `.fill`. Cálculo:

```js
const measure = () => {                 // todos os itens visíveis neste momento
    const items = [...list.children];
    const columns = items.filter((el) => el.offsetTop === items[0].offsetTop).length;
    const tallest = Math.max(...items.map((el) => el.offsetHeight));
    const style = getComputedStyle(list);
    const gap = parseFloat(style.rowGap) || 0;
    const room = list.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    return Math.max(1, columns * Math.floor((room + gap) / (tallest + gap)));
};
// refresh: ignora se clientHeight === 0 (tela escondida); mede sem o nav e,
// se sobrar item, mostra o nav e mede de novo. Ao mudar o tamanho, mantém
// visível o primeiro item da página atual.
```

Remover `max-height`/`overflow-y` de `.hall-of-fame-grid`. O `.bezel` dessas telas vira `.fill` em coluna.

- [ ] **Step 4:** `node --test sem-rolagem.test.js` e `npm test` PASSAM.
- [ ] **Step 5:** `git commit -m "Pagina as conquistas e o Hall da Fama"`

### Task 3: Coleção

**Files:**
- Modify: `index.html` (`#collectionScreen`), `js/collection.js`, `js/i18n.js`, `css/collection.css`, `tests/colecao-comparar.test.js:21`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Consumes: `createPager`.
- Produces: `#collectionPrevGen`, `#collectionGenName`, `#collectionNextGen` no lugar de `#collectionGenTabs`; dão a volta nas pontas. Chaves `collection.prevRegion`, `collection.nextRegion`.

- [ ] **Step 1: Testes que falham.** `check(page, 'colecao')`; um clique em `#collectionNextGen` mostra `Johto`, 100 `.dex-cell`, página `1 / N`; na última página, `setViewportSize(1280, 600)` mantém ao menos um `.dex-cell` visível.
- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** Trocar de região chama `pager.first()`. Remover `max-height`/`overflow-y` de `.collection-grid`. Os três `.screen-hint` viram um bloco de uma ou duas linhas.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Pagina a coleção e troca as abas de região por um seletor"`

### Task 4: Pokémon do dia

**Files:**
- Modify: `index.html` (`#dailyScreen`), `js/daily.js`, `js/i18n.js`, `css/daily.css`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Consumes: `createPager(dailyGuesses)`.
- Produces: `#dailyTabResult`, `#dailyTabGuesses`, visíveis só com o jogo terminado; abre em Resultado. Chaves `daily.tabResult`, `daily.tabGuesses`.

- [ ] **Step 1: Testes que falham.** Com relógio fixado como em `pokemon-do-dia.test.js`: `check` sem palpites, com 5 erros e com o jogo perdido, nas duas abas.
- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** `.daily-stage` com `height: clamp(96px, 18vh, 170px)`; no fim do jogo, `clamp(80px, 12vh, 120px)`. A lista é `.fill`.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Encaixa o Pokémon do dia na janela"`

### Task 5: Quiz e Comparar

**Files:**
- Modify: `css/quiz.css`, `index.html` (`#compareScreen`), `js/compare.js`, `js/i18n.js`, `css/compare.css`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Produces: `.compare-results[data-view="stats"|"advantage"]` envolvendo `#compareStats` e `#compareAdvantage`, com `#compareTabStats` e `#compareTabAdvantage`. O atributo `hidden` dos dois continua mandando como hoje. Chaves `compare.tabStats`, `compare.tabAdvantage`.

- [ ] **Step 1: Testes que falham.** `check` no Quiz (visual, respondido, som, intro e resumo do contrarrelógio com 5 pontuações) e em `#comparar/25/95` nas duas abas.
- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** `.quiz-silhouette-wrap` vira `.fill` e a imagem usa `height: 80%; max-height: 190px`. Em Comparar, sprite `clamp(56px, 11vh, 96px)`, campo e botão lado a lado, linhas de atributo mais juntas em `max-height: 760px`.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Encaixa o Quiz e o Comparar na janela"`

### Task 6: Pokédex

**Files:**
- Modify: `index.html` (`#pokedexScreen`), `js/pokemon-details.js`, `js/i18n.js`, `css/screens.css`, `css/details.css`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Consumes: `createPager` na `.favorites-grid` (recriado em `renderFavoritesPanel`, removendo o `nav` anterior).
- Produces: aba `[data-tab=status]` e `#extraPanelStatus`; abaixo de 900px de largura o `dl.stats` mora nesse painel, a partir de 900px volta para antes de `#pokedexExtra` e a aba some (`matchMedia`).

- [ ] **Step 1: Testes que falham.** `check` em `#pokedex/133` (Eevee, a maior evolução) e `#pokedex/6`, em cada aba, com 30 favoritos salvos, e no "não encontrado". Mais:

```js
assert.strictEqual(await page.locator('.evolution-node:visible').count(), 9);
```

- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** Para caber em 640 de altura: anterior/próximo viram teclas de 44px nas laterais do visor (mesmas classes `.btn-prev`/`.btn-next`, texto só para leitor de tela); `#btnCompare` vira tecla redonda na fileira de ferramentas; o visor é `.fill` (mínimo 110px); abas em 3 colunas. No estágio de Eevee, 4 colunas.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Encaixa a Pokédex na janela"`

### Task 7: Batalha, preparação

**Files:**
- Modify: `index.html` (`#battleScreen`), `js/battle.js`, `js/team-analysis.js`, `js/i18n.js`, `css/battle.css`, `css/play.css`, `tests/support/harness.js` (`add`), `tests/aparelho.test.js`, `tests/batalha.test.js`, `tests/falhas.test.js`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Produces: `#teamTab1`, `#teamTab2` (só abaixo de 560px); `showTeam(n: 1|2): void`. `#filtersToggle1/2` com `aria-expanded`, que abre `.fighter-filters` por cima da arena. `#battleViewArena`, `#battleViewLog`, aparecendo quando o registro tem linhas; `#battleLastLine` repete a última linha na vista Arena. Chaves `battle.filters`, `battle.viewArena`, `battle.viewLog`.
- Consumes: `createPager(battleLog, { startAtEnd: true })`.

- [ ] **Step 1: Testes que falham.** `check` com times vazios, times de 6, filtros abertos, análise aberta, "Eu jogo" selecionado (mostra a dificuldade), Campanha, Captura, depois de uma luta automática (vistas Arena e Registro) e com `charizard-mega-x` em inglês. O `add` do harness e os testes existentes passam a abrir a aba do time e os filtros antes de usar os controles, se visíveis.
- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** Campo + Adicionar numa linha; Aleatório, Filtros e Analisar noutra; Lutar e Reiniciar lado a lado. Em `max-height: 760px` somem título, subtítulo e o rótulo "Como lutar". A análise aberta esconde a arena.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Encaixa a preparação da batalha na janela"`

### Task 8: Batalha, luta

**Files:**
- Modify: `js/play.js:311,` `js/duel.js` (`startDuel`), `css/battle.css`, `css/play.css`, `css/capture.css`, `tests/sem-rolagem.test.js`

**Interfaces:**
- Consumes: `showTeam`, o paginador do registro.

- [ ] **Step 1: Testes que falham.** Com `setTeams` e `start` de `tests/support/battle.js`, times de 6 e 4 golpes de nome longo: `check` na escolha de golpe, na troca obrigatória, no duelo (inclusive a tela "passe o aparelho") e na captura.
- [ ] **Step 2:** Rodar e ver FALHAR.
- [ ] **Step 3: Implementar.** Com `.playing`, os dois lutadores aparecem lado a lado mesmo no celular; sprite `clamp(48px, 10vh, 96px)`; banco só com ícones (o nome continua no `aria-label`); registro `.fill` com os lances mais recentes. Remover os dois `battleArena.scrollIntoView`.
- [ ] **Step 4:** `npm test` PASSA.
- [ ] **Step 5:** `git commit -m "Encaixa a luta na janela"`

### Task 9: Fechamento

**Files:**
- Modify: `tests/aparelho.test.js`, `tests/README.md`, `README.md`

- [ ] **Step 1:** Em `aparelho.test.js`, `snap` passa a falhar também com sobra vertical nos tamanhos suportados; trocar a execução de 320×640 por 360×640.
- [ ] **Step 2:** `npm test` PASSA; com `SCREENSHOTS=<pasta>`, olhar cada imagem em busca de sobreposição e texto apertado.
- [ ] **Step 3:** Documentar o arquivo novo de teste e os tamanhos suportados.
- [ ] **Step 4:** `git commit -m "Confere que nenhuma tela rola"`, enviar o ramo e abrir o pull request.
