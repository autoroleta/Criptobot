# Configuração do modo real

## Objetivo
Criar uma área própria no painel para o usuário preparar e controlar o modo real com segurança, seguindo a referência enviada e mantendo o modo demo intacto.

## O que será criado
- Adicionar a aba **Configurar modo real**, visível quando o usuário estiver no modo Real.
- Mostrar um resumo com saldo informado pelo robô, ficha, exposição prevista e estado do Bot.
- Reutilizar o gerenciamento existente com ficha, gales, ciclos, stop win, stop loss e proteção no zero.
- Incluir o card da chave do robô com geração, cópia, troca e revogação.
- Mostrar o estado da conexão e a última comunicação do robô sem solicitar credenciais da casa no painel.
- Exigir uma confirmação clara antes de ligar o modo real: as entradas usarão saldo real na casa conectada.
- Manter o botão Bot ON/OFF disponível mesmo sem estratégias; nesse caso ele aguardará estratégias prontas.
- Organizar tudo para desktop e celular sem conteúdo cortado.

## Segurança e comportamento
- O modo real só liga para contas liberadas e com chave ativa.
- A confirmação será exibida antes de cada ativação do Bot real.
- Nenhum valor de saldo será inventado: será exibido apenas o saldo informado pelo robô.
- Não serão alterados payouts, gales, ciclos, stops, liquidação, fila, carteira demo ou regras comerciais.

## Validação
- Verificar geração/cópia/revogação da chave.
- Verificar salvamento do gerenciamento real.
- Verificar o alerta e a ativação/cancelamento do Bot real.
- Validar desktop e smartphone, além dos testes e diagnóstico da prévia.
