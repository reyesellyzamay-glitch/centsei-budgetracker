const express = require('express');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

router.get('/', async (req, res) => {
  const [rows] = await db.query(
    'SELECT * FROM categories WHERE user_id = ? ORDER BY category_type, category_name',
    [req.user.id]
  );
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { category_name, category_type } = req.body;
  if (!category_name || !['INCOME', 'EXPENSE'].includes(category_type))
    return res.status(400).json({ message: 'Name and valid type are required' });
  try {
    const [r] = await db.query(
      'INSERT INTO categories (user_id, category_name, category_type) VALUES (?, ?, ?)',
      [req.user.id, category_name.trim(), category_type]
    );
    res.status(201).json({ category_id: r.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Category already exists' });
    res.status(500).json({ message: 'Server error' });
  }
});

router.put('/:id', async (req, res) => {
  const { category_name } = req.body;
  if (!category_name) return res.status(400).json({ message: 'Name is required' });
  const [r] = await db.query(
    'UPDATE categories SET category_name = ? WHERE category_id = ? AND user_id = ?',
    [category_name.trim(), req.params.id, req.user.id]
  );
  if (!r.affectedRows) return res.status(404).json({ message: 'Not found' });
  res.json({ message: 'Updated' });
});

router.delete('/:id', async (req, res) => {
  const [inc] = await db.query('SELECT 1 FROM income WHERE category_id = ? AND user_id = ? LIMIT 1', [req.params.id, req.user.id]);
  const [exp] = await db.query('SELECT 1 FROM expenses WHERE category_id = ? AND user_id = ? LIMIT 1', [req.params.id, req.user.id]);
  const [bud] = await db.query('SELECT 1 FROM budgets WHERE category_id = ? AND user_id = ? LIMIT 1', [req.params.id, req.user.id]);
  if (inc.length || exp.length || bud.length)
    return res.status(409).json({ message: 'Category is in use and cannot be deleted' });

  const [r] = await db.query('DELETE FROM categories WHERE category_id = ? AND user_id = ?', [req.params.id, req.user.id]);
  if (!r.affectedRows) return res.status(404).json({ message: 'Not found' });
  res.json({ message: 'Deleted' });
});

module.exports = router;