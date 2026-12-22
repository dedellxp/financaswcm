import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus, ShoppingBag, Trash2, Wallet } from 'lucide-react';
import {
  AUTHORIZED_USERS,
  DEFAULT_CATEGORIES,
  SCHEMA_LIMITS,
  type BalanceInput,
  type BudgetItemInput,
  type CustomCategory,
  type ExpenseInput,
  type IncomeInput,
} from '../types/finance';
import { BalanceFormModal } from './BalanceFormModal';
import { BudgetItemFormModal } from './BudgetItemFormModal';
import { ExpenseFormModal } from './ExpenseFormModal';
import { IncomeFormModal } from './IncomeFormModal';

interface RegistrationsViewProps {
  categories: string[];
  customCategories: CustomCategory[];
  currentUserName: string;
  onCreateExpense: (input: ExpenseInput) => Promise<void>;
  onCreateIncome: (input: IncomeInput) => Promise<void>;
  onCreateBalance: (input: BalanceInput) => Promise<void>;
  onCreateBudgetItem: (input: BudgetItemInput) => Promise<void>;
  onCreateCategory: (name: string) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}

export const RegistrationsView: React.FC<RegistrationsViewProps> = ({
  categories,
  customCategories,
  currentUserName,
  onCreateExpense,
  onCreateIncome,
  onCreateBalance,
  onCreateBudgetItem,
  onCreateCategory,
  onDeleteCategory,
}) => {
  const [openModal, setOpenModal] = useState<'expense' | 'income' | 'balance' | 'budget' | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState('');

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setCatError('');
    const trimmed = newCategory.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      setCatError('Categoria já existe.');
      return;
    }
    setSavingCat(true);
    try {
      await onCreateCategory(trimmed);
      setNewCategory('');
    } catch {
      setCatError('Erro ao salvar categoria.');
    } finally {
      setSavingCat(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
      <h1 className="text-xl font-bold tracking-tight text-slate-900">Cadastros</h1>

      {/* Quick Registration Actions */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setOpenModal('expense')}
          className="flex items-center justify-between h-20 px-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-900 text-slate-900 transition-colors"
        >
          <span className="text-sm font-semibold">Nova Despesa</span>
          <ArrowUpRight className="w-5 h-5 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => setOpenModal('income')}
          className="flex items-center justify-between h-20 px-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-900 text-slate-900 transition-colors"
        >
          <span className="text-sm font-semibold">Nova Entrada</span>
          <ArrowDownLeft className="w-5 h-5 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => setOpenModal('balance')}
          className="flex items-center justify-between h-20 px-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-900 text-slate-900 transition-colors"
        >
          <span className="text-sm font-semibold">Novo Saldo</span>
          <Wallet className="w-5 h-5 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => setOpenModal('budget')}
          className="flex items-center justify-between h-20 px-5 rounded-2xl bg-white border border-slate-200 hover:border-slate-900 text-slate-900 transition-colors"
        >
          <span className="text-sm font-semibold">Novo Orçamento</span>
          <ShoppingBag className="w-5 h-5 text-slate-500" />
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Categories Management */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Categorias de Despesas</h2>

          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              maxLength={SCHEMA_LIMITS.CATEGORY_MAX}
              value={newCategory}
              onChange={(e) => {
                setNewCategory(e.target.value);
                setCatError('');
              }}
              placeholder="Nova categoria"
              className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
            />
            <button
              type="submit"
              disabled={savingCat || !newCategory.trim()}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </form>

          {catError && <p className="text-xs text-red-600">{catError}</p>}

          <ul className="divide-y divide-slate-100">
            {DEFAULT_CATEGORIES.map((cat) => (
              <li key={cat} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-800">{cat}</span>
                <span className="text-xs text-slate-400">Padrão</span>
              </li>
            ))}
            {customCategories.map((cat) => (
              <li key={cat.id} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-900 font-medium">{cat.name}</span>
                <button
                  type="button"
                  onClick={() => void onDeleteCategory(cat.id)}
                  className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  aria-label={`Excluir ${cat.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Authorized Users */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Usuários</h2>
          <ul className="divide-y divide-slate-100">
            {AUTHORIZED_USERS.map((u) => (
              <li key={u.email} className="py-3 flex items-center justify-between gap-4 text-sm">
                <span className="font-medium text-slate-900">{u.username}</span>
                <span className="text-xs font-mono-num text-slate-500 truncate">{u.email}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ExpenseFormModal
        open={openModal === 'expense'}
        categories={categories}
        currentUserName={currentUserName}
        onClose={() => setOpenModal(null)}
        onSave={async (input) => {
          await onCreateExpense(input);
        }}
      />

      <IncomeFormModal
        open={openModal === 'income'}
        currentUserName={currentUserName}
        onClose={() => setOpenModal(null)}
        onSave={async (input) => {
          await onCreateIncome(input);
        }}
      />

      <BalanceFormModal
        open={openModal === 'balance'}
        currentUserName={currentUserName}
        onClose={() => setOpenModal(null)}
        onSave={async (input) => {
          await onCreateBalance(input);
        }}
      />

      <BudgetItemFormModal
        open={openModal === 'budget'}
        currentUserName={currentUserName}
        onClose={() => setOpenModal(null)}
        onSave={async (input) => {
          await onCreateBudgetItem(input);
        }}
      />
    </main>
  );
};
