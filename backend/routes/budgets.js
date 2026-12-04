
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const VALID_PERIODS = ['WEEKLY', 'MONTHLY', 'YEARLY'];

function getPeriodEnd(start, period) {
  const date = new Date(`${start}T00:00:00.000Z`);

  if (period === 'WEEKLY') {
    date.setUTCDate(date.getUTCDate() + 7);
  } else if (period === 'MONTHLY') {
    date.setUTCMonth(date.getUTCMonth() + 1);
  } else {
    date.setUTCFullYear(date.getUTCFullYear() + 1);
  }

  return date.toISOString().slice(0, 10);
}

function isValidPeriodStart(start, period) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return false;

  const date = new Date(`${start}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== start
  ) {
    return false;
  }

  if (period === 'WEEKLY') {
    // Monday = 1, Sunday = 0
    return date.getUTCDay() === 1;
  }

  if (period === 'MONTHLY') {
    return date.getUTCDate() === 1;
  }

  if (period === 'YEARLY') {
    return date.getUTCMonth() === 0 && date.getUTCDate() === 1;
  }

  return false;
}

async function validate(body, userId) {
  const {
    category_id,
    budget_period,
    period_start,
    limit_amount
  } = body;

  const period = String(budget_period || '').toUpperCase();
  const limit = Number(limit_amount);

  if (!category_id) return 'Category is required';

  if (!VALID_PERIODS.includes(period)) {
    return 'Select a valid budget period';
  }

  if (!isValidPeriodStart(period_start, period)) {
    if (period === 'WEEKLY') {
      return 'Weekly budgets must start on a Monday';
    }

    if (period === 'MONTHLY') {
      return 'Monthly budgets must start on the first day of the month';
    }

    return 'Yearly budgets must start on January 1';
  }

  if (!Number.isFinite(limit) || limit <= 0) {
    return 'Limit must be greater than 0';
  }

  if (limit > 999999999) return 'Limit is too large';

  const [cat] = await db.query(
    `SELECT 1
     FROM categories
     WHERE category_id = ?
       AND user_id = ?
       AND category_type = 'EXPENSE'`,
    [category_id, userId]
  );

  if (!cat.length) return 'Invalid expense category';

  return null;
}

// LIST BUDGETS
router.get('/', async (req, res) => {
  try {
    const period = String(
      req.query.period || 'MONTHLY'
    ).toUpperCase();

    let start = req.query.start;

    // Backward compatibility with the previous month/year API.
    if (!start && req.query.month && req.query.year) {
      const month = Number(req.query.month);
      const year = Number(req.query.year);

      if (
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12 ||
        !Number.isInteger(year) ||
        year < 2000 ||
        year > 2100
      ) {
        return res.status(400).json({
          message: 'Invalid month or year'
        });
      }

      start = `${year}-${String(month).padStart(2, '0')}-01`;
    }

    if (!start) {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      start = `${year}-${month}-01`;
    }

    if (!VALID_PERIODS.includes(period)) {
      return res.status(400).json({
        message: 'Invalid budget period'
      });
    }

    if (!isValidPeriodStart(start, period)) {
      return res.status(400).json({
        message: 'Invalid start date for selected period'
      });
    }

    const end = getPeriodEnd(start, period);

    const [rows] = await db.query(
      `SELECT
          b.budget_id,
          b.category_id,
          c.category_name,
          b.budget_month,
          b.budget_year,
          b.budget_period,
          b.period_start,
          b.limit_amount,
          COALESCE((
            SELECT SUM(e.amount)
            FROM expenses e
            WHERE e.user_id = b.user_id
              AND e.category_id = b.category_id
              AND e.expense_date >= b.period_start
              AND e.expense_date < ?
          ), 0) AS spent
       FROM budgets b
       JOIN categories c ON c.category_id = b.category_id
       WHERE b.user_id = ?
         AND b.budget_period = ?
         AND b.period_start = ?
       ORDER BY c.category_name`,
      [end, req.user.id, period, start]
    );

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// CREATE BUDGET
router.post('/', async (req, res) => {
  try {
    const error = await validate(req.body, req.user.id);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const {
      category_id,
      budget_period,
      period_start,
      limit_amount
    } = req.body;

    const date = new Date(`${period_start}T00:00:00.000Z`);
    const month = date.getUTCMonth() + 1;
    const year = date.getUTCFullYear();

    const [result] = await db.query(
      `INSERT INTO budgets
        (user_id, category_id, budget_month, budget_year,
         budget_period, period_start, limit_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        category_id,
        month,
        year,
        budget_period.toUpperCase(),
        period_start,
        limit_amount
      ]
    );

    res.status(201).json({
      budget_id: result.insertId,
      message: 'Budget added'
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'A budget for this category and period already exists'
      });
    }

    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// UPDATE BUDGET
router.put('/:id', async (req, res) => {
  try {
    const error = await validate(req.body, req.user.id);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const {
      category_id,
      budget_period,
      period_start,
      limit_amount
    } = req.body;

    const date = new Date(`${period_start}T00:00:00.000Z`);
    const month = date.getUTCMonth() + 1;
    const year = date.getUTCFullYear();

    const [result] = await db.query(
      `UPDATE budgets
       SET category_id = ?,
           budget_month = ?,
           budget_year = ?,
           budget_period = ?,
           period_start = ?,
           limit_amount = ?
       WHERE budget_id = ?
         AND user_id = ?`,
      [
        category_id,
        month,
        year,
        budget_period.toUpperCase(),
        period_start,
        limit_amount,
        req.params.id,
        req.user.id
      ]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    res.json({ message: 'Budget updated' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'A budget for this category and period already exists'
      });
    }

    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE BUDGET
router.delete('/:id', async (req, res) => {
  try {
    const [result] = await db.query(
      `DELETE FROM budgets
       WHERE budget_id = ? AND user_id = ?`,
      [req.params.id, req.user.id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Budget not found' });
    }

    res.json({ message: 'Budget deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
