# PaisaPilot

PaisaPilot is a small personal-finance project built with React, Express and
MongoDB. It is kept focused on features that are easy to explain and demo:

- Register and sign in with a protected session.
- Track accounts, income, expenses and transfers.
- Ask Gemini questions about your own account balances and recent transactions.
- Link a Telegram bot to check balances, view a monthly summary, ask Gemini, and
  add income or expense transactions.

Transactions cannot be deleted. Transfers between accounts must use the same
currency and do not count as income or spending. Amounts are stored as integer
minor currency units. This app is for manual tracking; it does not connect to a
bank or provide professional financial advice.

## How to explain the project

React sends validated requests to the Express API. The API reads and writes
MongoDB records scoped to the signed-in user. Account balances are calculated
from opening balances and saved transactions. Gemini receives only a small
read-only summary, while Telegram verifies a one-time account link and reuses
the same backend services for commands.

## Requirements

- Node.js 22 or newer.
- MongoDB or a MongoDB Atlas connection string.

## Run locally

Start the backend in PowerShell:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Set `MONGODB_URI` in `backend/.env`. The API runs at
`http://localhost:3000`; check `http://localhost:3000/api/v1/health`.
If your network cannot resolve a MongoDB Atlas SRV record, set
`DNS_SERVERS=8.8.8.8,1.1.1.1` in the `.env` file.

Start the frontend in a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite. The frontend proxies `/api` requests to the
backend.

## Gemini assistant

1. Create a Gemini API key in Google AI Studio.
2. Add it to `backend/.env` on its own line:

```text
GEMINI_API_KEY=your_key_here
```

3. Set `GEMINI_MODEL=gemini-3.5-flash-lite` or choose another model available to
   your key. This is the current default used with Google's `generateContent`
   API.
4. Restart the backend and confirm its startup message says
   `Gemini assistant configured`. Then open **Gemini assistant** in PaisaPilot.

The key stays on the backend. For each question, the backend sends Gemini a
small summary of the signed-in user's account balances, monthly totals and
eight latest transactions. The assistant cannot create or change financial
records.

## Telegram bot

1. Create a bot with Telegram's `@BotFather`.
2. Add its token and username to `TELEGRAM_BOT_TOKEN` and
   `TELEGRAM_BOT_USERNAME` in `backend/.env`.
3. Set a private random value for `TELEGRAM_WEBHOOK_SECRET`.
4. Host the backend at a public HTTPS URL and register its webhook. In
   PowerShell, replace the placeholders and run:

```powershell
$body = @{
    url = "https://YOUR_API_HOST/api/v1/integrations/telegram/webhook"
    secret_token = "YOUR_TELEGRAM_WEBHOOK_SECRET"
} | ConvertTo-Json

Invoke-RestMethod `
    -Uri "https://api.telegram.org/botYOUR_TELEGRAM_BOT_TOKEN/setWebhook" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

5. Sign in to PaisaPilot, open **Telegram bot**, generate a link code, then send
   `/link CODE` to your bot in a private Telegram chat.

The bot understands ordinary messages as well as slash commands. For example:

```text
What is my balance?
How much did I spend this month?
Add expense 20 rupees in Food
Add income 500 rupees in Salary from Main account
```

For a natural-language income or expense, use an existing category name. If
you have more than one active account, include `from Account name`; if you have
only one, the bot uses it automatically. You can also use `/balance`,
`/summary`, and `/ask question`, or the explicit add command:

```text
/add expense 120.50 | Food | Main account | Grocery shop | Optional note
```

Use `income` instead of `expense` to record money received. The account and
category names must match names in PaisaPilot. Questions that are not balance
or monthly-summary requests are answered by Gemini using your PaisaPilot
financial summary. The bot cannot change records except when you explicitly
ask it to add an income or expense. Bot messages only work in the linked
private chat. Keep the bot token and webhook secret out of source control;
never commit `backend/.env`.

## Tests and build

```powershell
cd backend
npm test
```

```powershell
cd frontend
npm run build
```

## Main API routes

- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`,
  `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
- `GET, POST /api/v1/accounts`, `PATCH, DELETE /api/v1/accounts/:id`
- `GET, POST /api/v1/categories`, `DELETE /api/v1/categories/:id`
- `GET, POST /api/v1/transactions`, `GET, PATCH /api/v1/transactions/:id`
- `POST /api/v1/assistant/chat`
- `POST /api/v1/integrations/telegram/link-code`
- `POST /api/v1/integrations/telegram/webhook`

Finance, assistant and link-code routes require a signed-in user. Telegram
webhook requests are verified using Telegram's secret-token header.
