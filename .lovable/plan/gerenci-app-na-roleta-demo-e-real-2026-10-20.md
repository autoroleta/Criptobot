# Gerenci.App na Roleta (Demo e Real)

Hoje o Gerenci.App existe só no AutoCrash. Na Roleta só há o Masaniello. Este plano adiciona o Gerenci.App à Roleta, nos modos Demo e Real, com um plano separado para cada modo.

Atenção: o valor de cada entrada da Roleta Real é calculado por funções do servidor que a produção já usa. Pela regra do projeto, só mexo nelas com a sua autorização. **Aprovar este plano é essa autorização.**

## O que o cliente vai ver
- Na Roleta, a aba **Masaniello** passa a se chamar **Masaniello / Gerenci**, com dois botões no topo: **Masaniello** e **Gerenci.App**.
- Os campos do Gerenci.App são os mesmos do AutoCrash: banca, entradas, vitórias desejadas, payout, Stop Win, Stop Loss, ficha mínima, perfil, arredondamento e proteções. Há também a previsão do valor da próxima entrada.
- Só um método roda por modo. Ligar um desliga o outro.
- Para salvar, o sistema daquele modo precisa estar desligado (igual ao Masaniello hoje).
- A tela Operação mostra "Gerenciamento em uso: Gerenci.App".
- No Real, o aceite precisa ser feito de novo depois de qualquer mudança no plano.

## Regras mantidas
- O servidor calcula o valor de cada entrada. A tela só mostra a previsão.
- O resultado vem só do retorno exato da 1win (betResult). Nada é inferido.
- O saldo precisa cobrir a entrada e todos os gales antes de apostar.
- Stop Win e Stop Loss do plano desligam só o plano. Erros de execução nunca desligam o Real.

## Detalhes técnicos
- Adicionar `method` ('masaniello' | 'gerenci') e as colunas do Gerenci em `iautobet_masaniello_global_plans`. O padrão é 'masaniello', então os planos atuais não mudam.
- Generalizar `crash_gerenci_calc` numa função pura compartilhada, ou criar `roleta_gerenci_calc` espelhando `src/lib/gerenci.ts`, para que a tela e o servidor deem o mesmo valor.
- `iautobet_masaniello_override_config`: quando `method = 'gerenci'`, usar a ficha do Gerenci.
- `iautobet_masaniello_settle_operation`: quando o método for gerenci, avançar o estado do Gerenci (com o mesmo esquema de chave idempotente do Crash).
- Nova RPC `save_iautobet_roleta_gerenci(p_mode, ...)`, bloqueada enquanto o bot daquele modo estiver ligado. Incluir os campos do Gerenci no hash do snapshot do aceite Real.
- Na interface: seletor de método em `MasanielloTab.tsx` reaproveitando o formulário de `CrashGerenci.tsx`; selo na Operação.
- Testes: igualdade do cálculo entre a tela e o servidor; o plano Real alterado invalida o aceite.
