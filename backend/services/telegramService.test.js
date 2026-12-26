process.env.NODE_ENV = "test"
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/paisapilot-test"

const assert = require("node:assert/strict")
const test = require("node:test")
const { amountToMinorUnits, parseNaturalAddMessage } = require("./telegramService")

test("parses add money as income in the Other category", () => {
    const input = parseNaturalAddMessage("Add money 0.50 rupee in Bank account")

    assert.deepEqual(input, {
        type: "income",
        amount: "0.50",
        categoryName: "Other",
        accountName: "Bank account",
        paymentMethod: ""
    })
    assert.equal(amountToMinorUnits(input.amount, "INR"), 50)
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
