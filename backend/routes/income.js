
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

// VALIDATE INCOME DETAILS
async function validate(body, userId) {
  const { title, amount, income_date, category_id, account_id } = body;

  if (!title || !title.trim()) {
    return 'Title is required';
  }

  const amt = Number(amount);

  if (!Number.isFinite(amt) || amt <= 0) {
    return 'Amount must be greater than 0';
  }

  if (amt > 999999999) {
    return 'Amount is too large';
  }

  if (!income_date || isNaN(Date.parse(income_date))) {
    return 'A valid date is required';
  }

  if (!category_id) {
    return 'Category is required';
  }

  if (!account_id) {
    return 'Please select a destination account';
  }

  const [cat] = await db.query(
    `SELECT 1 FROM categories
     WHERE category_id = ?
     AND user_id = ?
     AND category_type = 'INCOME'`,
    [category_id, userId]
  );

  if (!cat.length) {
    return 'Invalid income category';
  }

  const [account] = await db.query(
    `SELECT 1 FROM accounts
     WHERE account_id = ? AND user_id = ?`,
    [account_id, userId]
  );

  if (!account.length) {
    return 'Invalid destination account';
  }

  return null;
}

// GET ALL INCOME
router.get('/', async (req, res) => {
  try {
    const { search, category_id, from, to } = req.query;

    let sql = `
      SELECT
        i.income_id,
        i.title,
        i.amount,
        i.category_id,
        c.category_name,
        i.account_id,
        a.name AS account_name,
        DATE_FORMAT(i.income_date, '%Y-%m-%d') AS income_date,
        i.payment_method,
        i.notes
      FROM income i
      JOIN categories c ON c.category_id = i.category_id
      LEFT JOIN accounts a ON a.account_id = i.account_id
      WHERE i.user_id = ?
    `;

    const params = [req.user.id];

    if (search) {
      sql += ' AND i.title LIKE ?';
      params.push(`%${search}%`);
    }

    if (category_id) {
      sql += ' AND i.category_id = ?';
      params.push(category_id);
    }

    if (from) {
      sql += ' AND i.income_date >= ?';
      params.push(from);
    }

    if (to) {
      sql += ' AND i.income_date <= ?';
      params.push(to);
    }

    sql += ' ORDER BY i.income_date DESC, i.income_id DESC';

    const [rows] = await db.query(sql, params);

    res.json(rows);
  } catch (err) {
    console.error('GET INCOME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET SINGLE INCOME
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT
        i.income_id,
        i.title,
        i.amount,
        i.category_id,
        i.account_id,
        a.name AS account_name,
        DATE_FORMAT(i.income_date, '%Y-%m-%d') AS income_date,
        i.payment_method,
        i.notes
       FROM income i
       LEFT JOIN accounts a ON a.account_id = i.account_id
       WHERE i.income_id = ? AND i.user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('GET SINGLE INCOME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ADD INCOME
router.post('/', async (req, res) => {
  console.log('POST /income BODY:', req.body);
  const error = await validate(req.body, req.user.id);

  if (error) {
    return res.status(400).json({ message: error });
  }

  const {
    title,
    amount,
    income_date,
    category_id,
    account_id,
    payment_method,
    notes
  } = req.body;

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Lock the selected account
    const [accounts] = await connection.query(
      `SELECT account_id
       FROM accounts
       WHERE account_id = ? AND user_id = ?
       FOR UPDATE`,
      [account_id, req.user.id]
    );

    if (!accounts.length) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Invalid destination account'
      });
    }

    // Save income
    const [result] = await connection.query(
      `INSERT INTO income
        (user_id, category_id, title, amount, income_date,
         account_id, payment_method, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        category_id,
        title.trim(),
        amount,
        income_date,
        account_id,
        payment_method || null,
        notes || null
      ]
    );

    // Add money to account
    await connection.query(
      `UPDATE accounts
       SET balance = balance + ?
       WHERE account_id = ? AND user_id = ?`,
      [amount, account_id, req.user.id]
    );

    // Record account transaction
    await connection.query(
      `INSERT INTO account_transactions
        (account_id, user_id, transaction_type, amount,
         description, transaction_date)
       VALUES (?, ?, 'INCOME', ?, ?, ?)`,
      [
        account_id,
        req.user.id,
        amount,
        `Income: ${title.trim()}`,
        income_date
      ]
    );

    await connection.commit();

    res.status(201).json({
      message: 'Income added and account balance updated',
      income_id: result.insertId
    });
  } catch (err) {
    await connection.rollback();
    console.error('ADD INCOME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    connection.release();
  }
});

// UPDATE INCOME
router.put('/:id', async (req, res) => {
  const error = await validate(req.body, req.user.id);

  if (error) {
    return res.status(400).json({ message: error });
  }

  const {
    title,
    amount,
    income_date,
    category_id,
    account_id,
    payment_method,
    notes
  } = req.body;

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Lock existing income record
    const [oldRows] = await connection.query(
      `SELECT income_id, amount, account_id
       FROM income
       WHERE income_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!oldRows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Not found' });
    }

    const oldIncome = oldRows[0];
    const oldAmount = Number(oldIncome.amount);
    const newAmount = Number(amount);
    const oldAccountId = oldIncome.account_id;

    // Lock the old and new accounts in a consistent order
    const accountIds = [...new Set(
      [oldAccountId, Number(account_id)].filter(Boolean).map(Number)
    )].sort((a, b) => a - b);

    const placeholders = accountIds.map(() => '?').join(',');

    const [accounts] = await connection.query(
      `SELECT account_id, balance
       FROM accounts
       WHERE user_id = ?
       AND account_id IN (${placeholders})
       ORDER BY account_id
       FOR UPDATE`,
      [req.user.id, ...accountIds]
    );

    if (
      accounts.length !== accountIds.length ||
      !accounts.some(a => Number(a.account_id) === Number(account_id))
    ) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Invalid destination account'
      });
    }

    const oldAccount = oldAccountId
      ? accounts.find(a => Number(a.account_id) === Number(oldAccountId))
      : null;

    const newAccount = accounts.find(
      a => Number(a.account_id) === Number(account_id)
    );

    // Check whether reversing the old income is safe
    if (oldAccount && Number(oldAccount.account_id) === Number(account_id)) {
      const difference = newAmount - oldAmount;

      if (difference < 0 && Number(oldAccount.balance) < Math.abs(difference)) {
        await connection.rollback();
        return res.status(400).json({
          message: 'Cannot reduce this income because the money has already been spent.'
        });
      }
    } else if (oldAccount && Number(oldAccount.balance) < oldAmount) {
      await connection.rollback();
      return res.status(400).json({
        message: 'Cannot move this income because the original account no longer has enough balance.'
      });
    }

    // Reverse the previous income from its original account
    if (oldAccount) {
      await connection.query(
        `UPDATE accounts
         SET balance = balance - ?
         WHERE account_id = ? AND user_id = ?`,
        [oldAmount, oldAccountId, req.user.id]
      );

      await connection.query(
        `INSERT INTO account_transactions
          (account_id, user_id, transaction_type, amount,
           description, transaction_date)
         VALUES (?, ?, 'WITHDRAWAL', ?, ?, CURDATE())`,
        [
          oldAccountId,
          req.user.id,
          oldAmount,
          `Reversal of edited income #${req.params.id}`
        ]
      );
    }

    // Add the updated income to the selected account
    await connection.query(
      `UPDATE accounts
       SET balance = balance + ?
       WHERE account_id = ? AND user_id = ?`,
      [newAmount, account_id, req.user.id]
    );

    await connection.query(
      `INSERT INTO account_transactions
        (account_id, user_id, transaction_type, amount,
         description, transaction_date)
       VALUES (?, ?, 'INCOME', ?, ?, ?)`,
      [
        account_id,
        req.user.id,
        newAmount,
        `Updated income: ${title.trim()}`,
        income_date
      ]
    );

    // Update income record
    await connection.query(
      `UPDATE income
       SET category_id = ?,
           title = ?,
           amount = ?,
           income_date = ?,
           account_id = ?,
           payment_method = ?,
           notes = ?
       WHERE income_id = ? AND user_id = ?`,
      [
        category_id,
        title.trim(),
        amount,
        income_date,
        account_id,
        payment_method || null,
        notes || null,
        req.params.id,
        req.user.id
      ]
    );

    await connection.commit();

    res.json({
      message: 'Income updated and account balance synchronized'
    });
  } catch (err) {
    await connection.rollback();
    console.error('UPDATE INCOME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    connection.release();
  }
});

