
const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../config/db');
const auth = require('../middleware/auth');

const router = express.Router();

router.use(auth);

// ==========================================
// 1. GET USER PROFILE
// ==========================================
router.get('/', async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT user_id, full_name, username, email
       FROM users
       WHERE user_id = ?`,
      [req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(rows[0]);

  } catch (err) {
    console.error('GET PROFILE ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// ==========================================
// 2. UPDATE PROFILE
// Full Name, Username, and Email
// No email verification required
// ==========================================
router.put('/', async (req, res) => {
  try {
    const fullName = String(req.body.full_name || '').trim();
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!fullName) {
      return res.status(400).json({
        message: 'Full name is required'
      });
    }

    if (fullName.length > 100) {
      return res.status(400).json({
        message: 'Full name must not exceed 100 characters'
      });
    }

    if (!/^[a-zA-Z0-9_.]{3,30}$/.test(username)) {
      return res.status(400).json({
        message: 'Username must be 3–30 characters and contain only letters, numbers, dots, or underscores'
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({
        message: 'Please enter a valid email address'
      });
    }

    // Check whether username is already used
    const [usernameRows] = await db.query(
      `SELECT user_id FROM users
       WHERE username = ? AND user_id <> ?`,
      [username, req.user.id]
    );

    if (usernameRows.length > 0) {
      return res.status(409).json({
        message: 'Username is already taken'
      });
    }

    // Check whether email is already used
    const [emailRows] = await db.query(
      `SELECT user_id FROM users
       WHERE email = ? AND user_id <> ?`,
      [email, req.user.id]
    );

    if (emailRows.length > 0) {
      return res.status(409).json({
        message: 'Email is already registered'
      });
    }

    await db.query(
      `UPDATE users
       SET full_name = ?, username = ?, email = ?
       WHERE user_id = ?`,
      [fullName, username, email, req.user.id]
    );

    res.json({
      message: 'Profile updated successfully',
      full_name: fullName,
      username,
      email
    });

  } catch (err) {
    console.error('UPDATE PROFILE ERROR:', err);

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'Username or email is already in use'
      });
    }

    res.status(500).json({ message: 'Server error' });
  }
});

// ==========================================
// 3. CHANGE PASSWORD
// Requires current and new password
// ==========================================
router.put('/password', async (req, res) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      return res.status(400).json({
        message: 'Current and new passwords are required'
      });
    }

    if (String(new_password).length < 8) {
      return res.status(400).json({
        message: 'New password must be at least 8 characters'
      });
    }

    if (current_password === new_password) {
      return res.status(400).json({
        message: 'New password must be different from your current password'
      });
    }

    const [rows] = await db.query(
      `SELECT password_hash
       FROM users
       WHERE user_id = ?`,
      [req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        message: 'User not found'
      });
    }

    const validPassword = await bcrypt.compare(
      current_password,
      rows[0].password_hash
    );

    if (!validPassword) {
      return res.status(400).json({
        message: 'Current password is incorrect'
      });
    }

    const hashedPassword = await bcrypt.hash(new_password, 10);

    await db.query(
      `UPDATE users
       SET password_hash = ?
       WHERE user_id = ?`,
      [hashedPassword, req.user.id]
    );

    res.json({
      message: 'Password changed successfully'
    });

  } catch (err) {
    console.error('CHANGE PASSWORD ERROR:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
