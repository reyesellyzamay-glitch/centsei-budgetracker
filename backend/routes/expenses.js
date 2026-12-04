
const express = require('express');
const router = express.Router();

const db = require('../config/db');
const auth = require('../middleware/auth');

router.use(auth);

// VALIDATE EXPENSE INPUT
async function validate(body, userId) {
  const {
    title,
    amount,
    category_id,
    expense_date,
    account_id,
  } = body;

  if (!title || !title.trim()) {
    return 'Expense title is required';
  }

  if (
    amount === undefined ||
    amount === null ||
    amount === '' ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  ) {
    return 'Enter a valid expense amount';
  }

  if (!expense_date || !/^\d{4}-\d{2}-\d{2}$/.test(String(expense_date))) {
    return 'Enter a valid expense date in YYYY-MM-DD format';
  }

  if (!category_id) {
    return 'Please select a category';
  }

  if (!account_id) {
    return 'Please select an account';
  }

  const [categories] = await db.query(
    `SELECT category_id
     FROM categories
     WHERE category_id = ?
       AND user_id = ?
       AND category_type = 'EXPENSE'`,
    [category_id, userId]
  );

  if (!categories.length) {
    return 'Invalid expense category';
  }

  const [accounts] = await db.query(
    `SELECT account_id
     FROM accounts
     WHERE account_id = ?
       AND user_id = ?`,
    [account_id, userId]
  );

  if (!accounts.length) {
    return 'Invalid account';
  }

  return null;
}

// GET ALL EXPENSES
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      search,
      category_id,
      from,
      to,
    } = req.query;

    let sql = `
      SELECT
        e.expense_id,
        e.user_id,
        e.title,
        e.amount,
        e.category_id,
        c.category_name AS category_name,
        e.account_id,
        a.name AS account_name,
        DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expense_date,
        e.payment_method,
        e.notes,
        e.created_at
      FROM expenses e
      LEFT JOIN categories c
        ON e.category_id = c.category_id
      LEFT JOIN accounts a
        ON e.account_id = a.account_id
      WHERE e.user_id = ?
    `;

    const params = [userId];

    if (search) {
      sql += `
        AND (
          e.title LIKE ?
          OR e.notes LIKE ?
          OR c.category_name LIKE ?
          OR e.payment_method LIKE ?
        )
      `;

      const keyword = `%${search}%`;

      params.push(keyword, keyword, keyword, keyword);
    }

    if (category_id) {
      sql += ` AND e.category_id = ?`;
      params.push(category_id);
    }

    if (from) {
      sql += ` AND e.expense_date >= ?`;
      params.push(from);
    }

    if (to) {
      sql += ` AND e.expense_date <= ?`;
      params.push(to);
    }

    sql += `
      ORDER BY e.expense_date DESC, e.expense_id DESC
    `;

    const [expenses] = await db.query(sql, params);

    res.json(expenses);
  } catch (error) {
    console.error('GET EXPENSES ERROR:', error);

    res.status(500).json({
      message: 'Failed to retrieve expenses',
    });
  }
});

// GET ONE EXPENSE
router.get('/:id', async (req, res) => {
  try {
    const userId = req.user.id;
    const expenseId = req.params.id;

    const [expenses] = await db.query(
      `
      SELECT
        e.expense_id,
        e.user_id,
        e.title,
        e.amount,
        e.category_id,
        c.category_name AS category_name,
        e.account_id,
        a.name AS account_name,
        DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS expense_date,
        e.payment_method,
        e.notes,
        e.created_at
      FROM expenses e
      LEFT JOIN categories c
        ON e.category_id = c.category_id
      LEFT JOIN accounts a
        ON e.account_id = a.account_id
      WHERE e.expense_id = ?
        AND e.user_id = ?
      `,
      [expenseId, userId]
    );

    if (!expenses.length) {
      return res.status(404).json({
        message: 'Expense not found',
      });
    }

    res.json(expenses[0]);
  } catch (error) {
    console.error('GET EXPENSE ERROR:', error);

    res.status(500).json({
      message: 'Failed to retrieve expense',
    });
  }
});

