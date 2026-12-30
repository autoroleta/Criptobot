# Navegador ApostaOnline integrado no lugar do painel ATIVIDADE

## O que muda

Na tela da Roleta (versão desktop), a coluna da esquerda que hoje mostra "ATIVIDADE" passa a exibir a ApostaOnline dentro de um navegador Chromium real, integrado ao aplicativo.

Painel central, "Detalhes do Jogo", cabeçalho, cores, fontes e espaçamentos ficam exatamente como estão hoje.

```text
ANTES:  [ ATIVIDADE ] [ PAINEL PRINCIPAL ] [ DETALHES DO JOGO ]
DEPOIS: [ APOSTAONLINE ] [ PAINEL PRINCIPAL ] [ DETALHES DO JOGO ]
```

## Ponto importante antes de começar

Isso só funciona no aplicativo para computador (Electron). Dentro do navegador comum (o site iaroleta.com e a pré-visualização aqui), o site da ApostaOnline não pode ser embutido — ele bloqueia esse tipo de exibição, e sem iframe não existe alternativa na web.

Por isso, o comportamento será:
- No aplicativo instalado: aparece a ApostaOnline na coluna esquerda.
- No navegador comum: a coluna esquerda continua mostrando o painel ATIVIDADE atual, sem nenhuma alteração visual.

O painel ATIVIDADE continua no projeto, apenas deixa de ser exibido dentro do aplicativo.

## Etapas

1. **Transformar o projeto em aplicativo para computador**
   - Adicionar a estrutura Electron (processo principal, preload seguro, empacotamento).
   - Janela principal carregando a interface atual, sem mudanças de layout.

2. **Área reservada para o navegador**
   - Novo componente que ocupa exatamente o mesmo espaço do painel ATIVIDADE (mesma posição, largura e altura).
   - Ele mede a própria área continuamente e informa ao aplicativo onde desenhar o navegador, acompanhando redimensionamento, maximizar, restaurar, tela cheia e mudanças de resolução.

3. **Barra de controles discreta**
   - Faixa de cerca de 32px no topo da área: voltar, avançar, atualizar, home e indicador de carregamento.
   - Sem barra de endereço. Visual preto com detalhes em verde neon, igual ao restante do sistema.
   - Voltar/avançar ficam desativados quando não há para onde ir.

4. **Sessão persistente e regras de navegação**
   - Login e cookies da ApostaOnline preservados entre aberturas do aplicativo.
   - Links do próprio site abrem dentro da área integrada; links externos abrem no navegador padrão do computador.

5. **Isolamento e segurança**
   - O site externo roda isolado, sem acesso a arquivos, banco de dados, chaves ou qualquer parte interna da IA Roleta.

6. **Entrega**
   - Gerar o aplicativo empacotado para download.

## Detalhes técnicos

- `electron/main.cjs`: `BrowserWindow` (contextIsolation ativo, nodeIntegration desativado) + `WebContentsView` com `partition: "persist:apostaonline"`, `setWindowOpenHandler` para separar domínio próprio de externos.
- `electron/preload.cjs`: expõe apenas os canais `apostaonline:setBounds | back | forward | reload | home | getState` e o evento `apostaonline:navigationState` (canGoBack, canGoForward, loading). Sem acesso a `webContents` no renderer.
- `electron/apostaOnlineView.cjs`: criação, bounds e eventos de navegação da view.
- `src/components/roleta/ApostaOnlineBrowser.tsx` e `BrowserToolbar.tsx`: container medido por `ResizeObserver`, envio de bounds por IPC, barra de controles.
- `src/pages/Roleta.tsx`: na coluna esquerda desktop, renderiza `ApostaOnlineBrowser` quando rodando no Electron; caso contrário mantém `RoletaTerminalLog`. Nenhuma outra alteração no arquivo.
- `vite.config.ts`: `base: './'` (necessário para carregar via `file://`).
- Empacotamento com `@electron/packager`.
