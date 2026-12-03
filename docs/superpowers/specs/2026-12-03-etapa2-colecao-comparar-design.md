# Etapa 2: Minha coleção e Comparar Pokémon

## Intenção
Dar utilidade ao registro de Pokémon vistos, que o app já guarda e não mostra, e permitir comparar dois Pokémon. O app é HTML, CSS e JavaScript puros, e continua assim.

## Abordagens para o comparador
| Opção | Troca |
|---|---|
| Tela própria aberta pela Pokédex (**escolhida**) | Tem espaço e link próprio, sem lotar o menu |
| Aba dentro da Pokédex | Menos navegação, mas apertada no celular |
| Botão no menu | Mais visível, mas começa com dois campos vazios |

## Minha coleção
- Botão no menu; endereço `#colecao`.
- Contador geral "N de 1025 vistos" e contador da geração aberta.
- Uma geração por vez (1–151, 152–251, 252–386, 387–493, 494–649, 650–721, 722–809, 810–905, 906–1025).
- Visto: sprite, número e nome. Tocar abre o Pokémon na Pokédex.
- Não visto: silhueta escura num encaixe pontilhado, com número e sem nome. Não é clicável.
- Conta como visto apenas o que for mostrado com a tela da Pokédex aberta. O histórico já salvo é mantido.

## Comparar
- Botão "Comparar" na Pokédex; endereço `#comparar/25/95` (um ou dois lados).
- Cada lado: busca por nome ou número, sprite, nome e tipos. O link acompanha as escolhas sem encher o histórico.
- Seis atributos em barras espelhadas, maior valor destacado, e o total.
- Vantagem de tipo nos dois sentidos: melhor multiplicador dos tipos do atacante contra o defensor.
- Não conta como "visto".

## Erros
- Pokémon não encontrado: o lado avisa, o outro permanece.
- Sem os nomes (sem internet): a coleção mostra o que tem e oferece "Tentar de novo".

## Visual
Mesma identidade do aparelho: estojo escuro na coleção, visor verde no comparador. Textos em PT e EN.

## Fora do escopo
Filtros por tipo na coleção, mais de dois comparados, sincronização entre aparelhos.

## A critério de quem implementa
Nomes de arquivos, classes e funções; detalhes de espaçamento.
