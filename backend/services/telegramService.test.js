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
    parseTransferCommand,
    resolveIncomeInput
} = require("./telegramService")

const accounts = [{ name: "Saving account" }, { name: "Main account" }]
const categories = [
    { name: "Salary", type: "income" },
    { name: "Other", type: "income" }
]

test("parses add money as income in the Other category", () => {
    const input = parseNaturalAddMessage("Add money 0.50 rupees in Bank account")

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
        parseNaturalAddMessage("Add money 0.50 rupees in Saving Account from Mohit"),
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

test("treats an account and sender in add income as an Other-category income", () => {
    const input = parseNaturalAddMessage(
        "Add income 0.50 rupees in Saving account from Mohit"
    )

    assert.deepEqual(resolveIncomeInput(input, accounts, categories), {
        ...input,
        categoryName: "Other",
        accountName: "Saving account",
        merchant: "Mohit"
    })
})

test("keeps category and account interpretation for categorized income", () => {
    const input = parseNaturalAddMessage(
        "Add income 500 rupees in Salary from Main account"
    )

    assert.equal(resolveIncomeInput(input, accounts, categories), input)
})

test("keeps category, account, and payment parsing for expenses", () => {
    assert.deepEqual(
        parseNaturalAddMessage("Add expense 20 rupees in Food from Cash using Google Pay"),
        {
            type: "expense",
            amount: "20",
            categoryName: "Food",
            accountName: "Cash",
            merchant: "",
            paymentMethod: "Google Pay",
            notes: ""
        }
    )
})

test("parses merchant and note from a natural expense message", () => {
    assert.deepEqual(
        parseNaturalAddMessage(
            "Add expense 238 rupees in Food from Saving account, in Zomato"
        ),
        {
            type: "expense",
            amount: "238",
            categoryName: "Food",
            accountName: "Saving account",
            merchant: "Zomato",
            paymentMethod: "",
            notes: ""
        }
    )

    assert.equal(
        parseNaturalAddMessage(
            "Add expense 238 rupees in Food from Saving account, note Dinner"
        ).notes,
        "Dinner"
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
