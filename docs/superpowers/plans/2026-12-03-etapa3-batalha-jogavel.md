# Etapa 3: Batalha jogável — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Luta jogável com três dificuldades e análise de fraquezas do time.

**Architecture:** `js/battle.js` continua dono do motor (dano, troca ao desmaiar, fim de luta); `js/play.js` conduz os turnos; `js/team-analysis.js` faz a análise.

**Tech Stack:** HTML, CSS, JavaScript puros; PokéAPI; testes com playwright-core fora do repositório.

**Spec:** `docs/superpowers/specs/2026-12-03-etapa3-batalha-jogavel-design.md`

## Global Constraints
- Sem dependências. Textos novos em PT e EN.
- Chaves salvas: `pokedexBattleStyle` (`auto`|`play`), `pokedexDifficulty` (`easy`|`medium`|`hard`, padrão `medium`).
- Médio escolhe o golpe de maior dano em 75% das vezes.
- Cache `pokedex-shell-v5` com os arquivos novos.

## Review Focus
- Tabela de tipos falha no meio: turno não é gasto, nada trava (também na automática).
- Toques repetidos durante o turno: só o primeiro vale.
- "Reiniciar campanha" ou troca de modo durante a luta: ignorados.
- Sair da tela e voltar: a luta continua.
- Dificuldade salva com valor inválido: cai em Médio.

### Task 1: Luta jogável
**Files:** Create `js/play.js`, `css/play.css`. Modify `js/battle.js`, `js/campaign.js`, `index.html`, `js/i18n.js`.

**Interfaces:** Produces em `battle.js`: `prepareBattle()`, `executeAttack(attackerSide, defenderSide, move)`, `movesOf(fighter)`, `effectOf(moveType, defenderTypes)`, `endBattle(winningSide, losingSide, { record })`. Em `play.js`: `startPlayBattle()`.

- [ ] Testes: padrão e persistência das escolhas; automática continua; golpes e dano; aviso por nível; troca gasta turno; desmaio com escolha grátis; vitória e desistência; golpe do adversário por nível; troca no Difícil; falha da tabela; pausa ao sair; campanha; idioma.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 2: Análise do time
**Files:** Create `js/team-analysis.js`. Modify `index.html`, `js/i18n.js`, `css/play.css`.

**Interfaces:** Produces `analyzeRoster(roster): Promise<{threats, suggestions}|null>`.

- [ ] Testes: dois Pokémon de Fogo (ameaças Água, Terrestre, Pedra; Planta sugerida primeiro); sem ameaças; time vazio; falha e nova tentativa; atualiza com o time.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 3: Entrega
- [ ] `sw.js` v5; testes das três etapas e regressão; capturas em 320px e desktop; PR sem merge.
