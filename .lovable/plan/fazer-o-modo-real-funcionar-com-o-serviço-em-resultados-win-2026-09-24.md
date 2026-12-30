# Fazer o modo Real funcionar com o serviço em `resultados/Win`

## Diagnóstico confirmado

- A VPS correta é `187.77.240.224`.
- O motor `betsvc` está ativo na porta `7037`; `GET /healthz` responde `200 ok`.
- O serviço de login está ativo na porta `7429`; `/health` responde `status: up`, sem fila pendente.
- Há um processo `betsvc` na porta `7037` e o serviço `iaroleta-automato.service` está ativo. Portanto, a checagem anterior em `/opt/iautobet-1win` procurou o nosso conector proposto no lugar errado e não prova ausência do motor.
- No AutoRoleta, o modo Real está desligado, sem sessão, saldo ou comunicação confirmados. Não existe chave individual ativa registrada para o usuário e as duas filas existentes estão antigas, expiradas e sem operação financeira.
- O caminho antigo de conexão registra `PLACEHOLDER_VALUE_TO_BE_REPLACED/connect`; ele não aponta para um endereço funcional.

## Incompatibilidades já comprovadas contra a documentação

1. **Identificadores das mesas**
   - O catálogo usa valores como `Mega_Roulette` e `Auto_Roulette_Prag`.
   - O motor exige identificadores 1win como `v_pragmatic:megaroulette` e `v_pragmatic:1winautoroulette`.
   - O conector atual rejeita nomes com `_` e não possui o mapeamento completo entre catálogo e motor.

2. **Ativação das mesas**
   - A busca inicial compara as estratégias com o nome amigável da mesa, mas o restante do sistema armazena o identificador externo.
   - Assim, a lista inicial pode ficar vazia e o comando `operate` não é enviado para as mesas corretas.

3. **Dois caminhos de aposta Real**
   - O envio HTTP antigo ainda pode ser chamado enquanto a nova fila WebSocket também existe.
   - Isso precisa virar um único caminho para impedir aposta duplicada ou estados divergentes.

4. **Sessão 1win**
   - A documentação determina que o `betsvc` obtém cookies do serviço local em `127.0.0.1:7429`.
   - O AutoRoleta ainda tenta preparar a sessão por um endereço HTTP antigo e inválido.
   - O fluxo deve preparar/renovar o login pela API local e deixar o `betsvc` consumir os cookies pelo e-mail.

5. **Resultado e saldo**
   - O `betResult` documentado fornece número em `crash`, resultado e ganho líquido, mas não documenta `balanceAfter`.
   - O conector atual espera `balanceAfter` para atualizar a banca. É necessário obter saldo confirmado por uma fonte realmente oferecida pelo serviço instalado; nunca calcular ou inventar o saldo no AutoRoleta.

6. **Modo de teste**
   - A documentação usa `result: "dry-run"`, mas a entrada do AutoRoleta aceita somente `win` ou `loss`.
   - A validação sem dinheiro precisa reconhecer `dry-run` como teste não financeiro, sem liquidar carteira nem avançar gale/ciclo.

## Execução

### 1. Auditar a instalação real, sem alterar nem apostar
- Inspecionar `/root/sistemas/resultados/Win`, a unidade do `betsvc`, a unidade `iaroleta-automato.service`, argumentos de inicialização, arquivos de configuração e logs recentes.
- Ocultar chaves, senhas, cookies e tokens em toda saída.
- Identificar se já existe nessa pasta um cliente que consome uma fila externa ou se há somente o motor `betsvc` e a API de login.
- Confirmar se o motor está em `dry-run`, qual é o limite máximo configurado e como ele fornece saldo real.

### 2. Corrigir o contrato AutoRoleta ↔ motor
- Criar um mapeamento explícito e validado entre cada mesa do catálogo e seu identificador 1win.
- Corrigir a busca inicial para usar o identificador externo correto.
- Enviar `operate` e aguardar `ok: true` e `onTable: true` antes de aceitar apostas.
- Tratar respostas imediatas, `queued: true`, `status`, `ok: false`, reconexão e `betResult` conforme a documentação.
- Aceitar `dry-run` apenas como resultado de teste, sem efeito financeiro.

### 3. Tornar a fila o único caminho Real
- Retirar o modo Real do envio HTTP antigo, preservando totalmente o Demo.
- Manter uma única solicitação por operação, com o mesmo `id` até o `betResult`.
- Garantir idempotência para respostas repetidas, reconexões e resultados atrasados.
- Expirar somente pedidos que ainda não foram aceitos pelo motor; nunca cancelar financeiramente uma aposta já confirmada.

### 4. Integrar sessão e saldo verdadeiros
- Preparar a sessão pelo serviço local de login em `7429`, sem enviar senha ao navegador, à fila ou ao `betsvc`.
- Separar os estados: login preparado, motor conectado, mesa ativa e saldo confirmado.
- Definir a fonte real de saldo após inspecionar o serviço instalado. O Bot Real continuará bloqueado sem saldo recente confirmado.

### 5. Validar com segurança
- Primeiro testar saúde, autenticação WebSocket e `operate` sem aposta.
- Depois executar uma ordem em `dry-run` para cada tipo usado: cor, paridade, dúzia, coluna, metade, número e proteção no zero.
- Confirmar fila, ACK, resultado único, ausência de impacto financeiro e ausência de duplicidade após reconexão.
- Somente realizar aposta financeira após autorização explícita, com teto mínimo configurado.

## Critérios de conclusão

- O AutoRoleta mostra sessão, comunicação, mesa e saldo reais — não estados presumidos.
- Cada sinal Real gera no máximo uma aposta e uma liquidação.
- `dry-run` não altera saldo, gale, ciclo, Stop Win ou Stop Loss.
- O modo Demo e todo o histórico permanecem inalterados.
- Reiniciar o cliente/conector não perde nem duplica uma operação.
- Nenhuma aposta com dinheiro real é executada durante esta validação.
