import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  HOUSEHOLD_ID,
  SCHEMA_LIMITS,
  type Balance,
  type BalanceInput,
  type BudgetItem,
  type BudgetItemInput,
  type CustomCategory,
  type Expense,
  type ExpenseInput,
  type Income,
  type IncomeInput,
} from '../types/finance';
import {
  addMonthsPreservingDay,
  getRecurrenceMonths,
  getTodayISO,
} from '../utils/dateAndFormat';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

function clampText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function generateValidDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, 64);
}

// Live subscriptions (auth-gated, household-scoped, bounded with limit)
export function subscribeExpenses(
  onData: (items: Expense[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'expenses';
  const q = query(
    collection(db, path),
    where('householdId', '==', HOUSEHOLD_ID),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Expense[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Expense, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeIncomes(
  onData: (items: Income[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'incomes';
  const q = query(
    collection(db, path),
    where('householdId', '==', HOUSEHOLD_ID),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Income[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Income, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeBalances(
  onData: (items: Balance[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'balances';
  const q = query(
    collection(db, path),
    where('householdId', '==', HOUSEHOLD_ID),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: Balance[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Balance, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeCategories(
  onData: (items: CustomCategory[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'categories';
  const q = query(
    collection(db, path),
    where('householdId', '==', HOUSEHOLD_ID),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CustomCategory[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<CustomCategory, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

// Expense Mutations
export async function createExpense(
  input: ExpenseInput,
  uid: string,
  userName: string
): Promise<string> {
  const id = generateValidDocId('exp');
  const path = `expenses/${id}`;
  try {
    await setDoc(doc(db, 'expenses', id), {
      householdId: HOUSEHOLD_ID,
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      type: input.type,
      amount: Number(input.amount.toFixed(2)),
      dueDate: input.dueDate,
      dueDay: Math.min(31, Math.max(1, Math.trunc(input.dueDay))),
      dueMonth: Math.min(12, Math.max(1, Math.trunc(input.dueMonth))),
      category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX),
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      paid: Boolean(input.paid ?? false),
      paidAt: input.paid ? input.paidAt || getTodayISO() : '',
      nextGeneratedId: '',
      createdByUid: uid,
      createdByName: clampText(input.createdByName || userName, SCHEMA_LIMITS.USER_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateExpense(
  id: string,
  input: ExpenseInput
): Promise<void> {
  const path = `expenses/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      type: input.type,
      amount: Number(input.amount.toFixed(2)),
      dueDate: input.dueDate,
      dueDay: Math.min(31, Math.max(1, Math.trunc(input.dueDay))),
      dueMonth: Math.min(12, Math.max(1, Math.trunc(input.dueMonth))),
      category: clampText(input.category, SCHEMA_LIMITS.CATEGORY_MAX),
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    };
    if (typeof input.paid === 'boolean') {
      payload.paid = input.paid;
      payload.paidAt = input.paid ? input.paidAt || getTodayISO() : '';
    }
    if (input.createdByName) {
      payload.createdByName = clampText(input.createdByName, SCHEMA_LIMITS.USER_NAME_MAX);
    }
    await updateDoc(doc(db, 'expenses', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Toggles paid status of an expense.
 * When marking a recurring expense (Mensal, Trimestral, Semestral, Anual) as paid
 * for the first time (no nextGeneratedId yet), atomically generates the next occurrence.
 */
export async function toggleExpensePaid(
  expense: Expense,
  nextPaidState: boolean,
  uid: string,
  userName: string
): Promise<void> {
  const path = `expenses/${expense.id}`;
  try {
    const monthsStep = getRecurrenceMonths(expense.type);
    const shouldGenerateNext =
      nextPaidState && monthsStep > 0 && !expense.nextGeneratedId;

    if (shouldGenerateNext) {
      const batch = writeBatch(db);
      const nextId = generateValidDocId('exp');
      const { nextDate, nextDay, nextMonth } = addMonthsPreservingDay(
        expense.dueDate,
        monthsStep,
        expense.dueDay
      );

      batch.update(doc(db, 'expenses', expense.id), {
        paid: true,
        paidAt: getTodayISO(),
        nextGeneratedId: nextId,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'expenses', nextId), {
        householdId: HOUSEHOLD_ID,
        name: clampText(expense.name, SCHEMA_LIMITS.NAME_MAX),
        type: expense.type,
        amount: Number(expense.amount.toFixed(2)),
        dueDate: nextDate,
        dueDay: nextDay,
        dueMonth: nextMonth,
        category: clampText(expense.category, SCHEMA_LIMITS.CATEGORY_MAX),
        notes: clampText(expense.notes || '', SCHEMA_LIMITS.NOTES_MAX),
        paid: false,
        paidAt: '',
        nextGeneratedId: '',
        createdByUid: uid,
        createdByName: clampText(expense.createdByName || userName, SCHEMA_LIMITS.USER_NAME_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
    } else {
      await updateDoc(doc(db, 'expenses', expense.id), {
        paid: nextPaidState,
        paidAt: nextPaidState ? getTodayISO() : '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Income Mutations
export async function createIncome(
  input: IncomeInput,
  uid: string,
  userName: string
): Promise<string> {
  const id = generateValidDocId('inc');
  const path = `incomes/${id}`;
  try {
    await setDoc(doc(db, 'incomes', id), {
      householdId: HOUSEHOLD_ID,
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      type: input.type,
      amount: Number(input.amount.toFixed(2)),
      date: input.date,
      source: input.source,
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      createdByUid: uid,
      createdByName: clampText(input.createdByName || userName, SCHEMA_LIMITS.USER_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateIncome(id: string, input: IncomeInput): Promise<void> {
  const path = `incomes/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      type: input.type,
      amount: Number(input.amount.toFixed(2)),
      date: input.date,
      source: input.source,
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    };
    if (input.createdByName) {
      payload.createdByName = clampText(input.createdByName, SCHEMA_LIMITS.USER_NAME_MAX);
    }
    await updateDoc(doc(db, 'incomes', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function duplicateMonthlyIncome(
  income: Income,
  uid: string,
  userName: string
): Promise<string> {
  const { nextDate } = addMonthsPreservingDay(income.date, 1);
  return createIncome(
    {
      name: income.name,
      type: income.type,
      amount: income.amount,
      date: nextDate,
      source: income.source,
      notes: income.notes,
      createdByName: income.createdByName || userName,
    },
    uid,
    userName
  );
}

export async function deleteIncome(id: string): Promise<void> {
  const path = `incomes/${id}`;
  try {
    await deleteDoc(doc(db, 'incomes', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Balance Mutations
export async function createBalance(
  input: BalanceInput,
  uid: string,
  userName: string
): Promise<string> {
  const id = generateValidDocId('bal');
  const path = `balances/${id}`;
  try {
    await setDoc(doc(db, 'balances', id), {
      householdId: HOUSEHOLD_ID,
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      bank: clampText(input.bank, SCHEMA_LIMITS.BANK_MAX),
      amount: Number(input.amount.toFixed(2)),
      application: clampText(input.application, SCHEMA_LIMITS.APPLICATION_MAX),
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      createdByUid: uid,
      createdByName: clampText(input.createdByName || userName, SCHEMA_LIMITS.USER_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBalance(id: string, input: BalanceInput): Promise<void> {
  const path = `balances/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      bank: clampText(input.bank, SCHEMA_LIMITS.BANK_MAX),
      amount: Number(input.amount.toFixed(2)),
      application: clampText(input.application, SCHEMA_LIMITS.APPLICATION_MAX),
      notes: clampText(input.notes || '', SCHEMA_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    };
    if (input.createdByName) {
      payload.createdByName = clampText(input.createdByName, SCHEMA_LIMITS.USER_NAME_MAX);
    }
    await updateDoc(doc(db, 'balances', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBalance(id: string): Promise<void> {
  const path = `balances/${id}`;
  try {
    await deleteDoc(doc(db, 'balances', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Custom Category Mutations
export async function createCategory(
  name: string,
  uid: string,
  userName: string
): Promise<string> {
  const id = generateValidDocId('cat');
  const path = `categories/${id}`;
  try {
    await setDoc(doc(db, 'categories', id), {
      householdId: HOUSEHOLD_ID,
      name: clampText(name, SCHEMA_LIMITS.CATEGORY_MAX),
      createdByUid: uid,
      createdByName: clampText(userName, SCHEMA_LIMITS.USER_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// Budget Items (Orçamento)
export function subscribeBudgetItems(
  onData: (items: BudgetItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'budgetItems';
  const q = query(
    collection(db, path),
    where('householdId', '==', HOUSEHOLD_ID),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: BudgetItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<BudgetItem, 'id'>),
      }));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function createBudgetItem(
  input: BudgetItemInput,
  uid: string,
  userName: string
): Promise<string> {
  const id = generateValidDocId('bdg');
  const path = `budgetItems/${id}`;
  try {
    await setDoc(doc(db, 'budgetItems', id), {
      householdId: HOUSEHOLD_ID,
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      estimatedAmount: Number(input.estimatedAmount.toFixed(2)),
      priority: input.priority,
      link: clampText(input.link || '', SCHEMA_LIMITS.LINK_MAX),
      createdByUid: uid,
      createdByName: clampText(input.createdByName || userName, SCHEMA_LIMITS.USER_NAME_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBudgetItem(
  id: string,
  input: BudgetItemInput
): Promise<void> {
  const path = `budgetItems/${id}`;
  try {
    const payload: Record<string, unknown> = {
      name: clampText(input.name, SCHEMA_LIMITS.NAME_MAX),
      estimatedAmount: Number(input.estimatedAmount.toFixed(2)),
      priority: input.priority,
      link: clampText(input.link || '', SCHEMA_LIMITS.LINK_MAX),
      updatedAt: serverTimestamp(),
    };
    if (input.createdByName) {
      payload.createdByName = clampText(input.createdByName, SCHEMA_LIMITS.USER_NAME_MAX);
    }
    await updateDoc(doc(db, 'budgetItems', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBudgetItem(id: string): Promise<void> {
  const path = `budgetItems/${id}`;
  try {
    await deleteDoc(doc(db, 'budgetItems', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
