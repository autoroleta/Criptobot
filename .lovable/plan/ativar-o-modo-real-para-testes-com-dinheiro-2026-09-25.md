# Ativar o modo Real para testes com dinheiro

## Resultado esperado
O usuário poderá conectar sua conta 1win, conferir saldo e estratégias e ligar/desligar o sistema Real pela tela de Operação. Com o sistema ligado e uma mesa comprovadamente apta, sinais novos poderão gerar apostas com dinheiro real. Nenhuma aposta será feita durante a implementação ou os testes técnicos; a primeira operação financeira dependerá de uma ativação consciente pelo usuário na própria tela.

## Situação verificada
- Hoje a tela informa que o Real é somente análise, o botão é bloqueado no aplicativo e a função do banco sempre devolve Real desligado.
- O envio nativo já possui trava por conta, conferência de sinal/mesa e bloqueio por uma chave de liberação, mas seus testes atuais não cobrem o ciclo completo com respostas simuladas do serviço.
- Há segredos de conexão configurados, porém não há conta 1win vinculada no banco, nem acesso Real ativo, nem mesa marcada como apta ao Real. Três mesas têm registro de handshake e três feeds recentes no momento da consulta; isso não basta para liberar apostas sem reconferir correspondência e disponibilidade.
- O envio automático está desativado; habilitar só a chave de liberação não resolve a ativação nem os requisitos de conexão.

## Implementação
1. Validar sem apostar o contrato de conexão e respostas do serviço, o significado de `payout`, o saldo confirmado e os identificadores exatos de cada mesa candidata. Cobrir com testes simulados o handshake, aposta rejeitada, resultado, empate, proteção no zero, fichas distintas, gale, timeout, desligamento e reconciliação, sem alterar o Demo.
2. Restaurar somente a conexão e autorização necessárias ao novo caminho nativo, sem ressuscitar o conector legado. O login da 1win deve ter confirmação de saldo; nenhum segredo deve ser exposto no navegador ou em logs.
3. Disponibilizar a ativação Real na tela de Operação com saldo, mesa(s) elegíveis, estado verdadeiro e aviso inequívoco sobre dinheiro real. Exigir aceite explícito a cada ativação; manter o controle de desligar imediato e impedir novas entradas após desligar.
4. Liberar o processamento financeiro somente após as verificações servidoras de conta, acesso, saldo, feed recente, handshake por mesa, exclusividade com Demo, limites e trava de idempotência. Não reprocessar sinais antigos ao abrir a liberação.
5. Testar a jornada sem ordem financeira, revisar auditoria e estados de falha; só então disponibilizar o botão para o usuário fazer um teste real controlado. Se o serviço não confirmar o contrato ou não houver conta/mesa apta, manter o envio bloqueado e mostrar exatamente o impedimento.

## Detalhes técnicos
- Ajustar a função `set_iautobet_bot_enabled` por migração e reabrir apenas os acessos mínimos de serviço necessários, preservando as proteções de linha e os dados Demo.
- Integrar a conexão 1win ao servidor e à interface; nunca usar autorização baseada apenas no navegador. Manter `execute-1win-bet` como único caminho de aposta, com sinal novo, posse da conta, bloqueio atômico e conciliação antes de qualquer gale.
- Isolar a liberação financeira por uma configuração explícita no servidor, desligada até os testes sem apostas passarem. Não inventar mapeamentos nem marcar mesa como verificada por suposição.
