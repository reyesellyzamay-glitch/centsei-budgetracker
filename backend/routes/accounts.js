
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

function validPeriod(startDate, endDate) {
  const validDate = date =>
    /^\d{4}-\d{2}-\d{2}$/.test(date || '') &&
    !Number.isNaN(Date.parse(`${date}T00:00:00`));

  return (
    validDate(startDate) &&
    validDate(endDate) &&
    startDate < endDate
  );
}

// Historical balance calculation.
// The opening balance is already included in accounts.opening_balance.
// The duplicate "Opening balance" transaction is excluded.
const historicalBalanceSQL = `
  a.opening_balance +
  COALESCE(
    (
      SELECT SUM(
        CASE
          WHEN t.transaction_type IN ('DEPOSIT', 'INCOME')
            THEN t.amount

          WHEN t.transaction_type IN ('WITHDRAWAL', 'EXPENSE')
            THEN -t.amount

          WHEN t.transaction_type = 'ADJUSTMENT'
            AND (
              LOWER(COALESCE(t.description, '')) LIKE '%transfer out%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%transfer to%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%transferred to%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%contribution out%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%reversal of%contribution%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%reversal of deleted savings contribution%'
            )
            THEN -t.amount

          WHEN t.transaction_type = 'ADJUSTMENT'
            AND (
              LOWER(COALESCE(t.description, '')) LIKE '%transfer in%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%transfer from%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%received from%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%contribution in%'
              OR LOWER(COALESCE(t.description, '')) LIKE '%refund from%contribution%'
            )
            THEN t.amount

          ELSE 0
        END
      )
      FROM account_transactions t
      WHERE t.account_id = a.account_id
        AND t.user_id = a.user_id
        AND t.transaction_date < LEAST(
          ?,
          DATE_ADD(CURDATE(), INTERVAL 1 DAY)
        )
        AND LOWER(TRIM(COALESCE(t.description, ''))) <> 'opening balance'
    ),
    0
  )
`;

// GET ALL ACCOUNTS
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    // No period supplied: return actual current balances.
    if (!startDate && !endDate) {
      const [accounts] = await db.query(
        `SELECT
           account_id,
           name,
           account_type,
           opening_balance,
           balance,
           balance AS actual_balance,
           created_at
         FROM accounts
         WHERE user_id = ?
         ORDER BY account_id ASC`,
        [userId]
      );

      return res.json({ accounts });
    }

    if (!validPeriod(startDate, endDate)) {
      return res.status(400).json({
        message: 'Invalid date period',
      });
    }

    const [accounts] = await db.query(
      `SELECT
         a.account_id,
         a.name,
         a.account_type,
         a.opening_balance,

         CASE
           WHEN ? > CURDATE() THEN 0
           ELSE (${historicalBalanceSQL})
         END AS balance,

         a.balance AS actual_balance,
         a.created_at

       FROM accounts a
       WHERE a.user_id = ?
       ORDER BY a.account_id ASC`,
      [startDate, endDate, userId]
    );

    return res.json({ accounts });
  } catch (error) {
    console.error('GET ACCOUNTS ERROR:', error);

    return res.status(500).json({
      message: 'Failed to retrieve accounts',
    });
  }
});

// GET ACCOUNT TRANSACTION HISTORY
router.get('/:id/transactions', async (req, res) => {
  const accountId = Number(req.params.id);
  const { startDate, endDate } = req.query;

  if (!Number.isInteger(accountId) || accountId <= 0) {
    return res.status(400).json({
      message: 'Invalid account',
    });
  }

  if (!validPeriod(startDate, endDate)) {
    return res.status(400).json({
      message: 'Invalid date period',
    });
  }

  try {
    const userId = req.user.id;

    const [accounts] = await db.query(
      `SELECT
         account_id,
         name,
         balance
       FROM accounts
       WHERE account_id = ? AND user_id = ?`,
      [accountId, userId]
    );

    if (!accounts.length) {
      return res.status(404).json({
        message: 'Account not found',
      });
    }

    const [transactions] = await db.query(
      `SELECT
         transaction_id,
         transaction_type,
         amount,
         description,
         DATE_FORMAT(transaction_date, '%Y-%m-%d') AS transaction_date,
         created_at
       FROM account_transactions
       WHERE account_id = ?
         AND user_id = ?
         AND ? <= CURDATE()
         AND transaction_date >= ?
         AND transaction_date < LEAST(
           ?,
           DATE_ADD(CURDATE(), INTERVAL 1 DAY)
         )
       ORDER BY transaction_date DESC, transaction_id DESC`,
      [
        accountId,
        userId,
        startDate,
        startDate,
        endDate,
      ]
    );

    return res.json({
      account: accounts[0],
      transactions,
    });
  } catch (error) {
    console.error('GET ACCOUNT HISTORY ERROR:', error);

    return res.status(500).json({
      message: 'Failed to retrieve transaction history',
    });
  }
});

