import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Copy,
  Pencil,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  AUTHORIZED_USERS,
  INCOME_SOURCES,
  INCOME_TYPES,
  type Income,
  type IncomeInput,
} from '../types/finance';
import { formatBRL, formatDateBR } from '../utils/dateAndFormat';
import { IncomeFormModal } from './IncomeFormModal';

type IncomeSortField =
  | 'name'
  | 'type'
  | 'amount'
  | 'date'
  | 'source'
  | 'createdByName';

interface IncomesViewProps {
  incomes: Income[];
  loading: boolean;
  currentUserName: string;
  onCreate: (input: IncomeInput) => Promise<void>;
  onUpdate: (id: string, input: IncomeInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onDuplicate: (income: Income) => Promise<void>;
}

export const IncomesView: React.FC<IncomesViewProps> = ({
  incomes,
  loading,
  currentUserName,
  onCreate,
  onUpdate,
  onDelete,
  onDuplicate,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<Income | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');

  // Sorting
  const [sortField, setSortField] = useState<IncomeSortField>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const hasFilters = Boolean(
    dateFrom || dateTo || nameFilter || typeFilter || sourceFilter || userFilter
  );

  const handleSort = (field: IncomeSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const filteredAndSorted = useMemo(() => {
    const nameQ = nameFilter.trim().toLowerCase();
    const filtered = incomes.filter((inc) => {
      if (dateFrom && inc.date < dateFrom) return false;
      if (dateTo && inc.date > dateTo) return false;
      if (nameQ && !inc.name.toLowerCase().includes(nameQ)) return false;
      if (typeFilter && inc.type !== typeFilter) return false;
      if (sourceFilter && inc.source !== sourceFilter) return false;
      if (userFilter && inc.createdByName !== userFilter) return false;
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
        case 'date':
          return a.date.localeCompare(b.date) * dir;
        case 'source':
          return a.source.localeCompare(b.source, 'pt-BR') * dir;
        case 'createdByName':
          return (a.createdByName || '').localeCompare(b.createdByName || '', 'pt-BR') * dir;
        default:
          return 0;
      }
    });
  }, [incomes, dateFrom, dateTo, nameFilter, typeFilter, sourceFilter, userFilter, sortField, sortDir]);

  const totalAmount = useMemo(
    () => filteredAndSorted.reduce((sum, item) => sum + item.amount, 0),
    [filteredAndSorted]
  );

  const SortIcon: React.FC<{ field: IncomeSortField }> = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  const handleSave = async (input: IncomeInput, existingId?: string) => {
    if (existingId) {
      await onUpdate(existingId, input);
    } else {
      await onCreate(input);
    }
  };

  const handleDuplicate = async (income: Income) => {
    setDuplicatingId(income.id);
    try {
      await onDuplicate(income);
    } finally {
      setDuplicatingId(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Entradas</h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono-num">
            <span>
              Total: <strong className="text-emerald-700">{formatBRL(totalAmount)}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>{filteredAndSorted.length} registros</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingIncome(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Entrada
        </button>
      </div>

      {/* Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="f-inc-from" className="block text-[11px] font-medium text-slate-500">
              Data de
            </label>
            <input
              id="f-inc-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-inc-to" className="block text-[11px] font-medium text-slate-500">
              Data até
            </label>
            <input
              id="f-inc-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-inc-name" className="block text-[11px] font-medium text-slate-500">
              Nome
            </label>
            <input
              id="f-inc-name"
              type="text"
              value={nameFilter}
              onChange={(e) => setNameFilter(e.target.value)}
              placeholder="Filtrar nome"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="f-inc-type" className="block text-[11px] font-medium text-slate-500">
              Tipo
            </label>
            <select
              id="f-inc-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todos</option>
              {INCOME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-inc-source" className="block text-[11px] font-medium text-slate-500">
              Proveniência
            </label>
            <select
              id="f-inc-source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todas</option>
              {INCOME_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="f-inc-user" className="block text-[11px] font-medium text-slate-500">
              Usuário
            </label>
            <select
              id="f-inc-user"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todos</option>
              {AUTHORIZED_USERS.map((u) => (
                <option key={u.username} value={u.username}>
                  {u.username}
                </option>
              ))}
            </select>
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
                setSourceFilter('');
                setUserFilter('');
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
          <table className="w-full text-left border-collapse min-w-[780px]">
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
                  <button type="button" onClick={() => handleSort('date')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Data <SortIcon field="date" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('source')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Proveniência <SortIcon field="source" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('createdByName')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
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
                    <td colSpan={7} className="py-4 px-4">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : filteredAndSorted.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-sm text-slate-400">
                    Nenhuma entrada encontrada.
                  </td>
                </tr>
              ) : (
                filteredAndSorted.map((inc) => (
                  <tr key={inc.id} className="bg-white hover:bg-slate-50/90 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 max-w-[220px] truncate">
                      {inc.name}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{inc.type}</td>
                    <td className="py-3 px-3 text-right font-mono-num font-medium text-emerald-700 whitespace-nowrap">
                      {formatBRL(inc.amount)}
                    </td>
                    <td className="py-3 px-3 font-mono-num text-slate-700 whitespace-nowrap">
                      {formatDateBR(inc.date)}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{inc.source}</td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      {inc.createdByName || '—'}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {inc.type === 'Mensal' && (
                          <button
                            type="button"
                            disabled={duplicatingId === inc.id}
                            onClick={() => void handleDuplicate(inc)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-50"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Duplicar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIncome(inc);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <IncomeFormModal
        open={modalOpen}
        income={editingIncome}
        currentUserName={currentUserName}
        onClose={() => {
          setModalOpen(false);
          setEditingIncome(null);
        }}
        onSave={handleSave}
        onDelete={onDelete}
      />
    </main>
  );
};
