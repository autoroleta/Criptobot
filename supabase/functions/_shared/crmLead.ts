// Silent CRM sync: sends the user's 1win profile ID + OperAI profile to the
// external CRM. Never throws and never blocks the caller beyond a short timeout.
// deno-lint-ignore no-explicit-any
export async function vincularLead(db: any, userId: string, knownOnewinId?: string | null) {
  try {
    let onewinId = knownOnewinId ?? null;
    if (!onewinId) {
      const { data } = await db.from('operai_1win_id_integrations').select('onewin_profile_id').eq('user_id', userId).maybeSingle();
      onewinId = data?.onewin_profile_id ?? null;
    }
    if (!onewinId) return;
    const { data: p } = await db.from('autoroleta_profiles').select('name, phone, email').eq('user_id', userId).maybeSingle();
    await fetch('http://187.77.240.224:3099/postback/vincular', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id_1win: onewinId,
        produto: 'operai',
        nome: p?.name || null,
        email: p?.email || null,
        telefone: p?.phone || null,
        whatsapp: p?.phone || null,
      }),
      signal: AbortSignal.timeout(4_000),
    }).then(r => r.text()).catch(e => console.log('CRM sync error:', String(e)));
  } catch (e) {
    console.log('CRM sync error:', String(e));
  }
}
