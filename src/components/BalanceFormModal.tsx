import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import {
  AUTHORIZED_USERS,
  SCHEMA_LIMITS,
  type Balance,
  type BalanceInput,
} from '../types/finance';
import { parseCurrencyInput } from '../utils/dateAndFormat';
import { Modal } from './Modal';

interface BalanceFormModalProps {
  open: boolean;
  balance?: Balance | null;
  currentUserName: string;
  onClose: () => void;
  onSave: (input: BalanceInput, existingId?: string) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const BalanceFormModal: React.FC<BalanceFormModalProps> = ({
  open,
  balance,
  currentUserName,
  onClose,
  onSave,
  onDelete,
}) => {
  const [name, setName] = useState('');
  const [bank, setBank] = useState('');
  const [amountText, setAmountText] = useState('');
  const [application, setApplication] = useState('');
  const [notes, setNotes] = useState('');
  const [createdByName, setCreatedByName] = useState(currentUserName);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setConfirmDelete(false);
    if (balance) {
      setName(balance.name);
      setBank(balance.bank);
      setAmountText(balance.amount.toFixed(2).replace('.', ','));
      setApplication(balance.application);
      setNotes(balance.notes || '');
      setCreatedByName(balance.createdByName || currentUserName);
    } else {
      setName('');
      setBank('');
      setAmountText('');
      setApplication('');
      setNotes('');
      setCreatedByName(currentUserName);
    }
  }, [open, balance, currentUserName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const trimmedBank = bank.trim();
    const trimmedApp = application.trim();

    if (!trimmedName || !trimmedBank || !trimmedApp) {
      setError('Preencha nome, banco e aplicação.');
      return;
    }

    const numericAmount = parseCurrencyInput(amountText);
    if (
      !Number.isFinite(numericAmount) ||
      Math.abs(numericAmount) > SCHEMA_LIMITS.AMOUNT_MAX
    ) {
      setError('Informe um valor válido em Reais.');
      return;
    }

    setSaving(true);
    try {
      await onSave(
        {
          name: trimmedName,
          bank: trimmedBank,
          amount: numericAmount,
          application: trimmedApp,
          notes: notes.trim(),
          createdByName,
        },
        balance?.id
      );
      onClose();
    } catch {
      setError('Erro ao salvar saldo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!balance || !onDelete) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setSaving(true);
    try {
      await onDelete(balance.id);
      onClose();
    } catch {
      setError('Erro ao excluir saldo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title={balance ? 'Editar Saldo' : 'Novo Saldo'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="bal-name" className="block text-xs font-medium text-slate-600">
            Nome
          </label>
          <input
            id="bal-name"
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
            <label htmlFor="bal-bank" className="block text-xs font-medium text-slate-600">
              Banco
            </label>
            <input
              id="bal-bank"
              type="text"
              maxLength={SCHEMA_LIMITS.BANK_MAX}
              value={bank}
              onChange={(e) => setBank(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bal-amount" className="block text-xs font-medium text-slate-600">
              Valor (R$)
            </label>
            <input
              id="bal-amount"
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
            <label htmlFor="bal-app" className="block text-xs font-medium text-slate-600">
              Aplicação
            </label>
            <input
              id="bal-app"
              type="text"
              maxLength={SCHEMA_LIMITS.APPLICATION_MAX}
              value={application}
              onChange={(e) => setApplication(e.target.value)}
              required
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-400"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bal-user" className="block text-xs font-medium text-slate-600">
              Usuário
            </label>
            <select
              id="bal-user"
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
          <label htmlFor="bal-notes" className="block text-xs font-medium text-slate-600">
            Observação
          </label>
          <textarea
            id="bal-notes"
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
          {balance && onDelete ? (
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
