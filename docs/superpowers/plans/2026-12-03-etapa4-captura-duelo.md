# Etapa 4: Captura e duelo — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Captura de Pokémon selvagens e duelo para duas pessoas.

**Architecture:** `js/play.js` segue dono do painel e do turno solo; `js/capture.js` cuida do selvagem e da bola; `js/duel.js` do turno a dois.

**Tech Stack:** HTML, CSS, JavaScript puros; PokéAPI; testes com playwright-core fora do repositório.

**Spec:** `docs/superpowers/specs/2026-12-03-etapa4-captura-duelo-design.md`

## Global Constraints
- Sem dependências. Textos novos em PT e EN.
- 10 bolas por encontro. Chance: `(1 - 2/3 * vida/vidaMáx) * (0.25 + 0.75 * taxa/255)`.
- Capturados em `pokedexCaptured` (ids sem repetição). Cache `pokedex-shell-v6`.

## Review Focus
- Selvagem que não carrega: aviso, "Procurar outro" recupera, luta desabilitada.
- Trocar de modo enquanto o selvagem carrega: ele não invade o Time 2.
- Sair da Captura (inclusive para Campanha concluída): o Time 2 salvo volta.
- Encontro encerrado não pode ser relutado para capturar de novo.
- Escolha do Jogador 1 não aparece na tela do Jogador 2.

### Task 1: Captura
**Files:** Create `js/capture.js`, `css/capture.css`. Modify `js/battle.js`, `js/campaign.js`, `js/play.js`, `js/collection.js`, `js/achievements.js`, `index.html`, `js/i18n.js`.

**Interfaces:** Produces `battleMode` (`free`|`campaign`|`capture`) e `setBattleMode(mode)`; `captureChance(fighter, rate): number`; `markCaptured(id)`; `findWild()`.

- [ ] Testes: modo e time salvo; selvagem não salvo nem visto; chance e porcentagem escondida no Difícil; captura; falha gasta bola e turno; bolas acabam; desmaio e fuga; falha de carga; troca de modo durante a carga; coleção e conquistas.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 2: Duelo
**Files:** Create `js/duel.js`. Modify `js/play.js`, `js/battle.js`, `index.html`, `js/i18n.js`.

**Interfaces:** Consumes `executeAttack`, `sendOut(side, index)`, `loadBattleTypes()`. Produces `startDuel()`; `endBattle(w, l, { record, achievements })`.

- [ ] Testes: opção só no Livre; ordem das escolhas e tela de passagem sem golpes; resolução; troca; desmaio; vitória no Hall sem conquista; desistência; falha da tabela; idioma.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 3: Entrega
- [ ] `sw.js` v6; testes das quatro etapas e regressão; capturas em 320px; PR sem merge.
