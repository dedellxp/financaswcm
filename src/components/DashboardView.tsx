import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  FolderPlus,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import type { AppSection } from '../types/finance';

interface DashboardViewProps {
  onNavigate: (section: AppSection) => void;
}

const DASHBOARD_ITEMS: {
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'cadastros', label: 'Cadastros', icon: FolderPlus },
  { id: 'despesas', label: 'Despesas', icon: ArrowUpRight },
  { id: 'entradas', label: 'Entradas', icon: ArrowDownLeft },
  { id: 'saldos', label: 'Saldos', icon: Wallet },
  { id: 'estatisticas', label: 'Estatísticas', icon: BarChart3 },
  { id: 'calendario', label: 'Calendário', icon: CalendarDays },
  { id: 'orcamento', label: 'Orçamento', icon: ShoppingBag },
];

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-3xl">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
          {DASHBOARD_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex flex-col items-center justify-center gap-3.5 h-32 sm:h-40 rounded-2xl bg-white border border-slate-200 text-slate-900 hover:border-slate-900 hover:bg-slate-900 hover:text-white active:scale-[0.98] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                <Icon className="w-6 h-6 sm:w-7 sm:h-7 text-slate-500 group-hover:text-white transition-colors" />
                <span className="text-sm sm:text-base font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </main>
  );
};
