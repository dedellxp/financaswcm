import React, { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import type { Expense, ExpenseInput, Income, IncomeInput } from '../types/finance';
import {
  MONTHS_PT,
  WEEKDAYS_SHORT_PT,
  formatBRL,
  formatDateBR,
  getDaysInMonth,
  getTodayISO,
  pad2,
} from '../utils/dateAndFormat';
import { ExpenseFormModal } from './ExpenseFormModal';
import { IncomeFormModal } from './IncomeFormModal';
import { Modal } from './Modal';

type CalendarEvent =
  | { kind: 'expense'; id: string; date: string; item: Expense }
  | { kind: 'income'; id: string; date: string; item: Income };

interface CalendarViewProps {
  expenses: Expense[];
  incomes: Income[];
  categories: string[];
  currentUserName: string;
  onUpdateExpense: (id: string, input: ExpenseInput) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onToggleExpensePaid: (expense: Expense, nextPaid: boolean) => Promise<void>;
  onUpdateIncome: (id: string, input: IncomeInput) => Promise<void>;
  onDeleteIncome: (id: string) => Promise<void>;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  expenses,
  incomes,
  categories,
  currentUserName,
  onUpdateExpense,
  onDeleteExpense,
  onToggleExpensePaid,
  onUpdateIncome,
  onDeleteIncome,
}) => {
  const todayISO = getTodayISO();
  const initialDate = new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth() + 1); // 1-12

  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [toggling, setToggling] = useState(false);

  // Sync selectedEvent live with updated props
  const liveSelectedEvent = useMemo<CalendarEvent | null>(() => {
    if (!selectedEvent) return null;
    if (selectedEvent.kind === 'expense') {
      const updated = expenses.find((e) => e.id === selectedEvent.id);
      return updated
        ? { kind: 'expense', id: updated.id, date: updated.dueDate, item: updated }
        : null;
    }
    const updated = incomes.find((i) => i.id === selectedEvent.id);
    return updated
      ? { kind: 'income', id: updated.id, date: updated.date, item: updated }
      : null;
  }, [selectedEvent, expenses, incomes]);

  const eventsByDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const prefix = `${viewYear}-${pad2(viewMonth)}-`;

    expenses.forEach((exp) => {
      if (!exp.dueDate.startsWith(prefix)) return;
      const list = map.get(exp.dueDate) || [];
      list.push({ kind: 'expense', id: exp.id, date: exp.dueDate, item: exp });
      map.set(exp.dueDate, list);
    });

    incomes.forEach((inc) => {
      if (!inc.date.startsWith(prefix)) return;
      const list = map.get(inc.date) || [];
      list.push({ kind: 'income', id: inc.id, date: inc.date, item: inc });
      map.set(inc.date, list);
    });

    return map;
  }, [expenses, incomes, viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0=Sun
    const daysCount = getDaysInMonth(viewYear, viewMonth);
    const totalCells = Math.ceil((firstWeekday + daysCount) / 7) * 7;

    return Array.from({ length: totalCells }, (_, idx) => {
      const dayNumber = idx - firstWeekday + 1;
      if (dayNumber < 1 || dayNumber > daysCount) {
        return { iso: null as string | null, dayNumber: null as number | null };
      }
      const iso = `${viewYear}-${pad2(viewMonth)}-${pad2(dayNumber)}`;
      return { iso, dayNumber };
    });
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth() + 1);
  };

  const handleTogglePaid = async (expense: Expense) => {
    setToggling(true);
    try {
      await onToggleExpensePaid(expense, !expense.paid);
    } finally {
      setToggling(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      {/* Header & Month Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Calendário</h1>
          <div className="hidden sm:flex items-center gap-3 text-xs text-slate-500 pl-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500" />
              Despesa
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" />
              Paga
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
              Entrada
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToday}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Hoje
          </button>
          <div className="flex items-center bg-white border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={goPrevMonth}
              className="w-10 h-10 flex items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-900 min-w-[140px] text-center whitespace-nowrap">
              {MONTHS_PT[viewMonth - 1]} {viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              className="w-10 h-10 flex items-center justify-center text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile legend */}
      <div className="flex sm:hidden items-center gap-4 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-red-500" />
          Despesa
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" />
          Paga
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
          Entrada
        </span>
      </div>

      {/* Calendar Grid */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70">
              {WEEKDAYS_SHORT_PT.map((wd) => (
                <div
                  key={wd}
                  className="py-2.5 px-2 text-center text-xs font-semibold text-slate-500"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day Squares */}
            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.dayNumber === null) {
                  return (
                    <div
                      key={`empty_${idx}`}
                      className="min-h-[112px] sm:min-h-[128px] bg-slate-50/40 p-2"
                    />
                  );
                }

                const dayEvents = eventsByDay.get(cell.iso) || [];
                const isToday = cell.iso === todayISO;

                return (
                  <div
                    key={cell.iso}
                    className={`min-h-[112px] sm:min-h-[128px] p-1.5 sm:p-2 flex flex-col gap-1.5 ${
                      isToday ? 'bg-slate-50/80' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-mono-num font-semibold w-6 h-6 flex items-center justify-center rounded-md ${
                          isToday
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1 overflow-y-auto max-h-[96px]">
                      {dayEvents.map((ev) => {
                        const colorClasses =
                          ev.kind === 'income'
                            ? 'bg-emerald-100 text-emerald-950 hover:bg-emerald-200/80 border-emerald-200/80'
                            : ev.item.paid
                            ? 'bg-blue-100 text-blue-950 hover:bg-blue-200/80 border-blue-200/80'
                            : 'bg-red-100 text-red-950 hover:bg-red-200/80 border-red-200/80';

                        return (
                          <button
                            key={`${ev.kind}_${ev.id}`}
                            type="button"
                            onClick={() => setSelectedEvent(ev)}
                            className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] leading-tight transition-colors ${colorClasses}`}
                          >
                            <div className="font-semibold truncate">{ev.item.name}</div>
                            <div className="font-mono-num opacity-90 truncate">
                              {formatBRL(ev.item.amount)}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Event Detail Modal */}
      <Modal
        open={!!liveSelectedEvent}
        title={
          liveSelectedEvent?.kind === 'expense'
            ? 'Detalhes da Despesa'
            : 'Detalhes da Entrada'
        }
        onClose={() => setSelectedEvent(null)}
        maxWidthClass="max-w-md"
      >
        {liveSelectedEvent && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-slate-900">
                {liveSelectedEvent.item.name}
              </h3>
              <p
                className={`text-2xl font-bold font-mono-num ${
                  liveSelectedEvent.kind === 'income'
                    ? 'text-emerald-700'
                    : liveSelectedEvent.item.paid
                    ? 'text-blue-700'
                    : 'text-red-700'
                }`}
              >
                {formatBRL(liveSelectedEvent.item.amount)}
              </p>
            </div>

            <dl className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Tipo</dt>
                <dd className="font-medium text-slate-900">{liveSelectedEvent.item.type}</dd>
              </div>

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">
                  {liveSelectedEvent.kind === 'expense' ? 'Vencimento' : 'Data'}
                </dt>
                <dd className="font-mono-num font-medium text-slate-900">
                  {formatDateBR(liveSelectedEvent.date)}
                </dd>
              </div>

              {liveSelectedEvent.kind === 'expense' ? (
                <>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Categoria</dt>
                    <dd className="font-medium text-slate-900">
                      {liveSelectedEvent.item.category}
                    </dd>
                  </div>
                  <div className="py-2.5 flex items-center justify-between gap-4">
                    <dt className="text-slate-500">Status</dt>
                    <dd
                      className={`font-semibold ${
                        liveSelectedEvent.item.paid ? 'text-blue-700' : 'text-red-700'
                      }`}
                    >
                      {liveSelectedEvent.item.paid ? 'Paga' : 'Em aberto'}
                    </dd>
                  </div>
                </>
              ) : (
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">Proveniência</dt>
                  <dd className="font-medium text-slate-900">
                    {liveSelectedEvent.item.source}
                  </dd>
                </div>
              )}

              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">Usuário</dt>
                <dd className="font-medium text-slate-900">
                  {liveSelectedEvent.item.createdByName || '—'}
                </dd>
              </div>

              {liveSelectedEvent.item.notes && (
                <div className="py-2.5 space-y-1">
                  <dt className="text-slate-500">Observação</dt>
                  <dd className="text-slate-800 whitespace-pre-wrap break-words">
                    {liveSelectedEvent.item.notes}
                  </dd>
                </div>
              )}
            </dl>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              {liveSelectedEvent.kind === 'expense' && (
                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => void handleTogglePaid(liveSelectedEvent.item)}
                  className={`inline-flex items-center gap-1.5 h-11 px-4 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 ${
                    liveSelectedEvent.item.paid
                      ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  {liveSelectedEvent.item.paid ? 'Desmarcar pago' : 'Marcar como pago'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (liveSelectedEvent.kind === 'expense') {
                    setEditingExpense(liveSelectedEvent.item);
                  } else {
                    setEditingIncome(liveSelectedEvent.item);
                  }
                  setSelectedEvent(null);
                }}
                className="inline-flex items-center gap-1.5 h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Editar
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ExpenseFormModal
        open={!!editingExpense}
        expense={editingExpense}
        categories={categories}
        currentUserName={currentUserName}
        onClose={() => setEditingExpense(null)}
        onSave={async (input, existingId) => {
          if (existingId) await onUpdateExpense(existingId, input);
        }}
        onDelete={onDeleteExpense}
      />

      <IncomeFormModal
        open={!!editingIncome}
        income={editingIncome}
        currentUserName={currentUserName}
        onClose={() => setEditingIncome(null)}
        onSave={async (input, existingId) => {
          if (existingId) await onUpdateIncome(existingId, input);
        }}
        onDelete={onDeleteIncome}
      />
    </main>
  );
};
