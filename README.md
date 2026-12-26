# PaisaPilot

PaisaPilot is a personal finance app for manually tracking money across bank,
cash, and wallet accounts. It brings account balances, income, expenses, and
transfers together, with an optional AI assistant and Telegram bot for asking
questions about recorded activity.

It is designed as a focused project to learn and demonstrate a full-stack
application. It does not connect to banks, move money, or provide professional
financial advice.

## Why this project?

Personal finance information can be spread across accounts and transactions.
PaisaPilot gives a user one place to record that activity and see how it affects
their balances. It also demonstrates practical full-stack topics: authentication,
user-specific data, input validation, handling money safely, and connecting to
third-party APIs.

## What you can do

- Create an account and sign in to a private session.
- Add and manage bank, cash, wallet, and other accounts.
- Record income, expenses, and transfers between accounts.
- Categorize income and expenses, and search or filter transaction history.
- See balances calculated from an account's opening balance and its transactions.
- Ask the Gemini assistant questions about your recorded balances and activity.
- Link a private Telegram chat to view balances, get a monthly summary, ask
  questions, and explicitly add income or expenses.

## Technology

- **Frontend:** React, React Router, Vite, Tailwind CSS, and Axios
- **Backend:** Node.js, Express, and CommonJS
- **Database:** MongoDB with Mongoose
- **Validation:** Zod
- **Integrations:** Google Gemini API and Telegram Bot API

## How the main features work

### Accounts and transactions

Accounts have an opening balance and a currency. PaisaPilot calculates the
current balance by applying saved transactions to that opening balance:

- Income adds to an account.
- An expense subtracts from an account.
- A transfer subtracts from one account and adds the same amount to another.

Transfers must use accounts with the same currency. They are not counted as
income or spending. Totals are kept separate for each currency.

### Safe handling of money

Amounts are stored as integer minor currency units instead of floating-point
decimals. For example, an amount in INR is stored in paise. This avoids common
rounding errors when amounts are added or subtracted. The app validates amounts
and keeps them within JavaScript's safe integer range.

### Authentication and private data

Passwords are hashed before they are saved. After sign-in, the API issues a
random session token in an HTTP-only cookie and stores only a hash of that token
in MongoDB. Sessions expire after seven days. Finance records are queried for
the signed-in user, so one user's account and transaction requests do not return
another user's records.

### Gemini assistant

The assistant receives a limited snapshot of the signed-in user's balances,
monthly totals, and recent activity to answer questions. The Gemini API key
stays on the backend. The assistant is read-only: it cannot create, edit, or
delete financial records. The user must record changes through PaisaPilot.

Using this feature sends the relevant financial snapshot and question to Google
Gemini. Do not use the assistant with information you do not want sent to that
service.

### Telegram bot

A signed-in user creates a short-lived, one-time link code in PaisaPilot and
sends `/link CODE` to the bot in a private chat. Telegram webhook requests are
checked using a secret token. The bot can report balances and monthly
income/spending, answer questions, and add income or expenses when explicitly
asked. It uses the same account and transaction validation as the web app.

Telegram retries are protected with an idempotency key, so processing the same
update again does not save a duplicate transaction.

## Run locally

### Requirements

- Node.js 22 or newer
- MongoDB running locally, or a MongoDB Atlas connection string

### 1. Configure and start the backend

In PowerShell, from the project folder:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` and set `MONGODB_URI` to your MongoDB connection string.
The example file uses a local database at
`mongodb://127.0.0.1:27017/paisapilot`.

Start the API:

```powershell
npm run dev
```

The API runs at `http://localhost:3000`. Check that it is running at
`http://localhost:3000/api/v1/health`.

### 2. Start the frontend

Open a second terminal from the project folder:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`. During local
development, Vite forwards `/api` requests to the backend on port `3000`.

### Optional: Gemini assistant

Set these backend environment variables to enable Gemini:

```text
GEMINI_API_KEY=your_google_ai_studio_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Get an API key from Google AI Studio and choose a model available to that key.
Restart the backend after changing the environment file. Without a key, the
rest of the app can still be used, but assistant requests will not work.

### Optional: Telegram bot

1. Create a bot with Telegram's `@BotFather`.
2. Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and a private random
   `TELEGRAM_WEBHOOK_SECRET` in `backend/.env`.
3. Deploy the backend to a public HTTPS URL and register its webhook with
   Telegram. The webhook endpoint is
   `https://YOUR_API_HOST/api/v1/integrations/telegram/webhook`; configure
   Telegram's webhook secret token to match `TELEGRAM_WEBHOOK_SECRET`.
4. Sign in to PaisaPilot, open the Telegram page, generate a link code, then
   message `/link CODE` to your bot in a private chat.

The bot supports the following commands:

- `/balance`, `/accounts`, or `/total` — show every active account balance and totals per
  currency.
- `/summary` — show current-month income and spending.
- `/summary year 2025` or `/summary month 2025-12` — choose a year or month.
  Add `expense` or `income` after `/summary` to filter, for example
  `/summary expense year 2025`.
- `/transactions` or `/recent` — show the 10 most recent transactions.
- `/categories` — list income and expense categories.
- `/transfer 50 | Cash | Saving account | Optional note` — transfer between
  two accounts with the same currency.
