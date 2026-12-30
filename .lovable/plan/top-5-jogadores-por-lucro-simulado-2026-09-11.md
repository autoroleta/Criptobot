# Top 5 jogadores por lucro simulado

## Objetivo
No painel `/admin > Roleta > Assertividade`, o card "Top 5 usuários mais assertivos" passa a ranquear jogadores pelo **lucro simulado** (quanto teriam lucrado com as fichas selecionadas, ex.: R$25), em vez de ordenar apenas por % de assertividade.

## Mudança (arquivo único: `src/components/admin/RoletaAssertividade.tsx`)

1. **Cálculo por jogador**
   - Para cada usuário do ranking, rodar `simulateSet(simRows(rowsDoUsuario), chipValue)` — a mesma lógica já usada nos cards de tipo de aposta (dúzia seca 1×/1,5×/2,25×, meia mesa 1×/2×/4×, BacBo 1×/2×/4×, ausência 24 números etc.).
   - Guardar `profit`, `invested` e `returned` por jogador.

2. **Ordenação do ranking**
   - Manter os filtros atuais: apenas usuários ativos (últimos 30 dias) com no mínimo 5 operações.
   - Ordenar por **lucro simulado** (maior primeiro); desempate: maior assertividade, depois mais operações.
   - Manter limite de 5 posições com medalhas 1/2/3.

3. **Exibição de cada linha**
   - Nome/telefone do jogador + "X operações · Y greens · Z reds" (como hoje).
   - À direita: **lucro em destaque** (`+R$ 1.200,00`, verde se positivo / vermelho se negativo).
   - Linha secundária pequena: "apostou R$ X · assertividade 86%".

4. **Título do card**
   - "Top 5 jogadores por lucro" + descrição "com R$ X por ficha · apenas usuários ativos com pelo menos 5 operações".

## Fora do escopo
- Nenhuma alteração nos cálculos de `roletaProfitSim.ts` nem em dados do banco.
- Sem publicação, sem deploy de funções, sem tocar em outros módulos.

## Validação
- `tsgo --noEmit` e build do frontend.
- Conferir visualmente no preview do `/admin` que o ranking mostra lucro e respeita os filtros.
