# Etapa 5: Pokémon do dia — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Desafio diário de adivinhação com pistas.

**Architecture:** `js/daily.js` e `css/daily.css`, ligados ao roteador. Estado relido do armazenamento a cada chute.

**Tech Stack:** HTML, CSS, JavaScript puros; PokéAPI; testes com playwright-core fora do repositório.

**Spec:** `docs/superpowers/specs/2026-12-03-etapa5-pokemon-do-dia-design.md`

## Global Constraints
- Sem dependências. Textos novos em PT e EN.
- Chaves: `pokedexDaily` (`{date, guesses, result}`), `pokedexDailyStreak` (`{count, lastWin}`). Datas `AAAA-MM-DD` locais.
- Nomes pela lista de espécies da PokéAPI (id da espécie = id do Pokémon). Cache `pokedex-shell-v7`.

## Review Focus
- Virada da meia-noite com a tela aberta: o chute não cai no dia antigo.
- Armazenamento corrompido: começa um dia limpo.
- Nome digitado com pontuação ou espaço ("Mr. Mime"): aceito.
- Área de transferência negada: o texto fica na tela para copiar.
- A resposta não aparece em texto antes do fim.

### Task 1: Desafio
**Files:** Create `js/daily.js`, `css/daily.css`. Modify `index.html`, `js/navigation.js`, `js/i18n.js`, `js/achievements.js`, `css/screens.css`, `sw.js`.

**Interfaces:** Produces `dayKey(date?): string`; `dailyId(key): number` (1–1025); `dailyClues(guess, answer): {types, gen, height, weight}` com símbolos; `enterDaily()`.

- [ ] Testes: menu e rota; sorteio; pistas; chute válido, inexistente, repetido; silhueta e grito; vitória; derrota; persistência; sequência; virada do dia; compartilhar; falha de rede; armazenamento corrompido; idioma.
- [ ] Ver falhar, implementar, ver passar, commit.

### Task 2: Entrega
- [ ] Testes das cinco etapas e regressão; capturas em 320px e desktop; PR sem merge.
