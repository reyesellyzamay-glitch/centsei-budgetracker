
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import DeleteConfirmation from '../components/DeleteConfirmation';

export default function Categories() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({
    category_name: '',
    category_type: 'EXPENSE',
  });
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    setItems(await api('/categories'));
  }

  useEffect(() => {
    load().catch(err => setError(err.message));
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setMessage('');

    try {
      if (editingId) {
        await api(`/categories/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            category_name: form.category_name,
          }),
        });
        setMessage('Category updated successfully');
      } else {
        await api('/categories', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        setMessage('Category added successfully');
      }

      setForm({
        category_name: '',
        category_type: 'EXPENSE',
      });
      setEditingId(null);

      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function startEdit(c) {
    setEditingId(c.category_id);
    setForm({
      category_name: c.category_name,
      category_type: c.category_type,
    });
    setError('');
    setMessage('');
  }

  function remove(c) {
    setError('');
    setMessage('');
    setDeleteTarget(c);
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError('');
    setMessage('');

    try {
      await api(`/categories/${deleteTarget.category_id}`, {
        method: 'DELETE',
      });

      setMessage('Category deleted successfully');
      setDeleteTarget(null);

      if (editingId === deleteTarget.category_id) {
        setEditingId(null);
        setForm({
          category_name: '',
          category_type: 'EXPENSE',
        });
      }

      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Categories</h2>

      {error && (
        <p className="text-red-600 text-sm">{error}</p>
      )}

      {message && (
        <p className="text-emerald-700 text-sm">{message}</p>
      )}

      {/* CATEGORY FORM */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-4 rounded shadow flex flex-wrap gap-3"
      >
        <input
          className="border rounded p-2 flex-1 min-w-40"
          placeholder="Category name"
          value={form.category_name}
          onChange={e =>
            setForm({
              ...form,
              category_name: e.target.value,
            })
          }
          required
        />

        <select
          className="border rounded p-2"
          disabled={!!editingId}
          value={form.category_type}
          onChange={e =>
            setForm({
              ...form,
              category_type: e.target.value,
            })
          }
        >
          <option value="EXPENSE">Expense</option>
          <option value="INCOME">Income</option>
        </select>

        <button
          className="bg-emerald-600 hover:bg-emerald-700 text-white rounded px-4"
        >
          {editingId ? 'Update' : 'Add'}
        </button>

        {editingId && (
          <button
            type="button"
            className="border rounded px-4"
            onClick={() => {
              setEditingId(null);
              setForm({
                category_name: '',
                category_type: 'EXPENSE',
              });
              setError('');
              setMessage('');
            }}
          >
            Cancel
          </button>
        )}
      </form>

      {/* CATEGORY TABLE */}
      <div className="bg-white rounded shadow overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Type</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>

          <tbody>
            {items.length === 0 && (
              <tr>
                <td className="p-3 text-gray-500" colSpan="3">
                  No categories found.
                </td>
              </tr>
            )}

            {items.map(c => (
              <tr
                key={c.category_id}
                className="border-t"
              >
                <td className="p-3">
                  {c.category_name}
                </td>

                <td className="p-3">
                  {c.category_type}
                </td>

                <td className="p-3 space-x-3 whitespace-nowrap">
                  <button
                    type="button"
                    className="text-emerald-700 hover:text-emerald-900"
                    onClick={() => startEdit(c)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="text-red-600 hover:text-red-800"
                    onClick={() => remove(c)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* DELETE CONFIRMATION */}
      <DeleteConfirmation
        open={Boolean(deleteTarget)}
        title="Delete Category"
        message={
          deleteTarget
            ? `Are you sure you want to delete the "${deleteTarget.category_name}" category?`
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
