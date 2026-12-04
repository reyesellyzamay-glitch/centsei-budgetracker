
USE budget_tracker;

-- =========================================
-- 1. ACCOUNTS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS accounts (
    account_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(100) NOT NULL,
    account_type ENUM(
        'ALLOWANCE',
        'EWALLET',
        'BANK',
        'CASH',
        'SAVINGS',
        'OTHER'
    ) NOT NULL DEFAULT 'OTHER',
    opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    balance DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_accounts_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);

-- =========================================
-- 2. ACCOUNT TRANSACTIONS TABLE
-- =========================================

CREATE TABLE IF NOT EXISTS account_transactions (
    transaction_id INT AUTO_INCREMENT PRIMARY KEY,
    account_id INT NOT NULL,
    user_id INT NOT NULL,

    transaction_type ENUM(
        'DEPOSIT',
        'WITHDRAWAL',
        'EXPENSE',
        'INCOME',
        'ADJUSTMENT'
    ) NOT NULL,

    amount DECIMAL(12,2) NOT NULL,
    description VARCHAR(255),
    transaction_date DATE NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_account_transactions_account
        FOREIGN KEY (account_id)
        REFERENCES accounts(account_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_account_transactions_user
        FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
);

-- =========================================
-- 3. INDEXES
-- =========================================

CREATE INDEX idx_accounts_user
ON accounts(user_id);

CREATE INDEX idx_account_transactions_user
ON account_transactions(user_id);

CREATE INDEX idx_account_transactions_account
ON account_transactions(account_id);
