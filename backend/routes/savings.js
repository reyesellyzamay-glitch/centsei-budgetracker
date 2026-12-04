
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

function validateGoal(body) {
  const { goal_name, target_amount, target_date } = body;

  if (!goal_name || !goal_name.trim()) return 'Goal name is required';

  const target = Number(target_amount);

  if (!Number.isFinite(target) || target <= 0)
    return 'Target must be greater than 0';

  if (target > 999999999) return 'Target is too large';

  if (target_date && isNaN(Date.parse(target_date)))
    return 'Invalid target date';

  return null;
}

async function refreshStatus(connection, goalId, userId) {
  const [[goal]] = await connection.query(
    `SELECT g.target_amount,
       COALESCE((
         SELECT SUM(amount)
         FROM savings_contributions
         WHERE goal_id = g.goal_id
       ), 0) AS saved
     FROM savings_goals g
     WHERE g.goal_id = ? AND g.user_id = ?`,
    [goalId, userId]
  );

  if (!goal) return;

  const status =
    Number(goal.saved) >= Number(goal.target_amount)
      ? 'COMPLETED'
      : 'ACTIVE';

  await connection.query(
    'UPDATE savings_goals SET status = ? WHERE goal_id = ? AND user_id = ?',
    [status, goalId, userId]
  );
}

async function lockAccounts(connection, accountIds, userId) {
  const ids = [...new Set(accountIds.map(Number))].sort((a, b) => a - b);

  if (!ids.length) return [];

  const placeholders = ids.map(() => '?').join(',');

  const [accounts] = await connection.query(
    `SELECT account_id, name, account_type, balance
     FROM accounts
     WHERE user_id = ? AND account_id IN (${placeholders})
     ORDER BY account_id
     FOR UPDATE`,
    [userId, ...ids]
  );

  if (accounts.length !== ids.length) {
    throw new Error('One or more selected accounts were not found.');
  }

  return accounts;
}

async function recordAdjustment(
  connection,
  accountId,
  userId,
  amount,
  description,
  date
) {
  await connection.query(
    `INSERT INTO account_transactions
      (account_id, user_id, transaction_type, amount, description, transaction_date)
     VALUES (?, ?, 'ADJUSTMENT', ?, ?, ?)`,
    [accountId, userId, amount, description, date]
  );
}

