# Monitoramento do volume de resultados das roletas

## Contexto
- `roleta_resultados`: ~256 mil linhas em 6 dias (~43 mil/dia), 34 MB.
- `bacbo_resultados`: já limitado a 2.000 linhas por trigger.
- Decisão: não fazer limpeza automática agora — apenas monitorar.

## O que fazer

1. **Adicionar um card de saúde do banco no painel admin** (aba do Catalogador da Roleta):
   - Total de resultados armazenados, tamanho da tabela e crescimento diário estimado.
   - Alerta visual quando passar de limites seguros (ex.: 2 milhões de linhas ou 500 MB).

2. **Consulta rápida manual** (via backend) para conferir o volume sempre que quiser — sem alterar nada no banco.

## Detalhes técnicos
- Apenas frontend admin com consultas `count`/`pg_size_pretty` via RPC de leitura (security definer, somente admin).
- Nenhuma migration destrutiva, nenhuma mudança em ingestão, IA, Catalogador ou páginas comerciais.
- Se no futuro o volume pesar, a saída é replicar a estratégia do BacBo (reter últimos N por mesa) — fora do escopo agora.