// CREATE EXPENSE
router.post('/', async (req, res) => {
  let connection;

  try {
    connection = await db.getConnection();

    const userId = req.user.id;

    const {
      title,
      amount,
      category_id,
      account_id,
      expense_date,
      payment_method,
      notes,
    } = req.body;

    const validationError = await validate(req.body, userId);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const expenseAmount = Number(amount);

    await connection.beginTransaction();

    const [accounts] = await connection.query(
      `
      SELECT account_id, balance
      FROM accounts
      WHERE account_id = ?
        AND user_id = ?
      FOR UPDATE
      `,
      [account_id, userId]
    );

    if (!accounts.length) {
      throw new Error('Account not found');
    }

    if (Number(accounts[0].balance) < expenseAmount) {
      throw new Error('Insufficient account balance');
    }

    const [result] = await connection.query(
      `
      INSERT INTO expenses (
        user_id,
        title,
        amount,
        category_id,
        account_id,
        expense_date,
        payment_method,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        userId,
        title.trim(),
        expenseAmount,
        category_id,
        account_id,
        expense_date,
        payment_method || null,
        notes || null,
      ]
    );

    await connection.query(
      `
      UPDATE accounts
      SET balance = balance - ?
      WHERE account_id = ?
        AND user_id = ?
      `,
      [expenseAmount, account_id, userId]
    );

    await connection.query(
      `
      INSERT INTO account_transactions (
        account_id,
        user_id,
        transaction_type,
        amount,
        description,
        transaction_date
      )
      VALUES (?, ?, 'EXPENSE', ?, ?, ?)
      `,
      [
        account_id,
        userId,
        expenseAmount,
        `Expense: ${title.trim()}`,
        expense_date,
      ]
    );

    await connection.commit();

    res.status(201).json({
      message: 'Expense created',
      expense_id: result.insertId,
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('CREATE EXPENSE ERROR:', error);

    res.status(
      error.message === 'Insufficient account balance' ? 400 : 500
    ).json({
      message: error.message || 'Failed to create expense',
    });
  } finally {
    if (connection) connection.release();
  }
});

// UPDATE EXPENSE
router.put('/:id', async (req, res) => {
  let connection;

  try {
    connection = await db.getConnection();

    const userId = req.user.id;
    const expenseId = req.params.id;

    const {
      title,
      amount,
      category_id,
      account_id,
      expense_date,
      payment_method,
      notes,
    } = req.body;

    const validationError = await validate(req.body, userId);

    if (validationError) {
      return res.status(400).json({
        message: validationError,
      });
    }

    const newAmount = Number(amount);
    const newAccountId = Number(account_id);

    await connection.beginTransaction();

    const [oldExpenses] = await connection.query(
      `
      SELECT
        expense_id,
        title,
        amount,
        account_id,
        DATE_FORMAT(expense_date, '%Y-%m-%d') AS expense_date
      FROM expenses
      WHERE expense_id = ?
        AND user_id = ?
      FOR UPDATE
      `,
      [expenseId, userId]
    );

    if (!oldExpenses.length) {
      throw new Error('Expense not found');
    }

    const oldExpense = oldExpenses[0];

    const oldAmount = Number(oldExpense.amount);
    const oldAccountId = oldExpense.account_id
      ? Number(oldExpense.account_id)
      : null;

    const accountIds = [
      ...new Set(
        [oldAccountId, newAccountId].filter(Boolean)
      ),
    ].sort((a, b) => a - b);

    const placeholders = accountIds.map(() => '?').join(',');

    const [lockedAccounts] = await connection.query(
      `
      SELECT account_id, balance
      FROM accounts
      WHERE user_id = ?
        AND account_id IN (${placeholders})
      ORDER BY account_id
      FOR UPDATE
      `,
      [userId, ...accountIds]
    );

    const accountMap = new Map(
      lockedAccounts.map(account => [
        Number(account.account_id),
        account,
      ])
    );

    const newAccount = accountMap.get(newAccountId);

    if (!newAccount) {
      throw new Error('Selected account not found');
    }

    if (oldAccountId && !accountMap.has(oldAccountId)) {
      throw new Error('Original account not found');
    }

    const availableBalance =
      Number(newAccount.balance) +
      (oldAccountId === newAccountId ? oldAmount : 0);

    if (availableBalance < newAmount) {
      throw new Error('Insufficient account balance');
    }

    // Restore the original amount.
    if (oldAccountId) {
      await connection.query(
        `
        UPDATE accounts
        SET balance = balance + ?
        WHERE account_id = ?
          AND user_id = ?
        `,
        [oldAmount, oldAccountId, userId]
      );
    }

    // Deduct the new amount.
    await connection.query(
      `
      UPDATE accounts
      SET balance = balance - ?
      WHERE account_id = ?
        AND user_id = ?
      `,
      [newAmount, newAccountId, userId]
    );

    // Find the existing transaction.
    let existingTransaction = [];

    if (oldAccountId) {
      [existingTransaction] = await connection.query(
        `
        SELECT transaction_id
        FROM account_transactions
        WHERE account_id = ?
          AND user_id = ?
          AND transaction_type = 'EXPENSE'
          AND amount = ?
          AND DATE(transaction_date) = ?
          AND description IN (?, ?)
        ORDER BY transaction_id DESC
        LIMIT 1
        FOR UPDATE
        `,
        [
          oldAccountId,
          userId,
          oldAmount,
          oldExpense.expense_date,
          `Expense: ${oldExpense.title}`,
          `Updated expense: ${oldExpense.title}`,
        ]
      );
    }

    if (existingTransaction.length) {
      await connection.query(
        `
        UPDATE account_transactions
        SET
          account_id = ?,
          amount = ?,
          description = ?,
          transaction_date = ?
        WHERE transaction_id = ?
          AND user_id = ?
        `,
        [
          newAccountId,
          newAmount,
          `Expense: ${title.trim()}`,
          expense_date,
          existingTransaction[0].transaction_id,
          userId,
        ]
      );
    } else {
      await connection.query(
        `
        INSERT INTO account_transactions (
          account_id,
          user_id,
          transaction_type,
          amount,
          description,
          transaction_date
        )
        VALUES (?, ?, 'EXPENSE', ?, ?, ?)
        `,
        [
          newAccountId,
          userId,
          newAmount,
          `Expense: ${title.trim()}`,
          expense_date,
        ]
      );
    }

    await connection.query(
      `
      UPDATE expenses
      SET
        title = ?,
        amount = ?,
        category_id = ?,
        account_id = ?,
        expense_date = ?,
        payment_method = ?,
        notes = ?
      WHERE expense_id = ?
        AND user_id = ?
      `,
      [
        title.trim(),
        newAmount,
        category_id,
        newAccountId,
        expense_date,
        payment_method || null,
        notes || null,
        expenseId,
        userId,
      ]
    );

    await connection.commit();

    res.json({
      message: 'Expense updated successfully',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('UPDATE EXPENSE ERROR:', error);

    const clientErrors = [
      'Expense not found',
      'Account not found',
      'Original account not found',
      'Selected account not found',
      'Insufficient account balance',
    ];

    res.status(
      clientErrors.includes(error.message) ? 400 : 500
    ).json({
      message: error.message || 'Failed to update expense',
    });
  } finally {
    if (connection) connection.release();
  }
});

// DELETE EXPENSE
router.delete('/:id', async (req, res) => {
  let connection;

  try {
    connection = await db.getConnection();

    const userId = req.user.id;
    const expenseId = req.params.id;

    await connection.beginTransaction();

    const [expenses] = await connection.query(
      `
      SELECT
        expense_id,
        amount,
        account_id
      FROM expenses
      WHERE expense_id = ?
        AND user_id = ?
      FOR UPDATE
      `,
      [expenseId, userId]
    );

    if (!expenses.length) {
      throw new Error('Expense not found');
    }

    const expense = expenses[0];
    const amount = Number(expense.amount);

    if (expense.account_id) {
      const [accounts] = await connection.query(
        `
        SELECT account_id
        FROM accounts
        WHERE account_id = ?
          AND user_id = ?
        FOR UPDATE
        `,
        [expense.account_id, userId]
      );

      if (accounts.length) {
        await connection.query(
          `
          UPDATE accounts
          SET balance = balance + ?
          WHERE account_id = ?
            AND user_id = ?
          `,
          [amount, expense.account_id, userId]
        );

        await connection.query(
          `
          INSERT INTO account_transactions (
            account_id,
            user_id,
            transaction_type,
            amount,
            description,
            transaction_date
          )
          VALUES (?, ?, 'DEPOSIT', ?, ?, CURDATE())
          `,
          [
            expense.account_id,
            userId,
            amount,
            `Refund of deleted expense #${expenseId}`,
          ]
        );
      }
    }

    await connection.query(
      `
      DELETE FROM expenses
      WHERE expense_id = ?
        AND user_id = ?
      `,
      [expenseId, userId]
    );

    await connection.commit();

    res.json({
      message: 'Expense deleted successfully',
    });
  } catch (error) {
    if (connection) await connection.rollback();

    console.error('DELETE EXPENSE ERROR:', error);

    res.status(
      error.message === 'Expense not found' ? 404 : 500
    ).json({
      message: error.message || 'Failed to delete expense',
    });
  } finally {
    if (connection) connection.release();
  }
});

module.exports = router;