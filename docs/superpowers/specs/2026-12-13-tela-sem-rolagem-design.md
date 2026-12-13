# Cada tela inteira na janela, sem rolagem

## Intenção

Cada tela do app cabe na janela do celular e do computador, sem rolar a página.
Nas listas longas, a escolha foi **páginas com botões ‹ ›**, sem rolagem interna.

## Objetivos

- Nenhuma tela rola, na horizontal ou na vertical, nos tamanhos suportados.
- Nada fica cortado ou inalcançável: o que sai da vista vai para uma aba ou página.
- Temas, idiomas, endereços (`#pokedex/25`) e dados salvos continuam iguais.

## Fora do escopo

- Funções novas, mudança de visual, gesto de arrastar entre páginas.
- Não vale: texto ilegível, teclas menores que as atuais ou conteúdo escondido com `overflow: hidden`.

## Tamanhos suportados

Celular em pé a partir de 360×640 (área visível do navegador) e computador a partir de 1280×600.
Abaixo disso (celular deitado, 320×568) a página pode rolar, para nada ficar inacessível.
Com o teclado do celular aberto, o navegador desloca a página por conta própria.

## Abordagens

| Abordagem | Troca |
|---|---|
| **A. Reorganizar cada tela** (escolhida) | Mais trabalho, mas o texto e as teclas mantêm o tamanho. |
| B. Encolher o aparelho inteiro até caber | Rápida, mas Conquistas no celular ficaria com menos da metade do tamanho. |
| C. Dividir em mais telas | Muda o caminho do usuário, sobretudo na Batalha. |

## Desenho

**Base.** A tela ocupa a altura visível (`100dvh`). O aparelho é uma coluna em que o visor
principal cresce ou encolhe conforme o espaço. Em janelas baixas, o topo (lente e luzes) fica menor.

**Páginas.** Uma peça única, usada por todas as listas: `‹  2 / 7  ›`. A quantidade de itens por
página é calculada pelo espaço disponível e recalculada quando a janela muda. Com uma página só,
os botões somem.

| Tela | O que muda |
|---|---|
| Menu | Visor com o mascote encolhe; teclas mais baixas. |
| Pokédex, celular | Fixos: visor, nome, busca, anterior/próximo, ferramentas. Os atributos viram a aba **Status**, ao lado de Sobre, Fraquezas, Evolução e Favoritos. Favoritos em páginas. |
| Pokédex, computador | Continua em duas metades, mais compacta. |
| Batalha, preparação | No celular, um time por vez (abas **Time 1 / Time 2**). Os três filtros abrem em um painel **Filtros**. Título e subtítulo saem em janelas baixas. A análise do time ocupa o lugar da arena enquanto aberta. |
| Batalha, luta | Lutadores e golpes; o registro mostra os últimos lances, com páginas para os anteriores. |
| Comparar | Cartões menores; **Atributos** e **Vantagem** em abas. |
| Quiz | A silhueta se ajusta à altura. |
| Coleção | As nove gerações viram um seletor `‹ Kanto ›`; grade em páginas. |
| Conquistas, Hall da Fama | Grade em páginas. |
| Pokémon do dia | Palpites em páginas, o mais recente primeiro. No fim, abas **Resultado / Palpites**. |

## Como conferir

`tests/aparelho.test.js` passa a falhar se qualquer passo tiver rolagem vertical, em 360×640,
390×700, 1280×600 e 1366×650, com listas cheias (coleção, conquistas, 50 vitórias, 6 palpites,
times de 6). Os outros testes são ajustados onde um controle mudar de lugar, e os arquivos
novos entram no cache offline (`sw.js`).

## Entrega

Um ramo e um pull request. A mesclagem só acontece quando pedida, porque a `main` publica o site.
