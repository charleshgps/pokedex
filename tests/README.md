# Testes

Testes de navegador do app. Cada um abre a página de verdade num servidor local.

## Rodar

Precisa de Node 22 ou mais novo, do Google Chrome instalado e de internet.

```sh
cd tests
npm install
npm test
```

Um arquivo só: `node --test batalha.test.js`.
Um teste pelo nome: `node --test --test-name-pattern="meia-noite" pokemon-do-dia.test.js`.

## No GitHub

O workflow `.github/workflows/testes.yml` roda tudo em cada pull request e em cada envio para a `main`.
Se falhar, as imagens das telas ficam anexadas à execução por 7 dias (artefato `telas`).

## Arquivos

| Arquivo | O que cobre |
|---|---|
| `navegacao.test.js` | endereços, botão voltar, tipos traduzidos, times salvos |
| `colecao-comparar.test.js` | Minha coleção e Comparar |
| `batalha.test.js` | batalha jogável, dificuldades, análise do time |
| `captura-duelo.test.js` | Captura e duelo para duas pessoas |
| `nomes.test.js` | Pokémon com formas: busca e exibição pelo nome da espécie |
| `falhas.test.js` | rede lenta ou falhando e ações que se atropelam |
| `offline.test.js` | o que o service worker guarda |
| `pokemon-do-dia.test.js` | desafio diário (com o relógio fixado) |
| `aparelho.test.js` | todas as telas em celular e computador, modo offline |
| `sem-rolagem.test.js` | cada tela cabe na janela (celular, tablet e computador, de 360×640 a 1280×931; nos menores, também sem a fonte da web), com listas cheias |

## Bom saber

- Os testes usam a PokéAPI real. Se ela estiver lenta ou fora do ar, eles falham por tempo.
- `BROWSER_CHANNEL=msedge` roda no Edge em vez do Chrome.
- `SCREENSHOTS=<pasta>` faz `aparelho.test.js` salvar imagens de cada tela.
- Nada daqui faz parte do app: a pasta não entra no cache offline nem precisa de build.
