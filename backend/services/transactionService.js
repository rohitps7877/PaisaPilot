const crypto = require("node:crypto")
const mongoose = require("mongoose")
const Account = require("../models/Account")
const Category = require("../models/Category")
const Transaction = require("../models/Transaction")
const createHttpError = require("../utils/httpError")
const { transactionCreateSchema } = require("./financeValidation")

function escapeRegularExpression(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function removeIdempotencyDetails(transaction) {
    const publicTransaction = typeof transaction.toObject === "function"
        ? transaction.toObject()
        : { ...transaction }

    delete publicTransaction.idempotencyKey
    delete publicTransaction.idempotencyHash
    return publicTransaction
}

async function validateReferences(userId, transaction) {
    const accountIds = [transaction.accountId]

    if (transaction.destinationAccountId) {
        accountIds.push(transaction.destinationAccountId)
    }

    const accounts = await Account.find({
        _id: { $in: accountIds },
        userId,
        archivedAt: null
    }).select("_id currency").lean()

    if (accounts.length !== accountIds.length) {
        throw createHttpError(400, "Choose an active account that belongs to you")
    }

    const sourceAccount = accounts.find(
        (account) => String(account._id) === String(transaction.accountId)
    )

    if (transaction.type === "transfer") {
        const destinationAccount = accounts.find(
            (account) => String(account._id) === String(transaction.destinationAccountId)
        )

        if (sourceAccount.currency !== destinationAccount.currency) {
            throw createHttpError(400, "Transfers must use accounts with the same currency")
        }
    } else {
        const category = await Category.findOne({
            _id: transaction.categoryId,
            userId,
            type: transaction.type,
            archivedAt: null
        }).select("_id")

        if (!category) {
            throw createHttpError(400, "Choose a category that matches the transaction type")
        }
    }

    return sourceAccount.currency
}

async function getTransactions(userId, query) {
    const filter = { userId, voidedAt: null }

    if (query.type) {
        filter.type = query.type
    }

    if (query.accountId) {
        filter.$or = [
            { accountId: query.accountId },
            { destinationAccountId: query.accountId }
        ]
    }

    if (query.categoryId) {
        filter.categoryId = query.categoryId
    }

    if (query.from || query.to) {
        filter.date = {}

        if (query.from) {
            filter.date.$gte = new Date(`${query.from}T00:00:00.000Z`)
        }

        if (query.to) {
            const toExclusive = new Date(`${query.to}T00:00:00.000Z`)
            toExclusive.setUTCDate(toExclusive.getUTCDate() + 1)
            filter.date.$lt = toExclusive
        }
    }

    if (query.search) {
        filter.$and = filter.$and || []
        filter.$and.push({
            $or: [
                { merchant: { $regex: escapeRegularExpression(query.search), $options: "i" } },
                { notes: { $regex: escapeRegularExpression(query.search), $options: "i" } }
            ]
        })
    }

    const skip = (query.page - 1) * query.limit
    const [transactions, total] = await Promise.all([
        Transaction.find(filter)
            .sort({ date: -1, createdAt: -1 })
            .skip(skip)
            .limit(query.limit)
            .populate("accountId", "name type")
            .populate("destinationAccountId", "name type")
            .populate("categoryId", "name type")
            .lean(),
        Transaction.countDocuments(filter)
    ])

    return {
        transactions,
        pagination: {
            page: query.page,
            limit: query.limit,
            total,
            totalPages: Math.ceil(total / query.limit)
        }
    }
}

async function getTransaction(userId, transactionId) {
    if (!mongoose.isValidObjectId(transactionId)) {
        throw createHttpError(400, "Choose a valid transaction")
    }

    const transaction = await Transaction.findOne({
        _id: transactionId,
        userId,
        voidedAt: null
    })
        .populate("accountId", "name type")
        .populate("destinationAccountId", "name type")
        .populate("categoryId", "name type")
        .lean()

    if (!transaction) {
        throw createHttpError(404, "Transaction not found")
    }

    return transaction
}

async function getSummaryForRange(userId, start, end, type) {
    const totals = await Transaction.aggregate([
        {
            $match: {
                userId,
                voidedAt: null,
                date: { $gte: start, $lt: end },
                type: type || { $in: ["income", "expense"] }
            }
        },
        {
            $group: {
                _id: { currency: "$currency", type: "$type" },
                amountMinor: { $sum: "$amountMinor" }
            }
        },
        { $sort: { "_id.currency": 1, "_id.type": 1 } }
    ])

    for (const item of totals) {
        if (!Number.isSafeInteger(item.amountMinor)) {
            throw createHttpError(422, "A summary total is outside the supported amount range")
        }
    }

    return totals
}

async function getMonthlySummary(userId, date = new Date()) {
    const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
    return getSummaryForRange(userId, start, date)
}

async function createTransaction(userId, details, idempotencyKey) {
    let idempotencyHash

    if (idempotencyKey) {
        // Webhook retries can safely reuse a key without saving a transaction twice.
        if (idempotencyKey.length > 128 || !/^[\w:-]+$/.test(idempotencyKey)) {
            throw createHttpError(400, "Invalid transaction request key")
        }

        idempotencyHash = crypto.createHash("sha256")
            .update(JSON.stringify(details))
            .digest("hex")

        const existing = await Transaction.findOne({ userId, idempotencyKey })
            .select("+idempotencyKey +idempotencyHash")
            .lean()

        if (existing) {
            if (existing.idempotencyHash !== idempotencyHash) {
                throw createHttpError(409, "This request key was already used for another transaction")
            }

            return { transaction: removeIdempotencyDetails(existing), created: false }
        }
    }

    const currency = await validateReferences(userId, details)

    try {
        const transaction = await Transaction.create({
            ...details,
            userId,
            currency,
            idempotencyKey,
            idempotencyHash
        })
        return { transaction: removeIdempotencyDetails(transaction), created: true }
    } catch (error) {
        if (error.code === 11000 && idempotencyKey) {
            const existing = await Transaction.findOne({ userId, idempotencyKey })
                .select("+idempotencyKey +idempotencyHash")
                .lean()

            if (existing && existing.idempotencyHash === idempotencyHash) {
                return { transaction: removeIdempotencyDetails(existing), created: false }
            }
        }

        throw error
    }
}

async function updateTransaction(userId, transactionId, details) {
    if (!mongoose.isValidObjectId(transactionId)) {
        throw createHttpError(400, "Choose a valid transaction")
    }

    const transaction = await Transaction.findOne({
        _id: transactionId,
        userId,
        voidedAt: null
    })

    if (!transaction) {
        throw createHttpError(404, "Transaction not found")
    }

    const mergedDetails = {
        type: transaction.type,
        amountMinor: details.amountMinor ?? transaction.amountMinor,
        date: details.date ?? transaction.date,
        accountId: details.accountId ?? String(transaction.accountId),
        merchant: details.merchant ?? transaction.merchant,
        paymentMethod: details.paymentMethod ?? transaction.paymentMethod,
        notes: details.notes ?? transaction.notes
    }
    const destinationAccountId = details.destinationAccountId
        ?? (transaction.destinationAccountId ? String(transaction.destinationAccountId) : undefined)
    const categoryId = details.categoryId
        ?? (transaction.categoryId ? String(transaction.categoryId) : undefined)

    if (destinationAccountId) {
        mergedDetails.destinationAccountId = destinationAccountId
    }

    if (categoryId) {
        mergedDetails.categoryId = categoryId
    }

    const parsed = transactionCreateSchema.safeParse(mergedDetails)

    if (!parsed.success) {
        throw createHttpError(400, parsed.error.issues[0].message)
    }

    const currency = await validateReferences(userId, parsed.data)
    Object.assign(transaction, parsed.data, { currency })
    await transaction.save()

    return transaction
}

module.exports = {
    getTransactions,
    getTransaction,
    getSummaryForRange,
    getMonthlySummary,
    createTransaction,
    updateTransaction
}
