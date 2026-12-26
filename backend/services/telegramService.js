const crypto = require("node:crypto")
const Account = require("../models/Account")
const TelegramConnection = require("../models/TelegramConnection")
const env = require("../config/env")
const createHttpError = require("../utils/httpError")
const accountService = require("./accountService")
const categoryService = require("./categoryService")
const geminiService = require("./geminiService")
const transactionService = require("./transactionService")
const { transactionCreateSchema } = require("./financeValidation")

const telegramHelpMessage = [
    "How to use the PaisaPilot bot:",
    "",
    "/balance, /accounts, /total - show account balances and totals by currency",
    "/summary - show this month's income and spending",
    "/summary year 2025 - show a year's totals",
    "/summary month 2025-12 - show a month's totals",
    "/summary expense year 2025 - show only expenses for a year",
    "/transactions, /recent - show your 10 latest transactions",
    "/categories - list your income and expense categories",
    "/transfer 50 | Cash | Saving account | Optional note",
    "/ask your question - ask Gemini about your recorded finances",
    "/start, /help - show this guide again",
    "/link CODE - connect your PaisaPilot account",
    "",
    "You can ask naturally too:",
    "How much did I spend this year?",
    "How much did I spend in 2025?",
    "Show my latest transactions",
    "Transfer 50 rupees from Cash to Saving account",
    "",
    "Add an expense:",
    "Add expense 20 rupees in Food from Cash using Google Pay",
    "Add expense 238 rupees in Food from Saving account in Zomato",
    "",
    "Add income:",
    "Add income 500 rupees in Salary from Main account",
    "",
    "Quickly add money as income:",
    "Add money 0.50 rupee in Saving account from Mohit",
    "This uses the Other income category. To choose a category, say 'add income' and include its name.",
    "In this format, 'in' names the account and optional 'from' names the person or source.",
    "You can use the same account-and-source format with 'add income' when the name after 'in' is an account, not a category.",
    "",
    "You can also use /add expense 20 | Food | Main account | Shop | Note",
    "Replace expense with income to add income. Use an existing category and account name.",
    "Income increases the account; an expense reduces it. If you have multiple accounts, include 'from Account name'.",
    "Add 'using Payment method' to an expense if you want to record it. Payment method is optional.",
    "Transfers need two different accounts in the same currency. They change balances but are not income or spending.",
    "Balance totals combine accounts in the same currency. Different currencies are never added together.",
    "The bot works only in your linked private chat."
].join("\n")

function hashLinkCode(code) {
    return crypto.createHash("sha256").update(code).digest("hex")
}

async function createLinkCode(userId) {
    const code = crypto.randomBytes(8).toString("hex").toUpperCase()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)

    // Store only a hash so the temporary link code cannot be reused from the database.
    await TelegramConnection.findOneAndUpdate(
        { userId },
        {
            $set: {
                linkCodeHash: hashLinkCode(code),
                linkCodeExpiresAt: expiresAt
            },
            $setOnInsert: { userId }
        },
        { upsert: true, new: true }
    )

    return { code, expiresAt }
}

function parseAddCommand(text) {
    const sections = text.split("|").map((section) => section.trim())
    const commandParts = sections.shift().split(/\s+/)

    if (commandParts.length !== 3 || commandParts[0].split("@")[0].toLowerCase() !== "/add") {
        return null
    }

    const type = commandParts[1].toLowerCase()
    const categoryName = sections.shift()
    const accountName = sections.shift()

    if (!["income", "expense"].includes(type) || !categoryName || !accountName) {
        return null
    }

    return {
        type,
        amount: commandParts[2],
        categoryName,
        accountName,
        merchant: sections.shift() || "",
        paymentMethod: "",
        notes: sections.join(" | ")
    }
}

function parseTransferCommand(text) {
    const sections = text.split("|").map((section) => section.trim())
    const commandParts = sections.shift().split(/\s+/)

    if (commandParts.length !== 2 || commandParts[0].split("@")[0].toLowerCase() !== "/transfer") {
        return null
    }

    const sourceAccountName = sections.shift()
    const destinationAccountName = sections.shift()

    if (!sourceAccountName || !destinationAccountName) {
        return null
    }

    return {
        amount: commandParts[1],
        sourceAccountName,
        destinationAccountName,
        notes: sections.join(" | ")
    }
}

