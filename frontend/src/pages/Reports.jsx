import { useEffect, useState } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend,
} from 'chart.js';
import { api } from '../services/api';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

const peso = n => '₱' + Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });
const emptyFilters = { from: '', to: '', type: '', category_id: '' };

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function Reports() {
  const [filters, setFilters] = useState(emptyFilters);
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  async function load(f = filters) {
    setError('');
    try {
      const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
      setData(await api('/reports' + (qs ? `?${qs}` : '')));
    } catch (err) { setError(err.message); }
  }

  useEffect(() => {
    api('/categories').then(setCategories);
    load();
  }, []);

  function apply(e) { e.preventDefault(); load(filters); }
  function clear() { setFilters(emptyFilters); load(emptyFilters); }

  function downloadCsv() {
    if (!data || data.rows.length === 0) return;
    const header = ['Date', 'Type', 'Title', 'Category', 'Amount', 'Payment method', 'Notes'];
    const lines = data.rows.map(r =>
      [r.date, r.type, r.title, r.category_name, r.amount, r.payment_method, r.notes].map(csvCell).join(',')
    );
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'centsei-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Reports</h2>
      {error && <p className="text-red-600 text-sm">{error}</p>}

      <form onSubmit={apply} className="bg-white p-4 rounded shadow flex flex-wrap gap-3 items-end">
        <label className="text-sm">From <input type="date" className="border rounded p-2 ml-1" value={filters.from}
          onChange={e => setFilters({ ...filters, from: e.target.value })} /></label>
        <label className="text-sm">To <input type="date" className="border rounded p-2 ml-1" value={filters.to}
          onChange={e => setFilters({ ...filters, to: e.target.value })} /></label>
        <select className="border rounded p-2" value={filters.type}
          onChange={e => setFilters({ ...filters, type: e.target.value })}>
          <option value="">Income and expenses</option>
          <option value="INCOME">Income only</option>
          <option value="EXPENSE">Expenses only</option>
        </select>
        <select className="border rounded p-2" value={filters.category_id}
          onChange={e => setFilters({ ...filters, category_id: e.target.value })}>
          <option value="">All categories</option>
          {categories.map(c => (
            <option key={c.category_id} value={c.category_id}>{c.category_name} ({c.category_type.toLowerCase()})</option>
          ))}
        </select>
        <button className="bg-emerald-600 text-white rounded px-4 py-2">Apply</button>
        <button type="button" className="border rounded px-4 py-2" onClick={clear}>Clear</button>
        <button type="button" onClick={downloadCsv}
          className="border border-emerald-600 text-emerald-700 rounded px-4 py-2 sm:ml-auto">
          Download CSV
        </button>
      </form>

      {!data ? <p className="text-gray-500">Loading...</p> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="bg-white p-4 rounded shadow">
              <p className="text-sm text-gray-500">Total income</p>
              <p className="text-2xl font-bold text-emerald-700">{peso(data.totalIncome)}</p>
            </div>
            <div className="bg-white p-4 rounded shadow">
              <p className="text-sm text-gray-500">Total expenses</p>
              <p className="text-2xl font-bold text-red-600">{peso(data.totalExpenses)}</p>
            </div>
            <div className="bg-white p-4 rounded shadow">
              <p className="text-sm text-gray-500">Balance</p>
              <p className={`text-2xl font-bold ${data.balance < 0 ? 'text-red-600' : ''}`}>{peso(data.balance)}</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="bg-white p-4 rounded shadow">
              <h3 className="font-semibold mb-3">Monthly cash flow</h3>
              {data.monthly.length === 0 ? (
                <p className="text-gray-500 text-sm">No data for these filters.</p>
              ) : (
                <Line
                  data={{
                    labels: data.monthly.map(m => m.month),
                    datasets: [
                      { label: 'Income', data: data.monthly.map(m => m.income),
                        borderColor: '#6f8764', backgroundColor: '#6f8764' },
                      { label: 'Expenses', data: data.monthly.map(m => m.expenses),
                        borderColor: '#b9615a', backgroundColor: '#b9615a' },
                    ],
                  }}
                />
              )}
            </div>

            <div className="bg-white rounded shadow overflow-x-auto">
              <h3 className="font-semibold p-4 pb-2">Expenses by category</h3>
              <table className="w-full text-left">
                <thead className="bg-gray-100">
                  <tr><th className="p-3">Category</th><th className="p-3">Total</th><th className="p-3">Share</th></tr>
                </thead>
                <tbody>
                  {data.byCategory.length === 0 && (
                    <tr><td className="p-3 text-gray-500" colSpan="3">No expenses found.</td></tr>
                  )}
                  {data.byCategory.map(c => (
                    <tr key={c.category_name} className="border-t">
                      <td className="p-3">{c.category_name}</td>
                      <td className="p-3 whitespace-nowrap">{peso(c.total)}</td>
                      <td className="p-3">
                        {data.totalExpenses ? ((c.total / data.totalExpenses) * 100).toFixed(0) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded shadow overflow-x-auto">
            <h3 className="font-semibold p-4 pb-2">Transactions ({data.rows.length})</h3>
            <table className="w-full text-left">
              <thead className="bg-gray-100">
                <tr>
                  <th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Title</th>
                  <th className="p-3">Category</th><th className="p-3">Amount</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr><td className="p-3 text-gray-500" colSpan="5">No transactions found.</td></tr>
                )}
                {data.rows.map((r, i) => (
                  <tr key={i} className="border-t">
                    <td className="p-3 whitespace-nowrap">{r.date}</td>
                    <td className={`p-3 ${r.type === 'Income' ? 'text-emerald-700' : 'text-red-600'}`}>{r.type}</td>
                    <td className="p-3">{r.title}</td>
                    <td className="p-3">{r.category_name}</td>
                    <td className="p-3 whitespace-nowrap">{peso(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}