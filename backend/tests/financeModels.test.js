const assert = require("node:assert/strict")
const { test } = require("node:test")
const Transaction = require("../models/Transaction")

test("transaction JSON does not expose idempotency details", () => {
    const transaction = new Transaction({
        idempotencyKey: "request-key",
        idempotencyHash: "private-hash"
    })
    const result = transaction.toJSON()

    assert.equal("idempotencyKey" in result, false)
    assert.equal("idempotencyHash" in result, false)
})
