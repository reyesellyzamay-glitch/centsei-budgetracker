
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../services/api';
import DeleteConfirmation from '../components/DeleteConfirmation';

const peso = amount =>
  '₱' + Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const formatDate = date => {
  if (!date) return '—';

  return new Date(`${String(date).slice(0, 10)}T00:00:00`)
    .toLocaleDateString('en-PH');
};

const toDateString = date => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

const addDays = (date, days) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const getPeriodDates = (period, referenceDate) => {
  const date = new Date(`${referenceDate}T00:00:00`);

  let start;
  let end;
  let label;

  if (period === 'WEEKLY') {
    start = new Date(date);

    const day = start.getDay();
    const difference = day === 0 ? -6 : 1 - day;

    start.setDate(start.getDate() + difference);
    end = addDays(start, 7);

    label = `${start.toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
    })} – ${addDays(end, -1).toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`;
  } else if (period === 'MONTHLY') {
    start = new Date(date.getFullYear(), date.getMonth(), 1);
    end = new Date(date.getFullYear(), date.getMonth() + 1, 1);

    label = start.toLocaleDateString('en-PH', {
      month: 'long',
      year: 'numeric',
    });
  } else {
    start = new Date(date.getFullYear(), 0, 1);
    end = new Date(date.getFullYear() + 1, 0, 1);

    label = String(date.getFullYear());
  }

  return {
    startDate: toDateString(start),
    endDate: toDateString(end),
    label,
  };
};

const movePeriod = (period, referenceDate, direction) => {
  const date = new Date(`${referenceDate}T00:00:00`);

  if (period === 'WEEKLY') {
    date.setDate(date.getDate() + direction * 7);
  } else if (period === 'MONTHLY') {
    date.setMonth(date.getMonth() + direction);
  } else {
    date.setFullYear(date.getFullYear() + direction);
  }

  return toDateString(date);
};

const getTransactionSign = transaction => {
  const type = String(
    transaction.transaction_type || ''
  ).toUpperCase();

  const description = String(
    transaction.description || ''
  ).toLowerCase();

  if (type === 'WITHDRAWAL' || type === 'EXPENSE') return -1;
  if (type === 'DEPOSIT' || type === 'INCOME') return 1;

  if (type === 'ADJUSTMENT') {
    if (
      description.includes('transfer out') ||
      description.includes('transfer to') ||
      description.includes('transferred to') ||
      description.includes('contribution out') ||
      (
        description.includes('reversal of') &&
        description.includes('contribution')
      )
    ) {
      return -1;
    }

    if (
      description.includes('transfer in') ||
      description.includes('transfer from') ||
      description.includes('received from') ||
      description.includes('contribution in') ||
      (
        description.includes('refund from') &&
        description.includes('contribution')
      )
    ) {
      return 1;
    }
  }

  return 1;
};

const modalOverlay =
  'fixed inset-0 z-[9999] flex min-h-screen h-screen w-screen items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]';

