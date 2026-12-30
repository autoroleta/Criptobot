# Saldo real no AutoRoleta

## Objetivo
Consultar o saldo verdadeiro da conta 1win pelo endpoint informado e usar esse valor, sem estimativas, no painel e nos limites globais do Bot Real.

## O que será feito
- O conector já instalado na VPS consultará periodicamente `GET /balance` usando o e-mail da conta e a chave protegida no ambiente da VPS.
- Cada saldo válido será enviado pela ponte autenticada ao backend, atualizando saldo, horário da confirmação e estado da conexão.
- A Visão geral, Gestão e Conexão dos dois painéis passarão a refletir automaticamente o último saldo real confirmado e quando ele foi consultado.
- Ao ligar o Bot Real, o saldo confirmado naquele instante será a base da sessão.
- Stop Win e Stop Loss serão avaliados continuamente contra o saldo real recebido: nenhuma soma estimada do histórico substituirá o saldo da 1win.
- Se a consulta estiver ausente ou desatualizada, o Bot Real não poderá iniciar novas operações.

## Segurança
- A chave da API não será enviada ao navegador nem gravada no código público.
- A consulta será feita somente na VPS e o backend continuará aceitando atualizações apenas do conector autorizado.
- Respostas inválidas, saldo negativo, e-mail divergente ou falhas temporárias não substituirão o último saldo confirmado.

## Validação
- Testar a consulta de saldo da conta configurada sem realizar aposta.
- Confirmar no backend o valor e o horário recebidos.
- Confirmar no desktop e celular que o saldo aparece como real e atualizado.
- Simular os limites sem movimentar dinheiro e verificar que a base da sessão usa exatamente o saldo confirmado ao ligar.
- Executar testes do conector e conferir os diagnósticos da prévia.
