# Correção definitiva do catalogador (dados parados)

## Situação confirmada
- O último resultado recebido foi às 07:56 (horário de Brasília) de hoje; desde então nenhuma rodada chegou.
- O catálogo novo continua vazio: a API `/catalog/v1` nunca foi publicada na VPS, e hoje o HTTPS da VPS só expõe rotas de jogos crash.
- Sem resultados, o OperAI não detecta padrões nem faz entradas (Demo e Real).

## O que será feito

### 1. Diagnóstico na VPS (somente leitura primeiro)
- Verificar os processos do coletor Pragmatic e do encaminhador: se estão ativos, logs de erro e horário do último envio.
- Comparar com a solução usada no projeto IA Roleta (mesmo coletor) para aplicar a mesma correção aqui.

### 2. Restaurar o recebimento
- Corrigir a causa encontrada (processo parado, conexão travada, chave de envio divergente ou endereço de destino errado) e reiniciar os serviços.
- Confirmar que novas rodadas chegam ao banco com IDs e números iguais aos da mesa.

### 3. Tornar permanente
- Serviços com reinício automático em falha e ao religar a VPS.
- Vigia na VPS: se nenhuma rodada for enviada em 2 minutos, reconecta e reenvia o intervalo perdido em ordem, sem duplicar.
- Aviso no painel admin quando o feed parar por mais de 2 minutos, com horário da última rodada.
- O robô continua bloqueado para apostar enquanto o feed estiver atrasado (nada de sinal com dados velhos).

## Detalhes técnicos
- Fonte atual: `ingest-roleta` → `roleta_resultados` (source `vps_live`), alimentado pelo forwarder na VPS assinado por segredo compartilhado.
- Checar `systemctl status`/`journalctl` do coletor `resultados_pragmatic.py` e do forwarder; `Restart=always` + timer watchdog.
- Logs de `ingest-roleta` para rejeições 401/400.
- Nenhuma aposta de teste; nenhum resultado inventado ou reinserido sem ID real.
