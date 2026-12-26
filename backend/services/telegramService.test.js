process.env.NODE_ENV = "test"
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/paisapilot-test"

const assert = require("node:assert/strict")
const test = require("node:test")
const {
    amountToMinorUnits,
    isBalanceQuestion,
    isSummaryQuestion,
    parseNaturalAddMessage,
    parseNaturalSummaryQuestion,
    parseNaturalTransferMessage,
    parseSummaryCommand,
    parseTransferCommand
} = require("./telegramService")

test("parses add money as income in the Other category", () => {
    const input = parseNaturalAddMessage("Add money 0.50 rupee in Bank account")

    assert.deepEqual(input, {
        type: "income",
        amount: "0.50",
        categoryName: "Other",
        accountName: "Bank account",
        merchant: "",
        paymentMethod: ""
    })
    assert.equal(amountToMinorUnits(input.amount, "INR"), 50)
})

test("parses the account and income source from a natural money message", () => {
    assert.deepEqual(
        parseNaturalAddMessage("Add money 0.50 rupee in Saving Account from Mohit"),
        {
            type: "income",
            amount: "0.50",
            categoryName: "Other",
            accountName: "Saving Account",
            merchant: "Mohit",
            paymentMethod: ""
        }
    )
})

test("keeps category, account, and payment parsing for expenses", () => {
    assert.deepEqual(
        parseNaturalAddMessage("Add expense 20 rupees in Food from Cash using Google Pay"),
        {
            type: "expense",
            amount: "20",
            categoryName: "Food",
            accountName: "Cash",
            paymentMethod: "Google Pay"
        }
    )
})

test("parses natural and slash-command transfers", () => {
    assert.deepEqual(
        parseNaturalTransferMessage("Transfer 50 rupees from Cash to Saving account for savings"),
        {
            amount: "50",
            sourceAccountName: "Cash",
            destinationAccountName: "Saving account",
            notes: "savings"
        }
    )
    assert.deepEqual(
        parseTransferCommand("/transfer 50 | Cash | Saving account | savings"),
        {
            amount: "50",
            sourceAccountName: "Cash",
            destinationAccountName: "Saving account",
            notes: "savings"
        }
    )
})

test("parses monthly and yearly summary requests without mixing periods", () => {
    const now = new Date("2026-12-26T12:00:00.000Z")
    const yearlyRequest = parseNaturalSummaryQuestion("How much did I spend this year?", now)
    const monthlyRequest = parseSummaryCommand("expense month 2025-11", now)

    assert.equal(yearlyRequest.type, "expense")
    assert.equal(yearlyRequest.label, "2026")
    assert.equal(yearlyRequest.start.toISOString(), "2026-01-01T00:00:00.000Z")
    assert.equal(yearlyRequest.end.toISOString(), "2026-12-26T12:00:00.000Z")
    assert.equal(monthlyRequest.type, "expense")
    assert.equal(monthlyRequest.label, "November 2025")
    assert.equal(monthlyRequest.start.toISOString(), "2025-11-01T00:00:00.000Z")
    assert.equal(monthlyRequest.end.toISOString(), "2025-12-01T00:00:00.000Z")
})

test("routes all-account balances and combined summaries to deterministic commands", () => {
    assert.equal(isBalanceQuestion("What is my total available balance across all accounts?"), true)
    assert.equal(isSummaryQuestion("How much did I spend throughout the year?"), true)
    assert.equal(isSummaryQuestion("How much did I spend this month?"), true)
    assert.equal(isSummaryQuestion("What is my income and spending?"), true)
})
