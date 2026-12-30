# Estabilizar login, Admin e AutoRoleta

## Diagnóstico confirmado

- O administrador continua cadastrado corretamente e sua permissão não foi removida.
- O login falha porque o banco está recebendo inserções concorrentes de resultados que disputam o mesmo bloqueio interno.
- Há timeouts e deadlocks contínuos no banco; durante esses bloqueios, o serviço de login não consegue abrir uma transação e responde 500/504.
- Cada resultado novo executa atualmente dez gatilhos, incluindo processamento Demo, Real, geradores, liquidação, limpeza e filas. A inserção de resultados é hoje a consulta mais pesada, chegando a quase 8 segundos.
- O navegador também ficou com um token de sessão inválido após os timeouts, gerando `refresh_token_not_found`; isso piora a experiência, mas não é a causa inicial.
- O backend está online, com capacidade de conexões disponível. O problema é contenção causada pelo fluxo de ingestão, não falta de permissão nem banco fora do ar.

## Correção

1. **Conter a disputa na origem**
   - Unificar a ordem dos bloqueios usados no processamento de resultados.
   - Fazer inserções duplicadas encerrarem rapidamente, antes de executar o motor.
   - Evitar que dois resultados concorrentes processem o mesmo usuário e modo em ordens incompatíveis.

2. **Reduzir o trabalho por resultado**
   - Consolidar gatilhos redundantes de Demo/Real, filas e limpeza sem alterar cálculos, gales, ciclos ou liquidação.
   - Tirar rotinas globais de limpeza do caminho crítico de cada linha e executá-las uma vez por lote quando for seguro.
   - Manter deduplicação por provedor, mesa e rodada.

3. **Recuperar o login corretamente**
   - Ao detectar token de atualização inexistente, limpar apenas a sessão inválida e voltar ao formulário de login.
   - Manter uma única verificação de sessão e de papel administrativo, sem chamadas concorrentes.
   - Exibir erro recuperável com nova tentativa, nunca tela vazia ou loop.

4. **Restaurar e conferir os dados Demo**
   - Verificar carteira, estratégias, estados e histórico do administrador após aliviar a ingestão.
   - Corrigir apenas a leitura que estiver ocultando dados existentes; não zerar nem recriar operações.

5. **Validação de estabilidade**
   - Simular ingestão concorrente e confirmar ausência de deadlocks/timeouts.
   - Testar login, `/admin`, `/autoroleta`, troca Demo/Real e ativação do sistema sem enviar aposta.
   - Observar três ciclos de ingestão e comparar latência, erros e atualização dos resultados.
   - Executar testes automatizados, verificação de tipos e checagem visual em celular e desktop.

## Limites de segurança

- Nenhuma aposta real será executada.
- Credenciais, saldos, estratégias, histórico e regras financeiras serão preservados.
- Nenhuma mudança ou reinício será feito na VPS; a correção ficará no banco e na aplicação.