// LIST GOALS
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT g.goal_id, g.goal_name, g.target_amount, g.notes, g.status,
              DATE_FORMAT(g.target_date, '%Y-%m-%d') AS target_date,
              COALESCE((
                SELECT SUM(c.amount)
                FROM savings_contributions c
                WHERE c.goal_id = g.goal_id
              ), 0) AS saved
       FROM savings_goals g
       WHERE g.user_id = ?
       ORDER BY g.status, g.goal_id DESC`,
      [req.user.id]
    );

    res.json(rows);
  } catch (err) {
    console.error('LIST SAVINGS ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// CREATE GOAL
router.post('/', async (req, res) => {
  try {
    const error = validateGoal(req.body);
    if (error) return res.status(400).json({ message: error });

    const { goal_name, target_amount, target_date, notes } = req.body;

    const [result] = await db.query(
      `INSERT INTO savings_goals
        (user_id, goal_name, target_amount, target_date, notes)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.user.id,
        goal_name.trim(),
        Number(target_amount),
        target_date || null,
        notes || null
      ]
    );

    res.status(201).json({ goal_id: result.insertId });
  } catch (err) {
    console.error('CREATE SAVINGS GOAL ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// UPDATE GOAL
router.put('/:id', async (req, res) => {
  try {
    const error = validateGoal(req.body);
    if (error) return res.status(400).json({ message: error });

    const { goal_name, target_amount, target_date, notes } = req.body;

    const [result] = await db.query(
      `UPDATE savings_goals
       SET goal_name = ?, target_amount = ?, target_date = ?, notes = ?
       WHERE goal_id = ? AND user_id = ?`,
      [
        goal_name.trim(),
        Number(target_amount),
        target_date || null,
        notes || null,
        req.params.id,
        req.user.id
      ]
    );

    if (!result.affectedRows)
      return res.status(404).json({ message: 'Goal not found' });

    const connection = await db.getConnection();

    try {
      await connection.beginTransaction();
      await refreshStatus(connection, req.params.id, req.user.id);
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }

    res.json({ message: 'Updated' });
  } catch (err) {
    console.error('UPDATE SAVINGS GOAL ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE GOAL AND REVERSE ALL ITS TRANSFERS
router.delete('/:id', async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [[goal]] = await connection.query(
      `SELECT goal_id
       FROM savings_goals
       WHERE goal_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!goal) {
      await connection.rollback();
      return res.status(404).json({ message: 'Goal not found' });
    }

    const [contributions] = await connection.query(
      `SELECT contribution_id, amount, contribution_date,
              source_account_id, destination_account_id
       FROM savings_contributions
       WHERE goal_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    const linked = contributions.filter(
      c => c.source_account_id && c.destination_account_id
    );

    const accountIds = linked.flatMap(c => [
      c.source_account_id,
      c.destination_account_id
    ]);

    const accounts = await lockAccounts(
      connection,
      accountIds,
      req.user.id
    );

    const balanceChanges = new Map();

    for (const contribution of linked) {
      const amount = Number(contribution.amount);
      const sourceId = Number(contribution.source_account_id);
      const destinationId = Number(contribution.destination_account_id);

      balanceChanges.set(
        sourceId,
        (balanceChanges.get(sourceId) || 0) + amount
      );

      balanceChanges.set(
        destinationId,
        (balanceChanges.get(destinationId) || 0) - amount
      );
    }

    for (const account of accounts) {
      const newBalance =
        Number(account.balance) +
        (balanceChanges.get(Number(account.account_id)) || 0);

      if (newBalance < -0.001) {
        throw new Error(
          `Cannot delete this goal because ${account.name} no longer has enough money to reverse its transfers.`
        );
      }
    }

    for (const account of accounts) {
      const change =
        balanceChanges.get(Number(account.account_id)) || 0;

      if (change !== 0) {
        await connection.query(
          'UPDATE accounts SET balance = balance + ? WHERE account_id = ? AND user_id = ?',
          [change, account.account_id, req.user.id]
        );
      }
    }

    for (const contribution of linked) {
      const amount = Number(contribution.amount);
      const date = contribution.contribution_date;

      await recordAdjustment(
        connection,
        contribution.source_account_id,
        req.user.id,
        amount,
        `Savings goal deleted - refund from contribution #${contribution.contribution_id}`,
        date
      );

      await recordAdjustment(
        connection,
        contribution.destination_account_id,
        req.user.id,
        amount,
        `Savings goal deleted - reversal of contribution #${contribution.contribution_id}`,
        date
      );
    }

    await connection.query(
      'DELETE FROM savings_goals WHERE goal_id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );

    await connection.commit();

    res.json({
      message: 'Goal deleted and linked transfers reversed.'
    });
  } catch (err) {
    await connection.rollback();
    console.error('DELETE SAVINGS GOAL ERROR:', err);

    res.status(400).json({
      message: err.message || 'Failed to delete savings goal.'
    });
  } finally {
    connection.release();
  }
});

// LIST CONTRIBUTIONS
router.get('/:id/contributions', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT c.contribution_id, c.amount, c.notes,
              c.source_account_id, c.destination_account_id,
              sa.name AS source_account_name,
              da.name AS destination_account_name,
              DATE_FORMAT(c.contribution_date, '%Y-%m-%d') AS contribution_date
       FROM savings_contributions c
       LEFT JOIN accounts sa ON sa.account_id = c.source_account_id
       LEFT JOIN accounts da ON da.account_id = c.destination_account_id
       WHERE c.goal_id = ? AND c.user_id = ?
       ORDER BY c.contribution_date DESC, c.contribution_id DESC`,
      [req.params.id, req.user.id]
    );

    res.json(rows);
  } catch (err) {
    console.error('LIST CONTRIBUTIONS ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ADD CONTRIBUTION - TRANSFER BETWEEN ACCOUNTS
router.post('/:id/contributions', async (req, res) => {
  const connection = await db.getConnection();

  try {
    const {
      amount,
      contribution_date,
      notes,
      source_account_id,
      destination_account_id
    } = req.body;

    const amt = Number(amount);
    const sourceId = Number(source_account_id);
    const destinationId = Number(destination_account_id);

    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({
        message: 'Amount must be greater than 0'
      });
    }

    if (!contribution_date || isNaN(Date.parse(contribution_date))) {
      return res.status(400).json({
        message: 'A valid date is required'
      });
    }

    if (!Number.isInteger(sourceId) || sourceId <= 0 ||
        !Number.isInteger(destinationId) || destinationId <= 0) {
      return res.status(400).json({
        message: 'Please select both source and Savings accounts.'
      });
    }

    if (sourceId === destinationId) {
      return res.status(400).json({
        message: 'Source and destination accounts must be different.'
      });
    }

    await connection.beginTransaction();

    const [[goal]] = await connection.query(
      `SELECT goal_id
       FROM savings_goals
       WHERE goal_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.id, req.user.id]
    );

    if (!goal) {
      await connection.rollback();
      return res.status(404).json({ message: 'Goal not found' });
    }

    const accounts = await lockAccounts(
      connection,
      [sourceId, destinationId],
      req.user.id
    );

    const source = accounts.find(
      a => Number(a.account_id) === sourceId
    );

    const destination = accounts.find(
      a => Number(a.account_id) === destinationId
    );

    if (destination.account_type !== 'SAVINGS') {
      throw new Error(
        'The destination account must have account type SAVINGS.'
      );
    }

    if (Number(source.balance) < amt) {
      throw new Error(
        `Insufficient balance in ${source.name}. Available balance: ₱${Number(source.balance).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
      );
    }

    const [result] = await connection.query(
      `INSERT INTO savings_contributions
        (goal_id, user_id, amount, contribution_date, notes,
         source_account_id, destination_account_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.params.id,
        req.user.id,
        amt,
        contribution_date,
        notes || null,
        sourceId,
        destinationId
      ]
    );

    await connection.query(
      'UPDATE accounts SET balance = balance - ? WHERE account_id = ? AND user_id = ?',
      [amt, sourceId, req.user.id]
    );

    await connection.query(
      'UPDATE accounts SET balance = balance + ? WHERE account_id = ? AND user_id = ?',
      [amt, destinationId, req.user.id]
    );

    await recordAdjustment(
      connection,
      sourceId,
      req.user.id,
      amt,
      `Savings contribution #${result.insertId} transferred to ${destination.name}`,
      contribution_date
    );

    await recordAdjustment(
      connection,
      destinationId,
      req.user.id,
      amt,
      `Savings contribution #${result.insertId} received from ${source.name}`,
      contribution_date
    );

    await refreshStatus(connection, req.params.id, req.user.id);

    await connection.commit();

    res.status(201).json({
      message: 'Contribution added and account transfer completed.',
      contribution_id: result.insertId
    });
  } catch (err) {
    await connection.rollback();
    console.error('ADD CONTRIBUTION ERROR:', err);

    res.status(400).json({
      message: err.message || 'Failed to add contribution.'
    });
  } finally {
    connection.release();
  }
});

// DELETE CONTRIBUTION - REVERSE TRANSFER
router.delete('/contributions/:cid', async (req, res) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [[contribution]] = await connection.query(
      `SELECT contribution_id, goal_id, amount, contribution_date,
              source_account_id, destination_account_id
       FROM savings_contributions
       WHERE contribution_id = ? AND user_id = ?
       FOR UPDATE`,
      [req.params.cid, req.user.id]
    );

    if (!contribution) {
      await connection.rollback();
      return res.status(404).json({ message: 'Contribution not found' });
    }

    const sourceId = Number(contribution.source_account_id);
    const destinationId = Number(contribution.destination_account_id);
    const amount = Number(contribution.amount);

    if (!sourceId || !destinationId) {
      throw new Error(
        'This is an older contribution without linked accounts. It cannot be reversed automatically.'
      );
    }

    const accounts = await lockAccounts(
      connection,
      [sourceId, destinationId],
      req.user.id
    );

    const source = accounts.find(
      a => Number(a.account_id) === sourceId
    );

    const destination = accounts.find(
      a => Number(a.account_id) === destinationId
    );

    if (Number(destination.balance) < amount) {
      throw new Error(
        `Cannot delete this contribution because ${destination.name} does not have enough balance to reverse the transfer.`
      );
    }

    await connection.query(
      'UPDATE accounts SET balance = balance + ? WHERE account_id = ? AND user_id = ?',
      [amount, sourceId, req.user.id]
    );

    await connection.query(
      'UPDATE accounts SET balance = balance - ? WHERE account_id = ? AND user_id = ?',
      [amount, destinationId, req.user.id]
    );

    await recordAdjustment(
      connection,
      sourceId,
      req.user.id,
      amount,
      `Refund from deleted savings contribution #${contribution.contribution_id}`,
      contribution.contribution_date
    );

    await recordAdjustment(
      connection,
      destinationId,
      req.user.id,
      amount,
      `Reversal of deleted savings contribution #${contribution.contribution_id}`,
      contribution.contribution_date
    );

    await connection.query(
      'DELETE FROM savings_contributions WHERE contribution_id = ? AND user_id = ?',
      [req.params.cid, req.user.id]
    );

    await refreshStatus(connection, contribution.goal_id, req.user.id);

    await connection.commit();

    res.json({
      message: 'Contribution deleted and account transfer reversed.'
    });
  } catch (err) {
    await connection.rollback();
    console.error('DELETE CONTRIBUTION ERROR:', err);

    res.status(400).json({
      message: err.message || 'Failed to delete contribution.'
    });
  } finally {
    connection.release();
  }
});

module.exports = router;
