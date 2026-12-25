const assert = require("node:assert/strict")
const { test } = require("node:test")
const { assistantChatSchema } = require("../services/assistantValidation")

test("assistant chat accepts a short conversation ending with a user message", () => {
    const result = assistantChatSchema.safeParse({
        messages: [
            { role: "user", text: "What did I spend recently?" },
            { role: "assistant", text: "Your recent activity includes..." },
            { role: "user", text: "Can you summarize it?" }
        ]
    })

    assert.equal(result.success, true)
})

test("assistant chat rejects oversized conversations and non-user final messages", () => {
    const invalidRole = assistantChatSchema.safeParse({
        messages: [{ role: "assistant", text: "Hello" }]
    })
    const oversized = assistantChatSchema.safeParse({
        messages: Array.from({ length: 9 }, () => ({ role: "user", text: "Hello" }))
    })

    assert.equal(invalidRole.success, false)
    assert.equal(oversized.success, false)
})
