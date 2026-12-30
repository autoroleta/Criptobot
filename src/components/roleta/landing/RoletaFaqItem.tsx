import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  question: string;
  answer: string;
}

export const RoletaFaqItem = ({ question, answer }: Props) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-roleta-red/20 rounded-lg bg-black/40">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left px-4 py-3 flex items-start gap-3"
      >
        <div className="flex-1 min-w-0">
          <p className="text-roleta-foreground font-semibold">{question}</p>
          {!open && (
            <p className="text-sm text-roleta-muted truncate mt-0.5">{answer}</p>
          )}
        </div>
        <ChevronDown
          className={`w-4 h-4 text-roleta-muted shrink-0 mt-1 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <p className="px-4 pb-4 -mt-1 text-sm text-roleta-muted leading-relaxed">{answer}</p>
      )}
    </div>
  );
};
