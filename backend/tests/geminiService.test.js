const assert = require("node:assert/strict")
const { test } = require("node:test")

if (!process.env.MONGODB_URI) {
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/paisapilot-test"
}

const env = require("../config/env")
const {
    askGemini,
    getGeminiErrorMessage
} = require("../services/geminiService")

test("Gemini assistant reports missing server-side configuration", async () => {
    const originalApiKey = env.GEMINI_API_KEY
    env.GEMINI_API_KEY = ""

    try {
        await assert.rejects(
            askGemini("64b000000000000000000001", [{ role: "user", text: "Hello" }]),
            (error) => error.statusCode === 503 && error.expose === true
        )
    } finally {
        env.GEMINI_API_KEY = originalApiKey
    }
})

test("Gemini API errors have actionable messages without exposing provider details", () => {
    assert.match(getGeminiErrorMessage(400), /GEMINI_MODEL/)
    assert.match(getGeminiErrorMessage(403), /API key/)
    assert.match(getGeminiErrorMessage(404), /GEMINI_MODEL=gemini-3\.5-flash-lite/)
    assert.match(getGeminiErrorMessage(429), /quota or rate limit/)
})
