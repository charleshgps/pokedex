# Etapa 2: Coleção e Comparar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Mostrar a coleção de Pokémon vistos e comparar dois Pokémon.

**Architecture:** Uma tela e um par JS/CSS por função, ligadas ao roteador de `js/navigation.js`. Scripts clássicos com escopo global compartilhado.

**Tech Stack:** HTML, CSS, JavaScript puros; PokéAPI; testes de navegador com playwright-core, fora do repositório.

**Spec:** `docs/superpowers/specs/2026-12-03-etapa2-colecao-comparar-design.md`

## Global Constraints
- Sem dependências no projeto. Textos novos em PT e EN via `js/i18n.js`.
- Gerações: 1–151, 152–251, 252–386, 387–493, 494–649, 650–721, 722–809, 810–905, 906–1025.
- Todo arquivo novo entra em `SHELL_FILES` do `sw.js`; cache `pokedex-shell-v4`.

## Review Focus
- Endereço com lixo (`#comparar/%3Cx%3E/999999`): o lado avisa "não encontrado", sem erro de JS.
- Duas buscas seguidas no mesmo lado: vale a última.
- `pokedexViewedIds` corrompido (não é lista): o app abre e a coleção mostra 0.
- Lista de nomes falha: a coleção continua, e "Tentar de novo" recupera.
- Troca de idioma com as telas abertas: textos atualizam.

### Task 1: Vistos e coleção
**Files:** Create `js/collection.js`, `css/collection.css`. Modify `index.html`, `js/script.js`, `js/navigation.js`, `js/pokemon-filters.js`, `js/i18n.js`, `css/screens.css`.

**Interfaces:** Produces `renderCollectionScreen(): void`; `openRoute(hash: string): void` (cria entrada no histórico e aplica a rota); `onEnterScreen[name](params: string[])`.

- [ ] Testes: abrir o app no menu não marca nada; abrir a Pokédex marca `[1]`; `#colecao` com vistos `[1,3]` mostra 151 encaixes, 2 `.seen`, nomes só nos vistos, nenhum atributo com o nome de um não visto; clicar em não visto não muda a tela; clicar em visto abre `#pokedex/3`; aba Johto mostra 100; armazenamento corrompido; falha e nova tentativa dos nomes; troca de idioma.
- [ ] Ver falhar, implementar, ver passar, commit.

`getAllPokemonList` não pode manter em cache um resultado de falha.

### Task 2: Comparar
**Files:** Create `js/compare.js`, `css/compare.css`. Modify `index.html`, `js/navigation.js`, `js/i18n.js`.

**Interfaces:** Consumes `openRoute`, `getTypeDamageRelations(type)`, `getTypeName(type)`. Produces `enterCompare(params: string[]): void`; `bestMultiplier(attackerTypes, defenderTypes): Promise<number|null>`. Lado vazio no endereço: `-`.

- [ ] Testes: botão da Pokédex abre `#comparar/25`; `#comparar/25/95` mostra os dois, totais 320 e 385, maior valor com `.win`; vantagem ×0 (Pikachu em Onix) e ×2 (Onix em Pikachu); busca atualiza o endereço sem crescer o histórico; não encontrado preserva o outro lado; endereço com lixo; duas buscas seguidas; não marca como visto; troca de idioma.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 3: Entrega
**Files:** Modify `sw.js`.

- [ ] Cache `v4` com os quatro arquivos novos.
- [ ] Rodar testes das etapas 1 e 2 e a regressão do redesenho; conferir capturas em 320px e desktop.
- [ ] Commit, push, PR. Sem merge.
