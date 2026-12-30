import { ShieldCheck } from "lucide-react";

interface Props {
  className?: string;
  compact?: boolean;
}

export const RoletaGuaranteeNote = ({ className = "", compact = false }: Props) => (
  <p
    className={`flex items-center justify-center gap-1.5 text-roleta-muted ${
      compact ? "text-[11px]" : "text-sm"
    } ${className}`}
  >
    <ShieldCheck className={`${compact ? "w-3.5 h-3.5" : "w-4 h-4"} text-amber-400 shrink-0`} />
    <span>
      <span className="text-amber-400 font-bold">Garantia de 7 dias</span> • Pix ou cartão • Acesso imediato
    </span>
  </p>
);
