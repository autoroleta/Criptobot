# Adicionar 3 mesas validadas ao OperAI (Demo e Real)

## Situação atual
- Operam hoje com integração Real confirmada: Mega Roulette, Auto Roulette e Immersive Roulette Deluxe.
- O catalogador recebe resultados ao vivo de outras mesas Pragmatic, mas elas ainda não têm o destino 1win vinculado (o nome na 1win costuma ter "1win" na frente, por exemplo "Auto Roulette" = "1win Auto Roulette").

## Candidatas (resultados chegando agora)
- Speed Roulette 1 -> destino 1win documentado `speedroulette1` (melhor candidata).
- Speed Auto Roulette, VIP Auto Roulette, Roleta Brasileira, VIP Roulette, Macao, Ruby, Azure, Green -> precisam ter o nome 1win confirmado na lista de jogos da 1win antes de entrar.

## Como será feito
1. Consultar a lista oficial de roletas da 1win pela integração e casar cada mesa do catalogador pelo nome sem o prefixo "1win" e pelo provedor Pragmatic.
2. Só aceitar a correspondência quando for exata e única; nunca adivinhar destino (ex.: não ligar Mega Roulette a American Roulette).
3. Escolher as 3 mesas com feed ao vivo e correspondência confirmada, priorizando Speed Roulette 1.
4. Vincular o destino 1win, marcar como suportada, e liberar no Demo e no Real.
5. Confirmar a conexão Real de cada mesa só com entrada/saída da mesa, sem apostar.
6. Mostrar as novas mesas na seleção de mesas das estratégias.

## Segurança
- Nenhuma aposta de teste; saldo, gestão, stops e histórico intactos.
- Mesa sem correspondência confirmada continua fora do Real.

## Validação
- Testes do catálogo atualizados para as novas correspondências.
- Conferir no banco e na tela que as 3 mesas aparecem em Demo e Real.
- Informar quais 3 mesas entraram e quais ficaram de fora e por quê.
