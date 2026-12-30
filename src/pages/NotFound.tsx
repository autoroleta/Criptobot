import { useEffect } from 'react';
import { ArrowLeft, LayoutDashboard } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AutoRoletaLogo } from '@/components/roleta/AutoRoletaLogo';
import { SpaFooter } from '@/components/SpaFooter';

const NotFound = () => {
  useEffect(() => {
    const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !robots;
    const element = robots ?? document.createElement('meta');
    const previous = element.content;
    if (created) {
      element.name = 'robots';
      document.head.appendChild(element);
    }
    element.content = 'noindex, nofollow';
    return () => {
      if (created) element.remove();
      else element.content = previous;
    };
  }, []);

  return (
    <div className="roleta-theme flex min-h-[100svh] flex-col overflow-x-hidden bg-background text-foreground">
      <header className="border-b border-border bg-card/70 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-center">
           <Link to="/" aria-label="OperAI - início"><AutoRoletaLogo /></Link>
        </div>
      </header>
      <main className="flex flex-1 items-center px-4 py-14 sm:px-6">
        <section className="mx-auto w-full max-w-2xl border-l-2 border-primary pl-5 sm:pl-8">
          <p className="font-mono text-sm font-semibold tabular-nums text-primary">ERRO 404</p>
          <h1 className="mt-3 font-display text-3xl font-bold sm:text-5xl">Esta página não existe.</h1>
          <p className="mt-4 max-w-xl leading-7 text-muted-foreground">
             O endereço pode estar incompleto ou ter sido desativado. Você pode voltar ao início ou acessar diretamente o painel OperAI.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg"><Link to="/autoroleta"><LayoutDashboard />Abrir painel</Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/"><ArrowLeft />Voltar ao início</Link></Button>
          </div>
        </section>
      </main>
      <SpaFooter compact />
    </div>
  );
};

export default NotFound;
