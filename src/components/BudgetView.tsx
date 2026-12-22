import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  BUDGET_PRIORITIES,
  BUDGET_PRIORITY_RANK,
  type BudgetItem,
  type BudgetItemInput,
  type BudgetPriority,
} from '../types/finance';
import { formatBRL, parseCurrencyInput } from '../utils/dateAndFormat';
import { BudgetItemFormModal } from './BudgetItemFormModal';

type BudgetSortField = 'name' | 'estimatedAmount' | 'priority' | 'createdByName';

interface BudgetViewProps {
  items: BudgetItem[];
  loading: boolean;
  currentUserName: string;
  onCreate: (input: BudgetItemInput) => Promise<void>;
  onUpdate: (id: string, input: BudgetItemInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function getPriorityColor(priority: BudgetPriority): string {
  switch (priority) {
    case 'Altíssima':
      return 'text-red-700 font-semibold';
    case 'Alta':
      return 'text-amber-700 font-medium';
    case 'Média':
      return 'text-slate-800';
    case 'Extra':
      return 'text-blue-700';
    case 'Baixo':
      return 'text-slate-500';
    default:
      return 'text-slate-700';
  }
}

function formatLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'Abrir';
  }
}

export const BudgetView: React.FC<BudgetViewProps> = ({
  items,
  loading,
  currentUserName,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);

  // Filters: Nome, Prioridade, Valor (mín / máx)
  const [nameFilter, setNameFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [minValueFilter, setMinValueFilter] = useState('');
  const [maxValueFilter, setMaxValueFilter] = useState('');

  // Sorting
  const [sortField, setSortField] = useState<BudgetSortField>('priority');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const hasFilters = Boolean(
    nameFilter || priorityFilter || minValueFilter || maxValueFilter
  );

  const handleSort = (field: BudgetSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const nameQ = nameFilter.trim().toLowerCase();
    const minVal = minValueFilter.trim() ? parseCurrencyInput(minValueFilter) : NaN;
    const maxVal = maxValueFilter.trim() ? parseCurrencyInput(maxValueFilter) : NaN;

    const filtered = items.filter((item) => {
      if (nameQ && !item.name.toLowerCase().includes(nameQ)) return false;
      if (priorityFilter && item.priority !== priorityFilter) return false;
      if (Number.isFinite(minVal) && item.estimatedAmount < minVal) return false;
      if (Number.isFinite(maxVal) && item.estimatedAmount > maxVal) return false;
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case 'name':
          return a.name.localeCompare(b.name, 'pt-BR') * dir;
        case 'estimatedAmount':
          return (a.estimatedAmount - b.estimatedAmount) * dir;
        case 'priority':
          return (
            (BUDGET_PRIORITY_RANK[a.priority] - BUDGET_PRIORITY_RANK[b.priority]) * dir
          );
        case 'createdByName':
          return (a.createdByName || '').localeCompare(b.createdByName || '', 'pt-BR') * dir;
        default:
          return 0;
      }
    });
  }, [items, nameFilter, priorityFilter, minValueFilter, maxValueFilter, sortField, sortDir]);

  const totalEstimated = useMemo(
    () => filteredAndSorted.reduce((sum, item) => sum + item.estimatedAmount, 0),
    [filteredAndSorted]
  );

  const SortIcon: React.FC<{ field: BudgetSortField }> = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  const handleSave = async (input: BudgetItemInput, existingId?: string) => {
    if (existingId) {
      await onUpdate(existingId, input);
    } else {
      await onCreate(input);
    }
  };

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Orçamento</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono-num">
            <span>
              Total: <strong className="text-slate-900">{formatBRL(totalEstimated)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{filteredAndSorted.length} itens</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Item
        </button>
      </div>

      {/* Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="f-bdg-name" className="block text-[11px] font-medium text-slate-500">
              Nome
            </label>
            <input
              id="f-bdg-name"
              type="text"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder="Filtrar nome"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-bdg-priority" className="block text-[11px] font-medium text-slate-500">
              Prioridade
            </label>
            <select
              id="f-bdg-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todas</option>
              {BUDGET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-bdg-min" className="block text-[11px] font-medium text-slate-500">
              Valor mínimo (R$)
            </label>
            <input
              id="f-bdg-min"
              type="text"
              inputMode="decimal"
              value={minValueFilter}
              onChange={(e) => setMinValueFilter(e.target.value)}
              placeholder="0,00"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-bdg-max" className="block text-[11px] font-medium text-slate-500">
              Valor máximo (R$)
            </label>
            <input
              id="f-bdg-max"
              type="text"
              inputMode="decimal"
              value={maxValueFilter}
              onChange={(e) => setMaxValueFilter(e.target.value)}
              placeholder="0,00"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <button
            type="button"
            disabled={!hasFilters}
            onClick={() => {
              setNameFilter('');
              setPriorityFilter('');
              setMinValueFilter('');
              setMaxValueFilter('');
            }}
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar
          </button>
        </div>
      </section>

      {/* Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => handleSort('name')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap"
                  >
                    Nome <SortIcon field="name" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleSort('estimatedAmount')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap ml-auto"
                  >
                    Valor aproximado <SortIcon field="estimatedAmount" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort('priority')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap"
                  >
                    Prioridade <SortIcon field="priority" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Link</th>
                <th className="py-3 px-3">
                  <button
                    type="button"
                    onClick={() => handleSort('createdByName')}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap"
                  >
                    Usuário <SortIcon field="createdByName" />
                  </button>
                </th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={6} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-4 text-center text-sm text-slate-400">
                    Nenhum item encontrado.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((item) => {
                  const isSafeLink = /^https?:\/\//i.test(item.link || '');
                  return (
                    <tr key={item.id} className="bg-white hover:bg-slate-50/90 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 max-w-[240px] truncate">
                        {item.name}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-medium text-slate-900 whitespace-nowrap">
                        {formatBRL(item.estimatedAmount)}
                      </td>
                      <td className={`py-3 px-3 whitespace-nowrap ${getPriorityColor(item.priority)}`}>
                        {item.priority}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {isSafeLink ? (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 underline underline-offset-2"
                          >
                            <span className="max-w-[160px] truncate">
                              {formatLinkLabel(item.link)}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                        {item.createdByName || '—'}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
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
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/90 text-sm">
                <td className="py-3.5 px-4 font-bold text-slate-900">Total</td>
                <td className="py-3.5 px-3 text-right font-mono-num font-bold text-slate-900 whitespace-nowrap">
                  {formatBRL(totalEstimated)}
                </td>
                <td colSpan={4} className="py-3.5 px-3 text-right text-xs font-mono-num text-slate-500 pr-4">
                  {filteredAndSorted.length} {filteredAndSorted.length === 1 ? 'item' : 'itens'}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <BudgetItemFormModal
        open={modalOpen}
        item={editingItem}
        currentUserName={currentUserName}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSave}
        onDelete={onDelete}
      />
    </main>
  );
};
