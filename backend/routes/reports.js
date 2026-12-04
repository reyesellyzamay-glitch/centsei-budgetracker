const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  try {
    const uid = req.user.id;
    const { from, to, type, category_id } = req.query;

    const incWhere = ['i.user_id = ?'];
    const incParams = [uid];
    const expWhere = ['e.user_id = ?'];
    const expParams = [uid];

    if (from) { incWhere.push('i.income_date >= ?'); incParams.push(from);
                expWhere.push('e.expense_date >= ?'); expParams.push(from); }
    if (to)   { incWhere.push('i.income_date <= ?'); incParams.push(to);
                expWhere.push('e.expense_date <= ?'); expParams.push(to); }
    if (category_id) { incWhere.push('i.category_id = ?'); incParams.push(category_id);
                       expWhere.push('e.category_id = ?'); expParams.push(category_id); }

    let income = [];
    let expenses = [];

    if (type !== 'EXPENSE') {
      [income] = await db.query(
        `SELECT 'Income' AS type, DATE_FORMAT(i.income_date,'%Y-%m-%d') AS date, i.title,
                c.category_name, i.amount, i.payment_method, i.notes
         FROM income i JOIN categories c ON c.category_id = i.category_id
         WHERE ${incWhere.join(' AND ')} ORDER BY i.income_date DESC`,
        incParams
      );
    }
    if (type !== 'INCOME') {
      [expenses] = await db.query(
        `SELECT 'Expense' AS type, DATE_FORMAT(e.expense_date,'%Y-%m-%d') AS date, e.title,
                c.category_name, e.amount, e.payment_method, e.notes
         FROM expenses e JOIN categories c ON c.category_id = e.category_id
         WHERE ${expWhere.join(' AND ')} ORDER BY e.expense_date DESC`,
        expParams
      );
    }

    const rows = [...income, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
    const totalIncome = income.reduce((s, r) => s + Number(r.amount), 0);
    const totalExpenses = expenses.reduce((s, r) => s + Number(r.amount), 0);

    const byCategory = {};
    expenses.forEach(r => {
      byCategory[r.category_name] = (byCategory[r.category_name] || 0) + Number(r.amount);
    });

    const monthly = {};
    income.forEach(r => {
      const k = r.date.slice(0, 7);
      monthly[k] = monthly[k] || { income: 0, expenses: 0 };
      monthly[k].income += Number(r.amount);
    });
    expenses.forEach(r => {
      const k = r.date.slice(0, 7);
      monthly[k] = monthly[k] || { income: 0, expenses: 0 };
      monthly[k].expenses += Number(r.amount);
    });

    res.json({
      rows,
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
      byCategory: Object.entries(byCategory)
        .map(([category_name, total]) => ({ category_name, total }))
        .sort((a, b) => b.total - a.total),
      monthly: Object.keys(monthly).sort().map(k => ({ month: k, ...monthly[k] })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;