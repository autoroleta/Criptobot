// Contas em que a "Banca atual" do modo Real NÃO deve oscilar durante a
// operação em andamento. O saldo ao vivo da corretora debita a entrada quando
// a aposta é enviada e só volta a subir no win, deixando o número (e o
// "Resultado da sessão", que é banca − base) piscando a cada jogada.
//
// Para estas contas, com uma sessão ativa, a banca mostrada é o SALDO REAL
// APÓS A ÚLTIMA OPERAÇÃO CONSOLIDADA (o balance_after registrado no fechamento
// de cada operação won/lost/draw). Esse valor só muda quando uma operação
// fecha como win ou loss — nunca durante a entrada. Importante: é o saldo real
// do fechamento, NÃO uma soma de lucros derivada (isso causou o bug de somar o
// resultado na banca e inflá-la). As demais contas seguem o saldo ao vivo.
// São contas de demonstração/gravação do Roberto.
export const REAL_BALANCE_SETTLED_ONLY_USER_IDS = new Set<string>([
  '98589cf1-9e39-4d2a-9239-78675bd8cf57', // datacompy71@gmail.com
  '6cc77606-c792-4f86-b5ed-662d897295c9', // datacompy@terra.com.br
]);

/**
 * Banca Real a exibir. Para as contas acima, com sessão ativa, devolve o saldo
 * após a última operação consolidada (lastSettledBalance); antes da primeira
 * consolidação da sessão, o saldo base (banca ao ligar). Caso contrário, o
 * saldo ao vivo. Nunca deriva de soma de lucro.
 */
export function realDisplayBalance(params: {
  userId: string | null | undefined;
  hasActiveSession: boolean;
  lastSettledBalance: number | null;
  sessionBaseBalance: number | null;
  liveBalance: number | null | undefined;
}): number | null {
  const { userId, hasActiveSession, lastSettledBalance, sessionBaseBalance, liveBalance } = params;
  if (userId != null && REAL_BALANCE_SETTLED_ONLY_USER_IDS.has(userId) && hasActiveSession) {
    if (lastSettledBalance != null) return lastSettledBalance;
    if (sessionBaseBalance != null) return sessionBaseBalance;
  }
  return liveBalance ?? null;
}
