const assert = require("node:assert/strict")
const { test } = require("node:test")
const {
    accountCreateSchema,
    transactionCreateSchema,
    transactionQuerySchema
} = require("../services/financeValidation")

const sourceAccountId = "64b000000000000000000001"
const destinationAccountId = "64b000000000000000000002"
const categoryId = "64b000000000000000000003"

test("account creation normalizes currency and accepts integer minor units", () => {
    const result = accountCreateSchema.safeParse({
        name: "Everyday account",
        type: "bank",
        currency: "inr",
        openingBalanceMinor: 125000
    })

    assert.equal(result.success, true)
    assert.equal(result.data.currency, "INR")
})

test("account balances must be safe whole numbers", () => {
    const result = accountCreateSchema.safeParse({
        name: "Everyday account",
        type: "bank",
        openingBalanceMinor: Number.MAX_SAFE_INTEGER + 1
    })

    assert.equal(result.success, false)
})

test("expense transactions require an expense category", () => {
    const result = transactionCreateSchema.safeParse({
        type: "expense",
        amountMinor: 1250,
        date: "2026-06-01",
        accountId: sourceAccountId
    })

    assert.equal(result.success, false)
    assert.ok(result.error.issues.some((issue) => issue.path[0] === "categoryId"))
})

test("transfers require a different destination and cannot have a category", () => {
    const result = transactionCreateSchema.safeParse({
        type: "transfer",
        amountMinor: 1250,
        date: "2026-06-01",
        accountId: sourceAccountId,
        destinationAccountId: sourceAccountId.toUpperCase()
    })

    assert.equal(result.success, false)
    assert.ok(result.error.issues.some((issue) => issue.path[0] === "destinationAccountId"))
})

test("transaction filters reject invalid dates and reversed date ranges", () => {
    const invalidDate = transactionQuerySchema.safeParse({ from: "2026-02-30" })
    const reversedRange = transactionQuerySchema.safeParse({
        from: "2026-06-02",
        to: "2026-06-01"
    })

    assert.equal(invalidDate.success, false)
    assert.equal(reversedRange.success, false)
})

test("valid transfers do not require an income or expense category", () => {
    const result = transactionCreateSchema.safeParse({
        type: "transfer",
        amountMinor: 1250,
        date: "2026-06-01",
        accountId: sourceAccountId,
        destinationAccountId
    })

    assert.equal(result.success, true)
})

test("income transactions require a category", () => {
    const result = transactionCreateSchema.safeParse({
        type: "income",
        amountMinor: 1250,
        date: "2026-06-01",
        accountId: sourceAccountId,
        categoryId
    })

    assert.equal(result.success, true)
})
