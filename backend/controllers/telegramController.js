const crypto = require("node:crypto")
const env = require("../config/env")
const createHttpError = require("../utils/httpError")
const telegramService = require("../services/telegramService")

async function createLinkCode(req, res) {
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
        throw createHttpError(
            503,
            "Telegram is not configured. Add its bot token and webhook secret to backend/.env.",
            true
        )
    }

    const result = await telegramService.createLinkCode(req.user._id)
    res.json({
        ...result,
        botUsername: env.TELEGRAM_BOT_USERNAME
    })
}

function hasValidWebhookSecret(value, expected) {
    const providedSecret = Buffer.from(value || "")
    const expectedSecret = Buffer.from(expected)

    if (providedSecret.length === 0 || providedSecret.length !== expectedSecret.length) {
        return false
    }

    return crypto.timingSafeEqual(providedSecret, expectedSecret)
}

async function webhook(req, res) {
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_WEBHOOK_SECRET) {
        return res.status(503).json({ message: "Telegram integration is not configured" })
    }

    if (!hasValidWebhookSecret(req.get("X-Telegram-Bot-Api-Secret-Token"), env.TELEGRAM_WEBHOOK_SECRET)) {
        return res.status(401).json({ message: "Invalid Telegram webhook secret" })
    }

    if (!Number.isSafeInteger(req.body?.update_id)) {
        return res.status(400).json({ message: "Invalid Telegram update" })
    }

    await telegramService.handleUpdate(req.body)
    res.sendStatus(200)
}

module.exports = {
    createLinkCode,
    webhook
}
