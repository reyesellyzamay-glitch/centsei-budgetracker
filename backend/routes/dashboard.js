
const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getDateRange(period, query) {
  const today = new Date();

  if (period === 'weekly') {
    const selected = query.date
      ? new Date(`${query.date}T12:00:00`)
      : today;

    if (Number.isNaN(selected.getTime())) {
      throw new Error('Invalid selected date');
    }

    const start = new Date(selected);
    const day = start.getDay();
    const difference = day === 0 ? -6 : 1 - day;

    start.setDate(start.getDate() + difference);

    const end = addDays(start, 7);

    return {
      startDate: formatDate(start),
      endDate: formatDate(end),
      budgetMonth: selected.getMonth() + 1,
      budgetYear: selected.getFullYear(),
      label: `${formatDate(start)} to ${formatDate(addDays(end, -1))}`,
    };
  }

  if (period === 'yearly') {
    const year = Number(query.year) || today.getFullYear();

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new Error('Invalid year');
    }

    return {
      startDate: `${year}-01-01`,
      endDate: `${year + 1}-01-01`,
      year,
      label: String(year),
    };
  }

  const month = Number(query.month) || today.getMonth() + 1;
  const year = Number(query.year) || today.getFullYear();

  if (
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(year) || year < 2000 || year > 2100
  ) {
    throw new Error('Invalid month or year');
  }

  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 1);

  return {
    startDate: formatDate(start),
    endDate: formatDate(end),
    budgetMonth: month,
    budgetYear: year,
    label: `${month}/${year}`,
  };
}

