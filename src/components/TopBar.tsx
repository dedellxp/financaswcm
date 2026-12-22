import React, { useEffect, useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import type { AppSection } from '../types/finance';
import { formatHeaderClock } from '../utils/dateAndFormat';
import { PWAInstallButton } from './PWAControls';

const SECTION_LABELS: Record<AppSection, string> = {
  dashboard: 'Início',
  cadastros: 'Cadastros',
  despesas: 'Despesas',
  entradas: 'Entradas',
  saldos: 'Saldos',
  estatisticas: 'Estatísticas',
  calendario: 'Calendário',
  orcamento: 'Orçamento',
};

interface TopBarProps {
  userName: string;
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  userName,
  activeSection,
  onNavigate,
  onLogout,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const clockLabel = formatHeaderClock(now);

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        {/* Zone 1: Brand / Back Navigation */}
        <div className="flex items-center gap-2.5 min-w-0">
          {activeSection !== 'dashboard' ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center gap-2 h-10 -ml-2 px-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              aria-label="Voltar ao início"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-semibold text-slate-900">Finanças</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              Finanças
            </button>
          )}

          {activeSection !== 'dashboard' && (
            <div className="flex items-center gap-2 text-sm text-slate-400 min-w-0">
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-700 truncate">
                {SECTION_LABELS[activeSection]}
              </span>
            </div>
          )}
        </div>

        {/* Zone 2: Live Date & Time */}
        <div className="hidden md:flex items-center text-xs font-mono-num text-slate-600 whitespace-nowrap shrink-0">
          {clockLabel}
        </div>

        {/* Zone 3: Logged User + Install + Sign Out */}
        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs sm:text-sm font-medium text-slate-800 whitespace-nowrap">
            {userName}
          </span>
          <PWAInstallButton />
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            aria-label="Sair"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>

      {/* Compact mobile date/time strip (part of minimal header, total height <= 82px) */}
      <div className="md:hidden border-t border-slate-100 px-4 py-1 flex items-center justify-center bg-slate-50/70">
        <span className="text-[11px] font-mono-num text-slate-500 whitespace-nowrap">
          {clockLabel}
        </span>
      </div>
    </header>
  );
};
