const assert = require("node:assert/strict")
const { test } = require("node:test")

if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/paisapilot-test"
}

const {
    amountToMinorUnits,
    formatMinorUnits,
    isBalanceQuestion,
    isSummaryQuestion,
    parseAddCommand,
    parseNaturalAddMessage
} = require("../services/telegramService")

test("Telegram add command parses the type, amount, category, account and note", () => {
    assert.deepEqual(
        parseAddCommand("/add expense 120.50 | Food | Main account | Grocery shop | Weekly items"),
        {
            type: "expense",
            amount: "120.50",
            categoryName: "Food",
            accountName: "Main account",
            merchant: "Grocery shop",
            notes: "Weekly items"
        }
    )
})

test("Telegram add command rejects missing fields and unsupported transaction types", () => {
    assert.equal(parseAddCommand("/add transfer 100 | Savings | Main"), null)
    assert.equal(parseAddCommand("/add expense 100"), null)
})

test("Telegram natural add message parses amount, category and optional account", () => {
    assert.deepEqual(
        parseNaturalAddMessage("Add expense 20 rupees in Food"),
        {
            type: "expense",
            amount: "20",
            categoryName: "Food",
            accountName: ""
        }
    )
    assert.deepEqual(
        parseNaturalAddMessage("add income ₹1,000 in Salary from Main account"),
        {
            type: "income",
            amount: "1000",
            categoryName: "Salary",
            accountName: "Main account"
        }
    )
})

test("Telegram recognizes balance and monthly summary questions", () => {
    assert.equal(isBalanceQuestion("What is my balance?"), true)
    assert.equal(isBalanceQuestion("How much money do I have?"), true)
    assert.equal(isSummaryQuestion("How much did I spend this month?"), true)
    assert.equal(isSummaryQuestion("Show my monthly income"), true)
    assert.equal(isBalanceQuestion("Tell me about food"), false)
})

test("Telegram amount parser converts decimal currency values without floating point math", () => {
    assert.equal(amountToMinorUnits("120.50", "INR"), 12050)
    assert.equal(amountToMinorUnits("500", "JPY"), 500)
    assert.throws(() => amountToMinorUnits("1.234", "INR"), /up to 2 decimal places/)
    assert.throws(() => amountToMinorUnits("0", "INR"), /supported range/)
})

test("Telegram balance formatting preserves a negative sign", () => {
    assert.equal(formatMinorUnits(-12345, "INR"), "INR -123.45")
})
