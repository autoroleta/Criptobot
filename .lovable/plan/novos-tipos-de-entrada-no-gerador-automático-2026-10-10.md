# Novos tipos de entrada no gerador automático

## Resultado
- No **Gerador automático**, o usuário marca um ou mais tipos de entrada: **2 dúzias**, **2 colunas**, **Vizinhos do zero** e **Outras regiões da roda** (Tiers, Orphelins, Jeu Zéro), além dos tipos que já existem (números exatos e apostas externas).
- O gerador só cria estratégias dos tipos marcados. Se nada for marcado, não gera.
- Antes de criar, cada candidata passa por backtest nos resultados guardados da mesa (mesmo motor do Demo). Só ficam as que deram lucro, ordenadas pelo resultado.
- A escolha fica salva por mesa do gerador, e as substituições após perda respeitam os mesmos tipos.
- Relatório e lista mostram o tipo: "2 dúzias: 1ª + 3ª", "Vizinhos do zero", etc.

## Regras
- 2 dúzias / 2 colunas: duas apostas externas, uma ficha em cada (pagamento 3x por área).
- Regiões da roda: usam as apostas de Race já validadas (fichas exatas por grupo).
- Gestão, gales, ciclos, Masaniello, stops e consentimento Real não mudam. Para Real, o consentimento precisará ser refeito se a configuração do gerador mudar.

## Detalhes técnicos
- Migração nova: coluna `entry_kinds text[]` em `iautobet_auto_generators` (padrão = tipo atual, sem mudar quem já usa).
- Função de candidatos do gerador ganha famílias `two_dozens`, `two_columns`, `race_voisins`, `race_tiers`, `race_orphelins`, `race_jeu_zero`, filtradas por `entry_kinds`.
- Backtest: reaproveitar o port do motor Demo (`communityBacktest.ts`) para pontuar candidatas; descartar P&L ≤ 0.
- UI: seletor múltiplo no painel do gerador e no passo "Gerar com IA" do guia.
- Testes vitest para filtragem por tipo, cobertura numérica e corte do backtest.

## Atenção
Essa mudança altera a função do gerador usada em produção. Pela regra do projeto, só aplico após sua aprovação deste plano. Nada será publicado.
