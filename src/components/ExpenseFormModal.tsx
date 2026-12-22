import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  AUTHORIZED_USERS,
  EXPENSE_TYPES,
  SCHEMA_LIMITS,
  type Expense,
  type ExpenseInput,
  type ExpenseType,
} from '../types/finance';
import {
  MONTHS_PT,
  buildClampedISODate,
  getTodayISO,
  parseCurrencyInput,
  parseISODate,
} from '../utils/dateAndFormat';
import { Modal } from './Modal';

interface ExpenseFormModalProps {
  open: boolean;
  expense?: Expense | null;
  categories: string[];
  currentUserName: string;
  onClose: () => void;
  onSave: (input: ExpenseInput, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  open,
  expense,
  categories,
  currentUserName,
  onClose,
  onSave,
  onDelete,
}) => {
  const today = parseISODate(getTodayISO());

  const [name, setName] = useState('');
  const [type, setType] = useState<ExpenseType>('Mensal');
  const [amountText, setAmountText] = useState('');
  const [dueDay, setDueDay] = useState<number>(today.day);
  const [dueMonth, setDueMonth] = useState<number>(today.month);
  const [dueYear, setDueYear] = useState<number>(today.year);
  const [fullDueDate, setFullDueDate] = useState<string>(getTodayISO());
  const [category, setCategory] = useState<string>(categories[0] || 'Outros');
  const [notes, setNotes] = useState('');
  const [createdByName, setCreatedByName] = useState(currentUserName);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);

    if (expense) {
      const parsed = parseISODate(expense.dueDate);
      setName(expense.name);
      setType(expense.type);
      setAmountText(expense.amount.toFixed(2).replace('.', ','));
      setDueDay(expense.dueDay || parsed.day);
      setDueMonth(expense.dueMonth || parsed.month);
      setDueYear(parsed.year);
      setFullDueDate(expense.dueDate);
      setCategory(expense.category);
      setNotes(expense.notes || '');
      setCreatedByName(expense.createdByName || currentUserName);
    } else {
      const nowParts = parseISODate(getTodayISO());
      setName('');
      setType('Mensal');
      setAmountText('');
      setDueDay(nowParts.day);
      setDueMonth(nowParts.month);
      setDueYear(nowParts.year);
      setFullDueDate(getTodayISO());
      setCategory(categories[0] || 'Alimentação');
      setNotes('');
      setCreatedByName(currentUserName);
    }
  }, [open, expense, categories, currentUserName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe o nome da despesa.');
      return;
    }

    const numericAmount = parseCurrencyInput(amountText);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > SCHEMA_LIMITS.AMOUNT_MAX) {
      setError('Informe um valor válido em Reais.');
      return;
    }

    let computedDueDate = fullDueDate;
    let computedDueDay = dueDay;
    let computedDueMonth = dueMonth;

    if (type === 'Única') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fullDueDate)) {
        setError('Informe a data de vencimento completa.');
        return;
      }
      const parsed = parseISODate(fullDueDate);
      computedDueDate = fullDueDate;
      computedDueDay = parsed.day;
      computedDueMonth = parsed.month;
    } else if (type === 'Mensal') {
      const safeDay = Math.min(31, Math.max(1, Math.trunc(dueDay)));
      computedDueDay = safeDay;
      computedDueMonth = expense ? dueMonth : today.month;
      const targetYear = expense ? dueYear : today.year;
      computedDueDate = buildClampedISODate(targetYear, computedDueMonth, safeDay);
    } else {
      // Anual, Trimestral, Semestral
      const safeDay = Math.min(31, Math.max(1, Math.trunc(dueDay)));
      const safeMonth = Math.min(12, Math.max(1, Math.trunc(dueMonth)));
      computedDueDay = safeDay;
      computedDueMonth = safeMonth;
      const targetYear = expense ? dueYear : today.year;
      computedDueDate = buildClampedISODate(targetYear, safeMonth, safeDay);
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: trimmedName,
          type,
          amount: numericAmount,
          dueDate: computedDueDate,
          dueDay: computedDueDay,
          dueMonth: computedDueMonth,
          category,
          notes: notes.trim(),
          createdByName,
        },
        expense?.id
      );
      onClose();
    } catch {
      setError('Erro ao salvar despesa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!expense || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(expense.id);
      onClose();
    } catch {
      setError('Erro ao excluir despesa.');
    } finally {
      setSaving(false);
    }
  };

  const categoryList = Array.from(new Set([...categories, ...(expense?.category ? [expense.category] : [])]));

  return (
    <Modal
      open={open}
      title={expense ? 'Editar Despesa' : 'Nova Despesa'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="exp-name" className="block text-xs font-medium text-slate-600">
            Nome
          </label>
          <input
            id="exp-name"
            type="text"
            maxLength={SCHEMA_LIMITS.NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="exp-type" className="block text-xs font-medium text-slate-600">
              Tipo
            </label>
            <select
              id="exp-type"
              value={type}
              onChange={(e) => setType(e.target.value as ExpenseType)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {EXPENSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-amount" className="block text-xs font-medium text-slate-600">
              Valor (R$)
            </label>
            <input
              id="exp-amount"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>
        </div>

        {/* Dynamic Due Date fields based on Expense Type */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-600">Vencimento</span>

          {type === 'Mensal' && (
            <div className={`grid gap-3 ${expense ? 'grid-cols-3' : 'grid-cols-1'}`}>
              <div>
                <label htmlFor="exp-day" className="block text-[11px] text-slate-500 mb-1">
                  Dia
                </label>
                <input
                  id="exp-day"
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(Number(e.target.value))}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                />
              </div>
              {expense && (
                <>
                  <div>
                    <label htmlFor="exp-month-edit" className="block text-[11px] text-slate-500 mb-1">
                      Mês
                    </label>
                    <select
                      id="exp-month-edit"
                      value={dueMonth}
                      onChange={(e) => setDueMonth(Number(e.target.value))}
                      className="w-full h-11 px-2.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                    >
                      {MONTHS_PT.map((m, idx) => (
                        <option key={m} value={idx + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="exp-year-edit" className="block text-[11px] text-slate-500 mb-1">
                      Ano
                    </label>
                    <input
                      id="exp-year-edit"
                      type="number"
                      min={2020}
                      max={2100}
                      value={dueYear}
                      onChange={(e) => setDueYear(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {(type === 'Anual' || type === 'Trimestral' || type === 'Semestral') && (
            <div className={`grid gap-3 ${expense ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <div>
                <label htmlFor="exp-rec-day" className="block text-[11px] text-slate-500 mb-1">
                  Dia
                </label>
                <input
                  id="exp-rec-day"
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(Number(e.target.value))}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                />
              </div>
              <div>
                <label htmlFor="exp-rec-month" className="block text-[11px] text-slate-500 mb-1">
                  Mês
                </label>
                <select
                  id="exp-rec-month"
                  value={dueMonth}
                  onChange={(e) => setDueMonth(Number(e.target.value))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                >
                  {MONTHS_PT.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {expense && (
                <div>
                  <label htmlFor="exp-rec-year" className="block text-[11px] text-slate-500 mb-1">
                    Ano
                  </label>
                  <input
                    id="exp-rec-year"
                    type="number"
                    min={2020}
                    max={2100}
                    value={dueYear}
                    onChange={(e) => setDueYear(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
                  />
                </div>
              )}
            </div>
          )}

          {type === 'Única' && (
            <input
              id="exp-full-date"
              type="date"
              value={fullDueDate}
              onChange={(e) => setFullDueDate(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="exp-category" className="block text-xs font-medium text-slate-600">
              Categoria
            </label>
            <select
              id="exp-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {categoryList.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="exp-user" className="block text-xs font-medium text-slate-600">
              Usuário
            </label>
            <select
              id="exp-user"
              value={createdByName}
              onChange={(e) => setCreatedByName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {AUTHORIZED_USERS.map((u) => (
                <option key={u.username} value={u.username}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="exp-notes" className="block text-xs font-medium text-slate-600">
            Observação
          </label>
          <textarea
            id="exp-notes"
            maxLength={SCHEMA_LIMITS.NOTES_MAX}
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full min-h-[84px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 resize-y focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          {expense && onDelete ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className={`inline-flex items-center gap-1.5 h-11 px-3.5 rounded-xl text-xs font-medium transition-colors ${
                confirmDelete
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'text-red-600 hover:bg-red-50'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              {confirmDelete ? 'Confirmar exclusão' : 'Excluir'}
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
