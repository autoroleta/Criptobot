# Corrigir a integração usando somente os endpoints existentes

## Objetivo

Manter a VPS e seus serviços intactos. O AutoRoleta usará apenas os endpoints já disponibilizados pelo motor para sessão, saldo, ativação de mesa e operação, sem publicar conector, reiniciar serviços ou acessar arquivos internos da VPS.

## Plano

1. Remover da pendência operacional qualquer tentativa de publicar ou substituir o conector na VPS.
2. Tratar o motor existente como serviço externo pronto:
   - login pelo endpoint documentado;
   - saldo pelo endpoint documentado;
   - ativação e estado da mesa pelo WebSocket documentado;
   - envio e confirmação de operações pelo fluxo documentado, sem rota paralela.
3. Usar o catálogo de 23 IDs fornecido como catálogo do motor, sem criar equivalências por semelhança e mantendo Bac Bo excluído.
4. Separar claramente duas comprovações:
   - **Motor Real:** validar cada ID apenas com `operate`/status, sem enviar aposta;
   - **Resultados:** identificar, pela resposta dos endpoints existentes, quais identificadores realmente entregam rodadas para cada mesa.
5. Manter desabilitada qualquer mesa cujo endpoint não comprove feed ou cujo `operate` não confirme a mesa, exibindo o motivo específico no AutoRoleta.
6. Validar ponta a ponta sem aposta: login, saldo, catálogo, feed recente, `operate`, retorno ao estado anterior e ausência de sinais financeiros.

## Restrições

- Nenhuma alteração, publicação ou reinicialização na VPS.
- Nenhuma mudança de credenciais ou segredos.
- Nenhuma aposta real, nem de teste.
- Nenhum ID inferido ou destino alternativo.
- Não declarar uma mesa funcional sem feed e handshake comprovados.

## Detalhes técnicos confirmados

O código atual já aponta para `POST /login`, `GET /balance` e WebSocket `/bet`; o processo local chamado de conector apenas traduz a fila do AutoRoleta para esses endpoints. A correção será feita no lado do AutoRoleta e nas chamadas ao motor existente, não no serviço do motor na VPS.