function parseNaturalAddMessage(text) {
    // Examples: "add expense 20 rupees in Food from Cash" and "add money 0.50 rupee in Bank".
    const match = text.match(
        /^\s*(?:please\s+)?add\s+(expense|income|money)\s+(?:₹|rs\.?\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(?:rupees?|rs\.?|₹)?\s*(.*)$/i
    )

    if (!match) {
        return null
    }

    const type = match[1].toLowerCase() === "money"
        ? "income"
        : match[1].toLowerCase()
    const details = match[3].trim()

    if (match[1].toLowerCase() === "money") {
        const accountSourceAndPayment = details.match(
            /^(?:in|to)\s+(.+?)(?:\s+from\s+(.+?))?(?:\s+(?:via|using|through|paid with)\s+(.+))?$/i
        )

        return {
            type,
            amount: match[2].replace(/,/g, ""),
            categoryName: "Other",
            accountName: accountSourceAndPayment?.[1].trim() || "",
            merchant: accountSourceAndPayment?.[2]?.trim() || "",
            paymentMethod: accountSourceAndPayment?.[3]?.trim() || ""
        }
    }

    let remainingDetails = details.replace(/,\s*/g, " ").trim()
    let merchant = ""
    let notes = ""

    const noteMatch = remainingDetails.match(
        /(?:\s+|^)(?:note|notes)\s*:?\s*(.+)$/i
    )
    if (noteMatch) {
        notes = noteMatch[1].trim()
        remainingDetails = remainingDetails.slice(0, noteMatch.index).trim()
    }

    const merchantMatch = remainingDetails.match(
        /\s+(?:at|in)\s+([\s\S]+)$/i
    )
    if (merchantMatch && /\s+from\s+/i.test(remainingDetails.slice(0, merchantMatch.index))) {
        merchant = merchantMatch[1].trim()
        remainingDetails = remainingDetails.slice(0, merchantMatch.index).trim()
    }

    const paymentMatch = remainingDetails.match(
        /\s+(?:via|using|through|paid with)\s+(.+)$/i
    )
    let paymentMethod = ""
    if (paymentMatch) {
        paymentMethod = paymentMatch[1].trim()
        remainingDetails = remainingDetails.slice(0, paymentMatch.index).trim()
    }

    const categoryAndAccount = remainingDetails.match(
        /^(?:in|for|on)\s+(.+?)(?:\s+from\s+(.+))?$/i
    )

    if (!categoryAndAccount) {
        return {
            type,
            amount: match[2].replace(/,/g, ""),
            categoryName: "",
            accountName: "",
            merchant,
            paymentMethod,
            notes
        }
    }

    return {
        type,
        amount: match[2].replace(/,/g, ""),
        categoryName: categoryAndAccount[1].trim(),
        accountName: categoryAndAccount[2]?.trim() || "",
        merchant,
        paymentMethod,
        notes
    }
}

function resolveIncomeInput(input, accounts, categories) {
    if (input.type !== "income") {
        return input
    }

    const categoryName = input.categoryName.toLowerCase()
    const hasMatchingCategory = categories.some(
        (category) => category.type === "income" && category.name.toLowerCase() === categoryName
    )
    const account = accounts.find(
        (candidate) => candidate.name.toLowerCase() === categoryName
    )
    const sourceIsAccount = accounts.some(
        (candidate) => candidate.name.toLowerCase() === input.accountName.toLowerCase()
    )

    if (hasMatchingCategory || !account || sourceIsAccount) {
        return input
    }

    return {
        ...input,
        categoryName: "Other",
        accountName: account.name,
        merchant: input.accountName || input.merchant
    }
}

function parseNaturalTransferMessage(text) {
    const match = text.match(
        /^\s*(?:please\s+)?(?:transfer|move)(?:\s+money)?\s+(?:₹|rs\.?\s*)?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(?:rupees?|rs\.?|₹)?\s+from\s+(.+?)\s+to\s+(.+?)(?:\s+for\s+(.+))?$/i
    )

    if (!match) {
        return null
    }

    return {
        amount: match[1].replace(/,/g, ""),
        sourceAccountName: match[2].trim(),
        destinationAccountName: match[3].trim(),
        notes: match[4]?.trim() || ""
    }
}

function isBalanceQuestion(text) {
    const asksForBalance = /\b(?:balances?|how much (?:money )?(?:do i have|have i got)|what(?:'s| is) my (?:account )?balance)\b/i
        .test(text)
    const asksForAllBalances = /\b(?:account balances?|balances? for (?:all|my) accounts?|(?:all|every) (?:of )?(?:my )?accounts?)\b/i
        .test(text)
    return asksForBalance && (!hasDetailedScope(text) || asksForAllBalances)
}

function isSummaryQuestion(text) {
    const hasSummaryIntent = /\b(?:summary|spend|spent|spending|expenses?|income|earned|monthly|yearly|annually)\b/i
        .test(text)
    const hasTimePeriod = /\b(?:this|last|current|throughout the)?\s*(?:month|year|annually|yearly|monthly)\b|\b(?:19|20)\d{2}\b/i
        .test(text)
    const asksForIncomeAndSpending = /\b(?:income and spending|spending and income)\b/i.test(text)

    return asksForIncomeAndSpending || (hasSummaryIntent && (hasTimePeriod || /\bsummary\b/i.test(text)))
}

function createSummaryRange(period, value, type, now, offset = 0) {
    let start
    let end

    if (period === "year") {
        const year = value ? Number(value) : now.getUTCFullYear() + offset
        start = new Date(Date.UTC(year, 0, 1))
        end = new Date(Date.UTC(year + 1, 0, 1))
    } else {
        let year = now.getUTCFullYear()
        let month = now.getUTCMonth()

        if (value) {
            const [yearValue, monthValue] = value.split("-").map(Number)
            year = yearValue
            month = monthValue - 1
        } else {
            const monthStart = new Date(Date.UTC(year, month + offset, 1))
            year = monthStart.getUTCFullYear()
            month = monthStart.getUTCMonth()
        }

        start = new Date(Date.UTC(year, month, 1))
        end = new Date(Date.UTC(year, month + 1, 1))
    }

    if (end > now) {
        end = now
    }

    return {
        start,
        end,
        type,
        label: period === "year"
            ? String(start.getUTCFullYear())
            : new Intl.DateTimeFormat("en", {
                month: "long",
                year: "numeric",
                timeZone: "UTC"
            }).format(start)
    }
}

function parseSummaryCommand(argumentsText, now = new Date()) {
    const parts = argumentsText.trim().toLowerCase().split(/\s+/).filter(Boolean)
    let type
    let period = "month"

    if (parts[0] === "income" || parts[0] === "expense") {
        type = parts.shift()
    }

    if (parts[0] === "month" || parts[0] === "year") {
        period = parts.shift()
    }

    if (parts.length > 1) {
        return null
    }

    const value = parts[0]

    if (period === "year" && value && !/^\d{4}$/.test(value)) {
        return null
    }

    if (period === "month" && value && !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
        return null
    }

    return createSummaryRange(period, value, type, now)
}

function parseNaturalSummaryQuestion(text, now = new Date()) {
    if (!isSummaryQuestion(text)) {
        return null
    }

    const normalized = text.toLowerCase()
    const asksAboutExpenses = /\b(?:expense|expenses|spend|spent|spending)\b/i.test(text)
    const asksAboutIncome = /\b(?:income|earned)\b/i.test(text)
    const type = asksAboutExpenses && asksAboutIncome
        ? undefined
        : asksAboutExpenses
            ? "expense"
            : asksAboutIncome
                ? "income"
                : undefined
    const explicitMonth = normalized.match(/\b((?:19|20)\d{2}-(?:0[1-9]|1[0-2]))\b/)
    const explicitYear = normalized.match(/\b((?:19|20)\d{2})\b/)

    if (explicitMonth) {
        return createSummaryRange("month", explicitMonth[1], type, now)
    }

    if (explicitYear) {
        return createSummaryRange("year", explicitYear[1], type, now)
    }

    if (/\b(last|previous) year\b/i.test(text)) {
        return createSummaryRange("year", undefined, type, now, -1)
    }

    if (/\b(?:year|yearly|annual|annually)\b/i.test(text)) {
        return createSummaryRange("year", undefined, type, now)
    }

    if (/\b(last|previous) month\b/i.test(text)) {
        return createSummaryRange("month", undefined, type, now, -1)
    }

    return createSummaryRange("month", undefined, type, now)
}

function isRecentTransactionsQuestion(text) {
    const asksForRecentActivity = /\b(?:recent|latest|last(?: \d+)?|transaction history)\b/i.test(text)
    const asksToListTransactions = /\b(?:show|list|view)\b.*\btransactions?\b/i.test(text)
    return (asksForRecentActivity || asksToListTransactions) && /\btransactions?\b/i.test(text)
}

function isAccountsQuestion(text) {
    return /\b(?:list|show|what|which)\b.*\baccounts?\b|\baccounts?\b.*\b(list|balances?)\b/i
        .test(text)
}

function isCategoriesQuestion(text) {
    return /\b(?:list|show|what|which)\b.*\bcategories\b|\bcategory list\b/i
        .test(text)
}

function isHelpQuestion(text) {
    return /^\s*(?:help|commands|what can you do)\s*[?.!]*\s*$/i.test(text)
}

function hasDetailedScope(text) {
    // Detailed questions go to Gemini so it can use account and category context.
    return /\b(?:in|on|from|for|using|via|through|account|cash|bank|wallet|category|upi|phonepe|paytm|google pay|gpay)\b/i
        .test(text)
}

function amountToMinorUnits(value, currency) {
    // BigInt keeps decimal currency conversion exact; floating-point math can round.
    const digits = new Intl.NumberFormat("en", {
        style: "currency",
        currency
    }).resolvedOptions().maximumFractionDigits
    const pattern = digits === 0
        ? /^\d+$/
        : new RegExp(`^\\d+(?:\\.\\d{1,${digits}})?$`)

    if (!pattern.test(value)) {
        throw new Error(`Enter an amount with up to ${digits} decimal places`)
    }

    const [whole, fraction = ""] = value.split(".")
    const amount = BigInt(whole) * (10n ** BigInt(digits))
        + BigInt(digits === 0 ? "0" : fraction.padEnd(digits, "0"))

    if (amount <= 0n || amount > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("Enter an amount within the supported range")
    }

    return Number(amount)
}

function formatMinorUnits(amountMinor, currency) {
    if (!Number.isSafeInteger(amountMinor)) {
        throw createHttpError(422, "The total is outside the supported amount range")
    }

    const digits = new Intl.NumberFormat("en", {
        style: "currency",
        currency
    }).resolvedOptions().maximumFractionDigits
    const amount = BigInt(amountMinor)
    const isNegative = amount < 0n
    const absoluteAmount = isNegative ? -amount : amount
    const divisor = 10n ** BigInt(digits)
    const whole = new Intl.NumberFormat("en-IN").format(Number(absoluteAmount / divisor))
    const fraction = digits > 0
        ? `.${(absoluteAmount % divisor).toString().padStart(digits, "0")}`
        : ""

    return `${currency} ${isNegative ? "-" : ""}${whole}${fraction}`
}

async function sendMessage(chatId, text) {
    if (!env.TELEGRAM_BOT_TOKEN) {
        throw createHttpError(503, "Telegram bot is not configured", true)
    }

    let response

    try {
        response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id: chatId,
                text: text.slice(0, 3500)
            }),
            signal: AbortSignal.timeout(10000)
        })
    } catch {
        console.error("Could not reach the Telegram Bot API")
        throw createHttpError(502, "Telegram is temporarily unavailable")
    }

    if (!response.ok) {
        console.error(`Telegram Bot API returned HTTP ${response.status}`)
        throw createHttpError(502, "Telegram is temporarily unavailable")
    }
}

