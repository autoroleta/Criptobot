export const DOCUMENTED_ROULETTES = [
  ['pragmatic', 'v_pragmatic:1winautoroulette', '1win Auto Roulette'],
  ['pragmatic', 'v_pragmatic:1winautomegaroulette', '1win Auto Mega Roulette'],
  ['pragmatic', 'v_pragmatic:1winportugueseroulette', '1win Roleta Portuguesa'],
  ['pragmatic', 'v_pragmatic:1winroulette', '1win Russian Roulette'],
  ['pragmatic', 'v_pragmatic:1winroulette973', '1win Roulette'],
  ['pragmatic', 'v_pragmatic:1winspanishroulette', '1win Spanish Roulette'],
  ['pragmatic', 'v_pragmatic:1winkoreanroulette', '1win Korean Roulette'],
  ['pragmatic', 'v_pragmatic:megaroulette', 'Mega Roulette'],
  ['pragmatic', 'v_pragmatic:megaroulette3000', 'Mega Roulette 3000'],
  ['pragmatic', 'v_pragmatic:roulette1', 'Roulette'],
  ['pragmatic', 'v_pragmatic:speedroulette1', 'Speed Roulette'],
  ['pragmatic', 'v_pragmatic:speedroulette2', 'Speed Roulette 2'],
  ['pragmatic', 'v_pragmatic:gatesofolympusroulette', 'Gates of Olympus Roulette'],
  ['pragmatic', 'v_pragmatic:immersiveroulettedeluxe', 'Immersive Roulette Deluxe'],
  ['evolution', 'v_evolution:1winroulette', '1win Roulette Evolution'],
  ['evolution', 'v_evolution:1winfirstpersonroulette', '1win First Person Roulette'],
  ['evolution', 'v_evolution:roletaaovivo', 'Roleta ao Vivo'],
  ['evolution', 'v_evolution:roletarelampago', 'Roleta Relâmpago'],
  ['evolution', 'v_evolution:reddoorroulette', 'Red Door Roulette'],
  ['evolution', 'v_evolution:immersiveroulette', 'Immersive Roulette'],
  ['evolution', 'v_evolution:worldcuproulette', 'World Cup Roulette'],
  ['evolution', 'v_evolution:monopolyroulette', 'Monopoly Roulette'],
  ['evolution', 'v_evolution:lightningroulette', 'Lightning Roulette'],
  ['evolution', 'v_evolution:xxxtremelightningroulette', 'XXXtreme Lightning Roulette'],
] as const;

export const DOCUMENTED_ROULETTE_IDS: ReadonlySet<string> = new Set(
  DOCUMENTED_ROULETTES.map(([, id]) => id),
);
export const isBacBoIdentity = (value?: string | null) => /bac[ _-]*bo/i.test(value ?? '');
export const isFreshVerification = (value?: string | null, now = Date.now()) => {
  if (!value) return false;
  const observedAt = Date.parse(value);
  return Number.isFinite(observedAt) && observedAt >= now - 15 * 60_000;
};