# Plano antifraude de cadastros (Roleta)

## O que os dados mostram (últimos 30 dias)

- 46 e-mails repetidos aparecendo em 102 cadastros diferentes.
- 9 telefones repetidos em 18 cadastros.
- 17 nomes repetidos em 3 ou mais aparelhos.
- Conexões com 14, 13, 10 e 9 aparelhos distintos no mesmo dia.
- Todo cadastro novo nasce com aparelho novo: limpar o navegador ou abrir aba anônima gera um novo teste.

Causa principal: a proteção do teste grátis compara **aparelho, impressão digital e telefone**, mas **nunca o e-mail nem variações do telefone**. Quem troca de aparelho/navegador e reusa o mesmo e-mail ganha 3 análises de novo.

## Decisões já tomadas

- Sem confirmação por código (SMS/WhatsApp) neste momento.
- Fraude detectada = bloqueio imediato, com aviso para procurar o suporte.
- Limite grátis segue em 3 análises por pessoa.

## O que vamos fazer

### 1. Identidade única por pessoa, não por aparelho
A proteção passa a reconhecer a mesma pessoa também por:
- e-mail (normalizado: minúsculas, sem espaços, ignorando pontos e "+alias" do Gmail);
- telefone em todas as variações (com/sem 55, com/sem o nono dígito);
- nome + telefone quando o e-mail faltar.

Se qualquer um desses bater com um cadastro anterior, o contador de análises é compartilhado — trocar de navegador deixa de zerar o teste.

### 2. Bloqueio imediato nos padrões claros de fraude
Bloqueia na hora quando:
- o mesmo e-mail ou telefone aparece em 3 ou mais aparelhos;
- a mesma conexão gera mais de 4 cadastros em 24h (regra já existente, mantida);
- o mesmo nome aparece em 4 ou mais aparelhos na mesma conexão;
- o cadastro usa e-mail descartável (lista de domínios temporários).

O usuário bloqueado vê uma mensagem clara: teste já utilizado, fale com o suporte para liberar. Nada de erro técnico.

### 3. Aparelho mais difícil de "resetar"
- Guardar a identificação do aparelho também em um armazenamento que sobrevive à limpeza simples do navegador, além do cookie atual.
- Tornar a impressão digital mais estável (o cálculo atual muda demais e por isso quase nunca casa).

### 4. Painel de antifraude para você decidir
Nova aba no admin, "Antifraude", listando os casos suspeitos agrupados por conexão, e-mail, telefone e nome, com:
- quantos cadastros, telefones e análises cada grupo consumiu;
- botão para bloquear ou liberar o grupo inteiro;
- lista de liberados (clientes legítimos, lan house, família) para nunca bloquear por engano.

A base para isso já existe no banco; o trabalho é a tela e os botões.

### 5. Limpeza da base atual
Marcar como bloqueados os grupos já identificados como fábrica de contas (os de 9 a 14 aparelhos por conexão), preservando quem já é cliente pagante.

## Detalhes técnicos

- `supabase/functions/roleta-trial-guard/index.ts`: incluir e-mail normalizado e variações de telefone no casamento de identidade; novas regras de bloqueio; motivo gravado em `blocked_reason`.
- `supabase/functions/roleta-signal-usage/index.ts`: gravar sempre o e-mail normalizado e propagar o bloqueio.
- Migração aditiva: colunas `email_norm` e `phone_norm` em `roleta_trial_guard` (preenchidas por trigger) + índices; nenhuma coluna removida.
- `src/lib/deviceFingerprint.ts`: persistência extra do `device_id` e impressão digital mais estável.
- Novo `src/components/admin/AntifraudePanel.tsx` consumindo `get_roleta_antifraude()` e `set_roleta_antifraude_block()` (já existentes), mais aba em `Admin.tsx`.
- Módulos Mines, Aviator e BacBo não são tocados.

## Fora de escopo agora

- Confirmação por código SMS/WhatsApp (fica registrado como próximo passo se a fraude persistir).
- Mudança de preços ou do limite de 3 análises.
