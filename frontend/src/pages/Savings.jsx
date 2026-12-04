
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import DeleteConfirmation from '../components/DeleteConfirmation';

const peso = amount =>
  Number(amount || 0).toLocaleString('en-PH', {
    style: 'currency',
    currency: 'PHP',
  });

const formatDate = date => {
  if (!date) return '';

  const value = new Date(`${String(date).slice(0, 10)}T12:00:00`);

  return value.toLocaleDateString('en-PH', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
};

const today = new Date().toLocaleDateString('en-CA');

export default function Savings() {
  const [goals, setGoals] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [form, setForm] = useState({
    goal_name: '',
    target_amount: '',
    target_date: '',
    notes: '',
  });

  const [openId, setOpenId] = useState(null);
  const [contributions, setContributions] = useState([]);
  const [contribLoading, setContribLoading] = useState(false);

  const [cForm, setCForm] = useState({
    amount: '',
    source_account_id: '',
    destination_account_id: '',
    contribution_date: today,
    notes: '',
  });

  // DELETE CONFIRMATION STATES
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const savingsAccounts = accounts.filter(
    account => account.account_type === 'SAVINGS'
  );

  const loadGoals = async () => {
    try {
      const data = await api('/savings');
      setGoals(Array.isArray(data) ? data : data.goals || []);
    } catch (err) {
      setError(err.message || 'Failed to load savings goals.');
    }
  };

  const loadAccounts = async () => {
    try {
      const data = await api('/accounts');
      setAccounts(Array.isArray(data) ? data : data.accounts || []);
    } catch (err) {
      setError(err.message || 'Failed to load accounts.');
    }
  };

  const refreshData = async () => {
    await Promise.all([loadGoals(), loadAccounts()]);
  };

  useEffect(() => {
    const initialize = async () => {
      setLoading(true);
      await refreshData();
      setLoading(false);
    };

    initialize();
  }, []);

  // ADD SAVINGS GOAL
  const addGoal = async e => {
    e.preventDefault();
    setError('');
    setMessage('');

    try {
      await api('/savings', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          target_amount: Number(form.target_amount),
          target_date: form.target_date || null,
        }),
      });

      setForm({
        goal_name: '',
        target_amount: '',
        target_date: '',
        notes: '',
      });

      setMessage('Savings goal added successfully.');
      await loadGoals();
    } catch (err) {
      setError(err.message || 'Failed to add savings goal.');
    }
  };

  // OPEN GOAL DELETE CONFIRMATION
  const deleteGoal = goal => {
    setError('');
    setMessage('');

    setDeleteTarget({
      type: 'goal',
      item: goal,
    });
  };

  // LOAD CONTRIBUTION HISTORY
  const loadContribs = async id => {
    setContribLoading(true);
    setError('');

    try {
      const data = await api(`/savings/${id}/contributions`);

      setContributions(
        Array.isArray(data) ? data : data.contributions || []
      );
    } catch (err) {
      setError(err.message || 'Failed to load contribution history.');
      setContributions([]);
    } finally {
      setContribLoading(false);
    }
  };

  // SHOW / HIDE CONTRIBUTIONS
  const toggleContributions = async id => {
    setMessage('');
    setError('');

    if (openId === id) {
      setOpenId(null);
      setContributions([]);
      return;
    }

    setOpenId(id);
    setContributions([]);

    setCForm({
      amount: '',
      source_account_id: '',
      destination_account_id:
        savingsAccounts.length === 1
          ? String(savingsAccounts[0].account_id)
          : '',
      contribution_date: today,
      notes: '',
    });

    await loadContribs(id);
  };

  // ADD CONTRIBUTION
  const addContribution = async e => {
    e.preventDefault();

    if (!openId) return;

    setError('');
    setMessage('');

    if (!cForm.source_account_id || !cForm.destination_account_id) {
      setError('Please select both the source account and Savings account.');
      return;
    }

    if (
      cForm.source_account_id === cForm.destination_account_id
    ) {
      setError('Source and destination accounts must be different.');
      return;
    }

    if (savingsAccounts.length === 0) {
      setError(
        'No Savings account found. Please create an account with type SAVINGS first.'
      );
      return;
    }

    try {
      await api(`/savings/${openId}/contributions`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(cForm.amount),
          source_account_id: Number(cForm.source_account_id),
          destination_account_id: Number(cForm.destination_account_id),
          contribution_date: cForm.contribution_date,
          notes: cForm.notes,
        }),
      });

      setCForm({
        amount: '',
        source_account_id: '',
        destination_account_id:
          savingsAccounts.length === 1
            ? String(savingsAccounts[0].account_id)
            : '',
        contribution_date: today,
        notes: '',
      });

      setMessage(
        'Contribution added. Both account balances and your savings goal have been updated.'
      );

      await Promise.all([
        loadContribs(openId),
        refreshData(),
      ]);
    } catch (err) {
      setError(err.message || 'Failed to add contribution.');
    }
  };

  // OPEN CONTRIBUTION DELETE CONFIRMATION
  const removeContribution = contribution => {
    setError('');
    setMessage('');

    setDeleteTarget({
      type: 'contribution',
      item: contribution,
    });
  };

  // CONFIRM DELETE FOR GOAL OR CONTRIBUTION
  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError('');
    setMessage('');

    try {
      if (deleteTarget.type === 'goal') {
        const goal = deleteTarget.item;

        await api(`/savings/${goal.goal_id}`, {
          method: 'DELETE',
        });

        if (openId === goal.goal_id) {
          setOpenId(null);
          setContributions([]);
        }

        setMessage(
          'Savings goal deleted and linked transfers reversed.'
        );

        setDeleteTarget(null);

        await refreshData();
      } else if (deleteTarget.type === 'contribution') {
        const contribution = deleteTarget.item;

        await api(
          `/savings/contributions/${contribution.contribution_id}`,
          {
            method: 'DELETE',
          }
        );

        setMessage(
          'Contribution deleted and account transfer reversed.'
        );

        setDeleteTarget(null);

        await Promise.all([
          openId ? loadContribs(openId) : Promise.resolve(),
          refreshData(),
        ]);
      }
    } catch (err) {
      setError(
        err.message || 'Failed to delete the selected record.'
      );
    } finally {
      setDeleting(false);
    }
  };

  // SAVINGS PROGRESS
  const getProgress = goal => {
    const saved = Number(goal.saved || 0);
    const target = Number(goal.target_amount || 0);

    if (target <= 0) return 0;

    return Math.min((saved / target) * 100, 100);
  };

  return (
    <div className="space-y-6">

      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">
          Savings Goals
        </h1>

        <p className="text-sm text-gray-500">
          Set savings targets and transfer money into your Savings account.
        </p>
      </div>

      {/* MESSAGES */}
      {error && (
        <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {/* ACCOUNT SUMMARY */}
      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-gray-800">
          Your Accounts
        </h2>

        {accounts.length === 0 ? (
          <p className="text-sm text-gray-500">
            No accounts found. Add accounts from your Accounts page.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map(account => (
              <div
                key={account.account_id}
                className="rounded-lg border border-gray-100 p-4"
              >
                <p className="text-sm text-gray-500">
                  {account.name}
                </p>

                <p className="mt-1 text-lg font-bold text-gray-800">
                  {peso(account.balance)}
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  {account.account_type}
                </p>
              </div>
            ))}
          </div>
        )}

        {savingsAccounts.length === 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
            You need an account with type SAVINGS before you can add contributions.
          </p>
        )}
      </section>

      {/* CREATE GOAL */}
      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-lg font-semibold text-gray-800">
          Create a Savings Goal
        </h2>

        <form onSubmit={addGoal} className="grid gap-3 md:grid-cols-2">
          <input
            className="rounded-lg border p-3"
            placeholder="Goal name"
            value={form.goal_name}
            onChange={e =>
              setForm({ ...form, goal_name: e.target.value })
            }
            required
            maxLength={120}
          />

          <input
            className="rounded-lg border p-3"
            type="number"
            min="0.01"
            step="0.01"
            placeholder="Target amount"
            value={form.target_amount}
            onChange={e =>
              setForm({ ...form, target_amount: e.target.value })
            }
            required
          />

          <div>
            <label className="mb-1 block text-sm text-gray-600">
              Target date (optional)
            </label>

            <input
              className="w-full rounded-lg border p-3"
              type="date"
              value={form.target_date}
              onChange={e =>
                setForm({ ...form, target_date: e.target.value })
              }
            />
          </div>

          <input
            className="rounded-lg border p-3"
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={e =>
              setForm({ ...form, notes: e.target.value })
            }
          />

          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-5 py-3 font-medium text-white transition hover:bg-emerald-700 md:col-span-2"
          >
            Add Savings Goal
          </button>
        </form>
      </section>

      {/* SAVINGS GOALS */}
      <section>
        <h2 className="mb-4 text-lg font-semibold text-gray-800">
          Your Savings Goals
        </h2>

        {loading ? (
          <p className="text-gray-500">
            Loading savings goals...
          </p>
        ) : goals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
            <p className="font-medium text-gray-700">
              No savings goals yet.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Create your first goal to start tracking your savings.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {goals.map(goal => {
              const saved = Number(goal.saved || 0);
              const target = Number(goal.target_amount || 0);
              const progress = getProgress(goal);
              const isOpen = openId === goal.goal_id;

              return (
                <div
                  key={goal.goal_id}
                  className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm"
                >
                  <div className="p-5">

                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-800">
                          {goal.goal_name}
                        </h3>

                        {goal.target_date && (
                          <p className="mt-1 text-sm text-gray-500">
                            Target date: {formatDate(goal.target_date)}
                          </p>
                        )}

                        {goal.notes && (
                          <p className="mt-1 text-sm text-gray-500">
                            {goal.notes}
                          </p>
                        )}
                      </div>

                      <span
                        className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                          goal.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {goal.status === 'COMPLETED'
                          ? 'Completed'
                          : 'In Progress'}
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
                      <span className="text-gray-500">
                        Saved:{' '}
                        <strong className="text-emerald-700">
                          {peso(saved)}
                        </strong>
                      </span>

                      <span className="text-gray-500">
                        Target:{' '}
                        <strong className="text-gray-800">
                          {peso(target)}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-3 h-3 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="mt-2 flex justify-between text-xs text-gray-500">
                      <span>{progress.toFixed(1)}% completed</span>
                      <span>
                        {peso(Math.max(target - saved, 0))} remaining
                      </span>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => toggleContributions(goal.goal_id)}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
                      >
                        {isOpen ? 'Hide Contributions' : 'View Contributions'}
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteGoal(goal)}
                        className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                      >
                        Delete Goal
                      </button>
                    </div>

                  </div>

                  {/* CONTRIBUTIONS */}
                  {isOpen && (
                    <div className="border-t border-gray-100 bg-gray-50 p-5">

                      <div className="mb-4">
                        <h4 className="text-base font-semibold text-gray-800">
                          Contribution History
                        </h4>

                        <p className="text-sm text-gray-500">
                          Contributions for {goal.goal_name}
                        </p>
                      </div>

                      {/* ADD CONTRIBUTION */}
                      <form
                        onSubmit={addContribution}
                        className="mb-6 grid gap-3 md:grid-cols-2"
                      >

                        <div>
                          <label className="mb-1 block text-sm text-gray-600">
                            Contribution amount
                          </label>

                          <input
                            className="w-full rounded-lg border bg-white p-3"
                            type="number"
                            min="0.01"
                            step="0.01"
                            placeholder="Amount"
                            value={cForm.amount}
                            onChange={e =>
                              setCForm({
                                ...cForm,
                                amount: e.target.value,
                              })
                            }
                            required
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-sm text-gray-600">
                            Source account
                          </label>

                          <select
                            className="w-full rounded-lg border bg-white p-3"
                            value={cForm.source_account_id}
                            onChange={e =>
                              setCForm({
                                ...cForm,
                                source_account_id: e.target.value,
                              })
                            }
                            required
                          >
                            <option value="">
                              Select source account
                            </option>

                            {accounts
                              .filter(
                                account =>
                                  account.account_type !== 'SAVINGS'
                              )
                              .map(account => (
                                <option
                                  key={account.account_id}
                                  value={account.account_id}
                                >
                                  {account.name} — {peso(account.balance)}
                                </option>
                              ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-sm text-gray-600">
                            Destination Savings account
                          </label>

                          <select
                            className="w-full rounded-lg border bg-white p-3"
                            value={cForm.destination_account_id}
                            onChange={e =>
                              setCForm({
                                ...cForm,
                                destination_account_id: e.target.value,
                              })
                            }
                            required
                          >
                            <option value="">
                              Select Savings account
                            </option>

                            {savingsAccounts.map(account => (
                              <option
                                key={account.account_id}
                                value={account.account_id}
                              >
                                {account.name} — {peso(account.balance)}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-sm text-gray-600">
                            Contribution date
                          </label>

                          <input
                            className="w-full rounded-lg border bg-white p-3"
                            type="date"
                            value={cForm.contribution_date}
                            onChange={e =>
                              setCForm({
                                ...cForm,
                                contribution_date: e.target.value,
                              })
                            }
                            required
                          />
                        </div>

                        <input
                          className="rounded-lg border bg-white p-3 md:col-span-2"
                          placeholder="Notes (optional)"
                          value={cForm.notes}
                          onChange={e =>
                            setCForm({
                              ...cForm,
                              notes: e.target.value,
                            })
                          }
                        />

                        <button
                          type="submit"
                          disabled={savingsAccounts.length === 0}
                          className="rounded-lg bg-emerald-600 px-5 py-3 font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 md:col-span-2"
                        >
                          Transfer and Add Contribution
                        </button>

                      </form>

                      {/* CONTRIBUTION RECORDS */}
                      <div>
                        <h5 className="mb-3 text-sm font-semibold text-gray-700">
                          Previous Contributions
                        </h5>

                        {contribLoading ? (
                          <p className="text-sm text-gray-500">
                            Loading contribution history...
                          </p>
                        ) : contributions.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-gray-300 bg-white p-5 text-center">
                            <p className="text-sm text-gray-500">
                              No contributions recorded for this goal yet.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {contributions.map(contribution => (
                              <div
                                key={contribution.contribution_id}
                                className="flex flex-col justify-between gap-3 rounded-lg border border-gray-100 bg-white p-4 sm:flex-row sm:items-center"
                              >
                                <div>
                                  <p className="font-semibold text-emerald-700">
                                    {peso(contribution.amount)}
                                  </p>

                                  <p className="mt-1 text-sm text-gray-500">
                                    Contributed on{' '}
                                    {formatDate(contribution.contribution_date)}
                                  </p>

                                  <p className="mt-1 text-sm text-gray-500">
                                    From:{' '}
                                    {contribution.source_account_name || 'Not linked'}
                                  </p>

                                  <p className="text-sm text-gray-500">
                                    To:{' '}
                                    {contribution.destination_account_name || 'Not linked'}
                                  </p>

                                  {contribution.notes && (
                                    <p className="mt-1 text-sm text-gray-600">
                                      Note: {contribution.notes}
                                    </p>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    removeContribution(contribution)
                                  }
                                  disabled={
                                    !contribution.source_account_id ||
                                    !contribution.destination_account_id
                                  }
                                  title={
                                    !contribution.source_account_id ||
                                    !contribution.destination_account_id
                                      ? 'This older contribution has no linked accounts.'
                                      : 'Delete and reverse transfer'
                                  }
                                  className="w-fit rounded-lg border border-red-200 px-3 py-2 text-sm text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                  Delete
                                </button>

                              </div>
                            ))}
                          </div>
                        )}

                      </div>
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* DELETE CONFIRMATION MODAL */}
      <DeleteConfirmation
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.type === 'goal'
            ? 'Delete Savings Goal'
            : 'Delete Contribution'
        }
        message={
          deleteTarget?.type === 'goal'
            ? `Are you sure you want to delete the savings goal "${deleteTarget.item.goal_name}" and reverse all its linked account transfers? The Savings account must have enough balance to return the money.`
            : deleteTarget?.type === 'contribution'
              ? `Are you sure you want to delete this ${peso(deleteTarget.item.amount)} contribution and reverse its account transfer? The destination Savings account must still have enough balance.`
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