router.get('/', async (req, res) => {
  try {
    const uid = req.user.id;
    const period = String(req.query.period || 'monthly').toLowerCase();

    if (!['weekly', 'monthly', 'yearly'].includes(period)) {
      return res.status(400).json({
        message: 'Invalid dashboard period',
      });
    }

    const range = getDateRange(period, req.query);
    const { startDate, endDate } = range;

        // TOTAL ACCOUNT BALANCE
    const [[inc]] = await db.query(
      `SELECT COALESCE(SUM(amount), 0) AS total
      FROM income
      WHERE user_id = ?
        AND income_date >= ?
        AND income_date < ?`,
      [uid, startDate, endDate]
    );

    // ==========================================
    // 2. TOTAL EXPENSES
    // ==========================================
    const [[exp]] = await db.query(
      `SELECT COALESCE(SUM(amount), 0) AS total
       FROM expenses
       WHERE user_id = ?
         AND expense_date >= ?
         AND expense_date < ?`,
      [uid, startDate, endDate]
    );

    // ==========================================
// 3. TOTAL SAVINGS CONTRIBUTIONS
// ==========================================
const [[savings]] = await db.query(
  `SELECT COALESCE(SUM(amount), 0) AS total
   FROM savings_contributions
   WHERE user_id = ?
     AND contribution_date >= ?
     AND contribution_date < ?`,
  [uid, startDate, endDate]
);

    // ==========================================
    // 3. EXPENSES BY CATEGORY
    // ==========================================
    const [byCategory] = await db.query(
      `SELECT c.category_name, SUM(e.amount) AS total
       FROM expenses e
       JOIN categories c ON c.category_id = e.category_id
       WHERE e.user_id = ?
         AND e.expense_date >= ?
         AND e.expense_date < ?
       GROUP BY c.category_id, c.category_name
       ORDER BY total DESC`,
      [uid, startDate, endDate]
    );

    // ==========================================
    // 4. BUDGET PROGRESS
    // ==========================================
    let budgets = [];

    if (period === 'yearly') {
      const [rows] = await db.query(
        `SELECT
            b.budget_id,
            c.category_name,
            b.limit_amount,
            b.budget_month,
            COALESCE((
              SELECT SUM(e.amount)
              FROM expenses e
              WHERE e.user_id = b.user_id
                AND e.category_id = b.category_id
                AND MONTH(e.expense_date) = b.budget_month
                AND YEAR(e.expense_date) = b.budget_year
            ), 0) AS spent
         FROM budgets b
         JOIN categories c ON c.category_id = b.category_id
         WHERE b.user_id = ?
           AND b.budget_year = ?
         ORDER BY b.budget_month, c.category_name`,
        [uid, range.year]
      );

      budgets = rows;
    } else {
      const [rows] = await db.query(
        `SELECT
            b.budget_id,
            c.category_name,
            b.limit_amount,
            b.budget_month,
            COALESCE((
              SELECT SUM(e.amount)
              FROM expenses e
              WHERE e.user_id = b.user_id
                AND e.category_id = b.category_id
                AND e.expense_date >= ?
                AND e.expense_date < ?
            ), 0) AS spent
         FROM budgets b
         JOIN categories c ON c.category_id = b.category_id
         WHERE b.user_id = ?
           AND b.budget_month = ?
           AND b.budget_year = ?
         ORDER BY c.category_name`,
        [
          startDate,
          endDate,
          uid,
          range.budgetMonth,
          range.budgetYear,
        ]
      );

      budgets = rows;
    }

    // ==========================================
    // 5. SAVINGS GOALS
    // Savings goals remain overall totals.
    // ==========================================
    const [goals] = await db.query(
      `SELECT
          g.goal_id,
          g.goal_name,
          g.target_amount,
          g.status,
          COALESCE((
            SELECT SUM(c.amount)
            FROM savings_contributions c
            WHERE c.goal_id = g.goal_id
          ), 0) AS saved
       FROM savings_goals g
       WHERE g.user_id = ?
       ORDER BY g.status, g.goal_id DESC
       LIMIT 5`,
      [uid]
    );

    // ==========================================
    // 6. RECENT TRANSACTIONS
    // Only transactions in selected period.
    // ==========================================
    const [recent] = await db.query(
      `(SELECT
          'Income' AS type,
          i.title,
          i.amount,
          DATE_FORMAT(i.income_date, '%Y-%m-%d') AS date,
          c.category_name,
          i.income_date AS sort_date,
          i.created_at
        FROM income i
        JOIN categories c ON c.category_id = i.category_id
        WHERE i.user_id = ?
          AND i.income_date >= ?
          AND i.income_date < ?)

       UNION ALL

       (SELECT
          'Expense' AS type,
          e.title,
          e.amount,
          DATE_FORMAT(e.expense_date, '%Y-%m-%d') AS date,
          c.category_name,
          e.expense_date AS sort_date,
          e.created_at
        FROM expenses e
        JOIN categories c ON c.category_id = e.category_id
        WHERE e.user_id = ?
          AND e.expense_date >= ?
          AND e.expense_date < ?)

       ORDER BY sort_date DESC, created_at DESC
       LIMIT 8`,
      [
        uid, startDate, endDate,
        uid, startDate, endDate,
      ]
    );

    // ==========================================
    // 7. FINANCIAL CALCULATIONS
    // ==========================================
    const totalIncome = Number(inc.total);
    const totalExpenses = Number(exp.total);
    const totalSavingsContributions = Number(savings.total);

    const totalLimit = budgets.reduce(
      (sum, b) => sum + Number(b.limit_amount),
      0
    );

    const totalBudgetSpent = budgets.reduce(
      (sum, b) => sum + Number(b.spent),
      0
    );

    const budgetUsedPct = totalLimit > 0
      ? (totalBudgetSpent / totalLimit) * 100
      : null;

    res.json({
      period,
      startDate,
      endDate,
      label: range.label,

      totalIncome,
      totalExpenses,
      totalSavingsContributions,
      balance: totalIncome - totalExpenses - totalSavingsContributions,

      budgetUsedPct,
      expensesByCategory: byCategory,
      budgets,
      goals,
      recent,
    });

  } catch (err) {
    console.error('DASHBOARD ERROR:', err);

    if (
      err.message === 'Invalid selected date' ||
      err.message === 'Invalid year' ||
      err.message === 'Invalid month or year'
    ) {
      return res.status(400).json({
        message: err.message,
      });
    }

    res.status(500).json({
      message: 'Server error',
    });
  }
});

module.exports = router;
