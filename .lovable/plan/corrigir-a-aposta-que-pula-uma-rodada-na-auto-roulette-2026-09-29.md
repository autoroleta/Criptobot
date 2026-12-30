# Corrigir a aposta que pula uma rodada na Auto Roulette

## O que os registros mostram (entrada de 17:33)
- 17:33:28: saiu o 26 e o sinal foi criado na mesma hora.
- 17:33:33: a aposta chegou à 1win cerca de 5 segundos depois. A 1win respondeu: "janela de apostas ainda não está aberta, a ordem será executada na próxima abertura". A aposta ficou na fila.
- 17:34:05: saiu o 10. A aposta **não** entrou nessa rodada, mesmo que a mesa tenha aberto apostas para ela depois da nossa ordem.
- 17:34:41: a aposta entrou na rodada seguinte, que deu 30 (Loss).
- Na entrada de 17:35 a janela já estava aberta, a aposta entrou direto na rodada certa e deu Win.

Nosso envio não atrasou. O problema aparece quando a aposta chega à 1win antes de a mesa abrir as apostas. A ordem que fica na fila perde a abertura seguinte e só entra na outra.

## O que vou fazer
1. **Entender a fila na ponte com a 1win.** Vou ver como a ordem em fila espera a mesa abrir e por que perdeu a abertura das 17:33–17:34. Hoje a hipótese é que a ponte só percebe a abertura por um aviso que chega atrasado ou que ela perde logo depois de se conectar.
2. **Corrigir a fila.** A ordem em fila vai ser enviada na primeira abertura da mesa depois do sinal, e no máximo uma vez. Se essa abertura passar sem a aposta entrar, a ordem é cancelada e a entrada fica como "não executada", sem Win nem Loss. Ela nunca vai parar numa rodada posterior.
3. **Registrar a prova.** O acompanhamento ao vivo vai mostrar os horários reais de "janela fechada", "janela aberta" e "aposta enviada". Assim dá para confirmar em cada entrada qual rodada foi apostada.
4. **Proteção extra no servidor.** Se a 1win informar uma rodada diferente da esperada, a entrada vira "rodada errada" na auditoria para podermos investigar. Nada de reenviar, nada de inventar resultado.

## Detalhes técnicos
- Evidência: sinal `03d48c96`, bet `e184e495`, resposta com `queued:true` e resultado em `roundId 16900120110`, uma rodada depois da esperada.
- Ponte VPS: revisar o tratamento de ordens `queued`, com disparo na próxima transição de status para aberta e expiração depois de uma abertura.
- `execute-1win-bet`: registrar o horário dos frames de status e comparar o `roundId` do resultado com a primeira rodada aberta depois do sinal.
- Sem apostas de teste. A validação acontece nas próximas entradas reais do usuário.
