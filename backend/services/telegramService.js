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
    "/balance - show your account balances",
    "/summary - show this month's income and spending",
    "/ask your question - ask Gemini about your recorded finances",
    "/help - show this guide again",
    "",
    "Add an expense:",
    "Add expense 20 rupees in Food from Cash using Google Pay",
    "",
    "Add income:",
    "Add income 500 rupees in Salary from Main account",
    "",
    "Quickly add money as income:",
    "Add money 0.50 rupee in Bank account",
    "This uses the Other income category. To choose a category, say 'add income' and include its name.",
    "",
    "You can also use /add expense 20 | Food | Main account | Shop | Note",
    "Replace expense with income to add income. Use an existing category and account name.",
    "Income increases the account; an expense reduces it. If you have multiple accounts, include 'from Account name'.",
    "Add 'using Payment method' to an expense if you want to record it. Payment method is optional.",
    "The bot works only in your linked private chat. It can add income and expenses, but not transfers."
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
        const accountAndPayment = details.match(
            /^(?:in|to)\s+(.+?)(?:\s+(?:via|using|through|paid with)\s+(.+))?$/i
        )

        return {
            type,
            amount: match[2].replace(/,/g, ""),
            categoryName: "Other",
            accountName: accountAndPayment?.[1].trim() || "",
            paymentMethod: accountAndPayment?.[2]?.trim() || ""
        }
    }

    const categoryAndAccount = details.match(
        /^(?:in|for|on)\s+(.+?)(?:\s+from\s+(.+?))?(?:\s+(?:via|using|through|paid with)\s+(.+))?$/i
    )

    if (!categoryAndAccount) {
        return {
            type,
            amount: match[2].replace(/,/g, ""),
            categoryName: "",
            accountName: "",
            paymentMethod: ""
        }
    }

    return {
        type,
        amount: match[2].replace(/,/g, ""),
        categoryName: categoryAndAccount[1].trim(),
        accountName: categoryAndAccount[2]?.trim() || "",
        paymentMethod: categoryAndAccount[3]?.trim() || ""
    }
}

function isBalanceQuestion(text) {
    const asksForBalance = /\b(?:balance|how much (?:money )?(?:do i have|have i got)|what(?:'s| is) my (?:account )?balance)\b/i
        .test(text)
    return asksForBalance && !hasDetailedScope(text)
}

function isSummaryQuestion(text) {
    const asksForSummary = /\b(?:summary|this month|monthly (?:income|spending)|income and spending)\b/i
        .test(text)
    return asksForSummary && !hasDetailedScope(text)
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
    await sendMessage(chatId, `Your current balances:\n${lines.join("\n")}\n\n${totalLines.join("\n")}`)
}

async function replyWithSummary(userId, chatId) {
    const totals = await transactionService.getMonthlySummary(userId)

    if (totals.length === 0) {
        await sendMessage(chatId, "No income or spending has been recorded this month.")
        return
    }

    const lines = totals.map((item) => (
        `${item._id.type === "income" ? "Income" : "Spending"}: ${formatMinorUnits(item.amountMinor, item._id.currency)}`
    ))
    await sendMessage(chatId, `This month's summary:\n${lines.join("\n")}\nTransfers are not included.`)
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
        await sendMessage(chatId, "I couldn't find that account. Check its name in PaisaPilot and try again.")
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
        `Saved ${input.type}: ${formatMinorUnits(amountMinor, matchingAccounts[0].currency)} in ${input.categoryName}, ${input.type === "expense" ? "from" : "to"} ${matchingAccounts[0].name}${input.paymentMethod ? ` using ${input.paymentMethod}` : ""}.`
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

    if (name === "start" || name === "help") {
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

    if (name === "balance") {
        await replyWithBalance(connection.userId, message.chat.id)
    } else if (name === "summary") {
        await replyWithSummary(connection.userId, message.chat.id)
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
        await replyWithSummary(connection.userId, message.chat.id)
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
    parseNaturalAddMessage
}
