
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import DeleteConfirmation from '../components/DeleteConfirmation';

const today = () => new Date().toISOString().slice(0, 10);

const emptyForm = () => ({
  title: '',
  amount: '',
  category_id: '',
  account_id: '',
  expense_date: today(),
  payment_method: '',
  notes: '',
});

const peso = n =>
  '₱' + Number(n).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
  });

export default function Expenses() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [filters, setFilters] = useState({
    search: '',
    category_id: '',
    from: '',
    to: '',
  });

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load(f = filters) {
    const qs = new URLSearchParams(
      Object.entries(f).filter(([, v]) => v)
    ).toString();

    const data = await api('/expenses' + (qs ? `?${qs}` : ''));
    setItems(data);
  }

  async function loadAccounts() {
    const data = await api('/accounts');
    setAccounts(data.accounts || []);
  }

  useEffect(() => {
    async function initialize() {
      try {
        const [allCategories] = await Promise.all([
          api('/categories'),
          loadAccounts(),
          load(),
        ]);

        setCategories(
          allCategories.filter(c => c.category_type === 'EXPENSE')
        );
      } catch (err) {
        setError(err.message);
      }
    }

    initialize();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!(Number(form.amount) > 0)) {
      return setError('Amount must be greater than 0');
    }

    if (!form.account_id) {
      return setError('Please select a payment account');
    }

    try {
      const body = JSON.stringify({
        ...form,
        amount: Number(form.amount),
        category_id: Number(form.category_id),
        account_id: Number(form.account_id),
      });

      if (editingId) {
        await api(`/expenses/${editingId}`, {
          method: 'PUT',
          body,
        });
        setMessage('Expense updated successfully');
      } else {
        await api('/expenses', {
          method: 'POST',
          body,
        });
        setMessage('Expense added and account balance updated');
      }

      setForm(emptyForm());
      setEditingId(null);

      await Promise.all([
        load(),
        loadAccounts(),
      ]);
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(x) {
    setEditingId(x.expense_id);

    setForm({
      title: x.title,
      amount: x.amount,
      category_id: String(x.category_id),
      account_id: x.account_id ? String(x.account_id) : '',
      expense_date: x.expense_date,
      payment_method: x.payment_method || '',
      notes: x.notes || '',
    });

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  function remove(x) {
    setError('');
    setMessage('');
    setDeleteTarget(x);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError('');
    setMessage('');

    try {
      await api(`/expenses/${deleteTarget.expense_id}`, {
        method: 'DELETE',
      });

      setMessage('Expense deleted and account balance refunded');
      setDeleteTarget(null);

      await Promise.all([
        load(),
        loadAccounts(),
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  function applyFilters(e) {
    e.preventDefault();
    load(filters);
  }

  function clearFilters() {
    const empty = {
      search: '',
      category_id: '',
      from: '',
      to: '',
    };

    setFilters(empty);
    load(empty);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm());
    setError('');
    setMessage('');
  }

  const total = items.reduce(
    (sum, x) => sum + Number(x.amount),
    0
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Expenses</h2>

      {error && (
        <p className="text-red-600 text-sm">{error}</p>
      )}

      {message && (
        <p className="text-emerald-700 text-sm">{message}</p>
      )}

      {/* EXPENSE FORM */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-4 rounded shadow grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <input
          className="border rounded p-2"
          placeholder="Title"
          value={form.title}
          onChange={e =>
            setForm({ ...form, title: e.target.value })
          }
          required
        />

        <input
          className="border rounded p-2"
          type="number"
          step="0.01"
          min="0.01"
          placeholder="Amount"
          value={form.amount}
          onChange={e =>
            setForm({ ...form, amount: e.target.value })
          }
          required
        />

        <select
          className="border rounded p-2"
          value={form.category_id}
          onChange={e =>
            setForm({ ...form, category_id: e.target.value })
          }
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

        {/* ACCOUNT SELECTOR */}
        <select
          className="border rounded p-2"
          value={form.account_id}
          onChange={e =>
            setForm({ ...form, account_id: e.target.value })
          }
          required
        >
          <option value="">Select payment account</option>

          {accounts.map(a => (
            <option
              key={a.account_id}
              value={a.account_id}
            >
              {a.name} — {peso(a.balance)}
            </option>
          ))}
        </select>

        <input
          className="border rounded p-2"
          type="date"
          value={form.expense_date}
          onChange={e =>
            setForm({ ...form, expense_date: e.target.value })
          }
          required
        />

        <select
          className="border rounded p-2"
          value={form.payment_method}
          onChange={e =>
            setForm({ ...form, payment_method: e.target.value })
          }
        >
          <option value="">Payment method (optional)</option>
          <option>Cash</option>
          <option>GCash</option>
          <option>Maya</option>
          <option>Credit card</option>
          <option>Debit card</option>
          <option>Bank transfer</option>
        </select>

        <input
          className="border rounded p-2"
          placeholder="Notes (optional)"
          value={form.notes}
          onChange={e =>
            setForm({ ...form, notes: e.target.value })
          }
        />

        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button
            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded px-4 py-2"
          >
            {editingId ? 'Update expense' : 'Add expense'}
          </button>

          {editingId && (
            <button
              type="button"
              className="border rounded px-4 py-2"
              onClick={cancelEdit}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* FILTERS */}
      <form
        onSubmit={applyFilters}
        className="bg-white p-4 rounded shadow flex flex-wrap gap-3 items-end"
      >
        <input
          className="border rounded p-2"
          placeholder="Search title"
          value={filters.search}
          onChange={e =>
            setFilters({ ...filters, search: e.target.value })
          }
        />

        <select
          className="border rounded p-2"
          value={filters.category_id}
          onChange={e =>
            setFilters({ ...filters, category_id: e.target.value })
          }
        >
          <option value="">All categories</option>
          {categories.map(c => (
            <option
              key={c.category_id}
              value={c.category_id}
            >
              {c.category_name}
            </option>
          ))}
        </select>

        <label className="text-sm">
          From
          <input
            type="date"
            className="border rounded p-2 ml-1"
            value={filters.from}
            onChange={e =>
              setFilters({ ...filters, from: e.target.value })
            }
          />
        </label>

        <label className="text-sm">
          To
          <input
            type="date"
            className="border rounded p-2 ml-1"
            value={filters.to}
            onChange={e =>
              setFilters({ ...filters, to: e.target.value })
            }
          />
        </label>

        <button className="bg-emerald-600 hover:bg-emerald-700 text-white rounded px-4 py-2">
          Filter
        </button>

        <button
          type="button"
          className="border rounded px-4 py-2"
          onClick={clearFilters}
        >
          Clear
        </button>
      </form>

      {/* EXPENSE TABLE */}
      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Title</th>
              <th className="p-3">Category</th>
              <th className="p-3">Account</th>
              <th className="p-3">Amount</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>

          <tbody>
            {items.length === 0 && (
              <tr>
                <td
                  className="p-3 text-gray-500"
                  colSpan="6"
                >
                  No expenses found.
                </td>
              </tr>
            )}

            {items.map(x => (
              <tr
                key={x.expense_id}
                className="border-t"
              >
                <td className="p-3 whitespace-nowrap">
                  {x.expense_date}
                </td>

                <td className="p-3">{x.title}</td>

                <td className="p-3">{x.category_name}</td>

                <td className="p-3">
                  {x.account_name || 'Not Assigned'}
                </td>

                <td className="p-3 whitespace-nowrap">
                  {peso(x.amount)}
                </td>

                <td className="p-3 space-x-3 whitespace-nowrap">
                  <button
                    type="button"
                    className="text-emerald-700"
                    onClick={() => startEdit(x)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="text-red-600 hover:text-red-800"
                    onClick={() => remove(x)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot className="bg-gray-50 font-semibold">
            <tr>
              <td className="p-3" colSpan="4">
                Total (shown)
              </td>

              <td className="p-3" colSpan="2">
                {peso(total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* DELETE CONFIRMATION */}
      <DeleteConfirmation
        open={Boolean(deleteTarget)}
        title="Delete Expense Record"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? The amount will be refunded to its account.`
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
