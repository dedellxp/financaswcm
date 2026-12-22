import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Pencil, Plus } from 'lucide-react';
import type { Balance, BalanceInput, Income } from '../types/finance';
import { formatBRL } from '../utils/dateAndFormat';
import { BalanceFormModal } from './BalanceFormModal';

type BalanceSortField = 'name' | 'bank' | 'application' | 'amount' | 'notes';

interface UnifiedBalanceRow {
  key: string;
  origin: 'manual' | 'income';
  name: string;
  bank: string;
  application: string;
  amount: number;
  notes: string;
  createdByName: string;
  rawBalance?: Balance;
}

interface BalancesViewProps {
  balances: Balance[];
  incomes: Income[];
  loading: boolean;
  currentUserName: string;
  onCreate: (input: BalanceInput) => Promise<void>;
  onUpdate: (id: string, input: BalanceInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const BalancesView: React.FC<BalancesViewProps> = ({
  balances,
  incomes,
  loading,
  currentUserName,
  onCreate,
  onUpdate,
  onDelete,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBalance, setEditingBalance] = useState<Balance | null>(null);
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState<'all' | 'manual' | 'income'>('all');
  const [sortField, setSortField] = useState<BalanceSortField>('amount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const unifiedRows = useMemo<UnifiedBalanceRow[]>(() => {
    const manualRows: UnifiedBalanceRow[] = balances.map((b) => ({
      key: `bal_${b.id}`,
      origin: 'manual',
      name: b.name,
      bank: b.bank,
      application: b.application,
      amount: b.amount,
      notes: b.notes || '',
      createdByName: b.createdByName || '—',
      rawBalance: b,
    }));

    // Sum incomes grouped by normalized Name
    const grouped = new Map<
      string,
      {
        displayName: string;
        amount: number;
        count: number;
        sources: Set<string>;
        users: Set<string>;
      }
    >();

    for (const inc of incomes) {
      const norm = inc.name.trim().toLowerCase();
      const existing = grouped.get(norm);
      if (existing) {
        existing.amount += inc.amount;
        existing.count += 1;
        existing.sources.add(inc.source);
        if (inc.createdByName) existing.users.add(inc.createdByName);
      } else {
        grouped.set(norm, {
          displayName: inc.name.trim(),
          amount: inc.amount,
          count: 1,
          sources: new Set([inc.source]),
          users: new Set(inc.createdByName ? [inc.createdByName] : []),
        });
      }
    }

    const incomeRows: UnifiedBalanceRow[] = Array.from(grouped.entries()).map(
      ([normKey, group]) => ({
        key: `inc_sum_${normKey}`,
        origin: 'income',
        name: group.displayName,
        bank: 'Entradas',
        application: `${Array.from(group.sources).join(' / ')} (${group.count})`,
        amount: group.amount,
        notes: `${group.count} lançamento${group.count > 1 ? 's' : ''} somado${group.count > 1 ? 's' : ''}`,
        createdByName: Array.from(group.users).join(', ') || '—',
      })
    );

    return [...manualRows, ...incomeRows];
  }, [balances, incomes]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = unifiedRows.filter((r) => {
      if (originFilter !== 'all' && r.origin !== originFilter) return false;
      if (
        q &&
        !(
          r.name.toLowerCase().includes(q) ||
          r.bank.toLowerCase().includes(q) ||
          r.application.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortField) {
        case 'name':
          return a.name.localeCompare(b.name, 'pt-BR') * dir;
        case 'bank':
          return a.bank.localeCompare(b.bank, 'pt-BR') * dir;
        case 'application':
          return a.application.localeCompare(b.application, 'pt-BR') * dir;
        case 'amount':
          return (a.amount - b.amount) * dir;
        case 'notes':
          return a.notes.localeCompare(b.notes, 'pt-BR') * dir;
        default:
          return 0;
      }
    });
  }, [unifiedRows, search, originFilter, sortField, sortDir]);

  const summary = useMemo(() => {
    const manualTotal = balances.reduce((s, b) => s + b.amount, 0);
    const incomesTotal = incomes.reduce((s, i) => s + i.amount, 0);
    return {
      manualTotal,
      incomesTotal,
      grandTotal: manualTotal + incomesTotal,
    };
  }, [balances, incomes]);

  const handleSort = (field: BalanceSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const SortIcon: React.FC<{ field: BalanceSortField }> = ({ field }) => {
    if (sortField !== field) return <ArrowUpDown className="w-3.5 h-3.5 text-slate-300" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-slate-900" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-slate-900" />
    );
  };

  const handleSave = async (input: BalanceInput, existingId?: string) => {
    if (existingId) {
      await onUpdate(existingId, input);
    } else {
      await onCreate(input);
    }
  };

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Saldos</h1>

        <button
          type="button"
          onClick={() => {
            setEditingBalance(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 active:scale-[0.99] transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Novo Saldo
        </button>
      </div>

      {/* Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Saldo Total</span>
          <p className="text-xl font-bold font-mono-num text-slate-900">
            {formatBRL(summary.grandTotal)}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Outras Fontes</span>
          <p className="text-xl font-bold font-mono-num text-slate-900">
            {formatBRL(summary.manualTotal)}
          </p>
        </div>
        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Entradas Acumuladas</span>
          <p className="text-xl font-bold font-mono-num text-emerald-700">
            {formatBRL(summary.incomesTotal)}
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/60 rounded-xl">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'manual', label: 'Outras Fontes' },
              { id: 'income', label: 'Entradas' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOriginFilter(tab.id)}
              className={`h-9 px-3.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                originFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nome, banco ou aplicação"
          className="w-full sm:w-72 h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
        />
      </section>

      {/* Unified Balances Table */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">
                  <button type="button" onClick={() => handleSort('name')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Nome <SortIcon field="name" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('bank')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Banco / Origem <SortIcon field="bank" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('application')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Aplicação <SortIcon field="application" />
                  </button>
                </th>
                <th className="py-3 px-3 text-right">
                  <button type="button" onClick={() => handleSort('amount')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap ml-auto">
                    Valor <SortIcon field="amount" />
                  </button>
                </th>
                <th className="py-3 px-3">
                  <button type="button" onClick={() => handleSort('notes')} className="inline-flex items-center gap-1.5 hover:text-slate-900 whitespace-nowrap">
                    Observação <SortIcon field="notes" />
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Usuário</th>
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
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-sm text-slate-400">
                    Nenhum saldo encontrado.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.key} className="bg-white hover:bg-slate-50/90 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 max-w-[200px] truncate">
                      {row.name}
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{row.bank}</td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">{row.application}</td>
                    <td
                      className={`py-3 px-3 text-right font-mono-num font-medium whitespace-nowrap ${
                        row.amount < 0
                          ? 'text-red-700'
                          : row.origin === 'income'
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {formatBRL(row.amount)}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 max-w-[220px] truncate" title={row.notes}>
                      {row.notes || '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                      {row.createdByName}
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap">
                      {row.rawBalance ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBalance(row.rawBalance || null);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Editar
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Automático</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <BalanceFormModal
        open={modalOpen}
        balance={editingBalance}
        currentUserName={currentUserName}
        onClose={() => {
          setModalOpen(false);
          setEditingBalance(null);
        }}
        onSave={handleSave}
        onDelete={onDelete}
      />
    </main>
  );
};
