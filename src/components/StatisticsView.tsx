import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EXPENSE_TYPES, type Expense, type Income } from '../types/finance';
import {
  MONTHS_PT,
  MONTHS_SHORT_PT,
  formatBRL,
  getDaysDifferenceFromToday,
  getRecurrenceMonths,
  parseISODate,
} from '../utils/dateAndFormat';

interface StatisticsViewProps {
  expenses: Expense[];
  incomes: Income[];
}

const CHART_COLORS = [
  '#0F172A',
  '#334155',
  '#059669',
  '#2563EB',
  '#D97706',
  '#DC2626',
  '#6366F1',
  '#0D9488',
];

export const StatisticsView: React.FC<StatisticsViewProps> = ({ expenses, incomes }) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [selectedExpenseName, setSelectedExpenseName] = useState<string>('');

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear + 1]);
    expenses.forEach((e) => years.add(parseISODate(e.dueDate).year));
    incomes.forEach((i) => years.add(parseISODate(i.date).year));
    return Array.from(years).sort((a, b) => b - a);
  }, [expenses, incomes, currentYear]);

  const availableExpenseNames = useMemo(() => {
    const names = new Set<string>();
    expenses.forEach((e) => names.add(e.name.trim()));
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [expenses]);

  const hasFilters = Boolean(
    dateFrom ||
      dateTo ||
      selectedMonth ||
      selectedYear !== String(currentYear) ||
      selectedExpenseName
  );

  // Filtered expenses & incomes for KPI calculations
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const p = parseISODate(e.dueDate);
      if (dateFrom && e.dueDate < dateFrom) return false;
      if (dateTo && e.dueDate > dateTo) return false;
      if (selectedYear && p.year !== Number(selectedYear)) return false;
      if (selectedMonth && p.month !== Number(selectedMonth)) return false;
      if (
        selectedExpenseName &&
        e.name.trim().toLowerCase() !== selectedExpenseName.toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [expenses, dateFrom, dateTo, selectedYear, selectedMonth, selectedExpenseName]);

  const filteredIncomes = useMemo(() => {
    return incomes.filter((i) => {
      const p = parseISODate(i.date);
      if (dateFrom && i.date < dateFrom) return false;
      if (dateTo && i.date > dateTo) return false;
      if (selectedYear && p.year !== Number(selectedYear)) return false;
      if (selectedMonth && p.month !== Number(selectedMonth)) return false;
      return true;
    });
  }, [incomes, dateFrom, dateTo, selectedYear, selectedMonth]);

  // Forecast year (defaults to selectedYear or currentYear)
  const forecastYear = selectedYear ? Number(selectedYear) : currentYear;

  const analytics = useMemo(() => {
    const totalExpenses = filteredExpenses.reduce((s, e) => s + e.amount, 0);
    const totalPaid = filteredExpenses
      .filter((e) => e.paid)
      .reduce((s, e) => s + e.amount, 0);
    const totalOpen = totalExpenses - totalPaid;
    const totalOverdue = filteredExpenses
      .filter((e) => !e.paid && getDaysDifferenceFromToday(e.dueDate) < 0)
      .reduce((s, e) => s + e.amount, 0);
    const totalIncomes = filteredIncomes.reduce((s, i) => s + i.amount, 0);
    const netBalance = totalIncomes - totalExpenses;
    const savingsRate = totalIncomes > 0 ? (netBalance / totalIncomes) * 100 : 0;

    // Active months count in filtered expenses
    const activeMonths = new Set<string>();
    filteredExpenses.forEach((e) => activeMonths.add(e.dueDate.slice(0, 7)));
    const monthDivisor = Math.max(1, activeMonths.size);
    const monthlyAverage = totalExpenses / monthDivisor;

    // Monthly total (for selected month or current month)
    const refMonth = selectedMonth ? Number(selectedMonth) : currentMonth;
    const monthlySpend = expenses
      .filter((e) => {
        const p = parseISODate(e.dueDate);
        if (p.year !== forecastYear || p.month !== refMonth) return false;
        if (
          selectedExpenseName &&
          e.name.trim().toLowerCase() !== selectedExpenseName.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .reduce((s, e) => s + e.amount, 0);

    // Category breakdown & average
    const catMap = new Map<string, { total: number; count: number; months: Set<string> }>();
    filteredExpenses.forEach((e) => {
      const entry = catMap.get(e.category) || { total: 0, count: 0, months: new Set<string>() };
      entry.total += e.amount;
      entry.count += 1;
      entry.months.add(e.dueDate.slice(0, 7));
      catMap.set(e.category, entry);
    });

    const categoryRows = Array.from(catMap.entries())
      .map(([category, data]) => ({
        category,
        total: data.total,
        count: data.count,
        avgPerActiveMonth: data.total / monthDivisor,
        pct: totalExpenses > 0 ? (data.total / totalExpenses) * 100 : 0,
      }))
      .sort((a, b) => b.total - a.total);

    // Type breakdown
    const typeRows = EXPENSE_TYPES.map((t) => {
      const items = filteredExpenses.filter((e) => e.type === t);
      return {
        type: t,
        total: items.reduce((s, e) => s + e.amount, 0),
        count: items.length,
      };
    });

    // Year-end forecast up to December (actual + ungenerated recurring + average unique for future months)
    const relevantExpensesForForecast = expenses.filter((e) => {
      if (
        selectedExpenseName &&
        e.name.trim().toLowerCase() !== selectedExpenseName.toLowerCase()
      ) {
        return false;
      }
      return true;
    });

    // Latest recurring series templates (Mensal, Trimestral, Semestral, Anual)
    const recurringTemplates = new Map<
      string,
      {
        name: string;
        type: Expense['type'];
        step: number;
        avgAmount: number;
        anchorMonth: number;
        anchorYear: number;
      }
    >();

    const seriesGroups = new Map<string, Expense[]>();
    relevantExpensesForForecast.forEach((e) => {
      const step = getRecurrenceMonths(e.type);
      if (step <= 0) return;
      const key = `${e.name.trim().toLowerCase()}__${e.type}`;
      const list = seriesGroups.get(key) || [];
      list.push(e);
      seriesGroups.set(key, list);
    });

    seriesGroups.forEach((list, key) => {
      const sorted = [...list].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const latest = sorted[sorted.length - 1];
      const latestParts = parseISODate(latest.dueDate);
      const avgAmount = sorted.reduce((s, item) => s + item.amount, 0) / sorted.length;
      recurringTemplates.set(key, {
        name: latest.name.trim().toLowerCase(),
        type: latest.type,
        step: getRecurrenceMonths(latest.type),
        avgAmount,
        anchorMonth: latestParts.month,
        anchorYear: latestParts.year,
      });
    });

    // Unique expenses monthly average in forecastYear (up to current month)
    const uniqueInYear = relevantExpensesForForecast.filter((e) => {
      const p = parseISODate(e.dueDate);
      return e.type === 'Única' && p.year === forecastYear;
    });
    const elapsedMonthsForAvg =
      forecastYear === currentYear
        ? Math.max(1, currentMonth)
        : forecastYear < currentYear
        ? 12
        : 1;
    const uniqueMonthlyAvg =
      uniqueInYear.reduce((s, e) => s + e.amount, 0) / elapsedMonthsForAvg;

    const monthlySeries = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const monthExps = relevantExpensesForForecast.filter((e) => {
        const p = parseISODate(e.dueDate);
        return p.year === forecastYear && p.month === m;
      });
      const monthIncs = incomes.filter((i) => {
        const p = parseISODate(i.date);
        return p.year === forecastYear && p.month === m;
      });

      const paidVal = monthExps.filter((e) => e.paid).reduce((s, e) => s + e.amount, 0);
      const openVal = monthExps.filter((e) => !e.paid).reduce((s, e) => s + e.amount, 0);
      const incomeVal = monthIncs.reduce((s, i) => s + i.amount, 0);

      // Project ungenerated recurring expenses for this month (from current month to Dec, or all 12 for future year)
      let projectedVal = 0;
      const isFutureOrCurrent =
        forecastYear > currentYear ||
        (forecastYear === currentYear && m >= currentMonth);

      if (isFutureOrCurrent) {
        const existingKeysInMonth = new Set(
          monthExps.map((e) => `${e.name.trim().toLowerCase()}__${e.type}`)
        );

        recurringTemplates.forEach((tpl, key) => {
          if (existingKeysInMonth.has(key)) return;
          const monthsDelta =
            (forecastYear - tpl.anchorYear) * 12 + (m - tpl.anchorMonth);
          if (monthsDelta >= 0 && monthsDelta % tpl.step === 0) {
            projectedVal += tpl.avgAmount;
          } else if (monthsDelta < 0 && tpl.step === 1 && forecastYear >= tpl.anchorYear) {
            // fallback not needed for past anchor
          }
        });

        // For strictly future months without registered unique expenses, add unique average
        const isStrictlyFuture =
          forecastYear > currentYear ||
          (forecastYear === currentYear && m > currentMonth);
        if (isStrictlyFuture && uniqueMonthlyAvg > 0) {
          const alreadyHasUnique = monthExps.some((e) => e.type === 'Única');
          if (!alreadyHasUnique) {
            projectedVal += uniqueMonthlyAvg;
          }
        }
      }

      return {
        month: MONTHS_SHORT_PT[idx],
        monthNumber: m,
        efetuados: Number(paidVal.toFixed(2)),
        emAberto: Number(openVal.toFixed(2)),
        previsao: Number(projectedVal.toFixed(2)),
        entradas: Number(incomeVal.toFixed(2)),
      };
    });

    const forecastRemainingToDec = monthlySeries
      .filter((row) =>
        forecastYear === currentYear ? row.monthNumber >= currentMonth : true
      )
      .reduce((s, row) => s + row.emAberto + row.previsao, 0);

    const forecastFullYearTotal = monthlySeries.reduce(
      (s, row) => s + row.efetuados + row.emAberto + row.previsao,
      0
    );

    return {
      totalExpenses,
      totalPaid,
      totalOpen,
      totalOverdue,
      totalIncomes,
      netBalance,
      savingsRate,
      monthlyAverage,
      monthlySpend,
      refMonthName: MONTHS_PT[refMonth - 1],
      categoryRows,
      typeRows,
      monthlySeries,
      forecastRemainingToDec,
      forecastFullYearTotal,
      topCategory: categoryRows[0] || null,
    };
  }, [
    filteredExpenses,
    filteredIncomes,
    expenses,
    incomes,
    selectedMonth,
    forecastYear,
    currentYear,
    currentMonth,
    selectedExpenseName,
  ]);

  return (
    <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Estatísticas</h1>
        <span className="text-xs font-mono-num text-slate-500">
          Exercício {forecastYear}
        </span>
      </div>

      {/* Filters */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div className="space-y-1">
            <label htmlFor="st-from" className="block text-[11px] font-medium text-slate-500">
              Período de
            </label>
            <input
              id="st-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="st-to" className="block text-[11px] font-medium text-slate-500">
              Período até
            </label>
            <input
              id="st-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="st-month" className="block text-[11px] font-medium text-slate-500">
              Mês
            </label>
            <select
              id="st-month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todos</option>
              {MONTHS_PT.map((m, idx) => (
                <option key={m} value={String(idx + 1)}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="st-year" className="block text-[11px] font-medium text-slate-500">
              Ano
            </label>
            <select
              id="st-year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono-num text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todos</option>
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="st-expense" className="block text-[11px] font-medium text-slate-500">
              Despesa
            </label>
            <select
              id="st-expense"
              value={selectedExpenseName}
              onChange={(e) => setSelectedExpenseName(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:border-slate-400"
            >
              <option value="">Todas</option>
              {availableExpenseNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={!hasFilters}
            onClick={() => {
              setDateFrom('');
              setDateTo('');
              setSelectedMonth('');
              setSelectedYear(String(currentYear));
              setSelectedExpenseName('');
            }}
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Limpar
          </button>
        </div>
      </section>

      {/* Primary KPI Grid */}
      <section className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Gastos Totais</span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-slate-900">
            {formatBRL(analytics.totalExpenses)}
          </p>
          <span className="text-[11px] text-slate-400">
            {filteredExpenses.length} despesas
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">
            Gasto Mensal ({analytics.refMonthName})
          </span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-slate-900">
            {formatBRL(analytics.monthlySpend)}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            Média: {formatBRL(analytics.monthlyAverage)}/mês
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Efetuados (Pagos)</span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-emerald-700">
            {formatBRL(analytics.totalPaid)}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            {analytics.totalExpenses > 0
              ? `${((analytics.totalPaid / analytics.totalExpenses) * 100).toFixed(1)}% do total`
              : '0%'}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Em Aberto</span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-red-700">
            {formatBRL(analytics.totalOpen)}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            {analytics.totalOverdue > 0
              ? `Em atraso: ${formatBRL(analytics.totalOverdue)}`
              : 'Sem atrasos'}
          </span>
        </div>
      </section>

      {/* Secondary KPI Grid: Forecast & Income Balance */}
      <section className="bg-white border border-slate-200 rounded-2xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-slate-100">
        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">
            Previsão até Dez/{forecastYear}
          </span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-slate-900">
            {formatBRL(analytics.forecastRemainingToDec)}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            Total anual est.: {formatBRL(analytics.forecastFullYearTotal)}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Entradas no Período</span>
          <p className="text-lg sm:text-xl font-bold font-mono-num text-emerald-700">
            {formatBRL(analytics.totalIncomes)}
          </p>
          <span className="text-[11px] text-slate-400">
            {filteredIncomes.length} lançamentos
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Resultado Líquido</span>
          <p
            className={`text-lg sm:text-xl font-bold font-mono-num ${
              analytics.netBalance >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatBRL(analytics.netBalance)}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            {analytics.totalIncomes > 0
              ? `Margem: ${analytics.savingsRate.toFixed(1)}%`
              : '—'}
          </span>
        </div>

        <div className="p-4 sm:p-5 space-y-1">
          <span className="text-xs font-medium text-slate-500">Maior Categoria</span>
          <p className="text-lg sm:text-xl font-bold text-slate-900 truncate">
            {analytics.topCategory ? analytics.topCategory.category : '—'}
          </p>
          <span className="text-[11px] text-slate-400 font-mono-num">
            {analytics.topCategory
              ? `${formatBRL(analytics.topCategory.total)} (${analytics.topCategory.pct.toFixed(1)}%)`
              : '—'}
          </span>
        </div>
      </section>

      {/* Main Chart: Monthly Evolution & Forecast to December */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            Evolução Mensal e Previsão ({forecastYear})
          </h2>
        </div>

        <div className="w-full h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.monthlySeries} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748B' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                }
              />
              <Tooltip
                formatter={(value: unknown) => formatBRL(Number(value) || 0)}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8F0',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="entradas" name="Entradas" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="efetuados" name="Pagas" stackId="exp" fill="#0F172A" radius={[0, 0, 0, 0]} />
              <Bar dataKey="emAberto" name="Em Aberto" stackId="exp" fill="#DC2626" radius={[0, 0, 0, 0]} />
              <Bar dataKey="previsao" name="Previsão" stackId="exp" fill="#94A3B8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Category & Type Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Category Average Table + Donut */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Média por Categoria</h2>

          {analytics.categoryRows.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Sem dados no período.</p>
          ) : (
            <div className="space-y-4">
              <div className="w-full h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.categoryRows}
                      dataKey="total"
                      nameKey="category"
                      innerRadius={52}
                      outerRadius={84}
                      paddingAngle={2}
                    >
                      {analytics.categoryRows.map((entry, idx) => (
                        <Cell
                          key={entry.category}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: unknown) => formatBRL(Number(value) || 0)}
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-2 font-semibold">Categoria</th>
                      <th className="py-2 px-2 text-right font-semibold">Total</th>
                      <th className="py-2 px-2 text-right font-semibold">Média Mensal</th>
                      <th className="py-2 pl-2 text-right font-semibold">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analytics.categoryRows.map((row, idx) => (
                      <tr key={row.category}>
                        <td className="py-2.5 pr-2 font-medium text-slate-800 flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          <span className="truncate">{row.category}</span>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-900 whitespace-nowrap">
                          {formatBRL(row.total)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-600 whitespace-nowrap">
                          {formatBRL(row.avgPerActiveMonth)}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono-num text-slate-500 whitespace-nowrap">
                          {row.pct.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Expense by Type */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Gastos por Tipo</h2>

          <div className="w-full h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.typeRows} layout="vertical" margin={{ top: 4, right: 16, left: 16, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) =>
                    v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v)
                  }
                />
                <YAxis
                  type="category"
                  dataKey="type"
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                  width={76}
                />
                <Tooltip
                  formatter={(value: unknown) => formatBRL(Number(value) || 0)}
                  contentStyle={{
                    borderRadius: '12px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total" name="Valor" fill="#0F172A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-semibold">Tipo</th>
                  <th className="py-2 px-2 text-right font-semibold">Qtd.</th>
                  <th className="py-2 pl-2 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {analytics.typeRows.map((row) => (
                  <tr key={row.type}>
                    <td className="py-2.5 pr-2 font-medium text-slate-800">{row.type}</td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-slate-500">
                      {row.count}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono-num text-slate-900">
                      {formatBRL(row.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
};