async function linkTelegramAccount(message, code) {
    if (!code || !/^[a-f0-9]{16}$/i.test(code)) {
        await sendMessage(message.chat.id, "That link code is invalid or expired. Generate a new code in PaisaPilot.")
        return
    }

    try {
        const linkCodeHash = hashLinkCode(code.toUpperCase())
        const telegramUserId = String(message.from.id)
        const targetConnection = await TelegramConnection.findOne({
            linkCodeHash,
            linkCodeExpiresAt: { $gt: new Date() }
        }).select("userId telegramUserId")

        if (!targetConnection) {
            await sendMessage(message.chat.id, "That link code is invalid or expired. Generate a new code in PaisaPilot.")
            return
        }

        if (targetConnection.telegramUserId
            && targetConnection.telegramUserId !== telegramUserId) {
            await sendMessage(message.chat.id, "This PaisaPilot account is already linked to a different Telegram account.")
            return
        }

        const codeUsed = await TelegramConnection.findOneAndUpdate(
            {
                _id: targetConnection._id,
                linkCodeHash,
                linkCodeExpiresAt: { $gt: new Date() }
            },
            { $set: { linkCodeHash: null, linkCodeExpiresAt: null } },
            { new: true }
        ).select("userId")

        if (!codeUsed) {
            await sendMessage(message.chat.id, "That link code is invalid or expired. Generate a new code in PaisaPilot.")
            return
        }

        const previousConnection = await TelegramConnection.findOneAndUpdate(
            {
                telegramUserId,
                userId: { $ne: codeUsed.userId }
            },
            { $set: { telegramUserId: null, chatId: null } },
            { new: false }
        ).select("_id")

        await TelegramConnection.findByIdAndUpdate(codeUsed._id, {
            $set: {
                telegramUserId,
                chatId: String(message.chat.id)
            }
        })

        const confirmation = previousConnection
            ? "Your Telegram chat is now linked to the new PaisaPilot account. The previous account has been unlinked."
            : "Your Telegram chat is now linked to PaisaPilot."
        await sendMessage(message.chat.id, `${confirmation}\n\n${telegramHelpMessage}`)
    } catch (error) {
        if (error.code === 11000) {
            await sendMessage(message.chat.id, "This Telegram or PaisaPilot account is linked elsewhere. Generate a new link code and try again.")
            return
        }

        throw error
    }
}

