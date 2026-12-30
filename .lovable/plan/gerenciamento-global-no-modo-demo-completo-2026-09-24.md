# Gerenciamento global no modo Demo completo

## Objetivo
Adicionar ao `/autoroleta`, no modo **Demo**, uma área de gerenciamento global para controlar estratégias automáticas e manuais sem alterar o funcionamento do modo Real.

## Experiência na tela
- Incluir a aba **Configurar Demo** ao lado das opções atuais quando o seletor estiver em Demo.
- Exibir, em uma única tela, os controles já conhecidos: valor da ficha, tentativas, multiplicador das tentativas, recomeços, multiplicador dos recomeços, parar ao ganhar, parar ao perder e proteção no zero.
- Mostrar um resumo da banca virtual e do valor máximo previsto antes de salvar.
- Permitir salvar com uma ação clara: **Salvar gerenciamento Demo**.
- Nas estratégias manuais, manter a escolha **Global** ou **Individual**; ao escolher Global, mostrar o resumo da configuração Demo.
- Nas estratégias automáticas, usar o gerenciamento global Demo sem expor padrões, leituras ou dados sensíveis.
- Desabilitar alterações enquanto o Bot Demo estiver ligado, com orientação simples para desligá-lo antes de salvar.
- Manter a mesma navegação e adaptação para computador e celular.

## Regras de funcionamento
- Criar uma configuração global Demo independente da configuração global do modo Real.
- Aplicar a configuração Demo somente às estratégias Demo marcadas como **Global**.
- Atualizar estratégias automáticas Demo existentes para usar o escopo global; estratégias automáticas futuras já nascerão assim.
- Preservar configurações individuais das estratégias manuais que continuarem como **Individual**.
- Ao alterar o gerenciamento global Demo, sincronizar as estratégias Demo globais sem modificar banca, histórico ou operações já encerradas.
- Operações que já estiverem em andamento continuarão com os valores reservados; a nova configuração valerá para a próxima operação.

## Implementação técnica
- Adicionar armazenamento separado e protegido por usuário para a configuração global Demo, com permissões e políticas de acesso apropriadas.
- Ampliar a leitura e gravação da configuração para receber o modo escolhido, mantendo compatibilidade com o fluxo Real atual.
- Fazer o motor Demo resolver a configuração efetiva por escopo (`global` ou `individual`) antes de iniciar e liquidar cada operação.
- Ajustar criação, edição e geração automática para persistirem o escopo correto no modo Demo.
- Reutilizar os controles visuais existentes de gerenciamento para evitar regras divergentes entre as telas.

## Validação
- Testar configuração global Demo com estratégia manual e automática.
- Testar estratégia manual Individual para confirmar que não recebe a configuração global.
- Testar troca de ficha, tentativas, recomeços, limites e proteção no zero.
- Confirmar que o modo Real permanece com seus valores atuais e sem regressões.
- Confirmar que banca e histórico não são reescritos ao salvar.
- Executar testes automatizados do motor, verificação de tipos, compilação e conferência visual em computador e celular.