- `/add expense 20 | Food | Cash | Shop | Optional note` — add an expense; use
  `income` instead to add income.
- `/ask your question` — ask Gemini a question about your recorded finances.
- `/start` or `/help` — show the bot guide again.
- `/link CODE` — link a private Telegram chat to a PaisaPilot account.

You can also write natural-language messages:

```text
What is my total available balance?
How much did I spend this month?
How much did I spend this year?
How much did I spend in 2025?
Show my latest transactions
Add expense 20 rupees in Food from Cash using Google Pay
Add income 500 rupees in Salary from Main account
Add money 0.50 rupee in Saving account from Mohit
Transfer 50 rupees from Cash to Saving account
```

Use an existing category name when adding an income or expense. If there is
more than one active account, include `from Account name`. Payment methods are
optional and are not guessed if you do not provide one.
The shortcut `add money` records income in the default `Other` income category.
In `add money ... in Account from Person`, the account name after `in` is the
destination account and the optional person/source after `from` is saved with
the transaction. Use `add income ... in Category from Account` when you want to
choose a category. With `add income`, you can also use the account-and-source
format when the name after `in` is an account rather than an income category.
Transfers require two different accounts with the same currency. They change
account balances but are not counted as income or spending. Balance totals
combine all active accounts in each currency, but different currencies are not
converted or added together. After a successful link, the bot sends a guide with
these commands and examples; send `/help` to show it again.

## Environment variables

The backend loads its settings from `backend/.env`. Start from
`backend/.env.example`.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode; use `production` when deployed. |
| `PORT` | Backend port; defaults to `3000`. |
| `MONGODB_URI` | MongoDB connection string. |
| `CLIENT_URL` | Frontend origin allowed by the API; defaults to `http://localhost:5173`. |
| `DNS_SERVERS` | Optional comma-separated DNS server addresses. |
| `GEMINI_API_KEY` | Optional Gemini API key; required for assistant answers. |
| `GEMINI_MODEL` | Gemini model name; defaults to `gemini-3.5-flash-lite`. |
| `TELEGRAM_BOT_TOKEN` | Optional Telegram bot token. |
| `TELEGRAM_BOT_USERNAME` | Optional Telegram bot username. |
| `TELEGRAM_WEBHOOK_SECRET` | Optional secret used to verify Telegram webhook requests. |

Keep real credentials in `backend/.env`. Do not put API keys, bot tokens, or
webhook secrets in frontend code or commit them to GitHub.

## API overview

All API routes are under `/api/v1`. Finance and assistant routes require a
signed-in session. Telegram webhook requests use Telegram's secret-token
verification.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Check that the API is running. |
| `POST /auth/register` | Register and start a session. |
| `POST /auth/login` | Sign in. |
| `POST /auth/logout` | Sign out and end the session. |
| `GET /auth/me` | Get the current signed-in user. |
| `GET, POST /accounts` | List or create accounts. |
| `PATCH, DELETE /accounts/:id` | Update or archive an account. |
| `GET, POST /categories` | List or create categories. |
| `DELETE /categories/:id` | Delete an unused, non-default category. |
| `GET, POST /transactions` | Search/list or create transactions. |
| `GET, PATCH /transactions/:id` | View or update a transaction. |
| `POST /assistant/chat` | Ask the Gemini assistant. |
| `POST /integrations/telegram/link-code` | Create a Telegram link code. |
| `POST /integrations/telegram/webhook` | Receive Telegram bot updates. |

Transactions have no delete endpoint. Accounts can be archived instead of
deleted.

## Tests and production build

Run the backend tests:

```powershell
cd backend
npm test
```

Build the frontend:

```powershell
cd frontend
npm run build
```

## Interview preparation

### A short project explanation

> PaisaPilot is a full-stack personal finance app built with React, Express, and
> MongoDB. Users can track accounts, income, expenses, and transfers. It
> calculates balances from recorded activity, stores money as integer minor
> units, and scopes finance data to the signed-in user. It also has an optional
> read-only Gemini assistant and a Telegram bot that reuses the app's
> transaction rules.

### Questions to practice

### Why store money as integer minor units?

Floating-point decimals can introduce rounding errors. Storing paise or cents
as whole numbers makes addition and subtraction predictable.

### How is an account balance calculated?

Start with its opening balance, then add income, subtract expenses, and apply
transfers to both the source and destination accounts.

### How does the app keep users' data private?

The session identifies the signed-in user. Backend queries include that user's
ID, and the session cookie is HTTP-only. The database stores a hash of the
session token rather than the token itself.

### How are transfers different from income and expenses?

A transfer moves money between two same-currency accounts. It changes both
account balances but is excluded from income and spending totals.

### Can Gemini change a user's transactions?

No. Gemini receives a limited read-only snapshot to answer questions. Record
changes go through the app's validated transaction flow.

### How does the Telegram bot avoid duplicate transactions?

Each Telegram update has an idempotency key. Reprocessing the same update
returns the existing transaction instead of creating another one.

## Scope and limitations

- Transactions are entered manually; there is no bank synchronization.
- The app does not move money or provide professional financial, tax, or
  investment advice.
- The Gemini assistant depends on a valid key, model, network access, and
  available API quota.
- Telegram bot features require a configured bot and a publicly reachable
  HTTPS backend.
