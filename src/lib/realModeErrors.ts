export function explainRealModeError(raw: string, fallback: string) {
  const message = raw.trim() || fallback;
  const known: Record<string, [string, string]> = {
    real_dispatch_not_released: ['Apostas reais ainda não foram liberadas.', 'A validação do serviço e da conciliação precisa ser concluída.'],
    real_access_required: ['Seu acesso a apostas reais ainda não está autorizado.', 'Aguarde a liberação da sua conta.'],
    real_balance_required: ['Não foi possível confirmar o saldo da 1win para iniciar.', 'Tente ligar novamente. Se a sessão expirou, conecte sua conta na Operação.'],
    real_table_not_verified: ['Nenhuma roleta da sua estratégia está liberada para apostas reais.', 'Aguarde a confirmação do resultado e da conexão dessa mesa.'],
    real_consent_required: ['O aceite da configuração Real não foi encontrado ou está desatualizado.', 'Abra o aviso, confira a configuração e aceite novamente.'],
    demo_bot_running: ['O modo Demo está ligado.', 'Desligue o Demo antes de ativar o Real.'],
  };
  const match = Object.entries(known).find(([key]) => message.includes(key));
  return {
    title: 'Não foi possível concluir',
    message: match?.[1][0] ?? message,
    action: match?.[1][1] ?? 'Tente novamente em alguns instantes.',
    noBetSent: true,
    code: raw || 'unknown_error',
  };
}