export default function Accounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // PERIOD FILTER
  const [period, setPeriod] = useState('WEEKLY');
  const [referenceDate, setReferenceDate] = useState(
    toDateString(new Date())
  );

  const { startDate, endDate, label } = getPeriodDates(
    period,
    referenceDate
  );

  // ACCOUNT FORM
  const [showForm, setShowForm] = useState(false);
  const [formType, setFormType] = useState('');
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');

  const [accountName, setAccountName] = useState('');
  const [accountType, setAccountType] = useState('CASH');
  const [openingBalance, setOpeningBalance] = useState('0');

  // HISTORY
  const [showHistory, setShowHistory] = useState(false);
  const [historyAccount, setHistoryAccount] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // TRANSFER
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferFrom, setTransferFrom] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDescription, setTransferDescription] = useState('');
  const [transferLoading, setTransferLoading] = useState(false);

  // DELETE
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // LOAD ACCOUNTS
  const loadAccounts = async () => {
    try {
      setLoading(true);

      const data = await api(
        `/accounts?startDate=${startDate}&endDate=${endDate}`
      );

      setAccounts(
        Array.isArray(data) ? data : data.accounts || []
      );

      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAccounts();
  }, [startDate, endDate]);

  // TOTAL HISTORICAL BALANCE FOR SELECTED PERIOD
  // account.balance is the historical closing balance returned by the backend.
  const totalPeriodBalance = accounts.reduce(
    (sum, account) => sum + Number(account.balance || 0),
    0
  );

  // FIND SELECTED TRANSFER ACCOUNTS
  const selectedSourceAccount = accounts.find(
    account => String(account.account_id) === transferFrom
  );

  const selectedDestinationAccount = accounts.find(
    account => String(account.account_id) === transferTo
  );

  // OPEN DEPOSIT / WITHDRAW FORM
  const openAction = (type, account) => {
    setFormType(type);
    setSelectedAccount(account);
    setAmount('');
    setDescription('');
    setMessage('');
    setError('');
    setShowForm(true);
  };

  const closeAction = () => {
    setShowForm(false);
    setSelectedAccount(null);
    setAmount('');
    setDescription('');
  };

  // DEPOSIT / WITHDRAW
  const submitAction = async e => {
    e.preventDefault();

    setMessage('');
    setError('');

    try {
      await api(
        `/accounts/${selectedAccount.account_id}/${formType}`,
        {
          method: 'POST',
          body: {
            amount: Number(amount),
            description: description.trim() || `Manual ${formType}`,
          },
        }
      );

      setMessage(
        `${formType.charAt(0).toUpperCase() + formType.slice(1)} successful.`
      );

      closeAction();
      await loadAccounts();
    } catch (err) {
      setError(err.message || `Failed to process ${formType}.`);
    }
  };

  // CREATE ACCOUNT
  const createAccount = async e => {
    e.preventDefault();

    setMessage('');
    setError('');

    try {
      await api('/accounts', {
        method: 'POST',
        body: {
          name: accountName.trim(),
          account_type: accountType,
          opening_balance: Number(openingBalance || 0),
        },
      });

      setMessage('Account created successfully.');

      setShowForm(false);
      setAccountName('');
      setAccountType('CASH');
      setOpeningBalance('0');

      await loadAccounts();
    } catch (err) {
      setError(err.message || 'Failed to create account.');
    }
  };

  // LOAD TRANSACTION HISTORY
  const loadHistory = async account => {
    if (!account) return;

    setHistoryLoading(true);
    setError('');

    try {
      const data = await api(
        `/accounts/${account.account_id}/transactions?startDate=${startDate}&endDate=${endDate}`
      );

      setHistory(
        Array.isArray(data) ? data : data.transactions || []
      );
    } catch (err) {
      setError(err.message || 'Failed to load transaction history.');
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const openHistory = account => {
    setHistoryAccount(account);
    setHistory([]);
    setShowHistory(true);
  };

  useEffect(() => {
    if (showHistory && historyAccount) {
      loadHistory(historyAccount);
    }
  }, [showHistory, historyAccount, startDate, endDate]);

  // DELETE ACCOUNT
  const deleteAccount = async () => {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError('');
    setMessage('');

    try {
      const result = await api(
        `/accounts/${deleteTarget.account_id}`,
        { method: 'DELETE' }
      );

      setMessage(result.message || 'Account deleted successfully.');
      setDeleteTarget(null);

      await loadAccounts();
    } catch (err) {
      setError(err.message || 'Unable to delete this account.');
    } finally {
      setDeleting(false);
    }
  };

  // TRANSFER
  const submitTransfer = async e => {
    e.preventDefault();

    setMessage('');
    setError('');

    if (!transferFrom || !transferTo) {
      setError('Please select both accounts.');
      return;
    }

    if (transferFrom === transferTo) {
      setError('Source and destination accounts must be different.');
      return;
    }

    const amountToTransfer = Number(transferAmount);
    const actualSourceBalance = Number(
      selectedSourceAccount?.actual_balance || 0
    );

    if (!Number.isFinite(amountToTransfer) || amountToTransfer <= 0) {
      setError('Enter a valid transfer amount.');
      return;
    }

    if (
      !selectedSourceAccount ||
      amountToTransfer > actualSourceBalance
    ) {
      setError('Insufficient balance in the source account.');
      return;
    }

    setTransferLoading(true);

    try {
      const result = await api('/accounts/transfer', {
        method: 'POST',
        body: {
          from_account_id: Number(transferFrom),
          to_account_id: Number(transferTo),
          amount: amountToTransfer,
          description: transferDescription.trim() || 'Account transfer',
        },
      });

      setMessage(result.message || 'Transfer successful.');

      setShowTransfer(false);
      setTransferFrom('');
      setTransferTo('');
      setTransferAmount('');
      setTransferDescription('');

      await loadAccounts();
    } catch (err) {
      setError(err.message || 'Transfer failed.');
    } finally {
      setTransferLoading(false);
    }
  };

  // CHANGE PERIOD
  const changePeriod = newPeriod => {
    setPeriod(newPeriod);
    setReferenceDate(toDateString(new Date()));
  };

  if (loading) {
    return (
      <div className="p-6 text-gray-500">
        Loading accounts...
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            My Accounts
          </h1>

          <p className="text-sm text-gray-500">
            Manage your cash, bank, e-wallet, and savings accounts.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setShowForm(true);
              setSelectedAccount(null);
              setMessage('');
              setError('');
            }}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white transition hover:bg-emerald-700"
          >
            + Add Account
          </button>

          <button
            type="button"
            onClick={() => {
              setShowTransfer(true);
              setMessage('');
              setError('');
            }}
            className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 font-medium text-emerald-700 transition hover:bg-emerald-100"
          >
            Transfer
          </button>
        </div>
      </div>

      {/* MESSAGES */}
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* PERIOD FILTER */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-500">
              Balance Period
            </p>

            <h2 className="mt-1 text-lg font-semibold text-gray-900">
              {label}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={period}
              onChange={e => changePeriod(e.target.value)}
              className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 outline-none focus:border-emerald-500"
            >
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="YEARLY">Yearly</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setReferenceDate(movePeriod(period, referenceDate, -1))
              }
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              ← Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setReferenceDate(movePeriod(period, referenceDate, 1))
              }
              className="rounded-xl border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Next →
            </button>

            <button
              type="button"
              onClick={() => setReferenceDate(toDateString(new Date()))}
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
            >
              Today
            </button>
          </div>
        </div>
      </div>

      {/* TOTAL BALANCE SUMMARY */}
      <div className="grid gap-4">
        <div className="rounded-2xl border border-emerald-100 bg-white p-6 shadow-sm">
          <p className="text-sm font-medium text-gray-500">
            Total Remaining Balance
          </p>

          <h2 className="mt-2 text-3xl font-bold text-emerald-700">
            {peso(totalPeriodBalance)}
          </h2>

          <p className="mt-1 text-xs text-gray-400">
            Combined account balances as of the end of {label}
          </p>
        </div>
      </div>

      {/* ACCOUNTS */}
      <div>
        <div className="mb-3">
          <h2 className="text-lg font-semibold text-gray-900">
            Your Accounts
          </h2>

          <p className="text-sm text-gray-500">
            Displays your remaining balance at the end of the selected period.
          </p>
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-200 bg-white p-10 text-center">
            <p className="font-medium text-gray-700">
              No accounts yet.
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Add your first account to start tracking your money.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {accounts.map(account => (
              <div
                key={account.account_id}
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-emerald-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      {account.name}
                    </h3>

                    <p className="mt-1 text-sm text-emerald-700">
                      {account.account_type}
                    </p>
                  </div>

                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                    Account #{account.account_id}
                  </span>
                </div>

                {/* HISTORICAL REMAINING BALANCE */}
                <div className="mt-5 rounded-xl bg-emerald-50 p-4">
                  <p className="text-sm text-emerald-700">
                    Remaining Balance
                  </p>

                  <p className="mt-1 text-2xl font-bold text-emerald-800">
                    {peso(account.balance)}
                  </p>

                  <p className="mt-1 text-xs text-emerald-700">
                    Balance as of the end of {label}
                  </p>
                </div>

                {/* ACTIONS */}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openAction('deposit', account)}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
                  >
                    Deposit
                  </button>

                  <button
                    type="button"
                    onClick={() => openAction('withdraw', account)}
                    className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-medium text-orange-700 transition hover:bg-orange-100"
                  >
                    Withdraw
                  </button>

                  <button
                    type="button"
                    onClick={() => openHistory(account)}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 transition hover:bg-emerald-100"
                  >
                    History
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(account)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ADD ACCOUNT MODAL */}
      {showForm && !selectedAccount && createPortal(
        <div className={modalOverlay}>
          <form
            onSubmit={createAccount}
            className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-xl font-semibold text-gray-900">
              Add Account
            </h2>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Account Name
              </label>

              <input
                required
                value={accountName}
                onChange={e => setAccountName(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
                placeholder="e.g. GCash, Cash, MariBank"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Account Type
              </label>

              <select
                value={accountType}
                onChange={e => setAccountType(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              >
                <option value="ALLOWANCE">Allowance</option>
                <option value="EWALLET">E-Wallet</option>
                <option value="BANK">Bank</option>
                <option value="CASH">Cash</option>
                <option value="SAVINGS">Savings</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Opening Balance
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={openingBalance}
                onChange={e => setOpeningBalance(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-gray-300 px-4 py-2.5 font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700"
              >
                Save Account
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* DEPOSIT / WITHDRAW MODAL */}
      {showForm && selectedAccount && createPortal(
        <div className={modalOverlay}>
          <form
            onSubmit={submitAction}
            className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <h2 className="text-xl font-semibold capitalize text-gray-900">
              {formType} - {selectedAccount.name}
            </h2>

            <p className="text-sm text-gray-500">
              Actual current balance: {peso(selectedAccount.actual_balance)}
            </p>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Amount
              </label>

              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>

              <input
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
                placeholder="Optional description"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeAction}
                className="rounded-xl border border-gray-300 px-4 py-2.5 font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700"
              >
                Confirm
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* TRANSFER MODAL */}
      {showTransfer && createPortal(
        <div className={modalOverlay}>
          <form
            onSubmit={submitTransfer}
            className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                Transfer Between Accounts
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Transfers use actual current account balances.
              </p>
            </div>

            {/* SOURCE ACCOUNT */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                From Account
              </label>

              <select
                required
                value={transferFrom}
                onChange={e => setTransferFrom(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              >
                <option value="">Select source account</option>

                {accounts.map(account => (
                  <option
                    key={account.account_id}
                    value={account.account_id}
                  >
                    {account.name} — {peso(account.actual_balance)}
                  </option>
                ))}
              </select>

              {selectedSourceAccount && (
                <p className="mt-2 text-sm font-medium text-emerald-700">
                  Actual available balance: {peso(selectedSourceAccount.actual_balance)}
                </p>
              )}
            </div>

            {/* DESTINATION ACCOUNT */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                To Account
              </label>

              <select
                required
                value={transferTo}
                onChange={e => setTransferTo(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              >
                <option value="">Select destination account</option>

                {accounts.map(account => (
                  <option
                    key={account.account_id}
                    value={account.account_id}
                    disabled={String(account.account_id) === transferFrom}
                  >
                    {account.name} — {peso(account.actual_balance)}
                  </option>
                ))}
              </select>

              {selectedDestinationAccount && (
                <p className="mt-2 text-sm text-gray-500">
                  Current balance: {peso(selectedDestinationAccount.actual_balance)}
                </p>
              )}
            </div>

            {/* TRANSFER AMOUNT */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Amount
              </label>

              <input
                required
                type="number"
                min="0.01"
                max={selectedSourceAccount?.actual_balance || undefined}
                step="0.01"
                value={transferAmount}
                onChange={e => setTransferAmount(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
              />

              {selectedSourceAccount &&
                Number(transferAmount) > Number(selectedSourceAccount.actual_balance) && (
                  <p className="mt-1 text-sm text-red-600">
                    Amount exceeds the available balance.
                  </p>
                )}
            </div>

            {/* DESCRIPTION */}
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Description
              </label>

              <input
                value={transferDescription}
                onChange={e => setTransferDescription(e.target.value)}
                className="w-full rounded-xl border border-gray-300 p-3 outline-none focus:border-emerald-500"
                placeholder="Optional description"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={transferLoading}
                onClick={() => setShowTransfer(false)}
                className="rounded-xl border border-gray-300 px-4 py-2.5 font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  transferLoading ||
                  !transferFrom ||
                  !transferTo ||
                  transferFrom === transferTo ||
                  !transferAmount ||
                  Number(transferAmount) <= 0 ||
                  Number(transferAmount) > Number(selectedSourceAccount?.actual_balance || 0)
                }
                className="rounded-xl bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {transferLoading ? 'Transferring...' : 'Transfer'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* TRANSACTION HISTORY MODAL */}
      {showHistory && createPortal(
        <div className={modalOverlay}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">
                  Transaction History
                </h2>

                <p className="text-sm text-emerald-700">
                  {historyAccount?.name}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  {label}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className="rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                Close
              </button>
            </div>

            {historyLoading ? (
              <p className="py-6 text-center text-gray-500">
                Loading transaction history...
              </p>
            ) : history.length === 0 ? (
              <p className="py-6 text-center text-gray-500">
                No transactions found for this period.
              </p>
            ) : (
              <div className="space-y-3">
                {history.map((transaction, index) => {
                  const sign = getTransactionSign(transaction);

                  return (
                    <div
                      key={transaction.transaction_id || index}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 p-4"
                    >
                      <div>
                        <p className="font-medium text-gray-900">
                          {transaction.description ||
                            transaction.transaction_type}
                        </p>

                        <p className="text-sm text-gray-500">
                          {transaction.transaction_type} ·{' '}
                          {formatDate(transaction.transaction_date)}
                        </p>
                      </div>

                      <p className={`font-semibold ${
                        sign < 0 ? 'text-red-600' : 'text-emerald-700'
                      }`}>
                        {sign < 0 ? '−' : '+'}
                        {peso(transaction.amount)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* DELETE CONFIRMATION */}
      <DeleteConfirmation
        open={Boolean(deleteTarget)}
        title="Delete Account"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"?`
            : ''
        }
        loading={deleting}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={deleteAccount}
      />

    </div>
  );
}
