# Simplificar o modo Real do AutoRoleta

## Objetivo
Deixar o modo Real com o mesmo fluxo simples do Demo:

```text
Configurar estratégias → Conectar a 1win → Operação → Ligar sistema
                                               ↓
                                  analisar padrões continuamente
                                               ↓
                            padrão confirmado → enviar ao motor
                                               ↓
                                  aguardar e mostrar o resultado
```

## Alterações

### 1. Conexão simples
- Manter somente e-mail, senha e o botão **Conectar**.
- Considerar a conexão concluída quando o motor confirmar o login e devolver o saldo real.
- Mostrar apenas: conta conectada, saldo ou erro claro.
- Remover checklist técnico, “revisar conexão”, sessão, mesa, comunicação recente e “gestão revisada” da experiência do usuário.
- Remover completamente a área avançada da chave. A autorização interna do conector será criada/renovada automaticamente, sem ação do usuário.
- Após conectar com sucesso, levar o usuário diretamente para **Operação**.

### 2. Operação como tela principal
- Renomear **Visão geral** para **Operação** no menu e cabeçalhos.
- Exibir um controle principal e evidente: **Ligar sistema / Desligar sistema**.
- Manter a confirmação obrigatória sobre uso de dinheiro real ao ligar.
- Permitir ligar após conta e saldo confirmados, sem exigir mesa/sessão previamente aberta; isso será preparado internamente quando surgir uma operação.
- Quando ligado, apresentar estados comerciais e fáceis: **Analisando estratégias**, **Padrão confirmado**, **Entrada enviada**, **Aguardando resultado** e o resultado final.
- Erros reais continuam visíveis, mas em linguagem simples e com orientação objetiva.

### 3. Estratégias prontas automaticamente
- Toda estratégia manual nova será salva pronta para uso em uma única ação, removendo “Salvar pausada” e “Salvar e deixar pronta”.
- Estratégias automáticas continuarão nascendo prontas e passarão a entrar em uso automaticamente quando o sistema estiver ligado.
- Remover da biblioteca a etapa e os textos de “marcar como pronta”; manter somente uma ação clara de pausar/retomar uma estratégia quando o usuário quiser excluí-la temporariamente da análise.
- Garantir essa regra também no servidor, inclusive para criação, edição e geração automática, sem depender apenas da tela.

### 4. Fluxo Real pelo motor existente
- Ao ligar, iniciar a análise das estratégias elegíveis imediatamente.
- Quando um padrão for confirmado, criar uma única solicitação idempotente na fila e enviá-la pelo endpoint/WebSocket documentado.
- Aguardar confirmação e resultado do motor antes de avançar entrada, gale ou ciclo.
- Manter bloqueadas mesas sem feed recente, mapeamento ou handshake comprovado, sem tentar redirecionar apostas.
- Preservar integralmente cálculos de ficha, proteção no zero, gales, ciclos, Stop Win, Stop Loss e uma operação por vez.

### 5. Consistência e validação
- Ajustar o estado local após login para refletir imediatamente conta conectada e saldo recebido.
- Corrigir os avisos de referência dos componentes observados na tela atual.
- Adicionar testes para: conexão → redirecionamento, criação manual pronta, geração automática pronta, ativação sem revisão técnica, fila única, espera da resposta e bloqueio seguro de mesa não validada.
- Validar Demo e Real sem executar aposta real; no Real, usar apenas estados simulados/testes do contrato.

## Resultado esperado
O usuário não gerencia chave, sessão, mesa ou estados técnicos. Ele configura estratégias, conecta a conta, volta para **Operação** e liga o sistema; o AutoRoleta cuida do restante e só mostra o andamento e o resultado.
