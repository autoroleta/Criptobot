# Corrigir o erro de autenticação do AutoRoleta

## Objetivo
Impedir que a tela `/roleta` chame a configuração do Automato antes de a sessão do usuário estar disponível.

## Alterações
- Fazer o carregamento de `useAutomato` aguardar o identificador do usuário autenticado.
- Atualizar a tela quando a sessão entrar, for renovada ou sair, evitando estado antigo.
- Não enviar chamadas protegidas quando não houver usuário autenticado.
- Manter apostas, estratégias, gales, ciclos e banco sem alterações.

## Validação
- Confirmar que abrir ou atualizar `/roleta` não gera mais resposta 401.
- Confirmar que a configuração carrega normalmente para a conta autorizada.
- Verificar saída da compilação e testes existentes.
