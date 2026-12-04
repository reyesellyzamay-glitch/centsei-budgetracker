
import { useEffect, useState } from 'react';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { api } from '../services/api';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend
);

const now = new Date();

const localDate = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const peso = n =>
  '₱' + Number(n || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
  });

const MONTHS = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

const COLORS = [
  '#84a76c',
  '#c7a04e',
  '#b9615a',
  '#8a8f9c',
  '#a58a73',
  '#7f9aa3',
  '#c4b7a0',
  '#5c564d',
];

const cardClass =
  'rounded-2xl border border-gray-200 bg-white p-5 shadow-sm';

function StatCard({ label, value, tone, icon, description }) {
  return (
    <div className={cardClass}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-gray-500">
          {label}
        </p>

        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gray-50 text-gray-500">
          {icon}
        </span>
      </div>

      <p className={`mt-3 text-2xl font-bold tracking-tight ${tone || 'text-gray-900'}`}>
        {value}
      </p>

      {description && (
        <p className="mt-1 text-xs text-gray-400">
          {description}
        </p>
      )}
    </div>
  );
}

function Progress({ pct, bar }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
      <div
        className={`${bar} h-full rounded-full transition-all duration-300`}
        style={{ width: `${Math.min(Math.max(pct, 0), 100)}%` }}
      />
    </div>
  );
}

function SectionTitle({ title, subtitle }) {
  return (
    <div>
      <h3 className="font-semibold text-gray-900">{title}</h3>
      {subtitle && (
        <p className="mt-1 text-xs text-gray-400">{subtitle}</p>
      )}
    </div>
  );
}

function formatDate(date) {
  if (!date) return '';
  const value = new Date(`${date}T12:00:00`);

  if (Number.isNaN(value.getTime())) return date;

  return value.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
  });
}

