import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { SpaFooter } from '@/components/SpaFooter';
import { AutoRoletaLogo } from '@/components/roleta/AutoRoletaLogo';
import { Button } from '@/components/ui/button';

interface Props {
  kind: 'termos' | 'privacidade';
}

export default function RoletaLegal({ kind }: Props) {
  const isTermos = kind === 'termos';
  return (
    <div className="roleta-theme flex min-h-[100svh] flex-col overflow-x-hidden bg-background font-sans text-foreground">
      <header className="border-b border-border bg-card/70 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link to="/" aria-label="OperAI - início"><AutoRoletaLogo /></Link>
          <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft />Voltar</Link></Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 border-l-2 border-primary pl-5">
          <p className="text-xs font-bold uppercase text-primary">Documentos da OperAI</p>
          <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">{isTermos ? 'Termos de Uso' : 'Política de Privacidade'}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Última revisão: 24 de setembro de 2026.</p>
        </div>

        {isTermos ? (
          <div className="space-y-7 text-sm leading-7 text-muted-foreground">
            <p>Estes termos regulam o uso da OperAI. Ao criar uma conta ou utilizar o produto, você declara que leu e aceita estas condições.</p>
            <LegalSection title="1. O que a OperAI faz">
              A OperAI permite configurar estratégias, gestão e limites, acompanhar estados de operação e consultar registros. O modo Demo usa banca virtual. O modo Real permite conectar uma conta 1win para conferir o saldo; apostas permanecem bloqueadas até liberação e verificação das mesas.
            </LegalSection>
            <LegalSection title="2. Decisão e risco do usuário">
              Resultados de roleta são imprevisíveis. Estratégias, análises, histórico e automação não garantem acerto, ganho ou recuperação de perdas. Aposta não é investimento. O usuário decide se deseja usar o modo Real, define seus valores e limites e deve conferir se a operação é permitida em sua localidade e na plataforma de jogo utilizada.
            </LegalSection>
            <LegalSection title="3. Modo Demo e modo Real">
              Valores, saldos, gráficos e operações do Demo são virtuais e servem para testar o funcionamento do produto. Eles não comprovam que uma entrada poderia ser realizada na casa de aposta. No modo Real, o login 1win é enviado ao serviço de sessão somente para autenticação; a senha não é armazenada na OperAI. Uma aposta financeira só pode ocorrer depois de liberação, saldo e mesa confirmados e ativação consciente do usuário.
            </LegalSection>
            <LegalSection title="4. Conta, acesso e licenças">
              O usuário é responsável por manter suas credenciais sob controle e pelas ações feitas em sua conta. O acesso a recursos pode depender da licença vinculada à conta. Condições comerciais exibidas durante uma compra pertencem ao respectivo fluxo de aquisição; estes termos não criam promessa de preço, reembolso ou prazo de ativação.
            </LegalSection>
            <LegalSection title="5. Uso adequado e limites">
              O serviço é exclusivo para maiores de 18 anos. Não use o produto para violar leis, regras da plataforma de jogo, direitos de terceiros ou controles de acesso. Interrupções, atraso de dados, indisponibilidade de mesa, falha de conexão, limites de ficha e fechamento da janela de aposta podem impedir ou alterar uma execução Real.
            </LegalSection>
            <LegalSection title="6. Registros e suporte">
              O painel apresenta os registros disponíveis para cada modo sem preencher informações ausentes. Dúvidas sobre acesso ou funcionamento podem ser encaminhadas pelos canais de suporte disponibilizados no produto.
            </LegalSection>
            <EditorialPending />
          </div>
        ) : (
          <div className="space-y-7 text-sm leading-7 text-muted-foreground">
            <p>Esta política descreve os dados tratados pela OperAI conforme as funções atualmente disponíveis no produto.</p>
            <LegalSection title="1. Dados da conta">
              No cadastro, a OperAI solicita nome, telefone, e-mail e senha. O e-mail identifica a conta; nome e telefone compõem o perfil. O serviço de autenticação processa a credencial para permitir o acesso. A senha não é exibida no painel nem armazenada nos campos de perfil da OperAI.
            </LegalSection>
            <LegalSection title="2. Dados de uso e operação">
              O produto registra configurações de gestão, estratégias, mesas escolhidas, estados do Demo e do gerador, operações simuladas, tentativas, resultados e eventos necessários ao histórico. No modo Real, também pode registrar e-mail da conta 1win, estado de conexão, saldo confirmado, sinais, execuções e eventos de conciliação quando disponíveis.
            </LegalSection>
            <LegalSection title="3. Dados técnicos e atribuição">
              As páginas podem registrar caminho acessado, parâmetros de campanha, referência, tipo de dispositivo, agente do navegador e identificador de sessão para medir uso e origem de acesso. A página legada de comunidade mantém atribuição própria somente quando essa rota é visitada.
            </LegalSection>
            <LegalSection title="4. Finalidades">
              Os dados são usados para autenticar a conta, manter configurações, executar as funções solicitadas, apresentar histórico, verificar licenças e permissões, diagnosticar falhas, prestar suporte e medir o uso das páginas. Os fluxos de compra preservados podem enviar dados necessários aos respectivos provedores de pagamento.
            </LegalSection>
            <LegalSection title="5. Compartilhamentos e integrações">
              O funcionamento depende de serviços de infraestrutura, autenticação e armazenamento. Ao conectar a 1win, o login é enviado ao serviço de sessão da conta e o saldo é consultado no motor 1win; se a operação financeira for liberada, a ordem é enviada ao motor mediante ativação e verificações. Compras, quando iniciadas, são processadas pelos provedores indicados no próprio fluxo de pagamento.
            </LegalSection>
            <LegalSection title="6. Controle da conta e suporte">
              O usuário pode atualizar nome e telefone no menu do perfil. Solicitações relacionadas à conta ou aos dados devem ser encaminhadas pelos canais de suporte disponibilizados no produto. A possibilidade de atendimento de cada solicitação depende das obrigações legais e da necessidade de conservar registros legítimos.
            </LegalSection>
            <LegalSection title="7. Limitações desta versão">
              Nenhum sistema conectado à internet é isento de risco. Esta política não promete segurança absoluta, prazo fixo de retenção ou eliminação imediata. Esses pontos devem ser definidos pelo responsável legal e refletidos aqui antes da publicação definitiva do documento.
            </LegalSection>
            <EditorialPending />
          </div>
        )}
      </main>
      <SpaFooter />
    </div>
  );
}

function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-t border-border pt-5"><h2 className="font-display text-base font-semibold text-foreground">{title}</h2><p className="mt-2">{children}</p></section>;
}

function EditorialPending() {
  return <aside className="border border-warning/40 bg-warning/10 p-4 text-warning"><div className="flex items-start gap-3"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><h2 className="font-display font-semibold">Pendência editorial antes da publicação definitiva</h2><p className="mt-1 text-sm leading-6">A identificação e o contato do responsável legal pela OperAI ainda não foram fornecidos. Nenhum nome empresarial, CNPJ, endereço ou e-mail foi inventado neste documento.</p></div></div></aside>;
}