async function getLinkedConnection(message) {
    return TelegramConnection.findOne({
        telegramUserId: String(message.from.id),
        chatId: String(message.chat.id)
    }).select("userId")
}

async function replyWithBalance(userId, chatId) {
    const accounts = await accountService.getAccounts(userId)

    if (accounts.length === 0) {
        await sendMessage(chatId, "You do not have any accounts yet. Add one in PaisaPilot first.")
        return
    }

    const lines = accounts.map((account) => (
        `${account.name}: ${formatMinorUnits(account.currentBalanceMinor, account.currency)}`
    ))
    const totals = accountService.getBalanceTotals(accounts)
    const totalLines = totals.map((total) => (
        `Total available in ${total.currency}: ${formatMinorUnits(total.amountMinor, total.currency)}`
    ))
    await sendMessage(
        chatId,
        `Your current balances:\n${lines.join("\n")}\n\n${totalLines.join("\n")}\nTotals combine accounts with the same currency only.`
    )
}

async function replyWithRecentTransactions(userId, chatId) {
    const { transactions } = await transactionService.getTransactions(userId, {
        page: 1,
        limit: 10
    })

    if (transactions.length === 0) {
        await sendMessage(chatId, "You have no transactions yet.")
        return
    }

    const lines = transactions.map((transaction) => {
        const date = new Intl.DateTimeFormat("en", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC"
        }).format(new Date(transaction.date))
        const amount = formatMinorUnits(transaction.amountMinor, transaction.currency)

        if (transaction.type === "transfer") {
            return `${date} - Transfer ${amount}: ${transaction.accountId?.name || "Account"} to ${transaction.destinationAccountId?.name || "Account"}`
        }

        const type = transaction.type === "income" ? "Income" : "Expense"
        const category = transaction.categoryId?.name || "Uncategorized"
        const account = transaction.accountId?.name || "Account"
        const source = transaction.merchant ? ` (${transaction.merchant})` : ""
        return `${date} - ${type} ${amount}: ${category} in ${account}${source}`
    })

    await sendMessage(chatId, `Your 10 latest transactions:\n${lines.join("\n")}`)
}

