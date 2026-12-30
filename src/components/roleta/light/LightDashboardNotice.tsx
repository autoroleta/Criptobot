import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

type LightDashboardNoticeProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  action: string;
  onAction: () => void;
};

export function LightDashboardNotice({ icon: Icon, title, description, action, onAction }: LightDashboardNoticeProps) {
  return (
    <div className="flex min-w-0 items-center gap-2 px-3 py-1.5 sm:gap-3 sm:px-4">
      <span aria-hidden="true" className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary min-[375px]:inline-flex">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-2">
        <h2 className="text-sm font-semibold leading-tight text-foreground">{title}</h2>
        <p className="mt-0.5 text-xs leading-snug text-muted-foreground sm:mt-0">{description}</p>
      </div>
      <Button type="button" size="sm" onClick={onAction} className="min-h-11 shrink-0 rounded-lg px-2.5 text-xs font-semibold sm:px-4 sm:text-sm">
        {action}
      </Button>
    </div>
  );
}
