import type { Timestamp } from 'firebase/firestore';

export const HOUSEHOLD_ID = 'wcm' as const;

export type ExpenseType = 'Única' | 'Mensal' | 'Trimestral' | 'Semestral' | 'Anual';
export const EXPENSE_TYPES: ExpenseType[] = ['Única', 'Mensal', 'Trimestral', 'Semestral', 'Anual'];

export const DEFAULT_CATEGORIES = [
  'Alimentação',
  'Casa',
  'Contas',
  'Vestuário',
  'Materiais',
  'Outros',
] as const;

export type IncomeType = 'Mensal' | 'Única';
export const INCOME_TYPES: IncomeType[] = ['Mensal', 'Única'];

export type IncomeSource = 'Vencimento' | 'Extra' | 'Outro';
export const INCOME_SOURCES: IncomeSource[] = ['Vencimento', 'Extra', 'Outro'];

export type BudgetPriority = 'Altíssima' | 'Alta' | 'Média' | 'Extra' | 'Baixo';
export const BUDGET_PRIORITIES: BudgetPriority[] = [
  'Altíssima',
  'Alta',
  'Média',
  'Extra',
  'Baixo',
];

export const BUDGET_PRIORITY_RANK: Record<BudgetPriority, number> = {
  Altíssima: 1,
  Alta: 2,
  Média: 3,
  Extra: 4,
  Baixo: 5,
};

export type AppSection =
  | 'dashboard'
  | 'cadastros'
  | 'despesas'
  | 'entradas'
  | 'saldos'
  | 'estatisticas'
  | 'calendario'
  | 'orcamento';

export interface AuthorizedUser {
  username: string;
  email: string;
}

export const AUTHORIZED_USERS: AuthorizedUser[] = [
  { username: 'Wendel', email: 'wendel_hai@hotmail.com' },
  { username: 'Nathalia', email: 'nathalialfgomes@hotmail.com' },
];

export const ADMIN_EMAILS = [
  'wendel_hai@hotmail.com',
  'nathalialfgomes@hotmail.com',
  'wendelcoelho10@gmail.com',
];

export function resolveDisplayNameByEmail(email?: string | null): string {
  const normalized = (email || '').trim().toLowerCase();
  if (normalized === 'wendel_hai@hotmail.com' || normalized === 'wendelcoelho10@gmail.com') {
    return 'Wendel';
  }
  if (normalized === 'nathalialfgomes@hotmail.com') {
    return 'Nathalia';
  }
  return normalized.split('@')[0] || 'Usuário';
}

export function resolveEmailFromUsername(input: string): string {
  const cleaned = input.trim().toLowerCase();
  const matched = AUTHORIZED_USERS.find(
    (u) => u.username.toLowerCase() === cleaned || u.email.toLowerCase() === cleaned
  );
  if (matched) return matched.email;
  return cleaned;
}

// Validation limits synced verbatim with firebase-blueprint.json
export const SCHEMA_LIMITS = {
  NAME_MAX: 120,
  CATEGORY_MAX: 60,
  BANK_MAX: 80,
  APPLICATION_MAX: 80,
  NOTES_MAX: 1000,
  LINK_MAX: 500,
  USER_NAME_MAX: 60,
  AMOUNT_MAX: 100000000,
} as const;

export interface Expense {
  id: string;
  householdId: string;
  name: string;
  type: ExpenseType;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  dueDay: number; // 1-31
  dueMonth: number; // 1-12
  category: string;
  notes: string;
  paid: boolean;
  paidAt: string; // YYYY-MM-DD or ''
  nextGeneratedId: string; // doc ID or ''
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Income {
  id: string;
  householdId: string;
  name: string;
  type: IncomeType;
  amount: number;
  date: string; // YYYY-MM-DD
  source: IncomeSource;
  notes: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Balance {
  id: string;
  householdId: string;
  name: string;
  bank: string;
  amount: number;
  application: string;
  notes: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomCategory {
  id: string;
  householdId: string;
  name: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ExpenseInput {
  name: string;
  type: ExpenseType;
  amount: number;
  dueDate: string;
  dueDay: number;
  dueMonth: number;
  category: string;
  notes: string;
  paid?: boolean;
  paidAt?: string;
  createdByName?: string;
}

export interface IncomeInput {
  name: string;
  type: IncomeType;
  amount: number;
  date: string;
  source: IncomeSource;
  notes: string;
  createdByName?: string;
}

export interface BalanceInput {
  name: string;
  bank: string;
  amount: number;
  application: string;
  notes: string;
  createdByName?: string;
}

export interface BudgetItem {
  id: string;
  householdId: string;
  name: string;
  estimatedAmount: number;
  priority: BudgetPriority;
  link: string;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BudgetItemInput {
  name: string;
  estimatedAmount: number;
  priority: BudgetPriority;
  link: string;
  createdByName?: string;
}
