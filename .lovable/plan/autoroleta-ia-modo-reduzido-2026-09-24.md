# AutoRoleta+IA — modo reduzido

## Objetivo
Adicionar uma nova tela compacta do AutoRoleta, com identidade **AutoRoleta+IA**, sem substituir nem alterar o funcionamento da tela atual. A nova tela será apenas outra forma de controlar e acompanhar o mesmo Bot, usando as mesmas configurações, estratégias, mesas, operações, saldo e histórico.

## Nova experiência
- Criar uma rota própria para o AutoRoleta+IA, mantendo `/autoroleta` e as rotas atuais intactas.
- Aplicar o mesmo estilo escuro tecnológico do painel atual: fundo escuro, verde-neon e ciano, valores em fonte monoespaçada, bordas discretas e estados claros.
- Organizar tudo em uma interface menor e direta, adaptada para celular e computador, sem rolagens laterais desnecessárias.
- Manter acesso por cadastro/login e o menu de perfil já existentes.

## Tela compacta
1. **Resumo e comando principal**
   - Saldo atual, resultado do período e estado do Bot.
   - Botão único ON/OFF.
   - Seletor Demo/Real com as mesmas permissões e confirmação de troca já existentes.
   - Operação em andamento sempre visível no topo, com linguagem simples.

2. **Configuração completa recolhível**
   - Valor da ficha.
   - Tentativas e multiplicador.
   - Recomeços e multiplicador.
   - Stop win, stop loss e proteção no zero.
   - Escopo Global/Individual, respeitando a configuração já salva.
   - No modo Real, manter aviso de saldo e confirmação antes da ativação.

3. **Estratégias e mesas**
   - Listar estratégias disponíveis sem revelar padrões internos das estratégias automáticas.
   - Ativar/desativar estratégias e escolher as roletas usadas.
   - Manter o gerador automático e a seleção de mesas compartilhados com o painel completo.
   - Oferecer um atalho para abrir o painel completo quando for necessário criar ou editar algo detalhado.

4. **Acompanhamento e histórico resumido**
   - Mostrar a operação atual, tentativa atual, mesa, aposta, valor e saldo após o resultado.
   - Exibir as últimas operações com os estados Ganhou, Perdeu, Empate, Em andamento e Cancelada.
   - Permitir filtro simples por resultado e período, sem reproduzir o relatório avançado inteiro.

## Regras de compartilhamento
- Não criar um segundo Bot, uma segunda banca ou configurações paralelas.
- Toda ação feita no AutoRoleta+IA deve aparecer imediatamente no AutoRoleta atual, e vice-versa.
- Preservar a exclusividade entre Demo e Real: somente um modo pode operar por vez.
- Reutilizar as mesmas permissões, chave do robô, fila, carteira, regras de gestão e registros existentes.
- Preservar pagamentos, progressões, tentativas, recomeços, proteção no zero e liquidação sem mudanças.

## Implementação técnica
- Criar uma página dedicada e componentes compactos, reutilizando os hooks e componentes de interface existentes em vez de copiar o arquivo monolítico atual.
- Extrair somente o estado compartilhável necessário quando isso evitar divergência entre as duas telas; o comportamento do painel completo deve permanecer igual.
- Usar atualização em tempo real já existente para Bot, operações, estratégias e acesso ao modo Real.
- Não criar tabelas ou duplicar dados. Alterações no banco só serão feitas se forem indispensáveis para compartilhar uma preferência visual, nunca para duplicar a operação.
- Manter os nomes simples na interface: Ganhou, Perdeu, Tentativa e Recomeço; não expor termos internos.

## Validação
- Confirmar que ligar/desligar, configurar, selecionar estratégias e mesas em uma tela atualiza a outra.
- Testar troca Demo/Real e bloqueio de operação simultânea.
- Testar operação atual, saldo, resultado e histórico em tempo real.
- Verificar login, modo Real autorizado, chave existente e avisos de segurança.
- Validar em celular e computador sem regressões no AutoRoleta atual.
