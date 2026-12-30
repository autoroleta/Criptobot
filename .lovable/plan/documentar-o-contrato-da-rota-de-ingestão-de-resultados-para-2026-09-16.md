# Documentar o contrato da rota de ingestão de resultados para o script de ponte

## Esclarecimento importante

O endpoint `localhost:8743` **não faz parte do nosso sistema** — ele roda na máquina do dev (provavelmente o leitor/scraper dele expondo os resultados localmente). Não temos como documentar a resposta dele sem um exemplo real.

O que podemos — e devemos — entregar é o **contrato exato do nosso lado da ponte**: o formato que a nossa rota de ingestão espera receber, o que ela responde em cada caso e um esqueleto de script de ponte pronto para o dev só preencher com o formato do localhost:8743 dele.

## O que será criado

Um documento (Word + `.md`) com:

1. **A rota de ingestão da Roleta**
   - URL: `POST https://<PROJECT_REF>.supabase.co/functions/v1/ingest-roleta`
   - Corpo JSON esperado:
     - `roleta` (texto, nome da mesa, obrigatório, ex.: `"Immersive Roulette"`)
     - `numero` (inteiro 0–36, obrigatório)
     - `cor` (texto, obrigatório — ex.: `"red"`, `"black"`, `"green"`)
     - `dealer` (texto, opcional)
     - `dealer_foto_url` (URL, opcional)
     - `api_key` (texto, obrigatório — chave de ingestão)
   - Respostas exatas:
     - `200` → `{ "success": true }`
     - `400` → `{ "error": "invalid body", "details": {...} }` (campo faltando ou fora do formato)
     - `401` → `{ "error": "unauthorized" }` (api_key errada)
     - `405` → método diferente de POST
     - `500` → `{ "error": "insert failed" }` / `{ "error": "internal error" }`
   - Exemplo de `curl` completo e exemplo de resposta.

2. **A rota do BacBo** (mesmo padrão: `ingest-bacbo` com `resultado: Banker|Player|Tie` + campos opcionais de dados/totais).

3. **Esqueleto do script de ponte** (Node.js, ~40 linhas): faz polling no `localhost:8743` do dev, transforma o retorno no formato acima e dá POST na nossa rota — com o trecho de mapeamento marcado como "preencher com o formato real do endpoint local".

4. **Pergunta que falta o dev responder**: colar um exemplo de retorno do `localhost:8743` para que o mapeamento fique exato (o script sai com um placeholder claro para isso).

## Detalhes técnicos

- Nenhuma alteração de código, banco ou edge function — somente documentação.
- Entrega: `docs/ingest-api-ponte.md` no projeto + Word em `/mnt/documents/` para enviar ao dev.
- A chave de ingestão (`api_key`) não é exposta no documento — fica indicado onde ela deve ser configurada, sem valor real.
- Escopo restrito à documentação; nenhum módulo do app é tocado.
