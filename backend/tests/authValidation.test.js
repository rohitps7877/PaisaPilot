const assert = require("node:assert/strict")
const { test } = require("node:test")
const { loginSchema, registerSchema } = require("../services/authValidation")

test("registration accepts valid details and normalizes email", () => {
    const result = registerSchema.safeParse({
        name: "Rohit Sharma",
        email: "ROHIT@example.com",
        password: "password123"
    })

    assert.equal(result.success, true)
    assert.equal(result.data.email, "rohit@example.com")
})

test("registration rejects short passwords", () => {
    const result = registerSchema.safeParse({
        name: "Rohit Sharma",
        email: "rohit@example.com",
        password: "short"
    })

    assert.equal(result.success, false)
})

test("registration rejects passwords that exceed bcrypt byte limit", () => {
    const result = registerSchema.safeParse({
        name: "Rohit Sharma",
        email: "rohit@example.com",
        password: "₹".repeat(25)
    })

    assert.equal(result.success, false)
})

test("login requires a valid email and password", () => {
    const result = loginSchema.safeParse({
        email: "not-an-email",
        password: ""
    })

    assert.equal(result.success, false)
})
