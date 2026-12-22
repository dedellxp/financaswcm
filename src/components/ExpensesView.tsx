import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Plus, RotateCcw } from 'lucide-react';
import {
  EXPENSE_TYPES,
  type Expense,
  type ExpenseInput,
} from '../types/finance';
import {
  formatBRL,
  formatDateBR,
  getDaysDifferenceFromToday,
} from '../utils/dateAndFormat';
import { ExpenseFormModal } from './ExpenseFormModal';

type SortField =
  | 'name'
  | 'type'
  | 'amount'
  | 'dueDate'
  | 'category'
  | 'notes'
  | 'paid'
  | 'days';

interface ExpensesViewProps {
  expenses: Expense[];
  categories: string[];
  loading: boolean;
  currentUserName: string;
  onCreate: (input: ExpenseInput) => Promise<void>;
  onUpdate: (id: string, input: ExpenseInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onTogglePaid: (expense: Expense, nextPaid: boolean) => Promise<void>;
}

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  categories,
  loading,
  currentUserName,
  onCreate,
  onUpdate,
  onDelete,
  onTogglePaid,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [notesFilter, setNotesFilter] = useState('');

  // Sorting
  const [sortField, setSortField] = useState<SortField>('dueDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const hasFilters = Boolean(dateFrom || dateTo || nameFilter || typeFilter || notesFilter);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const nameQ = nameFilter.trim().toLowerCase();
    const notesQ = notesFilter.trim().toLowerCase();

    const filtered = expenses.filter((exp) => {
      if (dateFrom && exp.dueDate < dateFrom) return false;
      if (dateTo && exp.dueDate > dateTo) return false;
      if (nameQ && !exp.name.toLowerCase().includes(nameQ)) return false;
      if (typeFilter && exp.type !== typeFilter) return false;
      if (notesQ && !(exp.notes || '').toLowerCase().includes(notesQ)) return false;
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'name':
          return a.name.localeCompare(b.name, 'pt-BR') * dir;
        case 'type':
          return a.type.localeCompare(b.type, 'pt-BR') * dir;
        case 'amount':
          return (a.amount - b.amount) * dir;
        case 'dueDate':
          return a.dueDate.localeCompare(b.dueDate) * dir;
        case 'category':
          return a.category.localeCompare(b.category, 'pt-BR') * dir;
        case 'notes':
          return (a.notes || '').localeCompare(b.notes || '', 'pt-BR') * dir;
        case 'paid':
          return (Number(a.paid) - Number(b.paid)) * dir;
        case 'days': {
          const dA = a.paid ? 999999 : getDaysDifferenceFromToday(a.dueDate);
          const dB = b.paid ? 999999 : getDaysDifferenceFromToday(b.dueDate);
          return (dA - dB) * dir;
        }
        default:
          return 0;
      }
    });
  }, [expenses, dateFrom, dateTo, nameFilter, typeFilter, notesFilter, sortField, sortDir]);

  const totals = useMemo(() => {
    let total = 0;
    let paid = 0;
    let open = 0;
    for (const e of filteredAndSorted) {
      total += e.amount;
      if (e.paid) paid += e.amount;
      else open += e.amount;
    }
    return { total, paid, open };
  }, [filteredAndSorted]);

  const SortIcon: React.FC<{ field: SortField }> = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  const handleSave = async (input: ExpenseInput, existingId?: string) => {
    if (existingId) {
      await onUpdate(existingId, input);
    } else {
      await onCreate(input);
    }
  };

  const handleToggle = async (expense: Expense) => {
    setTogglingId(expense.id);
    try {
      await onTogglePaid(expense, !expense.paid);
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Despesas</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono-num">
            <span>Total: <strong className="text-slate-900">{formatBRL(totals.total)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Pagas: <strong className="text-emerald-700">{formatBRL(totals.paid)}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Em aberto: <strong className="text-red-700">{formatBRL(totals.open)}</strong></span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingExpense(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Despesa
        </button>
      </div>

      {/* Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="f-exp-from" className="block text-[11px] font-medium text-slate-500">
              Vencimento de
            </label>
            <input
              id="f-exp-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-exp-to" className="block text-[11px] font-medium text-slate-500">
              Vencimento até
            </label>
            <input
              id="f-exp-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-exp-name" className="block text-[11px] font-medium text-slate-500">
              Nome
            </label>
            <input
              id="f-exp-name"
              type="text"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder="Filtrar nome"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-exp-type" className="block text-[11px] font-medium text-slate-500">
              Tipo
            </label>
            <select
              id="f-exp-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todos</option>
              {EXPENSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-exp-notes" className="block text-[11px] font-medium text-slate-500">
              Observação
            </label>
            <input
              id="f-exp-notes"
              type="text"
              value={notesFilter}
              onChange={(e) => setNotesFilter(e.target.value)}
              placeholder="Filtrar observação"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="flex items-center">
            <button
              type="button"
              disabled={!hasFilters}
              onClick={() => {
                setDateFrom('');
                setDateTo('');
                setNameFilter('');
                setTypeFilter('');
                setNotesFilter('');
              }}
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>
          </div>
        </div>
      </section>

      {/* Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[880px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">
                  <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Nome <SortIcon field="name" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('type')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Tipo <SortIcon field="type" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => handleSort('amount')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap ml-auto">
                    Valor <SortIcon field="amount" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('dueDate')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Vencimento <SortIcon field="dueDate" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('category')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Categoria <SortIcon field="category" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('notes')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Observação <SortIcon field="notes" />
                  </button>
                </th>
                <th className="py-3 px-3 text-center">
                  <button type="button" onClick={() => handleSort('paid')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap mx-auto">
                    Pagamento <SortIcon field="paid" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => handleSort('days')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap ml-auto">
                    Dias <SortIcon field="days" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={9} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-4 text-center text-sm text-slate-400">
                    Nenhuma despesa encontrada.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((exp) => {
                  const days = getDaysDifferenceFromToday(exp.dueDate);
                  const isOverdue = !exp.paid && days < 0;
                  const rowBg = exp.paid
                    ? 'bg-emerald-50/90 hover:bg-emerald-100/70'
                    : isOverdue
                    ? 'bg-red-50/90 hover:bg-red-100/70'
                    : 'bg-white hover:bg-slate-50/90';

                  return (
                    <tr key={exp.id} className={`${rowBg} transition-colors`}>
                      <td className="py-3 px-4 font-medium text-slate-900 max-w-[200px] truncate">
                        {exp.name}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{exp.type}</td>
                      <td className="py-3 px-3 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                        {formatBRL(exp.amount)}
                      </td>
                      <td className="py-3 px-3 font-mono-num text-slate-700 whitespace-nowrap">
                        {formatDateBR(exp.dueDate)}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{exp.category}</td>
                      <td className="py-3 px-3 text-xs text-slate-500 max-w-[200px] truncate" title={exp.notes}>
                        {exp.notes || '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <label className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={exp.paid}
                            disabled={togglingId === exp.id}
                            onChange={() => void handleToggle(exp)}
                            aria-label={`Marcar ${exp.name} como pago`}
                            className="w-5 h-5 rounded border-slate-300 text-emerald-600 accent-emerald-600 cursor-pointer disabled:opacity-50"
                          />
                        </label>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num whitespace-nowrap">
                        {exp.paid ? (
                          <span className="text-xs font-medium text-emerald-700">Pago</span>
                        ) : isOverdue ? (
                          <span className="text-xs font-semibold text-red-700">{days} d</span>
                        ) : days === 0 ? (
                          <span className="text-xs font-semibold text-amber-700">Hoje</span>
                        ) : (
                          <span className="text-xs text-slate-600">+{days} d</span>
                        )}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingExpense(exp);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200/80 bg-white/80 text-xs font-medium text-slate-700 hover:bg-white hover:text-slate-900 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ExpenseFormModal
        open={modalOpen}
        expense={editingExpense}
        categories={categories}
        currentUserName={currentUserName}
        onClose={() => {
          setModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSave}
        onDelete={onDelete}
      />
    </main>
  );
};
