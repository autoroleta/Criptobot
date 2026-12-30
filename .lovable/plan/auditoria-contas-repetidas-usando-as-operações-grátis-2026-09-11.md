# Auditoria: contas repetidas usando as operações grátis

Sim, os dados confirmam a sua impressão — e mostram também **por que** isso está passando.

## O que os números mostram

- 465 aparelhos registrados no controle do teste grátis; **168 deles usaram exatamente as 3 operações grátis** (o limite) e pararam.
- **Nenhum** aparelho está marcado como bloqueado. O bloqueio existe na tabela, mas nunca é acionado.
- A "impressão digital" do aparelho **nunca se repete**: 465 aparelhos = 465 impressões diferentes. Ou seja, quem limpa os dados do navegador ou usa aba anônima vira um usuário novo, e o sistema não percebe.
- Pela internet usada (mesma conexão), há repetição clara:
  - 55 conexões com 2 ou mais cadastros; 15 com 3 ou mais.
  - Uma conexão sozinha gerou **14 cadastros com 14 telefones diferentes** em menos de 24h (39 operações grátis).
  - Outra gerou 9 cadastros/8 telefones, outra 7 cadastros.
  - No total, cerca de **100 cadastros "extras"** nascidos de conexões já usadas, somando 215 operações grátis.
- Repetição também por nome e e-mail:
  - "Leidy" aparece com 6 telefones diferentes (15 operações), "Bruno" e "José" com 4 cada, "Rodrigo" e "Wellington" com 3.
  - E-mails repetidos em cadastros distintos: um com 4 cadastros, dois com 3, dezenas com 2.
  - 121 registros de uso **sem e-mail nenhum**, ou seja, sem qualquer identificação.

Conclusão: existe abuso real, concentrado em poucos casos agressivos (o de 14 contas é o mais evidente) mais uma cauda longa de gente refazendo o cadastro 2 vezes. Estimativa conservadora: 15% a 20% das operações grátis são de contas repetidas.

## O que proponho fazer

### 1. Painel de auditoria no admin (novo, isolado)
Nova aba/cartão "Antifraude do teste grátis" dentro do produto Roleta, mostrando:
- Casos suspeitos agrupados por conexão, por e-mail, por nome+sobrenome e por telefone parecido, com: nº de cadastros, telefones, operações grátis consumidas, primeiro e último acesso.
- Nível de suspeita (alto/médio/baixo) e botão para bloquear todos os cadastros de um grupo.
- Filtro por período e busca.

### 2. Fazer o bloqueio funcionar de verdade
Hoje ninguém é bloqueado. Passa a valer:
- Limite de operações grátis por **conexão** além de por aparelho (ex.: 3 por aparelho e no máximo 6 por conexão a cada 24h), com folga para internet compartilhada.
- Telefone e e-mail contam como identidade: mesmo e-mail ou mesmo telefone = mesmo teste grátis, mesmo em aparelho novo.
- Quem estourar vê a tela de "teste grátis encerrado" com o convite para assinar, sem mensagem acusatória.

### 3. Tornar o reconhecimento do aparelho estável
A impressão digital atual muda a cada visita, por isso não pega ninguém. Revisar para usar só características estáveis do aparelho, sem dados que mudam sozinhos, e gravar sempre a mesma chave.

### 4. Bloqueio manual e lista de exceções
Botão no admin para bloquear/desbloquear um grupo, e uma lista de liberados para casos legítimos (lan house, família, cliente pagante).

## Detalhes técnicos

- Auditoria: consultas agregadas sobre `roleta_trial_guard` e `roleta_signal_usage` (agrupamento por `ip_hash`, e-mail normalizado, telefone só-dígitos e nome normalizado), expostas por RPC `security definer` admin-only (padrão do `get_resultados_storage_stats`), sem expor `ip_hash` cru na tela.
- Novo componente `src/components/admin/RoletaAntifraude.tsx`, plugado em `Admin.tsx` como nova aba do produto Roleta. Nenhuma página existente é alterada além do registro da aba.
- Enforcement no `supabase/functions/roleta-trial-guard`: adicionar checagem por janela de 24h por `ip_hash`, por e-mail e por telefone; setar `blocked=true` quando estourar; manter retorno compatível para não quebrar o app atual.
- `src/lib/deviceFingerprint.ts`: remover do hash os sinais instáveis (assinatura de canvas/WebGL variam entre sessões em alguns navegadores) e manter tela/timezone/plataforma/idioma + cookie e localStorage já existentes.
- Migration aditiva: coluna `blocked_reason text` e `blocked_at timestamptz` em `roleta_trial_guard`, mais tabela `roleta_trial_allowlist` (device_id/phone/email) com RLS admin-only e GRANTs.
- Nada de pagamentos, licenças, Cakto, Stripe, preços ou idiomas é tocado. Sem publicação em produção neste estágio.
