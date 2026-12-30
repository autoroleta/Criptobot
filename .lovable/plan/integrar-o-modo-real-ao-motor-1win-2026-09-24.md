# Integrar o modo Real ao motor 1win

## Objetivo
Tornar o modo Real funcional ponta a ponta usando o protocolo WebSocket documentado, preservando regras, cálculos, gales, ciclos, limites, histórico e o modo Demo.

## Fluxo final
```text
Sinal confirmado no AutoRoleta
  → fila única e persistente
  → conector permanente na VPS
  → ativação da mesa (`operate`)
  → aposta canônica com `legs`
  → confirmação de recebimento/fila
  → resultado assíncrono (`betResult`)
  → liquidação idempotente no AutoRoleta
  → saldo real confirmado e limites globais
```

## Entregas

### 1. Canonicalizar o modo Real
- Manter a fila e o motor de estratégias atuais como fonte única das operações reais.
- Retirar o envio Real do caminho HTTP síncrono antigo, sem alterar o Demo.
- Impedir que os dois caminhos atuais enviem a mesma aposta.
- Preservar a regra de uma operação por usuário e modo.

### 2. Criar o conector permanente da VPS
- Implementar um processo implantável na VPS para manter a conexão com `ws://187.77.240.224:7037/bet`.
- Autenticar sem expor ou versionar a chave do motor.
- Ativar/desativar cada mesa com `operate` e só apostar após `ok: true` e `onTable: true`.
- Converter cada sinal para `chipValue` e `legs` canônicos da documentação.
- Correlacionar respostas pelo `id`; tratar separadamente eventos `status` e `betResult`.
- Suportar `queued: true`, reconexão, heartbeat, reentrega segura e processamento serial por conta/mesa.

### 3. Persistência e idempotência
- Acrescentar à fila os identificadores da requisição e rodada, estado da mesa, confirmação de enfileiramento e dados do resultado.
- Criar uma entrada protegida para o conector registrar `status`, saldo e `betResult`.
- Garantir que o mesmo evento ou resultado repetido não aposte nem liquide duas vezes.
- Expirar pedidos sem confirmação como cancelamentos não financeiros.
- Manter uma trilha auditável das tentativas e falhas.

### 4. Saldo Real obrigatório
- Ampliar o contrato do motor para fornecer saldo real confirmado.
- Bloquear a ativação do Bot Real enquanto esse saldo não estiver disponível e recente.
- Usar o saldo confirmado no início da sessão como base do Stop Win e Stop Loss.
- Atualizar o saldo somente por informações confirmadas pelo motor; nunca inferi-lo localmente.

### 5. Sessão 1win e credenciais
- Reaproveitar o acesso protegido já existente no AutoRoleta.
- Enviar credenciais somente ao serviço de sessão/login da VPS e nunca ao navegador ou à fila.
- Exibir sessão válida, saldo confirmado, mesa ativa e última comunicação de forma separada.
- Tratar claramente sessão ausente, expirada, captcha, fila cheia e timeout.

### 6. Tela de Conexão Real
- Mostrar estados verdadeiros: acesso liberado, sessão 1win, saldo, conector online, mesa ativa, operação aguardando, aposta confirmada e resultado recebido.
- Não considerar “chave ativa” como “robô online”.
- Bloquear o botão de ligar com uma explicação objetiva quando faltar saldo, sessão ou comunicação.

### 7. Validação segura
- Testar conversão de todas as pernas: cor, paridade, dúzia, coluna, metade, número e proteção no zero.
- Cobrir reconexão, resposta duplicada, fila, timeout, resultado atrasado, mesa indisponível e desligamento de emergência.
- Validar primeiro sem dinheiro real e depois em modo controlado; nenhuma aposta financeira será disparada sem autorização explícita.
- Confirmar que Demo, histórico, cálculos, gales, ciclos e limites permanecem inalterados.

## Detalhes técnicos
- O WebSocket ficará em um processo contínuo na VPS; funções curtas do backend continuarão responsáveis por autenticação, fila e registro.
- O conector usará a API interna já protegida, com assinatura e chave individual, em vez de acessar diretamente tabelas privadas.
- A implantação incluirá serviço reiniciável, configuração por segredo, logs sem credenciais e verificação de saúde.
- A chave presente na documentação será tratada como segredo e não aparecerá no código, logs ou respostas.

## Critérios de conclusão
- O Bot Real só liga com licença, chave, sessão, comunicação e saldo real confirmados.
- Uma operação gera no máximo uma aposta financeira e uma liquidação.
- O resultado da roleta e o saldo exibido correspondem aos eventos confirmados pelo motor.
- Stop Win, Stop Loss e desligamento interrompem todo o modo Real e zeram seus estados operacionais.
- Reiniciar o conector não perde nem duplica operações.
