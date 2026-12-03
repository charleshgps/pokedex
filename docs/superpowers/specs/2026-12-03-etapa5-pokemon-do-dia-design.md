# Etapa 5: Pokémon do dia

## Intenção
Um desafio diário que dê motivo para voltar ao app, sem servidor.

## Abordagens
| Opção | Troca |
|---|---|
| Adivinhar com pistas a cada tentativa (**escolhida**) | Exige raciocínio e rende resultado para compartilhar |
| Uma silhueta, uma chance | Rápido, mas parecido com o Quiz |
| Selvagem do dia para capturar | Aproveita a Captura, mas é mais sorte |

## Regras
- O Pokémon vem da data local; mesmo dia, mesmo Pokémon para todos.
- 6 tentativas, com sugestão de nomes. Nome inexistente ou repetido não gasta tentativa.
- Pistas: tipo (✓ igual, ◐ um em comum, ✗ nenhum); geração, altura e peso (✓ igual, ▲ a resposta é maior, ▼ menor).
- Silhueta depois de 3 erros; grito depois de 5.
- Fim: revela o Pokémon, mostra a sequência de dias vencidos e o tempo até o próximo.
- Compartilhar copia um resumo com data, placar, símbolos e link `#dia`, sem a resposta.

## Onde fica e o que guarda
- Tecla em largura total no topo do menu; endereço `#dia`.
- Progresso salvo no aparelho. Vira à meia-noite local; dias passados não voltam.
- Perder ou pular um dia zera a sequência.
- Acertar conta como visto; perder, não.
- Conquistas: primeiro acerto e 7 dias seguidos.

## Erros e limite
Sem internet, avisa e oferece tentar de novo, sem gastar tentativa. Mudar o relógio do aparelho permite ver outro dia.

## Fora do escopo
Placar entre jogadores, notificações, repetir dias anteriores.

## A critério de quem implementa
Função de sorteio, nomes, textos de apoio, espaçamento.
