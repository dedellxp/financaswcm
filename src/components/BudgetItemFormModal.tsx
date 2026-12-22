import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  AUTHORIZED_USERS,
  BUDGET_PRIORITIES,
  SCHEMA_LIMITS,
  type BudgetItem,
  type BudgetItemInput,
  type BudgetPriority,
} from '../types/finance';
import { parseCurrencyInput } from '../utils/dateAndFormat';
import { Modal } from './Modal';

interface BudgetItemFormModalProps {
  open: boolean;
  item?: BudgetItem | null;
  currentUserName: string;
  onClose: () => void;
  onSave: (input: BudgetItemInput, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export function normalizeSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString().slice(0, SCHEMA_LIMITS.LINK_MAX);
  } catch {
    return null;
  }
}

export const BudgetItemFormModal: React.FC<BudgetItemFormModalProps> = ({
  open,
  item,
  currentUserName,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [amountText, setAmountText] = useState('');
  const [priority, setPriority] = useState<BudgetPriority>('Média');
  const [link, setLink] = useState('');
  const [createdByName, setCreatedByName] = useState(currentUserName);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    if (item) {
      setName(item.name);
      setAmountText(item.estimatedAmount.toFixed(2).replace('.', ','));
      setPriority(item.priority);
      setLink(item.link || '');
      setCreatedByName(item.createdByName || currentUserName);
    } else {
      setName('');
      setAmountText('');
      setPriority('Média');
      setLink('');
      setCreatedByName(currentUserName);
    }
  }, [open, item, currentUserName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe o nome do item.');
      return;
    }

    const numericAmount = parseCurrencyInput(amountText);
    if (
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount > SCHEMA_LIMITS.AMOUNT_MAX
    ) {
      setError('Informe um valor aproximado válido em Reais.');
      return;
    }

    const normalizedLink = normalizeSafeHttpUrl(link);
    if (normalizedLink === null) {
      setError('Informe um link válido (ex: https://...).');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: trimmedName,
          estimatedAmount: numericAmount,
          priority,
          link: normalizedLink,
          createdByName,
        },
        item?.id
      );
      onClose();
    } catch {
      setError('Erro ao salvar item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!item || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(item.id);
      onClose();
    } catch {
      setError('Erro ao excluir item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={item ? 'Editar Item' : 'Novo Item'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="bdg-name" className="block text-xs font-medium text-slate-600">
            Nome
          </label>
          <input
            id="bdg-name"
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
            <label htmlFor="bdg-amount" className="block text-xs font-medium text-slate-600">
              Valor aproximado (R$)
            </label>
            <input
              id="bdg-amount"
              type="text"
              inputMode="decimal"
              placeholder="0,00"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bdg-priority" className="block text-xs font-medium text-slate-600">
              Prioridade
            </label>
            <select
              id="bdg-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as BudgetPriority)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            >
              {BUDGET_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bdg-link" className="block text-xs font-medium text-slate-600">
            Link
          </label>
          <input
            id="bdg-link"
            type="text"
            inputMode="url"
            maxLength={SCHEMA_LIMITS.LINK_MAX}
            placeholder="https://..."
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="bdg-user" className="block text-xs font-medium text-slate-600">
            Usuário
          </label>
          <select
            id="bdg-user"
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

        {error && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
            {error}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
          {item && onDelete ? (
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
