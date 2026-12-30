# Correção: uma entrada por vela e sem estratégia duplicada (Módulo Crash)

Escopo: Módulo Crash. O Real do Crash ainda não existe; as mesmas regras ficam prontas no servidor para quando ele for ligado. A roleta não é alterada.

## Bug 1 — Só uma estratégia entra por vela

Hoje, quando várias estratégias de um usuário confirmam o padrão na mesma vela, todas armam entrada.

Novo comportamento, por usuário, jogo e modo:
- Gales que já estão em andamento continuam normalmente (não são novas entradas).
- Se já existe uma entrada ou gale em andamento naquele jogo, nenhuma nova entrada é armada.
- Entre as estratégias que confirmaram naquela vela, só arma a de maior acurácia nas últimas 50 velas. Desempate: maior lucro estimado e, depois, a mais antiga.
- As outras não armam e esperam a próxima oportunidade, sem registro de perda.
- Um registro sem impacto financeiro anota “ignorada: outra estratégia com melhor acurácia entrou nesta vela”, para auditoria.

## Bug 2 — A mesma estratégia ativa mais de uma vez

Servidor (vale mesmo se a tela errar):
- Ao ativar ou criar uma estratégia, verifica se já existe outra **ativa** do mesmo usuário e modo com a mesma configuração: jogo, padrão, alvos/slots, ficha e gales.
- Se existir, a ativação é recusada com a mensagem “Essa estratégia já está ativa”. Nada é duplicado.
- Duplicatas ativas que já existem hoje: fica ativa só a mais antiga; as outras são desativadas. Nenhuma é apagada e o histórico fica.
- O AutoPilot passa pela mesma checagem.

Tela:
- O botão de ativar fica desabilitado enquanto a ativação é enviada.
- Ele também fica desabilitado em estratégias idênticas a uma que já está ativa, com o aviso “Já existe uma igual ativa”.
- A sugestão automática avisa quando o padrão já está salvo e ativo.

## Arquivos afetados

- Nova alteração no banco:
  - regra de “uma entrada por vela” na liquidação do Crash Demo (`run_iautobet_crash_demo`);
  - checagem de duplicata no guarda das estratégias (`guard_iautobet_crash_strategy`);
  - assinatura da configuração e índice único parcial para estratégias ativas;
  - desativação das duplicatas ativas existentes.
- `src/components/crash/CrashStrategies.tsx`: botão travado durante o envio e aviso de duplicata.
- `src/components/crash/CrashAutoPilot.tsx`: sem mudança de tela.
- `src/pages/CrashModule.tsx`: mensagem de erro amigável quando o servidor recusa.
- `src/lib/crashPattern.ts` e um novo teste: assinatura da configuração e escolha da melhor estratégia.

## Fora do escopo

- Roleta (Demo/Real). Ela já tem a trava de “operação em andamento” por conta. Se quiser a mesma regra lá, faço um plano à parte.
