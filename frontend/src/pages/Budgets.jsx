
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import DeleteConfirmation from '../components/DeleteConfirmation';

const now = new Date();

const peso = n =>
  '₱' + Number(n).toLocaleString('en-PH', {
    minimumFractionDigits: 2
  });

const PERIODS = ['WEEKLY', 'MONTHLY', 'YEARLY'];

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getPeriodStart(dateString, period) {
  const date = new Date(`${dateString}T00:00:00`);

  if (period === 'WEEKLY') {
    const day = date.getDay();
    const difference = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + difference);
  } else if (period === 'MONTHLY') {
    date.setDate(1);
  } else {
    date.setMonth(0, 1);
  }

  return formatDate(date);
}

function getPeriodLabel(start, period) {
  const date = new Date(`${start}T00:00:00`);

  if (period === 'WEEKLY') {
    const end = new Date(date);
    end.setDate(end.getDate() + 6);

    return `${date.toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric'
    })} - ${end.toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })}`;
  }

  if (period === 'MONTHLY') {
    return date.toLocaleDateString('en-PH', {
      month: 'long',
      year: 'numeric'
    });
  }

  return date.getFullYear().toString();
}

export default function Budgets() {
  const [budgetPeriod, setBudgetPeriod] = useState('MONTHLY');
  const [selectedDate, setSelectedDate] = useState(formatDate(now));

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);

  const [form, setForm] = useState({
    category_id: '',
    limit_amount: ''
  });

  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const periodStart = getPeriodStart(selectedDate, budgetPeriod);

  const periodLabel = getPeriodLabel(
    periodStart,
    budgetPeriod
  );

  async function load() {
    try {
      setLoading(true);

      const data = await api(
        `/budgets?period=${budgetPeriod}&start=${periodStart}`
      );

      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    api('/categories')
      .then(all => {
        setCategories(
          all.filter(c => c.category_type === 'EXPENSE')
        );
      })
      .catch(err => setError(err.message));
  }, []);

  useEffect(() => {
    load();
  }, [budgetPeriod, periodStart]);

  async function handleSubmit(e) {
    e.preventDefault();

    setError('');
    setMessage('');

    const body = JSON.stringify({
      category_id: form.category_id,
      limit_amount: form.limit_amount,
      budget_period: budgetPeriod,
      period_start: periodStart
    });

    try {
      if (editingId) {
        await api(`/budgets/${editingId}`, {
          method: 'PUT',
          body
        });

        setMessage('Budget updated successfully');
      } else {
        await api('/budgets', {
          method: 'POST',
          body
        });

        setMessage('Budget added successfully');
      }

      setForm({
        category_id: '',
        limit_amount: ''
      });

      setEditingId(null);

      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(b) {
    setEditingId(b.budget_id);

    setForm({
      category_id: String(b.category_id),
      limit_amount: b.limit_amount
    });

    setBudgetPeriod(b.budget_period);
    setSelectedDate(b.period_start);

    setError('');
    setMessage('');
  }

  function cancelEdit() {
    setEditingId(null);

    setForm({
      category_id: '',
      limit_amount: ''
    });

    setError('');
    setMessage('');
  }

  // OPEN DELETE CONFIRMATION
  function remove(b) {
    setError('');
    setMessage('');
    setDeleteTarget(b);
  }

  // CONFIRM BUDGET DELETION
  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError('');
    setMessage('');

    try {
      await api(`/budgets/${deleteTarget.budget_id}`, {
        method: 'DELETE'
      });

      setMessage('Budget deleted successfully');
      setDeleteTarget(null);

      if (editingId === deleteTarget.budget_id) {
        setEditingId(null);
        setForm({
          category_id: '',
          limit_amount: ''
        });
      }

      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  function status(b) {
    const limit = Number(b.limit_amount);
    const spent = Number(b.spent);

    if (!limit) {
      return {
        pct: 0,
        label: 'No budget set',
        bar: 'bg-gray-400',
        text: 'text-gray-500'
      };
    }

    const pct = (spent / limit) * 100;

    if (pct >= 100) {
      return {
        pct,
        label: 'Exceeded',
        bar: 'bg-red-500',
        text: 'text-red-600'
      };
    }

    if (pct >= 80) {
      return {
        pct,
        label: 'Near limit',
        bar: 'bg-yellow-500',
        text: 'text-yellow-700'
      };
    }

    return {
      pct,
      label: 'On track',
      bar: 'bg-[#78966d]',
      text: 'text-[#66845c]'
    };
  }

  const totalBudget = items.reduce(
    (sum, b) => sum + Number(b.limit_amount),
    0
  );

  const totalSpent = items.reduce(
    (sum, b) => sum + Number(b.spent),
    0
  );

  const totalRemaining = totalBudget - totalSpent;

  const overallPercentage = totalBudget > 0
    ? (totalSpent / totalBudget) * 100
    : 0;

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div>
        <h2 className="text-2xl font-bold text-gray-800">
          Budget Management
        </h2>

        <p className="text-sm text-gray-500 mt-1">
          Manage your weekly, monthly, and yearly spending limits.
        </p>
      </div>

      {/* MESSAGES */}
      {error && (
        <p className="bg-red-50 text-red-600 p-3 rounded-lg text-sm">
          {error}
        </p>
      )}

      {message && (
        <p className="bg-green-50 text-green-700 p-3 rounded-lg text-sm">
          {message}
        </p>
      )}

      {/* PERIOD TABS */}
      <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-100">
        <div className="grid grid-cols-3 gap-2">

          {PERIODS.map(period => (
            <button
              key={period}
              type="button"
              onClick={() => {
                setBudgetPeriod(period);
                setEditingId(null);
                setForm({
                  category_id: '',
                  limit_amount: ''
                });
              }}
              className={`py-3 rounded-lg font-semibold text-sm transition-all duration-300 ${
                budgetPeriod === period
                  ? 'bg-[#78966d] text-white shadow-sm'
                  : 'text-gray-500 hover:bg-[#f5f7f3]'
              }`}
            >
              {period.charAt(0) + period.slice(1).toLowerCase()}
            </button>
          ))}

        </div>
      </div>

      {/* DATE SELECTION */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 space-y-2">

        <label className="block text-sm font-semibold text-gray-700">
          Select {budgetPeriod.toLowerCase()} period
        </label>

        <input
          type="date"
          value={selectedDate}
          onChange={e => setSelectedDate(e.target.value)}
          className="w-full sm:w-auto border border-gray-200 rounded-lg p-3 outline-none focus:border-[#78966d] focus:ring-2 focus:ring-[#78966d]/20"
        />

        <p className="text-sm text-[#66845c] font-medium">
          Selected period: {periodLabel}
        </p>

        <p className="text-xs text-gray-400">
          {budgetPeriod === 'WEEKLY'
            ? 'Weekly budgets run from Monday to Sunday.'
            : budgetPeriod === 'MONTHLY'
              ? 'Monthly budgets cover the entire selected month.'
              : 'Yearly budgets cover January through December.'}
        </p>

      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm text-gray-500">
            Total Budget
          </p>

          <h3 className="text-xl font-bold text-gray-800 mt-2">
            {peso(totalBudget)}
          </h3>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm text-gray-500">
            Total Spent
          </p>

          <h3 className="text-xl font-bold text-gray-800 mt-2">
            {peso(totalSpent)}
          </h3>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
          <p className="text-sm text-gray-500">
            Remaining Budget
          </p>

          <h3 className={`text-xl font-bold mt-2 ${
            totalRemaining < 0
              ? 'text-red-600'
              : 'text-[#66845c]'
          }`}>
            {peso(totalRemaining)}
          </h3>
        </div>

      </div>

      {/* OVERALL PROGRESS */}
      <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-3">

        <div className="flex justify-between items-center gap-2">
          <h3 className="font-semibold text-gray-800">
            Overall Budget Progress
          </h3>

          <span className="text-sm font-semibold text-[#66845c]">
            {overallPercentage.toFixed(0)}%
          </span>
        </div>

        <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
          <div
            className={`h-3 rounded-full transition-all duration-500 ${
              overallPercentage >= 100
                ? 'bg-red-500'
                : overallPercentage >= 80
                  ? 'bg-yellow-500'
                  : 'bg-[#78966d]'
            }`}
            style={{
              width: `${Math.min(overallPercentage, 100)}%`
            }}
          />
        </div>

        <p className="text-xs text-gray-500">
          {peso(totalSpent)} spent out of {peso(totalBudget)}
        </p>

      </div>

      {/* ADD / EDIT BUDGET */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-4"
      >

        <h3 className="font-semibold text-gray-800">
          {editingId ? 'Edit Budget' : 'Create a Budget'}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

          <select
            className="w-full border border-gray-200 rounded-lg p-3 outline-none focus:border-[#78966d]"
            value={form.category_id}
            onChange={e => setForm({
              ...form,
              category_id: e.target.value
            })}
            required
          >
            <option value="">Select category</option>

            {categories.map(c => (
              <option
                key={c.category_id}
                value={c.category_id}
              >
                {c.category_name}
              </option>
            ))}

          </select>

          <input
            className="w-full border border-gray-200 rounded-lg p-3 outline-none focus:border-[#78966d]"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="Budget limit (₱)"
            value={form.limit_amount}
            onChange={e => setForm({
              ...form,
              limit_amount: e.target.value
            })}
            required
          />

          <button
            type="submit"
            className="bg-[#78966d] text-white rounded-lg px-4 py-3 font-semibold hover:bg-[#66845c] transition-all duration-300"
          >
            {editingId ? 'Update Budget' : 'Add Budget'}
          </button>

        </div>

        {editingId && (
          <button
            type="button"
            onClick={cancelEdit}
            className="text-sm text-gray-500 hover:text-gray-800"
          >
            Cancel editing
          </button>
        )}

      </form>

      {/* CATEGORY BUDGETS */}
      <div className="space-y-4">

        <div className="flex justify-between items-center">
          <h3 className="text-lg font-bold text-gray-800">
            Category Budgets
          </h3>

          <span className="text-sm text-gray-500">
            {items.length} budget(s)
          </span>
        </div>

        {loading ? (
          <p className="text-gray-500 text-center py-8">
            Loading budgets...
          </p>
        ) : items.length === 0 ? (
          <div className="bg-white p-8 rounded-xl border border-gray-100 text-center">
            <p className="text-gray-500">
              No {budgetPeriod.toLowerCase()} budgets for this period yet.
            </p>

            <p className="text-sm text-gray-400 mt-2">
              Create your first budget using the form above.
            </p>
          </div>
        ) : (

          <div className="grid gap-4 md:grid-cols-2">

            {items.map(b => {
              const s = status(b);
              const remaining =
                Number(b.limit_amount) - Number(b.spent);

              return (
                <div
                  key={b.budget_id}
                  className="bg-white p-5 rounded-xl shadow-sm border border-gray-100 space-y-4 hover:shadow-md transition-all duration-300"
                >

                  <div className="flex justify-between items-start gap-3">

                    <div>
                      <h3 className="font-bold text-gray-800">
                        {b.category_name}
                      </h3>

                      <p className="text-xs text-gray-400 mt-1">
                        {periodLabel}
                      </p>
                    </div>

                    <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                      s.text
                    } ${
                      s.label === 'Exceeded'
                        ? 'bg-red-50'
                        : s.label === 'Near limit'
                          ? 'bg-yellow-50'
                          : 'bg-green-50'
                    }`}>
                      {s.label}
                    </span>

                  </div>

                  <div className="space-y-2">

                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">
                        Spending progress
                      </span>

                      <span className="font-semibold text-gray-700">
                        {s.pct.toFixed(0)}%
                      </span>
                    </div>

                    <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                      <div
                        className={`${s.bar} h-3 rounded-full transition-all duration-500`}
                        style={{
                          width: `${Math.min(s.pct, 100)}%`
                        }}
                      />
                    </div>

                  </div>

                  <div className="space-y-1">

                    <p className="text-sm text-gray-600">
                      Spent: <strong>{peso(b.spent)}</strong>
                    </p>

                    <p className="text-sm text-gray-600">
                      Limit: <strong>{peso(b.limit_amount)}</strong>
                    </p>

                    <p className={`text-sm font-medium ${
                      remaining < 0
                        ? 'text-red-600'
                        : 'text-[#66845c]'
                    }`}>
                      {remaining >= 0
                        ? `Remaining: ${peso(remaining)}`
                        : `Over budget by: ${peso(-remaining)}`}
                    </p>

                  </div>

                  <div className="flex gap-4 border-t border-gray-100 pt-3 text-sm">

                    <button
                      type="button"
                      onClick={() => startEdit(b)}
                      className="font-medium text-[#66845c] hover:underline"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => remove(b)}
                      className="font-medium text-red-500 hover:underline"
                    >
                      Delete
                    </button>

                  </div>

                </div>
              );
            })}

          </div>
        )}

      </div>

      {/* DELETE CONFIRMATION MODAL */}
      <DeleteConfirmation
        open={Boolean(deleteTarget)}
        title="Delete Budget"
        message={
          deleteTarget
            ? `Are you sure you want to delete the budget for "${deleteTarget.category_name}" (${deleteTarget.budget_period})?`
            : ''
        }
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
      />

    </div>
  );
}
