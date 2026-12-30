# Melhorar as mensagens de erro do modo Real

## Objetivo
Fazer cada falha do modo Real explicar, em linguagem simples, o que aconteceu, se houve entrada com dinheiro e o que o usuário deve fazer em seguida.

## Alterações
1. **Traduzir erros técnicos em mensagens úteis**
   - Centralizar a tradução de códigos como sessão expirada, login inválido, falha ao consultar saldo, serviço indisponível, demora na resposta, mesa sem integração, feed não confirmado, conexão do robô e sinal expirado.
   - Nunca mostrar códigos internos ou respostas brutas como mensagem principal.
   - Manter um detalhe técnico discreto somente quando ajudar o suporte.

2. **Melhorar a tela de conexão Real**
   - Diferenciar e-mail/senha incorretos, sessão da 1win indisponível, saldo não recebido e demora temporária.
   - Exibir uma ação clara: corrigir dados, tentar novamente ou aguardar alguns instantes.
   - Confirmar visualmente que “saldo recebido” significa conta pronta.

3. **Explicar por que o Bot não liga**
   - Mostrar no painel Operação o requisito exato que falta: acesso Real, conta conectada, saldo confirmado, estratégia ativa ou mesa disponível.
   - Substituir o aviso genérico “Não foi possível ligar o Bot” pela causa retornada pelo sistema.
   - Preservar o aceite obrigatório antes de operar com dinheiro real.

4. **Detalhar falhas das operações**
   - Traduzir cada erro da fila em uma frase específica por operação.
   - Informar explicitamente “nenhuma entrada foi enviada” quando a falha ocorre antes da aposta.
   - Para falhas posteriores, não afirmar que nenhuma entrada ocorreu sem confirmação do sistema.
   - Evitar que uma operação permaneça como “preparando a entrada” quando já existe rejeição ou erro definitivo.

5. **Eliminar a tela vazia causada por cancelamento de consulta**
   - Tratar cancelamentos e limites de tempo sem rejeição não capturada.
   - Manter a última informação válida na tela e oferecer “Tentar novamente”.

6. **Aplicar o mesmo comportamento nas duas versões**
   - Painel completo `/autoroleta`.
   - Visão compacta `/autoroleta-ia`.

## Validação
- Testes para a tradução dos principais códigos de erro e seus próximos passos.
- Testes do fluxo: conectar, falhar login, falhar saldo, ligar Bot sem requisito, rejeitar mesa e expirar sinal.
- Verificação visual das mensagens no painel completo e compacto.
- Conferência de que nenhuma aposta Real é executada durante os testes.

## Limites
- Não alterar estratégias, cálculos, credenciais, saldo, regras de aposta ou estado atual do Bot.
- Não realizar apostas reais.
