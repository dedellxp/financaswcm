import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  AUTHORIZED_USERS,
  INCOME_SOURCES,
  INCOME_TYPES,
  SCHEMA_LIMITS,
  type Income,
  type IncomeInput,
  type IncomeSource,
  type IncomeType,
} from '../types/finance';
import { getTodayISO, parseCurrencyInput } from '../utils/dateAndFormat';
import { Modal } from './Modal';

interface IncomeFormModalProps {
  open: boolean;
  income?: Income | null;
  currentUserName: string;
  onClose: () => void;
  onSave: (input: IncomeInput, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const IncomeFormModal: React.FC<IncomeFormModalProps> = ({
  open,
  income,
  currentUserName,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<IncomeType>('Mensal');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [source, setSource] = useState<IncomeSource>('Vencimento');
  const [notes, setNotes] = useState('');
  const [createdByName, setCreatedByName] = useState(currentUserName);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    if (income) {
      setName(income.name);
      setType(income.type);
      setAmountText(income.amount.toFixed(2).replace('.', ','));
      setDate(income.date);
      setSource(income.source);
      setNotes(income.notes || '');
      setCreatedByName(income.createdByName || currentUserName);
    } else {
      setName('');
      setType('Mensal');
      setAmountText('');
      setDate(getTodayISO());
      setSource('Vencimento');
      setNotes('');
      setCreatedByName(currentUserName);
    }
  }, [open, income, currentUserName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe o nome da entrada.');
      return;
    }

    const numericAmount = parseCurrencyInput(amountText);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > SCHEMA_LIMITS.AMOUNT_MAX) {
      setError('Informe um valor válido em Reais.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Informe a data da entrada.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: trimmedName,
          type,
          amount: numericAmount,
          date,
          source,
          notes: notes.trim(),
          createdByName,
        },
        income?.id
      );
      onClose();
    } catch {
      setError('Erro ao salvar entrada.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!income || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(income.id);
      onClose();
    } catch {
      setError('Erro ao excluir entrada.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={income ? 'Editar Entrada' : 'Nova Entrada'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="inc-name" className="block text-xs font-medium text-slate-600">
            Nome
          </label>
          <input
            id="inc-name"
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
            <label htmlFor="inc-type" className="block text-xs font-medium text-slate-600">
              Tipo
            </label>
            <select
              id="inc-type"
              value={type}
              onChange={(e) => setType(e.target.value as IncomeType)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {INCOME_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inc-amount" className="block text-xs font-medium text-slate-600">
              Valor (R$)
            </label>
            <input
              id="inc-amount"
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="inc-date" className="block text-xs font-medium text-slate-600">
              Data
            </label>
            <input
              id="inc-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="inc-source" className="block text-xs font-medium text-slate-600">
              Proveniência
            </label>
            <select
              id="inc-source"
              value={source}
              onChange={(e) => setSource(e.target.value as IncomeSource)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {INCOME_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="inc-user" className="block text-xs font-medium text-slate-600">
            Cadastrado por
          </label>
          <select
            id="inc-user"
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

        <div className="space-y-1.5">
          <label htmlFor="inc-notes" className="block text-xs font-medium text-slate-600">
            Observação
          </label>
          <textarea
            id="inc-notes"
            maxLength={SCHEMA_LIMITS.NOTES_MAX}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full min-h-[72px] px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 resize-y focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          {income && onDelete ? (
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
