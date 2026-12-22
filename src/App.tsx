import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { BalancesView } from './components/BalancesView';
import { BudgetView } from './components/BudgetView';
import { CalendarView } from './components/CalendarView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpensesView } from './components/ExpensesView';
import { IncomesView } from './components/IncomesView';
import { LoginView } from './components/LoginView';
import { OfflineIndicator } from './components/PWAControls';
import { RegistrationsView } from './components/RegistrationsView';
import { StatisticsView } from './components/StatisticsView';
import { TopBar } from './components/TopBar';
import {
  auth,
  createBalance,
  createBudgetItem,
  createCategory,
  createExpense,
  createIncome,
  deleteBalance,
  deleteBudgetItem,
  deleteCategory,
  deleteExpense,
  deleteIncome,
  duplicateMonthlyIncome,
  subscribeBalances,
  subscribeBudgetItems,
  subscribeCategories,
  subscribeExpenses,
  subscribeIncomes,
  toggleExpensePaid,
  updateBalance,
  updateBudgetItem,
  updateExpense,
  updateIncome,
} from './lib/firebase';
import {
  ADMIN_EMAILS,
  DEFAULT_CATEGORIES,
  resolveDisplayNameByEmail,
  type AppSection,
  type Balance,
  type BudgetItem,
  type CustomCategory,
  type Expense,
  type Income,
} from './types/finance';

function FinanceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeSection, setActiveSection] = useState<AppSection>('dashboard');

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const userEmail = (user?.email || '').trim().toLowerCase();
  const isAuthorized = Boolean(user && ADMIN_EMAILS.includes(userEmail));
  const isVerified = Boolean(user?.emailVerified);
  const canAccessData = authReady && Boolean(user) && isAuthorized && isVerified;
  const userName = resolveDisplayNameByEmail(user?.email);

  useEffect(() => {
    if (!canAccessData) {
      setExpenses([]);
      setIncomes([]);
      setBalances([]);
      setCustomCategories([]);
      setBudgetItems([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    let loadedFlags = 0;
    const markLoaded = () => {
      loadedFlags += 1;
      if (loadedFlags >= 5) setDataLoading(false);
    };

    const unsubExpenses = subscribeExpenses(
      (list) => {
        setExpenses(list);
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubIncomes = subscribeIncomes(
      (list) => {
        setIncomes(list);
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubBalances = subscribeBalances(
      (list) => {
        setBalances(list);
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubCategories = subscribeCategories(
      (list) => {
        setCustomCategories(list);
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubBudgetItems = subscribeBudgetItems(
      (list) => {
        setBudgetItems(list);
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    return () => {
      unsubExpenses();
      unsubIncomes();
      unsubBalances();
      unsubCategories();
      unsubBudgetItems();
    };
  }, [canAccessData]);

  const allCategories = useMemo(() => {
    const merged = [...DEFAULT_CATEGORIES, ...customCategories.map((c) => c.name)];
    return Array.from(new Set(merged));
  }, [customCategories]);

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView />
        <OfflineIndicator />
      </>
    );
  }

  if (!isAuthorized) {
    return (
      <>
        <LoginView unauthorizedEmail={user.email} />
        <OfflineIndicator />
      </>
    );
  }

  if (!isVerified) {
    return (
      <>
        <LoginView
          unverifiedUser={user}
          onVerificationRefresh={async () => {
            await user.reload();
            const refreshed = auth.currentUser;
            if (refreshed?.emailVerified) {
              await refreshed.getIdToken(true);
              setUser({ ...refreshed } as User);
            } else {
              throw new Error('Not verified');
            }
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const uid = user.uid;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-safe">
      <TopBar
        userName={userName}
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onLogout={() => {
          setActiveSection('dashboard');
          void signOut(auth);
        }}
      />

      {activeSection === 'dashboard' && (
        <DashboardView onNavigate={setActiveSection} />
      )}

      {activeSection === 'cadastros' && (
        <RegistrationsView
          categories={allCategories}
          customCategories={customCategories}
          currentUserName={userName}
          onCreateExpense={async (input) => {
            await createExpense(input, uid, userName);
          }}
          onCreateIncome={async (input) => {
            await createIncome(input, uid, userName);
          }}
          onCreateBalance={async (input) => {
            await createBalance(input, uid, userName);
          }}
          onCreateBudgetItem={async (input) => {
            await createBudgetItem(input, uid, userName);
          }}
          onCreateCategory={async (name) => {
            await createCategory(name, uid, userName);
          }}
          onDeleteCategory={async (id) => {
            await deleteCategory(id);
          }}
        />
      )}

      {activeSection === 'despesas' && (
        <ExpensesView
          expenses={expenses}
          categories={allCategories}
          loading={dataLoading}
          currentUserName={userName}
          onCreate={async (input) => {
            await createExpense(input, uid, userName);
          }}
          onUpdate={async (id, input) => {
            await updateExpense(id, input);
          }}
          onDelete={async (id) => {
            await deleteExpense(id);
          }}
          onTogglePaid={async (expense, nextPaid) => {
            await toggleExpensePaid(expense, nextPaid, uid, userName);
          }}
        />
      )}

      {activeSection === 'entradas' && (
        <IncomesView
          incomes={incomes}
          loading={dataLoading}
          currentUserName={userName}
          onCreate={async (input) => {
            await createIncome(input, uid, userName);
          }}
          onUpdate={async (id, input) => {
            await updateIncome(id, input);
          }}
          onDelete={async (id) => {
            await deleteIncome(id);
          }}
          onDuplicate={async (income) => {
            await duplicateMonthlyIncome(income, uid, userName);
          }}
        />
      )}

      {activeSection === 'saldos' && (
        <BalancesView
          balances={balances}
          incomes={incomes}
          loading={dataLoading}
          currentUserName={userName}
          onCreate={async (input) => {
            await createBalance(input, uid, userName);
          }}
          onUpdate={async (id, input) => {
            await updateBalance(id, input);
          }}
          onDelete={async (id) => {
            await deleteBalance(id);
          }}
        />
      )}

      {activeSection === 'estatisticas' && (
        <StatisticsView expenses={expenses} incomes={incomes} />
      )}

      {activeSection === 'calendario' && (
        <CalendarView
          expenses={expenses}
          incomes={incomes}
          categories={allCategories}
          currentUserName={userName}
          onUpdateExpense={async (id, input) => {
            await updateExpense(id, input);
          }}
          onDeleteExpense={async (id) => {
            await deleteExpense(id);
          }}
          onToggleExpensePaid={async (expense, nextPaid) => {
            await toggleExpensePaid(expense, nextPaid, uid, userName);
          }}
          onUpdateIncome={async (id, input) => {
            await updateIncome(id, input);
          }}
          onDeleteIncome={async (id) => {
            await deleteIncome(id);
          }}
        />
      )}

      {activeSection === 'orcamento' && (
        <BudgetView
          items={budgetItems}
          loading={dataLoading}
          currentUserName={userName}
          onCreate={async (input) => {
            await createBudgetItem(input, uid, userName);
          }}
          onUpdate={async (id, input) => {
            await updateBudgetItem(id, input);
          }}
          onDelete={async (id) => {
            await deleteBudgetItem(id);
          }}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceApp />
    </ErrorBoundary>
  );
}