async function replyWithCategories(userId, chatId) {
    const categories = await categoryService.getCategories(userId)
    const incomeCategories = categories
        .filter((category) => category.type === "income")
        .map((category) => category.name)
    const expenseCategories = categories
        .filter((category) => category.type === "expense")
        .map((category) => category.name)

    await sendMessage(
        chatId,
        `Income categories: ${incomeCategories.join(", ") || "None"}\nExpense categories: ${expenseCategories.join(", ") || "None"}`
    )
}

async function replyWithSummary(userId, chatId, request) {
    const totals = await transactionService.getSummaryForRange(
        userId,
        request.start,
        request.end,
        request.type
    )

    if (totals.length === 0) {
        const activity = request.type === "expense"
            ? "expenses"
            : request.type === "income"
                ? "income"
                : "income or spending"
        await sendMessage(chatId, `No ${activity} was recorded for ${request.label}.`)
        return
    }

    const lines = totals.map((item) => (
        `${item._id.type === "income" ? "Income" : "Spending"}: ${formatMinorUnits(item.amountMinor, item._id.currency)}`
    ))
    await sendMessage(chatId, `Summary for ${request.label}:\n${lines.join("\n")}\nTransfers are not included.`)
}

async function addTransaction(userId, chatId, updateId, input, date) {
    if (!input) {
        await sendMessage(chatId, "Try: add expense 20 rupees in Food from Main account, add income 500 rupees in Salary from Main account, or add money 0.50 rupee in Main account.")
        return
    }

    if (!input.categoryName) {
        await sendMessage(chatId, "Tell me the category too. For example: add expense 20 rupees in Food.")
        return
    }

    const [accounts, categories] = await Promise.all([
        Account.find({ userId, archivedAt: null }).select("_id name currency").lean(),
        categoryService.getCategories(userId)
    ])
    input = resolveIncomeInput(input, accounts, categories)
    const matchingTypeCategories = categories.filter((category) => category.type === input.type)
    const matchingAccounts = input.accountName
        ? accounts.filter((account) => account.name.toLowerCase() === input.accountName.toLowerCase())
        : accounts
    const matchingCategories = matchingTypeCategories.filter(
        (category) => category.name.toLowerCase() === input.categoryName.toLowerCase()
    )

    if (accounts.length === 0) {
        await sendMessage(chatId, "You do not have an active account yet. Add one in PaisaPilot first.")
        return
    }

    if (!input.accountName && matchingAccounts.length > 1) {
        const accountNames = matchingAccounts.map((account) => account.name).join(", ")
        await sendMessage(chatId, `Which account should I use? Your accounts are: ${accountNames}.\nTry: add ${input.type} ${input.amount} rupees in ${input.categoryName} from Account name.`)
        return
    }

    if (matchingAccounts.length !== 1) {
        const accountNames = accounts.map((account) => account.name).join(", ")
        await sendMessage(
            chatId,
            `I couldn't identify one active account named "${input.accountName}". Your active accounts are: ${accountNames}. Use an account name exactly as it appears in PaisaPilot.`
        )
        return
    }

    if (matchingCategories.length !== 1) {
        const availableCategories = matchingTypeCategories.map((category) => category.name)
        const categoryMessage = availableCategories.length > 0
            ? `Available ${input.type} categories: ${availableCategories.join(", ")}.`
            : `Add an ${input.type} category in PaisaPilot first.`
        await sendMessage(chatId, `I couldn't find a ${input.type} category named "${input.categoryName}". ${categoryMessage}`)
        return
    }

    let amountMinor

    try {
        amountMinor = amountToMinorUnits(input.amount, matchingAccounts[0].currency)
    } catch (error) {
        await sendMessage(chatId, error.message)
        return
    }

    const parsed = transactionCreateSchema.safeParse({
        type: input.type,
        amountMinor,
        date,
        accountId: String(matchingAccounts[0]._id),
        categoryId: String(matchingCategories[0]._id),
        merchant: input.merchant,
        paymentMethod: input.paymentMethod,
        notes: input.notes
    })

    if (!parsed.success) {
        await sendMessage(chatId, parsed.error.issues[0].message)
        return
    }

    await transactionService.createTransaction(
        userId,
        parsed.data,
        `telegram-${updateId}`
    )
    await sendMessage(
        chatId,
        `Saved ${input.type}: ${formatMinorUnits(amountMinor, matchingAccounts[0].currency)} in ${input.categoryName}, ${input.type === "expense" ? "from" : "to"} ${matchingAccounts[0].name}${input.type === "income" && input.merchant ? ` (source: ${input.merchant})` : ""}${input.paymentMethod ? ` using ${input.paymentMethod}` : ""}.`
    )
}

