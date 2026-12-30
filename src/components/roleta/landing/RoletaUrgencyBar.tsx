import { useState, useEffect } from "react";
import { Clock, Users, Flame } from "lucide-react";

interface RoletaUrgencyBarProps {
  timerMinutes?: number;
  timerStorageKey?: string;
  vagasStorageKey?: string;
}

const readStoredNumber = (key: string) => {
  try {
    const value = Number(sessionStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
};

export const RoletaUrgencyBar = ({
  timerMinutes = 15,
  timerStorageKey = "roleta_oferta_deadline",
  vagasStorageKey = "roleta_oferta_vagas",
}: RoletaUrgencyBarProps) => {
  const [timeLeft, setTimeLeft] = useState(() => {
    const stored = timerStorageKey ? readStoredNumber(timerStorageKey) : null;
    if (stored) {
      return Math.max(0, Math.round((stored - Date.now()) / 1000));
    }
    const deadline = Date.now() + timerMinutes * 60 * 1000;
    if (timerStorageKey) {
      try {
        sessionStorage.setItem(timerStorageKey, String(deadline));
      } catch {
        // ignore
      }
    }
    return timerMinutes * 60;
  });

  const [vagas, setVagas] = useState(() => {
    const stored = vagasStorageKey ? readStoredNumber(vagasStorageKey) : null;
    if (stored) return stored;
    const initial = Math.floor(Math.random() * 10) + 3;
    if (vagasStorageKey) {
      try {
        sessionStorage.setItem(vagasStorageKey, String(initial));
      } catch {
        // ignore
      }
    }
    return initial;
  });

  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      if (timerStorageKey) {
        const stored = readStoredNumber(timerStorageKey);
        if (stored) {
          setTimeLeft(Math.max(0, Math.round((stored - Date.now()) / 1000)));
          return;
        }
      }
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft, timerStorageKey]);

  useEffect(() => {
    const interval = setInterval(() => {
      setVagas((prev) => {
        const current = vagasStorageKey ? readStoredNumber(vagasStorageKey) ?? prev : prev;
        if (current <= 2) return current;
        const next = Math.random() < 0.2 ? current - 1 : current;
        if (vagasStorageKey && next !== current) {
          try {
            sessionStorage.setItem(vagasStorageKey, String(next));
          } catch {
            // ignore
          }
        }
        return next;
      });
    }, 30000);
    return () => clearInterval(interval);
  }, [vagasStorageKey]);

  useEffect(() => {
    if (!vagasStorageKey) return;
    const sync = setInterval(() => {
      const stored = readStoredNumber(vagasStorageKey);
      if (stored) setVagas((prev) => (stored < prev ? stored : prev));
    }, 5000);
    return () => clearInterval(sync);
  }, [vagasStorageKey]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const isUrgent = timeLeft < 300;

  return (
    <div className="sticky top-0 z-40 bg-[hsl(0,65%,22%)] border-b border-white/10 shadow-lg shadow-black/25">
      <div className="max-w-5xl mx-auto px-3 py-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center sm:justify-between gap-2">
          {/* Timer — mensagem principal, leve destaque */}
          <div
            className={`flex items-center gap-3 px-4 py-2.5 rounded-lg border transition-colors ${
              isUrgent
                ? "bg-amber-500/20 border-amber-500/50"
                : "bg-white/10 border-white/20"
            }`}
          >
            <div className="relative flex items-center justify-center w-8 h-8 shrink-0">
              <Clock
                className={`w-5 h-5 ${isUrgent ? "text-amber-300" : "text-amber-200"}`}
              />
              {isUrgent && (
                <span className="absolute inset-0 rounded-full bg-amber-400/30 animate-ping" />
              )}
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[10px] uppercase tracking-wider text-white/80 font-semibold">
                Oferta expira em
              </span>
              <span
                className={`text-xl sm:text-2xl font-black font-mono ${
                  isUrgent ? "text-amber-300" : "text-white"
                }`}
              >
                {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
              </span>
            </div>
          </div>

          {/* Vagas — reforço secundário, contraste real */}
          <div className="flex items-center gap-3 px-4 py-2.5 rounded-lg bg-black/25 border border-white/15">
            <Users className="w-5 h-5 text-amber-200 shrink-0" />
            <div className="flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-300 animate-pulse" />
              <span className="text-sm font-bold text-white whitespace-nowrap">
                Apenas{" "}
                <span className="text-lg text-amber-300 font-black">{vagas}</span>{" "}
                vagas restantes
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
