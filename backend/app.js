const cookieParser = require("cookie-parser")
const cors = require("cors")
const express = require("express")
const helmet = require("helmet")
const env = require("./config/env")
const authRoutes = require("./routes/authRoutes")
const accountRoutes = require("./routes/accountRoutes")
const assistantRoutes = require("./routes/assistantRoutes")
const categoryRoutes = require("./routes/categoryRoutes")
const telegramRoutes = require("./routes/telegramRoutes")
const transactionRoutes = require("./routes/transactionRoutes")

const app = express()

app.use(helmet())
app.use(cors({
    origin: env.CLIENT_URL,
    credentials: true
}))
app.use(express.json({ limit: "10kb" }))
app.use(cookieParser())

app.get("/api/v1/health", (req, res) => {
    res.json({ status: "ok", message: "PaisaPilot API is running" })
})

app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/accounts", accountRoutes)
app.use("/api/v1/assistant", assistantRoutes)
app.use("/api/v1/categories", categoryRoutes)
app.use("/api/v1/integrations/telegram", telegramRoutes)
app.use("/api/v1/transactions", transactionRoutes)

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" })
})

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error)
    }

    const statusCode = error.statusCode || 500

    if (statusCode >= 500) {
        console.error(error)
    }

    res.status(statusCode).json({
        message: statusCode >= 500 && !error.expose ? "Something went wrong" : error.message
    })
})

module.exports = app