// DELETE INCOME
router.delete('/:id', async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Lock income record
    const [rows] = await connection.query(
      `SELECT income_id, amount, account_id
       FROM income
       WHERE income_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      await connection.rollback();
      return res.status(404).json({ message: 'Not found' });
    }

    const income = rows[0];

    // Reverse money from its account, if it has one
    if (income.account_id) {
      const [accounts] = await connection.query(
        `SELECT balance
         FROM accounts
         WHERE account_id = ? AND user_id = ?
         FOR UPDATE`,
        [income.account_id, req.user.id]
      );

      if (!accounts.length) {
        await connection.rollback();
        return res.status(400).json({
          message: 'The original account could not be found.'
        });
      }

      if (Number(accounts[0].balance) < Number(income.amount)) {
        await connection.rollback();
        return res.status(400).json({
          message: 'Cannot delete this income because the money has already been spent.'
        });
      }

      await connection.query(
        `UPDATE accounts
         SET balance = balance - ?
         WHERE account_id = ? AND user_id = ?`,
        [income.amount, income.account_id, req.user.id]
      );

      await connection.query(
        `INSERT INTO account_transactions
          (account_id, user_id, transaction_type, amount,
           description, transaction_date)
         VALUES (?, ?, 'WITHDRAWAL', ?, ?, CURDATE())`,
        [
          income.account_id,
          req.user.id,
          income.amount,
          `Reversal of deleted income #${req.params.id}`
        ]
      );
    }

    // Delete income record
    await connection.query(
      `DELETE FROM income
       WHERE income_id = ? AND user_id = ?`,
      [req.params.id, req.user.id]
    );

    await connection.commit();

    res.json({
      message: 'Income deleted and account balance synchronized'
    });
  } catch (err) {
    await connection.rollback();
    console.error('DELETE INCOME ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    connection.release();
  }
});

module.exports = router;
