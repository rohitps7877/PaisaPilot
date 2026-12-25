const mongoose = require("mongoose")
const Account = require("../models/Account")
const Transaction = require("../models/Transaction")
const createHttpError = require("../utils/httpError")

function getBalanceTotals(accounts) {
    const totals = new Map()

    // Keep currencies separate; adding USD and INR would not make a useful total.
    for (const account of accounts) {
        const amountMinor = (totals.get(account.currency) || 0n)
            + BigInt(account.currentBalanceMinor)

        if (amountMinor > BigInt(Number.MAX_SAFE_INTEGER)
            || amountMinor < BigInt(Number.MIN_SAFE_INTEGER)) {
            throw createHttpError(422, `Your total ${account.currency} balance is outside the supported range`)
        }

        totals.set(account.currency, amountMinor)
    }

    return Array.from(totals, ([currency, amountMinor]) => ({
        currency,
        amountMinor: Number(amountMinor)
    })).sort((left, right) => left.currency.localeCompare(right.currency))
}

async function getAccounts(userId) {
    const accounts = await Account.find({ userId, archivedAt: null })
        .sort({ name: 1 })
        .lean()
    const balances = new Map(accounts.map((account) => [
        String(account._id),
        BigInt(account.openingBalanceMinor)
    ]))

    if (accounts.length > 0) {
        const accountIds = accounts.map((account) => account._id)
        const transactions = await Transaction.find({
            userId,
            voidedAt: null,
            $or: [
                { accountId: { $in: accountIds } },
                { destinationAccountId: { $in: accountIds } }
            ]
        })
            .select("type amountMinor accountId destinationAccountId")
            .lean()

        // Calculate balances from the opening amount and each saved transaction.
        for (const transaction of transactions) {
            const amount = BigInt(transaction.amountMinor)
            const sourceId = String(transaction.accountId)
            const destinationId = transaction.destinationAccountId
                ? String(transaction.destinationAccountId)
                : null

            if (transaction.type === "income" && balances.has(sourceId)) {
                balances.set(sourceId, balances.get(sourceId) + amount)
            } else if (transaction.type === "expense" && balances.has(sourceId)) {
                balances.set(sourceId, balances.get(sourceId) - amount)
            } else if (transaction.type === "transfer") {
                if (balances.has(sourceId)) {
                    balances.set(sourceId, balances.get(sourceId) - amount)
                }

                if (destinationId && balances.has(destinationId)) {
                    balances.set(destinationId, balances.get(destinationId) + amount)
                }
            }
        }
    }

    return accounts.map((account) => {
        const currentBalanceMinor = balances.get(String(account._id))

        if (currentBalanceMinor > BigInt(Number.MAX_SAFE_INTEGER)
            || currentBalanceMinor < BigInt(Number.MIN_SAFE_INTEGER)) {
            throw createHttpError(422, "This account balance is outside the supported range")
        }

        return {
            ...account,
            currentBalanceMinor: Number(currentBalanceMinor)
        }
    })
}

async function createAccount(userId, details) {
    return Account.create({ ...details, userId })
}

async function updateAccount(userId, accountId, details) {
    if (!mongoose.isValidObjectId(accountId)) {
        throw createHttpError(400, "Choose a valid account")
    }

    if (details.currency) {
        const existingAccount = await Account.findOne({
            _id: accountId,
            userId,
            archivedAt: null
        }).select("currency")

        if (!existingAccount) {
            throw createHttpError(404, "Account not found")
        }

        if (existingAccount.currency !== details.currency) {
            const hasTransactions = await Transaction.exists({
                userId,
                voidedAt: null,
                $or: [
                    { accountId: existingAccount._id },
                    { destinationAccountId: existingAccount._id }
                ]
            })

            if (hasTransactions) {
                throw createHttpError(409, "Currency cannot be changed after recording activity")
            }
        }
    }

    const account = await Account.findOneAndUpdate(
        { _id: accountId, userId, archivedAt: null },
        details,
        { new: true, runValidators: true }
    )

    if (!account) {
        throw createHttpError(404, "Account not found")
    }

    return account
}

async function archiveAccount(userId, accountId) {
    if (!mongoose.isValidObjectId(accountId)) {
        throw createHttpError(400, "Choose a valid account")
    }

    const account = await Account.findOneAndUpdate(
        { _id: accountId, userId, archivedAt: null },
        { archivedAt: new Date() },
        { new: true }
    )

    if (!account) {
        throw createHttpError(404, "Account not found")
    }

    return account
}

module.exports = {
    getBalanceTotals,
    getAccounts,
    createAccount,
    updateAccount,
    archiveAccount
}