async function transferMoney(userId, chatId, updateId, input, date) {
    if (!input) {
        await sendMessage(chatId, "Try: Transfer 50 rupees from Cash to Saving account, or /transfer 50 | Cash | Saving account | Optional note.")
        return
    }

    const accounts = await Account.find({ userId, archivedAt: null })
        .select("_id name currency")
        .lean()

    if (accounts.length < 2) {
        await sendMessage(chatId, "Add at least two active accounts in PaisaPilot before recording a transfer.")
        return
    }

    const sourceAccounts = accounts.filter(
        (account) => account.name.toLowerCase() === input.sourceAccountName.toLowerCase()
    )
    const destinationAccounts = accounts.filter(
        (account) => account.name.toLowerCase() === input.destinationAccountName.toLowerCase()
    )

    if (sourceAccounts.length !== 1 || destinationAccounts.length !== 1) {
        const accountNames = accounts.map((account) => account.name).join(", ")
        await sendMessage(
            chatId,
            `I couldn't identify both accounts. Active accounts: ${accountNames}. Use each account's exact name; rename duplicate account names in PaisaPilot if needed.`
        )
        return
    }

    const sourceAccount = sourceAccounts[0]
    const destinationAccount = destinationAccounts[0]

    if (String(sourceAccount._id) === String(destinationAccount._id)) {
        await sendMessage(chatId, "Choose two different accounts for a transfer.")
        return
    }

    if (sourceAccount.currency !== destinationAccount.currency) {
        await sendMessage(
            chatId,
            `These accounts use different currencies (${sourceAccount.currency} and ${destinationAccount.currency}). Transfers require matching currencies.`
        )
        return
    }

    let amountMinor

    try {
        amountMinor = amountToMinorUnits(input.amount, sourceAccount.currency)
    } catch (error) {
        await sendMessage(chatId, error.message)
        return
    }

    const parsed = transactionCreateSchema.safeParse({
        type: "transfer",
        amountMinor,
        date,
        accountId: String(sourceAccount._id),
        destinationAccountId: String(destinationAccount._id),
        notes: input.notes
    })

    if (!parsed.success) {
        await sendMessage(chatId, parsed.error.issues[0].message)
        return
    }

    await transactionService.createTransaction(
        userId,
        parsed.data,
        `telegram-${updateId}`
    )
    await sendMessage(
        chatId,
        `Transferred ${formatMinorUnits(amountMinor, sourceAccount.currency)} from ${sourceAccount.name} to ${destinationAccount.name}.`
    )
}

