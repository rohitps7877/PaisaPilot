const assert = require("node:assert/strict")
const { after, before, test } = require("node:test")
const transactionRoutes = require("../routes/transactionRoutes")

if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/paisapilot-test"
}

const app = require("../app")
let server
let baseUrl

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, () => {
            baseUrl = `http://127.0.0.1:${server.address().port}`
            resolve()
        })
    })
})

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => {
            if (error) {
                reject(error)
                return
            }

            resolve()
        })
    })
})

test("health endpoint reports that the API is running", async () => {
    const response = await fetch(`${baseUrl}/api/v1/health`)
    const body = await response.json()

    assert.equal(response.status, 200)
    assert.equal(body.status, "ok")
})

test("registration rejects invalid input before accessing the database", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "not-an-email", password: "short" })
    })
    const body = await response.json()

    assert.equal(response.status, 400)
    assert.equal(body.message, "Please check the information you entered")
})

test("current-user endpoint requires a valid session", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/me`)
    const body = await response.json()

    assert.equal(response.status, 401)
    assert.equal(body.message, "Please log in to continue")
})

test("finance endpoints require a valid session", async () => {
    const endpoints = [
        "/api/v1/accounts",
        "/api/v1/assistant/chat",
        "/api/v1/categories",
        "/api/v1/integrations/telegram/link-code",
        "/api/v1/transactions"
    ]

    for (const endpoint of endpoints) {
        const response = await fetch(`${baseUrl}${endpoint}`, {
            method: endpoint.endsWith("/chat") || endpoint.endsWith("/link-code") ? "POST" : "GET"
        })
        const body = await response.json()

        assert.equal(response.status, 401)
        assert.equal(body.message, "Please log in to continue")
    }
})

test("transactions do not expose a delete route", () => {
    const hasDeleteRoute = transactionRoutes.stack.some((layer) => (
        layer.route?.path === "/:id" && layer.route.methods.delete
    ))

    assert.equal(hasDeleteRoute, false)
})