// CREATE ACCOUNT
router.post('/', async (req, res) => {
  const { name, account_type, opening_balance } = req.body;

  const allowedTypes = [
    'ALLOWANCE',
    'EWALLET',
    'BANK',
    'CASH',
    'SAVINGS',
    'OTHER',
  ];

  const amount = Number(opening_balance ?? 0);

  if (!name || !name.trim()) {
    return res.status(400).json({
      message: 'Account name is required',
    });
  }

  if (!allowedTypes.includes(account_type)) {
    return res.status(400).json({
      message: 'Invalid account type',
    });
  }

  if (
    !Number.isFinite(amount) ||
    amount < 0 ||
    amount > 9999999999.99
  ) {
    return res.status(400).json({
      message: 'Invalid opening balance',
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.query(
      `INSERT INTO accounts
       (user_id, name, account_type, opening_balance, balance)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, name.trim(), account_type, amount, amount]
    );

    if (amount > 0) {
      await connection.query(
        `INSERT INTO account_transactions
         (account_id, user_id, transaction_type,
          amount, description, transaction_date)
         VALUES (?, ?, 'DEPOSIT', ?, 'Opening balance', CURDATE())`,
        [result.insertId, req.user.id, amount]
      );
    }

    await connection.commit();

    return res.status(201).json({
      message: 'Account created successfully',
      account: {
        account_id: result.insertId,
        name: name.trim(),
        account_type,
        opening_balance: amount,
        balance: amount,
        actual_balance: amount,
      },
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('CREATE ACCOUNT ERROR:', error);

    return res.status(500).json({
      message: 'Failed to create account',
    });
  } finally {
    if (connection) connection.release();
  }
});

// DELETE ACCOUNT
router.delete('/:id', async (req, res) => {
  const accountId = Number(req.params.id);

  if (!Number.isInteger(accountId) || accountId <= 0) {
    return res.status(400).json({
      message: 'Invalid account',
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [accounts] = await connection.query(
      `SELECT account_id, name, balance
       FROM accounts
       WHERE account_id = ? AND user_id = ?
       FOR UPDATE`,
      [accountId, req.user.id]
    );

    if (!accounts.length) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Account not found',
      });
    }

    if (Number(accounts[0].balance) !== 0) {
      await connection.rollback();

      return res.status(400).json({
        message: 'This account must have a zero balance before it can be deleted.',
      });
    }

    const [[usage]] = await connection.query(
      `SELECT
         (SELECT COUNT(*) FROM account_transactions
          WHERE account_id = ? AND user_id = ?) AS transaction_count,

         (SELECT COUNT(*) FROM income
          WHERE account_id = ? AND user_id = ?) AS income_count,

         (SELECT COUNT(*) FROM expenses
          WHERE account_id = ? AND user_id = ?) AS expense_count,

         (SELECT COUNT(*) FROM savings_contributions
          WHERE (source_account_id = ? OR destination_account_id = ?)
            AND user_id = ?) AS savings_count`,
      [
        accountId, req.user.id,
        accountId, req.user.id,
        accountId, req.user.id,
        accountId, accountId, req.user.id,
      ]
    );

    const hasHistory =
      Number(usage.transaction_count) > 0 ||
      Number(usage.income_count) > 0 ||
      Number(usage.expense_count) > 0 ||
      Number(usage.savings_count) > 0;

    if (hasHistory) {
      await connection.rollback();

      return res.status(409).json({
        message: 'This account has transaction history or linked financial records. It cannot be deleted because your records must be preserved.',
      });
    }

    await connection.query(
      `DELETE FROM accounts
       WHERE account_id = ? AND user_id = ?`,
      [accountId, req.user.id]
    );

    await connection.commit();

    return res.json({
      message: 'Account deleted successfully',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('DELETE ACCOUNT ERROR:', error);

    return res.status(500).json({
      message: 'Failed to delete account',
    });
  } finally {
    if (connection) connection.release();
  }
});

// DEPOSIT
router.post('/:id/deposit', async (req, res) => {
  const accountId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const description = String(
    req.body.description || 'Manual deposit'
  ).trim();

  if (!Number.isInteger(accountId) || accountId <= 0) {
    return res.status(400).json({
      message: 'Invalid account',
    });
  }

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 9999999999.99
  ) {
    return res.status(400).json({
      message: 'Enter a valid deposit amount',
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [accounts] = await connection.query(
      `SELECT account_id
       FROM accounts
       WHERE account_id = ? AND user_id = ?
       FOR UPDATE`,
      [accountId, req.user.id]
    );

    if (!accounts.length) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Account not found',
      });
    }

    await connection.query(
      `UPDATE accounts
       SET balance = balance + ?
       WHERE account_id = ? AND user_id = ?`,
      [amount, accountId, req.user.id]
    );

    await connection.query(
      `INSERT INTO account_transactions
       (account_id, user_id, transaction_type,
        amount, description, transaction_date)
       VALUES (?, ?, 'DEPOSIT', ?, ?, CURDATE())`,
      [
        accountId,
        req.user.id,
        amount,
        description || 'Manual deposit',
      ]
    );

    await connection.commit();

    return res.json({
      message: 'Deposit successful',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('DEPOSIT ERROR:', error);

    return res.status(500).json({
      message: 'Failed to deposit money',
    });
  } finally {
    if (connection) connection.release();
  }
});

// WITHDRAW
router.post('/:id/withdraw', async (req, res) => {
  const accountId = Number(req.params.id);
  const amount = Number(req.body.amount);
  const description = String(
    req.body.description || 'Manual withdrawal'
  ).trim();

  if (!Number.isInteger(accountId) || accountId <= 0) {
    return res.status(400).json({
      message: 'Invalid account',
    });
  }

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 9999999999.99
  ) {
    return res.status(400).json({
      message: 'Enter a valid withdrawal amount',
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [accounts] = await connection.query(
      `SELECT balance
       FROM accounts
       WHERE account_id = ? AND user_id = ?
       FOR UPDATE`,
      [accountId, req.user.id]
    );

    if (!accounts.length) {
      await connection.rollback();

      return res.status(404).json({
        message: 'Account not found',
      });
    }

    if (Number(accounts[0].balance) < amount) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Insufficient account balance',
      });
    }

    await connection.query(
      `UPDATE accounts
       SET balance = balance - ?
       WHERE account_id = ? AND user_id = ?`,
      [amount, accountId, req.user.id]
    );

    await connection.query(
      `INSERT INTO account_transactions
       (account_id, user_id, transaction_type,
        amount, description, transaction_date)
       VALUES (?, ?, 'WITHDRAWAL', ?, ?, CURDATE())`,
      [
        accountId,
        req.user.id,
        amount,
        description || 'Manual withdrawal',
      ]
    );

    await connection.commit();

    return res.json({
      message: 'Withdrawal successful',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('WITHDRAWAL ERROR:', error);

    return res.status(500).json({
      message: 'Failed to withdraw money',
    });
  } finally {
    if (connection) connection.release();
  }
});

// TRANSFER BETWEEN ACCOUNTS
router.post('/transfer', async (req, res) => {
  const sourceId = Number(
    req.body.from_account_id ?? req.body.source_account_id
  );

  const destinationId = Number(
    req.body.to_account_id ?? req.body.destination_account_id
  );

  const amount = Number(req.body.amount);

  const description = String(
    req.body.description || 'Account transfer'
  ).trim();

  if (
    !Number.isInteger(sourceId) ||
    !Number.isInteger(destinationId) ||
    sourceId <= 0 ||
    destinationId <= 0
  ) {
    return res.status(400).json({
      message: 'Select valid accounts',
    });
  }

  if (sourceId === destinationId) {
    return res.status(400).json({
      message: 'Source and destination accounts must be different',
    });
  }

  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 9999999999.99
  ) {
    return res.status(400).json({
      message: 'Enter a valid transfer amount',
    });
  }

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const ids = [sourceId, destinationId].sort((a, b) => a - b);

    const [lockedAccounts] = await connection.query(
      `SELECT account_id, balance
       FROM accounts
       WHERE account_id IN (?, ?)
         AND user_id = ?
       ORDER BY account_id
       FOR UPDATE`,
      [ids[0], ids[1], req.user.id]
    );

    if (lockedAccounts.length !== 2) {
      await connection.rollback();

      return res.status(404).json({
        message: 'One or both accounts were not found',
      });
    }

    const source = lockedAccounts.find(
      account => Number(account.account_id) === sourceId
    );

    if (Number(source.balance) < amount) {
      await connection.rollback();

      return res.status(400).json({
        message: 'Insufficient balance in the source account',
      });
    }

    await connection.query(
      `UPDATE accounts
       SET balance = balance - ?
       WHERE account_id = ? AND user_id = ?`,
      [amount, sourceId, req.user.id]
    );

    await connection.query(
      `UPDATE accounts
       SET balance = balance + ?
       WHERE account_id = ? AND user_id = ?`,
      [amount, destinationId, req.user.id]
    );

    await connection.query(
      `INSERT INTO account_transactions
       (account_id, user_id, transaction_type,
        amount, description, transaction_date)
       VALUES
       (?, ?, 'ADJUSTMENT', ?, ?, CURDATE()),
       (?, ?, 'ADJUSTMENT', ?, ?, CURDATE())`,
      [
        sourceId,
        req.user.id,
        amount,
        `${description || 'Account transfer'} - Transfer out`,

        destinationId,
        req.user.id,
        amount,
        `${description || 'Account transfer'} - Transfer in`,
      ]
    );

    await connection.commit();

    return res.json({
      message: 'Transfer successful',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('TRANSFER ERROR:', error);

    return res.status(500).json({
      message: 'Failed to transfer money',
    });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;
