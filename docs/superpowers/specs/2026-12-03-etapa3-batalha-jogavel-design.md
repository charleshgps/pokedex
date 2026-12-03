# Etapa 3: Batalha jogável e análise do time

## Intenção
Hoje a luta roda sozinha. Esta etapa deixa a pessoa jogar a luta, com níveis de dificuldade, e mostra onde o time é fraco.

## Abordagens
| Opção | Troca |
|---|---|
| Escolha "Automática" ou "Eu jogo" na Batalha (**escolhida**) | Mantém o que existe e vale para Livre e Campanha |
| Substituir a automática | Mais simples, mas perde a luta que só se assiste |
| Tela separada | Código mais isolado, mas times montados em dois lugares |

## Luta jogável
- "Como lutar": Automática (padrão) ou Eu jogo. A escolha fica salva.
- A pessoa controla o Time 1; o computador, o Time 2.
- A cada turno: um dos até 4 golpes ou troca de Pokémon (gasta o turno). A troca acontece primeiro; nos ataques, o mais rápido começa.
- Golpe sem efeito vira o "golpe de desespero", como na automática.
- Desmaio: a pessoa escolhe o próximo sem gastar turno.
- Botão "Desistir": conta como derrota.
- Vitória da pessoa conta para Conquistas, Hall da Fama e Campanha. Derrota não conta para Conquistas nem Hall (interpretação de quem implementa).
- Sair da tela pausa a luta. Recarregar encerra.

## Dificuldade (só em "Eu jogo"; padrão Médio; salva; travada durante a luta)
| | Fácil | Médio | Difícil |
|---|---|---|---|
| Aviso de efeito nos golpes | Aparece | Aparece | Escondido |
| Golpe do adversário | Sorteado | Costuma ser o de maior dano | Sempre o de maior dano |
| Troca do adversário | Só ao desmaiar | Só ao desmaiar | Também quando em desvantagem de tipo e há alguém melhor |

Vitórias contam igual nos três níveis. O registro continua dizendo se o golpe foi super efetivo, depois de usado.

## Análise do time
- Botão "Analisar time" em cada lado; painel no visor verde.
- Lista tipos de ataque com mais membros fracos do que resistentes, do pior para o melhor.
- Sugere até três tipos que resistem a essas ameaças. Sem ameaças, diz isso.
- Considera os tipos dos Pokémon, não os golpes.

## Erros
Sem a tabela de tipos: a luta não gasta o turno e deixa tentar de novo; a análise avisa e oferece nova tentativa.

## Fora do escopo
PP, precisão, golpes de status, itens, dois jogadores (etapa 4).

## A critério de quem implementa
Nomes de arquivos e funções, textos curtos de apoio, espaçamento.