export default function Dashboard() {
  const [periodType, setPeriodType] = useState('monthly');

  const [selectedMonth, setSelectedMonth] = useState(
    now.getMonth() + 1
  );

  const [selectedYear, setSelectedYear] = useState(
    now.getFullYear()
  );

  const [selectedDate, setSelectedDate] = useState(
    localDate(now)
  );

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const years = Array.from(
    { length: 7 },
    (_, i) => now.getFullYear() - 3 + i
  );

  // ==========================================
  // API QUERY
  // ==========================================
  const getQuery = () => {
    const params = new URLSearchParams();

    params.set('period', periodType);

    if (periodType === 'weekly') {
      params.set('date', selectedDate);
    }

    if (periodType === 'monthly') {
      params.set('month', selectedMonth);
      params.set('year', selectedYear);
    }

    if (periodType === 'yearly') {
      params.set('year', selectedYear);
    }

    return params.toString();
  };

  // ==========================================
  // FETCH DASHBOARD DATA
  // ==========================================
  useEffect(() => {
    let active = true;

    setLoading(true);
    setError('');
    setData(null);

    api(`/dashboard?${getQuery()}`)
      .then(result => {
        if (active) setData(result);
      })
      .catch(err => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    periodType,
    selectedMonth,
    selectedYear,
    selectedDate,
  ]);

  // ==========================================
  // PERIOD LABEL
  // ==========================================
  const getPeriodLabel = () => {
    if (periodType === 'weekly') {
      if (!data) return 'Selected week';

      const start = new Date(`${data.startDate}T12:00:00`);
      const end = new Date(`${data.endDate}T12:00:00`);
      end.setDate(end.getDate() - 1);

      const options = {
        month: 'short',
        day: 'numeric',
      };

      return `${start.toLocaleDateString('en-PH', options)} – ${end.toLocaleDateString('en-PH', options)}, ${end.getFullYear()}`;
    }

    if (periodType === 'monthly') {
      return `${MONTHS[selectedMonth - 1]} ${selectedYear}`;
    }

    return String(selectedYear);
  };

  // ==========================================
  // FINANCIAL VALUES
  // ==========================================
  const budgetTone =
    data?.budgetUsedPct === null
      ? 'text-gray-900'
      : data?.budgetUsedPct >= 100
        ? 'text-red-600'
        : data?.budgetUsedPct >= 80
          ? 'text-yellow-600'
          : 'text-emerald-700';

  const totalBudget = data
    ? data.budgets.reduce(
        (sum, b) => sum + Number(b.limit_amount || 0),
        0
      )
    : 0;

  const totalSpent = data
    ? data.budgets.reduce(
        (sum, b) => sum + Number(b.spent || 0),
        0
      )
    : 0;

  // ==========================================
  // LOADING / ERROR
  // ==========================================
  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <p className="text-sm text-gray-500">
          Loading your dashboard...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6">
        <p className="font-medium text-red-600">
          Unable to load dashboard
        </p>
        <p className="mt-1 text-sm text-gray-500">{error}</p>
        <button
          onClick={() => {
            setSelectedDate(localDate(new Date()));
            setPeriodType(periodType);
          }}
          className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">

      {/* ======================================
          PAGE HEADING AND PERIOD SELECTOR
      ====================================== */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">

        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">
            Dashboard
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Here's an overview of your finances.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">

          {/* DATE FILTERS */}
          <div className="flex flex-wrap gap-2">

            {periodType === 'weekly' && (
              <input
                type="date"
                value={selectedDate}
                onChange={e => setSelectedDate(e.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
                aria-label="Select a date within the week"
              />
            )}

            {periodType === 'monthly' && (
              <>
                <select
                  value={selectedMonth}
                  onChange={e =>
                    setSelectedMonth(Number(e.target.value))
                  }
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
                >
                  {MONTHS.map((month, index) => (
                    <option key={month} value={index + 1}>
                      {month}
                    </option>
                  ))}
                </select>

                <select
                  value={selectedYear}
                  onChange={e =>
                    setSelectedYear(Number(e.target.value))
                  }
                  className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
                >
                  {years.map(year => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </>
            )}

            {periodType === 'yearly' && (
              <select
                value={selectedYear}
                onChange={e =>
                  setSelectedYear(Number(e.target.value))
                }
                className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-emerald-500"
              >
                {years.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            )}

          </div>

          {/* PERIOD SELECTOR UNDER DATE */}
          <div className="flex items-center gap-1 rounded-xl border border-gray-200 bg-white p-1">

            {['weekly', 'monthly', 'yearly'].map(option => (
              <button
                key={option}
                onClick={() => setPeriodType(option)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize transition ${
                  periodType === option
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {option}
              </button>
            ))}

          </div>

          <p className="text-xs text-gray-400">
            Showing: {getPeriodLabel()}
          </p>

        </div>
      </div>

      {/* ======================================
          FINANCIAL SUMMARY CARDS
      ====================================== */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Total income"
          value={peso(data.totalIncome)}
          tone="text-emerald-700"
          description="Income for selected period"
          icon={<span className="text-lg text-emerald-600">↗</span>}
        />

        <StatCard
          label="Total expenses"
          value={peso(data.totalExpenses)}
          tone="text-red-600"
          description="Expenses for selected period"
          icon={<span className="text-lg text-red-500">↘</span>}
        />

        <StatCard
          label="Remaining balance"
          value={peso(data.balance)}
          tone={data.balance < 0 ? 'text-red-600' : 'text-gray-900'}
          description="Income minus expenses and savings"
          icon={<span className="text-lg text-gray-500">₱</span>}
        />

        <StatCard
          label="Savings Contributions"
          value={peso(data.totalSavingsContributions)}
          tone="text-emerald-700"
          description="Total saved during selected period"
          icon={<span className="text-lg text-emerald-600">♧</span>}
        />

      </div>

      {/* ======================================
          MAIN TWO-COLUMN DASHBOARD
      ====================================== */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(290px,0.85fr)]">

        {/* LEFT MAIN COLUMN */}
        <div className="min-w-0 space-y-5">

          
      {/* CASH FLOW CHART */}
      <section className={`${cardClass} p-5 md:p-6`}>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <SectionTitle
              title="Cash flow"
              subtitle="Compare your income, expenses, and savings contributions"
            />

            <p className="mt-3 text-2xl font-bold text-gray-900">
              {peso(
                data.totalIncome -
                data.totalExpenses -
                data.totalSavingsContributions
              )}
            </p>

            <p className="text-xs text-gray-400">
              Remaining balance for {getPeriodLabel()}
            </p>
          </div>

          <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {periodType.charAt(0).toUpperCase() + periodType.slice(1)}
          </span>
        </div>

        <div className="h-64 w-full">
          <Bar
            data={{
              labels: [
                'Income',
                'Expenses',
                'Savings Contributions',
              ],
              datasets: [
                {
                  label: 'Amount (PHP)',
                  data: [
                    data.totalIncome,
                    data.totalExpenses,
                    data.totalSavingsContributions,
                  ],
                  backgroundColor: [
                    '#84a76c',
                    '#c97970',
                    '#8a9bba',
                  ],
                  borderRadius: 8,
                  maxBarThickness: 90,
                },
              ],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    label: context => peso(context.raw),
                  },
                },
              },
              scales: {
                y: {
                  beginAtZero: true,
                  grid: {
                    color: 'rgba(150,150,150,0.12)',
                  },
                  ticks: {
                    callback: value =>
                      '₱' + Number(value).toLocaleString('en-PH'),
                  },
                },
                x: {
                  grid: { display: false },
                },
              },
            }}
          />
        </div>

      </section>


          {/* BUDGET PROGRESS */}
          <section className={`${cardClass} space-y-5`}>

            <div className="flex items-center justify-between gap-3">
              <SectionTitle
                title="Budget progress"
                subtitle="Monitor your spending limits"
              />

              <span className="text-xs text-gray-400">
                {data.budgets.length} budget(s)
              </span>
            </div>

            {data.budgets.length === 0 ? (
              <div className="rounded-xl bg-gray-50 p-6 text-center">
                <p className="text-sm font-medium text-gray-600">
                  No budgets for this period.
                </p>
                <p className="mt-1 text-xs text-gray-400">
                  Create a budget to start tracking your expenses.
                </p>
              </div>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Total budget limit
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {peso(totalBudget)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Total spent
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {peso(totalSpent)}
                    </p>
                  </div>

                </div>

                {data.budgets.map(b => {
                  const limit = Number(b.limit_amount);
                  const spent = Number(b.spent);
                  const pct = limit > 0
                    ? (spent / limit) * 100
                    : 0;

                  const bar = pct >= 100
                    ? 'bg-red-500'
                    : pct >= 80
                      ? 'bg-yellow-500'
                      : 'bg-emerald-500';

                  return (
                    <div key={b.budget_id} className="space-y-2">

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-medium text-gray-700">
                          {b.category_name}
                          {periodType === 'yearly' && (
                            <span className="ml-1 text-xs text-gray-400">
                              ({MONTHS[Number(b.budget_month) - 1]})
                            </span>
                          )}
                        </span>

                        <span className="text-right text-xs text-gray-500">
                          {peso(spent)} / {peso(limit)}
                        </span>
                      </div>

                      <Progress pct={pct} bar={bar} />

                      <p className="text-right text-xs text-gray-400">
                        {pct.toFixed(0)}% used
                      </p>

                    </div>
                  );
                })}
              </>
            )}

          </section>

        </div>

        {/* RIGHT SIDEBAR COLUMN */}
        <div className="min-w-0 space-y-5">

          {/* EXPENSES BY CATEGORY */}
          <section className={`${cardClass} space-y-4`}>

            <SectionTitle
              title="Expenses by category"
              subtitle="Where your money goes"
            />

            {data.expensesByCategory.length === 0 ? (
              <div className="flex min-h-40 items-center justify-center">
                <p className="text-center text-sm text-gray-400">
                  No expenses for this period.
                </p>
              </div>
            ) : (
              <>
                <div className="mx-auto max-w-[210px]">
                  <Doughnut
                    data={{
                      labels: data.expensesByCategory.map(
                        c => c.category_name
                      ),
                      datasets: [{
                        data: data.expensesByCategory.map(
                          c => Number(c.total)
                        ),
                        backgroundColor:
                          data.expensesByCategory.map(
                            (_, i) => COLORS[i % COLORS.length]
                          ),
                        borderWidth: 2,
                        borderColor: '#ffffff',
                      }],
                    }}
                    options={{
                      responsive: true,
                      plugins: {
                        legend: { display: false },
                        tooltip: {
                          callbacks: {
                            label: context =>
                              `${context.label}: ${peso(context.raw)}`,
                          },
                        },
                      },
                    }}
                  />
                </div>

                <div className="space-y-3">
                  {data.expensesByCategory.map((c, i) => (
                    <div
                      key={c.category_name}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{
                            backgroundColor: COLORS[i % COLORS.length],
                          }}
                        />
                        <span className="truncate text-sm text-gray-600">
                          {c.category_name}
                        </span>
                      </div>

                      <span className="shrink-0 text-sm font-semibold text-gray-900">
                        {peso(c.total)}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}

          </section>

          {/* SAVINGS GOALS */}
          <section className={`${cardClass} space-y-4`}>

            <SectionTitle
              title="Savings goals"
              subtitle="Track your financial targets"
            />

            {data.goals.length === 0 ? (
              <p className="py-5 text-center text-sm text-gray-400">
                No savings goals yet.
              </p>
            ) : (
              data.goals.map(g => {
                const target = Number(g.target_amount);
                const saved = Number(g.saved);
                const pct = target > 0
                  ? (saved / target) * 100
                  : 0;

                return (
                  <div key={g.goal_id} className="space-y-2">

                    <div className="flex justify-between gap-2">
                      <p className="truncate text-sm font-medium text-gray-700">
                        {g.goal_name}
                      </p>

                      {g.status === 'COMPLETED' && (
                        <span className="shrink-0 text-xs font-medium text-emerald-600">
                          Completed
                        </span>
                      )}
                    </div>

                    <Progress
                      pct={pct}
                      bar="bg-emerald-500"
                    />

                    <div className="flex justify-between text-xs text-gray-400">
                      <span>{peso(saved)} saved</span>
                      <span>{peso(target)} target</span>
                    </div>

                  </div>
                );
              })
            )}

          </section>

          {/* RECENT TRANSACTIONS */}
          <section className={`${cardClass} space-y-4`}>

            <SectionTitle
              title="Recent transactions"
              subtitle="Your latest financial activity"
            />

            {data.recent.length === 0 ? (
              <p className="py-5 text-center text-sm text-gray-400">
                No transactions for this period.
              </p>
            ) : (
              <div className="space-y-4">

                {data.recent.slice(0, 6).map((r, i) => (
                  <div
                    key={`${r.type}-${r.date}-${i}`}
                    className="flex items-center gap-3"
                  >

                    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${
                      r.type === 'Income'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-600'
                    }`}>
                      <span className="text-lg font-semibold">
                        {r.type === 'Income' ? '+' : '−'}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-gray-800">
                        {r.title}
                      </p>
                      <p className="truncate text-xs text-gray-400">
                        {r.category_name} · {formatDate(r.date)}
                      </p>
                    </div>

                    <p className={`shrink-0 text-sm font-semibold ${
                      r.type === 'Income'
                        ? 'text-emerald-700'
                        : 'text-gray-800'
                    }`}>
                      {r.type === 'Income' ? '+' : '-'}
                      {peso(r.amount)}
                    </p>

                  </div>
                ))}

              </div>
            )}

          </section>

        </div>
      </div>

    </div>
  );
}
