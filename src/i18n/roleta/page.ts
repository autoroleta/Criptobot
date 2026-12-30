import type { RoletaDict } from '../roletaTypes';

/** Página /roleta, navegador integrado, ranking, painel de influencer. */
export const pageDict: RoletaDict = {
  'Suporte': { es: 'Soporte', 'pt-PT': 'Suporte', en: 'Support' },

  // Scanner overlay
  'Importando dados da {roleta}…': { es: 'Importando datos de {roleta}…', 'pt-PT': 'A importar dados da {roleta}…', en: 'Importing data from {roleta}…' },
  'Verificando {rodadas} rodadas{ultimos}': { es: 'Verificando {rodadas} rondas{ultimos}', 'pt-PT': 'A verificar {rodadas} rondas{ultimos}', en: 'Checking {rodadas} rounds{ultimos}' },
  'Identificando padrão de rotação…': { es: 'Identificando patrón de rotación…', 'pt-PT': 'A identificar padrão de rotação…', en: 'Identifying rotation pattern…' },
  'Identificando Croupier…': { es: 'Identificando crupier…', 'pt-PT': 'A identificar Croupier…', en: 'Identifying dealer…' },
  'Direção e velocidade da bolinha': { es: 'Dirección y velocidad de la bola', 'pt-PT': 'Direção e velocidade da bola', en: 'Ball direction and speed' },
  'Confirmando força de lançamento': { es: 'Confirmando fuerza de lanzamiento', 'pt-PT': 'A confirmar força de lançamento', en: 'Confirming launch force' },
  'Encontrando e Cruzando padrões…': { es: 'Encontrando y cruzando patrones…', 'pt-PT': 'A encontrar e cruzar padrões…', en: 'Finding and crossing patterns…' },
  'Tendência detectada!': { es: '¡Tendencia detectada!', 'pt-PT': 'Tendência detetada!', en: 'Trend detected!' },
  'últimos': { es: 'últimos', 'pt-PT': 'últimos', en: 'last' },
  'CARGA': { es: 'CARGA', 'pt-PT': 'CARGA', en: 'LOAD' },
  'ANÁLISE': { es: 'ANÁLISIS', 'pt-PT': 'ANÁLISE', en: 'ANALYSIS' },
  'ROTAÇÃO': { es: 'ROTACIÓN', 'pt-PT': 'ROTAÇÃO', en: 'ROTATION' },
  'CROUPIER': { es: 'CRUPIER', 'pt-PT': 'CROUPIER', en: 'DEALER' },
  'VELOCIDADE': { es: 'VELOCIDAD', 'pt-PT': 'VELOCIDADE', en: 'SPEED' },
  'FORÇA': { es: 'FUERZA', 'pt-PT': 'FORÇA', en: 'FORCE' },
  'SINAL': { es: 'SEÑAL', 'pt-PT': 'SINAL', en: 'SIGNAL' },
  'SINAL GERADO!': { es: '¡SEÑAL GENERADA!', 'pt-PT': 'SINAL GERADO!', en: 'SIGNAL GENERATED!' },
  'Croupier identificado': { es: 'Crupier identificado', 'pt-PT': 'Croupier identificado', en: 'Dealer identified' },
  'Padrão de rotação identificado': { es: 'Patrón de rotación identificado', 'pt-PT': 'Padrão de rotação identificado', en: 'Rotation pattern identified' },
  'Aguardando resultado de confirmação…': { es: 'Esperando resultado de confirmación…', 'pt-PT': 'A aguardar resultado de confirmação…', en: 'Waiting for confirmation result…' },
  'PROGRESSO': { es: 'PROGRESO', 'pt-PT': 'PROGRESSO', en: 'PROGRESS' },

  // Browser toolbar
  'Voltar': { es: 'Atrás', 'pt-PT': 'Voltar', en: 'Back' },
  'Avançar': { es: 'Adelante', 'pt-PT': 'Avançar', en: 'Forward' },
  'Atualizar': { es: 'Actualizar', 'pt-PT': 'Atualizar', en: 'Refresh' },
  'Início': { es: 'Inicio', 'pt-PT': 'Início', en: 'Home' },
  'carregando': { es: 'cargando', 'pt-PT': 'a carregar', en: 'loading' },

  // Rank dropdown / progress
  'Nível': { es: 'Nivel', 'pt-PT': 'Nível', en: 'Level' },
  'Nível do operador': { es: 'Nivel del operador', 'pt-PT': 'Nível do operador', en: "Operator level" },
  'Progresso geral': { es: 'Progreso general', 'pt-PT': 'Progresso geral', en: 'Overall progress' },
  'Próximo': { es: 'Próximo', 'pt-PT': 'Próximo', en: 'Next' },
  'Operações': { es: 'Operaciones', 'pt-PT': 'Operações', en: 'Operations' },
  'Wins': { es: 'Aciertos', 'pt-PT': 'Wins', en: 'Wins' },
  'wins': { es: 'aciertos', 'pt-PT': 'wins', en: 'wins' },
  'operações': { es: 'operaciones', 'pt-PT': 'operações', en: 'operations' },
  'XP': { es: 'XP', 'pt-PT': 'XP', en: 'XP' },
  'Modo Turbo liberado. Sistema calibrado: você já pode operar com poucos números e precisão máxima.': {
    es: 'Modo Turbo liberado. Sistema calibrado: ya puedes operar con pocos números y máxima precisión.',
    'pt-PT': 'Modo Turbo desbloqueado. Sistema calibrado: já pode operar com poucos números e precisão máxima.',
    en: 'Turbo mode unlocked. System calibrated: you can now operate with fewer numbers and maximum precision.',
  },
  'Sua calibragem está agendada para': { es: 'Tu calibración está programada para', 'pt-PT': 'A sua calibragem está agendada para', en: 'Your calibration is scheduled for' },
  'faltam': { es: 'faltan', 'pt-PT': 'faltam', en: 'remaining:' },
  'dias': { es: 'días', 'pt-PT': 'dias', en: 'days' },
  'dia': { es: 'día', 'pt-PT': 'dia', en: 'day' },
  'é hoje': { es: 'es hoy', 'pt-PT': 'é hoje', en: 'is today' },
  'Nela o Modo Turbo é liberado.': { es: 'En ella se libera el Modo Turbo.', 'pt-PT': 'Nela o Modo Turbo é desbloqueado.', en: 'Turbo mode is unlocked in it.' },
  'Agende sua calibragem gratuita (bônus do seu plano) para liberar o Modo Turbo.': {
    es: 'Programa tu calibración gratuita (bono de tu plan) para liberar el Modo Turbo.',
    'pt-PT': 'Agende a sua calibragem gratuita (bónus do seu plano) para desbloquear o Modo Turbo.',
    en: 'Schedule your free calibration (plan bonus) to unlock Turbo mode.',
  },
  'Continue operando e acumulando wins para evoluir': {
    es: 'Continúa operando y acumulando aciertos para evolucionar',
    'pt-PT': 'Continue a operar e a acumular wins para evoluir',
    en: 'Keep operating and racking up wins to level up',
  },
  'até': { es: 'hasta', 'pt-PT': 'até', en: 'to' },
  'O Modo Turbo (1 e 2 números) abre na sua calibragem.': {
    es: 'El Modo Turbo (1 y 2 números) se abre en tu calibración.',
    'pt-PT': 'O Modo Turbo (1 e 2 números) abre na sua calibragem.',
    en: 'Turbo mode (1 and 2 numbers) opens at your calibration.',
  },

  // Influencer panel
  'Modo Influencer': { es: 'Modo Influencer', 'pt-PT': 'Modo Influencer', en: 'Influencer mode' },
  'Escolha os números que devem aparecer no sinal depois da animação.': {
    es: 'Elige los números que deben aparecer en la señal después de la animación.',
    'pt-PT': 'Escolha os números que devem aparecer no sinal depois da animação.',
    en: 'Choose the numbers that should appear in the signal after the animation.',
  },
  'Meu desempenho (simulado)': { es: 'Mi desempeño (simulado)', 'pt-PT': 'O meu desempenho (simulado)', en: 'My performance (simulated)' },
  'WINS': { es: 'ACIERTOS', 'pt-PT': 'WINS', en: 'WINS' },
  'REDS': { es: 'FALLOS', 'pt-PT': 'REDS', en: 'REDS' },
  'Desempenho gerado ✓': { es: 'Desempeño generado ✓', 'pt-PT': 'Desempenho gerado ✓', en: 'Performance generated ✓' },
  'Gerar desempenho': { es: 'Generar desempeño', 'pt-PT': 'Gerar desempenho', en: 'Generate performance' },
  'A ordem dos WINS/REDS e os horários são gerados aleatoriamente.': {
    es: 'El orden de los ACIERTOS/FALLOS y los horarios se generan de forma aleatoria.',
    'pt-PT': 'A ordem dos WINS/REDS e os horários são gerados aleatoriamente.',
    en: 'The order of WINS/REDS and timestamps are generated randomly.',
  },
  'número(s) selecionado(s)': { es: 'número(s) seleccionado(s)', 'pt-PT': 'número(s) selecionado(s)', en: 'number(s) selected' },
  'Limpar': { es: 'Limpiar', 'pt-PT': 'Limpar', en: 'Clear' },
  'Desativar': { es: 'Desactivar', 'pt-PT': 'Desativar', en: 'Deactivate' },
  'Ativar': { es: 'Activar', 'pt-PT': 'Ativar', en: 'Activate' },
};