function getCommand(text) {
    const match = text.match(/^\/([a-z]+)(?:@\w+)?\b/i)
    return match ? {
        name: match[1].toLowerCase(),
        arguments: text.slice(match[0].length).trim()
    } : { name: "", arguments: "" }
}

async function handleUpdate(update) {
    const message = update.message

    if (typeof message?.text !== "string"
        || !Number.isSafeInteger(message.from?.id)
        || !Number.isSafeInteger(message.chat?.id)
        || !Number.isSafeInteger(message.date)
        || message.from.is_bot
        || message.chat.type !== "private") {
        return
    }

    const { name, arguments: commandArguments } = getCommand(message.text.trim())

    if (name === "start" || name === "help" || (!name && isHelpQuestion(message.text))) {
        await sendMessage(message.chat.id, telegramHelpMessage)
        return
    }

    if (name === "link") {
        await linkTelegramAccount(message, commandArguments.split(/\s+/)[0])
        return
    }

    const connection = await getLinkedConnection(message)

    if (!connection) {
        await sendMessage(message.chat.id, "Link your PaisaPilot account first. Open Telegram settings in PaisaPilot and send /link CODE.")
        return
    }

    if (name === "balance" || name === "accounts" || name === "total") {
        await replyWithBalance(connection.userId, message.chat.id)
    } else if (name === "summary") {
        const request = parseSummaryCommand(commandArguments)

        if (!request) {
            await sendMessage(message.chat.id, "Use /summary, /summary year 2025, /summary month 2025-12, or /summary expense year 2025.")
            return
        }

        await replyWithSummary(connection.userId, message.chat.id, request)
    } else if (name === "transactions" || name === "recent") {
        await replyWithRecentTransactions(connection.userId, message.chat.id)
    } else if (name === "categories") {
        await replyWithCategories(connection.userId, message.chat.id)
    } else if (name === "transfer") {
        await transferMoney(
            connection.userId,
            message.chat.id,
            update.update_id,
            parseTransferCommand(message.text),
            new Date(message.date * 1000)
        )
    } else if (name === "add") {
        await addTransaction(
            connection.userId,
            message.chat.id,
            update.update_id,
            parseAddCommand(message.text),
            new Date(message.date * 1000)
        )
    } else if (!name && isBalanceQuestion(message.text)) {
        await replyWithBalance(connection.userId, message.chat.id)
    } else if (!name && isSummaryQuestion(message.text)) {
        const request = parseNaturalSummaryQuestion(message.text)
        await replyWithSummary(connection.userId, message.chat.id, request)
    } else if (!name && isRecentTransactionsQuestion(message.text)) {
        await replyWithRecentTransactions(connection.userId, message.chat.id)
    } else if (!name && isAccountsQuestion(message.text)) {
        await replyWithBalance(connection.userId, message.chat.id)
    } else if (!name && isCategoriesQuestion(message.text)) {
        await replyWithCategories(connection.userId, message.chat.id)
    } else if (!name && /^\s*(?:please\s+)?(?:transfer|move)(?:\s+money)?\b/i.test(message.text)) {
        await transferMoney(
            connection.userId,
            message.chat.id,
            update.update_id,
            parseNaturalTransferMessage(message.text),
            new Date(message.date * 1000)
        )
    } else if (!name && /^\s*(?:please\s+)?add\s+(?:expense|income|money)\b/i.test(message.text)) {
        await addTransaction(
            connection.userId,
            message.chat.id,
            update.update_id,
            parseNaturalAddMessage(message.text),
            new Date(message.date * 1000)
        )
    } else if ((name === "ask" && commandArguments) || !name) {
        const question = name === "ask" ? commandArguments : message.text

        if (question.length > 500) {
            await sendMessage(message.chat.id, "Keep your question under 500 characters.")
            return
        }

        const reply = await geminiService.askGemini(connection.userId, [
            { role: "user", text: question }
        ])
        await sendMessage(message.chat.id, reply)
    } else if (name === "ask") {
        await sendMessage(message.chat.id, "Use /ask followed by a short question.")
    } else {
        await sendMessage(message.chat.id, "I don't recognize that command. Send /help for available commands.")
    }
}

module.exports = {
    amountToMinorUnits,
    createLinkCode,
    formatMinorUnits,
    handleUpdate,
    isBalanceQuestion,
    isSummaryQuestion,
    parseAddCommand,
    parseNaturalAddMessage,
    resolveIncomeInput,
    parseNaturalSummaryQuestion,
    parseNaturalTransferMessage,
    parseSummaryCommand,
    parseTransferCommand
}
