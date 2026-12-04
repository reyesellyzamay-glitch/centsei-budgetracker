# Centsei: Personal Budget and Expense Tracker

A full-stack web application for recording income, tracking expenses, planning budgets, setting savings goals, and reviewing personal finances. Users register, log in, and see only their own records.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, Tailwind CSS, React, JavaScript (Vite) |
| Backend | Node.js, Express.js |
| Database | MySQL |

Supporting npm packages: `mysql2`, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`, `react-router-dom`, `chart.js`, `react-chartjs-2`.

## Features

- Registration and login (passwords hashed with bcrypt, JWT sessions)
- Dashboard with summary cards, income vs. expenses chart, expenses by category, budget and savings progress
- Income and Expenses: full CRUD with search, category, and date filters
- Categories: full CRUD (a category in use cannot be deleted)
- Budgets: monthly limit per category, 80% warning and 100% exceeded status, no duplicates
- Savings Goals: goals with contribution history, progress capped at 100%, auto-completed status
- Reports: date, type, and category filters, monthly cash-flow chart, CSV export
- Settings: change name and password
- Responsive layout with a mobile menu

## Project structure

```
budget-tracker/
|-- backend/
|   |-- config/db.js
|   |-- middleware/auth.js
|   |-- routes/        (auth, categories, income, expenses, budgets,
|   |                   savings, dashboard, reports, profile)
|   |-- server.js
|   `-- .env           (create this yourself, not included)
|-- frontend/
|   `-- src/ (pages, components, services)
|-- database/
|   `-- budget_tracker.sql
`-- README.md
```

## Requirements

- Node.js (LTS)
- MySQL Server 8.x (MySQL Workbench is optional)
- A modern browser

## Setup

### 1. Import the database

Create the database and import the file (adjust the path to `mysql.exe` if yours differs). Run these from the `budget-tracker` folder:

```bash
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p -e "CREATE DATABASE IF NOT EXISTS budget_tracker;"
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p budget_tracker < database\budget_tracker.sql
```

Or in MySQL Workbench: **Server > Data Import > Import from Self-Contained File**, choose `budget_tracker.sql`, set the default target schema to `budget_tracker`, then **Start Import**.

Check it worked:

```sql
USE budget_tracker;
SHOW TABLES;
```

You should see 7 tables: `budgets`, `categories`, `expenses`, `income`, `savings_contributions`, `savings_goals`, `users`.

### 2. Configure the backend

Create `backend/.env` with:

```
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=budget_tracker
JWT_SECRET=change_this_to_a_long_random_string
```

Notes:
- `DB_HOST` must be only `localhost` (no port).
- No quotes or spaces around values.
- Restart the backend after changing `.env`.

### 3. Install and run the backend

```bash
cd backend
npm install
node server.js
```

Expected output: `Server running on port 5000`. Keep this terminal open.

### 4. Install and run the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. The backend only allows this address (CORS), so use port 5173.

## Using the app

1. Click **Register**, create an account (password at least 8 characters). Default income and expense categories are created automatically.
2. Log in and use the sidebar to open each module.

If you imported a database that already contains accounts, the demo account is:

```
Email:    test@test.com
Password: test1234
```

(Change or delete this account before real use.)

## API overview

All routes except `/api/auth/*` require the header `Authorization: Bearer <token>`.

| Route | Purpose |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Create account, sign in |
| `/api/categories` | Category CRUD |
| `/api/income`, `/api/expenses` | Transaction CRUD with filters |
| `/api/budgets` | Budget CRUD with spent amount |
| `/api/savings` | Goal CRUD, plus `/:id/contributions` |
| `GET /api/dashboard?month=&year=` | Dashboard summary |
| `GET /api/reports` | Filtered report data |
| `/api/profile` | View and update profile, change password |

## Security notes

- Passwords are stored as bcrypt hashes, never in plain text.
- All database queries use parameterized statements.
- Every query is restricted to the logged-in user (`WHERE user_id = ?`), so one user cannot read another user's records.
- Do not commit `backend/.env` or `node_modules`.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Failed to fetch" on login | Backend is not running. Run `node server.js` in `backend` |
| "Request failed" on a page | A route file is missing in `backend/routes`, its line is missing in `server.js`, or the backend was not restarted |
| `Access denied for user 'root'` | Wrong `DB_PASSWORD` in `.env` |
| `ENOTFOUND localhost:3306` | `DB_HOST` should be `localhost` only |
| `Cannot find module` | Run `npm install` in the folder, and check the file name and location |
| Page is unstyled | Check `frontend/src/index.css` contains `@import "tailwindcss";` and restart `npm run dev` |
| `mysql` not recognized | Use the full path to `mysql.exe` or add MySQL's `bin` folder to PATH |

## Limitations

- Amounts are in Philippine pesos only; no multi-currency support.
- No bank integration: all transactions are entered manually.
- Not configured for production deployment (see environment variables and CORS settings before hosting online).
